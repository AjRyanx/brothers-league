/** Emergent Player Quality: what a player shows follows from his conditions, and never passes his limit. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ATTRIBUTES, createRng, type Need, NEEDS_BY, type Player, type Unit } from '@bl/shared';
import { assignRoles, builtOf, CONDITIONS, conditionOf, createMatch, freshMemory, grow, inConditions, type Memory, makeWorld, nearestSlots, ORDINARY, PAIRS, type Pairs, pairKey, pickLineup, playMatch, playRound, PRESETS, type Scores, type Setting, SHIFT, scoresFor, shiftOf, showing, showingAt, startSeason, teamSheet, understanding } from '../src/index.ts';

const world = makeWorld(createRng('conditions'), 'conditions'), players = world.clubs.flatMap((c) => c.squad), all = (v: number): Scores => ({ role: v, style: v, coach: v, people: v, confidence: v });

test('nobody ever shows more than his limit, and a bad day never costs more than ten points of what he has built', () => {
  for (const p of players) {
    const built = builtOf(p);
    for (const shift of [SHIFT.worst, SHIFT.ordinary, SHIFT.worst + SHIFT.span]) { const s = showing(p, shift); for (const k of ATTRIBUTES) { assert.ok(s[k] <= p.limits[k]); assert.ok(built[k] <= p.limits[k] && s[k] >= Math.min(built[k] - 10, 1)); } }
    assert.ok(Math.abs(showingAt(p, SHIFT.ordinary) - p.ability) < 0.1, 'an ordinary day is his ability');
  }
});
test('the shift runs from -10 to +3, and a missing main need cannot be averaged away', () => {
  const { needs } = players[0]!, main = conditionOf(needs.main);
  assert.ok(Math.abs(shiftOf(needs, all(1)) - 3) < 1e-9 && Math.abs(shiftOf(needs, all(0)) + 10) < 1e-9 && Math.abs(shiftOf(needs, all(ORDINARY)) + 4) < 1e-9);
  assert.ok(shiftOf(needs, { ...all(1), [main]: 0.1 }) <= SHIFT.held);
  for (const c of CONDITIONS) assert.ok(shiftOf(needs, { ...all(0.5), [c]: 0.9 }) > shiftOf(needs, { ...all(0.5), [c]: 0.3 }), c);
});
test('needs come in three different conditions, suit the position, and say nothing about how good he is', () => {
  const ability = new Map<Need, number[]>();
  for (const p of players) {
    assert.equal(new Set([conditionOf(p.needs.main), conditionOf(p.needs.second), p.needs.shrugs]).size, 3);
    if (p.position === 'GK') assert.ok(!['freedom', 'space', 'the ball'].includes(p.needs.main));
    ability.set(p.needs.main, [...(ability.get(p.needs.main) ?? []), p.ability]);
  }
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length, average = mean(players.map((p) => p.ability));
  for (const [n, v] of ability) assert.ok(Math.abs(mean(v) - average) < 3.5, `${n}: ${mean(v)} against ${average}`);
});

/* each need, met and not met */
const club = world.clubs[8]!, l = pickLineup(club.squad, '4-4-2')!, slot = 9, { roles, duty } = assignRoles(l.xi, '4-4-2', PRESETS.balanced.plan), even: Record<Unit, number> = { Keeper: 0.5, Defence: 0.5, Midfield: 0.5, Attack: 0.5 };
const setting = (p: Player, m: Partial<Memory> = {}, x: Partial<Setting> = {}): Setting => ({ xi: l.xi.map((q, i) => (i === slot ? p : q)), form: '4-4-2', roles, duty, memory: () => ({ ...freshMemory(), ...m }), pairs: new Map(l.xi.flatMap((a, i) => l.xi.slice(i + 1).map((b): [number, number] => [pairKey(a.id, b.id), PAIRS.ordinary]))), tenure: 14, level: 70, stage: 0.5, style: 'balanced', ment: 0, teaches: even, ...x });
/** he and the men around him are used to each other, and one of them is closer, or not */
const friends = (u: number): Pairs => new Map([...setting(l.xi[slot]!).pairs, ...(u < PAIRS.ordinary ? nearestSlots('4-4-2')[slot]!.slice(0, 4).map((i) => l.xi[i]!) : [partner]).map((q): [number, number] => [pairKey(l.xi[slot]!.id, q.id), u])]);
const partner = l.xi[nearestSlots('4-4-2')[slot]![0]!]!, job = `ST/${roles[slot]}`;
const CASES: Record<Need, [Partial<Memory>, Partial<Setting>, Partial<Memory>, Partial<Setting>]> = {
  'a clear role': [{ jobs: Array(6).fill(job) }, {}, { jobs: Array(6).fill('AM/attacking midfielder') }, {}],
  freedom: [{}, { duty: duty.map(() => 1), ment: 0.5 }, {}, { duty: duty.map(() => -1), ment: -0.5 }],
  'the ball': [{ ball: 1.3 }, {}, { ball: 0.7 }, {}], space: [{ space: 2 }, {}, { space: 0.2 }, {}],
  backing: [{ trust: 0.9 }, {}, { trust: 0.2 }, {}], teaching: [{}, { teaches: { ...even, Attack: 0.9 } }, {}, { teaches: { ...even, Attack: 0.1 } }],
  'a trusted partner': [{}, { pairs: friends(85) }, {}, { pairs: friends(35) }],
  'a leader': [{}, { level: 50 }, {}, { level: 95 }],
  involvement: [{ belief: 0.5 }, {}, { belief: -0.5 }, {}], 'the big stage': [{}, { stage: 1 }, {}, { stage: 0.2 }],
};
test('every need moves the man who has it, and moves him more than a man who does not mind', () => {
  for (const [need, [good, goodX, bad, badX]] of Object.entries(CASES) as [Need, (typeof CASES)[Need]][]) {
    const c = conditionOf(need), others = CONDITIONS.filter((x) => x !== c), other = NEEDS_BY[others[0]!][0] as Need, spare = NEEDS_BY[others[1]!][0] as Need, base = l.xi[slot]!;
    const wants: Player = { ...base, needs: { main: need, second: other, shrugs: others[1]! } }, shrugs: Player = { ...base, needs: { main: other, second: spare, shrugs: c } };
    const gain = (p: Player) => shiftOf(p.needs, scoresFor(p, slot, setting(p, good, goodX))) - shiftOf(p.needs, scoresFor(p, slot, setting(p, bad, badX)));
    assert.ok(gain(wants) > 1.5, `${need} moved him ${gain(wants)}`);
    assert.ok(gain(wants) > gain(shrugs) * 1.5, `${need}: ${gain(wants)} against ${gain(shrugs)}`);
  }
});
test('after three signings, a team is back to 90% of its understanding within 15 matches', () => {
  const ids = Array.from({ length: 11 }, (_, i) => i + 1), pairs: Pairs = new Map(), couples = ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b, 1])), average = () => couples.reduce((s, [a, b]) => s + understanding(pairs, a!, b!), 0) / couples.length;
  for (const [a, b] of couples) pairs.set(pairKey(a!, b!), 62);
  const before = average();
  for (const [a, b] of couples) if (b! > 8) pairs.set(pairKey(a!, b!), PAIRS.newcomer);
  assert.ok(average() < before * 0.75);
  for (let i = 0; i < 15; i++) grow(pairs, couples, ids);
  assert.ok(average() > before * 0.9);
});
test('two players who know each other complete more passes to each other', () => {
  const rate = (knows: number) => {
    let n = 0, ok = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const know = Object.fromEntries(l.xi.map((p) => [p.id, knows])), sheet = teamSheet('A', l), m = playMatch({ home: { ...sheet, xi: sheet.xi.map((q) => ({ ...q, knows: know })) }, away: teamSheet('B', l), seed, neutral: true });
      for (const e of m.rec) if (e.team === 0 && e.action === 'pass') { n++; if (e.outcome === 'complete') ok++; }
    }
    return (100 * ok) / n;
  };
  const strangers = rate(0.1), friends = rate(0.9);
  assert.ok(friends > strangers + 1, `${friends} against ${strangers}`);
});
test('a goal lifts a player, losing his partner lowers him, and both are in the record', () => {
  const dress = (p: Player, extra = {}) => ({ ...inConditions(p, SHIFT.ordinary), ...extra }), sheet = () => ({ ...teamSheet('A', l), xi: l.xi.map((p, i) => dress(p, i === 9 ? { partner: l.xi[10]!.id } : {})), bench: l.bench.map((p) => dress(p)) });
  const m = createMatch({ home: sheet(), away: { ...teamSheet('B', l) }, seed: 5 });
  m.sub(0, 10, dress(l.bench[1]!));
  assert.ok(m.player(9).lift < 0);
  assert.ok(m.rec.some((e) => e.action === 'mood' && e.outcome === 'his partner went off' && e.who === l.xi[9]!.number));
  let scored = 0;
  for (let seed = 1; seed <= 12; seed++) { const x = playMatch({ home: sheet(), away: sheet(), seed }); scored += x.rec.filter((e) => e.action === 'mood' && e.outcome === 'scored').length; assert.equal(x.rec.filter((e) => e.action === 'mood' && e.outcome === 'scored').length, x.score[0] + x.score[1]); }
  assert.ok(scored > 5);
});
test('the same world gives the same season, whatever was played before it', () => {
  const play = () => { const s = startSeason(makeWorld(createRng('again'), 'again'), 1); for (let i = 0; i < 3; i++) playRound(s); return [s.results, [...s.players.values()].map((x) => x.memory.now)]; };
  const first = play();
  playRound(startSeason(makeWorld(createRng('something else'), 'something else'), 2));
  assert.deepEqual(play(), first);
});
