"use client";
import { useEffect, useRef, useState } from "react";
import { accentInks, ramp } from "@/lib/accent";
import type { ImageStyle } from "@/lib/types";

/** A box's picture in one of three styles: tinted in the accent inks, redrawn as dots, or as it is. */
export function Picture({ url, style, zoom, x, y, alt }: {
  url: string; style: ImageStyle; zoom: number; x: number; y: number; alt: string;
}) {
  const [unitsFailed, setUnitsFailed] = useState(false);
  const s = style === "units" && unitsFailed ? "tint" : style;
  const pos = `${x * 100}% ${y * 100}%`;
  return (
    <span className={`pic ${s}`} aria-hidden={!alt}>
      {s === "units" ? (
        <Units url={url} zoom={zoom} x={x} y={y} onFail={() => setUnitsFailed(true)} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={alt}
          crossOrigin="anonymous"
          draggable={false}
          style={{ objectPosition: pos, transform: `scale(${zoom})`, transformOrigin: pos }}
        />
      )}
    </span>
  );
}

function Units({ url, zoom, x, y, onFail }: { url: string; zoom: number; x: number; y: number; onFail: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const re = () => setTick((t) => t + 1);
    window.addEventListener("accentchange", re);
    return () => window.removeEventListener("accentchange", re);
  }, []);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    let live = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!live) return;
      try {
        const n = 22;
        const s = document.createElement("canvas");
        s.width = s.height = n;
        const sx = s.getContext("2d", { willReadFrequently: true })!;
        // Crop like the picture: cover, then zoom around (x, y)
        const base = Math.min(img.width, img.height) / zoom;
        const left = Math.min(img.width - base, Math.max(0, x * img.width - base / 2));
        const top = Math.min(img.height - base, Math.max(0, y * img.height - base / 2));
        sx.drawImage(img, left, top, base, base, 0, 0, n, n);
        const d = sx.getImageData(0, 0, n, n).data;
        const v: number[] = [];
        for (let i = 0; i < n * n; i++) v.push(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]);
        const sorted = [...v].sort((a, b) => a - b);
        const lo = sorted[Math.floor(n * n * 0.03)], hi = Math.max(lo + 20, sorted[Math.floor(n * n * 0.97)]);
        const size = Math.max(64, c.clientWidth) * Math.min(2, devicePixelRatio || 1);
        c.width = c.height = size;
        const x2 = c.getContext("2d")!;
        x2.fillStyle = "#0A0A0C";
        x2.fillRect(0, 0, size, size);
        const R = ramp(accentInks()), u = size / n;
        v.forEach((a, i) => {
          const t = Math.min(1, Math.max(0, (a - lo) / (hi - lo)));
          if (t < 0.05) return;
          const col = R[Math.round(t * 9)];
          x2.fillStyle = `rgb(${col.join()})`;
          x2.beginPath();
          x2.arc(((i % n) + 0.5) * u, (Math.floor(i / n) + 0.5) * u, u * 0.5 * (0.2 + 0.8 * t), 0, Math.PI * 2);
          x2.fill();
        });
      } catch {
        onFail();
      }
    };
    img.onerror = onFail;
    img.src = url;
    return () => {
      live = false;
    };
  }, [url, zoom, x, y, tick, onFail]);
  return <canvas ref={ref} />;
}
