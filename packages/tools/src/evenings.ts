/** Three scripted managers play a whole season together, as brothers would: real connections, tactics, substitutions, votes, dropped lines,
 *  one of them away for weeks, a crash in the middle of a match, and the league handed to another computer and back.
 *  `npm run evenings`, or `npm run evenings -- 12 other-seed` for the first matchdays only. Plan: Multiplayer (v1), step 7. */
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
import type { Asked, FixtureView, Home, LiveNow, LiveStart, LobbyView, MatchNow, MatchReport, Place, Recap, TableLine } from '../../server/src/protocol.ts';

/** how long a second of the game lasts here, in milliseconds */
const SECOND = 25, me = fileURLToPath(import.meta.url);
if (process.argv[2] === 'host') {
  const site = await serve(new Game(process.argv[3]!, new Crew(3)), process.argv[3]!, 0, { log: (_, m, d) => { console.log(`TROUBLE ${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']);
  // it must not live on when the script is stopped
  process.on('disconnect', () => process.exit(1));
  site.room.second = SECOND; site.room.game.second = SECOND;
  console.log(`PORT ${site.port}`);
} else await season(Number(process.argv[2]) || 38, process.argv[3] ?? 'evenings');

async function season(last: number, seed: string): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'bl-evenings-')), rng = createRng(seed), wrong: string[] = [], count = new Map<string, number>(), began = performance.now();
  const did = (what: string) => { count.set(what, (count.get(what) ?? 0) + 1); }, check = (ok: unknown, what: string) => { if (!ok) { wrong.push(what); console.log(`  WRONG: ${what}`); } };
  const pause = (seconds: number) => new Promise((r) => setTimeout(r, seconds * SECOND));
  const until = async <T>(f: () => T | undefined | false, what: string, ms = 30_000): Promise<T> => { const end = performance.now() + ms; for (;;) { const v = f(); if (v) return v; if (performance.now() > end) throw new Error(`Waited too long: ${what}`); await new Promise((r) => setTimeout(r, 4)); } };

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
    w: WebSocket | undefined; key: string | undefined; lobby: LobbyView | undefined; now: LiveNow | undefined; start: LiveStart | undefined; over: MatchReport | undefined; matches: MatchNow[] = []; recap: Recap | undefined; bytes = 0; next = -1;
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
    async #watch(): Promise<void> { const s = await this.tries('live'); if (s) { this.start = s; } }
    #frames(d: Buffer): void {
      const from = d.readDoubleLE(0), n = (d.length - 64) / 150;
      check(Number.isInteger(n), `${this.name}: a piece of the match has a strange size`);
      // a jump to the end leaves out what no screen can show any more
      if (this.next >= 0 && n > 0 && n < 2401) check(from <= this.next, `${this.name}: a hole in the match, ${this.next} to ${from}`);
      if (n > 0) this.next = from + n;
    }
    #heard(text: string): void {
      const x = JSON.parse(text) as { id?: number; data?: unknown; error?: string; type?: string; place?: Place; now?: LiveNow; report?: MatchReport; matches?: MatchNow[]; recap?: Recap; text?: string };
      if (x.id !== undefined) { const a = this.#asked.get(x.id); this.#asked.delete(x.id); if (x.error) a?.no(new Error(x.error)); else a?.ok(x.data); return; }
      if (x.type === 'place') { this.lobby = x.place!.lobby; if (this.seat !== this.lobby?.host) check(!this.lobby?.code, `${this.name} was sent the code`); }
      else if (x.type === 'kickoff') { this.next = -1; this.start = undefined; void this.#watch(); }
      else if (x.type === 'matches') this.matches = x.matches!;
      else if (x.type === 'ended') { this.start = undefined; did('watched to the end'); }
      else if (x.type === 'live') {
        this.now = x.now;
        // only his own team sheet and his own men's energy, whatever he is watching
        if (this.#own.size && (x.now!.sheet?.xi.some((id) => !this.#own.has(id)) || x.now!.on.some((p) => p.energy > 0 && !this.#own.has(p.id)))) check(false, `${this.name} was sent a secret`);
      } else if (x.type === 'over') { this.over = x.report; this.start = undefined; } else if (x.type === 'recap') this.recap = x.recap; else if (x.type === 'problem') check(false, `${this.name} was told: ${x.text}`);
    }
  }

  const dans = await new Computer(join(dir, 'dan')).start(), sams = await new Computer(join(dir, 'sam')).start();
  let at = dans;
  const dan = new Manager(1, 'Dan', 10), sam = new Manager(2, 'Sam', 9), leo = new Manager(3, 'Leo', 15), all = [dan, sam, leo];
  let host = dan, address = '', code = '';
  const local = () => `http://127.0.0.1:${at.port}`, others = () => all.filter((m) => m !== host), let_in = (l: LobbyView) => { address = l.addresses![0]!; code = l.code!; };
  const open = async () => { const [s] = (await host.ask('saves')).filter((q) => !q.handed); let_in((await host.ask('host.open', { file: s!.file })).lobby!); if (!(await host.ask('home')).over) await host.ask('host.timer', { seconds: 90 }); };
  const evening = async (here: Manager[]) => { for (const m of here) if (m !== host && !m.on) await m.enter(address, code); };
  /** the end of an evening: the same recap for all, and it agrees with the table */
  const stop = async (hand?: Manager) => {
    const tables = (await host.ask('home')).table, inside = all.filter((m) => m.on); for (const m of all) m.recap = undefined;
    const file = hand ? (await host.ask('host.hand', { to: hand.seat })).file : (await host.ask('host.stop'), undefined);
    for (const m of inside) await until(() => m.recap, `${m.name} sees the recap`);
    check(new Set(inside.map((m) => JSON.stringify(m.recap))).size === 1, 'the recap differs'); for (const p of host.recap!.people) check(p.place === tables.find((t) => t.club === p.club)!.place, `the recap has the wrong place for ${p.name}`);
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

  const recount = (fixtures: FixtureView[], table: TableLine[], round: number, d: number) => {
    const p = new Map<number, [number, number, number]>(); for (const f of fixtures) { check(!!f.score === f.round <= round, `division ${d}, matchday ${f.round}: a result is missing or too early`); if (!f.score) continue; const [a, b] = f.score; for (const [c, x, y] of [[f.home, a, b], [f.away, b, a]] as const) { const t = p.get(c) ?? [0, 0, 0]; p.set(c, [t[0] + 1, t[1] + (x > y ? 3 : x === y ? 1 : 0), t[2] + x - y]); } }
    for (const r of table) { const t = p.get(r.club)!; check(t[0] === r.played && t[1] === r.points && t[2] === r.scored - r.conceded, `division ${d}: the table is wrong for club ${r.club}`); }
  };

  try {
    await dan.connect(local());
    let_in((await dan.ask('host.new', { title: 'Season', seed: 'seven', name: 'Dan', g: 'm', face: 1, pin: dan.pin, club: dan.club })).lobby!);
    await dan.ask('host.keep', { name: 'Sam', club: sam.club }); await dan.ask('host.keep', { name: 'Leo', club: leo.club }); await dan.ask('host.start'); await dan.squad(); await dan.ask('host.timer', { seconds: 90 });
    for (let round = 1; round <= last; round++) {
      // Leo is away for eight matchdays. An evening ends, the league moves, and comes back.
      const gone = round >= 11 && round <= 18, here = gone ? [dan, sam] : all; if (round === 11) leo.drop();
      if (round === 9 || round === 31) { await stop(); for (const m of others()) m.drop(); await open(); }
      if (round === 20) await moves(sams, sam); if (round === 28) await moves(dans, dan);
      await evening(here);
      const homes = await Promise.all(here.map((m) => m.ask('home')));
      check(homes.every((h) => h.round === round - 1 && !h.live), `matchday ${round}: somebody is somewhere else`); check(new Set(homes.map((h) => JSON.stringify(h.table))).size === 1, `matchday ${round}: the tables differ`);
      const missed = homes[here.indexOf(leo)]?.missed; if (round === 19) { check(missed?.from === 11 && missed.to === 18 && missed.results.length === 8, `Leo should have missed 11 to 18, not ${missed?.from} to ${missed?.to}`); did('caught up'); }
      for (const [i, m] of here.entries()) { if (homes[i]!.missed) await m.ask('seen'); if (rng.next() < 0.4) { const t = await m.tries('team.auto', { style: rng.pick(['possession', 'counter-attack', 'high press', 'balanced', 'low block'] as const) }); if (t) await m.tries('team.save', { sheet: t.sheet }); } if (rng.next() < 0.35) { const f = rng.pick((await m.ask('fixtures', { round })).filter((q) => !q.score && !all.some((o) => o.club === q.home || o.club === q.away))); await m.tries('mark', { round, home: f.home, on: true }); } if (rng.next() < 0.3) for (const l of homes[i]!.inbox.slice(0, 2)) await m.tries('read', { id: l.id }); }
      for (const m of all) { m.over = undefined; m.start = undefined; m.now = undefined; m.next = -1; m.matches = []; }
      // now and then somebody does not press Ready, and the clock decides
      const slow = !gone && rng.next() < 0.15 ? rng.pick(others()) : undefined; if (slow) did('clock ran out'); await Promise.all(here.filter((m) => m !== slow).map((m) => m.tries('ready', { on: true })));
      await until(() => host.lobby!.playing, `matchday ${round} begins`);
      const busy = 0.06 + rng.next() * 0.1, cut = (round === 7 && !count.has('power cut')) || (round === 25 && (count.get('power cut') ?? 0) < 2) || (round === 33 && !count.has('stopped in the middle')), playing = cut ? [] : here.map((m) => plays(m, busy, round));
      await until(() => (cut ? host.now : here.every((m) => m.now)), `matchday ${round} kicks off`, 60_000);

      if ((round === 7 && !count.has('power cut')) || (round === 25 && (count.get('power cut') ?? 0) < 2)) { // a power cut in the middle of a match
        await until(() => host.now!.minute > 25, 'half an hour is played'); await at.kill(); for (const m of all) m.drop(); await at.start(); await host.connect(local()); await open(); did('power cut'); round--; continue;
      }
      if (round === 33 && !count.has('stopped in the middle')) { await until(() => host.now!.minute > 50, 'the second half'); await host.ask('host.stop'); did('stopped in the middle'); for (const m of others()) m.drop(); await open(); round--; continue; }
      // a line drops: for a moment, or for so long that the assistant takes over
      if (rng.next() < 0.5) {
        const m = rng.pick(others().filter((q) => here.includes(q))), long = rng.next() < 0.5; await pause(20 + rng.next() * 60);
        if (!m.over && host.start && host.now?.phase !== 'full time' && host.now?.shared?.people.some((p) => p.id === m.seat)) {
          m.drop(); const sees = () => host.now?.shared?.people.find((p) => p.id === m.seat)?.state;
          // screens hear about it four times a second
          await pause(long ? 80 : 8); for (let i = 0; i < 20 && sees() === 'here'; i++) await pause(1); const s = host.now?.shared, seen = sees(), whistle = (host.now as LiveNow | undefined)?.phase === ('full time' as LiveNow['phase']) && s?.matches.every((q) => q.phase === 'full time');
          // after the last whistle nothing more is said about who is there
          if (!whistle && seen) check(seen === (long ? 'assistant' : 'lost'), `matchday ${round}: ${m.name} was gone ${long ? 'for long' : 'for a moment'}, and the host saw ${seen} at ${host.now?.minute}’, ${host.now?.phase}`);
          did(long ? 'line lost for a minute' : 'line lost for a moment'); await m.enter(address, code); playing.push(plays(m, busy, round));
        }
      }
      await Promise.all(playing);
      await until(() => !host.lobby!.playing, `matchday ${round} is saved`);
      const reports = await Promise.all(here.map((m) => m.ask('report', { round }))); for (const f of await host.ask('fixtures', { round, division: 1 })) for (const [i, r] of reports.entries()) if (f.home === here[i]!.club || f.away === here[i]!.club) check(String(f.score) === String(r.score) && r.goals.length === r.score[0] + r.score[1], `matchday ${round}: the report of ${here[i]!.name} has another score`);
      console.log(`matchday ${round}: ${Math.round((performance.now() - began) / 1000)} s, server ${at.memory} MB, sent to Dan ${Math.round(dan.bytes / 1e6)} MB`);
    }
    await evening(all);
    const full = (d: 1 | 2, m = host) => Promise.all([m.ask('fixtures', { division: d }), m.ask('table', { division: d })]), end = [await full(1), await full(2)] as const;
    end.forEach(([f, t], i) => recount(f, t.table, last, i + 1));
    for (const m of all) { const h: Home = await m.ask('home'); check(h.round === last && h.over === (last === 38), `${m.name}: the end is not the end`); for (let r = 1; r <= last; r++) await m.ask('report', { round: r }).catch(() => check(false, `${m.name} has no report of matchday ${r}`)); }
    if (last === 38) check(await host.ask('ready', { on: true }).then(() => false, (e: Error) => /season is over/.test(e.message)), 'a 39th matchday could be started');
    await stop(); await at.kill(); for (const m of all) m.drop(); await at.start(); await host.connect(local()); await open();
    const again = [await full(1), await full(2)] as const, lines = (x: typeof end) => x.flatMap(([f, t]) => [...f, ...t.table, ...t.scorers].map((q) => JSON.stringify(q))), a = lines(end), b = lines(again), other = a.findIndex((q, i) => q !== b[i]); check(other < 0, `the save is not what was played: ${a[other]} became ${b[other]}`);
    const place = end[0][1].table; console.log(all.map((m) => { const r = place.find((t) => t.club === m.club)!; return `${m.name} finished ${r.place} with ${r.points} points`; }).join(', '));
  } catch (e) { check(false, e instanceof Error ? e.stack ?? e.message : String(e)); } finally { for (const m of all) m.drop(); await dans.kill(); await sams.kill(); rmSync(dir, { recursive: true, force: true }); }
  console.log([...count].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${String(n).padStart(5)}  ${k}`).join('\n'));
  console.log(wrong.length ? `\n${wrong.length} WRONG:\n${[...new Set(wrong)].slice(0, 20).join('\n')}` : `\nNothing wrong in ${last} matchdays, ${Math.round((performance.now() - began) / 1000)} seconds.`);
  process.exitCode = wrong.length ? 1 : 0;
}
