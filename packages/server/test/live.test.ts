import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { assistantSheet, choiceOf, makeWorld, openRound, PACE, type Ready, type Sheet, startSeason } from '@bl/engine';
import { POSES, SWING } from '@bl/art';
import { LIVE, LiveMatch } from '../src/live.ts';
import { BACKS, FOULS, FRAME, TRICKS } from '../src/protocol.ts';

const kickoff = (seed: string): LiveMatch => {
  const s = startSeason(makeWorld(createRng(seed), seed), 1, [10]), x: Sheet = assistantSheet(s, 10), r = openRound(s, new Map([[10, choiceOf(s, 10, x)]])).find((g) => g.home === 10 || g.away === 10) as Ready;
  return new LiveMatch(r, r.home === 10 ? 0 : 1, x);
};
/** plays with a fake clock and measures it */
function watch(g: LiveMatch, dt = 0.05) {
  let real = 0, slow = 0, half = 0, stops = 0, announced = false; const halves: number[] = [];
  while (!g.over && real < 1200) {
    const before = g.head;
    g.advance(dt);
    const now = g.now(9999), end = [45, 90, 105, 120][now.half - 1];
    if (now.phase === 'play' && end !== undefined && now.minute >= end - 1) { assert.ok(now.added >= 1, 'the scoreboard has an added-time estimate near the end of the period'); announced = true; }
    assert.ok(g.head >= before, 'the clock never goes back');
    assert.ok(g.visible <= Math.ceil(g.head) + LIVE.known, 'nothing is sent early, but for the few steps a man needs to get ready'); assert.ok(now.minute <= g.frame(Math.ceil(g.head))[47]! / 240 + 1, 'and nothing is told early');
    if (g.phase === 'half-time') { if (!stops++) { halves.push(half); half = 0; } g.resume(); continue; }
    real += dt; half += dt;
    if (g.now(9999).moment) slow += dt;
  }
  halves.push(half);
  assert.ok(announced, 'added time is announced before a period ends');
  return { real, slow, halves };
}
test('the second half begins with everybody in place for the kick-off', () => {
  for (const seed of ['a', 'b', 'c']) {
    const g = kickoff(seed); while (g.phase !== 'half-time') g.advance(0.1);
    const cuts = g.cuts, last = g.head; g.resume(); assert.equal(g.phase, 'play'); assert.equal(g.cuts, cuts + 1, 'the picture jumps'); assert.ok(g.head > last && g.head < last + 20);
    const h = Math.floor(g.head), a = g.frame(h), b = g.frame(h + 1); assert.equal(a[44], 5250); assert.equal(a[45], 3400);
    for (let i = 0; i < 22; i++) if (!g.now(9999).on[i]!.off) { assert.ok(Math.hypot(b[i * 2]! - a[i * 2]!, b[i * 2 + 1]! - a[i * 2 + 1]!) < 260, 'nobody is moved there'); assert.ok(i < 11 ? a[i * 2]! < 5350 : a[i * 2]! > 5150, 'on his own side'); }
  }
});
test('each half lasts five real minutes, a goal at the very end a little longer, with key moments at the speed of life', () => {
  for (const seed of ['a', 'b', 'c']) {
    const g = kickoff(seed), w = watch(g);
    for (const h of w.halves) assert.ok(h > PACE.half - 20 && h < PACE.half + 40, `a half took ${h.toFixed(1)} s in ${seed}`);
    assert.ok(w.slow > 25 && w.slow < 450, `${w.slow.toFixed(0)} s of key moments`);
    const end = g.now(0);
    assert.equal(end.phase, 'full time');
    assert.equal(end.events.filter((e) => e.kind === 'goal').length, end.score[0] + end.score[1]);
  }
});
test('watching live or skipping to the end gives the same football when nobody changes anything', () => {
  let long = 0;
  for (const seed of ['same', 'a', 'b']) {
    const a = kickoff(seed), b = kickoff(seed);
    // the assistant only makes changes when skipping, also for an injured man, so compare the first half up to his first one
    watch(a); b.finish();
    const until = Math.min(2700, b.m.rec.find((e) => e.action === 'sub')?.s ?? 2700), early = (g: LiveMatch) => JSON.stringify(g.m.rec.filter((e) => e.s < until - 5 && e.half === 1).map((e) => [e.s, e.action, e.outcome, e.who]));
    assert.equal(early(a), early(b)); if (until === 2700) long++;
  }
  assert.ok(long > 0, 'at least one whole first half');
});
test('a change reaches the players within about eight seconds, or after the attack that is already on, unless a goal is celebrated', () => {
  let slowed = 0; const waits: number[] = [];
  for (const seed of 'cfgjo') for (const start of [5, 25]) {
    const g = kickoff(seed), sheet = g.sheet; for (let i = 0; i < start * 20; i++) g.advance(0.05);
    if (g.phase !== 'play') continue;
    g.plan({ ...sheet, plan: { ...sheet.plan, ment: 1, tempo: 2 } });
    let wait = 0, goal = false; while (g.now(0).change?.waiting) { goal ||= !!g.party || !!g.replay; if (g.now(0).moment) slowed++; g.advance(0.05); wait += 0.05; }
    if (!goal) { waits.push(wait); assert.ok(wait < 25, `${wait.toFixed(1)} s in ${seed} from ${start}`); }
  }
  waits.sort((a, b) => a - b); assert.ok(waits[waits.length >> 1]! < 9, `typically ${waits[waits.length >> 1]!.toFixed(1)} s`);
  assert.ok(slowed > 20, 'some of them came in a key moment');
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
  // as long as it takes to show what is already worked out: eleven seconds when all of it is a key moment, and a goal shown again stops the clock
  for (let t = 0; t < LIVE.ahead / 6.8 + 14 && g.now(0).change!.waiting; t += 0.05) g.advance(0.05);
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
        // a header may be a dive or a jump, and a shot or a clearance a volley
        const high = pose === 'header' ? [1.1, 2.3] : pose === 'throw' ? [1.4, 1.8] : pose === 'shoot' ? [0, 0.65] : [0, 0.4];
        if (gap(i) > 0.5 || ball[2] < high[0]! || ball[2] > high[1]!) off++;
        assert.equal(was[FRAME.kick], i + 1, 'the swing began before the strike');
      }
      const o = f[48]!, dead = Math.hypot(f[44]! - was[44]!, f[45]! - was[45]!) > 1000;
      if (o >= 0 && o % 11 && !dead) {
        owned++; /* at full speed he pushes it a few steps ahead of him */ if (gap(o) > 1.9) far++;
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
test('between two touches of a dribbler the ball rolls by itself: straight, slower and slower, whatever he does', () => {
  let rolls = 0, bent = 0, faster = 0, tied = 0, wide = 0, feet = 0, long = 0, ahead = 0;
  for (const seed of ['a', 'b', 'c']) {
    const g = kickoff(seed); while (g.frames < 6000 && !g.over) { g.advance(0.1); if (g.phase === 'half-time') g.resume(); }
    const at = (p: number): [number, number] => { const f = g.frame(p >> 2), k = p & 3, i = k === 3 ? 44 : FRAME.path + k * 3; return [f[i]! / 100, f[i + 1]! / 100]; };
    const man = (i: number, p: number): [number, number] => { const n = p >> 2, a = g.frame(n - 1), b = g.frame(n), u = ((p & 3) + 1) / 4; return [(a[i * 2]! + (b[i * 2]! - a[i * 2]!) * u) / 100, (a[i * 2 + 1]! + (b[i * 2 + 1]! - a[i * 2 + 1]!) * u) / 100]; };
    // the picture says at which of its points he touches it, and with which foot
    const touches: { p: number; o: number; foot: number }[] = []; for (let n = 3; n < g.frames - 40; n++) { const t = g.frame(n)[FRAME.push]!; if (t) touches.push({ p: n * 4 + Math.abs(t) - 1, o: g.frame(n)[48]!, foot: Math.sign(t) }); }
    for (const [i, { p: from, o, foot }] of touches.entries()) {
      const next = touches[i + 1]; if (!next || o < 0 || next.o !== o || next.p - from > 32) continue;
      let his = true; for (let n = from >> 2; n <= next.p >> 2; n++) his &&= g.frame(n)[48] === o; if (!his) continue;
      const way = Array.from({ length: next.p - from + 1 }, (_, k) => at(from + k)), [x0, y0] = way[0]!, [x1, y1] = way.at(-1)!, far = Math.hypot(x1 - x0, y1 - y0); if (far < 1) continue;
      rolls++; feet += foot > 0 ? 1 : 0; const step = way.slice(1).map((q, k) => Math.hypot(q[0] - way[k]![0], q[1] - way[k]![1]));
      if (way.some(([x, y]) => Math.abs((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0)) / far > 0.03)) bent++;
      if (step.some((d, k) => k > 0 && d > step[k - 1]! + 0.03) || step.at(-1)! > step[0]! + 0.015) faster++;
      // it stays in front of him: he does not have to come round to a ball that knew where he would go
      const beside = way.map(([x, y], k) => { const [a, b] = man(o, from + k), [c, d] = man(o, from + k - 2), [e, f] = man(o, from + k + 2), v = Math.hypot(e - c, f - d); return v < 0.3 ? 0 : Math.abs((x - a) * (f - d) - (y - b) * (e - c)) / v; });
      if (Math.max(...beside) > 0.9) wide++;
      // a ball on a string keeps its distance from him
      const gaps = way.map(([x, y], k) => { const [a, b] = man(o, from + k); return Math.hypot(x - a, y - b); }); if (Math.max(...gaps) - Math.min(...gaps) < 0.03) tied++; const most = Math.max(...gaps); ahead = Math.max(ahead, most); if (most > 2) long++;
    }
  }
  assert.ok(rolls > 500, `${rolls}`); assert.ok(bent / rolls < 0.01, `${bent} of ${rolls} are not straight`); assert.ok(faster / rolls < 0.01, `${faster} of ${rolls} get faster by themselves`); assert.ok(tied / rolls < 0.05, `${tied} of ${rolls} keep their distance from him`); assert.ok(ahead < 3 && long / rolls < 0.02, `${ahead.toFixed(2)} m from him, ${long} of ${rolls} over two metres`); assert.ok(wide / rolls < 0.02, `${wide} of ${rolls} are beside him and not in front of him`); assert.ok(feet / rolls > 0.3 && feet / rolls < 0.9, `${feet} of ${rolls} with the right foot`); console.log(wide, rolls, tied, long, ahead, feet);
});
test('a high ball flies, bounces and runs on until somebody touches it: it never drops, stops or hangs by itself', () => {
  let points = 0, pulled = 0, hung = 0, braked = 0, over = 0, stops = 0, keeper = 0; const why: string[] = [];
  for (const seed of ['a', 'b', 'c']) {
    const g = kickoff(seed), step = g.m.step.bind(g.m), ends: { n: number; high: boolean; own: number }[] = [];
    g.m.step = () => { const f = g.m.ball.f; step(); if (f && f.k !== 'shot' && g.m.ball.f !== f && !g.m.stopped()) ends.push({ n: g.frames, high: !!f.hi, own: g.m.ball.own }); };
    while (g.frames < 6000 && !g.over) { g.advance(0.1); if (g.phase === 'half-time') g.resume(); }
    const at = (p: number): [number, number, number] => { const f = g.frame(p >> 2), k = p & 3, i = k === 3 ? 44 : FRAME.path + k * 3; return [f[i]! / 100, f[i + 1]! / 100, f[i + 2]! / 100]; };
    /** the nearest man to the ball at a point */
    const near = (p: number) => { const f = g.frame(p >> 2), w = g.frame((p >> 2) - 1), u = ((p & 3) + 1) / 4, [x, y] = at(p); return Math.min(...Array.from({ length: 22 }, (_, i) => Math.hypot((w[i * 2]! + (f[i * 2]! - w[i * 2]!) * u) / 100 - x, (w[i * 2 + 1]! + (f[i * 2 + 1]! - w[i * 2 + 1]!) * u) / 100 - y))); };
    for (const e of ends) {
      if (e.n < 8 || e.n > g.frames - 12) continue;
      if (e.high && e.own >= 0 && e.own % 11) over++;
      for (let p = e.n * 4 - 12; p < e.n * 4 + 4; p++) {
        const [a, b, c] = [at(p - 1), at(p), at(p + 1)], v = Math.hypot(b[0] - a[0], b[1] - a[1]) * 16, w = Math.hypot(c[0] - b[0], c[1] - b[1]) * 16; if (v > 60 || w > 60 || near(p) < 1.3) continue;
        points++;
        // nothing but gravity pulls it down, a little more when it still has to come down to a head or a chest
        if (c[2] > 0.3 && (c[2] - 2 * b[2] + a[2]) * 256 < -26) { pulled++; why.push(`${seed}${p >> 2} pulled`); }
        if (b[2] > 0.5 && v < 0.5 && w < 0.5) hung++;
        // a bounce takes a third of its speed at most
        if (v > 5 && w < v * 0.6) { braked++; why.push(`${seed}${p >> 2} ${v.toFixed(0)}>${w.toFixed(0)}`); }
        // open: about once in 18 stretches like these the ball waits a fifth of a second for a keeper who claims a cross
        if (v > 5 && w < 0.5) { if (g.frame(p >> 2)[48]! % 11 === 0) keeper++; else stops++; }
      }
    }
  }
  assert.ok(points > 3000 && over > 20, `${points} points, ${over} high balls taken`); assert.equal(stops, 0, why.join(', ')); assert.ok(keeper <= 1, why.join(', ')); assert.ok(braked / points < 0.004, `${braked} of ${points}: ${why}`); assert.ok(pulled / points < 0.004, `${pulled} of ${points}: ${why}`); assert.ok(hung / points < 0.002, `${hung} of ${points} hang in the air`);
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
  // the first of these matches in which a goal is shown again
  let g = kickoff('a');
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) { g = kickoff(seed); while (!g.replay && !g.over) { g.advance(0.05); if (g.phase === 'half-time') g.resume(); } if (g.replay) break; }
  g.resume(); assert.equal(g.replay, undefined); assert.equal(g.phase, 'play');
});
test('what a graphic is told agrees with the match, and never comes early', () => {
  let goals = 0, chances = 0, subs = 0, cards = 0;
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
    const g = kickoff(seed), told: ReturnType<LiveMatch['now']>['events'] = []; let seen = 0;
    while (!g.over) {
      g.advance(0.05); if (g.phase === 'half-time') g.resume();
      const n = g.now(seen); seen = n.seen; told.push(...n.events);
      for (const e of n.events) {
        assert.ok(e.minute <= n.minute, 'nothing before its minute');
        if (e.kind === 'goal') assert.deepEqual(e.score, n.events.filter((x) => x.kind === 'goal').at(-1) === e ? n.score : e.score, 'the score on the board is the score of the match');
      }
      if (n.chance !== undefined) { chances++; assert.ok(n.moment); assert.ok(n.on.some((p) => p.id === n.chance)); }
    }
    const all = [...g.m.P, ...g.m.gone], count = (id: number | undefined, what: 'player' | 'second', kind: string) => told.filter((e) => e.kind === kind && e[what] === id).length;
    for (const p of all) { assert.equal(count(p.q.id, 'player', 'goal'), p.g, `${p.n}’s goals`); assert.equal(count(p.q.id, 'second', 'goal'), p.a, `${p.n}’s assists`); }
    for (const e of told) {
      if (e.kind === 'goal') { goals++; const before = told.slice(0, told.indexOf(e) + 1).filter((x) => x.kind === 'goal'); assert.equal(e.nth, before.filter((x) => x.player === e.player).length); assert.deepEqual(e.score, [0, 1].map((t) => before.filter((x) => x.side === t).length)); assert.ok(e.metres! > 0 && e.metres! < 60 && e.chance! > 0 && e.chance! < 1); }
      if (e.kind === 'sub') { subs++; assert.ok(g.m.gone.some((p) => p.q.id === e.second)); assert.ok(e.text.includes(all.find((p) => p.q.id === e.player)!.n) && e.text.includes(all.find((p) => p.q.id === e.second)!.n)); }
      if (e.kind === 'yel' || e.kind === 'red') { cards++; const p = all.find((q) => q.q.id === e.player)!, f = all.find((q) => q.q.id === e.second)!; assert.equal(p.t, e.side); assert.notEqual(f.t, e.side); if (e.kind === 'yel') assert.ok(e.text.includes(p.n) && (e.why === 'persistent' ? e.text.includes('one foul too many') : e.text.includes(f.n)), e.text); }
    }
  }
  assert.ok(goals > 3 && chances > 100 && subs > 1 && cards > 3, `${goals} goals, ${chances} looks at a chance, ${subs} substitutions, ${cards} cards`);
});
test('a man who takes on an opponent does it with the ball, from before it is decided, and turns the way he really goes', () => {
  let n = 0, early = 0, turned = 0, right = 0; const kinds = new Set<number>(), T = FRAME.trick;
  for (const seed of ['a', 'b', 'c']) {
    const g = kickoff(seed); while (!g.over) { g.advance(0.1); if (g.phase === 'half-time') g.resume(); }
    // a turn with a man at his back is no take-on: it is shown in another way, see the next test
    const tried = g.m.rec.filter((e) => e.action === 'dribble' && e.outcome !== 'kept' && !e.factors?.turn).length; let here = 0;
    for (let i = 5; i < g.frames - 8; i++) {
      const f = g.frame(i); if (!f[T]) continue; const k = f[T]! - 1; assert.equal(f[48], k, 'he has the ball'); kinds.add(f[T + 1]!);
      if (g.frame(i - 1)[T] === f[T]) continue;
      if (f[T + 1] !== 6) /* 6 is drawing the ball back, which beats nobody */ here++; n++; if (f[T + 3]! <= -200) early++;
      const at = i - f[T + 3]! / 100, turn = f[T + 2]! / 100, way = (a: number, b: number) => Math.atan2(g.frame(b)[k * 2 + 1]! - g.frame(a)[k * 2 + 1]!, g.frame(b)[k * 2]! - g.frame(a)[k * 2]!);
      if (Math.abs(turn) > 0.5 && g.frame(at + 4)[48] === k) { turned++; if (Math.sign(Math.sin(way(at, at + 4) - way(at - 3, at))) === Math.sign(turn)) right++; }
    }
    assert.ok(here > tried * 0.85, `${here} of ${tried} are seen`);
  }
  assert.ok(n > 60 && early / n > 0.8, `${early} of ${n} begin half a second before it is decided`); assert.ok(turned > 8 && right / turned > 0.9, `${right} of ${turned}`); assert.ok(kinds.size >= 3, [...kinds].join());
});
test('who takes it with a man at his back is shown doing so, and no trick is sent that the screen does not know', () => {
  const g = kickoff('at his back'); g.finish(); const seen = new Set<string>(); let tricks = 0, turns = 0;
  for (let n = 0; n < g.frames; n++) { const f = g.frame(n), back = (f[FRAME.clean]! >> 11) & 3; if (back > 1) turns++; if (back) { seen.add(BACKS[back - 1]!); assert.ok(f[48]! >= 0, 'somebody has the ball'); } if (f[FRAME.trick]) { tricks++; assert.ok(TRICKS[f[FRAME.trick + 1]! - 1], `trick ${f[FRAME.trick + 1]}`); } }
  assert.ok(tricks > 20 && seen.has('atback') && seen.has('backturn'), `${tricks} ${[...seen]}`);
  const past = g.m.rec.filter((e) => e.action === 'dribble' && e.outcome === 'past' && e.factors?.turn).length; assert.ok(past > 0); assert.equal(turns, past, 'everybody who turns past his man is seen to');
});
test('no man is seen inside another for long, and a ball off the post gets away before anybody has it', () => {
  let close = 0, steps = 0, longest = 0, posts = 0;
  // five matches for the men, and as many as it takes until a post is hit
  for (let n = 0; n < 5 || (!posts && n < 20); n++) {
    const g = kickoff(`apart${n}`), run = new Map<number, number>(); g.finish();
    if (n < 5) for (let k = 0; k < g.frames; k++) { const f = g.frame(k); steps++; for (let i = 0; i < 22; i++) for (let j = i + 1; j < 22; j++) { const at = i * 22 + j, on = f[i * 2]! > 0 && f[i * 2]! < 10500 && f[i * 2 + 1]! > 0 && f[i * 2 + 1]! < 6800 && Math.hypot(f[i * 2]! - f[j * 2]!, f[i * 2 + 1]! - f[j * 2 + 1]!) < 45, v = on ? (run.get(at) ?? 0) + 1 : 0; run.set(at, v); if (on) close++; longest = Math.max(longest, v / 4); } }
    for (const r of g.m.rec) if (r.action === 'shot' && r.outcome === 'post') {
      const from = Array.from({ length: g.frames }, (_, k) => k).find((k) => g.frame(k)[47]! / 4 >= r.s && Math.min(g.frame(k)[44]!, 10500 - g.frame(k)[44]!) < 5); if (from === undefined || from + 2 >= g.frames) continue; // the last kick of a match has nothing after it
      posts++; assert.deepEqual([1, 2].map((k) => g.frame(from + k)[48]), [-1, -1], `nobody has it yet at ${r.s}`);
    }
  }
  assert.ok(close / steps < 0.04, `${(close / steps).toFixed(3)} pairs a step`); assert.ok(longest <= 2, `${longest} s`); assert.ok(posts > 0, 'a post was hit');
});
test('a ball that went out comes back to its spot, and a corner that is set up is also seen', () => {
  let jumps = 0, through = 0, corners = 0, missed = 0, waits = 0;
  for (const seed of ['back0', 'back1', 'back2']) {
    const g = kickoff(seed), cuts: number[] = [], at = () => g.frame(Math.floor(g.head))[47]! / 4; let skips = false, still = 0, was = '';
    while (!g.over) {
      g.advance(0.05); if (g.phase === 'half-time') { g.resume(); continue; }
      if (g.skips && !skips) cuts.push(at()); skips = g.skips;
      const f = g.frame(Math.floor(g.head)), now = f.slice(44, 47).join(); still = !skips && !g.replay && f[48]! < 0 && now === was ? still + 0.05 : 0; was = now; /* a corner or free kick shown from the start takes up to 7 s: he places the ball, goes back, stands and runs up */ if (still > 7.5) { waits++; still = 0; }
    }
    // from one of the four points of a step to the next. The kick-off after a goal is a new start.
    let p: number[] | undefined;
    for (let k = 1; k < g.frames; k++) for (let i = 0; i < 4; i++) { const f = g.frame(k), b = i === 3 ? 44 : FRAME.path + i * 3, q = [f[b]!, f[b + 1]!, f[b + 2]!]; if (p && Math.hypot(q[0]! - 5250, q[1]! - 3400) > 100) { if (Math.hypot(q[0]! - p[0]!, q[1]! - p[1]!) > 450) jumps++; for (const x of [0, 10500]) if ((p[0]! - x) * (q[0]! - x) < 0 && Math.abs(q[0]! - 5250) < 5250 && Math.abs(q[1]! - 3400) < 330 && Math.max(p[2]!, q[2]!) < 220 && /* a man who is still behind fetches it from the net and carries it out in his hands */ !(f[48]! >= 0 && f[46]! === 105)) through++; } p = q; }
    for (const [i, e] of g.m.rec.entries()) if (e.action === 'restart' && e.outcome === 'corner') { const next = g.m.rec.slice(i + 1).find((q) => q.action !== 'restart' && q.s > e.s); /* the match clock goes on 20 s when it is given. A half that is late leaves within two seconds. */ corners++; if (next && cuts.some((s) => s > e.s + 23.5 && s < next.s)) missed++; }
  }
  assert.ok(corners > 5); /* one in about 300 is given in the very last seconds, measured over 96 matches before and after the duels were rebuilt */ assert.ok(missed <= 1, `${missed} corners were set up and then skipped`); assert.ok(jumps <= 3, `the ball was suddenly somewhere else ${jumps} times`); assert.equal(through, 0, 'it came back through the goal'); /* measured over 14 other matches: 1.5 a match, before and after defending was rebuilt */ assert.ok(waits <= 6, `${waits} long waits`);
});

test('the captain wears the band, and when he goes off the best leader on the pitch takes it', () => {
  const g = kickoff('band'), side = g.side, l = g.ready.lineups[side], first = l.xi[l.captain]!.id, other = g.now(0).captains![1 - side]!;
  assert.equal(g.now(0).captains![side], first); assert.equal(g.now(0).sheet!.xi[g.now(0).sheet!.captain], first);
  while (g.minute < 3) g.advance(0.1);
  // two men change places: he keeps it
  const [a, b] = l.xi.filter((p, i) => i > 0 && p.id !== first); if (l.captain > 0) { assert.equal(g.swap(first, a!.id), undefined); assert.equal(g.now(0).sheet!.xi[g.now(0).sheet!.captain], first); } else assert.equal(g.swap(a!.id, b!.id), undefined);
  const bench = l.bench.find((p) => (p.position === 'GK') === (l.captain === 0))!; assert.equal(g.sub(first, bench.id), undefined);
  const next = [...l.xi, bench].filter((p) => p.id !== first).reduce((x, y) => (y.attributes.leadership > x.attributes.leadership ? y : x)).id;
  assert.equal(g.now(0).sheet!.xi[g.now(0).sheet!.captain], next, 'his manager sees it at once');
  assert.equal(g.now(0).captains![side], first, 'and the screens when the clock gets there');
  for (let i = 0; i < 600 && g.now(0).captains![side] === first; i++) g.advance(0.1);
  assert.equal(g.now(0).captains![side], next); assert.equal(g.now(0, null).captains![1 - side], other);
  // sent off: it moves on again
  const him = g.m.team(side).find((p) => p.q.id === next)!; him.off = 1; for (let i = 0; i < 600 && g.now(0).captains![side] === next; i++) g.advance(0.1);
  const third = g.now(0).captains![side]!; assert.notEqual(third, next); assert.ok(g.now(0).on.some((p) => p.id === third && !p.off));
});

test('at every foul the two men are at each other, and he is seen going in before it is called', () => {
  let fouls = 0, early = 0, far = 0; const kinds = new Set<string>();
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
    const g = kickoff(seed), F = FRAME.foul, gap = (f: Int16Array) => { const a = f[F]! - 1, b = f[F + 1]! - 1; return Math.hypot(f[a * 2]! - f[b * 2]!, f[a * 2 + 1]! - f[b * 2 + 1]!) / 100; };
    let last = 0; while (!g.over) {
      g.advance(0.1); if (g.phase === 'half-time') { g.resume(); continue; }
      for (; last <= Math.floor(g.head); last++) {
        const f = g.frame(last); if (!f[F] || f[F + 3] !== 0) continue; fouls++; const kind = FOULS[f[F + 2]! - 1]!; kinds.add(kind);
        assert.notEqual(f[F]! <= 11, f[F + 1]! <= 11, 'nobody fouls his own man');
        /* a slide now and then begins a little further away: twice in some 230 fouls, from 1.91 m */ if (kind === 'slide' && gap(f) >= 1.05) far++;
        assert.ok(gap(f) < (kind === 'slide' ? 2 : 1.05) && far < 3, `${seed} ${last}: a ${kind} from ${gap(f).toFixed(2)} m away`);
        const b = g.frame(last - 2); if (b[F] === f[F] && b[F + 1] === f[F + 1] && b[F + 3] === -200) early++;
      }
    }
  }
  assert.ok(fouls > 40, `${fouls} fouls`); assert.equal(kinds.size, FOULS.length, [...kinds].join()); assert.ok(early > fouls * 0.95, `${early} of ${fouls} are seen coming`);
});
test('whoever touches the ball is at the ball: nobody knocks it away, blocks it or sends it behind from a distance', () => {
  let tackles = 0, blocks = 0, crosses = 0, still = 0; const far: string[] = [];
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
    const g = kickoff(seed), m = g.m, step = m.step.bind(m), knocks: { n: number; i: number; shot: boolean; cross: boolean }[] = []; let was = m.knock, rec = m.rec.length;
    m.step = () => {
      const f = m.ball.f; step(); const now = m.rec.slice(rec); rec = m.rec.length;
      if (m.knock && m.knock !== was && m.player(m.knock.i).role !== 'GK') knocks.push({ n: g.frames, i: m.knock.i, shot: f?.k === 'shot', cross: now.some((e) => e.action === 'cross') });
      was = m.knock;
    };
    while (g.frames < 12000 && !g.over) { g.advance(0.1); if (g.phase === 'half-time') g.resume(); }
    for (const { n, i, shot, cross } of knocks) {
      if (n < 8 || n > g.frames - 4) continue;
      // from the picture before to this one: how near the ball comes to him
      const a = g.frame(n - 1), b = g.frame(n), near = Math.min(...[-1, 0, 1, 2, 3].map((k) => { const f = k < 0 ? a : b, at = k < 0 || k === 3 ? 44 : FRAME.path + k * 3, u = (k + 1) / 4, man = (c: 0 | 1) => a[i * 2 + c]! * (1 - u) + b[i * 2 + c]! * u; return Math.hypot(f[at]! - man(0), f[at + 1]! - man(1)) / 100; }));
      if (shot) blocks++; else if (cross) crosses++; else tackles++;
      if (near > 0.7) far.push(`${seed} step ${n}: man ${i} is ${near.toFixed(2)} m from it`);
      if (![n - 1, n, n + 1].some((k) => ((g.frame(k)[49 + (i >> 1)]! >> (i % 2 ? 8 : 0)) & 255) > 0)) still++;
    }
  }
  assert.ok(tackles > 100 && blocks > 3 && crosses > 0, `${tackles} tackles, ${blocks} blocked shots, ${crosses} blocked crosses`);
  assert.deepEqual(far, []); assert.equal(still, 0, 'and he is seen to do something');
});

test('the teams change ends at half-time', () => {
  const l = kickoff('ends'); l.finish();
  // metres along the pitch of a keeper, as a screen is given it
  const keeper = (i: number, k: 0 | 1) => l.shown(i)[k * 22]! / 100, second = (() => { let i = 1; while (i < l.frames && l.shown(i) === l.frame(i)) i++; return i; })();
  assert.ok(second > 1 && second < l.frames - 1, 'there is a second half');
  for (const [from, to, home] of [[0, second, true], [second, l.frames, false]] as const) {
    let h = 0, a = 0; for (let i = from; i < to; i++) { h += keeper(i, 0); a += keeper(i, 1); }
    assert.equal(h < a, home, 'the home keeper is at one end before the break and at the other after it');
  }
  // half a turn, not a mirror: nothing else about the step changes
  const f = l.frame(second + 40), o = l.shown(second + 40);
  assert.equal(o[0]! + f[0]!, 10500); assert.equal(o[1]! + f[1]!, 6800); assert.equal(o[46], f[46]); assert.equal(o[48], f[48]);
});
