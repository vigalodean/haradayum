/** Reads a computed CSS colour (oklch and all) as RGB through a 1 × 1 canvas. */
export function cssRgb(color: string): [number, number, number] {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const x = c.getContext("2d")!;
  x.fillStyle = color;
  x.fillRect(0, 0, 1, 1);
  const d = x.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2]];
}

/** The three accent inks as RGB, read from the live CSS variables. */
export function accentInks(el: Element = document.documentElement): [number, number, number][] {
  const probe = document.createElement("i");
  probe.style.display = "none";
  el.appendChild(probe);
  const read = (v: string) => {
    probe.style.color = `var(${v})`;
    return cssRgb(getComputedStyle(probe).color);
  };
  const out = [read("--accent-3"), read("--accent-2"), read("--accent")];
  probe.remove();
  return out;
}

/** Ten steps from dark accent-3 through accent-2 to bright accent. */
export function ramp(inks: [number, number, number][]) {
  const out: [number, number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const t = (i / 9) * 2, k = t < 1 ? 0 : 1, f = t - k;
    out.push(inks[k].map((v, j) => v + (inks[k + 1][j] - v) * f) as [number, number, number]);
  }
  return out;
}

export const HEX = /^#[0-9A-Fa-f]{6}$/;
export const DEFAULT_ACCENT = "#FF7A45";
export const ACCENT_KEY = "sidequest-accent";

export function applyAccent(hex: string) {
  if (!HEX.test(hex)) return;
  document.documentElement.style.setProperty("--pick", hex);
  try {
    localStorage.setItem(ACCENT_KEY, hex);
  } catch {}
  window.dispatchEvent(new CustomEvent("accentchange"));
}

export function hsvToHex(h: number, s: number, v: number) {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return "#" + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function hexToHue(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (!d) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
