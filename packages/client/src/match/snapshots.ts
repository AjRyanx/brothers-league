/** The last picture of each 3D man and ground, kept on this computer, so that a page shows it at once while the real one is made. */
export interface Snapshot { blob: Blob; w: number; h: number }
/** so many pictures, and then they are all taken again */
const MOST = 300;
let base: Promise<IDBDatabase | undefined> | undefined;
// IndexedDB and not the Cache API: a brother's page has a plain http address, where that one is missing
const open = () => (base ??= new Promise((ok) => { try { const r = indexedDB.open('bl.snapshots', 1); r.onupgradeneeded = () => r.result.createObjectStore('shots'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined); } catch { ok(undefined); } }));
/** a new build of the game may draw them differently */
const key = (k: string): string => `${new URL(import.meta.url).pathname}|${k}`;

export async function recall(k: string): Promise<Snapshot | undefined> {
  const db = await open(); if (!db) return;
  return new Promise((ok) => { try { const r = db.transaction('shots').objectStore('shots').get(key(k)); r.onsuccess = () => ok(r.result as Snapshot | undefined); r.onerror = () => ok(undefined); } catch { ok(undefined); } });
}
/** Keeps what the canvas shows now. For a WebGL canvas, call it right after drawing. */
export function keep(k: string, canvas: HTMLCanvasElement): void {
  const { width: w, height: h } = canvas; if (!w || !h) return;
  canvas.toBlob((blob) => {
    if (!blob) return;
    void open().then((db) => {
      if (!db) return;
      try { const s = db.transaction('shots', 'readwrite').objectStore('shots'), n = s.count(); n.onsuccess = () => { if (n.result >= MOST) s.clear(); s.put({ blob, w, h } satisfies Snapshot, key(k)); }; } catch { /* taken again next time */ }
    });
  }, 'image/webp', 0.9);
}
