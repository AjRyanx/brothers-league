/** Several managers in one league: whose is what, and who may do what. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import { Crew, Game, migrate, Refused } from '../src/index.ts';
import { MIGRATIONS } from '../src/migrations.ts';
import type { Home } from '../src/protocol.ts';
import { withoutGiants } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-seats-')), crew = new Crew(4);
const make = (name: string) => { const g = new Game(join(dir, name), crew); g.walk = 0; g.summer = false; return g; };
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const start = { name: 'Test league', manager: 'Dan', seed: 'seven', club: 10, g: 'm' as const, face: 1 };
const sent = (x: unknown) => JSON.parse(JSON.stringify(x), (k, v) => (k === 'key' && /^[0-9a-f]{16}\/\d+$/.test(v) ? undefined : v)); // every league has a number of its own, and a copy gets a new one
const refuses = (p: Promise<unknown>, why: RegExp) => assert.rejects(p, (e) => e instanceof Refused && why.test(e.message));
const brothers = [{ name: 'Dan', club: 10, g: 'm' as const, face: 1 }, { name: 'Sam', club: 9, g: 'm' as const, face: 2 }, { name: 'Leo', club: 11, g: 'm' as const, face: 3 }];
test('three managers share a league, and each keeps his own team, inbox and reports', async () => {
  const g = make('three'), heard: [string, number | undefined][] = [];
  g.create('Brothers', 'seven', brothers);
  g.tell = (n, to) => { heard.push([n.type, to]); };
  assert.deepEqual(await Promise.all([1, 2, 3].map(async (who) => { const h = await g.run('home', undefined, who); return [h.manager.name, h.manager.club, h.inbox.length]; })), [['Dan', 10, 3], ['Sam', 9, 3], ['Leo', 11, 3]]);
  // Sam changes his team: only he sees it, and only he is told
  const { sheet } = await g.run('team', undefined, 2), dan = sent(await g.run('team', undefined, 1)), other = { ...sheet, plan: { ...sheet.plan, press: 2 as const, ment: -0.5 } };
  await g.run('team.save', { sheet: other }, 2); await g.run('preset.save', { name: 'Secret', sheet: other }, 2);
  assert.deepEqual(heard, [['home', 2]]);
  assert.deepEqual(sent(await g.run('team', undefined, 1)), dan);
  assert.deepEqual((await g.run('team', undefined, 2)).sheet.plan, other.plan);
  // nobody can send in a team for another club, or see what is private about his players
  await refuses(g.run('team.save', { sheet: other }, 1), /./);
  await refuses(g.run('preset.load', { name: 'Secret' }, 1), /does not exist/);
  // one kick-off of a brother after another, until each has played four matches
  const reports = async () => Promise.all([1, 2, 3].map(async (who) => (await g.run('home', undefined, who)).last?.round ?? 0));
  while ((await reports()).some((r) => r < 4)) await g.matchday(new Set());
  for (const who of [1, 2, 3]) {
    const me = brothers[who - 1]!.club, h = await g.run('home', undefined, who);
    assert.ok(h.round >= 3 && h.round <= 4); assert.equal(h.last!.round, 4); assert.ok(h.last!.home === me || h.last!.away === me);
    assert.equal((await g.run('fixtures', { club: me }, who)).filter((f) => f.reported).length, 4);
    const mine = new Set((await g.run('squad', undefined, who)).map((p) => p.id));
    assert.ok(h.last!.players.every((p) => mine.has(p.id)), 'his report is about his own players');
    const theirs = await g.run('player', { id: (await g.run('squad', { club: brothers[who % 3]!.club }, who))[3]!.id }, who);
    assert.deepEqual([theirs.reasons, theirs.needs.main, theirs.partner, theirs.note], [[], undefined, undefined, undefined]);
  }
  // closed and opened again, everything is where it was
  const all = async () => sent(await Promise.all([1, 2, 3].flatMap((who) => [g.run('home', undefined, who), g.run('team', undefined, who), g.run('report', { round: 2 }, who)]))), was = await all(), { file } = (await g.run('saves', undefined))[0]!;
  await g.run('close', undefined); await g.run('open', { file });
  assert.deepEqual(await all(), was);
});
test('two brothers who meet share one match, each with his own report', async () => {
  const g = make('derby');
  g.create('Brothers', 'seven', brothers);
  const derby = (await g.run('fixtures', { club: 10 })).find((f) => [9, 11].includes(f.home) || [9, 11].includes(f.away))!, them = derby.home === 10 ? derby.away : derby.home, who = them === 9 ? 2 : 3;
  while (((await g.run('home', undefined)).last?.round ?? 0) < derby.round) await g.run('quick', undefined);
  const a = await g.run('report', { round: derby.round }, 1), b = await g.run('report', { round: derby.round }, who);
  assert.deepEqual([a.score, a.stats, a.goals, a.attendance], [b.score, b.stats, b.goals, b.attendance]);
  assert.ok(!a.players.some((p) => b.players.some((q) => q.id === p.id)));
});
test('only the host runs the league, and a seat nobody has gets nothing', async () => {
  const g = make('host');
  assert.throws(() => g.create('B', 'seven', [brothers[0]!, { ...brothers[1]!, club: 10 }]), /same club/);
  assert.throws(() => g.create('B', 'seven', [brothers[0]!, { ...brothers[1]!, name: ' dan ' }]), /same name/);
  assert.throws(() => g.create('B', 'seven', [...brothers, { ...brothers[0]!, name: 'Fay', club: 12 }]), /one to 3/);
  g.create('B', 'seven', brothers.slice(0, 2));
  for (const cmd of ['saves', 'close', 'quick', 'kickoff'] as const) await refuses(g.run(cmd, undefined, 2), /Only the host/);
  await refuses(g.run('home', undefined, 3), /no club/);
  await refuses(g.run('kickoff', undefined), /played together/);
});
test('a save from before there were seats opens with its reports, inbox and team', async () => {
  const g = make('old');
  await g.run('new', start); await g.run('scouts', { stops: false }); for (let i = 0; i < 3; i++) await g.run('quick', undefined);
  // a file from before the hour of the day was kept starts the day in the morning, and its messages have no date
  const morning = (h: Home) => ({ ...h, clock: 0, kickoff: false, inbox: h.inbox.filter((m) => m.subject !== 'Your budgets').map((m) => ({ ...m, date: undefined })) }), all = async () => sent([morning(await g.run('home', undefined)), await g.run('team', undefined), await g.run('report', { round: 1 }), await g.run('report', { round: 3 })]), was = await all(), { file } = (await g.run('saves', undefined))[0]!;
  await g.run('close', undefined);
  // the same rows in a file as version 2 wrote it: reports beside the fixtures
  const path = join(dir, 'old', file), now = new DatabaseSync(path), old = join(dir, 'old', 'before.sqlite'), db = new DatabaseSync(old);
  migrate(db, MIGRATIONS.slice(0, 2));
  db.exec('PRAGMA foreign_keys = OFF'); db.exec(`ATTACH '${path}' AS n`);
  for (const { name } of db.prepare("SELECT name FROM main.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]) { const cols = (db.prepare(`SELECT name FROM pragma_table_info('${name}', 'main')`).all() as { name: string }[]).map((c) => c.name).join(', '); db.exec(`INSERT INTO main.${name} (${cols}) SELECT ${cols} FROM n.${name}`); }
  for (const r of now.prepare('SELECT * FROM reports').all() as { round: number; report_json: string }[]) db.prepare('UPDATE main.fixtures SET report_json = ? WHERE round = ? AND season_id = 1 AND 10 IN (home_id, away_id)').run(r.report_json, r.round);
  now.close(); db.exec('DETACH n'); withoutGiants(db); db.close();
  assert.equal((await g.run('open', { file: 'before.sqlite' })).last!.round, 3);
  assert.deepEqual(await all(), was);
  // it had no money yet, so the owner writes about it now
  assert.equal((await g.run('home', undefined)).inbox[0]!.subject, 'Your budgets');
  assert.equal((await g.run('quick', undefined)).round, 4);
});
test('brothers have kick-offs of their own, and other scores follow the clock at the ground', async () => {
  const g = make('times');
  g.create('Brothers', 'seven', brothers);
  const next = await Promise.all([1, 2, 3].map(async (who) => (await g.run('home', undefined, who)).next!)), order = (m: { date: string; time: string }) => `${m.date} ${m.time}`;
  assert.ok(new Set(next.map(order)).size > 1, 'not all at the same time');
  const season = await g.run('fixtures', { club: 10 }, 1); assert.ok(new Set(season.map((f) => f.time)).size >= 5); assert.match(season[0]!.time, /^\d\d:\d\d$/);
  // alone, because then the match can be stopped where the test wants it
  const one = make('hour'); await one.run('new', start);
  const mine = (await one.run('home', undefined)).next!, s = await one.run('kickoff', undefined); assert.equal(order(s), order(mine));
  await one.run('live.timeout', undefined); await new Promise((r) => setTimeout(r, 6000));
  const now = one.catchUp()!, [h, m] = s.time.split(':').map(Number); assert.ok(now.clock >= h! * 60 + m! && now.clock < h! * 60 + m! + 20);

  s.others.forEach((o, i) => { const is = now.others[i]!, gap = (Date.parse(`${s.date}T${s.time}Z`) - Date.parse(`${o.date}T${o.time}Z`)) / 6e4; if (gap < -20) assert.equal(is.score, undefined, 'it has not begun'); else if (gap >= 110) assert.ok(is.over); else if (gap === 0) assert.ok(is.score && !is.over); });
  one.close(); const again = make('hour'), [{ file }] = (await again.run('saves', undefined)) as unknown as [{ file: string }]; await again.run('open', { file }); assert.deepEqual((await again.run('home', undefined)).next, mine, 'the same after opening it again'); again.close(); g.close();
});
