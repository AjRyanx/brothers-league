/** The other clubs have head coaches, and their character shows in the market. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeWorld, coachOf, knownFor, taste, clings, spends, wantsHim } from '@bl/engine';
import { createRng } from '@bl/shared';
import { Crew, Game } from '../src/index.ts';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('every other club has a head coach of its own, the same after loading', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-coach-')), crew = new Crew(1), g = new Game(join(dir, 'a'), crew);
  try {
    g.create('Coaches', 'coaches', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
    const views = await g.run('world', undefined), with1 = views.filter((c) => c.coach); assert.equal(with1.length, 31); assert.equal(views.find((c) => c.id === 10)!.coach, undefined);
    assert.equal(new Set(with1.map((c) => c.coach!.name)).size, 31); for (const c of with1) { assert.ok(c.coach!.age >= 35 && c.coach!.age <= 60); assert.ok(c.coach!.known.length <= 3); assert.ok(c.coach!.look.wear); }
    const { file } = (await g.run('saves', undefined))[0]!; await g.run('close', undefined); await g.run('open', { file }); assert.deepEqual(await g.run('world', undefined), views);
  } finally { g.close(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
});
test('a coach buys and sells by his character', () => {
  const w = makeWorld(createRng('c'), 'c'), c = w.clubs[0]!.manager, p = w.clubs[0]!.squad.find((q) => q.position === 'ST')!, like = (x: Partial<typeof c>) => ({ ...c, ...x });
  assert.ok(taste(like({ youth: 0.9 }), p, 19) > taste(like({ youth: 0.1 }), p, 19) + 1); assert.ok(taste(like({ youth: 0.9 }), p, 31) < taste(like({ youth: 0.1 }), p, 31));
  assert.ok(clings(like({ loyalty: 1 })) > 1.09 && clings(like({ loyalty: 0 })) < 0.91); assert.ok(spends(like({ thrift: 1 })) < spends(like({ thrift: 0 })));
  assert.match(wantsHim(like({ youth: 0.9 }), p, 19)!, /young/); assert.ok(knownFor(like({ youth: 0.9 })).some((t) => /young/.test(t))); assert.notEqual(coachOf(w, 1).name, coachOf(w, 2).name);
});
