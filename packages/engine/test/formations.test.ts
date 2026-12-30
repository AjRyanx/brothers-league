import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { assistantSheet, choiceOf, createMatch, isPreset, isShape, journeys, makeWorld, moveTo, openRound, pairUp, pickLineup, placesOf, positionAt, PRESETS, type PresetId, READY_MADE, ROLES, type RoleId, rolesFor, settingsOf, shapeFacts, shapeName, sheetProblems, type Sheet, slotsOf, spotsOf, startSeason, teamTonight, TUNED, WITH_BALL, wholeSheet } from '../src/index.ts';

const season = () => startSeason(makeWorld(createRng('two'), 'two'), 1, [10]);
const sorted = (f: string) => spotsOf(f).toSorted((a, b) => a - b);
test('the grid can hold every ready-made formation exactly', () => {
  for (const f of READY_MADE) {
    const spots = spotsOf(f), code = spots.join(' ');
    assert.equal(new Set(spots).size, 10); assert.ok(isShape(code)); assert.equal(shapeName(code), shapeName(f)); assert.ok(isPreset(code));
    assert.deepEqual(placesOf(code), placesOf(f), f); assert.deepEqual(slotsOf(code), slotsOf(f), f);
    spots.forEach((s, i) => assert.equal(positionAt(s, spots), slotsOf(f)[i + 1], `${f} at ${s}`));
  }
});
test('linking two formations uses every spot once and gives nobody a strange job in the pairs the AI uses', () => {
  for (const a of READY_MADE) { assert.deepEqual(journeys(a, pairUp(a, a)).map(Math.round), Array(11).fill(0), a); for (const b of READY_MADE) assert.deepEqual(sorted(pairUp(a, b)), sorted(b), `${a} to ${b}`); }
  for (const id of Object.keys(PRESETS) as PresetId[]) for (const [form, into] of Object.entries(WITH_BALL[id])) for (const x of into) for (const d of journeys(form, pairUp(form, x))) assert.ok(d < 45, `${form} to ${x}: somebody runs ${d.toFixed(0)} m`);
});
test('moving a man leaves the others alone, and two men change places when the spot is taken', () => {
  const f = spotsOf('4-4-2').join(' '), free = moveTo(f, 10, 43), was = spotsOf(f);
  assert.deepEqual(spotsOf(free), was.map((s, i) => (i === 9 ? 43 : s)));
  const taken = spotsOf(moveTo(f, 10, was[0]!));
  assert.equal(taken[9], was[0]); assert.equal(taken[0], was[9]); assert.deepEqual(taken.slice(1, 9), was.slice(1, 9));
  assert.deepEqual(spotsOf(moveTo(f, 0, 43)), was, 'the goalkeeper stays in goal');
});
test('the team really stands in one formation without the ball and another with it', () => {
  const s = season(), x = assistantSheet(s, 10, { form: '4-4-2', formIn: pairUp('4-4-2', '3-2-5') }, 'balanced');
  assert.deepEqual(sheetProblems(s, 10, x), []);
  const r = openRound(s, new Map([[10, choiceOf(s, 10, x)]])).find((g) => g.home === 10 || g.away === 10)!, t = r.home === 10 ? 0 : 1, m = createMatch({ home: r.sheets[0], away: r.sheets[1], seed: r.seed }, TUNED);
  const sum = [Array<number>(11).fill(0), Array<number>(11).fill(0)] as const, n = [0, 0], asked = [0, 0];
  let last = -1, since = 0;
  for (let i = 0; i < 40000 && !m.brk; i++) {
    const was = m.t;
    m.step();
    const own = m.ball.own;
    if (own < 0 || m.stopped()) continue;
    const mine = Math.floor(own / 11) === t ? 1 : 0, men = m.team(t), up = (v: number) => (t ? 105 - v : v), middle = men.slice(1).reduce((a, q) => a + up(q.x), 0) / 10;
    if (mine !== last) { last = mine; since = 0; } else since += m.t - was;
    // the run takes a few seconds, and the whole team follows the ball: so look at settled spells, against the rest of the team
    if (since < 5) continue;
    n[mine]!++; if (men[4]!.role === (mine ? 'CM' : 'FB')) asked[mine]!++; men.forEach((q, k) => { sum[mine]![k]! += up(q.x) - middle; });
  }
  const height = (f: string, k: number) => { const p = placesOf(f); return (p[k]![1] - p.slice(1).reduce((a, q) => a + q[1], 0) / 10) * 105; };
  let agree = 0, big = 0;
  for (let k = 1; k < 11; k++) { const wants = height(x.formIn, k) - height(x.form, k), moved = sum[1][k]! / n[1]! - sum[0][k]! / n[0]!; if (Math.abs(wants) < 8) continue; big++; if (moved * Math.sign(wants) > 3) agree++; }
  assert.ok(n[0]! > 200 && n[1]! > 200); assert.ok(big >= 5 && agree >= big - 2, `${agree} of ${big} men with a long way to go made it`);
  // he may lag one step behind a loose ball that changes hands twice
  for (const k of [0, 1]) assert.ok(asked[k]! / n[k]! > 0.97, `the right-back is a midfielder with the ball, and only then: ${asked[k]} of ${n[k]}`);
});
test('every place has a role with the ball and a job without it', () => {
  for (const f of READY_MADE) for (const pos of slotsOf(f)) for (const withBall of [true, false]) { const list = rolesFor(pos, withBall); assert.ok(list.length > 1, `${pos} ${withBall}`); for (const r of list) assert.equal(!!(ROLES[r] as { out?: boolean }).out, !withBall && pos !== 'GK', `${r} at ${pos}`); }
});
test('changing one formation costs only what the team knew about that one', () => {
  const s = season(), b = s.bosses.get(10)!, same: Sheet = assistantSheet(s, 10);
  b.tenure = 14; b.tenureIn = 14;
  const [out, into] = teamTonight(s, 10, same).settled, other = READY_MADE.find((f) => shapeName(f) !== shapeName(same.formIn) && f !== '4-4-2')!, x = assistantSheet(s, 10, { form: same.form, formIn: pairUp(same.form, other) }), after = teamTonight(s, 10, x).settled;
  assert.deepEqual([out, into], [1, 1]); assert.equal(after[0], 1); assert.ok(after[1] < 0.7, `still knows ${after[1]}`);
});
test('a man in two positions shows both, and his number lies between them', () => {
  const s = season(), t = teamTonight(s, 10, assistantSheet(s, 10, { form: '4-4-2', formIn: pairUp('4-4-2', '3-2-5') }));
  assert.ok(t.players.some((p) => Math.abs(p.levels[0] - p.levels[1]) > 1));
  for (const p of t.players) assert.ok(p.level >= Math.min(...p.levels) - 0.01 && p.level <= Math.max(...p.levels) + 0.01);
});
test('a team sheet from an older save plays the same formation in both phases', () => {
  const s = season(), x = assistantSheet(s, 10, '4-3-3'), { formIn: _f, base: _b, rolesIn, dutyIn, ...rest } = x, old = { ...rest, roles: rolesIn, duty: dutyIn } as Sheet, now = wholeSheet(old);
  assert.equal(now.formIn, now.form); assert.equal(now.base, now.form); assert.deepEqual(now.rolesIn, rolesIn); assert.deepEqual(sheetProblems(s, 10, now), []);
  assert.equal(wholeSheet(now), now);
});
test('odd formations are allowed, with a warning', () => {
  const s = season(), tac = settingsOf(assistantSheet(s, 10, '4-4-2')), odd = '31 32 33 34 35 42 44 52 53 54';
  assert.ok(isShape(odd));
  assert.ok(shapeFacts({ ...tac, form: odd, roles: undefined, duty: undefined }, 50, false).warnings.length > 0);
});
test('every job without the ball changes what a man really does', () => {
  // one opponent for all of them: every openRound is another match
  const s = season(), base = assistantSheet(s, 10, '4-4-2', 'balanced'), seeds = 8, r = openRound(s, new Map([[10, choiceOf(s, 10, base)]])).find((g) => g.home === 10 || g.away === 10)!, t = r.home === 10 ? 0 : 1;
  /** where he stands without the ball against the rest of the team, and how often he goes for a tackle */
  const watch = (slot: number, role: RoleId) => {
    const tac = { ...r.sheets[t].tac, roles: base.roles.map((q, i) => (i === slot ? role : i ? 'hold shape' as const : q)), duty: base.duty.map(() => 0 as const) }, sheets = r.sheets.map((q, i) => (i === t ? { ...q, tac } : q));
    let up = 0, wide = 0, n = 0, tackles = 0;
    for (let k = 0; k < seeds; k++) {
      const m = createMatch({ home: sheets[0]!, away: sheets[1]!, seed: r.seed + k }, TUNED);
      let since = 0;
      for (let i = 0; i < 40000 && !m.brk; i++) {
        const was = m.t;
        m.step();
        const own = m.ball.own;
        if (own < 0 || m.stopped()) continue;
        if (Math.floor(own / 11) === t) { since = 0; continue; }
        since += m.t - was;
        if (since < 2) continue;
        const men = m.team(t), x_ = (v: number) => (t ? 105 - v : v), p = men[slot]!;
        if (p.off) continue; // sent off: he stands nowhere
        n++; up += x_(p.x) - men.slice(1).reduce((a, q) => a + x_(q.x), 0) / 10; wide += Math.abs(p.y - 34);
      }
      tackles += m.rec.filter((e) => e.action === 'tackle' && e.team === t && e.who === m.team(t)[slot]!.num).length;
    }
    return { up: up / n, wide: wide / n, tackles: tackles / seeds };
  };
  type Seen = ReturnType<typeof watch>;
  const jobs: [RoleId, number, (now: Seen, plain: Seen) => boolean][] = [
    ['press', 6, (a, b) => a.tackles > b.tackles * 1.05], ['lead the press', 9, (a, b) => a.up > b.up + 0.7], ['screen', 6, (a, b) => a.up < b.up - 0.7], ['cover', 2, (a, b) => a.up < b.up - 0.5], ['step out', 2, (a, b) => a.tackles > b.tackles * 1.05],
    ['track back', 5, (a, b) => a.up < b.up - 1.5], ['stay up', 9, (a, b) => a.up > b.up + 2], ['tuck in', 5, (a, b) => a.wide < b.wide - 1], ['guard the wing', 5, (a, b) => a.wide > b.wide + 0.7],
  ];
  const plain = new Map([2, 5, 6, 9].map((slot) => [slot, watch(slot, 'hold shape')])), idle = jobs.flatMap(([job, slot, does]) => { const now = watch(slot, job), was = plain.get(slot)!; return does(now, was) ? [] : [`${job}: ${JSON.stringify(now)} against ${JSON.stringify(was)}`]; });
  assert.deepEqual(idle, []);
});
test('the base formation picks the eleven and is how they line up for every kick-off', () => {
  const s = season(), club = s.clubs.get(10)!, shape = { base: '4-3-3', form: pairUp('4-3-3', '5-3-2'), formIn: pairUp('4-3-3', '3-2-5') }, x = assistantSheet(s, 10, shape, 'balanced');
  assert.equal(x.base, '4-3-3'); assert.deepEqual(sheetProblems(s, 10, x), []);
  // the same men as for a plain 4-3-3 before anybody looks at what the evening brings out of them
  assert.deepEqual(pickLineup(club.squad, shape)!.xi.map((p) => p.id), pickLineup(club.squad, { form: '4-3-3', base: '4-3-3' })!.xi.map((p) => p.id));
  const ready = openRound(s, new Map([[10, choiceOf(s, 10, x)]])).find((g) => g.home === 10 || g.away === 10)!, t = ready.home === 10 ? 0 : 1, m = createMatch({ home: ready.sheets[0], away: ready.sheets[1], seed: ready.seed }, TUNED), men = m.team(t);
  while (m.stopped()) m.step();
  const off = (f: string) => men.slice(1).reduce((a, p, i) => { const q = placesOf(f)[i + 1]!, up = Math.min(50.5, q[1] * 105 * 0.72), side = 34 + (q[2] - 0.5) * 60; return a + Math.hypot((t ? 105 - p.x : p.x) - up, (t ? 68 - p.y : p.y) - side); }, 0) / 10;
  assert.ok(off(x.base) < 3, `${off(x.base).toFixed(1)} m from the base places at kick-off`); assert.ok(off(x.form) > off(x.base) + 2 && off(x.formIn) > off(x.base) + 2);
});
test('a sheet that asks for something that does not exist when they press you is repaired, and the others stay as they are', () => {
  const s = season(), x = assistantSheet(s, 10, '4-3-3'), odd = { ...x, plan: { ...x.plan, pressed: 'out' } } as unknown as Sheet;
  assert.ok(sheetProblems(s, 10, odd).length > 0); assert.equal(wholeSheet(odd).plan.pressed, 'over'); assert.deepEqual(sheetProblems(s, 10, wholeSheet(odd)), []);
  for (const pressed of ['through', 'mixed', 'over'] as const) assert.equal(wholeSheet({ ...x, plan: { ...x.plan, pressed } }).plan.pressed, pressed);
});
