import { createClient } from "../supabase/client";
import type { ActionItem, Board, Cell, CellPatch, HabitLog, JournalEntry } from "../types";
import type { NewMedia, Repo } from "./types";

const sb = () => createClient();
const must = <T,>(r: { data: T; error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};
async function uid() {
  const { data } = await sb().auth.getUser();
  if (!data.user) throw new Error("Sign in first");
  return data.user.id;
}
const ext = (b: Blob) => (b.type === "image/webp" ? "webp" : b.type === "image/png" ? "png" : b.type.startsWith("audio/") ? "webm" : "jpg");

export const supabaseRepo: Repo = {
  kind: "supabase",

  async loadBoard(year) {
    const id = must(await sb().rpc("start_board", { p_year: year })) as string;
    const board = must(await sb().from("boards").select("id, year, accent, grid_mode, box_size").eq("id", id).single()) as Board;
    const cells = must(await sb().from("cells").select("*").eq("board_id", id)) as Cell[];
    return { board, cells: cells.map(num) };
  },
  async updateBoard(id, patch) {
    must(await sb().from("boards").update(patch).eq("id", id));
  },
  async updateCell(id, patch) {
    must(await sb().from("cells").update(patch).eq("id", id));
  },
  async swapCells(a, b) {
    must(await sb().rpc("swap_cells", { p_a: a, p_b: b }));
  },

  async listItems() {
    return must(await sb().from("action_items").select("*").order("id")) as ActionItem[];
  },
  async addItem(item) {
    return must(await sb().from("action_items").insert(item).select().single()) as ActionItem;
  },
  async updateItem(id, patch) {
    must(await sb().from("action_items").update(patch).eq("id", id));
  },
  async deleteItem(id) {
    must(await sb().from("action_items").delete().eq("id", id));
  },

  async listLogs() {
    return must(await sb().from("habit_logs").select("cell_id, day")) as HabitLog[];
  },
  async setLog(cellId, day, on) {
    if (on) must(await sb().from("habit_logs").upsert({ cell_id: cellId, day }, { ignoreDuplicates: true }));
    else must(await sb().from("habit_logs").delete().eq("cell_id", cellId).eq("day", day));
  },

  async listEntries() {
    const rows = must(
      await sb()
        .from("journal_entries")
        .select("id, day, body, created_at, journal_goals(cell_id), journal_media(id, path, kind)")
        .order("created_at", { ascending: false })
    ) as unknown as (Omit<JournalEntry, "goals" | "media"> & {
      journal_goals: { cell_id: string }[];
      journal_media: JournalEntry["media"];
    })[];
    return rows.map((r) => ({
      id: r.id, day: r.day, body: r.body, created_at: r.created_at,
      goals: r.journal_goals.map((g) => g.cell_id), media: r.journal_media,
    }));
  },
  async saveEntry(day, body, cellIds, media: NewMedia[]) {
    const id = must(await sb().rpc("save_entry", { p_day: day, p_body: body, p_cells: cellIds })) as string;
    const me = await uid();
    for (const [i, m] of media.entries()) {
      const path = `${me}/journal/${id}-${Date.now()}-${i}.${ext(m.blob)}`;
      must(await sb().storage.from("media").upload(path, m.blob, { contentType: m.blob.type }));
      must(await sb().from("journal_media").insert({ entry_id: id, path, kind: m.kind }));
    }
  },
  async deleteEntry(entry) {
    if (entry.media.length) await sb().storage.from("media").remove(entry.media.map((m) => m.path));
    must(await sb().from("journal_entries").delete().eq("id", entry.id));
  },

  async uploadCellImage(cell, blob) {
    const path = `${await uid()}/${cell.id}-${Date.now()}.${ext(blob)}`;
    must(await sb().storage.from("media").upload(path, blob, { contentType: blob.type }));
    const patch: CellPatch = {
      image_path: path, image_alt: null, image_source: "upload", image_credit: null, image_page_url: null,
      image_zoom: 1, image_x: 0.5, image_y: 0.5,
    };
    const r = await sb().from("cells").update(patch).eq("id", cell.id);
    if (r.error) {
      await sb().storage.from("media").remove([path]);
      throw new Error(r.error.message);
    }
    if (cell.image_path) await sb().storage.from("media").remove([cell.image_path]);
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
    return json.patch as CellPatch;
  },
  async removeCellImage(cell) {
    must(
      await sb().from("cells").update({
        image_path: null, image_alt: null, image_source: null, image_credit: null, image_page_url: null,
      }).eq("id", cell.id)
    );
    if (cell.image_path) await sb().storage.from("media").remove([cell.image_path]);
  },
  async mediaUrls(paths) {
    if (!paths.length) return {};
    const data = must(await sb().storage.from("media").createSignedUrls(paths, 60 * 60 * 6)) as { path: string | null; signedUrl: string }[];
    const out: Record<string, string> = {};
    for (const d of data) if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
    return out;
  },
};

// Postgres numeric columns arrive as strings
function num(c: Cell): Cell {
  return { ...c, image_zoom: +c.image_zoom, image_x: +c.image_x, image_y: +c.image_y };
}
