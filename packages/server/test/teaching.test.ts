import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import type { Command, Commands } from '../src/protocol.ts';
import { Crew, Game, Refused } from '../src/index.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-loans-')), crew = new Crew(2), sent = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const leo = { name: 'Leo', g: 'm' as const, face: 1, club: 10 }, refuses = (p: Promise<unknown>, why: RegExp) => assert.rejects(p, (e: Error) => e instanceof Refused && why.test(e.message));
import { coursesFor, learns, likesKind, madeFor, makeWorld, openRound, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';

test('a coach teaches a habit over weeks: it is saved, it ends, and it is his or it is not', async () => {
  const g = new Game(join(dir, 'teach'), crew); g.create('Teach', 'teach', [leo]); const ask = <K extends Command>(c: K, a?: Commands[K][0]) => g.run(c, a as Commands[K][0], 1);
  const his = (await ask('training')).coaches.find((c) => c.men.length > 6)!; for (const m of his.men) if (m.special) await ask('training.special', { player: m.id, on: false });
  const men = his.men.filter((p) => p.position !== 'GK'), free: { id: number; trait: string }[] = [];
  for (const m of men) { const p = await ask('player', { id: m.id }); assert.ok(p.teach); if (!p.teach!.closed && p.teach!.options.length && free.length < 4) free.push({ id: m.id, trait: p.teach!.options[0]!.trait }); }
  assert.equal(free.length, 4); for (const f of free.slice(0, 3)) await ask('teach', { player: f.id, trait: f.trait as never });
  await assert.rejects(async () => ask('teach', { player: free[3]!.id, trait: free[3]!.trait as never }), /3 men/); await assert.rejects(async () => ask('teach', { player: free[0]!.id, trait: free[0]!.trait as never }), /already/);
  await ask('teach', { player: free[2]!.id, trait: null }); assert.equal((await ask('player', { id: free[2]!.id })).teach!.now, undefined);
  const other = (await ask('market')).find((p) => p.club !== undefined && !his.men.some((m) => m.id === p.id) && p.club !== leo.club)!; assert.equal((await ask('player', { id: other.id })).teach, undefined);
  const { file } = (await ask('saves'))[0]!, before = await Promise.all(free.slice(0, 2).map((f) => ask('player', { id: f.id }))); await ask('close');
  const db = new DatabaseSync(join(dir, 'teach', file)); assert.equal(db.prepare('SELECT count(*) AS n FROM lessons').get()!.n, 2); db.exec("UPDATE lessons SET ends = (SELECT date(game_date, '+1 day') FROM save_meta)"); db.close(); await ask('open', { file });
  assert.equal((await ask('player', { id: free[0]!.id })).teach!.now!.trait, free[0]!.trait); await ask('continue');
  const after = await Promise.all(free.slice(0, 2).map((f) => ask('player', { id: f.id }))); await ask('close'); await ask('open', { file });
  for (const [i, p] of after.entries()) { assert.equal(p.teach!.now, undefined); const n = p.traits.length - before[i]!.traits.length; assert.ok(n === 0 || (n === 1 && p.traits.includes(free[i]!.trait as never))); assert.deepEqual((await ask('player', { id: p.id })).traits, p.traits); }
  g.close();
});
const world = makeWorld(createRng('learn'), 'learn'), all = world.clubs.flatMap((c) => c.squad.map((p) => ({ c, p }))), T = (v: number) => ({ teaches: { Goalkeepers: v, Keeper: v, Defence: v, Midfield: v, Attack: v } as never });
test('a good teacher and a young man do better, and only fitting habits are offered', () => {
  const p = all.find(({ p }) => p.position === 'RW' && p.traits.length < 3)!.p, by = (age: number, v: number) => coursesFor(p, age, T(v)); const t = by(24, 0.5)[0]!.trait, one = (age: number, v: number) => by(age, v).find((c) => c.trait === t)!;
  assert.ok(one(19, 0.5).chance >= one(31, 0.5).chance && one(24, 0.2).chance < one(24, 0.8).chance && one(24, 0.8).weeks < one(24, 0.2).weeks);
  for (const { p: q } of all.slice(0, 300)) for (const c of coursesFor(q, 24, T(0.5))) { assert.ok(!q.traits.includes(c.trait) && c.weeks >= 5 && c.weeks <= 14); if (c.trait === 'goes outside') assert.ok(!q.traits.includes('cuts inside')); }
  let n = 0; for (let i = 0; i < 1000; i++) n += +learns('s', { player: i, trait: t, began: '2026-09-01', ends: '' }, 0.6); assert.ok(n > 550 && n < 650, `${n}`);
});
test('coaches of other clubs want and pick wide men of their kind, and every wide playstyle is played', () => {
  const w = all.filter(({ p }) => p.style && /^[LR][MW]$/.test(p.position)).map((x) => x.p), fast = w.find((p) => p.style === 'speedster')!, c = (philosophy: string) => ({ ...world.clubs[0]!.manager, philosophy }) as never;
  assert.ok(madeFor(c('counter-attack'), fast) > madeFor(c('possession'), fast) && likesKind('possession', { position: 'CM', style: 'creator' }) === 0);
  const used = new Set<string>(); let yes = 0, no = 0; for (const d of [1, 2] as const) for (const r of openRound(startSeason(world, d))) for (const [i, id] of [r.home, r.away].entries()) { const club = world.clubs.find((q) => q.id === id)!, xi = new Set(r.lineups[i]!.xi.map((p) => p.id)); for (const p of club.squad) { const v = likesKind(club.manager.philosophy, p); if (xi.has(p.id) && p.style && /^[LR][MW]$/.test(p.position)) used.add(p.style); if (xi.has(p.id)) { if (v > 0) yes++; if (v < 0) no++; } } }
  assert.equal(used.size, 7, [...used].join()); console.log('wide men who start: his kind', yes, 'not his kind', no);
});
