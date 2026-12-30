/** The paper, the supporters and the other manager say only what the match and the results say */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Around, itemsOf, paperOf } from '../src/paper.ts';
import type { MatchReport } from '../src/protocol.ts';

const stat = (x = {}) => ({ sh: 12, on: 5, xg: 1.3, pas: 400, ok: 320, pos: 50, cor: 5, foul: 10, yel: 1, red: 0, off: 1, tack: 9, ...x }), man = (id: number, name: string, x = {}) => ({ id, name, slot: 'CM', rating: 7, goals: 0, assists: 0, energy: 60, minutes: 90, ...x });
/** `goals`: plus for his, minus for theirs */
const game = (goals: [number, string][], more: { side?: 0 | 1; us?: object; them?: object; players?: MatchReport['players'] } = {}): [MatchReport, 0 | 1] => {
  const side = more.side ?? 0, f = goals.filter((g) => g[0] > 0).length, g = goals.length - f, two = <T>(a: T, b: T): [T, T] => (side ? [b, a] : [a, b]);
  return [{ round: 7, date: '2026-10-01', home: 1, away: 2, score: two(f, g), goals: goals.map(([m, text]) => ({ minute: Math.abs(m), side: (m > 0 ? side : 1 - side) as 0 | 1, text })), stats: two(stat({ on: f + 2, ...more.us }), stat({ on: g + 2, ...more.them })), events: [], players: more.players ?? [man(1, 'Ed Keeper', { slot: 'GK' }), man(2, 'Al Carr', { goals: goals.filter((q) => q[1] === 'Al Carr').length, rating: 8 })], changes: [], attendance: 21785, notes: [] } as unknown as MatchReport, side];
};
const around = (x: Partial<Around> = {}): Around => ({ us: 'Ashmere', them: 'Coldwater', ovr: [74, 74], earlier: [[1, 0], [1, 1], [0, 1], [2, 1], [1, 1], [0, 1]], place: 9, of: 16, division: 1, settled: true, ground: 'Moor Lane', ...x });
const read = (m: [MatchReport, 0 | 1], a: Partial<Around> = {}) => paperOf(m[0], m[1], around(a), 3);

test('the headline is the most telling thing of the match', () => {
  for (const side of [0, 1] as const) {
    assert.equal(read(game([[5, 'Al Carr'], [50, 'Al Carr'], [60, 'Al Carr']], { side })).headline, 'Hat-trick for Carr');
    const late = read(game([[20, 'Al Carr'], [-40, 'Bo Dunn'], [88, 'Cy Ellis']], { side })); assert.equal(late.headline, 'Ellis wins it in minute 88'); assert.match(late.text, /^It was 1–1 until Cy Ellis scored in minute 88\./); assert.equal(late.says, 'We were level until minute 88. That hurts.');
    const back = read(game([[-5, 'Bo Dunn'], [-9, 'Bo Dunn'], [40, 'Cy Ellis'], [60, 'Di Fox'], [70, 'Al Carr']], { side })); assert.equal(back.headline, 'Ashmere come from behind'); assert.match(back.text, /were 0–2 down and won 3–2/);
    assert.match(read(game([[5, 'Al Carr'], [9, 'Cy Ellis'], [-60, 'Bo Dunn'], [-70, 'Bo Dunn']], { side })).text, /^Ashmere led 2–0 and drew 2–2\./);
    assert.equal(read(game([[30, 'Al Carr']], { side }), { ovr: [70, 78] }).headline, 'Ashmere surprise Coldwater');
    assert.equal(read(game([[30, 'Al Carr']], { side }), { earlier: [[0, 1], [1, 1], [0, 2]] }).headline, 'Ashmere win at last'); assert.match(read(game([[30, 'Al Carr']], { side }), { earlier: [[0, 1], [1, 1], [0, 2]] }).text, /first win of the season/); assert.match(read(game([[30, 'Al Carr']], { side }), { earlier: [[1, 0], [0, 1], [1, 1], [0, 2]] }).text, /first win in four matches/);
  }
  const heads = (m: [MatchReport, 0 | 1], a = {}) => itemsOf(m[0], m[1], around(a)).map((i) => i.key); assert.ok(!heads(game([[30, 'Al Carr']])).includes('late') && !heads(game([[30, 'Al Carr'], [88, 'Cy Ellis']])).includes('late'), 'a second goal decides nothing');
});
test('supporters know the table, the first meeting and the brothers, and a brother is never quoted', () => {
  const win = game([[30, 'Al Carr']]), loss = game([[-30, 'Bo Dunn']]);
  assert.match(read(win, { first: [0, 2] }).fans, /They beat us 2–0 the first time/); assert.match(read(loss, { first: [0, 2] }).fans, /twice in one season/);
  assert.equal(read(win, { place: 1 }).fans, 'Top of the table. We could get used to that.'); assert.match(read(win, { place: 1, settled: false }).fans, /for now/); assert.match(read(loss, { place: 15 }).fans, /^15th, right at the bottom/); assert.doesNotMatch(read(loss, { place: 15, division: 2 }).fans, /right at the bottom/);
  const b = read(win, { brother: 'Sam' }); assert.match(b.fans, /We beat Sam/); assert.equal('says' in b, false); assert.ok(read(win).says);
});
test('no sentence is empty, broken or said twice, whatever happens', () => {
  let n = 0; const names = ['Al Carr', 'Bo Dunn', 'Cy Ellis'];
  for (let i = 0; i < 3000; i++) {
    const r = (k: number) => ((i * 7919 + k * 104729) >>> 3) % 97, goals = Array.from({ length: r(1) % 6 }, (_, k): [number, string] => [(r(k + 2) % 2 ? 1 : -1) * (1 + (r(k + 9) % 90)), names[r(k + 5) % 3]!]);
    const p = read(game(goals, { side: (i % 2) as 0 | 1, us: { xg: r(3) / 30, sh: r(4) % 20 }, them: { xg: r(6) / 30, red: r(7) % 9 ? 0 : 1 } }), { ovr: [70 + (r(8) % 10), 74], place: 1 + (r(10) % 20), division: i % 3 ? 1 : 2, settled: i % 5 > 0, earlier: Array.from({ length: r(11) % 9 }, (_, k) => [r(k + 12) % 3, r(k + 14) % 3] as const) });
    for (const s of [p.headline, p.text, p.fans, p.says!]) { assert.ok(s && !/undefined|NaN|\bno goals’|  /.test(s), s); n++; } const [a, b] = p.text.split(/(?<=[.!]) (?=[A-Z])/); assert.notEqual(a, b); assert.match(p.text, /\.$/);
  }
  assert.equal(n, 12000);
});
