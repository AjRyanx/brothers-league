/** The Continental Cup in the game: the first season without it, who earns it, a European night, the prize, and an older league that gets the Giants */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import { EURO, GIANTS, isEuro, LEAGUE } from '@bl/engine';
import { Crew, Game } from '../src/index.ts';
import { playTo, withoutGiants } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-giants-')), crew = new Crew(3), ME = 10, OTHER = 3; after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const sent = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T, low = (f: { home: number; away: number }): [number, number] => (f.home === ME ? [2, 0] : f.away === ME ? [0, 2] : f.home < f.away ? [1, 0] : [1, 1]);
async function fresh(name: string) { const g = new Game(join(dir, name), crew); g.walk = 0; g.summer = false; await g.run('new', { name, manager: 'Dan', seed: 'euro', club: ME, g: 'm', face: 1 }); const { file } = (await g.run('saves', undefined))[0]!; return { g, file, path: join(dir, name, file) }; }
/** The table of the season before, with him first and `OTHER` second, so that both are in the cup */
function earned(path: string): void { const db = new DatabaseSync(path); db.exec(`INSERT INTO seasons (id, competition_id, year, state) VALUES (-1, 1, 2025, 'over'); INSERT INTO final_tables VALUES (-1, 1, ${ME}, '{}'), (-1, 2, ${OTHER}, '{}');`); db.close(); }

test('a first season has no Continental Cup, but everybody sees the Giants and who would go there', async () => {
  const { g, file, path } = await fresh('first'); const clubs = await g.run('world', undefined); assert.equal(clubs.length, 38); assert.equal(clubs.filter((c) => c.division === 3).length, 6); assert.equal(g.preview('euro').length, 32, 'nobody can pick one');
  const start = await g.run('euro', undefined); assert.equal(start.giants!.length, 6); assert.equal(start.entrants, undefined); assert.equal(start.draw, undefined); assert.equal(start.next, undefined); await g.run('close', undefined);
  playTo(path, 15, low); await g.run('open', { file }); const now = await g.run('euro', undefined); assert.deepEqual(now.ties, []); assert.equal(now.next![0], ME); assert.ok(!now.settled); assert.ok(!(await g.run('fixtures', {})).some((f) => isEuro(f.round)));
  // their men can be looked at and asked for like anybody's
  const him = (await g.run('squad', { club: 33 }))[0]!; assert.equal((await g.run('player', { id: him.id })).club, 33); assert.ok((await g.run('market', undefined)).some((m) => m.club === 38)); assert.ok(!(await g.run('home', undefined)).table.some((r) => r.club > 32));
  await g.run('close', undefined);
});
test('a European night: drawn in December, played at home, paid, told, and still there after loading', async () => {
  const { g, file, path } = await fresh('night'); await g.run('close', undefined); earned(path); playTo(path, 15, low);
  // a league that gets to matchday 15 is drawn when it is opened
  await g.run('open', { file }); const drawn = await g.run('euro', undefined); assert.deepEqual(drawn.entrants, [ME, OTHER]); assert.equal(drawn.ties.length, 4); const mine = drawn.ties.find((t) => t.home === ME)!; assert.ok(mine && mine.away > 32 && mine.round === 201); assert.ok(drawn.ties.some((t) => t.home === OTHER)); assert.ok(mine.date > '2027-02-01' && mine.date < '2027-04-01'); await g.run('close', undefined);
  const db = new DatabaseSync(path), put = db.prepare('INSERT INTO cup_ties (year, round, home_id, away_id) VALUES (2026,?,?,?)'); assert.equal((db.prepare('SELECT count(*) AS n FROM cup_ties').get() as { n: number }).n, 0); for (const t of drawn.ties) put.run(t.round, t.home, t.away); db.close(); playTo(path, 20, low);
  const home = await g.run('open', { file }); assert.equal(home.next!.round, 201); assert.equal(home.next!.away, mine.away); assert.ok(home.opponent); const table = home.table.map((r) => [r.club, r.points, r.played]), money = (await g.run('money', undefined)).money, r = await g.run('quick', undefined); assert.equal(r.round, 201); assert.equal(r.home, ME);
  const later = await g.run('home', undefined), won = (r.pens ?? r.score)[0] > (r.pens ?? r.score)[1]; assert.deepEqual(later.table.map((q) => [q.club, q.points, q.played]), table); assert.ok(later.paper!.headline); assert.ok(!JSON.stringify(later.paper).includes('Open Cup'));
  assert.equal((await g.run('money', undefined)).money, money + (won ? EURO.prize[0]! * 1e6 : 0)); assert.ok(later.inbox.some((m) => m.subject === (won ? 'We are in the semi-finals of the Continental Cup' : 'We are out of the Continental Cup')));
  const man = (await g.run('squad', {})).map((p) => p.id), seen = await Promise.all(man.map((id) => g.run('player', { id }))); assert.ok(seen.some((p) => p.euro?.apps === 1)); assert.ok(seen.every((p) => !p.cup));
  await g.run('quick', undefined); const all = await g.run('euro', undefined); assert.equal(all.ties.filter((t) => t.round === 201 && t.score).length, 4); assert.equal(all.ties.filter((t) => t.round === 202).length, 2, 'the semi-finals are drawn'); await g.run('close', undefined); await g.run('open', { file }); assert.deepEqual(sent(await g.run('euro', undefined)), sent(all)); assert.equal((await g.run('report', { round: 201 })).home, ME); await g.run('close', undefined);
});
test('the season goes on to the final after the league, the summer comes, and the Giants are a year older', async () => {
  const { g, file, path } = await fresh('final'); await g.run('close', undefined); earned(path); const db = new DatabaseSync(path), put = db.prepare('INSERT INTO cup_ties (year, round, home_id, away_id, seed, home_goals, away_goals) VALUES (2026,?,?,?,1,?,?)');
  for (const [r, h, a] of [[201, ME, 33], [201, OTHER, 34], [201, 35, 36], [201, 37, 38], [202, ME, 35], [202, OTHER, 37]]) put.run(r!, h!, a!, 1, 0);
  let left = Array.from({ length: 32 }, (_, i) => i + 1); left = [ME, ...left.filter((c) => c !== ME)]; for (let n = 1; left.length > 1; n++) { const next: number[] = []; for (let i = 0; i < left.length; i += 2) { put.run(100 + n, left[i]!, left[i + 1]!, 1, 0); next.push(left[i]!); } left = next; }
  const born = (db.prepare('SELECT count(*) AS n FROM players').get() as { n: number }).n; assert.ok(born > 940); db.close(); playTo(path, LEAGUE.rounds, low);
  const home = await g.run('open', { file }); assert.equal(home.next!.round, 203); assert.ok(home.next!.ground! > 32, 'on the ground of a Giant'); assert.ok([home.next!.home, home.next!.away].sort((a, b) => a - b).join() === `${OTHER},${ME}`, 'both home clubs are there');
  const r = await g.run('quick', undefined), end = (await g.run('home', undefined)).end!, won = r.pens ?? r.score, winner = won[0] > won[1] ? r.home : r.away; assert.equal(end.euro, winner); assert.equal(end.cup, ME); assert.equal(end.abroad![0], ME, 'the champions'); assert.equal((await g.run('euro', undefined)).settled, true);
  for (let i = 0; i < 40 && (await g.run('home', undefined)).year === 2026; i++) await g.run('continue', undefined);
  const next = await g.run('home', undefined); assert.equal(next.year, 2027); const cup = await g.run('euro', undefined); assert.equal(cup.entrants![0], ME); assert.equal(cup.draw, EURO.from); assert.equal((await g.run('world', undefined)).filter((c) => c.division === 3).length, 6);
  const past = (await g.run('history', undefined))[0]!; assert.equal(past.euro!.home, r.home); assert.deepEqual(past.euro!.score, r.score); assert.equal(past.cup!.home, ME); await g.run('close', undefined); assert.equal(sent(await g.run('open', { file })).year, 2027); await g.run('close', undefined);
});
test('a league from before there were Giants gets them when it is opened, and nobody at home changes', async () => {
  const { g, file, path } = await fresh('old'), before = sent((await g.run('world', undefined)).filter((c) => c.division !== 3)), men = sent(await g.run('squad', { club: 4 })), theirs = sent(await g.run('squad', { club: 36 })); await g.run('close', undefined);
  const db = new DatabaseSync(path); withoutGiants(db); db.exec('PRAGMA user_version = 26'); db.close();
  for (let i = 0; i < 2; i++) { await g.run('open', { file }); const now = await g.run('world', undefined); assert.equal(now.length, 38); assert.deepEqual(sent(now.filter((c) => c.division !== 3)), before); assert.deepEqual(now.filter((c) => c.division === 3).map((c) => c.name), GIANTS.map((q) => q.name)); assert.deepEqual(sent(await g.run('squad', { club: 4 })), men); assert.deepEqual(sent(await g.run('squad', { club: 36 })).map((p) => [p.id, p.name, p.look]), theirs.map((p) => [p.id, p.name, p.look])); await g.run('close', undefined); }
});
