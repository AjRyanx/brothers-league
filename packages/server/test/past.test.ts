/** A new league has a past: last season's numbers are there soon after it is made, and the analyst can speak of men on day one. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { Crew } from '../src/crew.ts';
import { Game } from '../src/game.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-past-')), crew = new Crew(2);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('a new league gets numbers from the season before, without touching the league', { timeout: 600_000 }, async () => {
  const g = new Game(join(dir, 'a'), crew);
  g.past = true;
  const done = new Promise<void>((r) => { g.tell = (n) => { if (n.type === 'home') r(); }; });
  g.create('Past', 'past', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
  const squad = await g.run('squad', undefined);
  assert.equal((await g.run('recruit', undefined)).year, undefined, 'nothing at first: it takes a while');
  await done;
  const r = await g.run('recruit', undefined), home = await g.run('home', undefined);
  assert.equal(r.year, 2025, 'last season');
  assert.ok((await g.run('numbers', { id: squad[0]!.id })) !== undefined);
  assert.deepEqual((await g.run('squad', undefined)).map((p) => [p.id, p.energy]), squad.map((p) => [p.id, p.energy]), 'nobody is tired from it');
  assert.ok(home.date.startsWith('2026-07'));
  const men = (await g.run('brief', undefined)).briefs.flatMap((b) => b.men).filter((m) => m.club !== undefined);
  const cards = await Promise.all(men.map((m) => g.run('player', { id: m.id })));
  assert.ok(cards.some((c) => c.staff?.analyst), 'the analyst has something to say on day one');
  await g.close();
});
