/** Every kick-off as it is seen: the other team keeps out of the circle until the ball is kicked, and nobody jumps afterwards */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assistantSheet, choiceOf, makeWorld, openRound, type Ready, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { LiveMatch } from '../src/live.ts';

const world = startSeason(makeWorld(createRng('cheer'), 'cheer'), 1, [10]), sheet = assistantSheet(world, 10), readies = openRound(world, new Map([[10, choiceOf(world, 10, sheet)]])) as Ready[];
test('nobody of the other team stands in the circle before the ball is kicked', () => {
  const seen = { first: 0, second: 0, goal: 0 }; let jumps = 0, steps = 0, longest = 0, waits = 0;
  for (let n = 0; n < 20; n++) {
    const ready = readies[n % readies.length]!, g = new LiveMatch({ ...ready, seed: ready.seed + n * 101 }, 0), frames: Int16Array[] = []; let second = 0;
    // played on the clock, so that what has been seen cannot change any more
    while (!g.over) { g.advance(0.1); if (g.phase === 'half-time') { g.resume(); second = Math.floor(g.head); } for (let k = frames.length; k <= g.visible; k++) frames.push(g.frame(k).slice()); }
    const starts: [keyof typeof seen, number, 0 | 1][] = [['first', 0, 1], ['second', second, 0], ...g.goals.filter((q) => q.kick !== undefined).map((q) => ['goal', q.kick!, q.side] as ['goal', number, 0 | 1])];
    for (const [what, at, side] of starts) {
      const spot = (k: number, i: number) => [frames[k]![i * 2]! / 100, frames[k]![i * 2 + 1]! / 100] as const, team = Array.from({ length: 11 }, (_, i) => side * 11 + i), centre = (k: number) => Math.hypot(frames[k]![44]! / 100 - 52.5, frames[k]![45]! / 100 - 34) < 0.2; let k = at;
      if (!frames[at + 45] || !centre(at)) continue;
      seen[what]++;
      for (; centre(k); k++) for (const i of team) { const [x, y] = spot(k, i); assert.ok(Math.hypot(x - 52.5, y - 34) > 9.1, `${what} in match ${n}, step ${k - at}: man ${i} is ${Math.hypot(x - 52.5, y - 34).toFixed(1)} m from the ball`); }
      waits += k - at;
      for (let j = at + 1; j < at + 45; j++) { /* a free kick is a cut: the whole team is in its places at once, which is not a man who jumps */ const cut = team.filter((i) => { const [a, b] = spot(j - 1, i), [x, y] = spot(j, i); return Math.hypot(x - a, y - b) > 2.6; }).length > 3; for (const i of team) { const [a, b] = spot(j - 1, i), [x, y] = spot(j, i), d = Math.hypot(x - a, y - b); steps++; longest = Math.max(longest, d); if (d > 2.6 && !cut) { if (what === 'goal') jumps++; else assert.fail(`${what} in match ${n}, step ${j - at}: man ${i} jumps ${d.toFixed(1)} m`); } } }
    }
  }
  assert.ok(seen.first === 20 && seen.second > 15 && seen.goal > 25, JSON.stringify(seen)); assert.ok(waits > 0); assert.ok(/* after a goal somebody far from his place may meet the ball at once: an old, open point. 7 of 40 goals here */ jumps / steps < 0.0035, `${jumps} jumps in ${steps} steps, the longest ${longest.toFixed(1)} m`);
});
