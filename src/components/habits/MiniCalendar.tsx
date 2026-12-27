"use client";
import { MONTHS_LONG, daysIn, isoOf } from "@/lib/dates";
import type { Month } from "./MonthStrip";

export function MiniCalendar({ month, today, selected, logged, written, onSelect }: {
  month: Month; today: string; selected: string; logged: Set<string>; written: Set<string>; onSelect: (d: string) => void;
}) {
  const n = daysIn(month.y, month.m);
  const lead = (new Date(month.y, month.m, 1).getDay() + 6) % 7; // weeks start on Monday
  return (
    <div className="grid gap-3">
      <h2 className="t-h2">{MONTHS_LONG[month.m]} {month.y}</h2>
      <div className="cal" role="group" aria-label="Choose a day for your journal">
        {"MTWTFSS".split("").map((d, i) => <span key={i} aria-hidden>{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <i key={`l${i}`} />)}
        {Array.from({ length: n }, (_, i) => {
          const day = isoOf(month.y, month.m, i + 1);
          const cls = [logged.has(day) && "has-log", written.has(day) && "has-entry"].filter(Boolean).join(" ");
          return (
            <button
              key={day}
              type="button"
              className={cls}
              disabled={day > today}
              aria-pressed={day === selected}
              aria-current={day === today ? "date" : undefined}
              aria-label={`${i + 1} ${MONTHS_LONG[month.m]}${logged.has(day) ? ", habits done" : ""}${written.has(day) ? ", journal written" : ""}`}
              onClick={() => onSelect(day)}
              style={day === today && day !== selected ? { color: "var(--accent)", fontWeight: 600 } : undefined}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <p className="t-small muted">A small dot means habits done; a ring means you wrote about the day.</p>
    </div>
  );
}
