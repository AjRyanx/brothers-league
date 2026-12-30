/** Taking staff, requests, and head coaches who are sacked. Plan: Staff (v1), step 6. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { coachOf, compensation, goesUp, safeUntil, sackings, type StaffJob } from '@bl/engine';
import { Crew } from '../src/crew.ts';
import { openSave } from '../src/db.ts';
import { Game } from '../src/game.ts';
import type { StaffPage } from '../src/protocol.ts';
import { loadState } from '../src/store.ts';
import { newHeads } from '../src/ambition.ts';
import { playOut } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-ambition-')), crew = new Crew(2);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const two = [{ name: 'Leo', g: 'm' as const, face: 1, club: 10 }, { name: 'Anton', g: 'm' as const, face: 2, club: 9 }];
const start = (name: string) => { const g = new Game(join(dir, name), crew); g.walk = 0; g.summer = false; g.create(name, name, two); return g; };
const staff = (g: Game, who = 1) => g.run('staff', undefined, who), who = (d: StaffPage, job: StaffJob) => d.people.find((p) => p.job === job)!, home = (g: Game, seat = 1) => g.run('home', undefined, seat);
/** the file is changed while nobody has it open. Computer clubs come for nobody unless a test wants it. */
const edit = async (g: Game, change: (x: any) => void = () => undefined) => { const { file } = (await g.run('saves', undefined, 1))[0]!, path = join(g.folder, file); await g.run('close', undefined, 1); const db = openSave(path), x = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j); change(x); db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(x)); db.close(); await g.run('open', { file }, 1); return path; };
const quiet = (x: any) => { for (const q of [1, 2]) x.staff[q].courted = '2026-06-01'; };
/** one morning, for both */
const day = (g: Game) => g.matchday(new Set());
const saved = async (g: Game) => { const before = [await staff(g), await staff(g, 2), await home(g), await home(g, 2)]; await edit(g); assert.deepEqual([await staff(g), await staff(g, 2), await home(g), await home(g, 2)], before); };

test('a brother’s physio: he hears of it at once, and nobody else does; if he is silent, he is paid and she is gone', async () => {
  const g = start('taken'); await edit(g, quiet); const a = await staff(g), b = await staff(g, 2), all = await g.run('staff.others', { job: 'physio' }, 1), his = all[0]!; assert.equal(all.length, 31); assert.equal(his.brother, 'Anton'); assert.equal(his.name, who(b, 'physio').name); assert.deepEqual(his.look, who(b, 'physio').look);
  assert.ok(!/quality|blind|"until"|sore|budget/.test(JSON.stringify(all))); assert.ok(his.price >= who(b, 'physio').wage / 2 && his.asks[1] >= who(b, 'physio').wage);
  await assert.rejects(g.run('staff.offer', { from: 9, job: 'physio', wage: his.most + 5000, years: 2 }, 1), /budget allows/); await assert.rejects(g.run('staff.offer', { from: 10, job: 'physio', wage: 2e5, years: 2 }, 1), /Nobody/); await assert.rejects(g.run('staff.offer', { from: 35, job: 'physio', wage: 2e5, years: 2 }, 1), /Nobody/); await assert.rejects(g.run('staff.offer', { from: 9, job: 'physio', wage: 1, years: 2 }, 1), /between/);
  assert.ok(his.asks[1] <= his.most, `he can be paid for: ${his.asks[1]} of ${his.most}`); await g.run('staff.offer', { from: 9, job: 'physio', wage: his.asks[1], years: 2 }, 1);
  const h = await home(g, 2), w = h.wants![0]!; assert.equal(h.wants!.length, 1); assert.equal(w.loses, his.name); assert.match(w.short, /^Anton|^Leo wants/); assert.equal((await home(g)).wants!.length, 0); await saved(g);
  await assert.rejects(g.run('staff.answer', { id: w.id, say: 'keep' }, 1), /no longer open/);
  for (let i = 0; (await staff(g)).offers.length; i++) { assert.ok(i < 20); await day(g); }
  const c = await staff(g), d = await staff(g, 2); assert.equal(who(c, 'physio').name, his.name); assert.deepEqual(who(c, 'physio').look, his.look); assert.deepEqual(d.empty.map((e) => e.job), ['physio']); assert.deepEqual(c.moves.map((m) => m.what).sort(), ['sacked', 'taken']); assert.ok(d.money.left > b.money.left - d.money.wages && c.money.left < a.money.left);
  const books = async (seat: number) => (await g.run('books', undefined, seat)).reduce((n, r) => n + r.staff, 0); assert.ok(await books(1) >= his.price + who(a, 'physio').off, 'both are in the books'); assert.ok(await books(2) <= 0 || await books(2) < await books(1));
  assert.ok((await home(g, 2)).inbox.some((m) => m.subject === `${his.name} has gone to Leo`)); const back = (await g.run('staff.others', { job: 'physio' }, 2)).find((r) => r.brother)!; assert.match(back.shut!, /signed|window/); await saved(g); g.close();
});
test('he pays what she wants, and she stays; a new contract protects her; whoever is away loses nobody', async () => {
  const g = start('kept'); await edit(g, quiet); const his = (await g.run('staff.others', { job: 'youth' }, 1))[0]!; await g.run('staff.offer', { from: 9, job: 'youth', wage: his.asks[1], years: 2 }, 1); const w = (await home(g, 2)).wants![0]!; await g.run('staff.answer', { id: w.id, say: 'keep' }, 2);
  const now = who(await staff(g, 2), 'youth'); assert.equal(now.name, his.name); assert.ok(now.wage > 180e3); assert.equal((await home(g, 2)).wants!.length, 0); await day(g); assert.equal((await staff(g)).offers.length, 0); assert.ok((await home(g)).inbox.some((m) => m.subject === `${his.name} isn’t coming`)); assert.match((await g.run('staff.others', { job: 'youth' }, 1))[0]!.shut!, /signed|window/); g.close();
  const f = start('away'); await edit(f, quiet); const p = (await f.run('staff.others', { job: 'physio' }, 1))[0]!; await f.run('staff.offer', { from: 9, job: 'physio', wage: p.asks[1], years: 2 }, 1); for (let i = 0; (await staff(f)).offers.length; i++) { assert.ok(i < 20); await f.matchday(new Set([2])); }
  assert.equal(who(await staff(f, 2), 'physio').name, p.name); assert.ok((await home(f)).inbox.some((m) => /Anton is away/.test(m.body))); f.close();
});
test('a coach of a computer club: that club finds somebody else, its men are taught by him, and all is there after opening the league again', async () => {
  const g = start('firm'); await edit(g, quiet); let done = false;
  for (const o of (await g.run('staff.others', { job: 'keepers' }, 1)).filter((r) => !r.brother && !r.shut && r.asks[1] <= r.most).slice(0, 1)) {
    await g.run('staff.offer', { from: o.club, job: 'keepers', wage: Math.min(o.most, o.asks[1] * 1.1), years: 2 }, 1); for (let i = 0; (await staff(g)).offers.length; i++) { assert.ok(i < 20); await day(g); }
    const path = await edit(g), db = openSave(path), s = loadState(db); db.close(); const list = s.settings.clubStaff![o.club]!, coach = list.find((p) => p.job === 'keepers')!; assert.equal(list.length, 9);
    if (who(await staff(g), 'keepers').name === o.name) { assert.notEqual(coach.name, o.name); assert.equal(s.world.clubs.find((c) => c.id === o.club)!.manager.teaches.Keeper, coach.quality); } else { assert.equal(coach.name, o.name); assert.ok(coach.signed, 'his club paid him more'); }
    done = true;
  }
  assert.ok(done); await saved(g); g.close();
});
test('requests: a raise, a promise for June, a doubter; every answer does what it says', async () => {
  const g = start('wishes'), wish = (id: number, job: string, is: string, more = {}) => ({ id, job, is, made: '2026-08-01', until: '2099-01-01', ...more });
  await edit(g, (x) => { quiet(x); x.staff[1].wishes = [wish(1, 'attack', 'raise', { wage: 250e3, why: 'Because.' }), wish(2, 'defence', 'raise', { wage: 250e3, why: 'Because.' }), wish(3, 'scout', 'raise', { wage: 250e3, why: 'Because.' }), wish(4, 'keepers', 'football')]; });
  const say = (id: number, a: string) => g.run('staff.answer', { id: `wish/${id}`, say: a }, 1); assert.equal((await home(g)).wants!.length, 4); assert.equal((await home(g, 2)).wants!.length, 0); await assert.rejects(say(1, 'rubbish'), /no answer/);
  await say(1, 'yes'); await say(2, 'june'); await say(3, 'no'); await say(4, 'go'); const d = await staff(g); assert.equal(who(d, 'attack').wage, 250e3); assert.match(who(d, 'defence').feels!, /250k/); assert.match(who(d, 'scout').feels!, /contract/); assert.deepEqual(d.empty.map((e) => e.job), ['keepers']); assert.equal((await g.run('books', undefined, 1)).reduce((n, r) => n + r.staff, 0), 0, 'he asked to go, so he is owed nothing');
  await assert.rejects(say(1, 'yes'), /no longer open/); const his = (await g.run('staff.others', { job: 'defence' }, 2)).find((r) => r.brother)!, un = (await g.run('staff.others', { job: 'scout' }, 2)).find((r) => r.brother)!; assert.ok(un.asks[1] / 220 < his.asks[1] / 220 * 1.3); assert.ok(!('feels' in un), 'a brother does not see who is unhappy'); await saved(g); g.close();
});
test('summer: clubs that did badly for their size have new head coaches, an assistant can be one of them, and a promise is remembered', async () => {
  const seed = 'rise7', g = start(seed), path = await edit(g, (x) => { quiet(x); for (const q of [1, 2]) { const p = x.staff[q].people.find((r: any) => r.job === 'assistant'); p.renown = 4; p.ends = '2028-06-30'; } x.staff[1].people.find((r: any) => r.job === 'physio').promise = { wage: 200e3, year: 2027 }; });
  await g.run('close', undefined, 1); playOut(path, '2027-06-20'); const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('open', { file }, 1);
  const names = [who(await staff(g), 'assistant').name, who(await staff(g, 2), 'assistant').name], likely = names.filter((n) => goesUp(seed, 2026, n, 4)); let asked = false;
  for (let i = 0; (await home(g)).year === 2026; i++) { assert.ok(i < 40); const w = (await home(g)).wants!.find((q) => q.short.endsWith('remembers')); if (w && !asked) { asked = true; await g.run('staff.answer', { id: w.id, say: 'yes' }, 1); } await day(g); }
  assert.ok(asked); assert.equal(who(await staff(g), 'physio').wage, 200e3);
  const db = openSave(path), s = loadState(db), heads = s.world.clubs.filter((c) => c.manager.who); db.close(); console.log(heads.map((c) => `${c.name}: ${c.manager.who!.name} ${c.manager.philosophy} from ${c.manager.who!.was ?? 'the market'}`), { likely }); assert.ok(heads.length >= 1 && heads.length <= 3); assert.ok(heads.every((c) => c.id !== 9 && c.id !== 10 && c.division !== 3));
  const went = heads.filter((c) => c.manager.who!.was !== undefined); assert.ok(went.length, 'an assistant has gone up'); assert.equal(went.length, Math.min(heads.length, likely.length)); for (const c of went) { const seat = c.manager.who!.was === 10 ? 1 : 2, d = await staff(g, seat); assert.ok(d.empty.some((e) => e.job === 'assistant')); assert.ok((await home(g, seat)).inbox.some((m) => m.subject === `${c.manager.who!.name} is head coach of ${c.name}`)); }
  assert.ok((await home(g)).inbox.some((m) => /new head coach/.test(m.subject))); await saved(g); g.close();
});
test('the rules: compensation, protection, and who is sacked', () => {
  const p = { wage: 200e3, ends: '2027-06-30' }; assert.equal(compensation(p, '2026-07-10'), 200e3); assert.equal(compensation(p, '2027-06-10'), 100e3); assert.equal(safeUntil(p, '2026-07-10'), undefined); assert.equal(safeUntil({ ...p, since: '2026-07-01' }, '2026-08-01'), '2026-12-30'); assert.equal(safeUntil({ ...p, signed: '2026-01-01' }, '2026-08-01'), undefined);
  const rows = Array.from({ length: 16 }, (_, i) => ({ club: i + 1, reputation: i === 15 ? 99 : 80 - i })); assert.deepEqual(sackings('x', 1, [rows], []), [16]); assert.deepEqual(sackings('x', 1, [rows], [16]), []);
});
test('careers: old coaches stop, sacked ones wait and lead another club as the same men, and a Giant keeps its style', async () => {
  const g = start('careers'), path = await edit(g, quiet); await g.run('close', undefined, 1); const db = openSave(path), s = loadState(db); db.close(); const letters: string[] = []; let back = 0, stopped = 0, sent = 0; const giants = s.world.clubs.filter((c) => c.division === 3).map((c) => [c.id, JSON.stringify(c.manager.creed), c.manager.philosophy] as const);
  for (let i = 0; i < 15; i++) {
    // other clubs are the big ones every year, so some always did badly for their size
    for (const x of s.seasons.slice(0, 2)) for (const c of x.clubs.values()) c.reputation = 40 + ((c.id * 7 + i * 11) % 32);
    const before = new Map(s.world.clubs.map((c) => [c.id, coachOf(s.world, c.id)])), waited = s.settings.oldHeads ?? [], out = newHeads(s, new Set([1, 2])); letters.push(...out.filter((l) => l.to === 1).map((l) => l.body)); s.world.year += 1; s.today = `${s.world.year}-07-01`;
    for (const c of s.world.clubs) { const was = before.get(c.id)!, now = coachOf(s.world, c.id); if (was.name === now.name) continue; assert.ok(c.id !== 9 && c.id !== 10); const age = s.world.year - was.born, waits = s.settings.oldHeads?.some((h) => h.who.name === was.name); if (waits) sent++; else { stopped++; assert.ok(age >= 62, `${age}`); }
      const old = waited.find((h) => h.who.name === now.name); if (old) { back++; assert.notEqual(old.club, c.id); assert.equal(now.born, old.who.born); assert.deepEqual([c.manager.youth, c.manager.thrift], [old.profile.youth, old.profile.thrift]); assert.ok(now.face); assert.ok(!s.settings.oldHeads!.some((h) => h.who.name === now.name)); } }
    const names = s.world.clubs.map((c) => coachOf(s.world, c.id).name); assert.equal(new Set(names).size, names.length, 'nobody leads two clubs');
  }
  assert.deepEqual(s.world.clubs.filter((c) => c.division === 3).map((c) => [c.id, JSON.stringify(c.manager.creed), c.manager.philosophy]), giants); console.log({ sent, back, stopped }, letters.slice(4, 7)); assert.ok(back && stopped && sent); g.close();
});
