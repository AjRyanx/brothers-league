/** One against one: the keeper comes out, and the man with the ball does something sensible. `npm run ones` measures it over many more matches. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createMatch, HARROW_BAY, type MatchSetup, type Tunables, TUNED } from '../src/index.ts';

const games: MatchSetup[] = (JSON.parse(readFileSync(new URL('./fixtures/harrow-bay.json', import.meta.url), 'utf8')) as { input: MatchSetup }[]).slice(0, 40).map((c) => c.input);
function look(K: Tunables, n = games.length, again = 0) {
  const out: number[] = [], shots = { goal: 0, save: 0, other: 0 }, how = [0, 0, 0]; let downs = 0, line = 0, before: string | undefined;
  for (const g of games.slice(0, n)) {
    const m = createMatch({ ...g, seed: g.seed + again * 977 }, K); let rec = 0;
    while (!m.over) {
      m.step(); if (m.brk) m.second();
      if (m.smother && before === undefined) { downs++; before = 'down'; const k = m.P[m.smother.k]!, p = m.P[m.smother.by]!; assert.ok(k.role === 'GK' && k.t !== p.t && Math.hypot(k.x - p.x, k.y - p.y) < 6, 'he goes down near the ball'); } else if (!m.smother) before = undefined;
      for (; rec < m.rec.length; rec++) {
        const e = m.rec[rec]!, f = e.factors; if (e.action !== 'shot' || !f?.alone) continue;
        how[f.finish!]!++; if (f.distance! > 11) out.push(f.out!);
        if (e.outcome === 'goal') shots.goal++; else if (e.outcome === 'save') shots.save++; else shots.other++;
        // along the goal line there is no goal to aim at
        const X = e.team ? 105 - e.from![0] : e.from![0]; if (e.outcome === 'goal' && 105 - X < 1 && Math.abs(e.from![1] - 34) > 4.5) line++;
      }
    }
  }
  out.sort((a, b) => a - b); return { out, typical: out[out.length >> 1] ?? 0, seen: out.length, shots, how, downs, line };
}
const now = look(TUNED), /* a chip is rare: looked for in more matches */ more = look(TUNED, games.length, 1), often = more.how, /* forty matches are too few to say where he usually stands */ outs = [...now.out, ...more.out, ...[2, 3, 4].flatMap((k) => look(TUNED, games.length, k).out)].sort((a, b) => a - b), typical = outs[outs.length >> 1] ?? 0, all = now.shots.goal + now.shots.save + now.shots.other;
test('the keeper comes off his line to a man who is alone with him', () => { assert.ok(now.seen > 20, `${now.seen}`); assert.ok(typical > 4, `${typical.toFixed(1)} m off his line`); });
test('he scores a good part of them, and the keeper wins a good part', () => { assert.ok(now.shots.goal / all > 0.25 && now.shots.goal / all < 0.65, `${now.shots.goal} of ${all}`); assert.ok(now.shots.save / all > 0.12, `${now.shots.save} of ${all}`); });
test('there is more than one way to finish, and placing it is the usual one', () => { assert.ok(now.how.every((v, i) => v + often[i]! > 0), `${now.how} ${often}`); assert.ok(now.how[0]! > now.how[1]! && now.how[0]! > now.how[2]!, `${now.how}`); });
test('keepers go down at a striker’s feet', () => assert.ok(now.downs > 3, `${now.downs}`));
test('nobody scores from the goal line beside the goal', () => assert.equal(now.line, 0));
test('Harrow Bay settings turn all of it off', () => { const old = look(HARROW_BAY, 4); assert.equal(old.seen + old.downs, 0); });
