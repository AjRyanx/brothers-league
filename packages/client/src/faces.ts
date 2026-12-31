/** The head photos of the 3D look. Each is taken once by the studio of the menus and then kept on this computer. */
import { menuIdle } from './menu-idle.ts';
import { photoOfHead, type Sitter } from './match/portrait.ts';

/** a higher number when the 3D men look different: then they are all photographed again */
const VERSION = 3, SIZE = 192;
const ready = new Map<string, string>(), waiting = new Map<string, { who: Sitter; /** there is no kept photo of him: one has to be taken */ fresh: boolean; tell: Set<(url: string | null) => void> }>();
let working = 0, held = false, broken = false, base: Promise<IDBDatabase | undefined> | undefined;

const open = () => (base ??= new Promise((ok) => { try { const r = indexedDB.open('bl.faces', 1); r.onupgradeneeded = () => r.result.createObjectStore('faces'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined); } catch { ok(undefined); } }));
const read = async (key: string): Promise<Blob | undefined> => { const db = await open(); if (!db) return; return new Promise((ok) => { const r = db.transaction('faces').objectStore('faces').get(key); r.onsuccess = () => ok(r.result as Blob | undefined); r.onerror = () => ok(undefined); }); };
const write = async (key: string, b: Blob) => { try { (await open())?.transaction('faces', 'readwrite').objectStore('faces').put(b, key); } catch { /* taken again next time */ } };

export const keyOf = (who: Sitter): string => JSON.stringify([VERSION, who.id, who.look, who.age, who.g, who.clothes]);
export const taken = (key: string): string | undefined => ready.get(key);
/** No photo is taken while the match is being played, because taking one holds up the picture for a moment */
export function holdFaces(on: boolean): void { held = on; if (!on) { for (let i = 0; i < TOGETHER; i++) void work(); void prepare(); } }

/** photos taken side by side: while the graphics card gets ready for one man, the next is built */
const TOGETHER = 2;
const busy = new Set<string>();
/** men nobody is looking at yet: taken one at a time, when nothing else waits */
const spare = new Map<string, Sitter>();
let ahead = false;

/** Takes the photos of these men before a page asks for them */
export function prepareFaces(men: readonly Sitter[]): void {
  for (const who of men) { const key = keyOf(who); if (!ready.has(key)) spare.set(key, who); }
  void prepare();
}
async function prepare(): Promise<void> {
  if (ahead) return; ahead = true;
  try {
    for (const [key, who] of spare) {
      // what is on the screen goes first
      while (working && !held) await new Promise((ok) => setTimeout(ok, 100));
      if (held || broken) break;
      if (ready.has(key) || busy.has(key) || waiting.has(key)) { spare.delete(key); continue; }
      const saved = await read(key).catch(() => undefined);
      if (saved) { spare.delete(key); give(key, saved); continue; }
      await menuIdle();
      if (held || broken) break;
      spare.delete(key);
      if (ready.has(key) || busy.has(key) || waiting.has(key)) continue;
      busy.add(key);
      try { const blob = await photoOfHead(who, SIZE); void write(key, blob); give(key, blob); } catch { broken = true; give(key, undefined); }
      busy.delete(key);
      // a pause, so that whatever he is doing stays smooth
      await new Promise((ok) => setTimeout(ok, 60));
    }
  } finally { ahead = false; }
}

/** whoever waits for this photo by now: somebody may have asked again while it was made */
function give(key: string, blob: Blob | undefined): void {
  const job = waiting.get(key); waiting.delete(key);
  const url = blob ? (ready.get(key) ?? URL.createObjectURL(blob)) : null; if (url) ready.set(key, url);
  job?.tell.forEach((f) => f(url));
}

async function work(): Promise<void> {
  if (working >= TOGETHER) return; working++;
  try {
    for (;;) {
      await menuIdle();
      // the newest first: that is what is on the screen now
      const next = held ? undefined : [...waiting].filter(([k, j]) => j.fresh && !busy.has(k)).at(-1);
      if (!next) break;
      const [key, job] = next; busy.add(key);
      let blob: Blob | undefined;
      if (!broken) try { blob = await photoOfHead(job.who, SIZE); void write(key, blob); } catch { broken = true; }
      busy.delete(key); give(key, blob);
      // the page gets its turn between two photos
      await new Promise((ok) => setTimeout(ok, 0));
    }
  } finally { working--; }
}

/** Asks for his photo. `tell` gets null where this computer cannot take it. A photo that is kept comes at once, whatever is still being taken. */
export function askFace(who: Sitter, tell: (url: string | null) => void): () => void {
  const key = keyOf(who), had = waiting.get(key), job = had ?? { who, tell: new Set(), fresh: false };
  job.tell.add(tell); waiting.delete(key); waiting.set(key, job);
  if (!had) void read(key).catch(() => undefined).then((blob) => {
    if (blob) return give(key, blob);
    const now = waiting.get(key); if (now) { now.fresh = true; void work(); }
  });
  else void work();
  return () => { job.tell.delete(tell); if (!job.tell.size && waiting.get(key) === job) waiting.delete(key); };
}
