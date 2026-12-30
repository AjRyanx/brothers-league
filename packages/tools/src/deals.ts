/**
 * Transfers over a long time, with managers who do nothing else. Plan: Transfers and Seasons (v2), section 17.
 * npm run deals                          all of it, side by side
 * npm run deals -- market 1000 seed quick    the same, without playing the autumn
 * npm run deals -- market 1000 seed      three managers after the same players: nobody twice, no money lost or invented, nothing below zero, nothing told
 * npm run deals -- shop 2 seed           one who only shops: how much better can a team get in a year?
 * npm run deals -- free|talent|cheap 2 seed   one who buys to sell again: what does it bring in a year?
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { daysBetween, type Rung, valueOf, yearsLeft } from '@bl/engine';
import { Crew, Game, Refused } from '@bl/server';
import { createRng, UNIT_OF } from '@bl/shared';
import type { Command, Commands } from '../../server/src/protocol.ts';
import { playOut } from '../../server/test/playout.ts';

type Ask = <K extends Command>(c: K, a?: Commands[K][0]) => Promise<Commands[K][1]>;
const [mode = 'all', length, seed = 'deals', quick] = process.argv.slice(2), me = fileURLToPath(import.meta.url), cash = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}m` : `${Math.round(v / 1e3)}k`), mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
/** What a manager makes of a man: the number of his own, and his staff's word for everybody else */
const lv = (r: { ovr?: number; view: { step: Rung } }): number => r.ovr ?? { star: 86, starter: 80, squad: 74, backup: 68, not: 60 }[r.view.step];
const wrong: string[] = [], check = (ok: unknown, what: string) => { if (!ok && !wrong.includes(what)) { wrong.push(what); if (wrong.length < 25) console.log(`  WRONG: ${what}`); } };
if (mode === 'all') {
  const jobs = [['market', '1000', 'one'], ['market', '1000', 'two', 'quick'], ['market', '1000', 'three', 'quick'], ['shop', '2', 'one'], ['shop', '2', 'two'], ['free', '2', 'one'], ['talent', '2', 'one'], ['cheap', '2', 'one']]; let next = 0, bad = 0;
  await Promise.all([1, 2, 3, 4].map(async () => { while (next < jobs.length) { const job = jobs[next++]!; let text = ''; const p = spawn(process.execPath, [me, ...job], { stdio: ['ignore', 'pipe', 'pipe'] }); for (const o of [p.stdout, p.stderr]) o.on('data', (d) => { text += String(d); }); if ((await new Promise((r) => p.once('exit', r))) !== 0) bad++; console.log(`== ${job.join(' ')}\n${text}`); } }));
  console.log(bad ? `${bad} of ${jobs.length} missed` : 'Everything as planned'); process.exitCode = bad ? 1 : 0;
} else {
  const dir = mkdtempSync(join(tmpdir(), 'bl-deals-')), crew = new Crew(2), g = new Game(dir, crew);
  try { if (mode === 'market') await market(Number(length) || 1000); else await alone(mode, Number(length) || 2); } catch (e) { check(false, e instanceof Error ? e.stack ?? e.message : String(e)); } finally { g.close(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
  if (wrong.length) { console.log(`${wrong.length} WRONG`); process.exitCode = 1; }

  /** Goes from the end of the summer window to the last day of the year. The results are made up, because nothing here depends on who won. */
  async function winter(x: Game, folder: string, a: Ask): Promise<void> {
    const h = await a('home'); if (h.over || h.window || h.date.slice(5) < '08-16') return;
    const { file } = (await a('saves'))[0]!; await a('close'); playOut(join(folder, file), `${h.year}-12-31`, '', true); await a('open', { file });
  }
  async function market(days: number): Promise<void> {
    const rng = createRng(`deals/${seed}`), clubs = [10, 9, 11], names = ['Leo', 'Dan', 'Sam'], did = new Map<string, number>(), no = new Map<string, number>(), count = (m: Map<string, number>, k: string) => { m.set(k, (m.get(k) ?? 0) + 1); };
    g.create('Market', seed, names.map((name, i) => ({ name, g: 'm' as const, face: i, club: clubs[i]! })), true);
    let today = (await g.run('home', undefined, 1)).date; const all = [1, 2, 3].map((who): Ask => (c, a) => g.run(c, a as never, who)), told: string[][] = [[], [], []]; g.tell = (n, who) => { if (n.type === 'problem') console.log(`  PROBLEM on ${today}: ${n.detail ?? n.text}`); [1, 2, 3].forEach((w) => { if (who === undefined || who === w) told[w - 1]!.push(JSON.stringify(n)); }); };
    const { file } = (await all[0]!('saves'))[0]!, read = <T>(sql: string): T[] => { const db = new DatabaseSync(join(dir, file), { readOnly: true }); try { return db.prepare(sql).all() as T[]; } finally { db.close(); } }, books = () => read<{ club: number; money: number; year: number }>('SELECT club_id AS club, money, year FROM budgets');
    const tries = async <T>(what: string, f: () => Promise<T>): Promise<T | undefined> => { try { const r = await f(); count(did, what); return r; } catch (e) { if (!(e instanceof Refused)) throw e; count(no, `${what}: ${e.message.replace(/[A-Z][\w’'-]+( [A-Z][\w’'-]+)*|\d[\d.,]*[mk]?/g, '…')}`); return undefined; } };
    const views = () => Promise.all(all.map(async (ask) => [await ask('market'), await ask('money'), await ask('deals'), await ask('home'), await ask('squad')])), odd = () => 1 + 2 * rng.int(0, 480);
    const start = today, last: string[] = [], paid = new Set<string>(); let from = start, stops = 0, earnedBy = () => new Map(read<{ club: number; net: number }>('SELECT club_id AS club, sum(tickets + tv + sponsors + prize - wages - staff - ground) AS net FROM ledger GROUP BY club_id').map((r) => [r.club, r.net])), earned = earnedBy(), had = new Map(books().map((r) => [r.club, r.money])), year = books()[0]!.year;
    /** What every manager has must be what he had, and what his own deals since then cost and brought. All clubs together may lose money, because a club that sells gets a new man from abroad, but never gain any. */
    const balance = (what: string, who = -1, cost = 0) => {
      const rows = books(), now = new Map(rows.map((r) => [r.club, r.money])), y = Math.max(...rows.map((r) => r.year)), due = new Map(clubs.map((c, i) => [c, had.get(c)! - (i === who ? cost : 0)])), add = (c: number, v: number) => { if (due.has(c)) due.set(c, due.get(c)! + v); };
      for (const o of read<{ id: number; club: number; at: number | null; fee: number; gets: number | null }>("SELECT o.id, h.club_id AS club, o.club_id AS at, o.fee, json_extract(o.offer_json, '$.gets') AS gets FROM offers o JOIN humans h ON h.id = o.human_id WHERE o.state = 'done'")) if (!paid.has(`o${o.id}`)) { paid.add(`o${o.id}`); add(o.club, (o.gets ?? 0) - o.fee); if (o.at !== null) add(o.at, o.fee - (o.gets ?? 0)); }
      for (const b of read<{ id: number; club: number; fee: number }>("SELECT b.id, h.club_id AS club, b.fee FROM bids b JOIN humans h ON h.id = b.human_id WHERE b.state = 'done'")) if (!paid.has(`b${b.id}`)) { paid.add(`b${b.id}`); add(b.club, b.fee); }
      // what came in and went out by the month
      const income = earnedBy(); let more = 0; for (const c of clubs) { const v = (income.get(c) ?? 0) - (earned.get(c) ?? 0); add(c, v); more += v; } earned = income;
      if (y === year) { clubs.forEach((c, i) => check(now.get(c) === due.get(c), `${what} on ${today}: ${names[i]} should have ${due.get(c)}, and has ${now.get(c)}`)); const all = (m: Map<number, number>) => [...m.values()].reduce((a, b) => a + b, 0); check(all(now) <= all(had) + more, `${what} on ${today}: money out of nothing, ${all(had)} became ${all(now)}`); }
      check(rows.every((r) => r.money >= 0), `${what} on ${today}: a club is below zero`); had = now; year = y;
    };
    const shapeWas = await (async () => { const rows = await all[0]!('market'), world = await all[0]!('world'); return [1, 2].map((d) => { const v = world.filter((c) => c.division === d && !clubs.includes(c.id)).map((c) => mean(read<{ v: number }>(`SELECT p.ability AS v FROM players p JOIN contracts k ON k.player_id = p.id WHERE k.club_id = ${c.id}`).map((r) => r.v).sort((a, b) => b - a).slice(0, 11))); return `division ${d}: ${mean(v).toFixed(1)} (${Math.min(...v).toFixed(1)} to ${Math.max(...v).toFixed(1)})`; }).join('; '); })();
    while (daysBetween(start, today) < days) {
      if (quick) { await winter(g, dir, all[0]!); today = (await all[0]!('home')).date; }
      const rows = await all[0]!('market'); check(new Set(rows.map((r) => r.id)).size === rows.length, `${today}: somebody is there twice`);
      const own = await Promise.all(all.map((ask) => ask('money')));
      own.forEach((m, i) => { check(m.money >= 0 && m.aside.money <= m.money, `${today}: ${names[i]} has ${m.money} and offers ${m.aside.money}`); check(m.men.length >= 18 && m.men.length <= 30, `${today}: ${names[i]} has ${m.men.length} men: ${JSON.stringify(m.men.slice(-6).map((p) => [p.name, p.ends, p.loan]))}`); check(m.men.every((p) => rows.find((r) => r.id === p.id)?.club === clubs[i]), `${today}: the market and ${names[i]}’s squad disagree`); });
      const worth = new Map(own.flatMap((m) => m.men.map((p) => [p.id, p.worth] as const))), open = (await all[0]!('home')).window;
      // the few whom everybody wants
      const poor = Math.min(...own.map((m) => m.money - m.aside.money)), room = Math.max(3000, ...own.map((m) => m.wages - m.bill - m.aside.wages).sort((a, b) => b - a).slice(1, 2)), stars = open ? rows.filter((r) => r.club !== undefined && !clubs.includes(r.club) && r.price < poor * 0.7 && r.wants < room).sort((a, b) => lv(b) - lv(a) || a.id - b.id).slice(0, 4) : [];
      for (const [i, ask] of all.entries()) {
        const mine = own[i]!;
        for (const b of (await ask('deals')).bids.filter((q) => q.state === 'open')) {
          if (b.kind === 'clause' || b.kind === 'free') { if (rng.next() < 0.5) { const k = await tries('talks', () => ask('keep', { player: b.player })); if (k && !k.closed) await tries('signed again', () => ask('renew', { player: b.player, wage: k.wantsWithout, ends: k.options.at(-1)!, clause: rng.next() < 0.3 })); } continue; }
          const x = rng.next(), yes = x < 0.6, r = await tries(`${b.brother ? 'brother' : 'club'}, ${b.kind}${b.give ? ', exchange' : ''}: ${yes ? 'yes' : x < 0.8 ? 'no' : 'a price'}`, () => ask('bid', { id: b.id, answer: yes ? 'yes' : x < 0.8 ? 'no' : Math.round(b.fee * 1.1) + 5001, ...(b.brother && { brother: true }) })); balance('an answer');
          // what the rule promises, worked out once more from both men's books
          if (r && yes && b.brother && b.kind !== 'loan') { const w = (id: number) => worth.get(id), a = b.fee + (b.give ?? []).reduce((n, p) => n + (w(p.id) ?? NaN), 0), c = (b.gets ?? 0) + (w(b.player) ?? NaN) + (b.also ? w(b.also.id) ?? NaN : 0); if (Number.isFinite(a + c)) check(Math.min(a, c) >= Math.max(a, c) * 0.599, `${today}: ${b.name} went for ${a} against ${c}`); }
        }
        for (const p of mine.men.filter((q) => q.last)) if (rng.next() < 0.25) { const k = await tries('talks', () => ask('keep', { player: p.id })); if (k && !k.closed) await tries('signed again', () => ask('renew', { player: p.id, wage: k.wantsWithout, ends: k.options.at(-1)!, clause: false })); }
        const p = rng.pick(mine.men); if (rng.next() < 0.25) await tries('on the list', () => ask('list', { player: p.id, price: p.worth || 1000 })); if (rng.next() < 0.2) await tries('for loan', () => ask('lending', { player: p.id, on: true }));
        if (rng.next() < 0.02) { const k = await ask('keep', { player: p.id }).catch(() => undefined); if (k && !k.release.closed && await tries('let go', () => ask('release', { player: p.id }))) balance('letting go', i, k.release.cost); }
        const picks = open ? [...stars, ...[1, 2, 3].map(() => rng.pick(rows.filter((q) => q.club !== undefined && q.club !== clubs[i] && clubs.includes(q.club)))), rng.pick(rows)] : rng.next() < 0.1 ? [rng.pick(rows)] : [];
        for (const q of picks) {
          if (!q || rng.next() < 0.35) continue; const f = await tries('looked at', () => ask('deal', { player: q.id })); if (!f || f.closed || !f.comes || f.open || f.wants > f.wages) continue;
          const x = rng.next(), can = f.swap?.mine.filter((m) => m.value) ?? [], summer = f.summer?.only, more = 1 + rng.next() * 0.2;
          if (x < 0.2 && f.loan && !f.loan.closed) { const t = rng.pick(f.loan.terms); await tries('asked for a loan', () => ask('offer', { player: q.id, fee: t.fee + odd(), wage: 0, ends: '', loan: t.share })); }
          else if (x < 0.45 && can.length) { const m = rng.pick(can), also = rng.next() < 0.3 && f.swap!.also.length ? rng.pick(f.swap!.also) : undefined; await tries('asked for an exchange', () => ask('offer', { player: q.id, fee: f.asks + (also?.value ?? 0) - m.value!, wage: f.wants, ends: f.ends[2]!, give: [m.id], ...(also && { also: also.id }) })); }
          else await tries(summer ? 'asked for the summer' : 'asked', () => ask('offer', { player: q.id, fee: summer || f.club === undefined ? 0 : f.pays ?? Math.round(f.asks * more) + odd(), wage: Math.round(f.wants * (1 + rng.next() * 0.1)), ends: (summer ? f.summer!.ends : f.ends)[2]!, ...(summer && { summer: true }) }));
        }
      }
      balance('a day of offers');
      // nobody is sent what belongs to another one
      const sent = (await Promise.all(all.map(async (ask, i) => JSON.stringify([await ask('market'), await ask('deals'), await ask('home'), await ask('money'), await ask('world'), await Promise.all(stars.map((q) => ask('deal', { player: q.id }))), told[i]!.splice(0)])))), secrets = await Promise.all(all.map(async (ask) => { const m = await ask('money'); return { money: [m.money, m.aside.money, m.money - m.aside.money], offers: (await ask('deals')).offers.filter((o) => o.state === 'open' || o.state === 'asked') }; }));
      const around = (sent: string, v: number) => { const text = sent.replace(/"(id|player|wants|wage|capacity)":\d+/g, ''); const k = text.search(new RegExp(`(?<!\\d)${v}(?!\\d)`)); return text.slice(Math.max(0, k - 200), k + 50); };
      sent.forEach((text, i) => { /* a player's number and what he earns are known to all */ const numbers = new Set(text.replace(/"(id|player|wants|wage|capacity)":\d+/g, '').match(/\d{5,}/g)?.map(Number)); secrets.forEach((s, j) => { if (i === j) return; const asked = s.offers.filter((o) => o.state === 'asked' && o.club === clubs[i]).map((o) => o.fee); for (const v of s.money) if (v % 1000 && !asked.includes(v)) check(!numbers.has(v), `${today}: ${names[i]} was sent what ${names[j]} has, ${v}, in …${around(text, v)}…`); for (const o of s.offers) if (o.fee % 1000 && !(o.state === 'asked' && o.club === clubs[i])) check(!numbers.has(o.fee), `${today}: ${names[i]} was sent ${names[j]}’s offer for ${o.name}, ${o.fee}, in …${around(text, o.fee)}…`); }); });
      if (stops % 8 === 7) { const one = JSON.stringify(await views()); await all[0]!('close'); await all[0]!('open', { file }); const two = JSON.stringify(await views()); let at = 0; while (at < one.length && one[at] === two[at]) at++; check(one === two, `${today}: another league after loading: ${one.slice(Math.max(0, at - 160), at + 60)} became ${two.slice(at - 20, at + 60)}`); }
      // now and then somebody isn't there: nobody may leave him, except whom he had agreed about himself
      const gone = rng.next() < 0.12 ? rng.int(1, 3) : 0, before = gone ? (await all[gone - 1]!('money')).men : [], live = gone ? (await all[gone - 1]!('deals')).bids.filter((b) => b.state === 'named').map((b) => b.player) : [], old = today;
      await g.matchday(new Set(gone ? [gone] : [])); stops++; today = (await all[0]!('home')).date; balance('time passed');
      if (gone) { const quit = new Set((await all[gone - 1]!('home')).summer?.left.map((p) => p.id)), now = new Set((await all[gone - 1]!('money')).men.map((p) => p.id)), done = (await all[gone - 1]!('deals')).offers.filter((o) => o.give); for (const p of before) if (p.loan === undefined) check(now.has(p.id) || quit.has(p.id) || live.includes(p.id) || done.some((o) => o.give!.some((q) => q.id === p.id)) || p.next !== undefined, `${old} to ${today}: ${names[gone - 1]} was away and lost ${p.name}`); count(did, 'was away'); }
      if (today.slice(0, 7) !== from.slice(0, 7)) { from = today; last.push(`${today.slice(0, 7)} ${(await Promise.all(all.map((ask) => ask('money')))).map((m) => cash(m.money)).join('/')}`); }
    }
    // the other clubs trade too: the divisions must stay what they were
    const shape = async () => { const rows = await all[0]!('market'), world = await all[0]!('world'); return [1, 2].map((d) => { const v = world.filter((c) => c.division === d && !clubs.includes(c.id)).map((c) => mean(read<{ v: number }>(`SELECT p.ability AS v FROM players p JOIN contracts k ON k.player_id = p.id WHERE k.club_id = ${c.id}`).map((r) => r.v).sort((a, b) => b - a).slice(0, 11))), men = world.filter((c) => c.division === d && !clubs.includes(c.id)).map((c) => rows.filter((r) => r.club === c.id).length); return `division ${d}: ${mean(v).toFixed(1)} (${Math.min(...v).toFixed(1)} to ${Math.max(...v).toFixed(1)}), ${Math.min(...men)} to ${Math.max(...men)} men`; }).join('; '); };
    const moves = read<{ y: string; n: number }>(`SELECT substr(date, 1, 7) AS y, count(*) AS n FROM transfers WHERE from_id IS NOT NULL AND from_id NOT IN (${clubs}) AND to_id NOT IN (${clubs}) GROUP BY y ORDER BY y`); console.log(`Before: ${shapeWas}\nAfter: ${await shape()}\nMoves between other clubs: ${moves.map((m) => `${m.y} ${m.n}`).join(', ')}. Without a club: ${(await all[0]!('market')).filter((r) => r.club === undefined).length}. Offers lost: ${read<{ n: number }>("SELECT count(*) AS n FROM offers WHERE state = 'lost'")[0]!.n} of ${read<{ n: number }>('SELECT count(*) AS n FROM offers')[0]!.n}`);
    console.log(`${daysBetween(start, today)} days, ${stops} stops, until ${today}`); console.log([...did].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} × ${k}`).join(', ')); console.log(`Refused: ${[...no].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => `${n} × ${k}`).join(' | ')}`);
    if (!wrong.length) console.log('ok   nobody was sold twice, no money was lost or invented, nothing was below zero, and nothing was told');
  }

  async function alone(how: string, years: number): Promise<void> {
    const other = new Game(join(dir, 'idle'), crew), ask: Ask = (c, a) => g.run(c, a as never, 1), idle: Ask = (c, a) => other.run(c, a as never, 1), club = 10;
    for (const x of [g, other]) x.create('Alone', seed, [{ name: 'Leo', g: 'm', face: 1, club }], true);
    const look = async (a: Ask) => { const m = await a('money'), s = (await a('squad')).map((p) => lv(p)).sort((x, y) => y - x); return { team: (await a('team.auto', {})).tonight.overall, eleven: mean(s.slice(0, 11)), money: m.money, men: m.men.reduce((n, p) => n + p.worth, 0) }; };
    const began = await look(ask), lines = [{ ...began, idle: began, date: '2026-07-01' }], got = new Map<number, { fee: number; date: string }>(); let spent = 0, sold = 0;
    /** What he is worth, as anybody can work it out from what the market shows */
    const guess = (r: { ovr?: number; view: { step: Rung }; age: number; position: string; ends: string }, today: string) => valueOf(lv(r), lv(r), r.age, r.position === 'GK', r.ends ? yearsLeft(r.ends, today) : 3);
    for (let y = 1; y <= years; y++) {
      const keep = async (a: Ask) => { for (const p of (await a('money')).men.filter((q) => q.last)) { const k = await a('keep', { player: p.id }).catch(() => undefined); if (k && !k.closed) await a('renew', { player: p.id, wage: k.wantsWithout, ends: k.options.at(-1)!, clause: false }).catch(() => undefined); } };
      for (let h = await ask('home'); h.year < 2026 + y; h = await ask('home')) {
        await winter(g, dir, ask);
        await keep(ask);
        for (const b of (await ask('deals')).bids.filter((q) => q.state === 'open' && (q.kind === 'list' || q.kind === 'ask'))) { const c = got.get(b.player), up = how === 'shop' ? b.kind === 'list' : c ? b.fee > c.fee * 1.02 : false; if (up && await ask('bid', { id: b.id, answer: 'yes' }).catch(() => undefined)) sold += b.fee; }
        if (h.window) {
          const m = await ask('money'), rows = await ask('market'), squad = await ask('squad'), purse = m.money - m.aside.money;
          const buy = async (list: { id: number }[], most: number) => { let n = 0; for (const r of list) { if (n >= most) break; const f = await ask('deal', { player: r.id }).catch(() => undefined); if (!f || f.closed || !f.comes || f.open || f.asks > f.money || f.wants > f.wages || f.squad >= f.most) continue; if (await ask('offer', { player: r.id, fee: f.club === undefined ? 0 : f.asks, wage: f.wants, ends: f.ends.at(-1)! }).catch(() => undefined)) n++; } };
          if (how === 'shop') {
            // the weakest starter of each line, and whoever would be the biggest step up from him for the money
            const shape = { Keeper: 1, Defence: 4, Midfield: 3, Attack: 3 }, line = (u: keyof typeof shape) => squad.filter((p) => UNIT_OF[p.position] === u).sort((a, b) => lv(b) - lv(a)), weak = Object.fromEntries((Object.keys(shape) as (keyof typeof shape)[]).map((u) => [u, line(u)[shape[u] - 1]?.ovr ?? 50]));
            const gain = (r: (typeof rows)[number]) => lv(r) - weak[UNIT_OF[r.position]]!; await buy(rows.filter((r) => r.club !== club && r.price <= purse && gain(r) > 1).sort((a, b) => gain(b) / (1 + b.price / 1.5e7) - gain(a) / (1 + a.price / 1.5e7)).slice(0, 25), 2);
            for (const u of Object.keys(shape) as (keyof typeof shape)[]) for (const p of line(u).slice(shape[u] + 1)) { const x = m.men.find((q) => q.id === p.id); if (x && x.listed === undefined) await ask('list', { player: p.id, price: Math.max(1000, Math.round(x.worth * 0.85)) }).catch(() => undefined); }
          } else {
            const deal = (r: (typeof rows)[number]) => (how === 'free' ? (r.club === undefined ? guess(r, h.date) : 0) : how === 'talent' ? (r.age <= 20 && r.club !== undefined && r.price > 2e5 ? lv(r) + 60 - Math.log2(r.price / 1e5) * 3 : 0) : r.club !== undefined && r.price > 2e5 ? guess(r, h.date) / r.price : 0);
            await buy(rows.filter((r) => r.club !== club && r.price <= purse && deal(r) > (how === 'free' ? 2e5 : 0.5)).sort((a, b) => deal(b) - deal(a)).slice(0, 15), 3);
            for (const p of m.men) { const c = got.get(p.id); if (c && p.listed === undefined) await ask('list', { player: p.id, price: Math.max(1000, Math.round(Math.max(p.worth * 1.05, c.fee * 1.03))) }).catch(() => undefined); }
          }
        }
        await g.matchday(new Set()); for (const o of (await ask('deals')).offers) if (o.state === 'done' && !got.has(o.player)) { got.set(o.player, { fee: o.fee, date: h.date }); spent += o.fee; }
      }
      while ((await idle('home')).year < 2026 + y) { await winter(other, join(dir, 'idle'), idle); await keep(idle); await other.matchday(new Set()); }
      lines.push({ ...(await look(ask)), idle: await look(idle), date: `${2026 + y}-07-01` });
    }
    other.close(); const wealth = (x: { money: number; men: number }) => x.money + x.men;
    check(got.size > 0, 'nobody was bought, so this says nothing');
    for (const l of lines) console.log(`${l.date}: team ${l.team.toFixed(1)}, best eleven ${l.eleven.toFixed(1)}, money ${cash(l.money)}, men ${cash(l.men)}. Who does nothing: ${l.idle.team.toFixed(1)}, ${l.idle.eleven.toFixed(1)}, ${cash(l.idle.money)}, ${cash(l.idle.men)}`);
    console.log(`${got.size} men came for ${cash(spent)}, men left for ${cash(sold)}`);
    lines.slice(1).forEach((l, i) => { const o = lines[i]!;
      if (how === 'shop') { const up = l.team - o.team; check(up <= 4, `year ${i + 1}: the team is ${up.toFixed(1)} better, wanted at most 4`); if (up <= 4) console.log(`ok   year ${i + 1}: the team is ${up.toFixed(1)} better`); }
      // new budgets and youngsters come to everybody, so only what is above the idle club counts
      else { const p = (wealth(l) - wealth(l.idle) - (wealth(o) - wealth(o.idle))) / wealth(o); check(p <= 0.25, `year ${i + 1}: ${(100 * p).toFixed(0)}% more than who does nothing, wanted at most 25%`); if (p <= 0.25) console.log(`ok   year ${i + 1}: ${(100 * p).toFixed(0)}% more than who does nothing`); } });
  }
}
