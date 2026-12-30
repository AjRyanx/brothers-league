/** Who may come in, and whose screen is whose. Every message passes here before it reaches the game. Plan: Multiplayer (v1). */
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { makeLook, type Wear, wearOf } from '@bl/art';
import { type Game, HOST, Refused } from './game.ts';
import { WAIT, Waiting } from './waiting.ts';
import type { Asked, ClubView, Command, LobbyView, Newcomer, Place, RoomCommands } from './protocol.ts';

/** One connected screen. `local` means it is on the computer that runs the game, and only that one can be the host. */
export interface Link { local: boolean; from: string; seat?: number; /** he has given the join code */ passed?: boolean; send(text: string): void; close(): void }
/** Opens the game to the home network, and shuts it again. Gives the addresses to type in. */
export interface Doors { open(): Promise<string[]>; shut(): Promise<void> }
export const ROOM = { most: 3, /** wrong codes or PINs in a row, and how long to wait after them */ tries: 5, wait: 60_000, /** so many clubs to choose from, out of Division 1 without its best and worst four */ clubs: 6, edge: 4 };

interface Draft { title: string; seed: string; people: { id: number; name: string; g: 'm' | 'f'; face: number; wear?: Wear; pin?: string; club?: number }[]; keys: Map<string, number>; note?: string }
type Args<K extends keyof RoomCommands> = RoomCommands[K][0];
const no = (message: string): never => { throw new Refused(message); };
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', newCode = () => Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]!).join('');
const print = (key: string) => createHash('sha256').update(key).digest('hex');
export const scramble = (pin: string, salt = randomBytes(12).toString('hex')): string => `${salt}:${scryptSync(pin, salt, 32).toString('hex')}`;
const matches = (pin: string, kept: string): boolean => { const a = Buffer.from(scramble(pin, kept.split(':')[0])), b = Buffer.from(kept); return a.length === b.length && timingSafeEqual(a, b); };
const pinOf = (v: unknown): string => (/^\d{4}$/.test(String(v ?? '')) ? String(v) : no('A PIN is four numbers'));
const nameOf = (v: unknown): string => String(v ?? '').trim().slice(0, 30) || no('Give a name');

/** What somebody is doing while teams are handed in. That everybody was ready before says nothing now. */
const standing = (id: number, w: Waiting, d: { in: Set<number> }, now: number) => (w.absent(id, now) ? 'away' : d.in.has(id) ? 'ready' : w.present(id) ? 'choosing' : 'lost');
export class Room {
  readonly game: Game; readonly doors: Doors; readonly links = new Set<Link>();
  /** the page the screens should be running, to notice an old one */
  page: () => string | undefined = () => undefined;
  now = () => Date.now();
  /** for the log */
  trouble: (e: unknown) => void = () => {};
  /** how long a second lasts: shorter in tests */
  second = 1000;
  /** before a match is watched, whoever plays in it hands in his team. Off in tests that are about something else. */
  dressing = true;
  /** matchdays are watched. Without this they are played by result. */
  live = true;
  #open: { code: string; addresses: string[]; draft?: Draft; /** once the league has started */ wait?: Waiting; playing?: boolean; dress?: { ids: number[]; in: Set<number>; /** the teams go in then, as they are saved */ until?: number; done: () => void }; said?: string; /** the season and the matchdays that were played before this evening */ from: { year: number; round: number } } | undefined;
  #alarm: ReturnType<typeof setTimeout> | undefined;
  #busy = false;
  #wrong = new Map<string, { n: number; until: number }>();
  #clubs: { seed: string; views: ClubView[] } | undefined;
  constructor(game: Game, doors: Doors) { this.game = game; this.doors = doors; }

  join(link: Link): void { if (link.local) { link.seat = this.game.host; link.passed = true; } this.links.add(link); /* the host is back as soon as his page is */ if (link.local && this.#open) this.#changed(link); }
  /** The host's own computer always has the host's seat, and that can be another one after a handover */
  #seats(): void { for (const l of this.links) if (l.local) l.seat = this.game.host; }
  leave(link: Link): void { this.links.delete(link); if (link.seat !== undefined) this.#changed(); }
  /** the program is stopping */
  close(): void { clearTimeout(this.#alarm); this.#open = undefined; }

  async run<K extends keyof Asked>(link: Link, cmd: K, args: Asked[K][0]): Promise<Asked[K][1]> {
    if (Object.hasOwn(this.#commands, cmd)) {
      const host = cmd.startsWith('host.');
      if (host && !link.local) no('Only the host can do that');
      if (host && this.#busy) no('One moment, that is still being done');
      if (!link.local && !this.#open) no('Nobody is hosting');
      if (host) this.#busy = true;
      try { return (await (this.#commands[cmd as keyof RoomCommands] as (a: unknown, l: Link) => unknown)(args ?? {}, link)) as Asked[K][1]; } finally { if (host) this.#busy = false; }
    }
    if (link.seat === undefined) no('Sign in first');
    if (!link.local && (!this.#open || this.#open.draft)) no('The league has not started yet');
    if (this.#open && (cmd === 'kickoff' || cmd === 'quick' || cmd === 'sim')) no('Press Ready. The matchday starts when everybody is.');
    // his own computer cannot swap the league from under his brothers
    if (this.#open && ['new', 'open', 'close'].includes(cmd)) no('You are hosting a league. Stop hosting first, under Online.');
    if (cmd === 'open' && (await this.game.run('saves', undefined)).some((s) => s.online && !s.handed && s.file === (args as { file: string }).file)) no('That league is played together. Open it under Online.');
    // opening another league may change whose computer this is
    const swaps = link.local && ['new', 'open', 'close'].includes(cmd);
    try { return (await this.game.run(cmd as Command, args as never, swaps ? this.game.host : link.seat)) as Asked[K][1]; } finally { if (swaps) this.#seats(); }
  }
  #commands: { [K in keyof RoomCommands]: (a: Args<K>, link: Link) => RoomCommands[K][1] | Promise<RoomCommands[K][1]> } = {
    hello: (a, link) => {
      const right = this.page();
      if (right && typeof a?.page === 'string' && a.page.startsWith('/assets/') && !right.includes(a.page)) return { ...this.#place(link), reload: true };
      if (!link.local && a?.key && link.seat === undefined) {
        const key = print(String(a.key)), d = this.#open!.draft, seat = d ? d.keys.get(key) : this.game.remembered(key);
        if (seat !== undefined && seat !== (d ? HOST : this.game.host)) { link.seat = seat; link.passed = true; this.#changed(link); }
      }
      return this.#place(link);
    },
    'host.new': async (a, link) => {
      if (this.#open) no('You are hosting already');
      const title = String(a.title ?? '').trim().slice(0, 40) || no('Give the league a name'), me = { id: HOST, ...this.#newcomer(a, String(a.seed ?? '').slice(0, 40) || 'league') };
      await this.#start({ title, seed: String(a.seed ?? '').slice(0, 40) || 'league', people: [me], keys: new Map() });
      return this.#place(link);
    },
    'host.open': async ({ file }, link) => {
      if (this.#open) no('You are hosting already');
      if (!(await this.game.run('saves', undefined)).some((s) => s.online && s.file === file)) no('That is not a league to play together');
      if (this.game.outdated(file)) no('There is a newer copy of this league on this computer. Open that one.');
      await this.#start(undefined, file);
      return this.#place(link);
    },
    'host.clubs': ({ seed }) => this.#views(String(seed ?? '').slice(0, 40) || 'league'),
    'host.stop': async () => {
      if (!this.#open) no('You are not hosting');
      await this.#stop();
      return null;
    },
    'host.hand': async ({ to }) => {
      const o = this.#open;
      if (!o || o.draft) no('Open the league first');
      if (o!.playing) no('The matchday is being played');
      const file = this.game.hand(to);
      await this.#stop();
      return { file };
    },
    'host.back': ({ file }) => { if (this.#open) no('You are hosting a league. Stop hosting first.'); this.game.takeBack(String(file)); this.#seats(); return null; },
    'host.keep': ({ name, club }) => { const d = this.#draft(); if (d.people.length >= ROOM.most) no(`A league has at most ${ROOM.most} managers`); const n = nameOf(name); this.#free(d, n); d.people.push({ id: this.#nextId(d), name: n, g: 'm', face: randomInt(1, 999), club: this.#fair(d.seed, club) }); this.#tell(); return null; },
    'host.drop': ({ id }) => {
      const d = this.#draft();
      if (id === HOST) no('You cannot leave your own league');
      d.people = d.people.filter((p) => p.id !== id); for (const [k, v] of d.keys) if (v === id) d.keys.delete(k);
      for (const l of this.links) if (!l.local && l.seat === id) { l.seat = undefined; this.#send(l); }
      this.#tell(); return null;
    },
    'host.start': () => {
      const d = this.#draft();
      d.note = undefined;
      if (d.people.length < 2) no('Wait for a brother, or keep a club for him');
      const none = d.people.find((p) => p.club === undefined);
      if (none) no(`${none.name} has no club yet`);
      const lots: string[] = [], views = this.#views(d.seed);
      for (const club of new Set(d.people.map((p) => p.club!))) {
        const want = d.people.filter((p) => p.club === club);
        if (want.length < 2) continue;
        const wins = want[randomInt(want.length)]!, others = want.filter((p) => p !== wins);
        for (const p of others) p.club = undefined;
        lots.push(`${want.map((p) => p.name).join(' and ')} wanted ${views.find((c) => c.id === club)!.name}. The draw gave it to ${wins.name}. ${others.map((p) => p.name).join(' and ')} must pick again.`);
      }
      if (lots.length) { d.note = lots.join(' '); this.#tell(); return null; }
      this.game.create(d.title, d.seed, d.people.map((p) => ({ name: p.name, club: p.club!, g: p.g, face: p.face, wear: p.wear, pin: p.pin })), true);
      // the league numbers its seats without gaps
      const seat = new Map(d.people.map((p, i) => [p.id, HOST + i]));
      for (const [key, id] of d.keys) this.game.remember(key, seat.get(id)!);
      for (const l of this.links) if (!l.local && l.seat !== undefined) l.seat = seat.get(l.seat);
      this.#open!.draft = undefined;
      this.#seats();
      this.#meet();
      this.#changed(); return null;
    },
    'host.more': () => { const d = this.#open?.dress; if (d) { if (d.until === undefined) no('The clock is not running'); d.until! += WAIT.more; this.#say(`${this.#name(this.game.host)} added a minute`); return null; } const w = this.#before(); if (!w.more(WAIT.more)) no('The clock is not running'); this.#say(`${this.#name(this.game.host)} added a minute`); return null; },
    'host.timer': ({ seconds }) => { const w = this.#before(); if (!(WAIT.choices as readonly number[]).includes(seconds)) no('That is not one of the choices'); w.limit(seconds, this.#time()); this.game.setTimer(seconds); this.#say(seconds ? `${this.#name(this.game.host)} set the time to get ready to ${seconds < 120 ? `${seconds} seconds` : `${seconds / 60} minutes`}` : `${this.#name(this.game.host)} turned the clock off`); return null; },
    'host.go': async () => { const d = this.#open?.dress; if (d) { d.done(); return null; } this.#before(); const day = this.#play(`${this.#name(this.game.host)} started the matchday`); if (!this.live) await day; return null; },
    ready: ({ on }, link) => { const d = this.#open?.dress; if (d) { const id = link.seat ?? no('Sign in first'); if (!d.ids.includes(id)) no('The matchday is being played'); this.#open!.wait!.away(id, false, this.#time()); if (on) d.in.add(id); else d.in.delete(id); this.#changed(); return null; } const w = this.#before(); w.ready(link.seat ?? no('Sign in first'), !!on, this.#time()); this.#changed(); return null; },
    // also during a match: then the assistant takes over at once
    away: ({ on, until, saved, rules, early }, link) => { const w = this.#open?.wait ?? no('The league has not started yet'), id = link.seat ?? no('Sign in first'); if (on && until) this.game.startHoliday(id, until, !!saved, rules, early ?? []); else if (!on) this.game.finishHoliday(id); w.away(id, !!on, this.#time()); this.#say(`${this.#name(id)} is ${on ? until ? `away until ${until}. The assistant takes over` : 'away. The assistant takes over' : 'back'}`); return null; },
    'join.code': ({ code }, link) => { this.#guarded(link, () => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '') === this.#open!.code, 'That is not the code on the host’s screen'); link.passed = true; return this.#place(link); },
    'join.new': (a, link) => {
      if (!link.passed) no('Give the join code first');
      if (link.seat !== undefined) no('You are signed in already');
      const d = this.#draft();
      if (d.people.length >= ROOM.most) no('All the places are taken');
      const me = { id: this.#nextId(d), ...this.#newcomer(a, d.seed) };
      this.#free(d, me.name);
      d.people.push(me);
      return this.#signed(link, me.id);
    },
    'join.sign': ({ id, pin }, link) => {
      if (!link.passed) no('Give the join code first');
      if (link.seat !== undefined) no('You are signed in already');
      const d = this.#open!.draft, who = id === (d ? HOST : this.game.host) ? no('The host plays on his own computer') : (d ? d.people : this.game.league()!.seats).find((p) => p.id === id) ?? no('He is not in this league'), typed = pinOf(pin), kept = who.pin;
      if (kept) this.#guarded(link, () => matches(typed, kept), 'That is not your PIN');
      else if (d) d.people.find((p) => p.id === id)!.pin = scramble(typed); else this.game.setPin(id, scramble(typed));
      return this.#signed(link, id);
    },
    'lobby.club': ({ club }, link) => { const d = this.#draft(), me = d.people.find((p) => p.id === link.seat) ?? no('Sign in first'); me.club = this.#fair(d.seed, club); if (!d.people.some((p) => p.club === undefined)) d.note = undefined; this.#tell(); return null; },
    'lobby.clubs': (_, link) => { if (!link.passed) no('Give the join code first'); const d = this.#draft(); return this.#views(d.seed); },
    'lobby.face': ({ g, face, wear }, link) => { if (!link.passed) no('Give the join code first'); return this.#look(this.#draft().seed, g, face, wearOf(wear)); },
  };

  /** A file from a brother, from the host's own computer */
  accept(bytes: Uint8Array): string { if (this.#open) no('You are hosting a league. Stop hosting first.'); try { return this.game.accept(bytes); } finally { this.#seats(); } }
  /** The end of the evening. Everybody sees what it brought before the door shuts. */
  async #stop(): Promise<void> {
    const o = this.#open!, league = o.draft ? undefined : this.game.league(), recap = league && (league.year > o.from.year || league.round > o.from.round || league.handed) ? this.game.recap(o.from.round, o.from.year) : undefined;
    clearTimeout(this.#alarm);
    await this.game.run('close', undefined);
    o.dress?.done();
    this.#open = undefined;
    this.#seats();
    if (recap) for (const l of this.links) if (l.seat !== undefined) l.send(JSON.stringify({ type: 'recap', recap }));
    await this.doors.shut();
    for (const l of this.links) if (!l.local) l.close();
  }
  #time(): number { return performance.now() / this.second; }
  #name(id: number): string { return this.game.league()?.seats.find((s) => s.id === id)?.name ?? ''; }
  /** From here on the league waits for people before each matchday */
  #meet(): void { const league = this.game.league()!; this.#open!.wait = new Waiting(league.seats.map((s) => s.id), league.timer); for (const h of this.game.holidays()) this.#open!.wait.away(h.id, true, this.#time()); }
  /** The time between matches, when everybody may still change his mind */
  #before(): Waiting { const o = this.#open; if (!o?.wait) return no('The league has not started yet'); if (o.playing) no('The matchday is being played'); return o.wait; }
  #say(what: string): void { if (this.#open) this.#open.said = what; this.#changed(); }
  /** Somebody came, went, or pressed something: is it time to play, and when to look again? */
  #changed(but?: Link): void {
    const o = this.#open, w = o?.wait;
    clearTimeout(this.#alarm);
    if (o && w) {
      const now = this.#time(), here = new Set([...this.links].map((l) => l.seat));
      for (const s of this.game.league()?.seats ?? []) w.here(s.id, here.has(s.id), now);
      for (const holiday of this.game.holidays()) {
        const reason = this.game.holidayReason(holiday.id);
        if (reason) { this.game.finishHoliday(holiday.id); w.away(holiday.id, false, now); o.said = `${this.#name(holiday.id)} is back from holiday`; }
        else w.away(holiday.id, true, now);
      }
      const d = o.dress;
      if (d) {
        // whoever has left is not waited for: his saved team plays
        if (d.ids.every((id) => d.in.has(id) || w.absent(id, now)) || (d.until !== undefined && now >= d.until)) { d.done(); return; }
        const next = [w.lostUntil(now), d.until].filter((x) => x !== undefined);
        if (next.length) this.#alarm = setTimeout(() => this.#changed(), Math.max(1, (Math.min(...next) - now) * this.second + 1));
      }
      if (!o.playing) {
        if (w.due(now)) { void this.#play(); return; }
        const next = w.next(now);
        if (next !== undefined) this.#alarm = setTimeout(() => this.#changed(), Math.max(1, (next - now) * this.second + 1));
      }
    }
    this.#tell(but);
  }
  /** Time stands at a kick-off until the teams of these are in, or the time to get ready is up */
  #dress(ids: number[]): Promise<void> {
    const o = this.#open;
    if (!o) return Promise.resolve();
    o.said = undefined;
    return new Promise((ok) => {
      o.dress = { ids, in: new Set(), ...(o.wait!.timer && { until: this.#time() + o.wait!.timer }), done: () => { if (!o.dress) return; o.dress = undefined; o.said = undefined; clearTimeout(this.#alarm); if (this.#open === o) this.#tell(); ok(); } };
      this.#changed();
    });
  }
  async #play(said?: string): Promise<void> {
    const o = this.#open!, w = o.wait!, now = this.#time(), away = new Set(this.game.league()!.seats.map((s) => s.id).filter((id) => w.of(id, now) === 'away'));
    clearTimeout(this.#alarm);
    o.playing = true; o.said = said;
    this.#tell();
    const presence = { here: (id: number) => w.present(id), absent: (id: number) => w.absent(id, this.#time()) };
    try { await (this.live ? this.game.together(away, presence, this.dressing ? (ids) => this.#dress(ids) : undefined) : this.game.matchday(away)); o.said = undefined; } catch (e) { o.said = e instanceof Refused ? e.message : 'The matchday could not be played'; if (!(e instanceof Refused)) this.trouble(e); }
    finally { this.game.recordAwayProgress(); o.playing = false; w.again(); if (this.game.tonight && w.timer) w.round(this.#time()); /* nobody needs to hear of a league that is being closed */ if (this.#open === o && this.game.league()) this.#changed(); }
  }

  /** Tells everybody inside what has changed */
  #tell(but?: Link): void { if (this.#open) for (const l of this.links) if (l !== but) this.#send(l); }
  #send(l: Link): void { if (l.passed) l.send(JSON.stringify({ type: 'place', place: this.#place(l) })); }
  #place(l: Link): Place { return { host: l.local, stage: l.seat !== undefined ? 'signed' : l.passed ? 'name' : 'code', me: l.seat, lobby: l.passed ? this.#view(l) : undefined }; }
  /** What is said here goes to everybody with the code, so nothing private belongs in it */
  #view(to: Link): LobbyView | undefined {
    const o = this.#open;
    if (!o) return undefined;
    const d = o.draft, league = this.game.league(), here = new Set([...this.links].map((l) => l.seat)), people = d ? d.people.map((p) => ({ ...p, look: this.#look(d.seed, p.g, p.face, p.wear) })) : league?.seats ?? [];
    const w = o.wait, now = this.#time();
    return { host: d ? HOST : this.game.host, league: d || !league ? undefined : { id: league.id, copy: league.copy }, title: d?.title ?? league?.name ?? '', started: !d, note: d?.note, playing: !!o.playing && !o.dress, ...(o.dress && { dressing: { ids: o.dress.ids, in: [...o.dress.in] } }), left: o.dress ? (o.dress.until === undefined ? undefined : Math.max(0, Math.round(o.dress.until - now))) : w?.until === undefined || o.playing ? undefined : Math.max(0, Math.round(w.until - now)), timer: w?.timer ?? WAIT.timer, said: o.said, people: people.map((p) => { const until = league ? this.game.holidayUntil(p.id) : undefined; return { state: w ? (o.dress ? standing(p.id, w, o.dress, now) : w.of(p.id, now)) : here.has(p.id) ? ('choosing' as const) : ('away' as const), id: p.id, name: p.name, look: p.look, g: p.g, club: p.club, ...(until && { awayUntil: until }), here: here.has(p.id), kept: !p.pin, clash: p.club !== undefined && people.some((q) => q !== p && q.club === p.club) }; }), ...(to.local ? { code: o.code, addresses: o.addresses } : {}) };
  }
  async #start(draft?: Draft, file?: string): Promise<void> {
    if (file) await this.game.run('open', { file }); else await this.game.run('close', undefined);
    this.#seats();
    if (this.game.league()?.handed) { await this.game.run('close', undefined); this.#seats(); no('This league was handed over. It goes on at your brother’s computer.'); }
    let addresses: string[];
    try { addresses = await this.doors.open(); } catch (e) { if (file) await this.game.run('close', undefined); throw e; }
    this.#wrong.clear();
    this.#open = { code: newCode(), addresses, draft, from: { year: this.game.league()?.year ?? 0, round: this.game.league()?.round ?? 0 } };
    if (!draft) this.#meet();
    this.#changed();
  }
  #draft(): Draft { return this.#open?.draft ?? no('The league has started already'); }
  #nextId(d: Draft): number { return Math.max(...d.people.map((p) => p.id)) + 1; }
  #free(d: Draft, name: string): void { if (d.people.some((p) => p.name.toLowerCase() === name.toLowerCase())) no('Somebody has that name already'); }
  #newcomer(a: Newcomer, seed: string) { return { name: nameOf(a.name), g: a.g === 'f' ? ('f' as const) : ('m' as const), face: Math.abs(Math.trunc(a.face)) || 0, wear: wearOf(a.wear), pin: scramble(pinOf(a.pin)), club: this.#fair(seed, a.club) }; }
  #look(seed: string, g: 'm' | 'f', face: number, wear?: Wear) { const k = g === 'f' ? 'f' : 'm'; return { ...makeLook(`manager/${seed}/${k}/${Math.abs(Math.trunc(face)) || 0}`, 'ENG', 40, k), ...(wear && { wear }) }; }
  /** The mid-table clubs that are closest to each other in strength, so that no brother starts ahead */
  #views(seed: string): ClubView[] {
    if (this.#clubs?.seed === seed) return this.#clubs.views;
    const all = this.game.preview(seed).filter((c) => c.division === 1).sort((a, b) => b.ovr - a.ovr).slice(ROOM.edge, -ROOM.edge), gap = (v: ClubView[]) => v[0]!.ovr - v.at(-1)!.ovr;
    const views = Array.from({ length: all.length - ROOM.clubs + 1 }, (_, i) => all.slice(i, i + ROOM.clubs)).reduce((a, b) => (gap(b) < gap(a) ? b : a));
    this.#clubs = { seed, views };
    return views;
  }
  #fair(seed: string, club: number): number { return this.#views(seed).some((c) => c.id === club) ? club : no('Pick one of the clubs shown'); }
  #signed(link: Link, seat: number): { place: Place; key: string } {
    const key = randomBytes(24).toString('base64url'), d = this.#open!.draft;
    if (d) d.keys.set(print(key), seat); else this.game.remember(print(key), seat);
    link.seat = seat;
    this.#changed(link);
    return { place: this.#place(link), key };
  }
  /** Too many wrong answers from one computer, and it has to wait */
  #guarded(link: Link, right: () => boolean, wrong: string): void {
    const w = this.#wrong.get(link.from) ?? { n: 0, until: 0 };
    if (w.until > this.now()) no(`Too many wrong tries. Wait ${Math.ceil((w.until - this.now()) / 1000)} seconds.`);
    if (right()) { this.#wrong.delete(link.from); return; }
    w.n++;
    if (w.n >= ROOM.tries) { w.n = 0; w.until = this.now() + ROOM.wait; }
    this.#wrong.set(link.from, w);
    no(wrong);
  }
}
