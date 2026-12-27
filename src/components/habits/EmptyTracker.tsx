"use client";
import Link from "next/link";

/** Shown until the board has a main goal and at least one action. */
export function EmptyTracker({ hasGoal, themeCount, hasAction }: { hasGoal: boolean; themeCount: number; hasAction: boolean }) {
  const step = !hasGoal ? 1 : themeCount < 8 && !hasAction ? 2 : 3;
  const copy = {
    1: ["Write your goal", "Start in the centre of your board: the one thing you want from 2027.", "Write my goal"],
    2: ["Choose your themes", `You have ${themeCount} of 8 themes. They are advice, not a gate: one action is enough to start tracking.`, "Choose my themes"],
    3: ["Write your first action", "Pick one small thing you can do this week, inside one of your themes.", "Write my first action"],
  }[step]!;
  return (
    <div className="relative panel p-6 md:p-10 overflow-hidden">
      <div aria-hidden className="absolute inset-0 grid p-6 gap-2 opacity-20" style={{ gridTemplateColumns: "repeat(31, 1fr)", alignContent: "start" }}>
        {Array.from({ length: 31 * 6 }, (_, i) => <i key={i} className="dot" style={{ width: 12, height: 12 }} />)}
      </div>
      <div className="relative grid gap-4 max-w-[520px]">
        <p className="t-label" style={{ color: "var(--accent)" }}>Step {step} of 3</p>
        <h2 className="t-h1">{copy[0]}</h2>
        <p className="muted">{copy[1]}</p>
        <ol className="grid gap-1 t-small muted">
          <li style={{ color: hasGoal ? "var(--accent)" : undefined }}>1. A main goal {hasGoal && "✓"}</li>
          <li style={{ color: themeCount >= 8 ? "var(--accent)" : undefined }}>2. Eight themes ({themeCount} of 8)</li>
          <li style={{ color: hasAction ? "var(--accent)" : undefined }}>3. At least one action {hasAction && "✓"}</li>
        </ol>
        <div className="flex flex-wrap gap-3">
          <Link href="/board" className="btn btn-primary">{copy[2]}</Link>
          {step === 2 && <Link href="/board" className="btn">Skip to my first action</Link>}
        </div>
      </div>
    </div>
  );
}
