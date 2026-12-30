/** Buying: offers and their answers, men without a club, the scouts, and that no money or player is lost on the way. Transfers and Seasons v2, step 3. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import type { Command, Commands } from '../src/protocol.ts';
import { Crew, Game, Refused } from '../src/index.ts';
import { playOut } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-buying-')), crew = new Crew(2), sent = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const leo = { name: 'Leo', g: 'm' as const, face: 1, club: 10 }, refuses = (p: Promise<unknown>, why: RegExp) => assert.rejects(p, (e: Error) => e instanceof Refused && why.test(e.message));
const league = (name: string, seed = name) => { const g = new Game(join(dir, name), crew); g.create('Buying', seed, [leo]); return { g, ask: <K extends Command>(c: K, a?: Commands[K][0]) => g.run(c, a as Commands[K][0], 1) }; };
type Ask = ReturnType<typeof league>['ask'];
const latest = async (ask: Ask) => (await ask('home')).inbox[0]!;
/** Somebody who would come and can be paid */
async function target(ask: Ask): Promise<Commands['deal'][1]> { const m = await ask('money'); for (const p of (await ask('market')).filter((q) => q.club !== undefined && q.club !== 10 && q.price > 2e6 && q.price < m.money / 3).sort((a, b) => b.price - a.price)) { const d = await ask('deal', { player: p.id }); if (d.comes && d.wants < d.wages / 3) return d; } throw new Error('nobody'); }

test('an offer is answered next morning: too little, almost, too small a wage, and then he joins', async () => {
  const { g, ask } = league('offers'), first = await ask('home'); assert.equal(first.date, '2026-07-01'); assert.equal(first.window, true);
  const d = await target(ask), was = await ask('money'), before = await ask('market'), ends = d.ends[2]!, card = await ask('player', { id: d.id }); assert.equal(d.ends.length, 5); assert.equal(d.ends[0], '2027-06-30'); assert.ok(['star', 'starter', 'squad', 'backup', 'not'].includes(d.staff.scout.step));
  await refuses(ask('offer', { player: d.id, fee: was.money + 1, wage: d.wants, ends }), /left for transfers/); await refuses(ask('offer', { player: d.id, fee: d.asks, wage: was.wages, ends }), /left for wages/);
  await refuses(ask('offer', { player: d.id, fee: d.asks, wage: d.wants, ends: '2040-06-30' }), /one to five/); await refuses(ask('offer', { player: d.id, fee: -5, wage: d.wants, ends }), /whole amounts/); await refuses(ask('offer', { player: was.men[0]!.id, fee: 1, wage: 1, ends }), /already plays for you/);
  // the money is set aside, and there again when it is taken back
  const put = await ask('offer', { player: d.id, fee: d.asks, wage: d.wants, ends }); assert.equal(put.open!.fee, d.asks); assert.deepEqual((await ask('money')).aside, { money: d.asks, wages: d.wants, men: 1 }); assert.equal((await ask('home')).waiting, 1);
  await ask('offer.back', { id: put.open!.id }); assert.equal((await ask('money')).aside.money, 0); await refuses(ask('offer.back', { id: put.open!.id }), /answered/);
  const next = async (fee: number, wage: number) => { await ask('offer', { player: d.id, fee, wage, ends }); const days = await ask('continue'); assert.equal(days.length, 1); return latest(ask); };
  assert.match((await next(Math.round(d.asks * 0.5), d.wants)).body, /far too little/); assert.match((await next(Math.round(d.asks * 0.85), d.wants)).body, /They want/); assert.match((await next(d.asks, Math.round(d.wants * 0.8))).body, /agreed, but he wants/);
  assert.equal((await ask('money')).money, was.money, 'no money for a no');
  const joined = await next(d.asks, d.wants); assert.match(joined.subject, /joins us/); assert.equal(joined.link, `player/${d.id}`);
  const now = await ask('money'), his = now.men.find((p) => p.id === d.id)!, after = await ask('market'); assert.equal(now.money, was.money - d.asks); assert.equal(now.bill, was.bill + d.wants); assert.deepEqual([his.wage, his.ends], [d.wants, ends]); assert.equal(now.men.length, 26);
  // his old club has as many men as before, one of them new, and nobody is there twice
  const at = (rows: typeof before) => rows.filter((p) => p.club === d.club).map((p) => p.id); assert.equal(at(after).length, at(before).length); assert.equal(at(after).filter((id) => !at(before).includes(id)).length, 1); assert.equal(new Set(after.map((p) => p.id)).size, after.length); const others = (await ask('news')).filter((t) => t.to !== 10 && t.from !== undefined).length, more = after.length - before.length; assert.ok(more >= 0 && more <= others + 1, `${more} more men, ${others} other deals: a club that sells buys somebody who exists, hardly ever somebody new`);
  const squad = await ask('squad'); assert.equal(new Set(squad.map((p) => p.number)).size, 26); assert.equal((await ask('player', { id: d.id })).look.eye, card.look.eye);
  // closed and opened, all of it is as it was
  const all = async () => sent([await ask('market'), await ask('money'), await ask('deals'), await ask('squad'), await ask('home')]), one = await all(), { file } = (await ask('saves'))[0]!; await ask('close'); await ask('open', { file }); assert.deepEqual(await all(), one);
  assert.ok(!/limits|potential/.test(JSON.stringify([one, await ask('deal', { player: before[3]!.id })])));
  // two bad offers, and the club stops talking
  const e = (await ask('market')).find((p) => p.club === d.club && p.price > 1e5 && p.price < 5e6)!, f = await ask('deal', { player: e.id }); if (f.comes) { await ask('offer', { player: e.id, fee: 1, wage: f.wants, ends }); await ask('continue'); assert.ok((await ask('home')).inbox.slice(0, 4).some((m) => /don’t want to talk/.test(m.body))); assert.match((await ask('deal', { player: e.id })).closed!, /don’t want to talk/); }
  g.close();
});

test('the window stops the days, closes, and men without a club can still sign', async () => {
  const { g, ask } = league('window'), days = await ask('continue'); assert.equal(days.at(-1)!.date, '2026-07-06');
  const d = await ask('deals'), m = await ask('money'); assert.equal(d.window!.to, '2026-08-15'); assert.equal(d.tips.length, 3); assert.equal(new Set(d.tips.map((t) => t.position)).size, 3);
  for (const t of d.tips) { assert.ok(t.price <= m.money); const f = await ask('deal', { player: t.id }); assert.ok(f.comes && f.wants <= f.wages && !f.closed); }
  // somebody may ask about one of his men in between
  while ((await ask('home')).date < '2026-07-13') await ask('continue'); const second = await ask('deals'); assert.ok(second.tips.every((t) => !d.tips.some((q) => q.id === t.id)), 'new names every week'); assert.equal((await ask('home')).inbox.filter((q) => q.sender === 'Scout').length, 1);
  await ask('scouts', { stops: false }); await ask('continue'); assert.equal((await ask('home')).kickoff, true); await ask('quick'); await ask('quick'); await ask('scouts', { stops: true });
  const home = await ask('home'); assert.ok(home.date > '2026-08-14'); while ((await ask('home')).window) await ask((await ask('home')).kickoff ? 'quick' : 'continue');
  const all = await ask('market'), his = all.find((p) => p.club === 20)!, form = await ask('deal', { player: his.id }); assert.match(form.closed!, /1 January/); await refuses(ask('offer', { player: his.id, fee: 1, wage: 1, ends: form.ends[0]! }), /window is closed/);
  const was = (await ask('money')).money - (await ask('books')).reduce((n, r) => n + r.tickets + r.tv + r.sponsors + r.prize - r.wages - r.staff - r.ground, 0); let free = form; for (const p of all.filter((q) => q.club === undefined && !q.abroad).sort((a, b) => b.wants - a.wants)) { free = await ask('deal', { player: p.id }); if (free.comes) break; } assert.ok(free.comes && !free.closed); assert.equal(free.asks, 0);
  const card = await ask('player', { id: free.id }); assert.equal(card.club, undefined); assert.deepEqual([card.money.price, card.money.ends], [0, '']); await refuses(ask('offer', { player: free.id, fee: 5, wage: free.wants, ends: free.ends[1]! }), /no fee/);
  await ask('offer', { player: free.id, fee: 0, wage: free.wants, ends: free.ends[1]! }); await ask((await ask('home')).kickoff ? 'quick' : 'continue'); if ((await ask('home')).waiting) await ask('continue'); assert.match((await latest(ask)).subject, /joins us/); const money = await ask('money'); assert.equal(money.money - (await ask('books')).reduce((n, r) => n + r.tickets + r.tv + r.sponsors + r.prize - r.wages - r.staff - r.ground, 0), was); assert.ok(money.men.some((p) => p.id === free.id)); assert.equal((await ask('market')).find((p) => p.id === free.id)!.club, 10);
  // he plays
  const { sheet } = await ask('team'), man = (await ask('squad')).find((p) => p.id === free.id)!, i = man.position === 'GK' ? 0 : 5, xi = sheet.xi.slice(); xi[i] = man.id; await ask('team.save', { sheet: { ...sheet, xi, bench: sheet.bench.filter((p) => p !== man.id) } }); await ask('quick'); assert.equal((await ask('squad')).find((p) => p.id === man.id)!.apps, man.apps + 1);
  g.close();
});

test('a man bought in January brings his numbers, and the summer after turns with him in it', async () => {
  const { g, ask } = league('january'), { file } = (await ask('saves'))[0]!; await ask('scouts', { stops: false }); await ask('close');
  // half a season written into the save, none of it played
  const path = join(dir, 'january', file), half = new DatabaseSync(path); half.exec("UPDATE fixtures SET home_goals = (id * 7) % 4, away_goals = (id * 5) % 3 WHERE round <= 22; UPDATE season_state SET round = 22; UPDATE humans SET seen = 22; UPDATE save_meta SET game_date = '2027-01-04'");
  const cols = half.prepare("SELECT name FROM pragma_table_info('player_seasons')").all().map((c) => c.name); half.exec(`UPDATE player_seasons SET ${cols.includes('apps') ? "apps = 15, goals = 4, ratings = 105" : "state_json = json_set(state_json, '$.apps', 15, '$.goals', 4, '$.ratings', 105)"}`); half.close();
  await ask('open', { file }); const d = await target(ask); await ask('offer', { player: d.id, fee: d.asks, wage: d.wants, ends: d.ends[0]! }); await ask('continue'); assert.match((await latest(ask)).subject, /joins us/);
  let man = (await ask('squad')).find((p) => p.id === d.id)!; assert.deepEqual([man.apps, man.goals], [15, 4]); assert.deepEqual((await ask('player', { id: d.id })).career.map((c) => [c.club, c.apps, c.goals]), [[d.club, 15, 4]]);
  await ask('close'); playOut(path, '2027-04-27', '', true); await ask('open', { file });
  const old = new Set((await ask('market')).filter((p) => p.club === undefined && !p.abroad).map((p) => p.id)); while ((await ask('home')).date < '2027-07-01') await ask('continue'); const home = await ask('home'); assert.equal(home.date, '2027-07-01'); assert.ok(home.summer);
  const free = (await ask('market')).filter((p) => p.club === undefined && !p.abroad); assert.ok(free.length >= 30); assert.ok(free.every((p) => !old.has(p.id)), 'new ones every summer'); { const n = (await ask('money')).men.length; assert.ok(n >= 20 && n <= 27, `${n} men`); }
  man = (await ask('squad')).find((p) => p.id === d.id)!; if (man) { const c = (await ask('player', { id: d.id })).career.filter((q) => q.year === 2026); assert.deepEqual(c.map((q) => [q.club, q.apps]), [[d.club, 15]]); }
  const one = sent([await ask('market'), await ask('money'), await ask('home')]); await ask('close'); await ask('open', { file }); assert.deepEqual(sent([await ask('market'), await ask('money'), await ask('home')]), one); g.close();
});


test('whoever has just changed clubs stays until that window has closed', async () => {
  const { g, ask } = league('stays'), stays = /only just changed clubs/, d = await target(ask), before = await ask('market');
  await ask('offer', { player: d.id, fee: d.asks, wage: d.wants, ends: d.ends[2]! }); await ask('continue'); assert.match((await latest(ask)).subject, /joins us/);
  // his new manager can't sell him, lend him or let him go
  await refuses(ask('list', { player: d.id, price: 5e6 }), stays); await refuses(ask('lending', { player: d.id, on: true }), stays); await refuses(ask('release', { player: d.id }), stays);
  const k = await ask('keep', { player: d.id }); assert.match(k.sale!, stays); assert.match(k.release.closed!, stays);
  // and whoever his old club got in his place can't be bought from it
  const new_ = (await ask('market')).find((p) => p.club === d.club && !before.some((q) => q.id === p.id && q.club === d.club))!; assert.match((await ask('deal', { player: new_.id })).closed!, stays);
  // nobody asks for him, also after closing and opening
  const { file } = (await ask('saves'))[0]!; await ask('close'); await ask('open', { file }); await refuses(ask('list', { player: d.id, price: 5e6 }), stays);
  while ((await ask('home')).window) { await ask((await ask('home')).kickoff ? 'quick' : 'continue'); assert.ok((await ask('deals')).bids.every((b) => b.player !== d.id)); }
  await ask('list', { player: d.id, price: 5e6 });
  g.close();
});
