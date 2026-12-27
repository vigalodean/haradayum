const SKIP = new Set(
  "a an and at by daily do every first for from i in into is it just monthly more my no of on one only or per so that the this to weekly with your".split(" ")
);

export function keywords(text: string) {
  return text
    .toLowerCase()
    .replace(/\b\d+\w*\b/g, " ") // 8k, 90, 2027
    .replace(/[^\p{L}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !SKIP.has(w))
    .slice(0, 3)
    .join(" ")
    .slice(0, 100); // Pixabay's limit for q
}
