/** One season after another: the summer goes by, clubs change divisions, men stop and come, and nothing of it is lost. Transfers and Seasons v2, step 1. */
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import { movers, turnDay } from '@bl/engine';
import { Crew, Game, LATEST, migrate, openSave, schemaVersion } from '../src/index.ts';
import { MIGRATIONS } from '../src/migrations.ts';
import { withoutGiants } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-summer-')), crew = new Crew(), sent = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const people = [{ name: 'Leo', g: 'm' as const, face: 1, club: 10 }, { name: 'Dan', g: 'm' as const, face: 2, club: 11 }], make = (name: string) => { const g = new Game(join(dir, name), crew); g.summer = false; return g; };

test('two brothers finish a season, the last of them stays up, and the next one begins', { timeout: 900_000 }, async () => {
  // the strongest club and the weakest, so that they end at both ends of the table
  const g = make('two'), clubs = g.preview('summer').filter((c) => c.division === 1).sort((a, b) => b.ovr - a.ovr), mine = clubs[0]!.id;
  g.create('Brothers', 'summer', [{ ...people[0]!, club: mine }, { ...people[1]!, club: clubs.at(-1)!.id }]);
  // days also stop for the windows, so he presses Ready until the day has come
  const press = async (x: Game, until: (h: Awaited<ReturnType<typeof look>>) => boolean, away: number[] = []) => { for (let i = 0; !until(await look(x)); i++) { assert.ok(i < 150, 'time goes on'); await x.matchday(new Set(away)); } }, look = (x: Game) => x.run('home', undefined, 1);
  await press(g, (h) => !!h.over);
  // make sure of it: all his matches of the run-in are lost
  const { file } = (await g.run('saves', undefined, 1))[0]!, weak = clubs.at(-1)!.id; await g.run('close', undefined, 1);
  const db = new DatabaseSync(join(dir, 'two', file)); db.prepare('UPDATE fixtures SET home_goals = 0, away_goals = 1 WHERE round > 15 AND home_id = ?').run(weak); db.prepare('UPDATE fixtures SET home_goals = 1, away_goals = 0 WHERE round > 15 AND away_id = ?').run(weak); db.close(); await g.run('open', { file }, 1);
  const end = await g.run('home', undefined, 1), divisions = [await g.run('table', { division: 1 }, 1), await g.run('table', { division: 2 }, 1)] as const, before = await g.run('squad', undefined, 1);
  assert.ok(end.over && !end.next && end.year === 2026); assert.equal(end.turns, '2027-07-01'); assert.equal(turnDay(2026), '2027-07-01');
  assert.deepEqual(await g.run('history', undefined, 1), []);
  await g.run('close', undefined, 1);
  // twice from the same evening: the same summer both times
  make('twin').close(); copyFileSync(join(dir, 'two', file), join(dir, 'twin', file));
  const twin = make('twin'), all = async (x: Game) => sent(await Promise.all([1, 2].flatMap((who) => [x.run('home', undefined, who), x.run('squad', undefined, who), x.run('team', undefined, who), x.run('table', { division: 1 }, who), x.run('table', { division: 2 }, who), x.run('fixtures', {}, who), x.run('history', undefined, who)] as Promise<unknown>[])));
  for (const x of [g, twin]) { await x.run('open', { file }, 1); /* nobody is there, so contracts that would end go on for a year */ await press(x, (h) => h.year === 2027, [1, 2]); }
  const now = await all(g); assert.deepEqual(await all(twin), now); twin.close();
  const home = await g.run('home', undefined, 1), summer = home.summer!;
  assert.equal(home.year, 2027); assert.equal(home.round, 0); assert.equal(home.date, '2027-07-01'); assert.ok(home.next && !home.over && !home.last && !home.missed); assert.equal(home.next.round, 1); assert.ok(home.next.date >= '2027-08-01');
  // two computer clubs up and two down, and the tables of the season before are kept
  const ids = (t: { table: { club: number }[] }) => t.table.map((r) => r.club), was = divisions.map(ids), is = [ids(await g.run('table', { division: 1 }, 1)), ids(await g.run('table', { division: 2 }, 1))];
  const { up, down } = movers(was, [mine, weak]); assert.deepEqual(summer.up, up); assert.deepEqual(summer.down, down); assert.equal(up.length + down.length, 4); assert.ok(!down.includes(weak)); assert.deepEqual(summer.champions, [was[0]![0], was[1]![0]]);
  assert.deepEqual(new Set(is[0]), new Set([...was[0]!.filter((c) => !down.includes(c)), ...up])); assert.equal(is[1]!.length, 16);
  const [past] = await g.run('history', undefined, 1); assert.equal(past!.year, 2026); assert.deepEqual([past!.scorers![0]!.id, past!.scorers![0]!.goals], [divisions[0].scorers[0]!.id, divisions[0].scorers[0]!.goals], 'the top scorer is kept'); past!.tables.forEach((t, i) => { assert.deepEqual(t.map((r) => r.club), was[i]); assert.deepEqual(t.map((r) => r.points), divisions[i]!.table.map((r) => r.points)); });
  // his men: a year older, whole, and each with last season's numbers
  const squad = await g.run('squad', undefined, 1), went = summer.went ?? [], bids = (await g.run('deals', undefined, 1)).bids;
  // whoever left without retiring had agreed with another club in spring, and the papers say so
  for (const w of went) assert.ok(w.club !== undefined && bids.some((b) => b.player === w.id && b.kind === 'free' && b.state === 'done'), `${w.name} had agreed`); assert.equal(before.length, 25);
  for (const p of squad) { const old = before.find((q) => q.id === p.id), card = await g.run('player', { id: p.id }, 1); if (!old) { assert.ok(summer.came.some((c) => c.id === p.id) && p.age >= 15 && p.age <= 21, 'only his own youngsters come to a brother'); assert.deepEqual(card.career, []); continue; } assert.equal(p.age, old.age + 1); assert.equal(p.apps, 0); assert.equal(card.career.length, 1); assert.deepEqual([card.career[0]!.apps, card.career[0]!.goals, card.career[0]!.club], [old.apps, old.goals, mine]); }
  assert.ok(summer.came.length <= summer.left.length && squad.length >= 20, 'nobody for free: a place stays empty while there are enough men'); assert.equal(before.length - summer.left.length + summer.came.length - went.length, squad.length);
  // closed and opened, everything is as it was. What the summer brought stays until he has seen it.
  await g.run('close', undefined, 1); await g.run('open', { file }, 1); assert.deepEqual(await all(g), now);
  assert.equal((await g.run('summer.seen', undefined, 1)).summer, undefined); assert.ok((await g.run('home', undefined, 2)).summer);
  await g.run('close', undefined, 1); await g.run('open', { file }, 1); assert.equal((await g.run('home', undefined, 1)).summer, undefined); assert.ok((await g.run('home', undefined, 2)).summer);
  // the new season is played like the first, and an evening across the summer tells of both
  const lower = await g.run('home', undefined, 2); assert.equal(lower.summer!.now, 1, 'a brother is never relegated'); assert.ok(is[0]!.includes(lower.manager.club) && lower.table.some((r) => r.club === mine));
  await press(g, (h) => h.round >= 2);
  const dan = await g.run('home', undefined, 2); assert.equal(dan.last!.round, 2); assert.deepEqual(dan.table.map((r) => r.played), Array(16).fill(2));
  const on = await g.run('home', undefined, 1), recap = g.recap(27, 2026); assert.equal(on.round, 2); assert.equal(on.last!.round, 2); assert.equal(recap.to, 2); assert.deepEqual(recap.ended!.map((e) => [e.year, e.places.length]), [[2026, 2]]);
  await g.run('close', undefined, 1); await g.run('open', { file }, 1); assert.deepEqual(sent(await g.run('home', undefined, 1)), sent(on)); g.close();
});

test('a save from before the summer is copied, and then goes on', async () => {
  const g = make('old'), clubs = g.preview('old').filter((c) => c.division === 1); g.create('Old', 'old', people.map((p, i) => ({ ...p, club: clubs[i]!.id }))); for (let i = 0; i < 2; i++) await g.matchday(new Set());
  const home = sent(await g.run('home', undefined, 2)), report = sent(await g.run('report', { round: 1 }, 2)), { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1);
  // the same rows in a file as version 7 wrote it
  const path = join(dir, 'old', file), old = join(dir, 'old', 'seven.sqlite'), db = new DatabaseSync(old); migrate(db, MIGRATIONS.slice(0, 7)); db.exec('PRAGMA foreign_keys = OFF'); db.exec(`ATTACH '${path}' AS n`);
  for (const { name } of db.prepare("SELECT name FROM main.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]) { const cols = (db.prepare(`SELECT name FROM pragma_table_info('${name}', 'main')`).all() as { name: string }[]).map((c) => c.name).join(', '); db.exec(`INSERT OR REPLACE INTO main.${name} (${cols}) SELECT ${cols} FROM n.${name}`); }
  db.exec('DETACH n'); withoutGiants(db); db.close();
  await g.run('open', { file: 'seven.sqlite' }, 1); const undated = (h: typeof home) => ({ ...h, inbox: h.inbox.filter((m) => m.subject !== 'Your budgets').map((m) => ({ ...m, id: 0, date: undefined })) });
  assert.deepEqual(sent(undated(await g.run('home', undefined, 2))), sent(undated(home))); assert.deepEqual(sent(await g.run('report', { round: 1 }, 2)), report); g.close();
  const copy = readdirSync(join(dir, 'old', 'backups')).find((f) => f.startsWith('seven.before'))!, was = new DatabaseSync(join(dir, 'old', 'backups', copy), { readOnly: true }); assert.equal(schemaVersion(was), 7); was.close();
  const is = openSave(old); assert.equal(schemaVersion(is), LATEST); is.close();
});
