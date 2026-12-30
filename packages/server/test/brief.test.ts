/** The brief: five men per place who suit, the same judgement on every screen, and a follow that makes the scout sure in days. Plan: Recruitment Clarity (v2), step 1. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { Crew } from '../src/crew.ts';
import { Game } from '../src/game.ts';
import type { Command, Commands } from '../src/protocol.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-brief-')), crew = new Crew(2);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('a brief brings men who would start, and following one makes the scout sure', async () => {
  const g = new Game(join(dir, 'a'), crew);
  g.create('Brief', 'brief', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
  const ask = <K extends Command>(c: K, a?: Commands[K][0]) => g.run(c, a as Commands[K][0], 1);
  const first = await ask('brief');
  assert.equal(first.briefs.length, 3); assert.ok(first.briefs.some((b) => b.men.length > 0));
  for (const b of first.briefs) { assert.ok(b.men.length <= 5); for (const m of b.men) { assert.ok(['star', 'starter'].includes(m.view.step), m.view.step); assert.ok(m.view.sure >= 1); } }
  const man = first.briefs.flatMap((b) => b.men)[0]!;
  assert.deepEqual((await ask('player', { id: man.id })).view, man.view, 'the card says the same');
  assert.deepEqual((await ask('brief')).briefs.map((b) => b.men.map((m) => m.id)), first.briefs.map((b) => b.men.map((m) => m.id)), 'the list stays for a week');
  const only = await ask('brief', { briefs: [{ at: 'any', price: 2e6, age: 23 }] });
  assert.equal(only.briefs.length, 1); assert.ok(only.briefs[0]!.men.every((m) => m.price <= 2e6 && m.age <= 23));
  await ask('follow', { player: man.id, on: true });
  assert.equal((await ask('brief', undefined)).places, 4, 'one of five places is taken: the button knows when none is left');
  g.summer = false;
  await g.matchday(new Set([1])); await g.matchday(new Set([1]));
  assert.equal((await ask('player', { id: man.id })).staff!.scout.sure, 2, 'sure after ten days or more');
  const later = await ask('brief', { briefs: [{ at: 'any' }] });
  assert.ok(later.briefs[0]!.heard.length > 0, 'a long list stands behind the five');
  const staff = (await ask('staff')).people;
  for (const job of ['scout', 'analyst']) assert.equal(staff.find((p) => p.job === job)!.attrs!.length, 3);
  assert.equal(staff.find((p) => p.job === 'physio')!.attrs, undefined);
});
