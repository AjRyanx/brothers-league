import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { assistantSheet, choiceOf, makeWorld, openRound, type Ready, type Sheet, startSeason } from '@bl/engine';
import { POSES, SWING } from '@bl/art';
import { LIVE, LiveMatch } from '../src/live.ts';
import { FRAME } from '../src/protocol.ts';

const kickoff = (seed: string): LiveMatch => {
  const s = startSeason(makeWorld(createRng(seed), seed), 1, [10]), x: Sheet = assistantSheet(s, 10), r = openRound(s, new Map([[10, choiceOf(s, 10, x)]])).find((g) => g.home === 10 || g.away === 10) as Ready;
  return new LiveMatch(r, r.home === 10 ? 0 : 1, x);
};
/** plays with a fake clock and measures it */
function watch(g: LiveMatch, dt = 0.05) {
  let real = 0, slow = 0, half = 0, stops = 0; const halves: number[] = [];
  while (!g.over && real < 1200) {
    const before = g.head;
    g.advance(dt);
    assert.ok(g.head >= before, 'the clock never goes back');
    assert.ok(g.visible <= Math.ceil(g.head), 'nothing is shown early');
    if (g.phase === 'half-time') { if (!stops++) { halves.push(half); half = 0; } g.resume(); continue; }
    real += dt; half += dt;
    if (g.now(9999).moment) slow += dt;
  }
  halves.push(half);
  return { real, slow, halves };
}
test('each half lasts two real minutes, with key moments slowed down', () => {
  for (const seed of ['a', 'b', 'c']) {
    const g = kickoff(seed), w = watch(g);
    for (const h of w.halves) assert.ok(Math.abs(h - 120) < 4, `a half took ${h.toFixed(1)} s in ${seed}`);
    assert.ok(w.slow > 25 && w.slow < 200, `${w.slow.toFixed(0)} s of key moments`);
    const end = g.now(0);
    assert.equal(end.phase, 'full time');
    assert.equal(end.events.filter((e) => e.kind === 'goal').length, end.score[0] + end.score[1]);
  }
});
test('watching live or skipping to the end gives the same football when nobody changes anything', () => {
  const a = kickoff('same'), b = kickoff('same');
  // substitutions by the assistant only happen when skipping, so compare the first half
  watch(a); b.finish();
  const early = (g: LiveMatch) => JSON.stringify(g.m.ev.filter((e) => e.m < 45).map((e) => [e.m, e.k, e.x]));
  assert.equal(early(a), early(b));
});
test('timeouts stop the clock, run out, and end by themselves', () => {
  const g = kickoff('t');
  for (let i = 0; i < 40; i++) g.advance(0.05);
  assert.equal(g.timeout(), undefined);
  const at = g.head;
  g.advance(LIVE.timeout - 1); assert.equal(g.head, at); assert.equal(g.phase, 'timeout');
  g.advance(1.1); assert.equal(g.phase, 'play');
  assert.equal(g.timeout(), undefined); g.resume();
  assert.match(g.timeout()!, /both timeouts/);
});
test('changes wait for the engine, then settle, and illegal ones are refused', () => {
  const g = kickoff('c'), sheet = g.sheet;
  for (let i = 0; i < 100; i++) g.advance(0.05);
  g.plan({ ...sheet, plan: { ...sheet.plan, ment: 1, tempo: 2 } });
  const first = g.now(0).change!;
  assert.equal(first.waiting, true);
  for (let i = 0; i < 110; i++) g.advance(0.05); // at most about five seconds, in a key moment
  assert.equal(g.now(0).change!.waiting, false);
  const on = g.m.team(g.side)[7]!.q.id!, bench = g.ready.sheets[g.side].bench!, fresh = bench.find((q) => q.pos !== 'GK')!, keeper = bench.find((q) => q.pos === 'GK')!;
  assert.match(g.sub(on, keeper.id!)!, /only play in goal/);
  assert.equal(g.sub(on, fresh.id!), undefined);
  assert.match(g.sub(on, fresh.id!)!, /not on the pitch/);
  assert.match(g.sub(g.sheet.xi[5]!, fresh.id!)!, /not on the bench/);
  assert.match(g.swap(g.sheet.xi[0]!, g.sheet.xi[4]!)!, /goalkeeper/);
  assert.equal(g.swap(g.sheet.xi[4]!, g.sheet.xi[1]!), undefined);
  g.plan({ ...g.sheet, form: '3-5-2' });
  g.finish();
  assert.equal(g.m.over, true); assert.equal(g.m.T[g.side]!.tac.form, '3-5-2');
  assert.ok(g.changes[g.side].length >= 4);
});
test('the pictures show what happened: passes, tackles, dives and celebrations', () => {
  const g = kickoff('a'); g.finish();
  const seen = new Set<number>();
  for (let i = 0; i < g.frames; i++) for (let k = 49; k < 60; k++) { seen.add(g.frame(i)[k]! & 255); seen.add(g.frame(i)[k]! >> 8); }
  assert.ok(seen.size >= 11, `poses used: ${[...seen].join(' ')}`);
});
test('every kick, header, throw and first touch happens at the ball, and a dribbler keeps it at his feet', () => {
  const kinds = new Set<string>(); let strikes = 0, off = 0, far = 0, owned = 0, behind = 0, runs = 0, jumps = 0, steps = 0;
  for (const seed of ['a', 'b', 'c']) {
    const g = kickoff(seed); while (g.frames < 6000 && !g.over) { g.advance(0.1); if (g.phase === 'half-time') g.resume(); }
    for (let n = 3; n < g.frames - 40; n++) {
      const f = g.frame(n), was = g.frame(n - 1), ball = [f[44]! / 100, f[45]! / 100, f[46]! / 100] as const, gap = (i: number) => Math.hypot(f[i * 2]! / 100 - ball[0], f[i * 2 + 1]! / 100 - ball[1]);
      if (f[FRAME.kick] && f[FRAME.kick + 2] === SWING.strike * 100) {
        const i = f[FRAME.kick]! - 1, pose = POSES[((f[49 + (i >> 1)]! >> (i % 2 ? 8 : 0)) & 255) - 1]!;
        strikes++; kinds.add(pose);
        const high = pose === 'header' ? [1.7, 2.1] : pose === 'throw' ? [1.4, 1.8] : [0, 0.4];
        if (gap(i) > 0.5 || ball[2] < high[0]! || ball[2] > high[1]!) off++;
        assert.equal(was[FRAME.kick], i + 1, 'the swing began before the strike');
      }
      const o = f[48]!, dead = Math.hypot(f[44]! - was[44]!, f[45]! - was[45]!) > 1000;
      if (o >= 0 && o % 11 && !dead) {
        owned++; if (gap(o) > 1.15) far++;
        const vx = f[o * 2]! - was[o * 2]!, vy = f[o * 2 + 1]! - was[o * 2 + 1]!, v = Math.hypot(vx, vy);
        if (v > 90 && was[48] === o && !f[FRAME.kick]) { runs++; if ((vx * (ball[0] * 100 - f[o * 2]!) + vy * (ball[1] * 100 - f[o * 2 + 1]!)) / v < 0) behind++; }
      }
      const way = [0, 1, 2, 3].map((k) => { const at = (j: number) => (j === 3 ? 44 : FRAME.path + j * 3), p = k ? at(k - 1) : 44, q = k ? f : was; return Math.hypot(f[at(k)]! - q[p]!, f[at(k) + 1]! - q[p + 1]!) / 100; });
      if (!dead) { steps += 4; jumps += way.filter((d) => d > 3).length; }
    }
  }
  assert.ok(strikes > 500 && ['kick', 'shoot', 'header', 'throw'].every((k) => kinds.has(k)), `${strikes} strikes: ${[...kinds]}`);
  assert.ok(off / strikes < 0.01, `${off} of ${strikes} strikes miss the ball`);
  assert.ok(far / owned < 0.01, `${far} of ${owned} times the ball is not with the man who has it`);
  assert.ok(behind / runs < 0.05, `${behind} of ${runs} times it is behind a man who runs with it`);
  assert.ok(jumps / steps < 0.004, `${jumps} jumps in ${steps}`);
});
test('goals are shown again, mostly from two sides, the clock waits, and it can be skipped', () => {
  let goals = 0, shown = 0; const sides = [0, 0];
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l']) {
    const g = kickoff(seed); let was = g.replay, head = 0;
    while (!g.over) {
      head = g.head; g.advance(0.05);
      if (g.phase === 'half-time') g.resume();
      const r = g.replay;
      if (r) {
        assert.ok(r.at >= 0 && r.at <= g.head, 'only what has been seen is shown again');
        assert.ok(r.strike < r.goal && r.goal - r.strike < 16, `the strike comes before the goal: ${r.strike}, ${r.goal}`);
        assert.ok(g.frame(r.goal)[46]! / 100 < 2.6 && Math.abs(g.frame(r.goal)[45]! / 100 - 34) < 4, 'the ball is in the goal then');
        if (was) { assert.equal(g.head, head, 'the clock waits'); if (was.angle === r.angle) assert.ok(r.at >= was.at - 1e-9); }
        else { shown++; assert.equal(r.angle, 0); assert.ok(g.now(9999).replay!.scorer > 0); }
      } else if (was) { sides[was.angle]!++; }
      was = r ? { ...r } : undefined;
    }
    goals += g.now(0).score[0] + g.now(0).score[1];
  }
  assert.ok(goals > 8 && shown / goals > 0.6 && sides[1]! > sides[0]!, `${shown} of ${goals} goals were shown again, ${sides[1]} from both sides`);
  const g = kickoff('a');
  while (!g.replay && !g.over) { g.advance(0.05); if (g.phase === 'half-time') g.resume(); }
  g.resume(); assert.equal(g.replay, undefined); assert.equal(g.phase, 'play');
});
