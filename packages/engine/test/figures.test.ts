/** What a man's numbers say: the right figure, the right place among his kind, and no praise for a good team when that is asked */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COUNTED, type Counted, type FigureOf, FIGURES, fits, inMatch, KEY, menOf, standingOf, type Sums, trustOf, WORK, workOf, written } from '../src/index.ts';

const row = (id: number, club: number, against: number, round: number, more: Partial<Sums> = {}): Sums => ({ ...(Object.fromEntries(COUNTED.map((k) => [k, 0])) as Record<Counted, number>), id, club, against, round, position: 'ST', matches: 1, minutes: 90, ...more });
const get = (rows: Sums[], id: number, figure: string, fair = {}): FigureOf => standingOf(rows, id, fair)!.figures.find((f) => f.id === figure)!;

test('every kind of work has six figures to show first, and they fit it', () => {
  for (const w of WORK) { assert.equal(new Set(KEY[w]).size, 6); for (const id of KEY[w]) { const f = FIGURES.find((q) => q.id === id)!; assert.ok(f && fits(f, w), `${w} ${id}`); } }
  assert.equal(new Set(FIGURES.map((f) => f.id)).size, FIGURES.length); assert.equal(workOf('LWB'), 'FB'); assert.equal(workOf('RM'), 'WG'); assert.equal(workOf('LW'), 'WG');
});
test('figures are per 90 minutes, and the best is first', () => {
  const rows = [row(1, 1, 2, 1, { minutes: 45, shots: 3 }), row(1, 1, 3, 2, { minutes: 45, shots: 1 }), row(2, 2, 1, 1, { shots: 2 }), row(3, 3, 1, 2, { shots: 4 }), row(4, 4, 1, 2, { shots: 9, position: 'CB' }), row(5, 5, 1, 1, { shots: 9, minutes: 20 })];
  assert.deepEqual([get(rows, 1, 'shots').value, get(rows, 1, 'shots').rank, get(rows, 1, 'shots').of], [4, 1, 3]); assert.equal(get(rows, 3, 'shots').rank, 1, 'equal men share a place'); assert.deepEqual([get(rows, 2, 'shots').rank, get(rows, 2, 'shots').above], [3, 0]);
  // a man with too few minutes has figures but no place, and takes nobody's
  assert.equal(get(rows, 5, 'shots').rank, undefined); assert.equal(Math.round(get(rows, 5, 'shots').value), 41); assert.equal(standingOf(rows, 99), undefined);
});
test('where less is better, less comes first, and a share needs enough tries', () => {
  const rows = [row(1, 1, 2, 1, { lost: 5, past: 6, duels: 12 }), row(2, 2, 1, 1, { lost: 9, past: 1, duels: 2 })];
  assert.equal(get(rows, 1, 'lost').rank, 1); assert.equal(get(rows, 2, 'lost').rank, 2); assert.equal(get(rows, 1, 'duel').value, 50); assert.equal(get(rows, 2, 'duel'), undefined);
});
test('a man is judged in the work he did most', () => {
  const rows = [row(1, 1, 2, 1), row(1, 1, 3, 2), row(1, 1, 4, 3, { position: 'CB', minutes: 30 }), row(2, 2, 1, 1)];
  assert.equal(menOf(rows).get(1)!.work, 'ST'); assert.equal(standingOf(rows, 1)!.minutes, 180);
});
test('with the same team or the same opponents for all, a good team is no merit any more', () => {
  // six clubs play each other twice. Everybody at club 1 shoots twice as much, and club 6 lets everybody shoot twice as much.
  const rows: Sums[] = []; let round = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a !== b) { round++; for (const [c, o] of [[a, b], [b, a]] as const) for (let i = 0; i < 11; i++) rows.push(row(c * 20 + i, c, o, round, { shots: 2 * (c === 1 ? 2 : 1) * (o === 6 ? 2 : 1) })); }
  const plain = get(rows, 20, 'shots').value / get(rows, 40, 'shots').value, team = get(rows, 20, 'shots', { team: true }).value / get(rows, 40, 'shots', { team: true }).value;
  assert.ok(plain > 1.9 && team < 1.35 && team >= 1, `${plain} and ${team}`);
  // club 6 never plays against itself, so its men look worse than they are
  const six = get(rows, 120, 'shots').value / get(rows, 40, 'shots').value, fair = get(rows, 120, 'shots', { rivals: true }).value / get(rows, 40, 'shots', { rivals: true }).value; assert.ok(six < 0.9 && fair > six + 0.05, `${six} and ${fair}`);
  // his own work is not taken for his team's
  const lone = rows.map((r) => (r.id === 60 ? { ...r, shots: r.shots * 4 } : r)); assert.ok(get(lone, 60, 'shots', { team: true }).value / get(lone, 61, 'shots', { team: true }).value > 3.5);
});
test('more minutes never make a figure less sure, and it is written as people write it', () => {
  for (const w of WORK) for (const f of FIGURES) { const at = [90, 500, 1500, 9000].map((m) => ['little', 'some', 'good'].indexOf(trustOf(w, f.id, m))); assert.deepEqual(at, [...at].sort()); }
  const f = (id: string) => FIGURES.find((q) => q.id === id)!;
  assert.equal(written(f('arrived'), 81.6), '82%'); assert.equal(written(f('finish'), 0.123), '+0.12'); assert.equal(written(f('finish'), -0.001), '0.00'); assert.equal(written(f('shots'), 2.04), '2.0');
  const s = row(1, 1, 2, 1, { passes: 10, passes_ok: 7, goals: 1, xg: 0.4, shots: 3 }); assert.equal(inMatch(f('arrived'), s), '7 of 10'); assert.equal(inMatch(f('finish'), s), '+0.60'); assert.equal(inMatch(f('shots'), s), '3'); assert.equal(inMatch(f('duel'), s), '–');
  assert.equal(inMatch(f('kept'), row(1, 1, 2, 1, { faced: 4, saves: 3, faced_xg: 1.5 })), '+0.50');
});
test('goals kept out are measured against the keepers of the division, so all of them together kept out none', () => {
  const rows = [1, 2, 3, 4].map((id) => row(id, id, (id % 4) + 1, 1, { position: 'GK', faced: 5, saves: id, faced_xg: 1 })), kept = rows.map((r) => get(rows, r.id, 'kept').value);
  assert.ok(Math.abs(kept.reduce((a, b) => a + b, 0)) < 1e-9); assert.deepEqual(kept, [-1.5, -0.5, 0.5, 1.5]); assert.equal(standingOf(rows, 1)!.beats, 2.5); assert.equal(get(rows, 4, 'kept').rank, 1);
});
