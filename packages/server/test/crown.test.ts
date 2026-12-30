/** The Crown in a save: who has it is the same after loading, and whoever gains or loses it gets a letter */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { Crew, Game } from '../src/index.ts';
import { playTo } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-crown-')), crew = new Crew(3), ME = 10; after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
/** A league after `round` matchdays. My club wins or loses all of its matches, and all others draw. */
async function league(name: string, round: number, wins: boolean, champion?: number) {
  const g = new Game(join(dir, name), crew); g.walk = 0; g.summer = false; await g.run('new', { name, manager: 'Dan', seed: 'crown', club: ME, g: 'm', face: 1 });
  const file = (await g.run('saves', undefined))[0]!.file; await g.run('close', undefined); playTo(join(dir, name, file), round, (f) => (f.home === ME ? (wins ? [2, 0] : [0, 2]) : f.away === ME ? (wins ? [0, 2] : [2, 0]) : [1, 1]), champion);
  return { g, file, home: await g.run('open', { file }) };
}
test('after matchday 5 the leader is told that the Crown is his, and it is there after loading', async () => {
  const { g, file, home } = await league('gain', 4, true); assert.ok(home.table.every((r) => !r.wears)); assert.equal(home.next!.crown, undefined);
  await g.run('quick', undefined);
  await g.run('continue', undefined); const now = await g.run('home', undefined); assert.equal(now.next!.round, 6);
  assert.equal(now.table.find((r) => r.wears)!.club, ME); assert.equal(now.next!.crown, ME); assert.equal(now.inbox.filter((m) => m.subject === 'We wear the Crown').length, 1);
  assert.match(now.opponent!.notes.join(' '), /strongest/);
  await g.run('close', undefined); const again = await g.run('open', { file }); assert.deepEqual(again.table, now.table); assert.equal(again.inbox.filter((m) => m.subject === 'We wear the Crown').length, 1);
  assert.ok((await g.run('fixtures', { division: 2 })).every((f) => f.crown === undefined)); await g.run('close', undefined);
});
test('last season’s champions begin with it, everybody gets 4 points for beating them, and they are told when it is gone', async () => {
  const { g, home } = await league('lose', 4, false, ME); assert.equal(home.table.find((r) => r.wears)!.club, ME);
  assert.deepEqual(home.table.filter((r) => r.crowns).map((r) => [r.won * 3 + r.drawn + 1, r.crowns]), home.table.filter((r) => r.crowns).map((r) => [r.points, 1])); assert.equal(home.table.filter((r) => r.crowns).length, 4);
  assert.equal((await g.run('fixtures', { club: ME })).filter((f) => f.crown === ME).length, 5);
  await g.run('quick', undefined);
  await g.run('continue', undefined); const now = await g.run('home', undefined); assert.equal(now.next!.round, 6);
  const w = now.table.find((r) => r.wears)!; assert.notEqual(w.club, ME); const m = now.inbox.filter((q) => q.subject === 'We have lost the Crown'); assert.equal(m.length, 1); assert.match(m[0]!.body, /are above us now, with \d+ points/); await g.run('close', undefined);
});
