"use client";
import { useState } from "react";
import { AREAS } from "@/lib/areas";
import type { Cell } from "@/lib/types";
import { Dialog } from "@/components/ui/Dialog";

/** Twelve life areas on a wheel of dots; the chosen ones fill the empty themes. */
export function AreaPicker({ open, onOpenChange, themes, onApply }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  themes: Cell[];
  onApply: (names: string[]) => void;
}) {
  const used = new Set(themes.map((t) => t.text.trim().toLowerCase()).filter(Boolean));
  const free = themes.filter((t) => !t.text.trim()).length;
  const [picked, setPicked] = useState<string[]>([]);
  const close = () => {
    setPicked([]);
    onOpenChange(false);
  };
  const toggle = (n: string) =>
    setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : p.length < free ? [...p, n] : p));

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => (o ? onOpenChange(true) : close())}
      title="Choose from life areas"
      description={free ? `Pick up to ${free} to fill your empty themes. You can rename any of them afterwards.` : "All eight themes are filled. Clear a theme to use a life area instead."}
    >
      <div className="grid gap-8 md:grid-cols-[300px_1fr] items-start">
        <div className="wheel" aria-hidden>
          {AREAS.map((a, i) => {
            const ang = (i / AREAS.length) * Math.PI * 2 - Math.PI / 2;
            const x = 130 + Math.cos(ang) * 92, y = 130 + Math.sin(ang) * 92;
            const lx = 130 + Math.cos(ang) * 128, ly = 130 + Math.sin(ang) * 128;
            const on = picked.includes(a.name) || used.has(a.name.toLowerCase());
            return (
              <span key={a.name}>
                <button type="button" tabIndex={-1} aria-pressed={on} style={{ left: x, top: y }} onClick={() => !used.has(a.name.toLowerCase()) && toggle(a.name)} />
                <span className="lab" style={{ left: lx, top: ly }}>{a.name}</span>
              </span>
            );
          })}
          <span className="lab" style={{ left: 130, top: 130, color: "var(--ink)" }}>
            {picked.length} / {free}
          </span>
        </div>
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="sr-only">Life areas</legend>
          {AREAS.map((a) => {
            const isUsed = used.has(a.name.toLowerCase());
            return (
              <label key={a.name} className="check p-2 rounded-xl" style={{ opacity: isUsed ? 0.55 : 1 }}>
                <input
                  type="checkbox"
                  checked={isUsed || picked.includes(a.name)}
                  disabled={isUsed || (!picked.includes(a.name) && picked.length >= free)}
                  onChange={() => toggle(a.name)}
                />
                <span>
                  <span className="t-label">{a.name}{isUsed ? " (on your board)" : ""}</span>
                  <span className="t-small muted block">{a.prompts}</span>
                </span>
              </label>
            );
          })}
        </fieldset>
      </div>
      <div className="flex justify-end gap-2 mt-6">
        <button type="button" className="btn" onClick={close}>Cancel</button>
        <button type="button" className="btn btn-primary" disabled={!picked.length} onClick={() => (onApply(picked), close())}>
          Fill {picked.length || ""} theme{picked.length === 1 ? "" : "s"}
        </button>
      </div>
    </Dialog>
  );
}
