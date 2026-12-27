"use client";
import { MONTHS } from "@/lib/dates";

export type Month = { y: number; m: number };

export function MonthStrip({ months, value, onChange, year }: {
  months: Month[]; value: number; onChange: (i: number) => void; year: number;
}) {
  return (
    <div className="months" role="group" aria-label="Month">
      <button type="button" className="btn btn-quiet btn-sm" aria-label="Previous month" disabled={value === 0} onClick={() => onChange(value - 1)}>←</button>
      <div className="months-track">
        {months.map((mo, i) => (
          <button key={`${mo.y}-${mo.m}`} type="button" aria-pressed={i === value} onClick={() => onChange(i)} aria-label={`${MONTHS[mo.m]} ${mo.y}`}>
            {MONTHS[mo.m]}{mo.y !== year ? ` ${String(mo.y).slice(2)}` : ""}
          </button>
        ))}
      </div>
      <button type="button" className="btn btn-quiet btn-sm" aria-label="Next month" disabled={value === months.length - 1} onClick={() => onChange(value + 1)}>→</button>
    </div>
  );
}
