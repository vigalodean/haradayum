import type { Cell } from "./types";

/** The centre of each outer block repeats a theme: read it from the centre block. */
export const source = (block: number, slot: number) =>
  block !== 4 && slot === 4 ? { block: 4, slot: block } : { block, slot };

export type Role = "goal" | "theme" | "action";

export const roleOf = (block: number, slot: number): Role =>
  block === 4 ? (slot === 4 ? "goal" : "theme") : slot === 4 ? "theme" : "action";

export const key = (block: number, slot: number) => `${block}-${slot}`;

export function indexCells(cells: Cell[]) {
  const map = new Map<string, Cell>();
  for (const c of cells) map.set(key(c.block, c.slot), c);
  return map;
}

export const goalOf = (map: Map<string, Cell>) => map.get(key(4, 4));
/** The theme an action (or a theme itself) belongs to. */
export const themeOf = (map: Map<string, Cell>, cell: Cell) =>
  cell.block === 4 ? (cell.slot === 4 ? undefined : cell) : map.get(key(4, cell.block));

export const actions = (cells: Cell[]) =>
  cells
    .filter((c) => c.block !== 4)
    .sort((a, b) => a.block - b.block || a.slot - b.slot);

export const themes = (cells: Cell[]) =>
  cells.filter((c) => c.block === 4 && c.slot !== 4).sort((a, b) => a.slot - b.slot);

export const SLOTS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
export const BLOCKS = SLOTS;

/** Default text position: bottom once there is a picture. */
export const textPosition = (c: Cell) => c.text_position ?? (c.image_path ? "bottom" : "middle");

export const RATIONALE = /^As an? ([\s\S]*?), I want to ([\s\S]*?) so that I can ([\s\S]*?)\.?$/;

export function parseRationale(s: string | null) {
  const m = s ? RATIONALE.exec(s.trim()) : null;
  return m ? { actor: m[1], action: m[2], outcome: m[3] } : { actor: "", action: "", outcome: "" };
}

export function writeRationale(r: { actor: string; action: string; outcome: string }) {
  if (!r.actor && !r.action && !r.outcome) return null;
  const article = /^[aeiou]/i.test(r.actor) ? "an" : "a";
  return `As ${article} ${r.actor}, I want to ${r.action} so that I can ${r.outcome}`;
}
