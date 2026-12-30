/** Selling and keeping: offers for his men, new contracts, clauses, letting go, deadline day, and who leaves in summer. Transfers and Seasons v2, step 4. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import type { Command, Commands } from '../src/protocol.ts';
import { Crew, Game, Refused } from '../src/index.ts';
import { playOut } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-selling-')), crew = new Crew(2), sent = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const leo = { name: 'Leo', g: 'm' as const, face: 1, club: 10 }, refuses = (p: Promise<unknown>, why: RegExp) => assert.rejects(p, (e: Error) => e instanceof Refused && why.test(e.message));
const league = (name: string, make = true) => { const g = new Game(join(dir, name), crew); if (make) g.create('Selling', name, [leo]); return { g, ask: <K extends Command>(c: K, a?: Commands[K][0]) => g.run(c, a as Commands[K][0], 1) }; };
type Ask = ReturnType<typeof league>['ask'];
const all = async (ask: Ask) => sent([await ask('market'), await ask('money'), await ask('deals'), await ask('squad'), await ask('home'), await ask('team')]);
/** Closed and opened, everything is as it was */
const same = async (ask: Ask) => { const one = await all(ask), { file } = (await ask('saves'))[0]!; await ask('close'); await ask('open', { file }); assert.deepEqual(await all(ask), one); return file; };

test('men on the list are asked for, and he says yes, no, or names a price', async () => {
  const { g, ask } = league('list'), was = await ask('money'), men = [...was.men].filter((p) => p.position !== 'GK').sort((a, b) => b.worth - a.worth);
  await refuses(ask('list', { player: 1, price: 5 }), /doesn’t play for you/); await refuses(ask('list', { player: men[0]!.id, price: -1 }), /price/);
  for (const p of men.slice(0, 8)) await ask('list', { player: p.id, price: Math.round(p.worth * 0.9) }); await ask('list', { player: men[7]!.id, price: null }); assert.equal((await ask('deals')).listed.length, 7);
  let yes = false, no = false, named = 0, sold = 0;
  for (let i = 0; i < 40 && (await ask('home')).date < '2026-08-10' && !(yes && no && named); i++) {
    await ask('continue'); if ((await ask('home')).kickoff) break;
    for (const b of (await ask('deals')).bids.filter((q) => q.state === 'open')) {
      const now = await ask('money'), his = now.men.find((p) => p.id === b.player)!; assert.ok(b.fee <= his.worth * 1.05, 'never more than he is worth'); assert.notEqual(b.club, 10);
      if (!yes) { const said = await ask('bid', { id: b.id, answer: 'yes' }); assert.match(said.text, /joins/); const then = await ask('money'); assert.equal(then.money, now.money + b.fee); assert.equal(then.men.length, now.men.length - 1); assert.equal((await ask('market')).find((p) => p.id === b.player)!.club, b.club); assert.ok(!JSON.stringify((await ask('team')).sheet).includes(`${b.player},`)); await refuses(ask('bid', { id: b.id, answer: 'yes' }), /not open/); assert.match((await ask('deal', { player: b.player })).closed!, /only just/); yes = true; sold++; }
      else if (!named) { await ask('bid', { id: b.id, answer: b.fee + 1 }); named = b.id; } else if (!no) { await ask('bid', { id: b.id, answer: 'no' }); no = true; }
    }
  }
  assert.ok(yes && named, 'offers came'); if (!(await ask('home')).kickoff) await ask('continue'); assert.notEqual((await ask('deals')).bids.find((b) => b.id === named)!.state, 'named');
  assert.equal(sold, 1); await same(ask); const rows = await ask('market'); assert.equal(new Set(rows.map((p) => p.id)).size, rows.length); g.close();
});

test('a new contract: what he wants, three refusals, a clause, and letting somebody go', async () => {
  const { g, ask } = league('keep'), m = await ask('money'), last = m.men.filter((p) => p.last), long = m.men.find((p) => p.ends > '2028-07')!; assert.ok(last.length >= 1 && last.length <= 3); assert.ok(m.men.every((p) => !p.clause));
  assert.match((await ask('keep', { player: long.id })).closed!, /18 months/); const p = last[0]!, k = await ask('keep', { player: p.id }); assert.equal(k.closed, undefined); assert.equal(k.last, true); assert.ok(k.wantsWithout >= k.wantsWith && k.clauseAt >= k.worth);
  const ends = k.options[1]!; for (let i = 0; i < 3; i++) assert.equal((await ask('renew', { player: p.id, wage: Math.round(k.wantsWith / 2), ends, clause: false })).signed, false); assert.match((await ask('keep', { player: p.id })).closed!, /three times/); await refuses(ask('renew', { player: p.id, wage: k.wantsWithout, ends, clause: false }), /three times/);
  const men = (await ask('money')).men, q = last[1] ?? men.find((r) => r.ends < '2028-01' && r.id !== p.id);
  if (q) { const f = await ask('keep', { player: q.id }), said = await ask('renew', { player: q.id, wage: f.wantsWith, ends: f.options.at(-1)!, clause: true }); assert.equal(said.signed, true); const now = (await ask('money')).men.find((r) => r.id === q.id)!; assert.deepEqual([now.wage, now.ends, now.clause], [f.wantsWith, f.options.at(-1), f.clauseAt]); assert.equal((await ask('player', { id: q.id })).money.clause, f.clauseAt); }
  const out = await ask('keep', { player: long.id }), before = await ask('money'); await ask('release', { player: long.id }); const then = await ask('money'); assert.equal(then.money, before.money - out.release.cost); assert.equal((await ask('market')).find((r) => r.id === long.id)!.club, undefined);
  // some of the best elsewhere have a clause: paying it is enough
  let tried = false; for (const r of (await ask('market')).filter((r) => r.club !== undefined && r.club !== 10)) { const card = r.price < then.money && r.price > 5e5 ? await ask('player', { id: r.id }) : undefined; if (!card?.money.clause) continue; const d = await ask('deal', { player: r.id }); if (!d.comes || d.closed || d.wants > d.wages || card.money.clause > d.money) continue; assert.ok(d.asks <= card.money.clause); await ask('offer', { player: r.id, fee: card.money.clause, wage: d.wants, ends: d.ends[1]! }); await ask('continue'); assert.equal((await ask('deals')).offers[0]!.state, 'done'); tried = true; break; }
  assert.ok(tried, 'somebody with a clause could be had');
  await same(ask); g.close();
});

test('deadline day has five rounds, and nothing is open after the last', async () => {
  const { g, ask } = league('deadline'), file = (await ask('saves'))[0]!.file; g.close();
  const db = new DatabaseSync(join(dir, 'deadline', file)); db.exec("UPDATE save_meta SET game_date = '2026-08-14'"); db.close();
  const two = league('deadline', false); await two.ask('open', { file }); const go = two.ask; let h = await go('home');
  while (h.date < '2026-08-15') { await go(h.kickoff ? 'quick' : 'continue'); h = await go('home'); }
  assert.equal(h.date, '2026-08-15'); assert.ok(h.window); const hours: string[] = [], m = await go('money'); let offered = 0;
  for (const p of m.men.slice(0, 10)) if (p.position !== 'GK') await go('list', { player: p.id, price: Math.max(1, Math.round(p.worth * 0.5)) });
  for (let i = 0; i < 12 && h.hour; i++) {
    if (h.kickoff) { await go('quick'); h = await go('home'); continue; }
    if (!offered) for (const p of (await go('market')).filter((q) => q.club !== undefined && q.club !== 10 && q.price > 1e6 && q.price < m.money / 4)) { const d = await go('deal', { player: p.id }); if (d.comes && !d.closed && d.wants < d.wages) { await go('offer', { player: p.id, fee: d.asks, wage: d.wantsWith > d.wants ? d.wantsWith : d.wants, ends: d.ends[2]! }); offered = p.id; break; } }
    hours.push(h.hour); await go('continue'); h = await go('home'); assert.equal(h.waiting, 0, 'answered in the round');
  }
  assert.deepEqual(hours.at(-1), '23:00'); assert.ok(hours.length >= 4, hours.join()); assert.equal(h.date, '2026-08-15'); assert.equal(h.window, false); const d = await go('deals'); assert.equal(d.offers[0]!.state, 'done'); assert.ok(d.bids.length > 0, 'somebody asked'); assert.ok(d.bids.every((b) => b.state !== 'open' && b.state !== 'named'));
  await same(go); two.g.close();
});

test('January to July: contracts end, men agree to move, and the club can still play', async () => {
  const { g, ask } = league('years'), file = (await ask('saves'))[0]!.file; g.close();
  // nearly everybody is in his last year, as if nobody had cared
  playOut(join(dir, 'years', file), '2026-12-31', "UPDATE contracts SET ends = '2027-06-30' WHERE club_id = 10 AND player_id % 5 > 0");
  const two = league('years', false), go = two.ask; await two.ask('open', { file }); const before = await go('money'), ending = before.men.filter((p) => p.last); assert.ok(ending.length > 12);
  await go('continue'); assert.equal((await go('home')).date, '2027-01-01'); assert.ok((await go('home')).inbox.some((q) => /contracts end/.test(q.subject)));
  // one he would like, whose own club has not renewed him
  let mine = 0; for (const p of (await go('market')).filter((q) => q.club !== undefined && q.club !== 10 && q.age < 29).sort((a, b) => b.price - a.price)) { if ((await go('player', { id: p.id })).money.ends !== '2027-06-30') continue; const d = await go('deal', { player: p.id }); if (!d.summer || !d.comes || d.closed || d.wants > d.summer.wages) continue; await go('offer', { player: p.id, fee: 0, wage: d.wants, ends: d.summer.ends[1]!, summer: true }); mine = p.id; break; }
  assert.ok(mine, 'somebody is free in summer'); await go('continue'); assert.equal((await go('deals')).offers[0]!.state, 'summer'); assert.notEqual((await go('market')).find((p) => p.id === mine)!.club, 10);
  // one of his own is asked, and stays because he gets more
  let stays = 0, leaves = 0; const seen = new Set<string>();
  for (let i = 0; i < 80 && (await go('home')).date < '2027-07-01'; i++) {
    for (const b of (await go('deals')).bids.filter((q) => q.state === 'open')) { seen.add(b.kind); if (b.kind !== 'free') continue; await refuses(go('bid', { id: b.id, answer: 'no' }), /can’t answer/); if (stays) { leaves ||= b.player; continue; } const k = await go('keep', { player: b.player }); assert.equal((await go('renew', { player: b.player, wage: k.wantsWithout, ends: k.options[1]!, clause: false })).signed, true); stays = b.player; }
    await go('continue');
  }
  assert.ok(stays && leaves, 'others asked'); const home = await go('home'), now = await go('money'), s = home.summer!, ids = new Set(now.men.map((p) => p.id)); assert.equal(home.date, '2027-07-01');
  assert.ok(ids.has(mine), `he has come ${JSON.stringify([(await go('deals')).offers[0], (await go('market')).find((p) => p.id === mine)])}`); assert.ok(ids.has(stays)); assert.ok(!ids.has(leaves)); assert.ok(s.joined!.some((p) => p.id === mine)); assert.ok(s.went!.some((p) => p.id === leaves && p.club !== undefined)); assert.ok(s.went!.some((p) => p.club === undefined));
  assert.ok(now.men.length >= 20 && now.men.length <= 30); assert.ok(now.men.filter((p) => p.position === 'GK').length >= 2); assert.ok(now.men.every((p) => p.ends > '2027-07')); assert.equal(home.problems.length, 0);
  const rows = await go('market'); assert.equal(new Set(rows.map((p) => p.id)).size, rows.length); for (let c = 1; c <= 32; c++) { const n = rows.filter((p) => p.club === c).length; assert.ok(n >= 20 && n <= 31, `club ${c} has ${n}`); }
  assert.equal((await go('squad')).length, new Set((await go('squad')).map((p) => p.number)).size); assert.ok(!/limits|potential/.test(JSON.stringify([s, now, await go('deals'), await go('keep', { player: stays })])));
  await same(go); two.g.close();
});

test('a club that has spent its money goes away, and a new man never gets the number of another', async () => {
  const g = new Game(join(dir, 'spent'), crew), ask = <K extends Command>(c: K, a?: Commands[K][0]): Promise<Commands[K][1]> => g.run(c, a as never), change = async (sql: string) => { const { file } = (await ask('saves'))[0]!; await ask('close'); const db = new DatabaseSync(join(dir, 'spent', file)); db.exec(sql); db.close(); await ask('open', { file }); };
  g.create('Spent', 'spent', [leo]); for (const p of [...(await ask('money')).men].sort((a, b) => a.worth - b.worth)) await ask('list', { player: p.id, price: Math.max(1000, Math.round(p.worth * 0.8)) }).catch(() => undefined);
  let b = (await ask('deals')).bids.find((q) => q.state === 'open' && q.fee > 1000); for (let i = 0; i < 30 && !b; i++) { await g.matchday(new Set()); b = (await ask('deals')).bids.find((q) => q.state === 'open' && q.fee > 1000 && q.kind !== 'loan'); } assert.ok(b);
  await change(`UPDATE budgets SET money = ${b.fee - 1} WHERE club_id = ${b.club}`); const was = (await ask('money')).money; assert.match((await ask('bid', { id: b.id, answer: 'yes' })).text, /spent their money/); assert.equal((await ask('money')).money, was); assert.equal((await ask('deals')).bids.find((q) => q.id === b.id)!.state, 'gone'); assert.ok((await ask('squad')).some((p) => p.id === b.player));
  // he buys a man from Division 2, and nobody on any market is young enough to take his place, so the club gets a new one.
  const nobody = "UPDATE players SET born = '1990' || substr(born, 5) WHERE id IN (SELECT player_id FROM free_agents)"; await change(nobody);
  // That one comes to him too, and is let go. Then somebody else is bought.
  const buy = async (not: number[]) => { for (const p of (await ask('market')).filter((q) => q.club !== undefined && q.club > 16 && q.club <= 32 && q.price < 1.5e6 && q.price > 2e5 && !not.includes(q.id)).sort((x, y) => x.id - y.id)) { const d = await ask('deal', { player: p.id }); if (!d.comes || d.closed || d.wants > d.wages || d.asks * 1.1 > d.money) continue; await ask('offer', { player: p.id, fee: Math.round(d.asks * 1.1), wage: d.wants, ends: d.ends[2]! }); for (let i = 0; i < 12 && (await ask('deals')).offers.find((o) => o.player === p.id)!.state === 'open'; i++) await g.matchday(new Set()); if ((await ask('deals')).offers.find((o) => o.player === p.id)!.state === 'done') return p.id; } throw new Error('nobody came'); };
  const first = await buy([]), newest = Math.max(...(await ask('market')).map((p) => p.id).filter((i) => i >= 800_000 && i < 900_000)); assert.ok(newest > 800_000); await change(`UPDATE contracts SET club_id = 10, wage = 1000 WHERE player_id = ${newest}; UPDATE player_seasons SET season_id = (SELECT season_id FROM player_seasons WHERE player_id = ${(await ask('money')).men[0]!.id} ORDER BY season_id DESC LIMIT 1) WHERE player_id = ${newest}; UPDATE save_meta SET settings_json = json_remove(settings_json, '$.arrived."${newest}"')`);
  await ask('release', { player: newest }); await change(nobody); await buy([first, newest]); const all = (await ask('market')).map((p) => p.id); assert.equal(new Set(all).size, all.length); assert.ok(all.includes(newest)); assert.ok(all.includes(newest + 1)); g.close();
});
