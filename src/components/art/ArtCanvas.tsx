"use client";
import { useEffect, useRef, useState } from "react";
import { accentInks, ramp } from "@/lib/accent";

type Art = { title: string; artist: string; page: string; cols: number; rows: number; dots: Uint8Array; img: HTMLImageElement };
export type ArtMode = "dots" | "letters";

const LETTERS = " .:-=+*#%@";
const HOLD = 500;
const SWEEP = 1500;

async function loadArt(): Promise<Art> {
  let res = await fetch("/api/artwork").catch(() => null);
  if (!res?.ok) res = await fetch("/artwork.json");
  const j = await res.json();
  const img = new Image();
  img.src = j.picture;
  await img.decode();
  return { ...j, dots: Uint8Array.from(atob(j.dots), (c) => c.charCodeAt(0)), img };
}

/**
 * Today's Met painting: shown tinted for half a second, swept into dots or letters over 1.5 s,
 * then the units lean away from the cursor. With reduced motion, the finished artwork only.
 */
export function ArtCanvas({ mode, replay = 0, className, onCredit }: {
  mode: ArtMode;
  replay?: number;
  className?: string;
  onCredit?: (c: { title: string; artist: string; page: string }) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [art, setArt] = useState<Art | null>(null);
  const [inkTick, setInkTick] = useState(0);
  const credit = useRef(onCredit);
  useEffect(() => {
    credit.current = onCredit;
  });

  useEffect(() => {
    let live = true;
    loadArt()
      .then((a) => {
        if (!live) return;
        setArt(a);
        credit.current?.({ title: a.title, artist: a.artist, page: a.page });
      })
      .catch(() => {});
    const re = () => setInkTick((t) => t + 1);
    window.addEventListener("accentchange", re);
    return () => {
      live = false;
      window.removeEventListener("accentchange", re);
    };
  }, []);

  useEffect(() => {
    const c = ref.current;
    if (!c || !art) return;
    const ctx = c.getContext("2d")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const inks = accentInks();
    const R = ramp(inks);
    let W = 0, H = 0, dpr = 1;
    let mouse: [number, number] | null = null;
    let raf = 0, done = false;
    const pic = document.createElement("canvas");
    const units = document.createElement("canvas");

    const drawPicture = (x: CanvasRenderingContext2D) => {
      x.save();
      x.filter = "grayscale(1) contrast(1.1)";
      x.drawImage(art.img, 0, 0, W, H);
      x.filter = "none";
      x.globalCompositeOperation = "color";
      const g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, `rgb(${inks[0]})`);
      g.addColorStop(0.55, `rgb(${inks[1]})`);
      g.addColorStop(1, `rgb(${inks[2]})`);
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      x.restore();
    };

    const drawUnits = (x: CanvasRenderingContext2D, m: [number, number] | null) => {
      x.fillStyle = "#0A0A0C";
      x.fillRect(0, 0, W, H);
      const u = W / art.cols;
      const reach = 120 * dpr;
      if (mode === "letters") {
        x.font = `600 ${u * 1.35}px Poppins, sans-serif`;
        x.textAlign = "center";
        x.textBaseline = "middle";
      }
      for (let j = 0; j < art.rows; j++) {
        for (let i = 0; i < art.cols; i++) {
          const v = art.dots[j * art.cols + i] / 255;
          if (v < 0.06) continue;
          let X = (i + 0.5) * u, Y = (j + 0.5) * u, f = 0;
          if (m) {
            const a = X - m[0], b = Y - m[1], r = Math.hypot(a, b);
            f = Math.max(0, 1 - r / reach);
            if (f > 0) {
              X += (a / (r + 1)) * f * f * 26 * dpr;
              Y += (b / (r + 1)) * f * f * 26 * dpr;
            }
          }
          const c = R[Math.min(9, Math.round(v * 9))];
          const k = 0.55 + 0.45 * v + f * 0.4;
          x.fillStyle = `rgb(${Math.min(255, c[0] * k)},${Math.min(255, c[1] * k)},${Math.min(255, c[2] * k)})`;
          if (mode === "letters") x.fillText(LETTERS[Math.min(9, Math.floor(v * 10))], X, Y);
          else {
            x.beginPath();
            x.arc(X, Y, u * 0.5 * (0.15 + 0.85 * v) * (1 + f * 0.35), 0, Math.PI * 2);
            x.fill();
          }
        }
      }
    };

    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.round(c.clientWidth * dpr);
      H = Math.round((W * art.rows) / art.cols);
      c.width = pic.width = units.width = W;
      c.height = pic.height = units.height = H;
      drawPicture(pic.getContext("2d")!);
      drawUnits(units.getContext("2d")!, null);
    };

    const still = () => ctx.drawImage(units, 0, 0);
    size();
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0 - HOLD) / SWEEP));
      const e = 1 - Math.pow(1 - k, 3), w = Math.round(W * e);
      ctx.clearRect(0, 0, W, H);
      if (w < W) ctx.drawImage(pic, w, 0, W - w, H, w, 0, W - w, H);
      if (w > 0) ctx.drawImage(units, 0, 0, w, H, 0, 0, w, H);
      if (k < 1) raf = requestAnimationFrame(tick);
      else done = true;
    };
    if (reduced) {
      done = true;
      still();
    } else raf = requestAnimationFrame(tick);

    const move = (ev: PointerEvent) => {
      if (reduced || !done) return;
      const r = c.getBoundingClientRect();
      mouse = [(ev.clientX - r.left) * (W / r.width), (ev.clientY - r.top) * (H / r.height)];
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => drawUnits(ctx, mouse));
    };
    const leave = () => {
      mouse = null;
      if (done) still();
    };
    const ro = new ResizeObserver(() => {
      if (Math.round(c.clientWidth * Math.min(2, window.devicePixelRatio || 1)) === W) return;
      size();
      if (done) still();
    });
    ro.observe(c);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerleave", leave);
    };
  }, [art, mode, replay, inkTick]);

  return (
    <canvas
      ref={ref}
      className={className}
      style={{ width: "100%", aspectRatio: "4 / 3", display: "block", borderRadius: 20, background: "var(--surface-1)" }}
      role="img"
      aria-label={art ? `${art.title} by ${art.artist}, redrawn in ${mode}` : "Today's painting, loading"}
    />
  );
}
