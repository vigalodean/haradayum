"use client";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/ui/AppShell";
import { MonthStrip, type Month } from "@/components/habits/MonthStrip";
import { HabitGrid } from "@/components/habits/HabitGrid";
import { EmptyTracker } from "@/components/habits/EmptyTracker";
import { MiniCalendar } from "@/components/habits/MiniCalendar";
import { JournalEditor } from "@/components/habits/JournalEditor";
import { actions as actionsOf, goalOf, indexCells, themes as themesOf } from "@/lib/harada";
import { today as todayIso } from "@/lib/dates";
import { useBoard, useCellSaver, useEntries, useLogs, useToggleLog } from "@/lib/queries";

export default function HabitsPage() {
  return (
    <AppShell>
      <Habits />
    </AppShell>
  );
}

function Habits() {
  const { data, isLoading, error } = useBoard();
  const { data: logList = [] } = useLogs();
  const { data: entries = [] } = useEntries();
  const toggle = useToggleLog();
  const save = useCellSaver();
  const today = todayIso();
  const year = data?.board.year ?? 2027;

  // The board's year, with this month first if the year has not started yet
  const months = useMemo<Month[]>(() => {
    const now = new Date();
    const list = Array.from({ length: 12 }, (_, m) => ({ y: year, m }));
    if (now.getFullYear() < year) list.unshift({ y: now.getFullYear(), m: now.getMonth() });
    return list;
  }, [year]);
  const start = useMemo(() => {
    const now = new Date();
    const i = months.findIndex((mo) => mo.y === now.getFullYear() && mo.m === now.getMonth());
    return i >= 0 ? i : months.findIndex((mo) => mo.y === year && mo.m === 0);
  }, [months, year]);
  const [mi, setMi] = useState<number | null>(null);
  const monthIndex = mi ?? start;
  const month = months[monthIndex];
  const [day, setDay] = useState(today);

  const cells = useMemo(() => data?.cells ?? [], [data]);
  const map = useMemo(() => indexCells(cells), [cells]);
  const acts = useMemo(() => actionsOf(cells), [cells]);
  const written = useMemo(() => acts.filter((a) => a.text.trim()), [acts]);
  const rows = useMemo(() => written.filter((a) => a.is_habit), [written]);
  const logs = useMemo(() => new Set(logList.map((l) => `${l.cell_id}|${l.day}`)), [logList]);
  const loggedDays = useMemo(() => new Set(logList.map((l) => l.day)), [logList]);
  const writtenDays = useMemo(() => new Set(entries.map((e) => e.day)), [entries]);
  const doneToday = useMemo(() => new Set(logList.filter((l) => l.day === day).map((l) => l.cell_id)), [logList, day]);

  if (isLoading) return <p className="p-10 muted">Loading your habits…</p>;
  if (error || !data) return <p className="p-10" role="alert" style={{ color: "var(--danger)" }}>Your habits did not load. Refresh to try again.</p>;

  const goal = goalOf(map);
  const themeCount = themesOf(cells).filter((t) => t.text.trim()).length;
  const ready = !!goal?.text.trim() && written.length > 0;

  const changeMonth = (i: number) => {
    setMi(i);
    const mo = months[i];
    const first = `${mo.y}-${String(mo.m + 1).padStart(2, "0")}-01`;
    if (first <= today) setDay(today.startsWith(first.slice(0, 7)) ? today : first);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 md:px-10 py-6 md:py-8 grid gap-6">
      <div>
        <h1 className="t-h1">Habits</h1>
        <p className="muted">{goal?.text ? `Every dot moves you towards “${goal.text}”.` : "Tick a dot each day you act."}</p>
      </div>

      {!ready ? (
        <EmptyTracker hasGoal={!!goal?.text.trim()} themeCount={themeCount} hasAction={written.length > 0} />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px] items-start">
          <section className="panel p-4 md:p-6 grid gap-5 min-w-0" aria-label="Habit tracker">
            <MonthStrip months={months} value={monthIndex} onChange={changeMonth} year={year} />
            {rows.length ? (
              <HabitGrid
                rows={rows}
                month={month}
                logs={logs}
                today={today}
                selectedDay={day}
                onTick={(c, d, on) => {
                  toggle.mutate({ cellId: c.id, day: d, on });
                  setDay(d);
                }}
              />
            ) : (
              <p className="muted">No habits yet. Choose actions below, or tick them in the journal.</p>
            )}
            {month && `${month.y}-${String(month.m + 1).padStart(2, "0")}` > today.slice(0, 7) && (
              <p className="t-small muted">This month has not started yet. Future days unlock as they arrive.</p>
            )}
            <details className="grid gap-2">
              <summary className="t-label cursor-pointer py-2">Choose which actions to track ({rows.length} of {written.length})</summary>
              <div className="grid gap-1 sm:grid-cols-2 mt-2">
                {written.map((a) => (
                  <label key={a.id} className="check">
                    <input type="checkbox" checked={a.is_habit} onChange={(e) => save(a.id, { is_habit: e.target.checked })} />
                    <span>{a.text}</span>
                  </label>
                ))}
              </div>
            </details>
          </section>

          <aside className="panel p-4 md:p-6 grid gap-8">
            <MiniCalendar month={month} today={today} selected={day} logged={loggedDays} written={writtenDays} onSelect={setDay} />
            <hr className="divider" />
            <JournalEditor key={day} day={day} actions={written} doneToday={doneToday} />
          </aside>
        </div>
      )}
    </div>
  );
}
