/** Reads script.txt: every recording with its id, who says it, how, and the words */
import { readFileSync } from 'node:fs';
import { CLUBS, NAMES } from '@bl/engine';

export interface Line { id: string; group: string; who: 'lead' | 'co'; mood: 'calm' | 'warm' | 'up' | 'shout' | 'low'; text: string }
/** the same as in client/src/match/commentary.ts */
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const NUMBERS = ['nil', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'], cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
export function script(): Line[] {
  const o: Line[] = [], surnames = [...new Set(Object.values(NAMES).flatMap((p) => p.last))].sort(); let g: Omit<Line, 'id' | 'text'> | undefined, n = 0;
  for (const raw of readFileSync(new URL('./script.txt', import.meta.url), 'utf8').split('\n')) {
    const row = raw.trim(); if (!row || row.startsWith('#')) continue;
    const head = /^\[([a-z.]+)\] (lead|co) (calm|warm|up|shout|low)$/.exec(row);
    if (head) { g = { group: head[1]!, who: head[2] as Line['who'], mood: head[3] as Line['mood'] }; n = 0; continue; }
    if (!g) throw new Error(`No group for: ${row}`);
    const add = (key: string, text: string) => o.push({ id: `${g!.group}/${key}`, ...g!, text });
    if (row.includes('{club}')) for (const c of CLUBS) add(slug(c.name), row.replace('{club}', c.name));
    else if (row.includes('{ground}')) for (const c of CLUBS) add(slug(c.ground), row.replace('{ground}', c.ground));
    else if (row.includes('{name}')) for (const s of surnames) add(slug(s), row.replace('{name}', s));
    else if (row.includes('{score}')) for (let x = 0; x <= 7; x++) for (let y = 0; y <= Math.min(x, 5); y++) add(`${x}-${y}`, `${cap(x === y ? (x ? `${NUMBERS[x]} all` : 'nil nil') : `${NUMBERS[x]} ${NUMBERS[y]}`)}.`);
    else add(String(++n), row);
  }
  return o;
}
