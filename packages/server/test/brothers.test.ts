/** Transfers with several managers: secret bids, deals between brothers, what each of them may see, and somebody who isn't there. Transfers and Seasons v2, step 6. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import type { Command, Commands, DealForm } from '../src/protocol.ts';
import { Crew, Game, Refused } from '../src/index.ts';
import { playOut } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-brothers-')), crew = new Crew(2), sent = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const refuses = (p: Promise<unknown>, why: RegExp) => assert.rejects(p, (e: Error) => e instanceof Refused && why.test(e.message));
type Ask = <K extends Command>(c: K, a?: Commands[K][0]) => Promise<Commands[K][1]>;
const league = (name: string) => { const g = new Game(join(dir, name), crew); g.create('Three', name, [{ name: 'Leo', g: 'm', face: 1, club: 10 }, { name: 'Dan', g: 'm', face: 2, club: 9 }, { name: 'Sam', g: 'm', face: 3, club: 11 }], true); const as = (who: number): Ask => (c, a) => g.run(c, a as never, who); return { g, name, all: [as(1), as(2), as(3)] as [Ask, Ask, Ask], day: (away: number[] = []) => g.matchday(new Set(away)) }; };
type League = ReturnType<typeof league>;
const seen = async ({ all }: League) => sent(await Promise.all(all.map(async (ask) => [await ask('market'), await ask('money'), await ask('deals'), await ask('squad'), await ask('home'), await ask('team')])));
/** Loading gives exactly what was there */
const same = async (l: League, sql?: string | ((path: string) => void)) => { const one = await seen(l), { file } = (await l.all[0]('saves'))[0]!; await l.all[0]('close'); if (typeof sql === 'function') sql(join(dir, l.name, file)); else if (sql) { const db = new DatabaseSync(join(dir, l.name, file)); db.exec(sql); db.close(); } await l.all[0]('open', { file }); if (!sql) assert.deepEqual(await seen(l), one); };
const jump = (l: League, date: string, more = '') => same(l, (path) => playOut(path, date, more));
const last = async (ask: Ask, id: number) => (await ask('deals')).offers.find((o) => o.player === id)!;
const forms = (l: League, id: number) => Promise.all(l.all.map((ask) => ask('deal', { player: id })));
/** Somebody at another club whom these managers can all buy */
async function wanted(l: League, who: readonly number[], not: readonly number[] = []): Promise<{ id: number; club: number; of: DealForm[] }> {
  for (const p of (await l.all[0]('market')).filter((q) => q.club !== undefined && ![9, 10, 11].includes(q.club) && q.price > 5e5 && q.price < 4e6 && !not.includes(q.id)).sort((a, b) => a.id - b.id)) { const of = await forms(l, p.id); if (who.every((k) => of[k]!.comes && !of[k]!.closed && of[k]!.wants * 1.5 < of[k]!.wages && of[k]!.asks * 1.6 < of[k]!.money)) return { id: p.id, club: p.club!, of }; }
  throw new Error('nobody can be bought by all of them');
}
/** A man of `from` who would come to `to` */
async function brothers(l: League, from: number, to: number, not: readonly number[] = [], more: (d: DealForm) => boolean = () => true): Promise<DealForm> {
  for (const p of [...(await l.all[from]!('money')).men].sort((a, b) => a.worth - b.worth || a.id - b.id)) { if (p.last || p.worth < 3e5 || p.position === 'GK' || not.includes(p.id)) continue; const d = await l.all[to]!('deal', { player: p.id }); if (d.comes && !d.closed && d.worth! * 1.6 < d.money && d.wants * 1.3 < d.wages && more(d)) return d; }
  throw new Error('nobody would go there');
}
const plain = (d: DealForm, fee: number, wage = d.wants) => ({ player: d.id, fee: Math.round(fee), wage, ends: d.ends[2]! });

test('two want the same man: nobody knows, the best package wins, and then all see the bids', async () => {
  const l = league('secret'), [leo, dan, sam] = l.all; assert.equal((await leo('home')).date, '2026-07-01'); assert.equal((await dan('home')).window, true);
  const { id, of } = await wanted(l, [0, 1]), asks = of[0]!.asks;
  await leo('offer', plain(of[0]!, asks * 1.1)); await dan('offer', plain(of[1]!, asks * 1.5));
  // nothing about it reaches the others, not even that it exists
  for (const ask of [dan, sam]) { const all = JSON.stringify([await ask('deals'), await ask('home'), await ask('market'), await ask('world'), (await ask('deal', { player: id })).open?.fee]); assert.ok(!all.includes(String(Math.round(asks * 1.1))), 'an early bid is secret'); }
  assert.equal((await sam('deals')).offers.length, 0); const was = [(await leo('money')).money, (await dan('money')).money]; await l.day();
  const a = await last(leo, id), b = await last(dan, id); assert.equal(b.state, 'done', b.text); assert.equal(a.state, 'lost', a.text); assert.match(a.text!, /He chose Dan/); assert.match(a.text!, /you /i);
  assert.equal((await leo('money')).money, was[0]); assert.equal((await dan('money')).money, was[1]! - Math.round(asks * 1.5)); assert.ok((await sam('home')).inbox.some((m) => /joins Dan/.test(m.subject) && /Leo .* a month/.test(m.body))); assert.ok((await sam('deals')).done!.some((d) => d.player === id && d.to === 9)); await same(l);
  // a better wage counts too: twelve months of it
  const n = await wanted(l, [0, 2], [id]), more = Math.ceil((n.of[2]!.asks * 0.3) / 12); if (n.of[0]!.wants + more < n.of[0]!.wages) { await sam('offer', plain(n.of[2]!, n.of[2]!.asks)); await leo('offer', plain(n.of[0]!, n.of[0]!.asks, n.of[0]!.wants + more)); while ((await last(sam, n.id)).state === 'open') await l.day(); assert.deepEqual([(await last(leo, n.id)).state, (await last(sam, n.id)).state], ['done', 'lost']); }
  l.g.close();
});

test('a deal between brothers: he names a price, says yes, and nothing one-sided gets through', async () => {
  const l = league('deal'), [leo, dan, sam] = l.all, d = await brothers(l, 1, 0), worth = d.worth!; assert.equal(d.brother, 'Dan');
  await refuses(leo('offer', plain(d, worth * 0.5)), /one-sided/); await refuses(leo('offer', plain(d, worth * 1.8)), /one-sided/); await leo('offer', plain(d, worth * 0.8)); assert.equal((await dan('deals')).bids.length, 0, 'not before the evening'); await l.day();
  const [b] = (await dan('deals')).bids; assert.deepEqual([b!.player, b!.brother, b!.fee, b!.cannot], [d.id, 'Leo', Math.round(worth * 0.8), undefined]); assert.equal((await last(leo, d.id)).state, 'asked'); assert.equal((await dan('home')).bids, 1);
  assert.ok(!JSON.stringify([await sam('deals'), await sam('home')]).includes(`"player":${d.id}`)); await refuses(sam('bid', { id: b!.id, brother: true, answer: 'yes' }), /not open/); await same(l);
  await dan('bid', { id: b!.id, brother: true, answer: Math.round(worth * 1.1) }); assert.equal((await last(leo, d.id)).state, 'price'); assert.equal((await leo('deal', { player: d.id })).asks, Math.round(worth * 1.1));
  await leo('offer', plain(d, worth * 1.1)); await l.day(); const again = (await dan('deals')).bids.find((q) => q.brother)!, was = [await leo('money'), await dan('money')] as const; await dan('bid', { id: again.id, brother: true, answer: 'yes' });
  const now = [await leo('money'), await dan('money')] as const; assert.equal(now[0].money, was[0].money - again.fee); assert.equal(now[1].money, was[1].money + again.fee); assert.deepEqual(now.map((m) => m.men.length), [was[0].men.length + 1, was[1].men.length - 1]); assert.ok((await sam('home')).inbox.some((m) => /joins Leo/.test(m.subject))); await same(l);
  // two ask for the same man: the owner chooses, whoever paid more
  const e = await brothers(l, 1, 0, [d.id], () => true), f = await sam('deal', { player: e.id });
  if (f.comes && !f.closed && f.worth! * 1.2 < f.money && f.wants < f.wages) { await leo('offer', plain(e, e.worth!)); await sam('offer', plain(f, f.worth! * 1.2)); await l.day(); const both = (await dan('deals')).bids.filter((q) => q.brother && q.player === e.id); assert.equal(both.length, 2); await dan('bid', { id: both.find((q) => q.brother === 'Leo')!.id, brother: true, answer: 'yes' }); assert.equal((await last(sam, e.id)).state, 'lost'); assert.match((await last(sam, e.id)).text!, /He chose Leo/); }
  await refuses(dan('protect', { on: false }), /host/); await leo('protect', { on: false }); const c = await brothers(l, 2, 0, [d.id, e.id]); await leo('offer', plain(c, 1)); assert.equal((await last(leo, c.id)).state, 'open'); l.g.close();
});

test('brothers lend and exchange men: one loan between two, and money either way', async () => {
  const l = league('lend'), [leo, dan] = l.all, can = (d: DealForm) => !!d.loan && !d.loan.closed && d.loan.terms[2]!.wage < d.wages, d = await brothers(l, 1, 0, [], can), t = d.loan!.terms[2]!; await refuses(leo('offer', { player: d.id, fee: 1, wage: 0, ends: '', loan: 0.5 }), /one-sided/);
  const e = await brothers(l, 1, 0, [d.id], can), u = e.loan!.terms[2]!; for (const [p, q] of [[d, t], [e, u]] as const) await leo('offer', { player: p.id, fee: q.fee, wage: 0, ends: '', loan: 0.5 }); await l.day(); const bids = (await dan('deals')).bids.filter((b) => b.brother); assert.equal(bids.length, 2); const was = [await leo('money'), await dan('money')] as const;
  await dan('bid', { id: bids.find((b) => b.player === d.id)!.id, brother: true, answer: 'yes' }); const now = [await leo('money'), await dan('money')] as const; assert.equal(now[0].bill, was[0].bill + t.wage); assert.equal(now[1].bill, was[1].bill - t.wage); assert.equal(now[1].money, was[1].money + t.fee); await refuses(dan('bid', { id: bids.find((b) => b.player === e.id)!.id, brother: true, answer: 'yes' }), /any more|loan/); assert.ok((await dan('deals')).loans[0]!.mine); assert.ok(!(await leo('deals')).loans[0]!.mine); await same(l);
  // an exchange: his man for one of ours, and the difference in money
  const s = await brothers(l, 1, 0, [d.id, e.id], (x) => x.swap!.mine.some((m) => m.value && Math.abs(m.value - x.worth!) < 4e6)), m = s.swap!.mine.filter((x) => x.value).sort((a, b) => Math.abs(a.value! - s.worth!) - Math.abs(b.value! - s.worth!))[0]!; await leo('offer', { ...plain(s, s.worth! - m.value!), give: [m.id] }); await l.day(); const b = (await dan('deals')).bids.find((q) => q.player === s.id)!; assert.equal(b.give![0]!.id, m.id);
  const pre = [await leo('money'), await dan('money')] as const, no = b.cannot; if (no) await refuses(dan('bid', { id: b.id, brother: true, answer: 'yes' }), /./); else { await dan('bid', { id: b.id, brother: true, answer: 'yes' }); const post = [await leo('money'), await dan('money')] as const; assert.equal(post[0].money + post[1].money, pre[0].money + pre[1].money); assert.ok(post[1].men.some((x) => x.id === m.id) && post[0].men.some((x) => x.id === s.id)); assert.deepEqual(post.map((x) => x.men.length), pre.map((x) => x.men.length)); await same(l); }
  assert.equal(no, undefined, no); await jump(l, '2027-06-29'); while ((await leo('home')).date < '2027-07-01') await l.day(); assert.ok((await dan('squad')).some((p) => p.id === d.id) || !(await dan('market')).some((p) => p.id === d.id), 'home again'); assert.equal((await leo('deals')).loans.length, 0); await same(l); l.g.close();
});

test('a clause works between brothers, but not while he is away, and his contracts go on', async () => {
  const l = league('clause'), [leo, dan] = l.all, d = await brothers(l, 1, 0, [], (x) => x.worth! < 4e6), db = (sql: string) => same(l, sql), clause = Math.round(d.worth! * 2);
  await db(`UPDATE contracts SET clause = ${clause} WHERE player_id = ${d.id}`); const x = await leo('deal', { player: d.id }); assert.equal(x.pays, clause); await leo('offer', plain(x, clause)); await l.day([2]); await l.day([2]); assert.equal((await last(leo, d.id)).state, 'open', 'it waits while he is away'); assert.ok(!(await dan('deals')).bids.some((q) => q.brother));
  await l.day(); const b = (await dan('deals')).bids.find((q) => q.brother); assert.deepEqual([b!.kind, b!.brother], ['clause', 'Leo']); await refuses(dan('bid', { id: b!.id, brother: true, answer: 'no' }), /can’t answer/);
  // a better contract today, and he stays
  const k = await dan('keep', { player: d.id }); assert.equal(k.closed, undefined); assert.equal(k.offer!.brother, 'Leo'); await dan('renew', { player: d.id, wage: k.wantsWithout, ends: k.options.at(-1)!, clause: false }); assert.equal((await last(leo, d.id)).state, 'wage'); assert.ok((await leo('home')).inbox.some((m) => /stays with Dan/.test(m.subject)));
  const e = await brothers(l, 1, 0, [d.id], (q) => q.worth! < 15e6), pays = Math.round(e.worth! * 2); await db(`UPDATE contracts SET clause = ${pays} WHERE player_id = ${e.id}`); await leo('offer', plain(await leo('deal', { player: e.id }), pays)); await l.day(); for (let i = 0; i < 6 && (await last(leo, e.id)).state === 'asked'; i++) await l.day(); assert.equal((await last(leo, e.id)).state, 'done', (await last(leo, e.id)).text); assert.ok((await dan('home')).inbox.some((m) => /has left/.test(m.subject))); await same(l);
  const ends = (await dan('money')).men.filter((p) => p.last).map((p) => p.id); assert.ok(ends.length); await jump(l, '2027-06-28', "DELETE FROM bids; UPDATE contracts SET next_json = NULL;"); while ((await leo('home')).date < '2027-07-01') await l.day([2]); const men = (await dan('money')).men, still = (await leo('market')).map((p) => p.id); for (const id of ends) if (still.includes(id)) assert.equal(men.find((p) => p.id === id)?.ends, '2028-06-30'); assert.ok((await dan('home')).inbox.some((m) => /on for a year/.test(m.subject))); await same(l); l.g.close();
});

test('deadline day together: five rounds, and what is open at 23:00 is gone', async () => {
  const l = league('late'), [leo, dan] = l.all, d = await brothers(l, 1, 0); await same(l, "UPDATE save_meta SET game_date = '2026-08-14'; UPDATE fixtures SET home_goals = 1, away_goals = 0 WHERE round <= 0"); while ((await leo('home')).date < '2026-08-15') await l.day();
  while (!(await leo('home')).hour) await l.day(); await leo('offer', plain(d, d.worth!)); const hours: string[] = []; for (let i = 0; i < 12; i++) { const { hour } = await leo('home'); if (!hour) break; if (hour !== hours.at(-1)) hours.push(hour); await l.day(); } assert.deepEqual(hours, ['19:00', '20:00', '21:00', '22:00', '23:00']); assert.ok(['gone', 'asked'].includes((await last(leo, d.id)).state)); await l.day(); assert.equal((await last(leo, d.id)).state, 'gone'); assert.equal((await dan('home')).window, false); assert.equal((await leo('money')).aside.money, 0); await same(l); l.g.close();
});

test('no presents by a detour: nobody is let go for a brother, and nobody goes to and fro', async () => {
  const l = league('detour'), [leo, dan, sam] = l.all, k = (await dan('money')).men.filter((m) => m.position !== 'GK' && !m.last).sort((a, b) => a.wage - b.wage)[0]!; await dan('release', { player: k.id });
  await refuses(leo('offer', { player: k.id, fee: 0, wage: 1e5, ends: '2028-06-30' }), /Dan let him go/); assert.ok(!/let him go/.test((await dan('deal', { player: k.id })).closed ?? '')); await same(l); assert.match((await sam('deal', { player: k.id })).closed!, /Dan let him go/);
  const d = await brothers(l, 1, 0); await leo('offer', plain(d, d.worth! * 0.7)); await l.day(); await dan('bid', { id: (await dan('deals')).bids.find((b) => b.brother)!.id, brother: true, answer: 'yes' }); assert.equal((await last(leo, d.id)).state, 'done');
  await refuses(dan('offer', plain(d, d.worth!)), /only just got him from you/); assert.ok(!(await dan('deal', { player: (await leo('money')).men.find((m) => m.id !== d.id && !m.last && m.position !== 'GK')!.id })).swap?.also.some((m) => m.id === d.id)); assert.match((await sam('deal', { player: d.id })).closed!, /only just changed clubs/); await same(l);
  await leo('protect', { on: false }); assert.ok(!/only just got him/.test((await dan('deal', { player: d.id })).closed ?? '')); assert.ok(!/let him go/.test((await leo('deal', { player: k.id })).closed ?? '')); l.g.close();
});
