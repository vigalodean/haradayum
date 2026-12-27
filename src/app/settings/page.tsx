"use client";
import { useRef, useState } from "react";
import { AppShell } from "@/components/ui/AppShell";
import { HEX, applyAccent, hexToHue, hsvToHex } from "@/lib/accent";
import { useBoard, useBoardSaver } from "@/lib/queries";

export default function SettingsPage() {
  return (
    <AppShell>
      <Settings />
    </AppShell>
  );
}

const HUES = 36;

function Settings() {
  const { data } = useBoard();
  const saveBoard = useBoardSaver();
  const accent = data?.board.accent ?? "#FF7A45";
  const [hex, setHex] = useState(accent);
  const [seen, setSeen] = useState(accent);
  if (seen !== accent) {
    // The saved colour arrived or changed elsewhere
    setSeen(accent);
    setHex(accent);
  }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const choose = (h: string) => {
    setHex(h);
    if (!HEX.test(h)) return;
    applyAccent(h);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => saveBoard({ accent: h.toUpperCase() }), 400);
  };
  const hue = HEX.test(hex) ? hexToHue(hex) : 0;
  const R = 130;

  return (
    <div className="mx-auto w-full max-w-[960px] px-4 md:px-10 py-6 md:py-10 grid gap-8">
      <div>
        <h1 className="t-h1">Settings</h1>
        <p className="muted">Choose your colour. Its lightness is fixed, so every hue stays readable on black.</p>
      </div>
      <section className="panel p-6 grid gap-8 md:grid-cols-[320px_1fr] items-center" aria-labelledby="accent-h">
        <div className="relative mx-auto" style={{ width: R * 2 + 44, height: R * 2 + 44 }} role="radiogroup" aria-labelledby="accent-h">
          {Array.from({ length: HUES }, (_, i) => {
            const h = (i * 360) / HUES;
            const c = hsvToHex(h, 0.75, 1);
            const a = (h - 90) * (Math.PI / 180);
            const on = Math.abs(((hue - h + 540) % 360) - 180) < 180 / HUES;
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`Hue ${Math.round(h)} degrees`}
                onClick={() => choose(c)}
                style={{
                  position: "absolute", left: R + 22 + Math.cos(a) * R - 14, top: R + 22 + Math.sin(a) * R - 14,
                  width: 28, height: 28, borderRadius: "50%", border: on ? "3px solid var(--ink)" : "0",
                  background: `oklch(from ${c} 0.76 min(c, 0.17) h)`, cursor: "pointer",
                }}
              />
            );
          })}
          <div className="absolute grid place-items-center text-center" style={{ inset: 70 }}>
            <div>
              <i className="block mx-auto mb-2 rounded-full" style={{ width: 56, height: 56, background: "var(--accent)" }} />
              <span className="t-small muted num">{hex.toUpperCase()}</span>
            </div>
          </div>
        </div>
        <div className="grid gap-5">
          <h2 id="accent-h" className="t-h2">Accent colour</h2>
          <label className="field">
            <span>Or type a colour</span>
            <input className="input num" value={hex} maxLength={7} onChange={(e) => choose(e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`)} aria-describedby="hex-hint" />
            <span id="hex-hint" className="t-small muted" style={{ fontWeight: 400 }}>Six-digit hex, like #FF7A45.</span>
          </label>
          <div className="grid gap-3">
            <span className="t-label">Sample</span>
            <div className="flex flex-wrap gap-3 items-center">
              <button type="button" className="btn btn-primary">Main button</button>
              <span className="flex gap-1" aria-hidden>
                {[1, 1, 0, 1, 1, 1, 0].map((on, i) => <i key={i} className={`dot ${on ? "on" : ""}`} />)}
              </span>
              <span style={{ color: "var(--accent)" }} className="t-label">Theme text</span>
            </div>
            <div className="flex gap-2" aria-hidden>
              {["--accent", "--accent-2", "--accent-3"].map((v) => (
                <i key={v} className="block rounded-xl" style={{ width: 64, height: 40, background: `var(${v})` }} />
              ))}
            </div>
            <p className="t-small muted">The second and third inks tint pictures and the home artwork only. Text never sits on them.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
