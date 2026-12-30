/** Celebrations: the right one for each goal, team-mates who arrive, extra time only when there is room, and the same football as without them. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POSES } from '@bl/art';
import { assistantSheet, choiceOf, makeWorld, openRound, type Ready, startSeason, PACE } from '@bl/engine';
import { createRng } from '@bl/shared';
import { CHEER, cheerFor, type GoalFacts, OWN } from '../src/celebration.ts';
import { LiveMatch } from '../src/live.ts';
import { type Cheer, FRAME } from '../src/protocol.ts';

const world = startSeason(makeWorld(createRng('cheer'), 'cheer'), 1, [10]), sheet = assistantSheet(world, 10), ready = openRound(world, new Map([[10, choiceOf(world, 10, sheet)]])).find((g) => g.home === 10 || g.away === 10) as Ready;
const kickoff = (n: number, shared = false): LiveMatch => new LiveMatch({ ...ready, seed: ready.seed + n * 101 }, ready.home === 10 ? 0 : 1, sheet, shared);

test('the celebration fits the goal, and the first reason counts', () => {
  const goal = (o: Partial<GoalFacts>): Cheer => cheerFor({ side: 0, score: [1, 0], minute: 30, nth: 1, metres: 10, chance: 0.3, brothers: false, ...o });
  assert.equal(goal({}), 'own');
  assert.equal(goal({ score: [1, 3], nth: 3, minute: 88, brothers: true }), 'none');
  assert.equal(goal({ side: 1, score: [3, 1] }), 'none');
  assert.equal(goal({ score: [2, 3], minute: 88 }), 'own', 'one behind is not two behind');
  assert.equal(goal({ score: [3, 2], nth: 3, minute: 88, brothers: true }), 'three');
  assert.equal(goal({ score: [5, 0], nth: 4 }), 'own');
  assert.equal(goal({ score: [2, 2], minute: 81 }), 'pile'); assert.equal(goal({ score: [2, 1], minute: 90, brothers: true }), 'pile');
  assert.equal(goal({ score: [2, 1], minute: 80 }), 'own'); assert.equal(goal({ score: [3, 1], minute: 90 }), 'own', 'a third one is not a lead');
  assert.equal(goal({ brothers: true, metres: 30 }), 'badge');
  assert.equal(goal({ metres: 25 }), 'plane'); assert.equal(goal({ chance: 0.09 }), 'plane'); assert.equal(goal({ chance: 0.1, metres: 24 }), 'own');
});
test('team-mates really reach the scorer, nobody jumps, and the ball comes back when there is no time', () => {
  let goals = 0, reached = 0, fetched = 0, none = 0; const poseOf = (f: Int16Array, i: number) => POSES[((f[49 + (i >> 1)]! >> (i % 2 ? 8 : 0)) & 255) - 1];
  for (let n = 0; n < 160 && (n < 14 || none < 5); n++) {
    const g = kickoff(n); if (n % 3 === 0) g.join(g.side ? 0 : 1, assistantSheet(world, g.side ? ready.home : ready.away)); g.finish();
    for (const q of g.goals) {
      if (q.end === undefined) continue;
      const list = [...Array.from({ length: q.end - q.at + 1 }, (_, i) => g.frame(q.at + i)), ...q.more], star = list.at(-1)![FRAME.star]! - 1, last = list.at(-1)!, mine = star < 11 ? 0 : 11;
      if (q.end - q.at < CHEER.steps) continue;
      const at = (f: Int16Array, i: number) => [f[i * 2]! / 100, f[i * 2 + 1]! / 100] as const, far = (f: Int16Array, i: number, j: number) => Math.hypot(at(f, i)[0] - at(f, j)[0], at(f, i)[1] - at(f, j)[1]);
      assert.ok(star >= 0, 'the camera knows whom to follow'); assert.equal(list[1]![FRAME.star], 0, 'the ball goes in first');
      for (const [k, f] of list.entries()) if (k) for (let i = mine + 1; i < mine + 11; i++) { const [x0, y0] = at(list[k - 1]!, i), [x, y] = at(f, i), d = Math.hypot(x - x0, y - y0); assert.ok(d < 2.6, `${q.cheer}: man ${i} moves ${d.toFixed(1)} m in step ${k}`); assert.ok(g.m.player(i).off || (x > -3 && x < 108 && y > 0 && y < 68), `${q.cheer}: ${x}, ${y}`); }
      if (q.cheer === 'none') { none++; assert.equal(q.more.length, 0); if (last[48] === star && last[46]! > 90) fetched++; continue; }
      goals++;
      const near = Array.from({ length: 11 }, (_, i) => mine + i).filter((i) => i !== star && far(last, i, star) < 2.5).length;
      if (near >= 5) reached++;
      const own = list.map((f) => poseOf(f, star)); assert.ok(own.includes(({ three: 'three', badge: 'badge', plane: 'plane', pile: 'knees', own: own.find((p) => p && (OWN as readonly string[]).includes(p))! } as const)[q.cheer]), `${q.cheer}: ${own}`);
    }
  }
  assert.ok(goals > 15, `${goals}`); assert.ok(reached / goals > 0.95, `${reached} of ${goals}`); assert.ok(none > 0 && fetched / none > 0.7, `${fetched} of ${none} brought the ball back`);
});
test('a longer celebration is only given when there is room: halves keep their length, and the football is the same', () => {
  let long = 0, goals = 0, waits = 0, late = 0; const MATCHES = 60, results = (g: LiveMatch) => JSON.stringify([g.m.score, g.m.ev.map((e) => [e.m, e.k, e.x])]);
  for (let n = 0; n < MATCHES; n++) {
    const g = kickoff(n), quick = kickoff(n); let half = 0, was = g.party, cuts = 0, then = 0;
    const kicksOff = () => { if (g.cuts > cuts) { cuts = g.cuts; const f = g.frame(Math.floor(g.head)); assert.ok(Math.abs(f[44]! - 5250) < 100 && Math.abs(f[45]! - 3400) < 100, 'the cut goes to a kick-off'); } };
    quick.assist[g.side] = g.assist[g.side] = true; quick.finish();
    while (!g.over) {
      const head = g.head; g.advance(0.1); half += 0.1;
      if (g.party) { then = g.party.replays; assert.equal(g.speed, 1); if (was) { assert.equal(g.head, head, 'the match waits'); waits++; } else { long++; assert.ok(g.now(9999).cheer); assert.equal(g.extra.length, g.party.length); } }
      kicksOff();
      if (was && !g.party) assert.equal(!!g.replay, then > 0, 'what was promised is shown again');
      was = g.party;
      if (g.phase === 'half-time' || g.over) { if (half > PACE.half + 15) late++; /* a goal at the whistle is still celebrated and shown again, and there can be three in the last five minutes */ assert.ok(half < PACE.half + 90, `a half took ${half.toFixed(1)} s in match ${n}`); half = 0; if (!g.over) { g.resume(); assert.ok(g.cuts > cuts, 'the second half begins with a cut'); kicksOff(); } }
    }
    goals += g.goals.length; assert.equal(results(g), results(quick), `match ${n}`);
  }
  assert.ok(late <= MATCHES * 2 * 0.12, /* halves with three goals or more */ `${late} halves ran over`);
  assert.ok(waits > 0 && long / goals > 0.5 && long < goals, `${long} of ${goals} goals had a longer celebration`);
});
test('it can be skipped alone, is not longer in a fast match, and never stops the others', () => {
  const upTo = (g: LiveMatch, stop: () => boolean) => { while (!g.over && !stop()) { g.advance(0.05); if (g.phase === 'half-time') g.resume(); } return !g.over; };
  // the first match in which a goal is celebrated, whatever the football of the day makes of them
  const n = [3, 4, 5, 6, 7, 8, 9, 10].find((k) => { const x = kickoff(k); return upTo(x, () => !!x.party); }); assert.ok(n !== undefined, 'a goal is celebrated');
  const g = kickoff(n); assert.ok(upTo(g, () => !!g.party)); const goal = g.party!.what;
  g.resume(); assert.equal(g.party, undefined); if (g.replay) { assert.equal(g.now(9999).cheer, undefined); g.resume(); }
  assert.equal(g.replay, undefined); assert.equal(g.head, goal.kick, 'then the kick-off'); assert.equal(g.phase, 'play');
  // also before the extra pictures begin
  const e = kickoff(n); assert.ok(upTo(e, () => !!e.now(9999).cheer)); const { end, kick } = e.goals.find((q) => !q.done)!; assert.ok(e.head < end!); e.resume(); assert.equal(e.party, undefined); if (e.replay) e.resume(); assert.equal(e.head, kick);
  const f = kickoff(n); f.speed = 2; while (!f.over) { f.advance(0.05); assert.equal(f.party, undefined); if (f.phase === 'half-time') f.resume(); }
  // on one clock a goal is shown again beside it, and nobody can skip it for the others
  const s = kickoff(n, true); let both = 0, half = 0;
  while (!s.over) { s.advance(0.05); half += 0.05; if (s.party) { both++; const { at } = s.party; s.resume(); assert.equal(s.party?.at, at); } if (s.phase === 'half-time') { assert.ok(half < PACE.half + 6); half = 0; s.resume(); } }
  assert.ok(both > 0);
});
test('at the kick-off after a goal the men who scored stand in their places, not in a row on halfway', () => {
  let goals = 0, row = 0, fastest = 0, jumps = 0, steps = 0;
  for (let n = 0; n < 24; n++) {
    const g = kickoff(n), frames: Int16Array[] = []; const see = (g.assist[g.side] = true) && g;
    // played on the clock, so that what has been seen cannot change any more
    const breaks: number[] = []; while (!see.over) { see.advance(0.1); if (see.phase === 'half-time') { breaks.push(see.frames); see.resume(); } for (let k = frames.length; k <= see.visible; k++) frames.push(see.frame(k).slice()); }
    for (const q of see.goals) {
      if (q.kick === undefined || !frames[q.kick + 45]) continue;
      goals++; const mine = q.side * 11, own = (x: number) => (q.side ? 105 - x : x), at = (k: number, i: number) => [frames[k]![i * 2]! / 100, frames[k]![i * 2 + 1]! / 100] as const;
      /* a man who has left the pitch stands beside it */ const xs = Array.from({ length: 10 }, (_, i) => i).filter((i) => !g.m.P[mine + 1 + i]!.off).map((i) => own(at(q.kick!, mine + 1 + i)[0])); row += xs.filter((x) => x > 50 && x < 53).length; assert.ok(Math.max(...xs) < 52.5, 'in his own half');
      /* the break is no run: after it everybody stands at another kick-off */ const rest = breaks.find((h) => h > q.kick!) ?? Infinity;
      for (let k = q.kick + 1; k < Math.min(q.kick + 45, rest); k++) for (let i = mine + 1; i < mine + 11; i++) { const [x0, y0] = at(k - 1, i), [x, y] = at(k, i), d = Math.hypot(x - x0, y - y0); steps++; fastest = Math.max(fastest, d); if (d > 2.6) jumps++; }
    }
  }
  assert.ok(goals > 30, `${goals}`); assert.ok(row / goals < 2.5, `${(row / goals).toFixed(1)} men on the halfway line`); assert.ok(jumps / steps < 0.0005, `${jumps} jumps in ${steps} steps, the longest ${fastest.toFixed(1)} m`);
});
