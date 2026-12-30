import { LEAGUE, movers } from '@bl/engine';
/** Three scripted managers play a whole season together, as brothers would: real connections, tactics, substitutions, votes, dropped lines,
 *  one of them away for weeks, a crash in the middle of a match, and the league handed to another computer and back.
 *  Between matches they buy, sell and lend, also while a line drops, the power fails and one of them is away.
 *  `npm run evenings`, `npm run evenings -- 12 other-seed` for the first matchdays only, or `npm run evenings -- 29 seed 2` for two seasons. Plans: Multiplayer (v1), step 7, and Transfers and Seasons (v2), step 7. */
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createRng } from '@bl/shared';
import { Crew, Game } from '@bl/server';
import { WebSocket } from 'ws';
import { serve } from '../../server/src/http.ts';
import { FRAME } from '../../server/src/protocol.ts';
import type { Asked, FixtureView, Home, LiveNow, LiveStart, LobbyView, MatchNow, MatchReport, Place, Recap, TableLine } from '../../server/src/protocol.ts';

/** how long a second of the game lasts here, in milliseconds */
const SECOND = 25, me = fileURLToPath(import.meta.url);
if (process.argv[2] === 'host') {
  const site = await serve(new Game(process.argv[3]!, new Crew(3)), process.argv[3]!, 0, { log: (_, m, d) => { console.log(`TROUBLE ${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']);
  // it must not live on when the script is stopped
  process.on('disconnect', () => process.exit(1));
  site.room.second = SECOND; site.room.game.second = SECOND;
  console.log(`PORT ${site.port}`);
} else await season(Number(process.argv[2]) || 29, process.argv[3] ?? 'evenings', Number(process.argv[4]) || 1);

async function season(most: number, seed: string, years: number): Promise<void> {
  let last = most, yr = 2026;
  const dir = mkdtempSync(join(tmpdir(), 'bl-evenings-')), rng = createRng(seed), wrong: string[] = [], count = new Map<string, number>(), began = performance.now();
  const did = (what: string) => { count.set(what, (count.get(what) ?? 0) + 1); }, check = (ok: unknown, what: string) => { if (!ok) { wrong.push(what); console.log(`  WRONG: ${what}`); } };
  const pause = (seconds: number) => new Promise((r) => setTimeout(r, seconds * SECOND));
  const until = async <T>(f: () => T | undefined | false, what: string, ms = 120_000): Promise<T> => { const end = performance.now() + ms; for (;;) { const v = f(); if (v) return v; if (performance.now() > end) throw new Error(`Waited too long: ${what}`); await new Promise((r) => setTimeout(r, 4)); } };

  // what the season has told anybody. It may never say something else later: not to a brother, not after a power cut, not on another computer
  const told = new Map<string, string>(), same = (thing: string, x: unknown) => { const what = `${thing} in ${yr}`, now = JSON.stringify(x), was = told.get(what); if (was === undefined) told.set(what, now); else check(was === now, `${what} was ${was} and became ${now}`); };
  const when = (f: { date: string; time: string }) => `${f.date} ${f.time}`, minute = (f: { date: string; time: string }) => Date.parse(`${f.date}T${f.time}Z`) / 60_000;
  /** the managers' own kick-offs of this matchday, in the order they came */
  let hours: string[] = [];
  /** A match opens on somebody's screen: the calendar must agree, and nothing may be known too early */
  const opens = async (m: Manager, s: LiveStart) => {
    m.seen.add(s.home); same(`match ${s.round}/${s.home}`, [s.date, s.time, s.weather, s.pitch]);
    const own = s.may === 'all' && !s.watching, at = when(s); if (own && hours.at(-1) !== at) { check(!hours.length || hours.at(-1)! < at, `matchday ${s.round}: ${at} kicked off after ${hours.at(-1)}`); hours.push(at); }
    try {
      const [all, days] = await Promise.all([m.ask('fixtures', { round: s.round }), m.ask('calendar', { month: s.date.slice(0, 7) })]), f = all.find((q) => q.home === s.home), w = days.find((d) => d.date === s.date)?.weather;
      check(f && when(f) === at, `match ${s.round}/${s.home} is at ${at}, and the fixtures say ${f && when(f)}`); check(s.weather && w && w.sky === s.weather.sky && w.deg === s.weather.deg && w.wind === s.weather.wind, `${s.date}: the calendar and the match have other weather`);
      if (own && m.start === s) for (const q of all) { if (q.score) { same(`result ${q.round}/${q.home}`, q.score); check(when(q) < at, `matchday ${s.round}: the result of ${when(q)} is known at ${at}`); } else check(minute(q) > minute(s) - 180, `matchday ${s.round}: no result of ${when(q)} at ${at}`); }
    } catch (e) { if ((e as Error).message !== 'line dropped') throw e; }
  };

  /** One brother's computer. `kill` is a power cut. */
  class Computer {
    p!: ChildProcess; port = 0; readonly folder: string;
    constructor(folder: string) { this.folder = folder; }
    async start(): Promise<this> {
      this.port = 0; this.p = spawn(process.execPath, [me, 'host', this.folder], { stdio: ['ignore', 'pipe', 'inherit', 'ipc'] });
      createInterface({ input: this.p.stdout! }).on('line', (l) => { if (l.startsWith('PORT')) this.port = Number(l.slice(5)); else check(false, `server: ${l.slice(0, 400)}`); });
      await until(() => this.port, 'the game starts'); return this;
    }
    async kill(): Promise<void> { const gone = new Promise((r) => this.p.once('exit', r)); this.p.kill('SIGKILL'); await gone; }
    get memory(): number { return Math.round(Number(execFileSync('ps', ['-o', 'rss=', '-p', String(this.p.pid)])) / 1024); }
  }
  /** A manager and his browser */
  class Manager {
    readonly seat: number; readonly name: string; readonly pin: string; readonly club: number;
    w: WebSocket | undefined; key: string | undefined; lobby: LobbyView | undefined; now: LiveNow | undefined; start: LiveStart | undefined; over: MatchReport | undefined; matches: MatchNow[] = []; /** how often time went on and came to a stop */ turns = 0; /** what he was sent while the others made offers */ heard: string[] | undefined; recap: Recap | undefined; bytes = 0; next = -1; /** matches he has had on his screen this matchday */ readonly seen = new Set<number>();
    #n = 0; readonly #asked = new Map<number, { ok: (v: unknown) => void; no: (e: Error) => void }>(); readonly #own = new Set<number>();
    constructor(seat: number, name: string, club: number) { this.seat = seat; this.name = name; this.club = club; this.pin = String(seat).repeat(4); }
    get on(): boolean { return this.w?.readyState === WebSocket.OPEN; }
    async connect(address: string): Promise<Place> {
      const w = new WebSocket(`${address.replace('http', 'ws')}/play`); this.w = w; this.start = undefined; this.now = undefined; this.next = -1;
      w.on('message', (d: Buffer, binary) => { this.bytes += d.length; if (this.w === w) { if (binary) this.#frames(d); else this.#heard(String(d)); } }); w.on('error', () => undefined);
      w.on('close', () => { for (const a of this.#asked.values()) a.no(new Error('line dropped')); this.#asked.clear(); });
      await until(() => w.readyState === WebSocket.OPEN, `${this.name} connects`);
      return this.ask('hello', { key: this.key });
    }
    /** through the door, by key or by PIN, and to a match that is running */
    async enter(address: string, code: string): Promise<void> {
      const place = await this.connect(address);
      if (place.stage !== 'signed') { await this.ask('join.code', { code }); const r = await this.ask('join.sign', { id: this.seat, pin: this.pin }); this.key = r.key; did('signed in with a PIN'); } else did('known by the browser');
      await this.squad();
      if ((await this.ask('home')).live) await this.#watch();
    }
    async squad(): Promise<void> { for (const p of await this.ask('squad')) this.#own.add(p.id); }
    /** the line drops without a goodbye */
    drop(): void { this.w?.terminate(); this.w = undefined; }
    ask<K extends keyof Asked>(cmd: K, args?: Asked[K][0]): Promise<Asked[K][1]> { return new Promise((ok, no) => { if (!this.on) { no(new Error('line dropped')); return; } const id = ++this.#n; this.#asked.set(id, { ok: ok as (v: unknown) => void, no }); this.w!.send(JSON.stringify({ id, cmd, args })); }); }
    /** Something a person tries. The game may say no, but it must say why, and never break. */
    async tries<K extends keyof Asked>(cmd: K, args?: Asked[K][0]): Promise<Asked[K][1] | undefined> { try { const r = await this.ask(cmd, args); did(cmd); return r; } catch (e) { const m = (e as Error).message; check(!/Something went wrong/.test(m), `${this.name}: ${cmd} broke`); if (m !== 'line dropped') did(`refused: ${m.replace(/^(Dan|Sam|Leo)/, 'Somebody').replace(/(Dan|Sam|Leo)/g, 'somebody').replace(/[A-Z][a-z'’-]+ [A-Z][\w'’-]+/g, 'a player')}`); return undefined; } }
    async #watch(): Promise<void> { const s = await this.tries('live'); if (s) { this.start = s; await opens(this, s).catch((e: Error) => check(false, `${this.name}: ${e.message}`)); } }
    #frames(d: Buffer): void {
      const from = d.readDoubleLE(0), n = (d.length - FRAME.header * 8) / (FRAME.size * 2) - /* pictures of a celebration, which are not part of the match */ d.readDoubleLE(80);
      check(Number.isInteger(n), `${this.name}: a piece of the match has a strange size`);
      // a jump to the end leaves out what no screen can show any more
      if (this.next >= 0 && n > 0 && n < 2401) check(from <= this.next, `${this.name}: a hole in the match, ${this.next} to ${from}`);
      if (n > 0) this.next = from + n;
    }
    #heard(text: string): void {
      const x = JSON.parse(text) as { id?: number; data?: unknown; error?: string; type?: string; place?: Place; now?: LiveNow; report?: MatchReport; matches?: MatchNow[]; recap?: Recap; text?: string };
      this.heard?.push(text);
      if (x.id !== undefined) { const a = this.#asked.get(x.id); this.#asked.delete(x.id); if (x.error) a?.no(new Error(x.error)); else a?.ok(x.data); return; }
      if (x.type === 'place') { if (this.lobby?.playing && !x.place!.lobby?.playing) this.turns++; this.lobby = x.place!.lobby; if (this.seat !== this.lobby?.host) check(!this.lobby?.code, `${this.name} was sent the code`); }
      else if (x.type === 'kickoff') { this.next = -1; this.start = undefined; void this.#watch(); }
      else if (x.type === 'matches') this.matches = x.matches!;
      else if (x.type === 'ended') { this.start = undefined; did('watched to the end'); }
      else if (x.type === 'live') {
        this.now = x.now;
        // only his own team sheet and his own men's energy, whatever he is watching
const now = x.now!, strange = () => now.sheet?.xi.some((id) => !this.#own.has(id)) || now.on.some((p) => p.energy > 0 && !this.#own.has(p.id));
        // somebody may have joined him this morning, so he looks once more before he complains
        if (this.#own.size && strange()) void this.squad().then(() => check(!strange(), `${this.name} was sent a secret`)).catch(() => undefined);
      } else if (x.type === 'over') { this.over = x.report; this.start = undefined; } else if (x.type === 'recap') this.recap = x.recap; else if (x.type === 'problem') check(false, `${this.name} was told: ${x.text}`);
    }
  }

  const dans = await new Computer(join(dir, 'dan')).start(), sams = await new Computer(join(dir, 'sam')).start();
  let at = dans;
  const dan = new Manager(1, 'Dan', 8), sam = new Manager(2, 'Sam', 9), leo = new Manager(3, 'Leo', 11), all = [dan, sam, leo];
  let host = dan, address = '', code = '';
  const local = () => `http://127.0.0.1:${at.port}`, others = () => all.filter((m) => m !== host), let_in = (l: LobbyView) => { address = l.addresses![0]!; code = l.code!; };
  const open = async () => { const [s] = (await host.ask('saves')).filter((q) => !q.handed); let_in((await host.ask('host.open', { file: s!.file })).lobby!); if (!(await host.ask('home')).over) await host.ask('host.timer', { seconds: 90 }); };
  const evening = async (here: Manager[]) => { for (const m of here) if (m !== host && !m.on) await m.enter(address, code); };
  /** the end of an evening: the same recap for all, and it agrees with the table */
  const stop = async (hand?: Manager) => {
    const tables = [...(await host.ask('table', { division: 1 })).table, ...(await host.ask('table', { division: 2 })).table], past = (await host.ask('history'))[0]?.tables, inside = all.filter((m) => m.on); for (const m of all) m.recap = undefined;
    const file = hand ? (await host.ask('host.hand', { to: hand.seat })).file : (await host.ask('host.stop'), undefined);
    for (const m of inside) await until(() => m.recap, `${m.name} sees the recap`);
    check(new Set(inside.map((m) => JSON.stringify(m.recap))).size === 1, 'the recap differs');
    // right after a summer nobody has a place yet: then it tells how the season ended
    const old = host.recap!.to ? undefined : past; if (!host.recap!.to) check(host.recap!.ended?.[0]?.places.length === host.recap!.people.length, 'the recap does not tell how the season ended');
    if (old) for (const e of host.recap!.ended![0]!.places) check(old[e.division - 1]!.find((r) => r.club === host.recap!.people.find((q) => q.id === e.id)!.club)?.place === e.place, 'the recap has the wrong final place');
    if (host.recap!.to) for (const p of host.recap!.people) check(p.place === tables.find((t) => t.club === p.club)!.place, `the recap has the wrong place for ${p.name}`);
    did(hand ? 'handed over' : 'evening ended'); return file;
  };
  const moves = async (to: Computer, him: Manager) => {
    const file = (await stop(him))!, bytes = await (await fetch(`${local()}/league/${file}`)).arrayBuffer(); for (const m of all) m.drop();
    const r = (await (await fetch(`http://127.0.0.1:${to.port}/league`, { method: 'POST', body: bytes, headers: { origin: `http://127.0.0.1:${to.port}` } })).json()) as { file?: string; error?: string }; check(r.file, `the file was refused: ${r.error}`);
    at = to; host = him; await host.connect(local()); await open();
  };

  /** What a person does during a weekend: in his own match, and in the stands of the others */
  const plays = async (m: Manager, busy: number, round: number) => {
    let changed = 0;
    for (let i = 0; m.on && host.lobby?.playing && i < 12000; i++) {
      await pause(1);
      const n = m.now, s = m.start;
      if (!s) { const open = m.matches.filter((q) => !q.over); if (open.length && rng.next() < busy / 2) await m.tries('live.watch', { home: rng.pick(open).home }); continue; }
      if (!n || n.home !== s.home) continue;
      if (s.may === 'nothing') { if (rng.next() < busy / 6) { if (await m.tries('live.leave') === null) m.start = undefined; } else if (rng.next() < 0.004) await m.tries('live.speed', { speed: 4 }); continue; }
      const v = n.shared?.vote; if (v && !v.yes.includes(m.seat)) { await pause(2); await m.tries('live.vote', { yes: rng.next() < 0.85 }); await pause(2); continue; }
      // some see the walk-out to its end, others skip it
      if (n.phase === 'walk-out') { if (!n.shared?.people.find((p) => p.id === m.seat)?.ready && rng.next() < 0.05) await m.tries('live.resume'); continue; }
      if (n.phase === 'half-time' && !n.shared?.waiting && !n.shared?.people.find((p) => p.id === m.seat)?.ready) { await m.tries('live.resume'); await pause(2); continue; }
      if (n.phase === 'timeout' && n.shared?.caller === m.seat) { await pause(4); await m.tries('live.resume'); continue; }
      if (rng.next() > busy) continue;
      const x = rng.next();
      if (s.may === 'clock') { if (x < 0.3) await m.tries('live.speed', { speed: rng.pick([1, 2, 4] as const) }); else if (x < 0.4) await m.tries('live.skip'); }
      else if (s.watching) { const own = m.matches.find((q) => q.managers.includes(m.seat)); if (own && x < 0.4) await m.tries('live.watch', { home: own.home }); }
      else if (x < 0.1) await m.tries('live.timeout');
      else if (x < 0.4 && n.sheet) { const tired = n.on.slice(s.side * 11, s.side * 11 + 11).filter((p) => !p.off && n.sheet!.xi[0] !== p.id).sort((a, b) => a.energy - b.energy)[0], on = n.sheet.bench[1 + rng.int(0, 3)]; if (tired && on) await m.tries('live.sub', { off: tired.id, on }); }
      else if (x < 0.6 && n.sheet) { if (await m.tries('live.plan', { sheet: { ...n.sheet, plan: { ...n.sheet.plan, press: rng.int(0, 2) as 0 | 1 | 2, line: rng.int(0, 2) as 0 | 1 | 2 } } }) === null) changed++; }
      else if (x < 0.68 && n.sheet) await m.tries('live.swap', { a: n.sheet.xi[2]!, b: n.sheet.xi[3]! });
      else if (x < 0.8) { const other = m.matches.filter((q) => !q.over && !q.managers.includes(m.seat)); if (other.length) await m.tries('live.watch', { home: rng.pick(other).home }); }
      else if (x < 0.95) await m.tries('live.speed', { speed: rng.pick([1, 2, 4] as const) });
      else if (n.minute > 30) await m.tries('live.skip');
    }
    if (m.over && changed) check(m.over.changes.length >= changed, `${m.name}: a change on matchday ${round} is not in his report`);
  };

  /** Between two stops of time: answers, offers to clubs and to brothers, contracts. And nobody is sent what is another one's business. */
  const trade = async (here: Manager[]) => {
    const on = here.filter((m) => m.on); for (const m of on) m.heard = [];
    for (const m of on) {
      const h = await m.ask('home'); let d = await m.ask('deals');
      for (const b of d.bids.filter((q) => q.state === 'open')) {
        if (b.kind === 'clause' || b.kind === 'free') { if (rng.next() < 0.6) { const k = await m.tries('keep', { player: b.player }); if (k && !k.closed) await m.tries('renew', { player: b.player, wage: k.wantsWithout, ends: k.options.at(-1)!, clause: false }); } continue; }
        const x = rng.next(); await m.tries('bid', { id: b.id, answer: x < 0.5 ? 'yes' : x < 0.8 || b.kind === 'loan' ? 'no' : Math.round(b.fee * 1.1) + 5001, ...(b.brother && { brother: true }) });
      }
      const books = rng.next() < 0.4 ? await m.ask('money') : undefined;
      if (books) { for (const p of books.men.filter((q) => q.last && q.next === undefined).slice(0, 3)) { const k = await m.tries('keep', { player: p.id }); if (k && !k.closed) await m.tries('renew', { player: p.id, wage: k.wantsWithout, ends: k.options.at(-1)!, clause: false }); } if (h.window) { const p = rng.pick(books.men); if (p.loan === undefined) await m.tries('list', { player: p.id, price: Math.max(1000, p.worth) }); await m.tries('lending', { player: rng.pick(books.men).id, on: true }); } }
      if (h.window && rng.next() < 0.6) {
        const rows = (await m.ask('market')).filter((q) => q.club !== m.club), clubs = all.map((o) => o.club), stars = rows.filter((q) => q.club !== undefined && !clubs.includes(q.club) && q.price < 6e6 && q.wants < 60_000).sort((a, b) => b.price - a.price || a.id - b.id).slice(0, 3);
        for (const q of [rng.pick(stars), rng.pick(rows.filter((q) => q.club !== undefined && clubs.includes(q.club)))]) {
          const f = q && (await m.tries('deal', { player: q.id })); if (!f || f.closed || !f.comes || f.open || f.wants > f.wages) continue;
          const can = f.swap?.mine.filter((x) => x.value) ?? [], x = rng.next(), odd = 1 + 2 * rng.int(0, 480);
          if (x < 0.25 && f.loan && !f.loan.closed) { const t = rng.pick(f.loan.terms); await m.tries('offer', { player: q.id, fee: t.fee + odd, wage: 0, ends: '', loan: t.share }); }
          else if (x < 0.5 && can.length) { const g = rng.pick(can); await m.tries('offer', { player: q.id, fee: f.asks - g.value! + odd, wage: f.wants, ends: f.ends[2]!, give: [g.id] }); }
          else await m.tries('offer', { player: q.id, fee: f.club === undefined || f.summer?.only ? 0 : (f.pays ?? f.asks) + odd, wage: f.wants, ends: (f.summer?.only ? f.summer.ends : f.ends)[2]!, ...(f.summer?.only && { summer: true }) });
        }
      }
      d = await m.ask('deals'); for (const o of d.offers) if (o.state === 'done') did(o.brother ? 'has a man from a brother' : 'has a man from a club');
    }
    const has = await Promise.all(on.map(async (m) => ({ m, books: await m.ask('money'), offers: (await m.ask('deals')).offers.filter((o) => o.state === 'open' || o.state === 'asked') }))); for (const m of on) await Promise.all([m.ask('home'), m.ask('deals')]);
    for (const m of on) { const text = m.heard!.join('\n').replace(/"(id|player|wants|wage|capacity)":\d+/g, ''), seen = new Set(text.match(/\d{5,}/g)?.map(Number)); m.heard = undefined; for (const o of has) if (o.m !== m) { const his = o.offers.filter((q) => q.state === 'asked' && q.club === m.club).map((q) => q.fee); for (const v of [o.books.money, o.books.aside.money, ...o.offers.map((q) => q.fee)]) if (v % 1000 && !his.includes(v)) check(!seen.has(v), `${m.name} was sent something of ${o.m.name}’s: ${v}, ${JSON.stringify([o.books.money, o.books.aside.money, o.offers.map((q) => [q.name, q.club, q.fee, q.state])])}, in …${text.slice(Math.max(0, text.indexOf(String(v)) - 260), text.indexOf(String(v)) + 60)}…`); } }
  };
  /** The same deals after the power came back */
  const deals = async (here: Manager[]) => JSON.stringify(await Promise.all(here.map(async (m) => [await m.ask('deals'), await m.ask('money')])));

  const recount = (fixtures: FixtureView[], table: TableLine[], round: number, d: number) => {
    // the title group begins again at the cut, with a head start
    if (round >= LEAGUE.cut) table.slice(0, LEAGUE.group).forEach((r) => { let n = r.start!; for (const f of fixtures) if (f.round > LEAGUE.cut && f.score && (f.home === r.club || f.away === r.club)) { const by = (f.score[0] - f.score[1]) * (f.home === r.club ? 1 : -1); n += by > 0 ? (f.crown !== undefined && f.crown !== r.club ? 4 : 3) : by ? 0 : 1; } check(n === r.points, `division ${d}: the title group is wrong for club ${r.club}`); });
    const p = new Map<number, [number, number, number]>(); for (const f of fixtures) { check(!!f.score === f.round <= round, `division ${d}, matchday ${f.round}: a result is missing or too early`); if (!f.score) continue; const [a, b] = f.score; for (const [c, x, y] of [[f.home, a, b], [f.away, b, a]] as const) { const t = p.get(c) ?? [0, 0, 0]; p.set(c, [t[0] + 1, t[1] + (x > y ? (f.crown !== undefined && f.crown !== c ? 4 : 3) : x === y ? 1 : 0), t[2] + x - y]); } }
    for (const r of table) { const t = p.get(r.club)!; check(t[0] === r.played && (r.start || t[1] === r.points) && t[2] === r.scored - r.conceded, `division ${d}: the table is wrong for club ${r.club}`); }
  };

  try {
    await dan.connect(local());
    let_in((await dan.ask('host.new', { title: 'Season', seed: 'seven', name: 'Dan', g: 'm', face: 1, pin: dan.pin, club: dan.club })).lobby!);
    await dan.ask('host.keep', { name: 'Sam', club: sam.club }); await dan.ask('host.keep', { name: 'Leo', club: leo.club }); await dan.ask('host.start'); await dan.squad(); await dan.ask('host.timer', { seconds: 90 });
    for (let y = 0; y < years; y++) {
    const first = !y; let again = false; yr = 2026 + y; last = y < years - 1 ? 29 : most;
    let his: number[] = [];
    for (let round = 1; round <= last; round++) {
      // Leo is away for eight matchdays, and next year Sam for all of the January window. An evening ends, the league moves, and comes back.
      const who = first ? leo : sam, [a, b] = first ? [11, 18] : [16, 20], gone = round >= a && round <= b, here = gone ? all.filter((m) => m !== who) : all; if (round === a) { if (!who.on) await who.enter(address, code); his = (await who.ask('squad')).map((p) => p.id); who.drop(); }
      if (round === 9 || round === 23) { await stop(); for (const m of others()) m.drop(); await open(); }
      if (first && round === 20) await moves(sams, sam); if (first && round === 24) await moves(dans, dan);
      await evening(here);
      const homes = await Promise.all(here.map((m) => m.ask('home')));
      check(homes.every((h) => h.round === round - 1 && !h.live), `matchday ${round}: somebody is somewhere else`); /* two brothers can be in different divisions */ check([...Map.groupBy(homes, (h) => Math.min(...h.table.map((t) => t.club))).values()].every((g) => new Set(g.map((h) => JSON.stringify(h.table))).size === 1), `matchday ${round}: the tables differ`);
const missed = homes[here.indexOf(who)]?.missed; if (round === b + 1) {
        check(missed?.from === a && missed.to === b && missed.results.length === b - a + 1, `${who.name} should have missed ${a} to ${b}, not ${missed?.from} to ${missed?.to}`); did('caught up');
        // nobody took a man from him while he was away, except in a deal he had begun himself
        const now = new Set((await who.ask('squad')).map((p) => p.id)), d = await who.ask('deals'); for (const id of his) check(now.has(id) || d.offers.some((o) => o.give?.some((q) => q.id === id)) || d.bids.some((q) => q.player === id && q.state === 'done' && q.kind !== 'clause' && q.kind !== 'free') || d.loans.some((l) => l.id === id), `${who.name} was away and lost ${id}`);
      }
      const wants = new Map<Manager, number>(), own = await host.ask('fixtures', { round }), split = first && round >= 4 && !gone && !count.has('power cut between two kick-offs') && new Set(own.filter((f) => !f.score && here.some((m) => m.club === f.home || m.club === f.away)).map(when)).size > 1;
      for (const [i, m] of here.entries()) { if (homes[i]!.missed) await m.ask('seen'); if (rng.next() < 0.4) { const t = await m.tries('team.auto', { style: rng.pick(['possession', 'counter-attack', 'high press', 'balanced', 'low block'] as const) }); if (t) await m.tries('team.save', { sheet: t.sheet }); } if (!again && rng.next() < 0.35) { const f = rng.pick((await m.ask('fixtures', { round })).filter((q) => !q.score && !all.some((o) => o.club === q.home || o.club === q.away))); if (await m.tries('mark', { round, home: f.home, on: true }) === null) wants.set(m, f.home); } if (rng.next() < 0.3) for (const l of homes[i]!.inbox.slice(0, 2)) await m.tries('read', { id: l.id }); }
      for (const m of all) { m.over = undefined; m.start = undefined; m.now = undefined; m.next = -1; m.matches = []; m.seen.clear(); }
      hours = []; again = false;
const busy = 0.06 + rng.next() * 0.1, cut = first && ((round === 7 && !count.has('power cut')) || (round === 25 && (count.get('power cut') ?? 0) < 2) || (round === 27 && !count.has('stopped in the middle')));
      let playing: Promise<void>[] = [], turn = 0; const on = () => host.turns === turn;
      /** Everybody is ready. Time goes on to a kick-off, or only to the next news. */
      const goes = async () => {
        // now and then somebody does not press Ready, and the clock decides
        const slow = !gone && rng.next() < 0.1 ? rng.pick(others()) : undefined; if (slow) did('clock ran out'); turn = host.turns; await Promise.all(here.filter((m) => m !== slow).map((m) => m.tries('ready', { on: true })));
        await until(() => host.lobby!.playing || !on(), `time goes on before matchday ${round}`); playing = cut ? [] : here.map((m) => plays(m, busy, round));
        await until(() => (cut ? host.now : here.every((m) => m.now)) || !on(), `matchday ${round} kicks off`);
      };
      for (let i = 0; ; i++) {
        await trade(here);
        // the power fails in the middle of the first window, and nothing of the deals is lost
        if (first && round === 1 && i === 6) { const was = await deals(here); await at.kill(); for (const m of all) m.drop(); await at.start(); await host.connect(local()); await open(); await evening(here); check(was === await deals(here), 'a power cut in the window changed the deals'); did('power cut in a window'); }
        // or a line drops, and he comes back a little later
        if (!gone && rng.next() < 0.06) { const m = rng.pick(others()); m.drop(); await pause(5); await m.enter(address, code); did('line lost in a window'); }
        await goes(); if (on()) break;
        await Promise.all(playing); if ((await host.ask('home')).round >= round) break;
        did('time stopped for news'); if (i > 150) throw new Error(`matchday ${round} never comes`);
      }

      if (on() && first && ((round === 7 && !count.has('power cut')) || (round === 25 && (count.get('power cut') ?? 0) < 2))) { // a power cut in the middle of a match
        await until(() => host.now!.minute > 25, 'half an hour is played'); await at.kill(); for (const m of all) m.drop(); await at.start(); await host.connect(local()); await open(); did('power cut'); round--; again = true; continue;
      }
      if (split && on()) await until(() => hours.length > 1 || !on(), 'the second kick-off of the weekend');
      if (split && on()) { // and one between two kick-offs of the same weekend: what was played stays played
        await at.kill(); for (const m of all) m.drop(); await Promise.all(playing); await at.start(); await host.connect(local()); await open(); did('power cut between two kick-offs');
        const kept = (await host.ask('fixtures', { round })).filter((f) => f.score); check(kept.some((f) => when(f) === hours[0]), `matchday ${round}: the match of ${hours[0]} is lost`); for (const f of kept) same(`result ${f.round}/${f.home}`, f.score); round--; again = true; continue;
      }
      if (on() && first && round === 27 && !count.has('stopped in the middle')) { await until(() => host.now!.minute > 50, 'the second half'); await host.ask('host.stop'); did('stopped in the middle'); for (const m of others()) m.drop(); await open(); round--; again = true; continue; }
      // a line drops: for a moment, or for so long that the assistant takes over
      if (on() && rng.next() < 0.5) {
        const m = rng.pick(others().filter((q) => here.includes(q))), long = rng.next() < 0.5; await pause(20 + rng.next() * 60);
        if (!m.over && host.start && host.now?.phase !== 'full time' && host.now?.shared?.people.some((p) => p.id === m.seat)) {
          m.drop(); wants.delete(m); const sees = () => host.now?.shared?.people.find((p) => p.id === m.seat)?.state;
          // screens hear about it four times a second
          await pause(long ? 80 : 8); for (let i = 0; i < 20 && sees() === 'here'; i++) await pause(1);
          // only what the host hears now counts: he may have left the stands meanwhile, and then his last news is old
          const old = host.now; for (let i = 0; i < 40 && host.now === old; i++) await pause(1); const fresh = host.now !== old, s = host.now?.shared, seen = sees(), whistle = (host.now as LiveNow | undefined)?.phase === ('full time' as LiveNow['phase']) && s?.matches.every((q) => q.phase === 'full time');
          // after the last whistle nothing more is said about who is there
          if (!fresh) did('the host had looked away'); else if (!whistle && seen) check(seen === (long ? 'assistant' : 'lost'), `matchday ${round}: ${m.name} was gone ${long ? 'for long' : 'for a moment'}, and the host saw ${seen} at ${host.now?.minute}’, ${host.now?.phase}`);
          did(long ? 'line lost for a minute' : 'line lost for a moment'); await m.enter(address, code); playing.push(plays(m, busy, round));
        }
      }
      await Promise.all(playing);
      await until(() => !host.lobby!.playing, `matchday ${round} is saved`);
      // news between two kick-offs of the same matchday stops time too
      while ((await host.ask('home')).round < round) { did('time stopped between two kick-offs'); await evening(here); await trade(here); await goes(); await Promise.all(playing); await until(() => !host.lobby!.playing, `the rest of matchday ${round}`); }
      if (hours.length > 1) did('kick-offs at different times'); for (const [m, home] of wants) { check(m.seen.has(home), `matchday ${round}: ${m.name} marked a match and did not get to see it`); did('saw the match he marked'); }
      for (const f of [...(await host.ask('fixtures', { round, division: 1 })), ...(await host.ask('fixtures', { round, division: 2 }))]) same(`result ${f.round}/${f.home}`, f.score);
      const reports = await Promise.all(here.map((m) => m.ask('report', { round }))); for (const f of await host.ask('fixtures', { round, division: 1 })) for (const [i, r] of reports.entries()) if (f.home === here[i]!.club || f.away === here[i]!.club) check(String(f.score) === String(r.score) && r.goals.length === r.score[0] + r.score[1], `matchday ${round}: the report of ${here[i]!.name} has another score`);
      console.log(`${yr}, matchday ${round}: ${Math.round((performance.now() - began) / 1000)} s, server ${at.memory} MB, sent to Dan ${Math.round(dan.bytes / 1e6)} MB`);
    }
    await evening(all);
    const full = (d: 1 | 2, m = host) => Promise.all([m.ask('fixtures', { division: d }), m.ask('table', { division: d })]), end = [await full(1), await full(2)] as const;
    // one calendar for all: every day's weather, and every match on its day
    const months = [...new Set([...end[0][0], ...end[1][0]].map((f) => f.date.slice(0, 7)))], calendar = async () => { for (const m of all) if (m.on) for (const month of months) for (const d of await m.ask('calendar', { month })) if (d.date <= today) same(`weather of ${d.date}`, d.weather); };
    const today = (await host.ask('home')).date; await calendar();
    end.forEach(([f, t], i) => recount(f, t.table, last, i + 1));
    for (const m of all) { const h: Home = await m.ask('home'); check(h.round === last && h.over === (last === 29), `${m.name}: the end is not the end`); for (let r = 1; r <= last; r++) await m.ask('report', { round: r }).catch(() => check(false, `${m.name} has no report of matchday ${r}`)); }
    // everybody is ready once more: the summer goes by, and the same new season is there for all
    if (last === 29) {
      const old = [end[0][1].table, end[1][1].table].map((t) => t.map((r) => r.club));
      for (let i = 0; (await host.ask('home')).year === yr; i++) { if (i > 150) throw new Error('the summer never ends'); await trade(all); const t = host.turns; await Promise.all(all.map((m) => m.tries('ready', { on: true }))); await until(() => host.turns > t, 'the summer goes by'); }
      const next = await Promise.all([1, 2].map(async (d) => (await host.ask('table', { division: d as 1 | 2 })).table.map((r) => r.club)));
      const gone = movers(old, all.map((m) => m.club));
      check([...old[0]!.filter((c) => !gone.down.includes(c)), ...gone.up].every((c) => next[0]!.includes(c)), 'the wrong clubs changed divisions');
      for (const m of all) if (m.on) { const h: Home = await m.ask('home'); check(h.year === yr + 1 && h.round === 0 && !h.over && h.date === `${yr + 1}-07-01` && !!h.summer, `${m.name}: the new season is not there`); for (const x of [...h.summer!.up, ...h.summer!.down, ...h.summer!.champions]) same(`summer of ${h.summer!.up.indexOf(x)}/${h.summer!.down.indexOf(x)}/${h.summer!.champions.indexOf(x)}`, x); check((await m.ask('history'))[0]!.tables[0].every((r, i) => r.club === old[0]![i]), `${m.name}: the final table is not what was played`); }
      did('a summer went by');
    }
    if (y < years - 1) { for (const m of all) await m.ask('summer.seen'); continue; }
    const kept = last === 29 ? ([await full(1), await full(2)] as const) : end;
    await stop(); await at.kill(); for (const m of all) m.drop(); await at.start(); await host.connect(local()); await open(); await calendar();
    const after = [await full(1), await full(2)] as const, lines = (x: typeof end) => x.flatMap(([f, t]) => [...f, ...t.table, ...t.scorers].map((q) => JSON.stringify(q))), a = lines(kept), b = lines(after), other = a.findIndex((q, i) => q !== b[i]); check(other < 0, `the save is not what was played: ${a[other]} became ${b[other]}`);
    const place = [...end[0][1].table, ...end[1][1].table]; console.log(all.map((m) => { const r = place.find((t) => t.club === m.club)!; return `${m.name} finished ${r.place} with ${r.points} points`; }).join(', '));
    }
  } catch (e) { check(false, e instanceof Error ? e.stack ?? e.message : String(e)); } finally { for (const m of all) m.drop(); await dans.kill(); await sams.kill(); rmSync(dir, { recursive: true, force: true }); }
  console.log([...count].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${String(n).padStart(5)}  ${k}`).join('\n'));
  const kinds = Map.groupBy(told.keys(), (k) => k.split(' ')[0]!); console.log(`Compared every time they were seen: ${[...kinds].map(([k, v]) => `${v.length} × ${k}`).join(', ')}`);
  console.log(wrong.length ? `\n${wrong.length} WRONG:\n${[...new Set(wrong)].slice(0, 20).join('\n')}` : `\nNothing wrong in ${(years - 1) * 30 + last} matchdays, ${Math.round((performance.now() - began) / 1000)} seconds.`);
  process.exitCode = wrong.length ? 1 : 0;
}
