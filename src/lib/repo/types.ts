import type { ActionItem, Board, BoardData, Cell, CellPatch, HabitLog, JournalEntry } from "../types";

export type NewMedia = { blob: Blob; kind: "photo" | "voice" };

export interface Repo {
  kind: "supabase" | "local";
  loadBoard(year: number): Promise<BoardData>;
  updateBoard(id: string, patch: Partial<Omit<Board, "id">>): Promise<void>;
  updateCell(id: string, patch: CellPatch): Promise<void>;
  swapCells(a: string, b: string): Promise<void>;

  listItems(): Promise<ActionItem[]>;
  addItem(item: Omit<ActionItem, "id">): Promise<ActionItem>;
  updateItem(id: string, patch: Partial<Omit<ActionItem, "id" | "cell_id">>): Promise<void>;
  deleteItem(id: string): Promise<void>;

  listLogs(): Promise<HabitLog[]>;
  setLog(cellId: string, day: string, on: boolean): Promise<void>;

  listEntries(): Promise<JournalEntry[]>;
  saveEntry(day: string, body: string, cellIds: string[], media: NewMedia[]): Promise<void>;
  deleteEntry(entry: JournalEntry): Promise<void>;

  /** Saves an already shrunk picture for a box and returns its storage path. */
  uploadCellImage(cell: Cell, blob: Blob): Promise<string>;
  pickPixabay(cell: Cell, pictureId: number): Promise<CellPatch>;
  removeCellImage(cell: Cell): Promise<void>;
  /** Turns storage paths into addresses an <img> can load. */
  mediaUrls(paths: string[]): Promise<Record<string, string>>;
}
