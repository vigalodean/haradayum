"use client";
import Link from "next/link";
import { useState } from "react";
import { ArtCanvas, type ArtMode } from "@/components/art/ArtCanvas";

const STEPS = [
  ["1", "One goal", "Write the one thing you want from 2027 in the centre box."],
  ["8", "Eight themes", "Around it, the eight areas that will carry you there. Each one is copied out to its own block."],
  ["64", "Sixty-four actions", "Eight small, concrete actions for every theme. Add a picture to every box."],
  ["365", "A dot a day", "Turn actions into habits, tick a dot each day you act, and write about it."],
] as const;

export default function Home() {
  const [mode, setMode] = useState<ArtMode>("dots");
  const [replay, setReplay] = useState(0);
  const [credit, setCredit] = useState<{ title: string; artist: string; page: string } | null>(null);
  const dayOfYear = 0;

  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 md:px-10 py-8 md:py-16">
      <header className="flex items-center justify-between mb-10 md:mb-16">
        <span className="brand">
          <i aria-hidden /> Side quest
        </span>
        <Link href="/login" className="btn btn-sm">
          Sign in
        </Link>
      </header>

      <section className="grid gap-10 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-5 grid gap-6">
          <h1 className="t-display">One goal for 2027, drawn one dot at a time.</h1>
          <p className="muted measure">
            Turn a single goal into a 9 × 9 Harada board with a picture in every box, then into habits you tick
            each day. See where you are going, and stay accountable for getting there.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/board" className="btn btn-primary">
              Start my board
            </Link>
            <a href="#how" className="btn">
              How it works
            </a>
          </div>
        </div>
        <figure className="lg:col-span-7 grid gap-3">
          <ArtCanvas mode={mode} replay={replay} onCredit={setCredit} />
          <figcaption className="flex flex-wrap items-center justify-between gap-3">
            <span className="t-small muted">
              {credit ? (
                <a href={credit.page} target="_blank" rel="noopener" className="underline underline-offset-4">
                  {credit.title}, {credit.artist}. The Met
                </a>
              ) : (
                "Today's painting from The Met"
              )}
            </span>
            <span className="flex gap-2">
              <span className="seg" role="group" aria-label="Draw the painting in">
                {(["dots", "letters"] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
                    {m === "dots" ? "Dots" : "Letters"}
                  </button>
                ))}
              </span>
              <button type="button" className="btn btn-sm" onClick={() => setReplay((r) => r + 1)}>
                Play again
              </button>
            </span>
          </figcaption>
        </figure>
      </section>

      <section className="mt-16 md:mt-24 grid gap-4" aria-labelledby="year">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="year" className="t-h2">
            2027 has 365 days
          </h2>
          <p className="t-small muted">A dot is a day you moved forward.</p>
        </div>
        <div className="year" aria-hidden>
          {Array.from({ length: 365 }, (_, i) => (
            <i key={i} className={i < dayOfYear ? "lit" : ""} style={i === 0 ? { borderColor: "var(--accent)" } : undefined} />
          ))}
        </div>
      </section>

      <section id="how" className="mt-16 md:mt-24 grid gap-8" aria-labelledby="how-h">
        <h2 id="how-h" className="t-h1">
          The Harada method
        </h2>
        <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([n, h, p]) => (
            <li key={n} className="panel p-6 grid gap-2 content-start">
              <span className="t-h1" style={{ color: "var(--accent)" }}>
                {n}
              </span>
              <h3 className="t-h3">{h}</h3>
              <p className="muted">{p}</p>
            </li>
          ))}
        </ol>
        <div>
          <Link href="/board" className="btn btn-primary">
            Start my board
          </Link>
        </div>
      </section>
    </main>
  );
}
