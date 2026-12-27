"use client";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/ui/AppShell";
import { Board } from "@/components/board/Board";
import { CellPanel, type Tab } from "@/components/board/CellPanel";
import { AreaPicker } from "@/components/board/AreaPicker";
import { ExportDialog } from "@/components/board/ExportDialog";
import type { BoxState } from "@/components/board/BoxView";
import { useToast } from "@/components/ui/Toast";
import { key, indexCells, themes as themesOf } from "@/lib/harada";
import { shrink } from "@/lib/image";
import { repo } from "@/lib/repo";
import { useBoard, useBoardSaver, useCellSaver, useLocalCell, useMediaUrls, useSwap } from "@/lib/queries";
import type { Cell, CellPatch, Picture } from "@/lib/types";

export default function BoardPage() {
  return (
    <AppShell>
      <BoardScreen />
    </AppShell>
  );
}

function BoardScreen() {
  const { data, error, isLoading, refetch } = useBoard();
  const save = useCellSaver();
  const local = useLocalCell();
  const saveBoard = useBoardSaver();
  const swap = useSwap();
  const toast = useToast();
  const [selId, setSelId] = useState<string>();
  const [states, setStates] = useState<Record<string, BoxState>>({});
  const [areas, setAreas] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [tab, setTab] = useState<Tab>("card");
  // A chosen picture shows in its box at once, while the saved copy is made
  const [previews, setPreviews] = useState<Record<string, string>>({});

  const cells = useMemo(() => data?.cells ?? [], [data]);
  const map = useMemo(() => indexCells(cells), [cells]);
  const urls = useMediaUrls(useMemo(() => cells.map((c) => c.image_path), [cells]));
  const goal = map.get(key(4, 4));
  const selected = cells.find((c) => c.id === selId) ?? goal;

  if (isLoading) return <p className="p-10 muted">Loading your board…</p>;
  if (error || !data)
    return (
      <div className="p-10 grid gap-4 justify-items-start">
        <p role="alert" style={{ color: "var(--danger)" }}>
          Your board did not load: {(error as Error)?.message ?? "unknown error"}.
        </p>
        <button className="btn" type="button" onClick={() => refetch()}>Try again</button>
      </div>
    );

  const { board } = data;
  const setState = (id: string, s: BoxState) => setStates((m) => ({ ...m, [id]: s }));
  const setPreview = (id: string, src?: string) =>
    setPreviews((m) => {
      const old = m[id];
      if (old?.startsWith("blob:") && old !== src) setTimeout(() => URL.revokeObjectURL(old), 5000);
      const next = { ...m };
      if (src) next[id] = src;
      else delete next[id];
      return next;
    });
  const urlOf = (c: Cell) => {
    const stored = c.image_path ? urls[c.image_path] : undefined;
    return states[c.id] === "uploading" ? previews[c.id] ?? stored : stored ?? (c.image_path ? previews[c.id] : undefined);
  };

  const upload = async (cell: Cell, file: File) => {
    setSelId(cell.id);
    if (/^image\/(jpeg|png|webp)$/.test(file.type)) setPreview(cell.id, URL.createObjectURL(file));
    setState(cell.id, "uploading");
    try {
      const blob = await shrink(file, repo.kind === "local" ? 480 : 800, repo.kind === "local" ? 60 : 150);
      const path = await repo.uploadCellImage(cell, blob);
      local(cell.id, {
        image_path: path, image_alt: null, image_source: "upload", image_credit: null, image_page_url: null,
        image_zoom: 1, image_x: 0.5, image_y: 0.5,
      });
      setState(cell.id, undefined);
      toast("Picture added");
    } catch (e) {
      setPreview(cell.id);
      setState(cell.id, "failed");
      toast(`Upload failed: ${(e as Error).message}. Try again.`, "error");
    }
  };

  const pick = async (cell: Cell, p: Picture) => {
    setPreview(cell.id, p.thumb);
    setState(cell.id, "uploading");
    try {
      const patch = await repo.pickPixabay(cell, p.id);
      local(cell.id, patch);
      setState(cell.id, undefined);
      toast(`Picture by ${p.credit} on Pixabay`);
    } catch (e) {
      setPreview(cell.id);
      setState(cell.id, "failed");
      toast((e as Error).message, "error");
    }
  };

  const removePicture = async (cell: Cell) => {
    const patch: CellPatch = { image_path: null, image_alt: null, image_source: null, image_credit: null, image_page_url: null };
    try {
      await repo.removeCellImage(cell);
      setPreview(cell.id);
      local(cell.id, patch);
      setState(cell.id, undefined);
    } catch (e) {
      toast(`The picture was not removed: ${(e as Error).message}`, "error");
    }
  };

  const blockLook = (cell: Cell) => {
    const look: CellPatch = { fill: cell.fill, corner: cell.corner ?? "square", text_position: cell.text_position, text_size: cell.text_size, image_style: cell.image_style };
    cells
      .filter((c) => c.block === cell.block && c.id !== cell.id && !(c.block === 4 && c.slot === 4))
      .forEach((c) => save(c.id, look));
    toast("Look applied to the block");
  };

  const fillThemes = (names: string[]) => {
    const empty = themesOf(cells).filter((t) => !t.text.trim());
    names.forEach((n, i) => empty[i] && save(empty[i].id, { text: n }));
    toast(`${Math.min(names.length, empty.length)} themes filled. Rename any of them.`);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 md:px-10 py-6 md:py-8 grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-h1">Your {board.year} board</h1>
          <p className="muted">One goal, eight themes, sixty-four actions. Select a box to write in it.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="seg" role="group" aria-label="Show">
            {(["9x9", "3x3"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={board.grid_mode === m} onClick={() => saveBoard({ grid_mode: m })}>
                {m === "9x9" ? "9 × 9" : "3 × 3"}
              </button>
            ))}
          </div>
          <label className="hidden lg:flex items-center gap-2 t-small muted">
            Box size
            <input type="range" min={64} max={120} step={4} value={board.box_size} style={{ width: 120 }} onChange={(e) => saveBoard({ box_size: +e.target.value })} />
            <span className="num" style={{ width: 44 }}>{board.box_size} px</span>
          </label>
          <button type="button" className="btn btn-sm" onClick={() => setAreas(true)}>Life areas</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setExporting(true)}>Export</button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] items-start">
        <div className="board-wrap overflow-x-auto pb-2 min-w-0">
          <Board
            map={map}
            urlOf={urlOf}
            mode={board.grid_mode}
            boxSize={board.box_size}
            selected={selected?.id}
            states={states}
            onSelect={(c) => setSelId(c.id)}
            onSwap={async (a, b) => { if (await swap(a, b)) setSelId(a.id); }}
            onFile={upload}
          />
          <p className="t-small muted mt-3 md:hidden">Swipe to see the other blocks.</p>
        </div>
        {selected && (
          <div className="lg:sticky lg:top-4">
            <CellPanel
              key={selected.id}
              tab={tab}
              onTab={setTab}
              cell={selected}
              map={map}
              url={urlOf(selected)}
              onPatch={(p, d) => save(selected.id, p, d)}
              onSwap={async (other) => { await swap(selected, other); }}
              onUpload={(f) => upload(selected, f)}
              onPick={(p) => pick(selected, p)}
              onRemovePicture={() => removePicture(selected)}
              onBlockLook={() => blockLook(selected)}
              onOpenAreas={() => setAreas(true)}
            />
          </div>
        )}
      </div>

      <AreaPicker open={areas} onOpenChange={setAreas} themes={themesOf(cells)} onApply={fillThemes} />
      <ExportDialog open={exporting} onOpenChange={setExporting} map={map} urls={urls} year={board.year} />
    </div>
  );
}
