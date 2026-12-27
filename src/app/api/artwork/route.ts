import { NextResponse, connection } from "next/server";
import { cacheLife } from "next/cache";
import sharp from "sharp";
import { HOME_PAINTINGS, getPainting } from "@/lib/met";

const COLS = 128;
const ROWS = 96;

// One painting a day: start with today's, then try the others if it is not available
async function artworkFor(day: number) {
  "use cache";
  cacheLife("days");
  for (let i = 0; i < HOME_PAINTINGS.length; i++) {
    try {
      const p = await getPainting(HOME_PAINTINGS[(day + i) % HOME_PAINTINGS.length]);
      if (!p) continue;
      const file = await fetch(p.image);
      if (!file.ok) continue;
      const source = Buffer.from(await file.arrayBuffer());
      const picture = await sharp(source)
        .resize(COLS * 6, ROWS * 6, { fit: "cover", position: "attention" })
        .jpeg({ quality: 72 })
        .toBuffer();
      const dots = await sharp(picture).resize(COLS, ROWS).greyscale().normalise().raw().toBuffer();
      return {
        title: p.title, artist: p.artist, page: p.page, cols: COLS, rows: ROWS,
        picture: `data:image/jpeg;base64,${picture.toString("base64")}`,
        dots: dots.toString("base64"), // one byte per dot, 0 dark to 255 light
      };
    } catch {
      continue;
    }
  }
  return null;
}

export async function GET() {
  await connection();
  const data = await artworkFor(Math.floor(Date.now() / 86_400_000));
  if (!data) return NextResponse.json({ error: "No painting available" }, { status: 503 });
  return NextResponse.json(data, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
