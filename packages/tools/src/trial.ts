import { TUNED, type Tunables } from '@bl/engine';

/** `setting=value` arguments try other balance numbers without saving them */
export function trial(args = process.argv.slice(2)): Tunables {
  const K: Record<string, number | boolean> = { ...TUNED };
  for (const a of args) { const [k, v] = a.split('='); if (!v) continue; if (!(k! in K)) throw new Error(`There is no setting called ${k}`); K[k!] = v === 'true' ? true : v === 'false' ? false : Number(v); }
  return K as unknown as Tunables;
}
