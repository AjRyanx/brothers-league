/** The league is won: who can no longer be caught, the photo of the last match and the champions' bus */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { clinched, LEAGUE } from '@bl/engine';
import { Crew, Game } from '../src/index.ts';
import { serve } from '../src/http.ts';
import { saveAwards } from '../src/awards.ts';
import { loadState } from '../src/store.ts';
import { pair } from './pair.ts';
import { Screen } from './screen.ts';
import { playTo } from './playout.ts';
import { DatabaseSync } from 'node:sqlite';

const dir = mkdtempSync(join(tmpdir(), 'bl-title-')), crew = new Crew(2), ME = 10; after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('nobody is champion too early, and the bus waits for the last matchday', async () => {
  const g = new Game(join(dir, 'one'), crew); g.walk = 0; g.summer = false; await g.run('new', { name: 'one', manager: 'Dan', seed: 'title', club: ME, g: 'm', face: 1 }); const { file } = (await g.run('saves', undefined))[0]!; await g.run('close', undefined);
  const path = join(dir, 'one', file); playTo(path, LEAGUE.rounds - 1, (f) => (f.home === ME ? [3, 0] : f.away === ME ? [0, 3] : [1, 1]));
  const db = new DatabaseSync(path), x = loadState(db).seasons[0]; db.close();
  const upTo = (n: number) => clinched(x, x.results.filter((r) => r.round <= n));
  assert.equal(upTo(LEAGUE.cut), undefined, 'not before the table is cut'); assert.equal(upTo(LEAGUE.cut + 1), undefined); assert.equal(upTo(LEAGUE.rounds - 1), ME, 'far ahead with one match left');
  await g.run('open', { file }); assert.equal(await g.run('parade', undefined), null);
  await g.run('quick', undefined); const bus = (await g.run('parade', undefined))!; assert.equal(bus.club, ME); assert.ok(bus.players.length >= 18); assert.equal(bus.players.filter((p) => p.captain).length, 1); assert.equal(bus.manager.name, 'Dan');
  await g.run('cup.photo', { round: LEAGUE.rounds, image: 'data:image/jpeg;base64,AAAA' }); assert.deepEqual((await g.run('cup.photos', undefined)).map((p) => p.round), [LEAGUE.rounds]);
  await g.run('close', undefined);
});

test('awards night opens on every brother’s screen, whoever of them opens it', { timeout: 240_000 }, async () => {
  const pages = join(dir, 'pages'), trouble: string[] = []; mkdirSync(pages); writeFileSync(join(pages, 'index.html'), '');
  const game = Object.assign(new Game(join(dir, 'two'), crew), { summer: false, walk: 0 }), site = await serve(game, pages, 0, { log: (_, m, d) => { trouble.push(`${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']);
  try {
    const file = await pair(game, () => true, 10, 14), path = join(dir, 'two', file), host = await Screen.at(`http://127.0.0.1:${site.port}`), l = (await host.ask('host.open', { file })).lobby!;
    const sam = await Screen.at(l.addresses![0]!); await sam.ask('join.code', { code: l.code! }); await sam.ask('join.sign', { id: 2, pin: '2222' });
    await assert.rejects(sam.ask('gala.open'), /last final/); assert.equal(await sam.ask('gala'), null);
    // one winner of the season is enough for an evening
    const db = new DatabaseSync(path), year = loadState(db).world.year, p = loadState(db).seasons[0].world.clubs.find((c) => c.id === 10)!.squad[0]!;
    saveAwards(db, [{ year, award: 'boot', place: 1, player: p.id, club: 10, name: p.name, goals: 20, assists: 5 }]); db.close();
    const opened = (s: Screen) => s.said.filter((x) => (x.type as string) === 'gala').length;
    for (const [n, who] of [[1, sam], [2, host]] as const) { await who.ask('gala.open'); await host.until(() => opened(host) === n || undefined); await sam.until(() => opened(sam) === n || undefined); }
    const view = (await sam.ask('gala'))!; assert.ok(view.people[`p${p.id}`]?.look);
    assert.deepEqual(trouble, []);
  } finally { await site.close(); }
});
