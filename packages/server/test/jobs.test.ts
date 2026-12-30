/** Football jobs in the hands of the staff. Plan: Staff (v1), step 4. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { FOOTBALL, TASKS } from '@bl/engine';
import { Crew } from '../src/crew.ts';
import { Game } from '../src/game.ts';
import { openSave } from '../src/db.ts';
import type { JobsPage } from '../src/protocol.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-jobs-')), crew = new Crew(3);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const two = [{ name: 'Leo', g: 'm' as const, face: 1, club: 10 }, { name: 'Anton', g: 'm' as const, face: 2, club: 9 }];
const start = (name: string) => { const g = new Game(join(dir, name), crew); g.summer = false; g.create(name, name, two); return g; };
const hand = (d: JobsPage, job: string) => d.jobs.find((j) => j.job === job)!.hand, home = (g: Game, who = 1) => g.run('home', undefined, who);
const again = async (g: Game) => { const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1); await g.run('open', { file }, 1); };

test('every job is as planned at the start, one press gives it away or takes it back, and a brother has his own', async () => {
  const g = start('hands'), a = await g.run('jobs', undefined, 1); assert.deepEqual(a.jobs.map((j) => [j.job, j.hand]), FOOTBALL.map((j) => [j, TASKS[j].first]));
  assert.ok(!/quality|blind/.test(JSON.stringify([a, await home(g)]))); await assert.rejects(g.run('jobs.set', { job: 'subs', to: 'ask' }, 1), /can do that/); await assert.rejects(g.run('jobs.set', { job: 'money' as never, to: 'he' }, 1), /can do that/);
  const all = await g.run('jobs.set', { all: true }, 1); assert.ok(all.jobs.every((j) => j.hand === 'he')); await g.run('jobs.set', { job: 'eleven', to: 'me' }, 1); await again(g); const b = await g.run('jobs', undefined, 1); assert.equal(hand(b, 'eleven'), 'me'); assert.equal(hand(b, 'rest'), 'he');
  assert.equal(hand(await g.run('jobs', undefined, 2), 'rest'), 'ask'); assert.equal((await home(g)).hands!.eleven, 'me');
  // what they work on stays when he takes training back
  const own = await g.run('training.focus', { job: 'defence', focus: 'heading' }, 1), him = (x: typeof own) => x.coaches.find((c) => c.job === 'defence')!; assert.deepEqual([him(own).focus, him(own).chose], ['heading', 'me']); const back = him(await g.run('training.focus', { job: 'defence' }, 1)); assert.deepEqual([back.focus, back.chose], [back.suits, 'he']);
  const was = (await g.run('training', undefined, 1)).coaches.map((c) => c.focus); assert.ok(was.some((f) => f !== 'all')); await g.run('jobs.set', { job: 'training', to: 'me' }, 1); const now = (await g.run('training', undefined, 1)).coaches; assert.deepEqual(now.map((c) => c.focus), was); assert.ok(now.every((c) => !c.chose));
  assert.deepEqual((await g.run('jobs.set', { all: false }, 1)).jobs.map((j) => j.hand), FOOTBALL.map((j) => TASKS[j].first)); g.close();
});
test('a month where he only watches: they do the work, he reads about it, and his team can always play', async () => {
  const g = start('month'), { file } = (await g.run('saves', undefined, 1))[0]!, hurt = (await g.run('team', {}, 1)).sheet.xi[10]!; await g.run('close', undefined, 1);
  // his striker is out for the first matches: somebody has to come in
  const db = openSave(join(dir, 'month', file)), r = db.prepare('SELECT state_json AS j FROM player_seasons WHERE player_id = ?').get(hurt) as { j: string }; db.prepare('UPDATE player_seasons SET state_json = ? WHERE player_id = ?').run(JSON.stringify({ ...JSON.parse(r.j), injured: 2, injury: 'a muscle strain' }), hurt); db.close(); await g.run('open', { file }, 1);
  await g.run('jobs.set', { all: true }, 1); const plan = (await g.run('team', {}, 1)).sheet.plan, anton = (await g.run('team', {}, 2)).sheet, seen = new Set<string>(); let ideas = 0; for (const d of (await home(g)).did!) seen.add(d.job); console.log('at once', (await home(g)).did!.map((d) => `${d.name}: ${d.text}`));
  for (let i = 0; i < 4; i++) { await g.matchday(new Set()); const h = await home(g); for (const d of h.did!) { seen.add(d.job); assert.ok(d.text.length > 5 && d.name); } ideas += h.ideas!.length; assert.deepEqual(h.problems, []); assert.ok(h.did!.every((d, k, all) => !k || d.date <= all[k - 1]!.date)); }
  console.log('done in a month', [...seen], (await home(g)).did!.map((d) => `${d.date} ${d.name}: ${d.text}`)); assert.equal(ideas, 0, 'nobody asks'); assert.ok(seen.has('eleven') && seen.has('habits'), 'and they work'); assert.equal((await home(g, 2)).did!.length, 0);
  // what the analyst changed was for one match only, unless somebody chose another style
  const t = await g.run('team', {}, 1); assert.deepEqual(t.tonight.problems, []); if (!seen.has('tactics')) assert.deepEqual({ ...t.sheet.plan, ideas: 0, swaps: 0 }, { ...plan, ideas: 0, swaps: 0 }); assert.equal((await g.run('team', {}, 2)).sheet.style, anton.style); await again(g); assert.deepEqual((await g.run('team', {}, 1)).sheet, t.sheet); g.close();
});
test('prepare it: he is asked, a yes does it, a no does nothing, and an old question goes away', async () => {
  const g = start('ask'); for (const job of ['tactics', 'opponent', 'takers', 'habits', 'follow'] as const) await g.run('jobs.set', { job, to: 'ask' }, 1);
  const kinds = new Set<string>(), first = new Map<string, number>(); let yes = 0, no = 0;
  for (let i = 0; i < 4; i++) {
    const h = await home(g); for (const q of h.ideas!.filter((z) => !['intake', 'callups', 'contracts', 'look', 'boyloans'].includes(z.job))) { // the academy's are tried in youth.test
      kinds.add(q.job); first.set(q.job, (first.get(q.job) ?? 0) + 1); assert.ok(q.until >= h.date && q.face.look && q.title.length > 5 && !('act' in q)); if (!(await home(g, 2)).ideas!.some((z) => z.id === q.id)) await assert.rejects(g.run('jobs.answer', { id: q.id, yes: true }, 2), /no longer open/);
      const before = JSON.stringify([(await g.run('team', {}, 1)).sheet, await g.run('recruit', undefined as never, 1).then((r) => r.follows.map((f) => f.id)), (await g.run('training', undefined, 1)).coaches.flatMap((c) => c.men.filter((m) => m.habit).map((m) => m.id))]), say = (yes + no) % 2 === 0; await g.run('jobs.answer', { id: q.id, yes: say }, 1);
      const after = JSON.stringify([(await g.run('team', {}, 1)).sheet, await g.run('recruit', undefined as never, 1).then((r) => r.follows.map((f) => f.id)), (await g.run('training', undefined, 1)).coaches.flatMap((c) => c.men.filter((m) => m.habit).map((m) => m.id))]); assert.equal(before === after, !say, `${q.job} ${say}`); if (say) yes++; else no++; assert.ok(!(await home(g)).ideas!.some((z) => z.id === q.id));
    }
    await g.matchday(new Set());
  }
  console.log('asked', Object.fromEntries(first), { yes, no }); assert.ok(kinds.size >= 2 && yes > 0); for (const job of ['habits', 'follow', 'tactics']) assert.ok((first.get(job) ?? 0) <= 2, 'not every week'); g.close();
});
test('a late yes changes only what was asked: the team he has picked since then stays', async () => {
  const g = start('late'), { file } = (await g.run('saves', undefined, 1))[0]!, old = (await g.run('team', {}, 1)).sheet; await g.run('close', undefined, 1);
  const db = openSave(join(dir, 'late', file)), x = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j), day = (db.prepare('SELECT settings_json AS j FROM save_meta').get(), '2099-01-01');
  x.staff[1].ideas = [{ id: 1, job: 'takers', by: 'attack', made: day, until: day, short: 's', title: 't', text: 'x', yes: 'Yes', quiet: 'q', act: { is: 'takers', penalties: old.xi[7], corners: old.xi[8] } }, { id: 2, job: 'tactics', by: 'assistant', made: day, until: day, short: 's', title: 't', text: 'x', yes: 'Yes', quiet: 'q', act: { is: 'shape', style: old.style, form: '4-4-2', formIn: '4-4-2', base: '4-4-2' } }]; x.staff[1].idea = 2;
  db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(x)); db.close(); await g.run('open', { file }, 1);
  // two midfield or attack places change hands before he answers
  const xi = [...old.xi]; [xi[9], xi[10]] = [xi[10]!, xi[9]!]; await g.run('team.save', { sheet: { ...old, xi } }, 1); await g.run('jobs.answer', { id: 1, yes: true }, 1); const now = (await g.run('team', {}, 1)).sheet;
  assert.deepEqual(now.xi, xi); assert.deepEqual([now.xi[now.penalties], now.xi[now.corners]], [old.xi[7], old.xi[8]]);
  await g.run('jobs.answer', { id: 2, yes: true }, 1); const last = await g.run('team', {}, 1); assert.equal(last.sheet.form, '4-4-2'); assert.deepEqual({ ...last.sheet.plan, ideas: 0, swaps: 0 }, { ...now.plan, ideas: 0, swaps: 0 }); assert.deepEqual(last.tonight.problems, []); g.close();
});
