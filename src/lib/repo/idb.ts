// A tiny blob store for demo mode, so pictures and voice notes do not fill localStorage.
const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("sidequest", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("blobs");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const req = f(db.transaction("blobs", mode).objectStore("blobs"));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const putBlob = (k: string, b: Blob) => run("readwrite", (s) => s.put(b, k));
export const getBlob = (k: string) => run<Blob | undefined>("readonly", (s) => s.get(k));
export const delBlob = (k: string) => run("readwrite", (s) => s.delete(k));
