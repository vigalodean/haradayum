"use client";
import { BLOCKS, SLOTS, key, source } from "@/lib/harada";
import type { Cell, GridMode } from "@/lib/types";
import { BoxView, type BoxState } from "./BoxView";

export function Board({
  map, urlOf, mode, boxSize, selected, states, onSelect, onSwap, onFile,
}: {
  map: Map<string, Cell>;
  urlOf: (c: Cell) => string | undefined;
  mode: GridMode;
  boxSize: number;
  selected?: string;
  states: Record<string, BoxState>;
  onSelect: (c: Cell) => void;
  onSwap: (a: Cell, b: Cell) => void;
  onFile: (c: Cell, f: File) => void;
}) {
  const blocks = mode === "9x9" ? BLOCKS : [4];
  return (
    <div
      className={`board ${mode === "9x9" ? "nine" : "three"}`}
      style={{ gridTemplateColumns: mode === "9x9" ? "repeat(3, max-content)" : "max-content", ["--user-cs" as string]: `${boxSize}px` }}
      aria-label="Harada board"
    >
      {blocks.map((b) => (
        <div key={b} className="block" role="group" aria-label={b === 4 ? "Centre block: goal and themes" : `Block ${b + 1}: ${map.get(key(4, b))?.text || "theme"}`}>
          {SLOTS.map((s) => {
            const src = source(b, s);
            const cell = map.get(key(src.block, src.slot));
            if (!cell) return null;
            return (
              <BoxView
                key={`${b}-${s}`}
                cell={cell}
                block={b}
                slot={s}
                url={urlOf(cell)}
                selected={selected === cell.id}
                state={states[cell.id]}
                onSelect={() => onSelect(cell)}
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/x-cell", cell.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDrop={(e) => {
                  const f = e.dataTransfer.files?.[0];
                  if (f) return onFile(cell, f);
                  const from = e.dataTransfer.getData("text/x-cell");
                  const other = from && [...map.values()].find((c) => c.id === from);
                  if (other) onSwap(other, cell);
                }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
