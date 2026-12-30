import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { CLASH, KIT_PATTERNS, kitDistance, makeKits, seasonKits } from '@bl/art';
import { Game } from '../src/index.ts';
import { playOut } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-kits-'));
after(() => rmSync(dir, { recursive: true, force: true }));

test('every season brings new kits, in the club’s own colours', () => {
  for (const colours of [['#c8102e', '#ffffff'], ['#003090', '#ffd700'], ['#111111', '#eeeeee']] as const) {
    let last = makeKits(colours[0], colours);
    for (let year = 2027; year < 2037; year++) {
      const next = seasonKits(colours[0], year, last);
      assert.deepEqual(next, seasonKits(colours[0], year, last));
      assert.equal(next.home.shirt, colours[0]);
      assert.notEqual(next.away.shirt, last.away.shirt);
      assert.notEqual(next.home.collar, last.home.collar);
      assert.ok(KIT_PATTERNS.includes(next.home.pattern));
      assert.ok(kitDistance(next.home, next.away) >= CLASH || kitDistance(next.home, next.third) >= CLASH);
      last = next;
    }
  }
});

test('a manager draws his badge and kits, and the old ones go to the museum', async () => {
  const g = new Game(dir); g.summer = false;
  await g.run('new', { name: 'Kits', manager: 'Dan', seed: 'kits', club: 1, g: 'm', face: 1 });
  const club = async () => (await g.run('world', undefined)).find((c) => c.id === 1)!;
  const was = await club(), home = { ...was.kits.home, shirt: '#123456', sleeve: '#123456', sponsor: 'VOLTARA' };
  const badge = { ...was.badge, symbol: was.badge.symbol === 'owl' ? 'fox' as const : 'owl' as const };
  await assert.rejects(g.run('club.dress', { kits: { ...was.kits, home: { ...home, shirt: 'red' } }, badge, keep: false }));
  await assert.rejects(g.run('club.dress', { kits: was.kits, badge: { ...badge, colours: ['#000000', '#000000'] }, keep: false }));
  await g.run('club.dress', { kits: { ...was.kits, home }, badge, keep: false });
  const now = await club();
  assert.equal(now.kits.home.shirt, '#123456');
  assert.equal(now.kits.away.badge!.symbol, badge.symbol);
  assert.equal(now.badge.founded, was.badge.founded);

  const { file } = (await g.run('saves', undefined))[0]!;
  await g.run('close', undefined); playOut(join(dir, file), '2027-06-28'); await g.run('open', { file });
  assert.equal((await club()).kits.home.shirt, '#123456');
  while ((await g.run('home', undefined)).date < '2027-07-01') await g.run('continue', undefined);
  const after = await g.run('wardrobe', undefined), next = await club();
  assert.equal(after.past.length, 1);
  assert.equal(after.past[0]!.kits.home.shirt, '#123456');
  assert.notDeepEqual(next.kits.away.shirt, now.kits.away.shirt);
  assert.equal(next.badge.symbol, badge.symbol);
  await g.run('close', undefined); await g.run('open', { file });
  assert.deepEqual((await club()).kits, next.kits);
  await g.run('close', undefined);
});
