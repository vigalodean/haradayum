"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { keywords } from "@/lib/keywords";
import { SLOTS, key, parseRationale, roleOf, textPosition, writeRationale } from "@/lib/harada";
import { download, reminderFile } from "@/lib/reminder";
import { useItemMutations, useItems } from "@/lib/queries";
import type { Cell, CellPatch, Picture as Pic } from "@/lib/types";
import { ACCEPT } from "@/lib/image";
import { Seg } from "@/components/ui/Seg";

export type Tab = "card" | "picture" | "box";

export const LOOK_DEFAULTS: CellPatch = {
  col_span: 1, row_span: 1, fill: "dark", corner: "square", text_position: null, text_size: "small",
  image_style: "tint", image_zoom: 1, image_x: 0.5, image_y: 0.5,
};

export function CellPanel({
  tab, onTab, cell, map, url, onPatch, onSwap, onUpload, onPick, onRemovePicture, onBlockLook, onOpenAreas,
}: {
  tab: Tab;
  onTab: (t: Tab) => void;
  cell: Cell;
  map: Map<string, Cell>;
  url?: string;
  onPatch: (patch: CellPatch, debounce?: number) => void;
  onSwap: (other: Cell) => void;
  onUpload: (f: File) => void;
  onPick: (p: Pic) => Promise<void>;
  onRemovePicture: () => void;
  onBlockLook: () => void;
  onOpenAreas: () => void;
}) {
  const role = roleOf(cell.block, cell.slot);
  // Own state: the shared cache notifies a tick late, which would drop fast keystrokes
  const [text, setText] = useState(cell.text);
  const theme = role === "action" ? map.get(key(4, cell.block)) : undefined;
  const title =
    role === "goal" ? "Main goal" : role === "theme" ? "Theme" : `Action in ${theme?.text || "this theme"}`;

  return (
    <section className="panel p-5 grid gap-5 content-start" aria-label="Selected box">
      <div className="grid gap-3">
        <p className="t-small muted">{title}</p>
        <label className="field">
          <span className="sr-only">{title} text</span>
          <textarea
            className="textarea"
            style={{ minHeight: 64 }}
            rows={2}
            maxLength={120}
            value={text}
            placeholder={role === "goal" ? "Publish a photo book" : role === "theme" ? "Craft" : "Shoot every Sunday"}
            onChange={(e) => {
              setText(e.target.value);
              onPatch({ text: e.target.value }, 500);
            }}
          />
        </label>
        {role === "theme" && <p className="t-small muted">Shown in the centre and in the middle of its own block.</p>}
      </div>

      <div className="tabs" role="tablist" aria-label="Edit this box">
        {(["card", "picture", "box"] as const).map((t) => (
          <button key={t} role="tab" type="button" id={`tab-${t}`} aria-controls={`pane-${t}`} aria-selected={tab === t} onClick={() => onTab(t)}>
            {t === "card" ? "Card" : t === "picture" ? "Picture" : "Box"}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`pane-${tab}`} aria-labelledby={`tab-${tab}`} className="grid gap-5">
        {tab === "card" && <CardTab cell={cell} role={role} onPatch={onPatch} onOpenAreas={onOpenAreas} />}
        {tab === "picture" && (
          <PictureTab cell={cell} map={map} url={url} onPatch={onPatch} onUpload={onUpload} onPick={onPick} onRemove={onRemovePicture} />
        )}
        {tab === "box" && <BoxTab cell={cell} map={map} onPatch={onPatch} onSwap={onSwap} onBlockLook={onBlockLook} />}
      </div>
    </section>
  );
}

/* ---------- Card ---------- */

function CardTab({ cell, role, onPatch, onOpenAreas }: {
  cell: Cell; role: ReturnType<typeof roleOf>; onPatch: (p: CellPatch, d?: number) => void; onOpenAreas: () => void;
}) {
  if (role !== "action")
    return (
      <>
        <Rationale cell={cell} onPatch={onPatch} />
        {role === "goal" && (
          <div className="grid gap-2">
            <p className="t-small muted">Not sure which eight themes to choose around your goal?</p>
            <button type="button" className="btn btn-sm justify-self-start" onClick={onOpenAreas}>
              Suggest themes from life areas
            </button>
          </div>
        )}
      </>
    );
  return <ActionCard cell={cell} onPatch={onPatch} />;
}

function Rationale({ cell, onPatch }: { cell: Cell; onPatch: (p: CellPatch, d?: number) => void }) {
  // The panel is remounted for each box, so this reads the box's sentence once
  const [r, setR] = useState(() => parseRationale(cell.rationale));
  const set = (k: keyof typeof r, v: string) => {
    const next = { ...r, [k]: v };
    setR(next);
    onPatch({ rationale: writeRationale(next) }, 600);
  };
  const blank = (k: keyof typeof r, label: string, ph: string) => (
    <input
      aria-label={label}
      className="input t-quote"
      style={{ display: "inline-block", width: `${Math.max(8, (r[k] || ph).length + 2)}ch`, maxWidth: "100%", minHeight: 40, padding: "2px 10px", margin: "2px 0", fontSize: "inherit", lineHeight: "inherit" }}
      value={r[k]}
      placeholder={ph}
      onChange={(e) => set(k, e.target.value)}
    />
  );
  return (
    <div className="grid gap-2">
      <h3 className="t-h3">Why this matters</h3>
      <p className="t-quote" style={{ fontSize: 19, lineHeight: "40px" }}>
        As a {blank("actor", "Who you are in this goal", "photographer")}, I want to {blank("action", "What you want to do", "publish my work")} so that I can{" "}
        {blank("outcome", "The feeling or outcome", "hold it in my hands")}.
      </p>
    </div>
  );
}

function ActionCard({ cell, onPatch }: { cell: Cell; onPatch: (p: CellPatch, d?: number) => void }) {
  const { data: all = [] } = useItems();
  const items = useMemo(() => all.filter((i) => i.cell_id === cell.id), [all, cell.id]);
  const m = useItemMutations();
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");

  const add = async () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    await m.add({ cell_id: cell.id, text, remind_at: null, repeat: null, done: false });
  };
  const ics = () => {
    const r = reminderFile(cell, items);
    if ("error" in r && r.error) return setNote(r.error);
    setNote("");
    download(`${(cell.text || "reminders").replace(/[^\w-]+/g, "-").toLowerCase()}.ics`, r.value!, "text/calendar");
  };

  return (
    <>
      <label className="check">
        <input type="checkbox" checked={cell.is_habit} onChange={(e) => onPatch({ is_habit: e.target.checked })} />
        <span>
          <span className="t-label">Track as a habit</span>
          <span className="t-small muted block">Adds a row for this action to the habit tracker.</span>
        </span>
      </label>
      <label className="field">
        <span>Why this matters</span>
        <textarea className="textarea" defaultValue={cell.rationale ?? ""} key={`r-${cell.id}`} placeholder="What achieving this will change for you" onChange={(e) => onPatch({ rationale: e.target.value || null }, 600)} />
      </label>
      <label className="field">
        <span>Where you are starting from</span>
        <textarea className="textarea" defaultValue={cell.starting_point ?? ""} key={`s-${cell.id}`} placeholder="Be honest: what you do now, what gets in the way" onChange={(e) => onPatch({ starting_point: e.target.value || null }, 600)} />
      </label>

      <div className="grid gap-3">
        <h3 className="t-h3">Action items</h3>
        {items.length === 0 && <p className="t-small muted">Break this action into small steps you can put in your calendar.</p>}
        <ul className="grid gap-3">
          {items.map((i) => (
            <li key={i.id} className="grid gap-2 p-3 rounded-xl" style={{ background: "var(--surface-2)" }}>
              <div className="flex gap-2 items-start">
                <label className="check flex-1">
                  <input type="checkbox" checked={i.done} onChange={(e) => m.update(i.id, { done: e.target.checked })} />
                  <span style={{ textDecoration: i.done ? "line-through" : undefined }}>{i.text}</span>
                </label>
                <button type="button" className="btn btn-danger btn-sm" aria-label={`Delete ${i.text}`} onClick={() => m.remove(i.id)}>
                  Delete
                </button>
              </div>
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <label className="field">
                  <span className="t-small muted" style={{ fontWeight: 400 }}>Reminder</span>
                  <input
                    type="datetime-local"
                    className="input"
                    value={i.remind_at ? toLocalInput(i.remind_at) : ""}
                    onChange={(e) => m.update(i.id, { remind_at: e.target.value ? new Date(e.target.value).toISOString() : null })}
                  />
                </label>
                <label className="field">
                  <span className="t-small muted" style={{ fontWeight: 400 }}>Repeat</span>
                  <select className="select" value={i.repeat ?? ""} onChange={(e) => m.update(i.id, { repeat: (e.target.value || null) as "daily" | "weekly" | null })}>
                    <option value="">Once</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </label>
              </div>
            </li>
          ))}
        </ul>
        <form className="flex gap-2" onSubmit={(e) => (e.preventDefault(), add())}>
          <label className="sr-only" htmlFor="new-item">New action item</label>
          <input id="new-item" className="input" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Book a darkroom slot" />
          <button className="btn" type="submit" disabled={!draft.trim()}>Add</button>
        </form>
        <button type="button" className="btn btn-primary" onClick={ics}>
          Add reminders to calendar (.ics)
        </button>
        {note && <p role="alert" className="t-small" style={{ color: "var(--danger)" }}>{note}</p>}
      </div>
    </>
  );
}

const toLocalInput = (isoStr: string) => {
  const d = new Date(isoStr);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

/* ---------- Picture ---------- */

function PictureTab({ cell, map, url, onPatch, onUpload, onPick, onRemove }: {
  cell: Cell; map: Map<string, Cell>; url?: string;
  onPatch: (p: CellPatch, d?: number) => void; onUpload: (f: File) => void; onPick: (p: Pic) => Promise<void>; onRemove: () => void;
}) {
  const role = roleOf(cell.block, cell.slot);
  // The box's own words first, then its theme, then the main goal
  const goalText = map.get(key(4, 4))?.text ?? "";
  const themeText = role === "action" ? map.get(key(4, cell.block))?.text ?? "" : "";
  const fallbackText = role === "action" ? (keywords(themeText) ? themeText : goalText) : role === "theme" ? goalText : "";
  const own = keywords(cell.text);
  const fb = keywords(fallbackText);
  const auto = own || fb;
  // The person's own search words; null means search with the box's words, as they are typed
  const [typed, setTyped] = useState<string | null>(null);
  const q = typed ?? auto;
  const [shown, setShown] = useState("");
  const [hits, setHits] = useState<Pic[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  // Results load a page at a time as the list scrolls
  const [found, setFound] = useState<{ q: string; page: number; more: boolean } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const ask = useRef(0);
  const file = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);

  const words = [...new Set([own, ...own.split(" "), fb])].filter(Boolean).slice(0, 5);

  const empty = role === "goal" ? "Write your goal above and pictures for it appear here." : "Write in this box, or name its theme or goal, and pictures appear here.";
  const run = async (query: string, fromBox: boolean) => {
    const term = query.trim();
    if (!term) {
      ++ask.current;
      setHits([]);
      setFound(null);
      return setNote(fromBox ? empty : "Type a word to search for.");
    }
    const me = ++ask.current;
    setBusy(true);
    setNote("Searching…");
    const params = fromBox ? new URLSearchParams({ text: cell.text || fallbackText, theme: fallbackText }) : new URLSearchParams({ q: term });
    try {
      const res = await fetch(`/api/pictures?${params}`);
      const j = await res.json();
      if (me !== ask.current) return;
      if (!res.ok) throw new Error(j.error);
      setHits(j.pictures);
      setShown(j.q);
      setFound({ q: j.q, page: 1, more: j.more });
      list.current?.scrollTo({ top: 0 });
      setNote(j.pictures.length ? "" : "No pictures found. Try a simpler word.");
    } catch (e) {
      if (me === ask.current) {
        setHits([]);
        setFound(null);
        setNote((e as Error).message || "Pixabay could not be reached. Use your own photo instead.");
      }
    } finally {
      if (me === ask.current) setBusy(false);
    }
  };

  const loadMore = async () => {
    if (!found?.more || loadingMore) return;
    const me = ask.current;
    setLoadingMore(true);
    try {
      const res = await fetch(`/api/pictures?${new URLSearchParams({ q: found.q, page: String(found.page + 1) })}`);
      const j = await res.json();
      if (me !== ask.current) return;
      if (!res.ok) throw new Error(j.error);
      setHits((h) => {
        const seen = new Set(h.map((x) => x.id));
        return [...h, ...(j.pictures as Pic[]).filter((x) => !seen.has(x.id))];
      });
      setFound({ q: found.q, page: j.page, more: j.more });
    } catch (e) {
      if (me === ask.current) {
        setFound({ ...found, more: false });
        setNote((e as Error).message || "No more pictures could be loaded.");
      }
    } finally {
      setLoadingMore(false);
    }
  };
  const loadMoreRef = useRef(loadMore);
  const runRef = useRef(run);
  useEffect(() => {
    loadMoreRef.current = loadMore;
    runRef.current = run;
  });

  // Searches by itself: at once when the tab opens, then shortly after the words stop changing
  const started = useRef(false);
  const searchKey = typed === null ? `box|${auto}` : `own|${typed.trim()}`;
  useEffect(() => {
    const wait = started.current ? 700 : 0;
    started.current = true;
    const t = setTimeout(() => {
      if (typed === null) runRef.current(auto, true);
      else if (typed.trim()) runRef.current(typed, false);
    }, wait);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchKey]);

  // Asks for the next page when the end of the list scrolls into view
  useEffect(() => {
    const root = list.current, target = end.current;
    if (!root || !target || !found?.more) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && loadMoreRef.current(), { root, rootMargin: "120px" });
    io.observe(target);
    return () => io.disconnect();
  }, [found]);

  const has = !!cell.image_path;
  return (
    <>
      <form className="grid gap-3" onSubmit={(e) => (e.preventDefault(), run(q, typed === null))} role="search">
        <label className="field">
          <span>Search for a picture</span>
          <input className="input" value={q} onChange={(e) => setTyped(e.target.value)} placeholder={role === "goal" ? "Your goal's words" : "e.g. camera"} />
          <span className="t-small muted" style={{ fontWeight: 400 }}>
            {typed === null ? (auto ? (own ? "Searching with this box's words." : `Searching with the ${role === "action" && keywords(themeText) ? "theme" : "goal"}'s words.`) : empty) : "Searching with your words."}
          </span>
        </label>
        {typed !== null && auto && (
          <button type="button" className="btn btn-sm justify-self-start" onClick={() => setTyped(null)}>
            Use the box&apos;s words again
          </button>
        )}
        {words.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Search one word">
            {words.map((w) => (
              <button key={w} type="button" className="btn btn-sm" onClick={() => setTyped(w)}>
                {w}
              </button>
            ))}
          </div>
        )}
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Finding…" : "Find pictures"}
        </button>
      </form>

      {hits.length > 0 && (
        <div className="grid gap-2">
          <div ref={list} className="results-scroll" tabIndex={0} aria-label={`Pictures for ${shown}. Scroll for more.`}>
          <div className="results">
            {hits.map((h) => (
              <button
                key={h.id}
                type="button"
                aria-pressed={picked === h.id}
                aria-label={`Use: ${h.alt || "picture"} by ${h.credit}`}
                onClick={async () => {
                  setPicked(h.id);
                  await onPick(h);
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={h.thumb} alt="" loading="lazy" />
              </button>
            ))}
            <div ref={end} className="results-end">
              {loadingMore ? (
                <span className="t-small muted">Loading more…</span>
              ) : found?.more ? (
                <button type="button" className="btn btn-sm" onClick={loadMore}>More pictures</button>
              ) : (
                <span className="t-small muted">That is every picture for “{found?.q}”.</span>
              )}
            </div>
          </div>
          </div>
          <p className="t-small muted">
            “{shown}”. Choose one to put it in the box. Pictures from{" "}
            <a href="https://pixabay.com/" target="_blank" rel="noopener" className="underline underline-offset-4">
              Pixabay
            </a>
            .
          </p>
        </div>
      )}
      {note && <p className="t-small muted" role="status">{note}</p>}

      <div className="grid gap-2">
        <input ref={file} type="file" accept={ACCEPT} className="sr-only" id="own-photo" onChange={(e) => { const f = e.target.files?.[0]; if (f) onUpload(f); e.target.value = ""; }} />
        <button type="button" className="btn" onClick={() => file.current?.click()}>
          Use my own photo
        </button>
        <p className="t-small muted">JPEG, PNG or WebP. You can also drop a photo onto any box.</p>
      </div>

      {has && (
        <>
          <hr className="divider" />
          {cell.image_source === "pixabay" && cell.image_credit && (
            <p className="t-small muted">
              Picture by{" "}
              <a href={cell.image_page_url ?? "https://pixabay.com/"} target="_blank" rel="noopener" className="underline underline-offset-4">
                {cell.image_credit} on Pixabay
              </a>
            </p>
          )}
          <Seg
            label="Picture style"
            value={cell.image_style}
            options={[["tint", "Tint"], ["units", "Dots"], ["original", "Original"]] as const}
            onChange={(v) => onPatch({ image_style: v })}
          />
          <label className="field">
            <span>Describe the picture</span>
            <input className="input" defaultValue={cell.image_alt ?? ""} key={`alt-${cell.id}-${cell.image_path}`} placeholder="For screen readers" onChange={(e) => onPatch({ image_alt: e.target.value || null }, 600)} />
          </label>
          <Slider key={`z-${cell.image_path}`} label="Zoom" min={1} max={3} step={0.05} value={cell.image_zoom} onChange={(v) => onPatch({ image_zoom: v }, 400)} />
          <Slider key={`x-${cell.image_path}`} label="Left to right" min={0} max={1} step={0.01} value={cell.image_x} onChange={(v) => onPatch({ image_x: v }, 400)} />
          <Slider key={`y-${cell.image_path}`} label="Up and down" min={0} max={1} step={0.01} value={cell.image_y} onChange={(v) => onPatch({ image_y: v }, 400)} />
          <button type="button" className="btn btn-danger justify-self-start" onClick={onRemove}>
            Remove picture
          </button>
          {url ? null : <p className="t-small muted">Loading the picture…</p>}
        </>
      )}
    </>
  );
}

function Slider({ label, value: saved, onChange, ...r }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  const [value, setValue] = useState(saved);
  return (
    <label className="field">
      <span className="flex justify-between">
        {label} <span className="t-small muted num">{value.toFixed(2)}</span>
      </span>
      <input type="range" value={value} onChange={(e) => (setValue(+e.target.value), onChange(+e.target.value))} {...r} />
    </label>
  );
}

/* ---------- Box ---------- */

function BoxTab({ cell, map, onPatch, onSwap, onBlockLook }: {
  cell: Cell; map: Map<string, Cell>; onPatch: (p: CellPatch) => void; onSwap: (o: Cell) => void; onBlockLook: () => void;
}) {
  const size = `${cell.col_span}x${cell.row_span}` as const;
  const isAction = cell.block !== 4;
  const step = (d: number) => {
    const i = SLOTS.indexOf(cell.slot);
    let n = (i + d + 9) % 9;
    if (n === 4) n = (n + d + 9) % 9;
    const other = map.get(key(cell.block, n));
    if (other) onSwap(other);
  };
  return (
    <>
      <Seg
        label="Size, columns × rows"
        value={size}
        options={[["1x1", "1 × 1"], ["2x1", "2 × 1"], ["1x2", "1 × 2"], ["2x2", "2 × 2"]] as const}
        onChange={(v) => onPatch({ col_span: +v[0] as 1 | 2, row_span: +v[2] as 1 | 2 })}
      />
      <Seg
        label="Fill"
        value={cell.fill}
        options={[["dark", "Dark"], ["black", "Black"], ["accent", "Accent"], ["light", "Light"]] as const}
        onChange={(v) => onPatch({ fill: v })}
      />
      <Seg
        label="Corners"
        value={cell.corner ?? "square"}
        options={[["square", "Square"], ["soft", "Soft"], ["round", "Round"]] as const}
        onChange={(v) => onPatch({ corner: v })}
      />
      <Seg
        label="Text position"
        value={textPosition(cell)}
        options={[["top", "Top"], ["middle", "Middle"], ["bottom", "Bottom"]] as const}
        onChange={(v) => onPatch({ text_position: v })}
      />
      <Seg
        label="Text size"
        value={cell.text_size}
        options={[["small", "Small"], ["medium", "Medium"], ["large", "Large"]] as const}
        onChange={(v) => onPatch({ text_size: v })}
      />
      <div className="grid gap-2">
        <span className="t-label">Position</span>
        {isAction ? (
          <>
            <div className="flex gap-2">
              <button type="button" className="btn btn-sm" onClick={() => step(-1)}>← Move back</button>
              <button type="button" className="btn btn-sm" onClick={() => step(1)}>Move forward →</button>
            </div>
            <p className="t-small muted">Or drag the box onto another action to swap them.</p>
          </>
        ) : (
          <p className="t-small muted">The goal and themes stay in place.</p>
        )}
      </div>
      <hr className="divider" />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm" onClick={onBlockLook}>Use this look for the block</button>
        <button type="button" className="btn btn-sm" onClick={() => onPatch(LOOK_DEFAULTS)}>Reset box</button>
      </div>
    </>
  );
}
