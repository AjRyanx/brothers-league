/** What every man did stays in the save: match by match for two seasons, as sums for ever. Moneyball (v1), step 1. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import { COUNTED } from '@bl/engine';
import { Crew, Game, LATEST, migrate, schemaVersion } from '../src/index.ts';
import { MIGRATIONS } from '../src/migrations.ts';
import { playOut, withoutGiants } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-numbers-')), crew = new Crew(3); after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const people = (g: Game, seed: string) => { const [a, b] = g.preview(seed).filter((c) => c.division === 1); return [{ name: 'Leo', g: 'm' as const, face: 1, club: a!.id }, { name: 'Dan', g: 'm' as const, face: 2, club: b!.id }]; }, make = (name: string) => { const g = new Game(join(dir, name), crew); g.summer = false; return g; };
type Row = Record<string, number>;
const read = <T = Row>(path: string, sql: string): T[] => { const db = new DatabaseSync(path, { readOnly: true }); try { return db.prepare(sql).all() as T[]; } finally { db.close(); } };

test('there is a column for everything that is counted, and nothing else', () => {
  const db = new DatabaseSync(':memory:'); migrate(db);
  for (const t of ['match_numbers', 'season_numbers']) { const cols = new Set((db.prepare(`SELECT name FROM pragma_table_info('${t}')`).all() as { name: string }[]).map((c) => c.name)); for (const k of COUNTED) assert.ok(cols.has(k), `${t}.${k}`); }
  db.close();
});
test('numbers are saved with the result, match by match, and a finished season stays as sums', { timeout: 600_000 }, async () => {
  const g = make('one'); g.create('One', 'numbers', people(g, 'numbers')); for (let i = 0; i < 2; i++) await g.matchday(new Set());
  const { file } = (await g.run('saves', undefined, 1))[0]!, path = join(dir, 'one', file); await g.run('close', undefined, 1);
  // every match that has a result has its men, and their goals are the score
  const games = read(path, `SELECT f.home_goals hg, f.away_goals ag, sum(m.goals * m.home) h, sum(m.goals * (1 - m.home)) a, sum(m.started) began, count(m.player_id) men FROM fixtures f JOIN match_numbers m ON m.season_id = f.season_id AND m.round = f.round AND m.club_id IN (f.home_id, f.away_id) WHERE f.home_goals IS NOT NULL GROUP BY f.id`);
  assert.equal(games.length, read(path, 'SELECT 1 FROM fixtures WHERE home_goals IS NOT NULL').length); assert.equal(games.length, 32);
  for (const q of games) { assert.equal(q.h, q.hg); assert.equal(q.a, q.ag); assert.equal(q.began, 22); assert.ok(q.men! >= 22 && q.men! <= 32); }
  assert.equal(read(path, 'SELECT 1 FROM match_numbers m JOIN fixtures f ON f.season_id = m.season_id AND f.round = m.round AND f.home_id = CASE m.home WHEN 1 THEN m.club_id ELSE m.against_id END AND f.away_id = CASE m.home WHEN 1 THEN m.against_id ELSE m.club_id END').length, read(path, 'SELECT 1 FROM match_numbers').length);
  // they agree with what the season itself remembers
  for (const r of read<{ player_id: number; state_json: string; n: number; g: number; a: number }>(path, 'SELECT p.player_id, p.state_json, count(m.round) n, sum(m.goals) g, sum(m.assists) a FROM player_seasons p JOIN match_numbers m ON m.player_id = p.player_id GROUP BY p.player_id')) { const o = JSON.parse(r.state_json); assert.deepEqual([r.n, r.g, r.a], [o.apps, o.goals, o.assists]); }
  // the season is over
  const was = read(path, 'SELECT player_id, club_id, count(*) n, sum(started) s, sum(xg) xg, sum(passes) p FROM match_numbers GROUP BY player_id, club_id ORDER BY player_id');
  playOut(path, '2027-06-29', '', true);
  await g.run('open', { file }, 1); for (let i = 0; (await g.run('home', undefined, 1)).year === 2026; i++) { assert.ok(i < 60); await g.matchday(new Set([1, 2])); }
  await g.run('close', undefined, 1);
  const now = read(path, 'SELECT player_id, club_id, sum(matches) n, sum(starts) s, sum(xg) xg, sum(passes) p FROM season_numbers GROUP BY player_id, club_id ORDER BY player_id');
  assert.equal(now.length, was.length); now.forEach((r, i) => { const { xg, ...rest } = r, { xg: old, ...before } = was[i]!; assert.deepEqual({ ...rest }, { ...before }); assert.ok(Math.abs(xg! - old!) < 1e-6); });
  // a man's page: this season has nothing yet, so it shows the last one, with its matches
  await g.run('open', { file }, 1);
  const top = read<{ id: number; n: number }>(path, "SELECT player_id id, count(*) n FROM match_numbers GROUP BY player_id ORDER BY sum(goals) DESC, sum(minutes) DESC LIMIT 1")[0]!, seen = (await g.run('numbers', { id: top.id }, 2))!;
  assert.deepEqual([seen.year, seen.years, seen.matches], [2026, [2026], top.n]); assert.equal(seen.matchByMatch!.games.length, top.n); assert.ok(seen.figures.every((f) => f.rank === undefined || (f.rank >= 1 && f.rank <= f.of)));
  for (const m of seen.matchByMatch!.games) { assert.ok(m.score); assert.ok(m.did.goals <= m.score![0]); } assert.equal(seen.matchByMatch!.shots.filter((q) => q.goal).length, seen.matchByMatch!.games.reduce((a, m) => a + m.did.goals, 0));
  assert.notDeepEqual((await g.run('numbers', { id: top.id, team: true }, 1))!.figures, seen.figures); assert.deepEqual(await g.run('numbers', { id: top.id, year: 1999 }, 1), await g.run('numbers', { id: top.id }, 1));
  // nothing about what he really is goes with it
  for (const secret of ['ability', 'potential', 'limits', 'attributes', 'ovr']) assert.ok(!JSON.stringify(seen).includes(`"${secret}"`), secret);
  await assert.rejects(g.run('numbers', { id: 99999999 }, 1), /does not exist/); await g.run('close', undefined, 1);
  // the matches of that season are still there, and go a year later
  assert.equal(read(path, 'SELECT 1 FROM match_numbers WHERE season_id IN (SELECT id FROM seasons WHERE year = 2026)').length, games.reduce((a, q) => a + q.men!, 0));
  playOut(path, '2028-06-29'); await g.run('open', { file }, 1); for (let i = 0; (await g.run('home', undefined, 1)).year === 2027; i++) { assert.ok(i < 60); await g.matchday(new Set([1, 2])); }
  // two years later only the sums are left, and his page still tells them
  const later = (await g.run('numbers', { id: top.id }, 1))!; assert.equal(later.matchByMatch, undefined); assert.equal(later.minutes, seen.minutes); /* how big his club is follows its name today */ const own = (n: typeof seen) => n.figures.filter((f) => f.id !== 'team').map((f) => [f.id, f.value]); assert.deepEqual(own(later), own(seen)); g.close();
  assert.equal(read(path, 'SELECT 1 FROM match_numbers WHERE season_id IN (SELECT id FROM seasons WHERE year = 2026)').length, 0); assert.equal(read(path, 'SELECT 1 FROM season_numbers').length, read(path, 'SELECT DISTINCT player_id, club_id, position FROM season_numbers').length); assert.ok(read(path, 'SELECT 1 FROM season_numbers').length >= was.length);
});
test('a league from before starts counting from now on, and plays as it would have', { timeout: 300_000 }, async () => {
  const g = make('old'); g.create('Old', 'old', people(g, 'old')); await g.matchday(new Set()); const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1);
  // the same rows in a file as version 24 wrote it
  const path = join(dir, 'old', file), old = join(dir, 'old', 'before.sqlite'), db = new DatabaseSync(old); migrate(db, MIGRATIONS.filter((m) => m.version < 25)); db.exec('PRAGMA foreign_keys = OFF'); db.exec(`ATTACH '${path}' AS n`);
  for (const { name } of db.prepare("SELECT name FROM main.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]) { const cols = (db.prepare(`SELECT name FROM pragma_table_info('${name}', 'main')`).all() as { name: string }[]).map((c) => c.name).join(', '); db.exec(`INSERT OR REPLACE INTO main.${name} (${cols}) SELECT ${cols} FROM n.${name}`); }
  assert.equal(schemaVersion(db), 24); db.exec('DETACH n'); withoutGiants(db); db.close();
  const scores = (p: string) => read(p, 'SELECT id, home_goals, away_goals FROM fixtures WHERE round <= 2 ORDER BY id').map((r) => ({ ...r }));
  for (const f of [file, 'before.sqlite']) { await g.run('open', { file: f }, 1); await g.matchday(new Set()); await g.run('close', undefined, 1); }
  assert.deepEqual(scores(old), scores(path)); assert.deepEqual(read(old, 'SELECT DISTINCT round FROM match_numbers').map((r) => r.round), [2]);
  assert.ok(LATEST >= 25); g.close();
});
