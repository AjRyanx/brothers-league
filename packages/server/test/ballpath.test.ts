import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assistantSheet, choiceOf, createMatch, makeWorld, type MatchElements, openRound, startSeason, TUNED } from '@bl/engine';
import { createRng } from '@bl/shared';
import { ballHeight, glovesAt, SIZES } from '@bl/art';
import { BallPath } from '../src/ballpath.ts';
import { GOAL } from '../src/protocol.ts';

const lineups = (seed: string) => { const s = startSeason(makeWorld(createRng(seed), seed), 1, [10]), r = openRound(s, new Map([[10, choiceOf(s, 10, assistantSheet(s, 10))]]))[0]!; return { home: r.sheets[0], away: r.sheets[1], seed: r.seed }; };
/** Plays whole matches and looks at every point of the ball's way */
function watch(seed: string, weather?: MatchElements) {
  const m = createMatch({ ...lineups(seed), weather }, TUNED), path = new BallPath(), all: { p: [number, number, number]; goal: number; dead: string | undefined; own: number; shot: string | undefined }[] = [];
  let goals = 0;
  while (!m.over) {
    m.step();
    if (m.brk) m.second();
    const now = path.step(m);
    assert.equal(now.length, 4);
    if (m.score[0] + m.score[1] > goals) goals++;
    const from = all.length;
    for (const p of now) all.push({ p, goal: goals, dead: m.stopped()?.k, own: m.ball.own, shot: m.ball.f?.k === 'shot' ? m.ball.f.res : undefined });
    // what is only known now about its way here, as on the screen
    if (path.way) for (const [i, p] of path.way.points.entries()) { const x = all[from + path.way.after - path.way.points.length + i]; if (x) x.p = p; }
  }
  return { all, goals, score: m.score };
}
const seeds = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
test('every goal goes in between the posts, under the bar, and stays in the net', () => {
  let goals = 0;
  for (const s of seeds) {
    const { all, goals: n } = watch(s); goals += n;
    for (let g = 1; g <= n; g++) {
      const at = all.findIndex((x) => x.goal === g), after = all.slice(at - 1, at + 40).filter((x) => x.p[0] < 0 || x.p[0] > 105);
      assert.ok(after.length > 25, `seed ${s} goal ${g}: in the net for only ${after.length} points`);
      for (const { p } of after) {
        const deep = p[0] < 0 ? -p[0] : p[0] - 105;
        assert.ok(Math.abs(p[1] - 34) < GOAL.half + 0.6 && p[2] < GOAL.high + 0.3 && deep < GOAL.foot + 1.2, `seed ${s} goal ${g}: ${p.map((v) => v.toFixed(2))}`);
      }
      const deepest = Math.max(...after.map(({ p }) => (p[0] < 0 ? -p[0] : p[0] - 105)));
      // a header from the goal line goes in almost along it, and stops by the side of the net
      assert.ok(deepest > 0.5, `seed ${s} goal ${g}: only ${deepest.toFixed(2)} deep`);
      const last = after.at(-1)!.p, rest = last[0] < 0 ? -last[0] : last[0] - 105;
      assert.ok(rest > 0.4, `seed ${s} goal ${g}: the net threw it back to ${rest.toFixed(2)}`);
    }
  }
  assert.ok(goals >= 10, `${goals} goals`);
});
test('the ball never jumps in open play, never sinks, and only a goal puts it in a net', () => {
  let jumps = 0, points = 0, air = 0;
  for (const s of seeds) {
    const { all } = watch(s);
    for (let i = 1; i < all.length; i++) {
      const a = all[i - 1]!, b = all[i]!, d = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]);
      assert.ok(b.p.every(Number.isFinite) && b.p[2] >= 0 && b.p[2] < 16, `${b.p}`);
      if (b.dead || a.dead) continue;
      points++;
      if (b.p[2] > 0.5) air++;
      if (d > 3.2) jumps++;
      if (b.shot && b.shot !== 'goal') assert.ok(!(Math.abs(b.p[1] - 34) < GOAL.half - 0.3 && b.p[2] < GOAL.high - 0.2 && (b.p[0] < -0.35 || b.p[0] > 105.35)), `seed ${s}: a ${b.shot} went in at ${b.p}`);
    }
  }
  assert.ok(jumps / points < 0.002, `${jumps} jumps in ${points}`);
  assert.ok(air / points > 0.05, `in the air ${((air / points) * 100).toFixed(1)}%`);
});
test('wind and mud bend its way without a jump', () => {
  const storm: MatchElements = { sky: 'storm', deg: 8, wind: 22, wet: 1, mud: 0, lying: 0, blows: 1 };
  for (const [name, weather] of [['storm', storm], ['mud', { ...storm, sky: 'cloud', wind: 3, wet: 0.3, mud: 1 }]] as const) for (const s of seeds.slice(0, 2)) {
    const { all } = watch(s, weather); let jumps = 0, points = 0;
    for (let i = 1; i < all.length; i++) { const a = all[i - 1]!, b = all[i]!; assert.ok(b.p.every(Number.isFinite) && b.p[2] >= 0 && b.p[2] < 16); if (a.dead || b.dead) continue; points++; if (Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]) > 3.2) jumps++; }
    assert.ok(jumps / points < 0.002, `${name}, seed ${s}: ${jumps} jumps in ${points}`);
  }
});
test('watching the ball changes nothing in the match', () => {
  const plain = createMatch(lineups('same'), TUNED), seen = createMatch(lineups('same'), TUNED), path = new BallPath();
  while (!plain.over) { plain.step(); if (plain.brk) plain.second(); seen.step(); path.step(seen); if (seen.brk) seen.second(); }
  assert.deepEqual(seen.score, plain.score); assert.deepEqual(seen.ev, plain.ev); assert.deepEqual(seen.rec, plain.rec);
});
test('a save meets the gloves, a goal beats them, and the keeper never jumps from one place to another', () => {
  let dives = 0, stands = 0, beaten = 0, touched = 0;
  // a save without a dive is rare: more matches
  for (const s of [...seeds, 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p']) {
    const m = createMatch(lineups(s), TUNED), path = new BallPath();
    let shot = m.ball.f, was = path.keeper, last: [number, number, number] | undefined;
    while (!m.over) {
      m.step(); if (m.brk) m.second();
      const now = path.step(m), k = path.keeper;
      if (k && was && k.i === was.i) assert.ok(Math.hypot(k.x - was.x, k.y - was.y) < 2.6, `seed ${s}: the keeper moved ${Math.hypot(k.x - was.x, k.y - was.y).toFixed(1)} m in a quarter of a second`);
      if (shot?.k === 'shot' && m.ball.f !== shot && k && (shot.res === 'save' || shot.res === 'goal')) {
        const g = glovesAt(shot.res === 'save' ? 1 : k.q, k.aim), y = k.dive ? k.y + k.side * g.out : k.y, /* it may have arrived exactly with the picture before */ end = [...(last ? [last] : []), ...now].reduce((a, b) => (Math.hypot(b[0] - k.x, b[1] - y) < Math.hypot(a[0] - k.x, a[1] - y) ? b : a)), off = Math.abs(y - end[1]);
        // how close the ball really comes to his gloves on its way: along, across and in height
        let close = 9, from = last ?? now[0]!;
        for (const b of now) { for (let w = 0; w <= 1; w += 0.1) { const [x, z, h] = [0, 1, 2].map((i) => from[i]! + (b[i]! - from[i]!) * w) as [number, number, number]; close = Math.min(close, Math.hypot(x - k.x, z - y, ballHeight(h) - g.high)); } from = b; }
        if (k.dive && shot.res === 'save' && close <= 0.3) touched++;
        if (shot.res === 'goal') { beaten++; assert.ok(!k.dive || close > 0.3, `seed ${s}: a goal went through his gloves`); }
        else { if (k.dive) dives++; else stands++; assert.ok(off < 0.35, `seed ${s}: gloves ${off.toFixed(2)} m from a ball he saves (${k.dive ? 'dive' : 'standing'})`); assert.ok(!k.dive || Math.abs(g.high - k.aim) < 0.3, `seed ${s}: gloves at ${g.high.toFixed(2)} m, ball at ${k.aim.toFixed(2)} m`); }
      }
      shot = m.ball.f; was = k; last = now.at(-1);
    }
  }
  assert.ok(touched / dives > 0.9, `the same measure finds the ball in his gloves in ${touched} of ${dives} saves`);
  assert.ok(dives > 10 && stands > 2 && beaten >= 10, `${dives} dives, ${stands} standing, ${beaten} beaten`);
});
test('men, ball and goal have the sizes they have in life', () => {
  assert.ok(SIZES.man > 1.75 && SIZES.man < 1.95 && SIZES.man < GOAL.high);
  assert.ok(SIZES.ball === 0.11, 'the ball is 22 cm across');
});
