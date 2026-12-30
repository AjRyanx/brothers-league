/** The people who work for a manager. Plan: Staff (v1), step 1. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { JOBS } from '@bl/engine';
import { openSave } from '../src/db.ts';
import { Crew } from '../src/crew.ts';
import { Game } from '../src/game.ts';
import { playOut } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-people-')), crew = new Crew(2);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const two = [{ name: 'Leo', g: 'm' as const, face: 1, club: 10 }, { name: 'Anton', g: 'm' as const, face: 2, club: 9 }];

test('each manager has eight people of his own, a save keeps them, and nobody is told how good they are', async () => {
  const g = new Game(join(dir, 'a'), crew); g.summer = false; g.create('People', 'people', two);
  const a = await g.run('staff', undefined, 1), b = await g.run('staff', undefined, 2);
  assert.deepEqual(a.people.map((p) => p.job), [...JOBS]); assert.equal(new Set([...a.people, ...b.people].map((p) => p.name)).size, 18, 'eighteen names');
  const cost = (x: typeof a) => x.people.reduce((n, p) => n + p.wage, 0); assert.equal(cost(a), cost(b)); assert.equal(cost(a), 1_820_000);
  assert.deepEqual(a.people.map((p) => p.fits), b.people.map((p) => p.fits), 'nobody begins with coaches who suit him better');
  assert.ok(!/quality|blind/.test(JSON.stringify([a, b])));
  assert.deepEqual((await g.run('home', undefined, 1)).staff!.coach.name, a.people[0]!.name);
  await g.matchday(new Set([1])); // Leo is away, so his assistant picks the team
  const leo = await g.run('staff', undefined, 1), anton = await g.run('staff', undefined, 2);
  assert.equal(leo.matches, 1); assert.equal(leo.people[0]!.picked!.reduce((n, v) => n + v, 0), 1); assert.equal(anton.people[0]!.picked!.reduce((n, v) => n + v, 0), 0);
  const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1); await g.run('open', { file }, 1);
  assert.deepEqual(await g.run('staff', undefined, 1), leo); assert.deepEqual(await g.run('staff', undefined, 2), anton);
});

test('his own coaches count in his matches, more so when they believe in his football', async () => {
  const g = new Game(join(dir, 'b'), crew); g.summer = false; g.create('Coaches', 'coaches', two.slice(0, 1));
  const { file } = (await g.run('saves', undefined, 1))[0]!, path = join(dir, 'b', file), team = async () => (await g.run('team', undefined, 1)).tonight.overall;
  const as = async (quality: number, style?: string) => {
    await g.run('close', undefined, 1); const db = openSave(path), row = db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }, x = JSON.parse(row.j);
    for (const p of x.staff[1].people) { p.quality = quality; if (style) p.style = style; } db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(x)); db.close(); await g.run('open', { file }, 1); return team();
  };
  const style = (await g.run('staff', undefined, 1)).style, poor = await as(0), plain = await as(0.5), best = await as(1), mine = await as(0.5, style);
  console.log({ poor, plain, best, mine }); assert.ok(poor < plain && plain < best, `${poor}, ${plain}, ${best}`); assert.ok(mine >= plain); assert.ok(best - plain < 2, 'and never more than two points');
});

test('a league from before there were staff gets them when it is opened', async () => {
  const g = new Game(join(dir, 'c'), crew); g.summer = false; g.create('Old', 'old', two); await g.matchday(new Set([1, 2]));
  const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1);
  const db = openSave(join(dir, 'c', file)); db.exec("UPDATE save_meta SET settings_json = json_remove(settings_json, '$.staff')"); db.close();
  await g.run('open', { file }, 1); const a = await g.run('staff', undefined, 1); assert.equal(a.people.length, 9); assert.equal(a.matches, 0);
  await g.run('close', undefined, 1); await g.run('open', { file }, 1); assert.deepEqual(await g.run('staff', undefined, 1), a);
});

test('the same people go on into the next season, with their records, and still count', async () => {
  const g = new Game(join(dir, 'd'), crew); g.summer = false; g.create('Summer', 'summer', two); const { file } = (await g.run('saves', undefined, 1))[0]!, path = join(dir, 'd', file), was = await g.run('staff', undefined, 1);
  await g.run('close', undefined, 1); playOut(path, '2027-06-28'); await g.run('open', { file }, 1);
  for (let i = 0; (await g.run('home', undefined, 1)).year === 2026; i++) { assert.ok(i < 40, 'the summer ends'); await g.matchday(new Set([1, 2])); }
  const now = await g.run('staff', undefined, 1), strength = async () => (await g.run('team', undefined, 1)).tonight.overall, had = await strength();
  assert.deepEqual(now.people.map((p) => [p.name, p.wage, p.ends, p.look]), was.people.map((p) => [p.name, p.wage, p.ends, p.look])); assert.equal(now.people[0]!.age, was.people[0]!.age + 1); assert.equal(now.since, was.since);
  const squad = new Set((await g.run('squad', undefined, 1)).map((p) => p.id)); assert.ok(now.people.every((p) => (p.men ?? []).every((m) => squad.has(m.id))), 'only men who are still here');
  await g.run('close', undefined, 1); await g.run('open', { file }, 1); assert.deepEqual(await g.run('staff', undefined, 1), now); assert.equal(await strength(), had);
});
test('what each of them is busy with is there, true, and gives nothing away', async () => {
  const g = new Game(join(dir, 'now'), crew); g.summer = false; g.create('Now', 'now', two); for (let i = 0; i < 3; i++) await g.matchday(new Set([1, 2]));
  const d = await g.run('staff', undefined, 1), squad = await g.run('squad', undefined, 1), now = (job: string) => d.people.find((p) => p.job === job)!.now!, own = new Set(squad.map((p) => p.id));
  assert.ok(d.people.every((p) => p.now && p.now.men.length <= 4)); assert.ok(!/quality|blind|"ability"|"potential"/.test(JSON.stringify(d)));
  const t = await g.run('training', undefined, 1); for (const c of t.coaches) assert.deepEqual(new Set(now(c.job).men.map((m) => m.id)), new Set(c.men.filter((m) => m.special || m.habit).map((m) => m.id)), c.job);
  const hurt = squad.filter((p) => p.status === 'injured'), tired = squad.filter((p) => p.status === 'tired'), ph = now('physio'); assert.equal(ph.men.length + ph.more, hurt.length || tired.length); assert.equal(ph.title, hurt.length ? 'Injured' : 'Tired');
  const { sheet } = await g.run('team', undefined, 1); assert.ok(now('assistant').men.every((m) => own.has(m.id) && !sheet.xi.includes(m.id)));
  g.close();
});
