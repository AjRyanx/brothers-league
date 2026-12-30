/** Loans and swaps: borrowing, lending, calling back, going home in summer, and men in exchange. Transfers and Seasons v2, step 5. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import type { Command, Commands } from '../src/protocol.ts';
import { Crew, Game, Refused } from '../src/index.ts';
import { playOut } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-loans-')), crew = new Crew(2), sent = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const leo = { name: 'Leo', g: 'm' as const, face: 1, club: 10 }, refuses = (p: Promise<unknown>, why: RegExp) => assert.rejects(p, (e: Error) => e instanceof Refused && why.test(e.message));
const league = (name: string) => { const g = new Game(join(dir, name), crew); g.create('Loans', name, [leo]); return { g, ask: <K extends Command>(c: K, a?: Commands[K][0]) => g.run(c, a as Commands[K][0], 1) }; };
type Ask = ReturnType<typeof league>['ask'];
const all = async (ask: Ask) => sent([await ask('market'), await ask('money'), await ask('deals'), await ask('squad'), await ask('home'), await ask('team')]);
const same = async (ask: Ask) => { const one = await all(ask), { file } = (await ask('saves'))[0]!; await ask('close'); await ask('open', { file }); assert.deepEqual(await all(ask), one); return file; };
const whole = async (ask: Ask) => { const rows = await ask('market'); assert.equal(new Set(rows.map((p) => p.id)).size, rows.length); for (let c = 1; c <= 32; c++) { const n = rows.filter((p) => p.club === c).length; assert.ok(n >= 20 && n <= 31, `club ${c} has ${n}`); } return rows; };
/** The save goes on from another day, as if everything up to then had been played */
const jump = async (ask: Ask, date: string, more = '') => { const { file } = (await ask('saves'))[0]!; await ask('close'); playOut(join(dir, folder, file), date, more); await ask('open', { file }); };
let folder = '';

test('a man is borrowed for a part of his wage, belongs to his club, and goes home in summer', async () => {
  folder = 'borrow'; const { g, ask } = league(folder), was = await ask('money'), rows = (await ask('market')).filter((p) => p.lends && p.club !== 10).sort((a, b) => b.price - a.price); assert.ok(rows.length > 100, String(rows.length));
  let got: Commands['deal'][1] | undefined; for (const p of rows) { const d = await ask('deal', { player: p.id }); if (d.loan && !d.loan.closed && d.comes && d.loan.terms[2]!.wage < d.wages / 2 && d.loan.terms[2]!.fee < d.money / 2) { got = d; break; } } assert.ok(got, 'somebody can be borrowed');
  const [full, , half] = got.loan!.terms; assert.ok(half!.fee > full!.fee && half!.wage < full!.wage); assert.equal(got.loan!.ends, '2027-06-30');
  const put = { player: got.id, wage: 0, ends: '', loan: 0.5 }; await refuses(ask('offer', { ...put, fee: 5, loan: 0.1 }), /half of his wage/); await ask('offer', { ...put, fee: 1 }); await ask('continue'); assert.match((await ask('deals')).offers[0]!.text!, /for the loan/);
  await ask('offer', { ...put, fee: half!.fee }); assert.equal((await ask('money')).aside.wages, half!.wage); await ask('continue'); assert.equal((await ask('deals')).offers[0]!.state, 'done');
  const now = await ask('money'); assert.equal(now.money, was.money - half!.fee); assert.equal(now.bill, was.bill + half!.wage); assert.equal(now.men.find((p) => p.id === got.id)!.loan, got.club); const [l] = (await ask('deals')).loans; assert.deepEqual([l!.id, l!.mine, l!.club, l!.pays], [got.id, false, got.club, half!.wage]);
  const k = await ask('keep', { player: got.id }); assert.match(k.closed!, /on loan/); assert.match(k.sale!, /on loan/); assert.match(k.release.closed!, /on loan/); await refuses(ask('list', { player: got.id, price: 5 }), /on loan/); await refuses(ask('lending', { player: got.id, on: true }), /on loan/); assert.equal((await ask('player', { id: got.id })).loan, got.club);
  await same(ask); await whole(ask); await jump(ask, '2027-02-02'); while ((await ask('home')).date < '2027-07-01') await ask('continue'); assert.equal((await ask('market')).find((p) => p.id === got.id)?.club ?? got.club, got.club); assert.equal((await ask('deals')).loans.length, 0); await whole(ask); g.close();
});

test('his own men are lent out, watched, called back in January, or come home in summer', async () => {
  folder = 'lend'; const { g, ask } = league(folder), men = (await ask('money')).men, young = [...men].filter((p) => !p.last && p.position !== 'GK').sort((a, b) => a.age - b.age).slice(0, 8), last = men.find((p) => p.last)!; assert.match((await ask('keep', { player: last.id })).noLending!, /new one/); await refuses(ask('lending', { player: last.id, on: true }), /new one/);
  for (const p of young) await ask('lending', { player: p.id, on: true }); assert.equal((await ask('deals')).lending.length, 8);
  for (let i = 0; i < 40 && (await ask('deals')).loans.length < 2 && !(await ask('home')).kickoff; i++) {
    await ask('continue');
    for (const b of (await ask('deals')).bids.filter((q) => q.state === 'open')) { if (b.kind !== 'loan' || (await ask('deals')).loans.length >= 2) { await ask('bid', { id: b.id, answer: 'no' }); continue; } const m = await ask('money'), wage = m.men.find((p) => p.id === b.player)!.wage; await refuses(ask('bid', { id: b.id, answer: 5e9 }), /yes or no/); await ask('bid', { id: b.id, answer: 'yes' }); const then = await ask('money'); assert.equal(then.money, m.money + b.fee); assert.equal(then.bill, m.bill - Math.round(wage * b.share!)); assert.equal((await ask('market')).find((p) => p.id === b.player)!.club, b.club); }
  }
  const out = (await ask('deals')).loans; assert.equal(out.length, 2, 'two went'); assert.ok(out.every((l) => l.mine && !l.back)); assert.match((await ask('deal', { player: out[0]!.id })).closed!, /out on loan/); await refuses(ask('recall', { player: out[0]!.id }), /January/); await same(ask); await whole(ask);
  // he is really picked there
  for (const p of (await ask('deals')).lending) await ask('lending', { player: p.id, on: false });
  await ask('scouts', { stops: false }); for (let i = 0; i < 40 && (await ask('home')).round < 2; i++) await ask((await ask('home')).kickoff ? 'quick' : 'continue'); const seen = (await ask('deals')).loans; assert.ok(seen.every((l) => l.of >= 1), JSON.stringify([seen.map((l) => [l.apps, l.of, l.since]), (await ask('home')).date, (await ask('home')).round, (await ask('home')).kickoff])); assert.ok(seen.some((l) => l.apps > 0), JSON.stringify(seen.map((l) => [l.apps, l.of])));
  await jump(ask, '2026-12-31'); await ask('continue'); assert.ok((await ask('deals')).loans.every((l) => l.back)); await ask('recall', { player: out[0]!.id }); assert.ok((await ask('squad')).some((p) => p.id === out[0]!.id)); assert.equal((await ask('deals')).loans.length, 1); assert.ok((await ask('home')).inbox.some((m) => /hardly plays/.test(m.subject)));
  for (let i = 0; i < 90 && (await ask('home')).date < '2027-07-01'; i++) { for (const b of (await ask('deals')).bids.filter((q) => q.state === 'open' && q.kind !== 'free' && q.kind !== 'clause')) await ask('bid', { id: b.id, answer: 'no' }); await ask('continue'); }
  assert.ok((await ask('squad')).some((p) => p.id === out[1]!.id), 'home again'); assert.ok((await ask('home')).inbox.some((m) => /is back/.test(m.subject))); const career = (await ask('player', { id: out[1]!.id })).career; assert.ok(career.some((c) => c.club === out[1]!.club) || !seen[1]!.apps); await same(ask); await whole(ask); g.close();
});

test('men in exchange count for what the club gives, one or two each way', async () => {
  folder = 'swap'; const { g, ask } = league(folder); let done = 0, two = 0, gets = 0;
  for (const p of (await ask('market')).filter((q) => q.club !== undefined && q.club !== 10 && q.price > 1e6 && q.price < 15e6).sort((a, b) => a.id - b.id)) {
    if (done && two && gets) break;
    const d = await ask('deal', { player: p.id }), men = d.swap?.mine.filter((m) => m.value) ?? []; if (d.closed || !d.comes || !men.length) continue;
    const rich = men[0]!.value! > d.asks * 1.3, also = !two && men.length > 1 ? d.swap!.also.find((m) => m.wants! < d.wages / 3 && m.value! < 8e6) : undefined; if (!(rich && !gets) && done && !also) continue;
    const give = (also ? men.slice(0, 2) : [men[0]!]).map((m) => m.id), value = men.filter((m) => give.includes(m.id)).reduce((n, m) => n + m.value!, 0), fee = d.asks + (also?.value ?? 0) - value, was = await ask('money'); if (fee > was.money) continue;
    try { await ask('offer', { player: p.id, fee, wage: d.wants, ends: d.ends[2]!, give, ...(also && { also: also.id }) }); } catch (e) { assert.ok(e instanceof Refused, String(e)); continue; }
    if (!done) await refuses(ask('offer', { player: p.id, fee, wage: d.wants, ends: d.ends[2]!, give: [give[0]!, give[0]!] }), /At most/); await ask('continue'); const o = (await ask('deals')).offers[0]!; assert.equal(o.state, 'done', o.text); const now = await ask('money'), rows = await whole(ask);
    assert.equal(now.money, was.money - fee); assert.equal(now.men.length, was.men.length + 1 + (also ? 1 : 0) - give.length); for (const id of give) assert.equal(rows.find((q) => q.id === id)!.club, d.club); if (also) { two++; assert.ok(now.men.some((q) => q.id === also.id)); } if (fee < 0) gets++; done++; await same(ask);
  }
  assert.ok(done && two && gets, `${done} swaps, ${two} with two, ${gets} with money back`); g.close();
});
