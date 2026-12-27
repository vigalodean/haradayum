import { NextResponse } from "next/server";
import { cacheLife } from "next/cache";
import sharp from "sharp";
import { createClient } from "@/lib/supabase/server";
import { keywords } from "@/lib/keywords";
import { DEMO } from "@/lib/config";
import type { CellPatch } from "@/lib/types";

type Hit = { id: number; tags: string; user: string; pageURL: string; previewURL: string; webformatURL: string };

const KEY = () => process.env.PIXABAY_API_KEY;
const pixabayOnly = (u: string) => {
  try {
    const x = new URL(u);
    return x.protocol === "https:" && /(^|\.)pixabay\.com$/.test(x.hostname);
  } catch {
    return false;
  }
};

// Pixabay asks for each search to be cached for 24 hours
const PER_PAGE = 18;

async function search(q: string, page = 1): Promise<{ hits: Hit[]; total: number }> {
  "use cache";
  cacheLife("days");
  if (!q) return { hits: [], total: 0 };
  const url = new URL("https://pixabay.com/api/");
  url.search = new URLSearchParams({
    key: KEY()!, q, image_type: "photo", safesearch: "true", per_page: String(PER_PAGE), page: String(page),
  }).toString();
  const res = await fetch(url);
  // Pixabay answers 400 when a page goes past the last result
  if (res.status === 400 && page > 1) return { hits: [], total: 0 };
  if (!res.ok) throw new Error(res.status === 429 ? BUSY : `Pixabay ${res.status}`);
  const j = await res.json();
  return { hits: (j.hits as Hit[]).filter((h) => pixabayOnly(h.webformatURL)), total: j.totalHits ?? 0 };
}

async function lookup(id: number): Promise<Hit | undefined> {
  "use cache";
  cacheLife("days");
  const url = new URL("https://pixabay.com/api/");
  url.search = new URLSearchParams({ key: KEY()!, id: String(id) }).toString();
  const res = await fetch(url);
  if (!res.ok) return undefined;
  return (await res.json()).hits?.[0];
}

async function signedIn() {
  if (DEMO) return { supabase: null, user: { id: "demo" } };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

const BUSY = "Pixabay is busy. Wait a minute, then try again.";
const busy = () => NextResponse.json({ error: BUSY }, { status: 429 });

const notSetUp = () =>
  NextResponse.json(
    { error: "Picture search is not set up yet (no Pixabay key). Use your own photo instead." },
    { status: 503 }
  );

export async function GET(req: Request) {
  const { user } = await signedIn();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  if (!KEY()) return notSetUp();

  const p = new URL(req.url).searchParams;
  const exact = p.get("q")?.trim().slice(0, 100);
  const words = exact || keywords(p.get("text") ?? "");
  const fallback = keywords(p.get("theme") ?? "");
  // Pixabay serves at most 500 results for a search
  const page = Math.min(Math.max(1, Math.floor(Number(p.get("page")) || 1)), Math.ceil(500 / PER_PAGE));
  try {
    let q = words;
    let { hits, total } = await search(q, page);
    if (!exact && page === 1 && hits.length < 3 && fallback && fallback !== words) {
      q = fallback;
      ({ hits, total } = await search(q, 1));
    }
    return NextResponse.json({
      q,
      page,
      more: page * PER_PAGE < Math.min(total, 500) && hits.length > 0,
      pictures: hits.map((h) => ({
        id: h.id, alt: h.tags, credit: h.user, page: h.pageURL, src: h.webformatURL,
        thumb: pixabayOnly(h.previewURL) ? h.previewURL : h.webformatURL,
      })),
    });
  } catch (e) {
    if ((e as Error).message === BUSY) return busy();
    return NextResponse.json({ error: "Suggestions are not available. Upload a picture instead." }, { status: 502 });
  }
}

/**
 * The browser sends only the box id and the Pixabay id. The server looks the picture up again,
 * so nobody can make it download from another address, then keeps its own copy.
 */
export async function POST(req: Request) {
  const { supabase, user } = await signedIn();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  if (!KEY()) return notSetUp();

  const { cellId, pictureId } = await req.json();
  if (!/^[0-9a-f-]{36}$/i.test(String(cellId)) || !Number.isInteger(pictureId))
    return NextResponse.json({ error: "Choose a box and a picture" }, { status: 400 });

  const failed = () => NextResponse.json({ error: "That picture did not save. Try another one." }, { status: 502 });
  const hit = await lookup(pictureId);
  if (!hit || !pixabayOnly(hit.webformatURL)) return failed();
  // The full-size picture first; Pixabay sometimes refuses those downloads, so the preview is the fallback
  let file: Response | null = null;
  let limited = false;
  for (const src of [hit.webformatURL, hit.previewURL]) {
    if (!src || !pixabayOnly(src)) continue;
    const res = await fetch(src).catch(() => null);
    if (res?.ok && (res.headers.get("content-type") ?? "").startsWith("image/")) {
      file = res;
      break;
    }
    if (res?.status === 429) limited = true;
  }
  if (!file) return limited ? busy() : failed();
  const type = file.headers.get("content-type")!;
  const bytes = Buffer.from(await file.arrayBuffer());

  const meta: CellPatch = {
    image_alt: hit.tags, image_source: "pixabay", image_credit: hit.user, image_page_url: hit.pageURL,
    image_zoom: 1, image_x: 0.5, image_y: 0.5,
  };

  // Demo mode: hand back a small copy for the browser to keep
  if (!supabase) {
    const small = await sharp(bytes).resize(480, 480, { fit: "inside" }).webp({ quality: 72 }).toBuffer();
    return NextResponse.json({ patch: meta, dataUrl: `data:image/webp;base64,${small.toString("base64")}` });
  }

  // Access rules return nothing if the box belongs to someone else
  const { data: cell } = await supabase.from("cells").select("id, image_path").eq("id", cellId).single();
  if (!cell) return NextResponse.json({ error: "Box not found" }, { status: 404 });

  const path = `${user.id}/${cellId}-${Date.now()}.jpg`;
  const saved = await supabase.storage.from("media").upload(path, bytes, { contentType: type });
  if (saved.error) return failed();

  const patch = { ...meta, image_path: path };
  const { error } = await supabase.from("cells").update(patch).eq("id", cellId);
  if (error) {
    await supabase.storage.from("media").remove([path]);
    return failed();
  }
  if (cell.image_path) await supabase.storage.from("media").remove([cell.image_path]);
  return NextResponse.json({ patch });
}
