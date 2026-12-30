/** How the chances of a match came about, for the screens: the move behind each shot, with the players' names */
import { type Chance, chanceAt, type Match, type Side, type Told } from '@bl/engine';
import type { ChanceView, Move } from './protocol.ts';
import { markOf } from './working.ts';

const round = (v: number) => Math.round(v * 10) / 10, at = ([x, y]: [number, number]): [number, number] => [round(x), round(y)];
const nameIn = (m: Match, t: Side) => { const men = new Map([...m.gone, ...m.P].filter((p) => p.t === t).map((p) => [p.num, p.n])); return (num: number) => men.get(num) ?? 'a teammate'; };
const view = (c: Chance): Move => ({ kind: c.kind, from: at(c.from), q: Math.round(c.q * 100) / 100, path: c.path.map((p) => ({ ...p, from: at(p.from), to: at(p.to), s: round(p.s) })), how: c.how });
/** The move behind the shot at place `i` of the record */
export const moveOf = (m: Match, i: number): Move => view(chanceAt(m.rec, i, nameIn(m, m.rec[i]!.team)));
/** Every shot of the match, for the report */
export function chancesOf(m: Match, told?: Told): ChanceView[] {
  const names = [nameIn(m, 0), nameIn(m, 1)] as const;
  return m.rec.flatMap((e, i) => { if (e.action !== 'shot' || !e.from || !e.to) return []; const c = chanceAt(m.rec, i, names[e.team]), mine = told && markOf(m, i, told); return [{ minute: Math.min(e.half * 45, Math.floor(e.s / 60) + 1), side: e.team, name: names[e.team](c.who), result: c.result, move: view(c), ...(mine && { mine }) }]; });
}
