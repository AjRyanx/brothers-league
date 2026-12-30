/** The smaller moments: who is told of them, and when. Plan: Awards and Ceremonies (v1), step 5. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import type { News } from '../src/game.ts';
import type { Command, Commands, SmallMoment } from '../src/protocol.ts';
import { Crew, Game } from '../src/index.ts';
import { playOut } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-moments-')), crew = new Crew(2); after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('a new man is shown to everybody, and a man who stops is carried off', async () => {
  const g = new Game(join(dir, 'a'), crew), shown: SmallMoment[] = [];
  g.create('Moments', 'moments', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
  g.tell = (n: News, to?: number) => { if (n.type === 'moment') { assert.equal(to, undefined, 'everybody'); shown.push(n.moment); } };
  const ask = <K extends Command>(c: K, a?: Commands[K][0]) => g.run(c, a as Commands[K][0], 1);
  const free = (await ask('market')).filter((p) => p.club === undefined && !p.abroad);
  let signed: number | undefined;
  for (const p of free) { const form = await ask('deal', { player: p.id }); if (form.closed || !form.comes || form.wants > form.wages) continue; await ask('offer', { player: p.id, fee: 0, wage: form.wants, ends: form.ends[1]! }); signed = p.id; break; }
  assert.ok(signed, 'somebody free would come'); assert.equal(shown.length, 0, 'not before he has said yes');
  await ask('continue'); if (!shown.length) await ask('continue');
  assert.deepEqual(shown.map((m) => [m.kind, m.id, m.club]), [['signing', signed, 10]]); assert.ok(shown[0]!.look && shown[0]!.number > 0);

  // somebody old stops in the summer
  const { file } = (await ask('saves'))[0]!, old = (await ask('squad')).find((p) => p.position !== 'GK' && p.id !== signed)!; await ask('scouts', { stops: false }); await ask('close');
  playOut(join(dir, 'a', file), '2027-04-27', '', true);
  const db = new DatabaseSync(join(dir, 'a', file)); db.prepare("UPDATE players SET born = '1980-01-01' WHERE id = ?").run(old.id); db.close();
  await ask('open', { file }); shown.length = 0;
  while ((await ask('home')).date < '2027-07-01') await ask('continue');
  const off = shown.filter((m) => m.kind === 'farewell');
  assert.ok(off.some((m) => m.id === old.id), 'the old man is carried off'); const his = off.find((m) => m.id === old.id)!;
  assert.ok(his.mates!.length >= 2, 'two shoulders are needed'); assert.ok(!his.mates!.some((m) => off.some((q) => q.id === m.id)), 'nobody who stops too carries him');
  assert.ok(!/ability|potential|limits/.test(JSON.stringify(shown)));
  g.close();
});
