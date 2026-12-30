/** The staff market. Plan: Staff (v1), step 2. */
import { HIRING } from '@bl/engine';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import type { StaffJob } from '@bl/engine';
import { openSave } from '../src/db.ts';
import { Crew } from '../src/crew.ts';
import { Game } from '../src/game.ts';
import type { StaffPage } from '../src/protocol.ts';
import { playOut } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-hiring-')), crew = new Crew(2);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const two = [{ name: 'Leo', g: 'm' as const, face: 1, club: 10 }, { name: 'Anton', g: 'm' as const, face: 2, club: 9 }];
const start = (name: string) => { const g = new Game(join(dir, name), crew); g.summer = false; g.create(name, name, two); return g; };
const staff = (g: Game, who = 1) => g.run('staff', undefined, who), who = (d: StaffPage, job: StaffJob) => d.people.find((p) => p.job === job), away = new Set([1, 2]);
const again = async (g: Game, change?: (x: any) => void) => { const { file } = (await g.run('saves', undefined, 1))[0]!, path = join(g.folder, file); await g.run('close', undefined, 1); if (change) { const db = openSave(path), x = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j); change(x); db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(x)); db.close(); } await g.run('open', { file }, 1); return path; };

test('two brothers want the same coach: one gets him the next morning, his old one is paid off, and nobody learns how good he is', async () => {
  const g = start('race'), a = await staff(g), b = await staff(g, 2); assert.deepEqual(a.free.map((p) => p.id), b.free.map((p) => p.id)); assert.ok(a.free.length >= 20);
  assert.ok(!/quality|blind|"until":"/.test(JSON.stringify([a, b])));
  const p = a.free.find((q) => q.job === 'attack' && q.asks[1] <= a.most.attack && b.free.find((r) => r.id === q.id)!.asks[1] <= b.most.attack)!, his = b.free.find((q) => q.id === p.id)!, old = who(a, 'attack')!, date = (await g.run('home', undefined, 1)).date;
  await assert.rejects(g.run('staff.offer', { person: p.id, job: 'attack', wage: a.most.attack + 5000, years: 2 }, 1), /budget allows/); await assert.rejects(g.run('staff.offer', { person: p.id, job: 'attack', wage: 1, years: 2 }, 1), /between/); await assert.rejects(g.run('staff.offer', { person: p.id, job: 'attack', wage: 2e5, years: 9 }, 1), /one, two or three/);
  const room = (await staff(g)).most.physio; const sent = await g.run('staff.offer', { person: p.id, job: 'attack', wage: Math.min(a.most.attack, p.asks[1] + 5000), years: 2 }, 1); assert.equal(sent.offers[0]!.name, p.name); assert.ok(sent.most.physio <= room, 'what he has offered is taken off for the others'); assert.equal((await staff(g, 2)).offers.length, 0);
  await g.run('staff.offer', { person: p.id, job: 'attack', wage: his.asks[1], years: 2 }, 2); assert.equal(who(await staff(g), 'attack')!.name, old.name, 'not before the next morning');
  await again(g); await g.matchday(new Set()); // time goes on until something has happened
  const now = await staff(g), other = await staff(g, 2), won = [now, other].filter((d) => who(d, 'attack')!.name === p.name); assert.equal(won.length, 1); assert.ok(!now.free.some((q) => q.id === p.id)); assert.equal(now.offers.length + other.offers.length, 0);
  const seat = won[0] === now ? 1 : 2, was = seat === 1 ? a : b, lost = seat === 1 ? 2 : 1, home = await g.run('home', undefined, seat), letter = home.inbox.find((m) => /is your new attacking coach/.test(m.subject))!;
  assert.ok(home.date > date); assert.ok((await g.run('home', undefined, lost)).inbox.some((m) => m.subject.startsWith(`${p.name} goes to`))); assert.deepEqual(letter.face!.look, who(won[0]!, 'attack')!.look); assert.deepEqual(who(won[0]!, 'attack')!.look, p.look);
  const gone = who(was, 'attack')!; assert.equal(won[0]!.money.left, was.money.left - gone.off); assert.ok(won[0]!.free.find((q) => q.name === gone.name)!.was); assert.equal((seat === 1 ? other : now).free.find((q) => q.name === gone.name)!.was, undefined); assert.deepEqual(now.moves.map((m) => m.what), ['hired', 'sacked']);
  assert.equal(who(won[0]!, 'attack')!.early, true); assert.equal((await g.run('books', undefined, seat))[0]!.staff, gone.off); assert.equal((await g.run('books', undefined, seat))[0]!.aside, -gone.off);
  await again(g); assert.deepEqual(await staff(g), now); assert.deepEqual(await staff(g, 2), other);
});
test('too little is refused, once, and an empty post is covered', async () => {
  const g = start('small'), a = await staff(g), p = a.free.find((q) => q.job === 'physio')!; await g.run('staff.offer', { person: p.id, job: 'physio', wage: Math.max(40e3, p.asks[0] * 0.5), years: 1 }, 1); await g.matchday(new Set());
  const b = await staff(g); assert.equal(who(b, 'physio')!.name, who(a, 'physio')!.name); const f = b.free.find((q) => q.id === p.id); if (f) assert.equal(f.firm, true); assert.ok((await g.run('home', undefined, 1)).inbox.some((m) => m.subject === `${p.name} says no`));
  const strength = async () => (await g.run('team', undefined, 1)).tonight.overall, before = await strength(), left = b.money.left, money = (await g.run('money', undefined, 1)).money;
  const { text } = await g.run('staff.sack', { job: 'defence' }, 1); assert.match(text, /has left/); const c = await staff(g); assert.deepEqual(c.empty, [{ job: 'defence', by: who(c, 'assistant')!.name }]); assert.equal(c.money.left, left - who(b, 'defence')!.off); assert.ok(await strength() < before, 'the men learn less'); assert.equal((await g.run('money', undefined, 1)).money, money, 'staff money is not transfer money');
  await g.run('staff.sack', { job: 'assistant' }, 1); await assert.rejects(g.run('staff.sack', { job: 'assistant' }, 1), /Nobody/); assert.ok((await g.run('home', undefined, 1)).staff!.coach.name); await again(g); assert.equal((await staff(g)).empty.length, 2);
});
test('Books show what they earn, and what is left never becomes transfer money', async () => {
  const g = new Game(join(dir, 'books'), crew); g.create('books', 'books', two.slice(0, 1)); const a = await staff(g), one = (await g.run('money', undefined, 1)).money; assert.equal(a.money.left, HIRING.budget); assert.equal(a.money.until, HIRING.budget - a.money.wages);
  await g.run('staff.sack', { job: 'youth' }, 1); const off = who(a, 'youth')!.off, wages = (await staff(g)).money.wages; assert.equal(wages, a.money.wages - who(a, 'youth')!.wage);
  for (let i = 0; (await g.run('home', undefined, 1)).date < '2026-08-02'; i++) { assert.ok(i < 40); await g.run('continue', { to: '2026-08-02' }, 1); }
  const m = (await g.run('books', undefined, 1)).find((r) => r.month === '2026-07')!, d = await staff(g); assert.equal(m.staff, Math.round(wages / 12) + off); assert.equal(m.aside + m.staff, Math.round(HIRING.budget / 12)); assert.equal(d.money.left, HIRING.budget - m.staff);
  assert.equal((await g.run('money', undefined, 1)).money - one, m.tickets + m.tv + m.sponsors + m.prize - m.wages - m.staff - m.aside - m.ground - (m.academy ?? 0) + (m.shirts ?? 0) + (m.tvPlace ?? 0) + (m.tvLive ?? 0));
});
test('contracts end in June: who signs again stays, who doesn’t leaves, and for somebody who is away they go on', async () => {
  for (const there of [true, false]) {
    const g = start(there ? 'ends' : 'gone'), path = await again(g, (x) => { for (const q of [1, 2]) for (const p of x.staff[q].people) if (p.job === 'physio' || p.job === 'youth') p.ends = '2027-06-30'; });
    await g.run('close', undefined, 1); playOut(path, '2027-06-28'); const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('open', { file }, 1);
    const a = await staff(g), ph = who(a, 'physio')!; assert.ok(ph.again && !who(a, 'scout')!.again); assert.ok(ph.again.asks[0] >= ph.wage);
    if (there) { await assert.rejects(g.run('staff.offer', { job: 'scout', wage: 3e5, years: 1 }, 1), /last year/); await g.run('staff.offer', { job: 'physio', wage: ph.again.asks[1], years: 2 }, 1); }
    for (let i = 0; (await g.run('home', undefined, 1)).year === 2026; i++) { assert.ok(i < 40); await g.matchday(there ? new Set() : away); }
    const b = await staff(g); if (there) { assert.equal(who(b, 'physio')!.ends, '2029-06-30'); assert.equal(who(b, 'physio')!.wage, ph.again.asks[1]); assert.deepEqual(b.empty.map((e) => e.job), ['youth']); assert.ok(b.moves.some((m) => m.what === 'left')); } else { assert.equal(who(b, 'physio')!.ends, '2028-06-30'); assert.equal(b.empty.length, 0); }
    assert.ok(b.money.budget >= HIRING.budget && b.money.left <= b.money.budget * 1.5); assert.ok((await g.run('home', undefined, 1)).inbox.some((m) => /for your staff$/.test(m.subject))); await again(g); assert.deepEqual(await staff(g), b);
  }
});
test('the scout’s record: what he said about a man who joined, and what the man is', async () => {
  const g = new Game(join(dir, 'right'), crew); g.create('right', 'right', two.slice(0, 1));
  const free = (await g.run('market', undefined, 1)).filter((p) => p.club === undefined && !p.abroad).slice(0, 4); let id = 0;
  for (const p of free) { const f = await g.run('deal', { player: p.id }, 1).catch(() => undefined); if (!f) continue; try { await g.run('offer', { player: p.id, fee: 0, wage: Math.round((f.asksClause ? f.wantsWith : f.wants) * 1.3), ends: f.ends.at(-1)!, clause: !!f.asksClause }, 1); id = p.id; break; } catch { /* the next one */ } }
  assert.ok(id, 'somebody without a club can be asked'); await g.run('continue', { to: '2026-07-03' }, 1); assert.ok((await g.run('squad', undefined, 1)).some((p) => p.id === id), 'he has joined');
  assert.deepEqual(who(await staff(g), 'scout')!.said, [], 'nobody knows yet who was right'); await again(g, (x) => { assert.ok(x.staff[1].said.some((c: any) => c.player === id && c.by === 'scout' && c.found === undefined)); x.fresh[1][id] = 0; });
  g.summer = false; await g.matchday(away); const d = await staff(g), [c] = who(d, 'scout')!.said!; assert.equal(c!.id, id); assert.ok(c!.said >= 0.5 && c!.said <= 5 && c!.found >= 0.5 && c!.found <= 5);
  const p = d.free.find((q) => q.job === 'scout' && !q.was)!; if (p.asks[2] <= d.most.scout) { await g.run('staff.offer', { person: p.id, job: 'scout', wage: p.asks[2], years: 3 }, 1); await g.matchday(away); assert.deepEqual(who(await staff(g), 'scout')!.said, [], 'the record of the new one begins with him'); }
});
