/** Training in a league. Plan: Staff (v1), step 3. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { earlyBack } from '@bl/engine';
import { Crew } from '../src/crew.ts';
import { openSave } from '../src/db.ts';
import { Game } from '../src/game.ts';
import { todayOf } from '../src/store.ts';
import { playOut, playTo } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-training-')), crew = new Crew(2);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const two = [{ name: 'Leo', g: 'm' as const, face: 1, club: 10 }, { name: 'Anton', g: 'm' as const, face: 2, club: 9 }];
const start = (name: string) => { const g = new Game(join(dir, name), crew); g.summer = false; g.create(name, name, two); return g; };
const page = (g: Game, who = 1) => g.run('training', undefined, who);
/** Closes the league, changes the file, opens it again */
const again = async (g: Game, change?: (db: ReturnType<typeof openSave>, settings: any) => void) => { const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1); if (change) { const db = openSave(join(g.folder, file)), x = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j); change(db, x); db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(x)); db.close(); } await g.run('open', { file }, 1); };

test('every man has one coach, a coach picks three until he is told, and a habit takes one of the places', async () => {
  const g = start('plan'), a = await page(g), squad = await g.run('squad', undefined, 1); assert.equal(a.coaches.flatMap((c) => c.men).length, squad.length); assert.equal(new Set(a.coaches.flatMap((c) => c.men.map((m) => m.id))).size, squad.length);
  for (const c of a.coaches) { assert.equal(c.own, false); assert.equal(c.men.filter((m) => m.special).length, Math.min(3, c.men.length)); assert.deepEqual([c.focus, c.chose], [c.suits, 'he'], 'left to him, he works on what fits'); }
  assert.ok(!/quality|wrong|blind/.test(JSON.stringify(a)));
  const c = a.coaches.find((q) => q.men.length > 4)!, [x, y] = [c.men.find((m) => m.special)!, c.men.find((m) => !m.special)!], of = (d: typeof a) => d.coaches.find((q) => q.job === c.job)!, on = (d: typeof a) => of(d).men.filter((m) => m.special).map((m) => m.id).sort();
  await assert.rejects(g.run('training.special', { player: y.id, on: true }, 1), /3 men already/); await assert.rejects(g.run('training.focus', { job: 'keepers', focus: 'finishing' }, 1), /can work on that/); await assert.rejects(g.run('training.focus', { job: 'physio', focus: 'all' }, 1), /can work on that/);
  await assert.rejects(g.run('training.special', { player: squad.length ? (await g.run('squad', undefined, 2))[0]!.id : 0, on: true }, 1), /play for you/);
  await g.run('training.special', { player: x.id, on: false }, 1); const b = await g.run('training.special', { player: y.id, on: true }, 1); assert.ok(of(b).own && on(b).includes(y.id) && !on(b).includes(x.id));
  // the coach is full, so nobody else can learn a habit, but one of the three can
  const other = of(b).men.find((m) => !m.special && m.id !== x.id)!, card = await g.run('player', { id: other.id }, 1); if (card.teach!.options.length) assert.match(card.teach!.closed ?? '', /3 men already/);
  let taught = 0; for (const id of on(b)) { const t = (await g.run('player', { id }, 1)).teach!; if (t.closed) continue; await g.run('teach', { player: id, trait: t.options[0]!.trait }, 1); taught = id; break; }
  if (taught) { const d = of(await page(g)); assert.ok(d.men.find((m) => m.id === taught)!.habit); assert.equal(d.men.filter((m) => m.special).length, 2); }
  await g.run('training.focus', { job: 'attack', focus: 'pressing' }, 1); const mine = await page(g); await again(g); assert.deepEqual(await page(g), mine, 'saved'); assert.equal((await page(g, 2)).coaches.find((q) => q.job === 'attack')!.chose, 'he', 'his brother has his own');
  const back = await g.run('training.special', { job: c.job }, 1); assert.equal(of(back).own, false); g.close();
});
test('back one match early: he can play at once, and the truth stays on the server', async () => {
  const g = start('early'), squad = await g.run('squad', undefined, 1), best = [...squad].sort((a, b) => b.ovr! - a.ovr!).slice(0, 8).map((p) => p.id); await g.matchday(new Set([1, 2]));
  // a week with a man who has one match to go: the first who is not ready, so that it goes wrong
  let him = 0; await again(g, (db) => { const seed = (JSON.parse((db.prepare('SELECT * FROM save_meta').all() as any)[0].world_json ?? '{}') as any).seed ?? (db.prepare('SELECT * FROM save_meta').get() as any).seed; for (const id of best) { const r = db.prepare('SELECT state_json AS j FROM player_seasons WHERE player_id = ? ORDER BY season_id DESC').get(id) as { j: string }, o = JSON.parse(r.j); if (!him && !o.banned && earlyBack(`${seed}/2026/${id}/${o.apps}`, 0).wrong) { him = id; o.injured = 1; o.injury = 'a muscle strain'; } else o.injured = 0; db.prepare('UPDATE player_seasons SET state_json = ? WHERE player_id = ?').run(JSON.stringify(o), id); } });
  const h = await g.run('home', undefined, 1); assert.equal(h.early?.player, him); assert.equal(typeof h.early!.waits, 'boolean'); assert.ok(!('wrong' in h.early!)); assert.equal((await g.run('home', undefined, 2)).early, undefined);
  await assert.rejects(g.run('early', { player: him }, 2), /can’t play yet/); await g.run('early', { player: him }, 1); await again(g); const row = (await g.run('squad', undefined, 1)).find((p) => p.id === him)!; assert.ok(!row.out); assert.equal((await g.run('home', undefined, 1)).early, undefined);
  const t = await g.run('team', {}, 1); if (!t.sheet.xi.includes(him)) { const i = t.sheet.xi.findIndex((id) => squad.find((p) => p.id === id)!.position === row.position), xi = [...t.sheet.xi], out = xi[i < 0 ? 10 : i]!; xi[i < 0 ? 10 : i] = him; await g.run('team.save', { sheet: { ...t.sheet, xi, bench: t.sheet.bench.map((id) => (id === him ? out : id)) } }, 1); }
  await g.matchday(new Set()); const now = (await g.run('squad', undefined, 1)).find((p) => p.id === him)!, mail = (await g.run('home', undefined, 1)).inbox.find((m) => /is hurt again/.test(m.subject)); assert.ok(now.out && now.out.matches >= 1, 'hurt again'); assert.ok(mail, 'and he is told'); g.close();
});
test('January says, July shows, and what the coaches worked on is what the men gained', async () => {
  const g = start('year'); await g.run('training.focus', { job: 'attack', focus: 'pressing' }, 1); const spare = await page(g);
  const { file } = (await g.run('saves', undefined, 1))[0]!, path = join(dir, 'year', file); let round = 1; while (todayOf(2026, round + 1) < '2027-01-04') round++;
  await g.run('close', undefined, 1); playTo(path, round, (f) => [(f.home * 7) % 4, (f.away * 5) % 3]); await g.run('open', { file }, 1);
  for (let i = 0; (await g.run('home', undefined, 1)).date < '2027-01-06'; i++) { assert.ok(i < 20); await g.matchday(new Set([1, 2])); }
  const jan = await page(g), men = jan.coaches.flatMap((c) => c.men); assert.equal(jan.report, 2026); assert.ok(men.filter((m) => m.says !== undefined).length > 15 && men.every((m) => m.found === undefined)); const mail = (await g.run('home', undefined, 1)).inbox.filter((m) => /What your coaches expect/.test(m.subject)); assert.equal(mail.length, 1); assert.equal(mail[0]!.link, 'staff/training'); assert.ok(spare.coaches.length === 4);
  await g.run('close', undefined, 1); playOut(path, '2027-06-28', '', true); await g.run('open', { file }, 1); for (let i = 0; (await g.run('home', undefined, 1)).year === 2026; i++) { assert.ok(i < 40); await g.matchday(new Set([1, 2])); }
  const july = await page(g), found = july.coaches.flatMap((c) => c.men).filter((m) => m.found !== undefined); assert.ok(found.length > 10); assert.ok(july.coaches.some((c) => c.right)); await again(g); assert.deepEqual(await page(g), july); g.close();
});
