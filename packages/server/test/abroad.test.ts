/** Buying from the world market, the scouts abroad, its renewal, and where computer clubs find a man for one they sold. The Crown (v2), step 7. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import { WORLD_MARKET } from '@bl/engine';
import type { Command, Commands } from '../src/protocol.ts';
import { Crew, Game, Refused } from '../src/index.ts';
import { playOut } from './playout.ts';

const MEN = Object.values(WORLD_MARKET.men).reduce((a, n) => a + n, 0);
const dir = mkdtempSync(join(tmpdir(), 'bl-foreign-')), crew = new Crew(2), sent = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const refuses = (p: Promise<unknown>, why: RegExp) => assert.rejects(p, (e: Error) => e instanceof Refused && why.test(e.message));
const league = (name: string) => { const g = new Game(join(dir, name), crew); g.create('Abroad', name, [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); return { g, ask: <K extends Command>(c: K, a?: Commands[K][0]) => g.run(c, a as Commands[K][0], 1) }; };
const isAbroad = (id: number) => id >= 500_000 && id < 600_000;

test('a talent from abroad: a price, an answer from his club, and he joins; the save keeps all of it', async () => {
  const { g, ask } = league('talent'), rows = await ask('market'), world = rows.filter((p) => p.abroad), m = await ask('money'); assert.equal(world.length, MEN); assert.ok(world.every((p) => p.club === undefined && p.price > 0 && p.asked && p.ends));
  let d: Commands['deal'][1] | undefined; for (const p of world.filter((q) => q.age <= 21 && q.price > 3e5 && q.price < m.money / 4).sort((a, b) => b.price - a.price)) { const x = await ask('deal', { player: p.id }); if (x.comes && x.wants < x.wages / 4) { d = x; break; } } assert.ok(d);
  assert.ok(d.abroad && d.club === undefined && !d.loan && !d.swap && !d.summer); const card = await ask('player', { id: d.id }); assert.equal(card.abroad, d.abroad); assert.equal(card.habits, false, 'nobody has seen him'); assert.ok(card.money.why.some((w) => /Nobody can say for sure/.test(w)));
  const put = (fee: number) => ask('offer', { player: d.id, fee, wage: d.wants, ends: d.ends[3]! }), next = async () => { await ask('continue'); return (await ask('home')).inbox.find((q) => q.subject.startsWith(d.name))!; };
  await put(Math.round(d.asks * 0.85)); const no = await next(); assert.match(no.body, /^His club turned down .+ They want /); await put(d.asks); const yes = await next(); assert.match(yes.subject, /joins us/); assert.match(yes.body, /^He cost /);
  const now = await ask('money'); assert.equal(now.money, m.money - d.asks); const his = (await ask('squad')).find((p) => p.id === d.id)!; assert.ok(his); assert.equal((await ask('market')).find((p) => p.id === d.id)!.abroad, undefined); const news = (await ask('news')).find((t) => t.player === d.id)!; assert.deepEqual([news.from, news.fee, news.to], [undefined, d.asks, 10]);
  const all = async () => sent([await ask('market'), await ask('money'), await ask('deals'), await ask('squad'), await ask('news')]), one = await all(), { file } = (await ask('saves'))[0]!; await ask('close'); await ask('open', { file }); assert.deepEqual(await all(), one); g.close();
});
test('the Monday names are the ones on the briefs, also abroad, and a man there can be followed', async () => {
  const { g, ask } = league('scouts'); await ask('brief', { briefs: [{ at: 'any', where: 'abroad' }] }); while ((await ask('home')).date < '2026-07-06') await ask('continue');
  const tips = (await ask('deals')).tips; assert.ok(tips.length > 0 && tips.every((t) => t.abroad), JSON.stringify(tips.map((t) => t.why)));
  const listed = (await ask('brief')).briefs.flatMap((b) => [...b.men, ...b.heard].map((m) => m.id)); assert.ok(tips.every((t) => listed.includes(t.id)), 'a name that comes on Monday is on a brief');
  const id = tips[0]!.id; await ask('follow', { player: id, on: true }); assert.ok((await ask('player', { id })).follow!.on); g.close();
});
test('clubs that sell buy somebody who exists, nobody is there twice, and the market stays full', async () => {
  const { g, ask } = league('chain'), before = new Set((await ask('market')).map((p) => p.id)), { file } = (await ask('saves'))[0]!; while ((await ask('home')).window) await g.matchday(new Set());
  const news = await ask('news'), rows = await ask('market'), came = news.filter((t) => isAbroad(t.player)), fresh = rows.filter((p) => !before.has(p.id)); console.log({ moves: news.length, abroad: came.length, onNoList: fresh.length }); assert.ok(came.length >= 8 && came.length <= 60); assert.ok(fresh.length <= news.length / 8, 'hardly anybody out of thin air'); assert.equal(new Set(rows.map((p) => p.id)).size, rows.length);
  assert.ok(news.some((t) => isAbroad(t.player) && t.to <= 16) && news.some((t) => isAbroad(t.player) && t.to > 16)); for (const c of await ask('world')) { const n = rows.filter((p) => p.club === c.id).length; assert.ok(n >= 18 && n <= 30, `${c.name} ${n}`); }
  // whoever is left is there until January, and then many are new
  await refuses(ask('offer', { player: rows.find((p) => p.abroad)!.id, fee: 1, wage: 1, ends: '2027-06-30' }), /window is closed/);
  await ask('close'); const path = join(dir, 'chain', file); playOut(path, '2026-12-31', '', true); await ask('open', { file }); const was = rows.filter((p) => p.abroad).map((p) => p.id); await ask('scouts', { stops: true }); await ask('continue');
  const home = await ask('home'); assert.equal(home.date, '2027-01-01'); const jan = (await ask('market')).filter((p) => p.abroad), stay = jan.filter((p) => was.includes(p.id)).length; assert.ok(jan.length >= 185 && stay > 60 && stay < was.length * 0.8, `${jan.length}, ${stay} stayed`); assert.ok(home.inbox.some((m) => m.sender === 'Scout' && /new men on the world market/.test(m.body)));
  const one = sent(await ask('market')); await ask('close'); await ask('open', { file }); assert.deepEqual(sent(await ask('market')), one);
  // and in July everybody is a year older
  await ask('close'); playOut(path, '2027-06-28', '', true); await ask('open', { file }); const ages = new Map((await ask('market')).filter((p) => p.abroad).map((p) => [p.id, p.age])); await ask('scouts', { stops: false }); while ((await ask('home')).date < '2027-07-01') await ask('continue');
  const july = (await ask('market')).filter((p) => p.abroad), old = july.filter((p) => ages.has(p.id)); assert.ok(july.length >= 209 && old.length > 30 && old.length < 130, `${july.length}, ${old.length}`); assert.ok(old.every((p) => p.age === ages.get(p.id)! + 1)); const two = sent(await ask('market')); await ask('close'); await ask('open', { file }); assert.deepEqual(sent(await ask('market')), two); g.close();
});
test('a league from before there was a world market gets one when it is opened', async () => {
  const { g, ask } = league('older'), home = (await ask('market')).filter((p) => !p.abroad), { file } = (await ask('saves'))[0]!; await ask('close');
  const db = new DatabaseSync(join(dir, 'older', file)); db.exec('PRAGMA foreign_keys = OFF; DELETE FROM free_agents WHERE player_id BETWEEN 500000 AND 599999; DELETE FROM player_positions WHERE player_id BETWEEN 500000 AND 599999; DELETE FROM players WHERE id BETWEEN 500000 AND 599999'); db.close();
  await ask('open', { file }); const rows = await ask('market'); assert.equal(rows.filter((p) => p.abroad).length, MEN); assert.deepEqual(sent(rows.filter((p) => !p.abroad)), sent(home), 'nobody else changes'); g.close();
});
