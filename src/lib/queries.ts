"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useRef } from "react";
import { repo } from "./repo";
import type { ActionItem, Board, BoardData, Cell, CellPatch, HabitLog, JournalEntry } from "./types";
import { useToast } from "@/components/ui/Toast";

export const YEAR = 2027;
const K = { board: ["board"], items: ["items"], logs: ["logs"], entries: ["entries"] } as const;

export function useBoard() {
  return useQuery({ queryKey: K.board, queryFn: () => repo.loadBoard(YEAR), staleTime: Infinity });
}

/** Updates the cache at once and saves in the background. Text is debounced; a failed save keeps the words. */
export function useCellSaver() {
  const qc = useQueryClient();
  const toast = useToast();
  const timers = useRef(new Map<string, { t: ReturnType<typeof setTimeout>; patch: CellPatch }>());

  const local = useCallback(
    (id: string, patch: CellPatch) =>
      qc.setQueryData<BoardData>(K.board, (d) =>
        d && { ...d, cells: d.cells.map((c) => (c.id === id ? { ...c, ...patch } : c)) }
      ),
    [qc]
  );

  const flush = useCallback(
    async (id: string, patch: CellPatch) => {
      try {
        await repo.updateCell(id, patch);
      } catch (e) {
        toast(`Not saved: ${(e as Error).message}. Your words are still here; edit again to retry.`, "error");
      }
    },
    [toast]
  );

  return useCallback(
    (id: string, patch: CellPatch, debounce = 0) => {
      local(id, patch);
      const prev = timers.current.get(id);
      if (prev) clearTimeout(prev.t);
      const merged = { ...(prev?.patch ?? {}), ...patch };
      if (!debounce) {
        timers.current.delete(id);
        return flush(id, merged);
      }
      timers.current.set(id, { patch: merged, t: setTimeout(() => (timers.current.delete(id), flush(id, merged)), debounce) });
    },
    [local, flush]
  );
}

/** Changes the cached board only: for saves the repo has already made. */
export function useLocalCell() {
  const qc = useQueryClient();
  return useCallback(
    (id: string, patch: CellPatch) =>
      qc.setQueryData<BoardData>(K.board, (d) =>
        d && { ...d, cells: d.cells.map((c) => (c.id === id ? { ...c, ...patch } : c)) }
      ),
    [qc]
  );
}

export function useBoardSaver() {
  const qc = useQueryClient();
  const toast = useToast();
  return useCallback(
    async (patch: Partial<Omit<Board, "id">>) => {
      const d = qc.getQueryData<BoardData>(K.board);
      if (!d) return;
      qc.setQueryData<BoardData>(K.board, { ...d, board: { ...d.board, ...patch } });
      try {
        await repo.updateBoard(d.board.id, patch);
      } catch (e) {
        toast(`Settings not saved: ${(e as Error).message}`, "error");
      }
    },
    [qc, toast]
  );
}

export function useSwap() {
  const qc = useQueryClient();
  const toast = useToast();
  return useCallback(
    async (a: Cell, b: Cell) => {
      if (a.id === b.id || a.block === 4 || b.block === 4) return false;
      const before = qc.getQueryData<BoardData>(K.board);
      qc.setQueryData<BoardData>(K.board, (d) =>
        d && {
          ...d,
          cells: d.cells.map((c) =>
            c.id === a.id ? { ...c, block: b.block, slot: b.slot } : c.id === b.id ? { ...c, block: a.block, slot: a.slot } : c
          ),
        }
      );
      try {
        await repo.swapCells(a.id, b.id);
        toast("Boxes swapped");
        return true;
      } catch (e) {
        qc.setQueryData(K.board, before);
        toast(`Could not swap: ${(e as Error).message}`, "error");
        return false;
      }
    },
    [qc, toast]
  );
}

export function useItems() {
  return useQuery({ queryKey: K.items, queryFn: () => repo.listItems(), staleTime: Infinity });
}

export function useItemMutations() {
  const qc = useQueryClient();
  const toast = useToast();
  const set = (f: (l: ActionItem[]) => ActionItem[]) => qc.setQueryData<ActionItem[]>(K.items, (l) => f(l ?? []));
  const fail = (e: unknown) => toast(`Not saved: ${(e as Error).message}`, "error");
  return useMemo(
    () => ({
      add: async (item: Omit<ActionItem, "id">) => {
        try {
          const it = await repo.addItem(item);
          set((l) => [...l, it]);
        } catch (e) {
          fail(e);
        }
      },
      update: async (id: string, patch: Partial<ActionItem>) => {
        set((l) => l.map((i) => (i.id === id ? { ...i, ...patch } : i)));
        try {
          await repo.updateItem(id, patch);
        } catch (e) {
          fail(e);
        }
      },
      remove: async (id: string) => {
        set((l) => l.filter((i) => i.id !== id));
        try {
          await repo.deleteItem(id);
        } catch (e) {
          fail(e);
          qc.invalidateQueries({ queryKey: K.items });
        }
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [qc, toast]
  );
}

export function useLogs() {
  return useQuery({ queryKey: K.logs, queryFn: () => repo.listLogs(), staleTime: Infinity });
}

/** A tick shows at once and is undone with a message if the save fails. */
export function useToggleLog() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ cellId, day, on }: { cellId: string; day: string; on: boolean }) => repo.setLog(cellId, day, on),
    onMutate: ({ cellId, day, on }) => {
      const before = qc.getQueryData<HabitLog[]>(K.logs) ?? [];
      const rest = before.filter((l) => !(l.cell_id === cellId && l.day === day));
      qc.setQueryData<HabitLog[]>(K.logs, on ? [...rest, { cell_id: cellId, day }] : rest);
      return { before };
    },
    onError: (e, _v, ctx) => {
      if (ctx) qc.setQueryData(K.logs, ctx.before);
      toast(`That tick did not save, so it was undone. ${(e as Error).message}`, "error");
    },
  });
}

export function useEntries() {
  return useQuery({ queryKey: K.entries, queryFn: () => repo.listEntries(), staleTime: Infinity });
}

export function useJournal() {
  const qc = useQueryClient();
  return {
    save: async (...args: Parameters<typeof repo.saveEntry>) => {
      await repo.saveEntry(...args);
      const cellIds = args[2];
      qc.setQueryData<BoardData>(K.board, (d) =>
        d && { ...d, cells: d.cells.map((c) => (cellIds.includes(c.id) ? { ...c, is_habit: true } : c)) }
      );
      await Promise.all([
        qc.invalidateQueries({ queryKey: K.entries }),
        qc.invalidateQueries({ queryKey: K.logs }),
      ]);
    },
    remove: async (e: JournalEntry) => {
      await repo.deleteEntry(e);
      await qc.invalidateQueries({ queryKey: K.entries });
    },
  };
}

/** Signed addresses for stored pictures, refreshed well before they expire. */
export function useMediaUrls(paths: (string | null | undefined)[]) {
  const list = useMemo(() => [...new Set(paths.filter((p): p is string => !!p))].sort(), [paths]);
  const q = useQuery({
    queryKey: ["media", list],
    queryFn: () => repo.mediaUrls(list),
    staleTime: 1000 * 60 * 60 * 5,
    placeholderData: (prev) => prev,
  });
  return q.data ?? {};
}
