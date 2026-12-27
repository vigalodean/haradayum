"use client";
import { MONTHS, daysIn, isoOf } from "@/lib/dates";
import type { Cell } from "@/lib/types";
import type { Month } from "./MonthStrip";

export function HabitGrid({ rows, month, logs, today, selectedDay, onTick }: {
  rows: Cell[];
  month: Month;
  logs: Set<string>;
  today: string;
  selectedDay: string;
  onTick: (cell: Cell, day: string, on: boolean) => void;
}) {
  const n = daysIn(month.y, month.m);
  const days = Array.from({ length: n }, (_, i) => i + 1);
  return (
    <div className="overflow-x-auto">
      <table className="hgrid">
        <caption className="sr-only">Habits for {MONTHS[month.m]} {month.y}. Each dot is one day.</caption>
        <thead>
          <tr>
            <td />
            {days.map((d) => {
              const day = isoOf(month.y, month.m, d);
              return (
                <th key={d} scope="col" className={`num ${day === today ? "is-today" : ""} ${day === selectedDay ? "is-sel" : ""}`}>
                  {d}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id}>
              <th scope="row" title={c.text}>
                <span className="block truncate">{c.text || "Untitled action"}</span>
              </th>
              {days.map((d) => {
                const day = isoOf(month.y, month.m, d);
                const future = day > today;
                const on = logs.has(`${c.id}|${day}`);
                return (
                  <td key={d}>
                    <button
                      type="button"
                      className="dot-btn"
                      disabled={future}
                      aria-pressed={on}
                      aria-label={`${c.text || "Untitled action"}, ${d} ${MONTHS[month.m]}, ${future ? "not yet" : on ? "done" : "not done"}`}
                      onClick={() => onTick(c, day, !on)}
                    >
                      <i className={`dot ${on ? "on" : future ? "future" : ""}`} />
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
