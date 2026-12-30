import { PRESETS, tacticsFor, pairUp, WITH_BALL, type PresetId, type Tactics, type Formation } from '@bl/engine';
import { playCases, type Case, type Mean } from './effects.ts';

const n = Number(process.argv[2] ?? 240);
const pts = (m: Mean) => (m.win * 3 + m.draw) / 100;
const sePts = (m: Mean) => { const p = pts(m); return Math.sqrt(Math.max(0, (9 * m.win + m.draw) / 100 - p * p) / n); };

function make(id: PresetId, form: Formation, into?: string): Tactics {
  const t = tacticsFor(id, form);
  if (into) return { ...t, formIn: pairUp(form, into) };
  return t;
}
interface C { name: string; tac: Tactics }
const cs: C[] = [
  { name: 'P 4-2-3-1', tac: make('possession', '4-2-3-1') },
  { name: 'P 4-2-3-1 > 2-3-5', tac: make('possession', '4-2-3-1', '2-3-5') },
  { name: 'P 4-3-3 > 2-3-5', tac: make('possession', '4-3-3', '2-3-5') },
  { name: 'B 3-5-2', tac: make('balanced', '3-5-2') },
  { name: 'B 3-5-2 > 3-2-5', tac: make('balanced', '3-5-2', '3-2-5') },
  { name: 'HP 4-3-3 > 3-2-5', tac: make('high press', '4-3-3', '3-2-5') },
  { name: 'LB 5-3-2 > 3-5-2', tac: make('low block', '5-3-2', '3-5-2') },
  { name: 'B 4-4-2 (base)', tac: make('balanced', '4-4-2') },
];
const cases: Case[] = [];
for (const a of cs) for (const b of cs) cases.push({ a: { tac: a.tac }, b: { tac: b.tac } });
console.log(`candidates ${cs.length}, matches per cell ${n}, total ${cases.length * n}`);
const t0 = performance.now();
const out = await playCases(cases, n);
let row = 0;
const hdr = cs.map((c) => c.name.padStart(11)).join(' ');
console.log(`${''.padEnd(20)}${hdr}   avg  se   pts  g   ag  sh  poss`);
const avgs: number[] = [];
for (let i = 0; i < cs.length; i++) {
  const vals: string[] = [], ms: Mean[] = [];
  for (let j = 0; j < cs.length; j++) { const m = out[row++]!; ms.push(m); vals.push(pts(m).toFixed(2).padStart(11)); }
  const avgAll = ms.reduce((s, m) => s + pts(m), 0) / cs.length, avgOpp = ms.reduce((s, m) => s + (m.goals + m.conceded), 0) / cs.length;
  const other = ms.filter((_, j) => j !== i);
  const avg = other.reduce((s, m) => s + pts(m), 0) / other.length;
  const se = Math.sqrt(other.reduce((s, m) => s + sePts(m) ** 2, 0)) / other.length;
  avgs.push(avg);
  const g = ms.reduce((s, m) => s + m.goals, 0) / cs.length, ag = ms.reduce((s, m) => s + m.conceded, 0) / cs.length, sh = ms.reduce((s, m) => s + m.shots, 0) / cs.length, po = ms.reduce((s, m) => s + (m.possession ?? 0), 0) / cs.length;
  console.log(`${cs[i]!.name.padEnd(20)}${vals.join(' ')}  ${avg.toFixed(2)} ${se.toFixed(2)} ${g.toFixed(2)} ${ag.toFixed(2)} ${sh.toFixed(1)} ${po.toFixed(0)}`);
}
console.log('done', ((performance.now() - t0) / 1000).toFixed(0), 's');
