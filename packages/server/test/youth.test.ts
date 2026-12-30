/** The youth squad: its first boys, what a manager does with them, and a summer with nobody for free. Youth Academy (v1), step 1. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import { YOUTH } from '@bl/engine';
import { Crew, Game } from '../src/index.ts';
import { playOut } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-youth-')), crew = new Crew();
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('a year in the academy', { timeout: 300_000 }, async () => {
  const g = new Game(join(dir, 'one'), crew); g.summer = false;
  const club = g.preview('youth').find((c) => c.division === 1)!.id;
  g.create('Academy', 'youth', [{ name: 'Leo', g: 'm', face: 1, club }]);
  const first = await g.run('youth', undefined, 1);
  assert.equal(first.boys.length, 14); assert.ok(first.boys.every((b) => b.age >= 15 && b.age <= 18 && b.could[0] <= b.could[1] && b.could[0] >= 0.5));
  assert.ok(first.head && first.coach && first.head !== first.coach, 'two of them judge');
  assert.ok(first.boys.some((b) => String(b.could) !== String(b.second)), 'and they don’t always agree');
  // the three academy jobs ask at the start
  const jobs = await g.run('jobs', undefined, 1); for (const job of ['intake', 'callups', 'contracts'] as const) assert.equal(jobs.jobs.find((j) => j.job === job)!.hand, 'ask');
  assert.ok(!/potential|attributes|grown/.test(JSON.stringify(first)), 'nothing hidden is sent');
  // too young to sign, then sign one, move one up, release one
  const young = first.boys.find((b) => b.age === 15);
  if (young) await assert.rejects(async () => { await g.run('youth.act', { player: young.id, what: 'sign' }, 1); }, /17/);
  const signs = first.boys.find((b) => b.sign); if (signs) assert.ok((await g.run('youth.act', { player: signs.id, what: 'sign' }, 1)).boys.find((b) => b.id === signs.id)!.pro);
  const ups = first.boys.find((b) => b.up && b.id !== signs?.id)!, goes = first.boys.find((b) => b.id !== ups.id && b.id !== signs?.id)!, before = (await g.run('squad', undefined, 1)).length;
  await g.run('youth.act', { player: ups.id, what: 'up' }, 1);
  const after_ = await g.run('youth.act', { player: goes.id, what: 'release' }, 1);
  assert.equal(after_.boys.length, 12);
  let squad = await g.run('squad', undefined, 1); assert.equal(squad.length, before + 1); assert.ok(squad.some((p) => p.id === ups.id));
  // it is all still there after loading
  const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1); await g.run('open', { file }, 1);
  assert.deepEqual((await g.run('youth', undefined, 1)).boys, after_.boys);
  assert.ok((await g.run('squad', undefined, 1)).some((p) => p.id === ups.id));
  // the season ends, and the summer goes by. Decision day is handed over
  await g.run('jobs.set', { job: 'contracts', to: 'he' }, 1);
  await g.run('close', undefined, 1); playOut(join(dir, 'one', file), '2027-06-02'); await g.run('open', { file }, 1);
  for (let i = 0; (await g.run('home', undefined, 1)).year !== 2027; i++) { assert.ok(i < 100, 'time goes on'); await g.matchday(new Set()); }
  const next = await g.run('youth', undefined, 1); squad = await g.run('squad', undefined, 1);
  const fresh = next.boys.filter((b) => b.fresh);
  assert.ok(fresh.length >= YOUTH.class[0] && fresh.length <= YOUTH.class[1], `a class of ${fresh.length}`); assert.ok(fresh.every((b) => b.age === 15 || b.age === 16));
  assert.ok(next.boys.length <= YOUTH.cap); assert.ok(next.boys.every((b) => b.age < YOUTH.leaves && (b.age <= YOUTH.sign || b.pro)), 'nobody is left undecided');
  assert.ok(squad.length >= 20 && squad.filter((p) => p.position === 'GK').length >= 2);
  const letters = (await g.run('home', undefined, 1)); assert.ok(letters.summer);
  // the new class: he asks about those he would turn away, and a yes does it
  const idea = letters.ideas!.find((i) => i.job === 'intake');
  if (idea) { await g.run('jobs.answer', { id: idea.id, yes: true }, 1); assert.ok((await g.run('youth', undefined, 1)).boys.length < next.boys.length); }
  const kept = (await g.run('youth', undefined, 1)).boys;
  await g.run('close', undefined, 1); await g.run('open', { file }, 1); assert.deepEqual((await g.run('youth', undefined, 1)).boys, kept);
  g.close();
});

test('a league from before there was a Head of Youth gets one, and the money for one', { timeout: 300_000 }, async () => {
  const g = new Game(join(dir, 'two'), crew); g.summer = false;
  g.create('Old', 'old', [{ name: 'Leo', g: 'm', face: 1, club: g.preview('old').find((c) => c.division === 1)!.id }]);
  const budget = (await g.run('staff', undefined, 1)).money.budget, { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1);
  const db = new DatabaseSync(join(dir, 'two', file)), settings = JSON.parse(db.prepare('SELECT settings_json AS j FROM save_meta').get()!.j as string), room = settings.staff[1];
  room.people = room.people.filter((p: { job: string }) => p.job !== 'head'); delete room.head; room.money.budget = 10e6;
  db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(settings)); db.close();
  await g.run('open', { file }, 1);
  const page = await g.run('staff', undefined, 1);
  assert.ok(page.people.some((p) => p.job === 'head' && p.academy)); assert.equal(page.money.budget, budget); assert.equal(page.people.length, 9);
  g.close();
});

test('where to look, what kind, a boy’s path and a loan', { timeout: 300_000 }, async () => {
  const g = new Game(join(dir, 'three'), crew); g.summer = false;
  g.create('Path', 'path', [{ name: 'Leo', g: 'm', face: 1, club: g.preview('path').find((c) => c.division === 1)!.id }]);
  const first = await g.run('youth', undefined, 1);
  assert.equal(first.where, 'area'); assert.equal(first.costs.area, 0); assert.ok(first.costs.abroad > first.costs.country);
  const asked = await g.run('youth.look', { where: 'abroad', kind: 'defenders' }, 1); assert.equal(asked.where, 'abroad'); assert.equal(asked.kind, 'defenders');
  await assert.rejects(g.run('youth.look', { where: 'mars' as never }, 1), /look there/);
  const boy = first.boys.find((b) => b.positions.length && b.mentors.length)!, mentor = boy.mentors[0]!.id;
  let v = await g.run('youth.path', { player: boy.id, focus: 'body', mentor, position: boy.positions[0]! }, 1);
  const now = v.boys.find((b) => b.id === boy.id)!; assert.equal(now.focus, 'body'); assert.equal(now.mentor, mentor); assert.equal(now.position, boy.positions[0]);
  const other = v.boys.find((b) => b.id !== boy.id)!; assert.ok(!other.mentors.some((m) => m.id === mentor), 'a man looks after one boy');
  await assert.rejects(g.run('youth.path', { player: boy.id, focus: 'reflexes' }, 1), /trains that/);
  // a loan needs a contract
  const lad = v.boys.find((b) => b.sign && b.age >= 17)!; await g.run('youth.act', { player: lad.id, what: 'sign' }, 1);
  v = await g.run('youth.act', { player: lad.id, what: 'loan' }, 1);
  const away = v.boys.find((b) => b.id === lad.id)!; assert.ok(away.loan?.club);
  await assert.rejects(g.run('youth.act', { player: lad.id, what: 'release' }, 1), /Call him back/);
  await assert.rejects(g.run('youth.act', { player: lad.id, what: 'up' }, 1), /Call him back/);
  v = await g.run('youth.act', { player: lad.id, what: 'back' }, 1); assert.ok(!v.boys.find((b) => b.id === lad.id)!.loan);
  await g.run('youth.act', { player: lad.id, what: 'loan' }, 1);
  // the academy's jobs handed over: on the first Monday of the window he lends by himself
  await g.run('youth.act', { player: lad.id, what: 'back' }, 1);
  for (const job of ['intake', 'callups', 'contracts', 'look', 'boyloans'] as const) await g.run('jobs.set', { job, to: 'he' }, 1);
  for (let i = 0; (await g.run('home', undefined, 1)).date < '2026-07-14'; i++) { assert.ok(i < 30); await g.run('continue', { to: '2026-07-14' }, 1); }
  const did = (await g.run('jobs', undefined, 1)).did.filter((d) => /^On loan/.test(d.text)), after = await g.run('youth', undefined, 1);
  assert.equal(did.length, 1, 'once, all together'); assert.ok(after.boys.some((b) => b.id === lad.id && b.loan));
  g.close();
});

test('a brother can approach an unsigned boy, and the owner can promise him something', async () => {
  const g = new Game(join(dir, 'brothers'), crew); g.summer = false;
  const choices = g.preview('brothers').filter((c) => c.division === 1).sort((a, b) => b.ovr - a.ovr), source = choices[0]!.id, target = choices.at(-1)!.id;
  g.create('Brothers', 'brothers-approach', [{ name: 'Leo', g: 'm', face: 1, club: source }, { name: 'Dan', g: 'm', face: 2, club: target }]);
  const targetYouth = await g.run('youth', undefined, 2), boy = targetYouth.boys.find((b) => !b.pro)!;
  const sourceYouth = await g.run('youth.approach', { seat: 2, player: boy.id }, 1);
  assert.equal(sourceYouth.incoming.length, 0); assert.ok(sourceYouth.targets.some((q) => q.id === boy.id && q.seat === 2));
  const inbox = await g.run('youth', undefined, 2), offer = inbox.incoming.find((a) => a.player === boy.id)!;
  assert.ok(offer);
  const promised = await g.run('youth.answer', { id: offer.id, choice: 'contract' }, 2);
  assert.equal(promised.incoming.find((a) => a.id === offer.id)?.promise, 'contract');
  assert.equal((await g.run('youth', undefined, 1)).incoming.length, 0, 'the approaching brother cannot see the promise');
  await g.run('jobs.set', { job: 'approaches', to: 'he' }, 2);
  const today = (await g.run('home', undefined, 2)).date, tomorrow = new Date(`${today}T12:00:00Z`); tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  await g.run('continue', { to: tomorrow.toISOString().slice(0, 10) }, 2);
  assert.ok((await g.run('jobs', undefined, 2)).did.some((q) => q.job === 'approaches'), 'the Head of Youth answers when the job is handed over');
  g.close();
});
