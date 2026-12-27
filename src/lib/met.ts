const API = "https://collectionapi.metmuseum.org/public/collection";

export const HOME_PAINTINGS = [436634, 436535, 39664, 48982];

export type Painting = { id: number; title: string; artist: string; image: string; page: string };

// Returns null unless it is a painting with a picture that is free to use
export async function getPainting(id: number): Promise<Painting | null> {
  const res = await fetch(`${API}/v1/objects/${id}`);
  if (!res.ok) return null;
  const o = await res.json();
  if (!o.isPublicDomain || !o.primaryImageSmall || !o.classification?.includes("Paintings")) return null;
  return { id, title: o.title, artist: o.artistDisplayName, image: o.primaryImageSmall, page: o.objectURL };
}

// Use this while choosing paintings. The home page does not call it
export async function findPaintings(q: string, departmentId = 11, count = 12) {
  const params = new URLSearchParams({
    medium: "Paintings", hasImages: "true", departmentId: String(departmentId), q, limit: "60",
  });
  const res = await fetch(`${API}/v1.1/search?${params}`);
  if (!res.ok) throw new Error(`Met search failed: ${res.status}`);
  const { objectIDs } = await res.json();
  const found: Painting[] = [];
  for (const id of objectIDs ?? []) {
    const p = await getPainting(id);
    if (p) found.push(p);
    if (found.length === count) break;
  }
  return found;
}
