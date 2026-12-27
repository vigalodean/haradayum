import { SLOTS } from "../harada";
import type { ActionItem, Board, Cell, CellPatch, HabitLog, JournalEntry } from "../types";
import { delBlob, getBlob, putBlob } from "./idb";
import type { Repo } from "./types";

type Store = { board: Board; cells: Cell[]; items: ActionItem[]; logs: HabitLog[]; entries: JournalEntry[] };
const KEY = "sidequest-demo-v1";
const id = () => crypto.randomUUID();

const blank = (board_id: string, block: number, slot: number): Cell => ({
  id: id(), board_id, block, slot, text: "", rationale: null, starting_point: null, is_habit: false,
  col_span: 1, row_span: 1, fill: "dark", corner: "square", text_position: null, text_size: "small",
  image_path: null, image_alt: null, image_style: "tint", image_zoom: 1, image_x: 0.5, image_y: 0.5,
  image_source: null, image_credit: null, image_page_url: null,
});

function read(year = 2027): Store {
  const raw = localStorage.getItem(KEY);
  if (raw) return JSON.parse(raw);
  const board: Board = { id: id(), year, accent: "#FF7A45", grid_mode: "9x9", box_size: 88 };
  const cells = SLOTS.flatMap((b) => SLOTS.filter((s) => b === 4 || s !== 4).map((s) => blank(board.id, b, s)));
  const s = { board, cells, items: [], logs: [], entries: [] };
  write(s);
  return s;
}
function write(s: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    throw new Error("This browser is out of space for the demo. Remove some pictures.");
  }
}
function change(f: (s: Store) => void) {
  const s = read();
  f(s);
  write(s);
}

const urls = new Map<string, string>();
const fresh = (k: string, b: Blob) => {
  const u = URL.createObjectURL(b);
  urls.set(k, u);
  return u;
};

export const localRepo: Repo = {
  kind: "local",
  async loadBoard(year) {
    const s = read(year);
    return { board: s.board, cells: s.cells };
  },
  async updateBoard(_id, patch) {
    change((s) => Object.assign(s.board, patch));
  },
  async updateCell(cid, patch) {
    change((s) => Object.assign(s.cells.find((c) => c.id === cid)!, patch));
  },
  async swapCells(a, b) {
    change((s) => {
      const x = s.cells.find((c) => c.id === a), y = s.cells.find((c) => c.id === b);
      if (!x || !y || x.block === 4 || y.block === 4) throw new Error("These boxes cannot be swapped");
      [x.block, x.slot, y.block, y.slot] = [y.block, y.slot, x.block, x.slot];
    });
  },

  async listItems() {
    return read().items;
  },
  async addItem(item) {
    const it = { ...item, id: id() };
    change((s) => s.items.push(it));
    return it;
  },
  async updateItem(iid, patch) {
    change((s) => Object.assign(s.items.find((i) => i.id === iid)!, patch));
  },
  async deleteItem(iid) {
    change((s) => (s.items = s.items.filter((i) => i.id !== iid)));
  },

  async listLogs() {
    return read().logs;
  },
  async setLog(cellId, day, on) {
    change((s) => {
      s.logs = s.logs.filter((l) => !(l.cell_id === cellId && l.day === day));
      if (on) s.logs.push({ cell_id: cellId, day });
    });
  },

  async listEntries() {
    return [...read().entries].sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  async saveEntry(day, body, cellIds, media) {
    const saved = await Promise.all(
      media.map(async (m) => {
        const path = `idb:${id()}`;
        await putBlob(path, m.blob);
        return { id: id(), path, kind: m.kind };
      })
    );
    change((s) => {
      s.entries.push({ id: id(), day, body, created_at: new Date().toISOString(), goals: cellIds, media: saved });
      for (const c of cellIds) {
        if (!s.logs.some((l) => l.cell_id === c && l.day === day)) s.logs.push({ cell_id: c, day });
        const cell = s.cells.find((x) => x.id === c);
        if (cell) cell.is_habit = true;
      }
    });
  },
  async deleteEntry(entry) {
    await Promise.all(entry.media.map((m) => delBlob(m.path)));
    change((s) => (s.entries = s.entries.filter((e) => e.id !== entry.id)));
  },

  async uploadCellImage(cell, blob) {
    const path = `idb:${id()}`;
    await putBlob(path, blob);
    await this.updateCell(cell.id, {
      image_path: path, image_alt: null, image_source: "upload", image_credit: null, image_page_url: null,
      image_zoom: 1, image_x: 0.5, image_y: 0.5,
    });
    if (cell.image_path) await delBlob(cell.image_path);
    return path;
  },
  async pickPixabay(cell, pictureId) {
    const res = await fetch("/api/pictures", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ cellId: cell.id, pictureId }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error ?? "That picture did not save. Try another one.");
    const blob = await (await fetch(json.dataUrl)).blob();
    const path = `idb:${id()}`;
    await putBlob(path, blob);
    const patch: CellPatch = { ...json.patch, image_path: path };
    await this.updateCell(cell.id, patch);
    if (cell.image_path) await delBlob(cell.image_path);
    return patch;
  },
  async removeCellImage(cell) {
    await this.updateCell(cell.id, {
      image_path: null, image_alt: null, image_source: null, image_credit: null, image_page_url: null,
    });
    if (cell.image_path) await delBlob(cell.image_path);
  },
  async mediaUrls(paths) {
    const out: Record<string, string> = {};
    for (const p of paths) {
      const known = urls.get(p);
      if (known) out[p] = known;
      else {
        const b = await getBlob(p);
        if (b) out[p] = fresh(p, b);
      }
    }
    return out;
  },
};
