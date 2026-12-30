/** The awards: decided after the last final from what was counted, told, shown and still there after loading */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import { ageAt, COUNTED } from '@bl/engine';
import { Crew, Game } from '../src/index.ts';
import { loadState } from '../src/store.ts';
import { playTo } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-awards-')), crew = new Crew(3), ME = 10; after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('after the final the winners are decided from league and cup numbers', async () => {
  const g = new Game(join(dir, 'a'), crew); g.walk = 0; g.summer = false; await g.run('new', { name: 'a', manager: 'Dan', seed: 'cup', club: ME, g: 'm', face: 1 });
  const { file } = (await g.run('saves', undefined))[0]!, path = join(dir, 'a', file); await g.run('close', undefined);
  // the league is over and the last thing left is the Open Cup final
  playTo(path, 29, (f) => (f.home < f.away ? [1, 0] : [1, 1]));
  const db = new DatabaseSync(path), put = db.prepare('INSERT INTO cup_ties (year, round, home_id, away_id, seed, home_goals, away_goals, extra, pens_home, pens_away) VALUES (2026,?,?,?,1,1,0,0,NULL,NULL)');
  let left = (db.prepare('SELECT id FROM clubs WHERE id <= 32 ORDER BY id').all() as { id: number }[]).map((c) => c.id); left = [ME, ...left.filter((c) => c !== ME)];
  for (let n = 1; left.length > 2; n++) { const next: number[] = []; for (let i = 0; i < left.length; i += 2) { put.run(100 + n, left[i]!, left[i + 1]!); next.push(left[i]!); } left = next; }

  // made-up numbers of four men of clubs that are not in the final
  const s = loadState(db), year = s.world.year, squad = (club: number) => s.seasons[0].clubs.get(club)!.squad, others = [...s.seasons[0].clubs.keys()].filter((c) => !left.includes(c));
  const star = squad(others[0]!).find((p) => p.position === 'ST')!, keeper = squad(others[0]!).find((p) => p.position === 'GK')!, young = others.flatMap(squad).find((p) => ageAt(p, year) <= 21 && p.position !== 'GK')!, brief = others.flatMap(squad).find((p) => p !== star && p !== young && p.position !== 'GK')!;
  const clubOf = (id: number) => others.find((c) => squad(c).some((p) => p.id === id))!;
  const add = db.prepare(`INSERT INTO match_numbers (season_id, round, player_id, club_id, against_id, home, position, role, started, rating, ${COUNTED.join(', ')}, on_ball, won_at, shot_list) VALUES (1,?,?,?,?,1,?,NULL,1,?,${COUNTED.map(() => '?').join()},'[]','[]','[]')`);
  const play = (p: typeof star, matches: number, rating: number, did: Partial<Record<(typeof COUNTED)[number], number>>) => { for (let round = 1; round <= matches; round++) add.run(round, p.id, clubOf(p.id), ME, p.position, rating, ...COUNTED.map((k) => (k === 'minutes' ? 90 : did[k] ?? 0))); };
  play(star, 25, 7.6, { goals: 1 }); play(keeper, 25, 6.9, { faced: 4, saves: 4, faced_xg: 1.5 }); play(young, 15, 7.3, { assists: 1 }); play(brief, 5, 9.9, {});
  db.close();

  await g.run('open', { file });
  assert.equal((await g.run('awards', undefined)).length, 0, 'not before the final');
  await g.run('quick', undefined);
  const all = await g.run('awards', undefined), won = (award: string) => all.find((r) => r.award === award && r.place === 1)?.player;
  assert.equal(won('ballon'), star.id); assert.equal(won('boot'), star.id); assert.equal(won('young'), young.id); assert.equal(won('maker'), young.id); assert.equal(won('glove'), keeper.id);
  assert.ok(!all.some((r) => r.player === brief.id && r.award === 'ballon'), 'five matches are too few');
  assert.ok(all.some((r) => r.award === 'manager'));
  const home = await g.run('home', undefined); assert.ok(home.inbox.some((m) => m.subject === 'The awards of the season')); assert.ok(home.end?.awards?.some((r) => r.award === 'ballon'));
  assert.ok((await g.run('player', { id: star.id })).awards.some((r) => r.award === 'ballon'));

  // cup matches are counted apart, and everybody who played for the winners has a medal
  await g.run('close', undefined);
  const after_ = new DatabaseSync(path), cup = after_.prepare('SELECT count(*) AS n, sum(minutes) AS m FROM cup_numbers WHERE year = ?').get(year) as { n: number; m: number };
  assert.ok(cup.n >= 22 && cup.m > 1500); assert.ok((after_.prepare("SELECT count(*) AS n FROM awards WHERE award = 'cup'").get() as { n: number }).n >= 11); after_.close();
  await g.run('open', { file }); assert.deepEqual(await g.run('awards', undefined), all); await g.run('close', undefined);
});
