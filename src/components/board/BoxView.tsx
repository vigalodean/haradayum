"use client";
import type { DragEvent } from "react";
import { roleOf, textPosition } from "@/lib/harada";
import type { Cell } from "@/lib/types";
import { Picture } from "./Picture";

export type BoxState = "uploading" | "failed" | undefined;

const SCALE = { small: 0.136, medium: 0.18, large: 0.24 };
const WIDTH = { small: 0.62, medium: 0.62, large: 0.6 }; // average glyph width in ems

/** Shrinks the text a little when its longest word would not fit across the box. */
function fit(text: string, size: Cell["text_size"], cols: number) {
  const longest = Math.max(...text.split(/\s+/).map((w) => w.length));
  return `min(calc(var(--cs) * ${SCALE[size]}), calc((var(--cs) * ${cols} - 10px) / ${(longest * WIDTH[size]).toFixed(2)}))`;
}

const EMPTY = { goal: "Write your goal", theme: "Add theme", action: "Add action" };
const ROLE = { goal: "Main goal", theme: "Theme", action: "Action" };

/** One box of the board. `cell` is the stored box; `block` and `slot` say where it is drawn. */
export function BoxView({
  cell, block, slot, url, selected, state, showText = true, interactive = true,
  onSelect, onDragStart, onDrop,
}: {
  cell: Cell;
  block: number;
  slot: number;
  url?: string;
  selected?: boolean;
  state?: BoxState;
  showText?: boolean;
  interactive?: boolean;
  onSelect?: () => void;
  onDragStart?: (e: DragEvent) => void;
  onDrop?: (e: DragEvent) => void;
}) {
  const role = roleOf(block, slot);
  const mirror = block !== 4 && slot === 4;
  const hasPic = !!url;
  const empty = !cell.text && !hasPic;
  const cls = [
    "box",
    `fill-${cell.fill}`,
    `corner-${cell.corner ?? "square"}`,
    `pos-${textPosition(cell)}`,
    `size-${cell.text_size}`,
    role === "theme" && "theme",
    role === "goal" && cell.fill === "dark" && "goal",
    empty && "empty",
    hasPic && "has-pic",
    state === "failed" && "failed",
  ].filter(Boolean).join(" ");

  const span = mirror ? { gridColumn: "span 1", gridRow: "span 1" } : { gridColumn: `span ${cell.col_span}`, gridRow: `span ${cell.row_span}` };
  const label = `${ROLE[role]}${mirror ? ", copy of the theme" : ""}: ${cell.text || "empty"}${hasPic ? ", with a picture" : ""}`;
  const Tag = interactive ? "button" : "div";
  const draggable = interactive && role === "action";

  return (
    <Tag
      {...(interactive ? { type: "button" as const, "aria-pressed": !!selected, "aria-label": label, onClick: onSelect } : {})}
      className={cls}
      style={span}
      draggable={draggable || undefined}
      onDragStart={draggable ? onDragStart : undefined}
      onDragOver={interactive ? (e) => { e.preventDefault(); e.currentTarget.classList.add("drag-over"); } : undefined}
      onDragLeave={interactive ? (e) => e.currentTarget.classList.remove("drag-over") : undefined}
      onDrop={interactive ? (e) => { e.preventDefault(); e.currentTarget.classList.remove("drag-over"); onDrop?.(e); } : undefined}
    >
      {hasPic && (
        <span>
          <Picture url={url!} style={cell.image_style} zoom={cell.image_zoom} x={cell.image_x} y={cell.image_y} alt={cell.image_alt ?? ""} />
        </span>
      )}
      {state === "failed" ? (
        <span className="box-text" style={{ color: "var(--danger)" }}>Upload failed. Try again</span>
      ) : empty ? (
        interactive && <span className="box-text" aria-hidden>
          <span className="box-plus">+</span>
          {showText && EMPTY[role]}
        </span>
      ) : (
        showText && cell.text && (
          <span className="box-text" style={{ fontSize: fit(cell.text, cell.text_size, mirror ? 1 : cell.col_span) }}>
            {cell.text}
          </span>
        )
      )}
      {state === "uploading" && (
        <span className="bar" aria-hidden>
          <i />
        </span>
      )}
    </Tag>
  );
}
