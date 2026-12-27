"use client";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BLOCKS, SLOTS, key, source } from "@/lib/harada";
import type { Cell } from "@/lib/types";
import { Dialog } from "@/components/ui/Dialog";
import { BoxView } from "./BoxView";

type Format = { id: string; name: string; w: number; h: number; top: number; bottom: number; side: number };

export const FORMATS: Format[] = [
  { id: "story", name: "Instagram story", w: 1080, h: 1920, top: 250, bottom: 340, side: 60 },
  { id: "tiktok", name: "TikTok photo post", w: 1080, h: 1920, top: 250, bottom: 340, side: 60 },
  { id: "post", name: "Instagram post", w: 1080, h: 1350, top: 150, bottom: 90, side: 80 },
  { id: "phone", name: "Phone background", w: 1290, h: 2796, top: 932, bottom: 340, side: 70 },
  { id: "laptop", name: "Laptop background", w: 2560, h: 1600, top: 170, bottom: 150, side: 160 },
];

/** The board drawn at an exact pixel size, for the PNG. */
function ExportBoard({ f, map, urls, year }: { f: Format; map: Map<string, Cell>; urls: Record<string, string>; year: number }) {
  const title = map.get(key(4, 4))?.text || `My ${year}`;
  const titleSize = Math.round(Math.min(f.w, f.h) * 0.045);
  const availW = f.w - f.side * 2;
  const availH = f.h - f.top - f.bottom - titleSize * 2.6;
  const cs = Math.floor(Math.min(availW, availH) / 9.63);
  const gap = Math.max(2, Math.round(cs * 0.045)), bgap = Math.round(cs * 0.18);
  const all = cs >= 120;
  return (
    <div
      className="export-board"
      style={{
        width: f.w, height: f.h, background: "#0A0A0C", position: "relative", overflow: "hidden",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start",
        paddingTop: f.top, ["--cs" as string]: `${cs}px`, ["--cell-gap" as string]: `${gap}px`, ["--block-gap" as string]: `${bgap}px`,
      }}
    >
      <p style={{ font: `400 ${titleSize}px/1.25 var(--font-display)`, color: "#F3F2F5", textAlign: "center", maxWidth: availW, marginBottom: titleSize * 0.9 }}>
        {title}
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, max-content)", gap: bgap, alignItems: "start" }}>
        {BLOCKS.map((b) => (
          <div key={b} className="block">
            {SLOTS.map((s) => {
              const src = source(b, s);
              const c = map.get(key(src.block, src.slot));
              if (!c) return null;
              const main = b === 4 || s === 4;
              return <BoxView key={s} cell={c} block={b} slot={s} url={c.image_path ? urls[c.image_path] : undefined} interactive={false} showText={all || main} />;
            })}
          </div>
        ))}
      </div>
      <p style={{ position: "absolute", bottom: Math.max(40, f.bottom * 0.5), width: "100%", textAlign: "center", font: `400 ${Math.round(titleSize * 0.42)}px/1.4 var(--font-sans)`, color: "#A6A5B0" }}>
        {year} · Side quest
      </p>
    </div>
  );
}

export function ExportDialog({ open, onOpenChange, map, urls, year }: {
  open: boolean; onOpenChange: (o: boolean) => void; map: Map<string, Cell>; urls: Record<string, string>; year: number;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const refs = useRef<Record<string, HTMLDivElement | null>>({});

  const save = async (f: Format) => {
    const node = refs.current[f.id]?.firstElementChild as HTMLElement | null;
    if (!node) return;
    setBusy(f.id);
    setError("");
    try {
      const { domToPng } = await import("modern-screenshot");
      await document.fonts.ready;
      const png = await domToPng(node, { width: f.w, height: f.h, scale: 1, backgroundColor: "#0A0A0C", timeout: 30000 });
      const a = document.createElement("a");
      a.href = png;
      a.download = `side-quest-${year}-${f.id}-${f.w}x${f.h}.png`;
      a.click();
    } catch {
      setError("The picture could not be made. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const PREVIEW_H = 300;
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Export your board" description="Each size keeps the board clear of the phone's buttons and clock. Small sizes show pictures and the nine main labels." wide>
      <div className="flex gap-6 overflow-x-auto pb-2">
        {FORMATS.map((f) => {
          const k = PREVIEW_H / f.h;
          return (
            <figure key={f.id} className="grid gap-3 flex-none justify-items-start">
              <div style={{ width: f.w * k, height: PREVIEW_H, overflow: "hidden", borderRadius: 12, border: "1px solid var(--line)" }} aria-hidden>
                <div style={{ transform: `scale(${k})`, transformOrigin: "0 0", width: f.w, height: f.h }}>
                  <ExportBoard f={f} map={map} urls={urls} year={year} />
                </div>
              </div>
              <figcaption className="grid gap-1">
                <span className="t-label">{f.name}</span>
                <span className="t-small muted num">{f.w} × {f.h} px</span>
              </figcaption>
              <button type="button" className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => save(f)}>
                {busy === f.id ? "Making PNG…" : "Download PNG"}
              </button>
            </figure>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-4" style={{ color: "var(--danger)" }}>{error}</p>}
      {/* Full-size copies, off screen, for the capture */}
      {open &&
        createPortal(
          <div aria-hidden style={{ position: "fixed", left: -100000, top: 0, pointerEvents: "none" }}>
            {FORMATS.map((f) => (
              <div key={f.id} ref={(el) => { refs.current[f.id] = el; }}>
                <ExportBoard f={f} map={map} urls={urls} year={year} />
              </div>
            ))}
          </div>,
          document.body
        )}
    </Dialog>
  );
}
