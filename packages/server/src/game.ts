/** The game: holds the running save, checks every command, and is the only thing that writes to it. */
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { awayChoice, type Badge, keeperKit, type Kits, type Look, makeBadges, makeKits, makeLook } from '@bl/art';
import {
  ageAt, assistantSheet, beginRound, BREAK, choiceOf, daysAfter, daysBetween, type Fixture, forecast, readyMatches, weatherOn, type Club, closeRound, clubOvr, describe, explain, fixRoles, kickoffs, known, lastRound, mainReason, makeTable, makeWorld, type Match, minuteAt, minutesBetween, openRound, ovrOf, type Played, type PlayerSeason, PRESETS, type PresetId, rate, type Ready, type Reason, repair, type Season, type Sheet, sheetProblems, SHIFT, showing, showingAt, type Side, type Slot, slotsOf, startSeason, tableOf, teamTonight, understanding, usualScores, wallAt, WHISTLE, type World,
} from '@bl/engine';
import { createRng, type Player, POSITIONS, UNIT_OF } from '@bl/shared';
import { Crew } from './crew.ts';
import { backupSave, type Db, openSave } from './db.ts';
import { Day, type Presence } from './day.ts';
import { copiesIn, type Copy, copyOf, outFolder, outName, settle, takeBack, writeOut, wrongWith } from './handover.ts';
import { LIVE, LiveMatch } from './live.ts';
import { FRAME } from './protocol.ts';
import type { ClubView, Command, Commands, DayView, FixtureView, Home, LiveNow, LivePlayer, LiveStart, MailView, MatchNow, MatchReport, Missed, OpponentReport, OtherNow, PlayerCard, PlayerRow, Recap, ReportPlayer, SaveInfo, Status, TableLine, TeamView, TonightView } from './protocol.ts';
import { createSave, CURRENT, dateOf, deviceSeat, hourOf, loadState, type Mail, markOf, markRead, matchKey, saveDevice, saveMark, saveMatchday, savePin, saveSeen, saveSettings, saveSheets, type Seat, standLevel, type State, saveToday, todayOf } from './store.ts';

/** A mistake by the person, not by the program. The screen shows the message as it is. */
export class Refused extends Error {}
const no = (message: string): never => { throw new Refused(message); };
/** What the server tells every screen without being asked */
export type News = { type: 'home' } | { type: 'live'; now: LiveNow } | { type: 'frames'; data: ArrayBuffer } | { type: 'over'; report: MatchReport } | { type: 'played'; round: number } | /** time went by while everybody was ready: results came in */ { type: 'passing'; days: DayView[] } | /** the match has begun: ask for it */ { type: 'kickoff' } | /** the match he watched is over */ { type: 'ended' } | /** what is being played now. Empty when nothing is. */ { type: 'matches'; matches: MatchNow[] } | { type: 'problem'; text: string; detail?: string };
const round1 = (v: number) => Math.round(v * 10) / 10 + 0;
/** A manager and his own match. Two brothers who meet share the match, not the view. */
interface View { me: Seat; side: Side; live: LiveMatch; ready: Ready; start: LiveStart }
/** What one person's screens show: his own match, or one he watches from the stands. Whoever looks at nothing has no eye. */
interface Eye { me: Seat; on: { live: LiveMatch; ready: Ready }; /** he has been told that it is over */ told?: boolean; /** nothing is sent until his screen has asked for the other match */ hold?: boolean; seen: number; sent: number; again?: boolean; lastNow: number }
/** One kick-off time of a matchday weekend, and the matches that start then */
interface Moment { round: number; date: string; at: number; games: { x: Season; f: Fixture }[] }
interface Playing { /** the assistant picked their team */ away?: ReadonlySet<number>; views: View[]; eyes: Eye[]; /** the matches on the clock: those of managers, and any other that somebody watches */ lives: Map<Ready, LiveMatch>; moment: Moment; readies: Ready[]; /** every match of the round, in the order the screens were given them */ round: { x: Season; f: Fixture }[]; done: Map<Ready, Match>; all: Promise<void>; timer?: ReturnType<typeof setInterval>; /** on the shared clock */ day?: Day; /** when everybody heard last what is being played, and what they heard */ list?: { at: number; text: string }; /** the league was closed before the end */ stop?: () => void }
/** Somebody who wants a club in a new league */
export interface Person { name: string; club: number; g: 'm' | 'f'; face: number; pin?: string }
/** The first seat: whoever started the league, and the only one in single player. The league may be hosted by another one since: `Game.host`. */
export const HOST = 1;
/** 9 in the morning: where a day without a match starts */
const MORNING = 540;
const MOST = 3, HOSTS: ReadonlySet<Command> = new Set<Command>(['saves', 'clubs', 'new', 'open', 'close', 'kickoff', 'quick']), WRITES: ReadonlySet<Command> = new Set<Command>(['team.save', 'preset.save', 'preset.delete', 'kickoff', 'quick', 'seen', 'continue', 'mark']);

const fileFor = (title: string): string => `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'save'}-${Date.now().toString(36)}.sqlite`;

export class Game {
  readonly folder: string; readonly crew: Crew;
  /** without `to`, the news is for everybody */
  tell: (n: News, to?: number) => void = () => {};
  #db: Db | undefined; #s: State | undefined; #file = '';
  #playing: Playing | undefined;
  #busy = false;
  constructor(folder: string, crew = new Crew()) { this.folder = folder; this.crew = crew; mkdirSync(folder, { recursive: true }); }

  /** Whose computer this is. Only he opens, closes and starts leagues. */
  get host(): number { return this.#s?.host ?? HOST; }
  /** `who` is the seat of the asker. It comes from the connection, never from the message. */
  async run<K extends Command>(cmd: K, args: Commands[K][0], who = this.host): Promise<Commands[K][1]> {
    const f = Object.hasOwn(this.#commands, cmd) ? this.#commands[cmd] : undefined;
    if (!f) return no('Unknown command');
    if (who !== this.host && HOSTS.has(cmd)) return no('Only the host can do that');
    if (this.#s?.handed && WRITES.has(cmd)) return no(`This league was handed to ${this.#me(this.#s.handed).name}. Here you can only look at it.`);
    return (await f(args, who)) as Commands[K][1];
  }
  #commands: { [K in Command]: (a: Commands[K][0], who: number) => Commands[K][1] | Promise<Commands[K][1]> } = {
    saves: () => this.#saves(),
    clubs: ({ seed }) => this.preview(seed),
    new: (a) => { this.create(a.name, a.seed, [{ name: a.manager, club: a.club, g: a.g, face: a.face }]); return this.#home(this.#me(HOST)); },
    open: ({ file }) => this.#open(file),
    close: () => { this.#shut(); return null; },
    home: (_, who) => this.#home(this.#me(who)),
    world: () => { const s = this.#state(); return this.#clubViews(s.world, s.seasons, s); },
    squad: (a, who) => { const me = this.#me(who), id = a?.club ?? me.club; return this.#club(id).squad.map((p) => this.#row(p, id === me.club)); },
    player: ({ id }, who) => this.#card(this.#me(who), id),
    table: ({ division }) => { const x = this.#season(division); return { table: this.#table(x), scorers: this.#scorers(x) }; },
    fixtures: (a, who) => this.#fixtures(this.#me(who), a),
    report: ({ round }, who) => this.#me(who).reports.get(round) ?? no('There is no report for that match'),
    team: (_, who) => this.#team(this.#me(who)),
    'team.try': ({ sheet }, who) => { const me = this.#me(who), x = this.#fixed(me, sheet); return { sheet: x, tonight: this.#tonight(me, x) }; },
    'team.save': ({ sheet }, who) => { const me = this.#me(who); if (this.#view(who)) no('Your match is being played'); this.#legal(me, sheet); me.sheet = structuredClone(sheet); saveSheets(this.#db!, me); this.tell({ type: 'home' }, me.id); return this.#team(me); },
    'team.auto': (a, who) => {
      const me = this.#me(who), x = this.#own(me), now = a.sheet ?? me.sheet, style = a.style ?? now.style;
      if (!Object.hasOwn(PRESETS, style)) no('Unknown style');
      this.#readable(me, now);
      const made = assistantSheet(x, me.club, { form: now.form, formIn: now.formIn, base: now.base }, style, a.style && !a.keepPlan ? PRESETS[style].plan : now.plan);
      return { sheet: made, tonight: this.#tonight(me, made) };
    },
    'preset.save': ({ name, sheet }, who) => { const me = this.#me(who), n = String(name).trim().slice(0, 30); if (!n || n.startsWith('(')) no('Give it a name'); if (me.presets.size >= 12 && !me.presets.has(n)) no('You can keep twelve tactics'); this.#readable(me, sheet); me.presets.set(n, structuredClone(sheet)); saveSheets(this.#db!, me); return [...me.presets.keys()].sort(); },
    'preset.load': ({ name }, who) => { const me = this.#me(who), x = me.presets.get(name) ?? no('That tactic does not exist'), r = repair(this.#own(me), me.club, x); return { sheet: r.sheet, tonight: this.#tonight(me, r.sheet), changes: r.changes }; },
    'preset.delete': ({ name }, who) => { const me = this.#me(who); me.presets.delete(name); saveSheets(this.#db!, me); return [...me.presets.keys()].sort(); },
    read: ({ id }, who) => { const m = this.#me(who).inbox.find((x) => x.id === id); if (m && !this.#state().handed) { m.read = true; markRead(this.#db!, id); } return null; },
    seen: (_, who) => { const me = this.#me(who); me.seen = this.#played(this.#own(me)); saveSeen(this.#db!, me); return this.#home(me); },
    kickoff: (_, who) => this.#kickoff(who),
    live: (_, who) => { const e = this.#eye(who) ?? no('No match is being played'); e.hold = false; return this.#startFor(e); },
    'live.watch': ({ home }, who) => { this.#look(this.#me(who), Number(home)); this.tell({ type: 'kickoff' }, who); return null; },
    'live.leave': (_, who) => {
      const g = this.#playing, e = this.#eye(who);
      if (!g || !e) return null;
      if (this.#view(who)) no('Your own match is being played');
      g.eyes = g.eyes.filter((q) => q !== e);
      this.#list(true);
      return null;
    },
    mark: ({ round, home, on }, who) => { this.#mark(this.#me(who), Number(round), Number(home), !!on); this.tell({ type: 'home' }, who); return null; },
    quick: (_, who) => this.#quick(who),
    continue: (a, who) => this.#continue(this.#me(who), a?.to),
    calendar: ({ month }, who) => this.#calendar(this.#me(who), String(month)),
    'live.plan': ({ sheet }, who) => { const me = this.#me(who), g = this.#live(who), side = this.#view(who)!.side, now = g.sheets[side]!, x = this.#fixed(me, { ...sheet, xi: now.xi, bench: now.bench }), wrong = this.#planProblems(me, x); if (wrong.length) no(wrong[0]!); g.plan(x, side); return this.#pushed(); },
    'live.sub': ({ off, on }, who) => { const e = this.#live(who).sub(off, on, this.#view(who)!.side); if (e) no(e); return this.#pushed(); },
    'live.swap': ({ a, b }, who) => { const e = this.#live(who).swap(a, b, this.#view(who)!.side); if (e) no(e); return this.#pushed(); },
    'live.timeout': (_, who) => { const g = this.#live(who), d = this.#playing!.day; this.#may(d ? d.timeout(who) : g.timeout()); return this.#pushed(); },
    'live.resume': (_, who) => { const g = this.#clock(who), d = this.#playing!.day; if (d) this.#may(d.resume(who)); else g.resume(); return this.#pushed(); },
    'live.speed': ({ speed }, who) => { if (![1, 2, 4].includes(speed)) no('The speed is 1, 2 or 4'); const g = this.#clock(who), d = this.#playing!.day; if (d) this.#may(d.speed(who, speed)); else g.speed = speed; return this.#pushed(); },
    'live.vote': ({ yes }, who) => { this.#clock(who); this.#may(this.#playing!.day?.answer(who, !!yes)); return this.#pushed(); },
    'live.skip': (_, who) => { const g = this.#clock(who), d = this.#playing!.day; if (d) this.#may(d.skip(who)); else g.finish(); return this.#pushed(); },
  };

  /* ---- what the room needs to know (room.ts) ---- */
  /** the clubs a world would have */
  preview(seed: string): ClubView[] { const w = this.#world(seed); return this.#clubViews(w, [startSeason(w, 1), startSeason(w, 2)]); }
  /** the league that is open, if any */
  league(): { id: string; copy: number; handed: boolean; /** matchdays played */ round: number; name: string; online: boolean; over: boolean; timer?: number; seats: { id: number; name: string; club: number; look: Look; g: 'm' | 'f'; pin?: string }[] } | undefined { const s = this.#s; return s && { id: s.league, copy: s.copy, handed: !!s.handed, round: this.#played(s.seasons[0]), name: s.name, online: s.online, over: !s.seats.some((h) => this.#next(h)), timer: s.settings.timer, seats: s.seats.map(({ id, name, club, look, g, pin }) => ({ id, name, club, look, g, pin })) }; }
  setTimer(seconds: number): void { const s = this.#state(); s.settings.timer = seconds; saveSettings(this.#db!, s); }
  /** Plays the next matchday weekend for everybody, by result. For those in `away` the assistant picks the team and keeps their system. The others play the team they saved. */
  async matchday(away: ReadonlySet<number>): Promise<void> {
    const round = await this.#weekend(away, async (m) => { const g = (this.#playing = this.#prepare(m, away)); for (const v of g.views) v.live.finish(); await this.#finish(g, true); return true; });
    for (const h of this.#state().seats) this.tell({ type: 'played', round }, h.id);
  }
  /** how long a second of a live matchday lasts, in milliseconds: shorter in tests */
  second = 1000;
  /** Plays the next matchday weekend in kick-off order. Each kick-off of somebody here is played live, brothers who start together on one clock. What comes between is played at once, and everybody sees the results come in. Ends when the weekend is saved, or when the league is closed. */
  async together(away: ReadonlySet<number>, presence: Presence): Promise<void> { await this.#weekend(away, (m) => this.#playLive(m, away, presence), presence); }
  /** Every kick-off time of the next weekend in order. `play` plays the ones of somebody who is here. Gives the round. */
  async #weekend(away: ReadonlySet<number>, play: (m: Moment) => Promise<boolean>, presence?: Presence): Promise<number> {
    const s = this.#state(), first = this.#nextMoment() ?? no('The season is over'), days: DayView[] = [], tell = () => { if (days.length) this.tell({ type: 'passing', days: days.splice(0) }); };
    // a match somebody marked is played live too, if he is there to see it
    const here = (m: Moment) => this.#managersIn(m).some((h) => !away.has(h.id)) || (!!presence && s.seats.some((h) => presence.here(h.id) && this.#marked(h, m)));
    for (;;) {
      const m = await this.#advance(here, days, undefined, away, undefined, first.round);
      if (!m || m === 'until') break;
      this.#flush(); this.#walk(days, undefined, m.date); s.today = m.date; s.clock = m.at; tell();
      if (!(await play(m))) return first.round;
    }
    this.#flush(); tell();
    this.tell({ type: 'home' });
    return first.round;
  }
  /** One kick-off time live: every manager in it and everybody who watches, on one clock. False when the league was closed before the end. `quiet`: nobody is called to his screen, because he asked for the match himself. */
  async #playLive(m: Moment, away: ReadonlySet<number>, presence: Presence, quiet = false): Promise<boolean> {
    const g = (this.#playing = this.#prepare(m, away, true)), stands = () => g.eyes.filter((e) => !g.views.some((v) => v.me === e.me)).map(({ me }) => ({ id: me.id, name: me.name, club: me.club }));
    const day = (g.day = new Day(g.views.map(({ me, side, live }) => ({ id: me.id, name: me.name, club: me.club, side, live })), presence, (id) => this.#club(id).short, stands));
    // whoever marked a match of this time gets to see it, unless he plays himself
    for (const me of this.#state().seats) { const f = !this.#view(me.id) && presence.here(me.id) && this.#marked(me, m); if (f) this.#look(me, f.home); }
    // a crash in here must not be lost while the clock runs
    g.all.catch(() => undefined);
    if (!quiet) for (const e of g.eyes) this.tell({ type: 'kickoff' }, e.me.id);
    const whole = await new Promise<boolean>((done, fail) => {
      let last = performance.now();
      g.stop = () => done(false);
      g.timer = setInterval(() => {
        try {
          const now = performance.now();
          // small steps, also when the computer was busy for a moment or a test is in a hurry
          for (let dt = Math.min(500, now - last) / this.second; dt > 0 && !day.over; dt -= 0.05) day.advance(Math.min(0.05, dt));
          last = now;
          // no manager plays, and whoever watched has gone: nobody waits for the end
          if (!g.views.length && !day.over && g.eyes.every((e) => presence.absent(e.me.id))) day.finish();
          this.#push(); this.#list();
          if (day.over) { clearInterval(g.timer); done(true); }
        } catch (e) { clearInterval(g.timer); this.#playing = undefined; this.tell({ type: 'matches', matches: [] }); this.tell({ type: 'problem', text: 'The matchday stopped. You are back before kick-off, and nothing else is lost.', detail: e instanceof Error ? e.stack : String(e) }); fail(e as Error); }
      }, 50);
    });
    if (!whole) return false;
    this.#push(true);
    const watched = stands();
    await this.#finish(g);
    for (const v of g.views) this.tell({ type: 'over', report: v.me.reports.get(v.ready.round)! }, v.me.id);
    for (const w of watched) this.tell({ type: 'ended' }, w.id);
    return true;
  }
  setPin(seat: number, pin: string): void { const me = this.#me(seat); me.pin = pin; savePin(this.#db!, me); }
  /** a browser that has signed in, by the fingerprint of its key */
  remember(key: string, seat: number): void { saveDevice(this.#db!, key, seat); }
  remembered(key: string): number | undefined { return this.#db && deviceSeat(this.#db, key); }

  /* ---- saves ---- */
  #saves(): SaveInfo[] {
    return readdirSync(this.folder).filter((f) => f.endsWith('.sqlite')).flatMap((file) => {
      const path = join(this.folder, file);
      try {
        const db = path === this.#file ? this.#db! : openSave(path);
        try {
          const r = db.prepare("SELECT m.name, m.online, (SELECT display_name FROM humans WHERE id = m.handed) AS handed, (SELECT group_concat(display_name, ', ') FROM humans) AS everybody, m.game_date, h.display_name, c.name AS club, c.colour_1, c.colour_2, c.badge_json, c.kits_json, h.look_json, (SELECT sheet_json FROM sheets WHERE club_id = c.id AND name = ?) AS sheet, (SELECT max(round) FROM season_state) AS round FROM save_meta m, humans h JOIN clubs c ON c.id = h.club_id ORDER BY h.id = m.host DESC, h.id LIMIT 1").get(CURRENT) as Record<string, string | number> | undefined;
          if (!r) return [];
          const me = JSON.parse(String(r.look_json)) as { look: Look; g: 'm' | 'f' }, xi = (JSON.parse(String(r.sheet)) as Sheet).xi, man = db.prepare('SELECT name, number FROM players WHERE id = ?');
          const to = r.handed ? String(r.handed) : undefined, out = to && outName(file, to);
          return [{ handed: to ? { to, file: existsSync(join(outFolder(this.folder), out!)) ? out : undefined } : undefined, file, name: String(r.name), club: String(r.club), colours: [String(r.colour_1), String(r.colour_2)] as [string, string], manager: String(r.display_name), round: Number(r.round), date: String(r.game_date), changed: statSync(path).mtime.toISOString(), badge: JSON.parse(String(r.badge_json)) as Badge, kit: (JSON.parse(String(r.kits_json)) as Kits).home, look: me.look, g: me.g, shirts: xi.slice(-6).map((id) => man.get(id) as { name: string; number: number }).map((p) => ({ name: p.name, number: p.number })), open: path === this.#file, online: r.online === 1, managers: String(r.everybody) }];
        } finally { if (path !== this.#file) db.close(); }
      } catch { return []; }
    }).sort((a, b) => b.changed.localeCompare(a.changed));
  }
  #world(seed: string): World { const key = String(seed ?? '').slice(0, 40) || 'league'; return makeWorld(createRng(key), key); }
  /** Starts a league. The first person is the host; single player is a league of one. */
  create(title: string, seed: string, people: readonly Person[], online = false): void {
    const name = String(title ?? '').trim().slice(0, 40), named = people.map((p) => String(p.name ?? '').trim().slice(0, 30));
    if (!name) no('Give the save a name');
    if (!people.length || people.length > MOST) no(`A league has one to ${MOST} managers`);
    if (named.some((n) => !n)) no('Give yourself a name');
    if (new Set(named.map((n) => n.toLowerCase())).size < named.length) no('Two managers have the same name');
    const world = this.#world(seed), clubs = people.map((p) => world.clubs.find((c) => c.id === p.club && c.division === 1) ?? no('Pick a club from Division 1')), ids = clubs.map((c) => c.id);
    if (new Set(ids).size < ids.length) no('Two managers want the same club');
    const seasons: [Season, Season] = [startSeason(world, 1, ids), startSeason(world, 2)], badges = makeBadges(world.clubs, world.seed);
    const file = join(this.folder, fileFor(name));
    const seats = people.map((p, i): Seat => { const g = p.g === 'f' ? 'f' : 'm'; return { marks: new Set(), seen: 0, id: HOST + i, name: named[i]!, club: ids[i]!, g, look: makeLook(`manager/${world.seed}/${g}/${Math.abs(Math.trunc(p.face)) || 0}`, 'ENG', 40, g), sheet: assistantSheet(seasons[0], ids[i]!), presets: new Map(), inbox: [], reports: new Map(), pin: p.pin }; });
    const s: State = {
      today: todayOf(world.year, 0), clock: MORNING, host: HOST, league: randomBytes(8).toString('hex'), copy: 1, name, online, world, seasons, seats, looks: new Map(world.clubs.flatMap((c) => c.squad).map((p) => [p.id, makeLook(`${world.seed}/${p.id}/${p.name}`, p.nationality, ageAt(p, world.year), 'm', p.attributes.strength)])),
      badges: new Map(world.clubs.map((c, i) => [c.id, badges[i]!])), kits: new Map(world.clubs.map((c) => [c.id, makeKits(`${world.seed}/${c.name}`, c.colours)])), settings: { detail: 'high' },
    };
    this.#shut();
    seats.forEach((me, i) => {
      this.#mail(s, me, 'Owner', `Welcome to ${clubs[i]!.name}`, `We finished mid-table last year and nobody expects miracles. Show me a team that knows what it is doing. Your assistant has picked a first eleven for Saturday. Change whatever you like.`, 'team');
      this.#mail(s, me, 'Assistant coach', 'How the players work', `A player's number is what he is showing now, not what he could be. Each man needs something to play his best: the ball, a settled job, somebody he trusts. We learn what it is by playing him. The team screen shows what this eleven would bring together.`, 'squad');
    });
    const db = openSave(file);
    try { createSave(db, s); } catch (e) { db.close(); rmSync(file, { force: true }); throw e; }
    this.#db = db; this.#s = s; this.#file = file;
  }
  #open(file: string): Home {
    const path = join(this.folder, basename(String(file)));
    if (!path.endsWith('.sqlite') || !existsSync(path)) no('That save does not exist');
    if (path !== this.#file) {
      const db = openSave(path);
      let s: State;
      try { s = loadState(db); } catch (e) { db.close(); throw e; }
      this.#shut();
      this.#db = db; this.#s = s; this.#file = path;
      this.#backup(path);
    }
    return this.#home(this.#me(this.host));
  }
  /* ---- handing over (handover.ts) ---- */
  #copies(): Copy[] { return copiesIn(this.folder, this.#db && { file: basename(this.#file), db: this.#db }); }
  /** Writes the file for a brother. From then on this copy can only be looked at. Gives the name of the file. */
  hand(to: number): string {
    const s = this.#state(), him = s.seats.find((h) => h.id === to) ?? no('He is not in this league');
    if (!s.online) no('Only a league with brothers can be handed over');
    if (to === s.host) no('You are hosting it yourself');
    if (s.handed) no('It has been handed over already');
    if (this.#busy || this.#playing) no('A matchday is being played');
    const name = outName(this.#file, him.name);
    writeOut(this.#db!, this.folder, name, to);
    s.handed = to;
    return name;
  }
  /** Where the file for a brother is */
  outFile(name: string): string | undefined { const path = join(outFolder(this.folder), basename(name)); return name.endsWith('.league') && existsSync(path) ? path : undefined; }
  takeBack(file: string): void {
    const c = this.#copies().find((q) => q.file === file && q.handed) ?? no('That league was not handed over'), path = join(this.folder, c.file);
    if (path === this.#file) this.#shut();
    const db = openSave(path);
    try { const to = db.prepare('SELECT display_name FROM humans WHERE id = ?').get(c.handed!) as { display_name: string }; takeBack(db); rmSync(join(outFolder(this.folder), outName(file, to.display_name)), { force: true }); } finally { db.close(); }
  }
  /** Is there a newer copy of the same league here? Then this one must not be played. */
  outdated(file: string): boolean { const all = this.#copies(), c = all.find((q) => q.file === file); return !!c && all.some((q) => q.league === c.league && q.copy > c.copy); }
  /** Takes in a file from a brother. An older copy of the same league goes to the backups. Gives the name of the save. */
  accept(bytes: Uint8Array): string {
    const part = join(this.folder, `incoming-${randomBytes(4).toString('hex')}.part`);
    try {
      if (Buffer.from(bytes.subarray(0, 15)).toString('latin1') !== 'SQLite format 3') no('That is not a league file.');
      writeFileSync(part, bytes);
      let c: Copy, title: string;
      try { const db = openSave(part); try { c = copyOf(db); title = loadState(db).name; db.exec('PRAGMA journal_mode = DELETE'); } finally { db.close(); } } catch (e) { return no(e instanceof Error && /newer version/.test(e.message) ? 'That league was played with a newer version of the game. Update the game on this computer first.' : 'That file is damaged, or it is not a league. Ask your brother to send it again.'); }
      const here = this.#copies(), wrong = wrongWith(c, here);
      if (wrong) no(wrong);
      const older = here.filter((q) => q.league === c.league).sort((a, b) => b.copy - a.copy), file = older[0]?.file ?? fileFor(title), path = join(this.folder, file);
      if (older.some((q) => join(this.folder, q.file) === this.#file)) this.#shut();
      for (const q of older) { const old = join(this.folder, q.file), db = openSave(old); try { this.#backup(old, db); } finally { db.close(); } if (old !== path) rmSync(old); }
      const db = openSave(part);
      try { db.exec('UPDATE save_meta SET sealed = 0'); db.exec('PRAGMA journal_mode = DELETE'); } finally { db.close(); }
      settle(part, path);
      return file;
    } finally { for (const x of ['', '-wal', '-shm', '-journal']) rmSync(part + x, { force: true }); }
  }
  /** One copy each time a save is opened. The last three are kept. */
  #backup(path: string, db = this.#db!): void {
    const dir = join(this.folder, 'backups'), stem = basename(path, '.sqlite');
    mkdirSync(dir, { recursive: true });
    backupSave(db, join(dir, `${stem}.${Date.now()}.sqlite`));
    for (const old of readdirSync(dir).filter((f) => f.startsWith(`${stem}.`) && /\.\d+\.sqlite$/.test(f)).sort().slice(0, -3)) rmSync(join(dir, old));
  }
  #shut(): void { this.#unsaved.clear(); if (this.#busy) no('A matchday is being saved. Try again in a moment.'); if (this.#playing?.timer) clearInterval(this.#playing.timer); this.#playing?.stop?.(); this.#playing = undefined; this.#db?.close(); this.#db = undefined; this.#s = undefined; this.#file = ''; }
  async close(): Promise<void> { this.#busy = false; this.#shut(); await this.crew.close(); }

  /* ---- looking things up ---- */
  #state(): State { return this.#s ?? no('No save is open'); }
  #me(who: number): Seat { return this.#state().seats.find((h) => h.id === who) ?? no('You have no club in this league'); }
  /** Team overall, worked out once a matchday: nothing changes it in between. Forgotten when a matchday ends, because somebody may have looked while it was played. */
  #ovrs = new WeakMap<Season, { round: number; of: Map<number, number> }>();
  #ovr(x: Season, id: number): number {
    let kept = this.#ovrs.get(x);
    if (kept?.round !== x.round) this.#ovrs.set(x, (kept = { round: x.round, of: new Map() }));
    let v = kept.of.get(id);
    if (v === undefined) kept.of.set(id, (v = clubOvr(x, id)));
    return v;
  }
  #season(d: number): Season { return this.#state().seasons[d === 2 ? 1 : 0]; }
  #seasonOf(club: number): Season { return this.#state().seasons.find((x) => x.clubs.has(club)) ?? no('That club does not exist'); }
  #own(me: Seat): Season { return this.#seasonOf(me.club); }
  #club(id: number): Club { return this.#seasonOf(id).clubs.get(id)!; }
  #find(id: number): { p: Player; club: Club; x: Season; own: PlayerSeason } { for (const x of this.#state().seasons) for (const club of x.clubs.values()) { const p = club.squad.find((q) => q.id === id); if (p) return { p, club, x, own: x.players.get(id)! }; } return no('That player does not exist'); }
  #clubViews(w: World, seasons: readonly Season[], s?: State): ClubView[] {
    const badges = s ? undefined : makeBadges(w.clubs, w.seed);
    return w.clubs.map((c, i) => { const x = seasons.find((q) => q.clubs.has(c.id))!, b = x.bosses.get(c.id)!; return { id: c.id, name: c.name, short: c.short, division: c.division, colours: c.colours, badge: s?.badges.get(c.id) ?? badges![i]!, kits: s?.kits.get(c.id) ?? makeKits(`${w.seed}/${c.name}`, c.colours), ground: c.ground, capacity: c.capacity, stands: ['N', 'E', 'S', 'W'].map((q) => standLevel(c.capacity, q)) as ClubView['stands'], ovr: round1(this.#ovr(x, c.id)), style: b.system.preset, shape: describe(b.system) }; });
  }
  #form(x: Season, club: number): ('W' | 'D' | 'L')[] { return x.results.filter((r) => r.home === club || r.away === club).slice(-5).map((r) => { const d = (r.score[0] - r.score[1]) * (r.home === club ? 1 : -1); return d > 0 ? 'W' : d < 0 ? 'L' : 'D'; }); }
  #table(x: Season): TableLine[] { return tableOf(x).map((r, i) => ({ ...r, place: i + 1, ovr: round1(this.#ovr(x, r.club)), form: this.#form(x, r.club) })); }
  #scorers(x: Season) { return [...x.clubs.values()].flatMap((c) => c.squad.map((p) => ({ id: p.id, name: p.name, club: c.id, goals: x.players.get(p.id)!.goals, apps: x.players.get(p.id)!.apps, ovr: round1(ovrOf(p, x.players.get(p.id)!.memory)) }))).filter((p) => p.goals).sort((a, b) => b.goals - a.goals || a.apps - b.apps || a.id - b.id).slice(0, 15); }
  /** When a match kicks off, by season, matchday and home club */
  #slot(x: Season, round: number, home: number): Slot {
    let all = this.#slots.get(x);
    if (!all) this.#slots.set(x, (all = new Map()));
    let r = all.get(round);
    if (!r) all.set(round, (r = kickoffs(this.#state().world.seed, round, lastRound(x), x.division, x.fixtures.filter((f) => f.round === round))));
    return r.get(home)!;
  }
  #slots = new WeakMap<Season, Map<number, Map<number, Slot>>>();
  #when(x: Season, round: number, home: number): { date: string; time: string } { const k = this.#slot(x, round, home); return { date: dateOf(this.#state().world.year, round, k.day), time: hourOf(k.at) }; }
  /* ---- days ---- */
  #day(me: Seat, date: string, matches: ReadonlyMap<string, FixtureView>): DayView { const s = this.#state(), match = matches.get(date); return { date, weather: forecast(s.world.seed, date, s.today), ...(match && { match }) }; }
  #myDays(me: Seat): Map<string, FixtureView> { return new Map(this.#fixtures(me, { club: me.club }).map((f) => [f.date, f])); }
  /** A day as time goes by: its weather, and for a manager his match */
  #step(me: Seat | undefined, date: string): DayView { const s = this.#state(), f = me && this.#fixtures(me, { club: me.club }).find((q) => q.date === date); return { date, weather: weatherOn(s.world.seed, date), ...(f && { match: f }), clock: MORNING }; }
  /** The days before `until` go by */
  #walk(days: DayView[], me: Seat | undefined, until: string): void { const s = this.#state(); for (const d of daysAfter(s.today, Math.max(0, daysBetween(s.today, until) - 1))) days.push(this.#step(me, d)); if (until > s.today) { s.today = until; s.clock = MORNING; } }
  /** Moves on to the kick-off of your next match, or to a day you chose before it. The kick-off times on the way are played at once. */
  async #continue(me: Seat, to?: string): Promise<DayView[]> {
    const s = this.#state(), days: DayView[] = [];
    if (s.online) no('Playing together, time moves on when everybody is ready');
    if (this.#playing || this.#busy) no('A match is being played');
    const until = to && /^\d{4}-\d\d-\d\d$/.test(to) && to > s.today ? to : undefined;
    const mine = (m: Moment) => this.#stops(me, m), stop = this.#ahead(mine).at;
    if (stop && stop.date === s.today && stop.at === s.clock) no(this.#plays(me, stop) ? 'It is time for your match' : 'It is time for the match you want to watch');
    try {
      const m = await this.#advance(mine, days, me, undefined, until);
      if (m === 'until') { this.#walk(days, me, until!); days.push(this.#step(me, until!)); }
      else if (m) { this.#walk(days, me, m.date); s.today = m.date; s.clock = m.at; days.push({ ...this.#step(me, m.date), clock: m.at }); }
      else no('The season is over');
    } finally { if (this.#s === s) { this.#flush(); saveToday(this.#db!, s); } }
    return days;
  }
  /** Moves the hour on, never back */
  #reach(date: string, at: number): void { const s = this.#state(); if (date > s.today || (date === s.today && at > s.clock)) { s.today = date; s.clock = at; } }
  /** A round has begun and not all of its matches are played */
  #isOpen(x: Season): boolean { return x.round > 0 && x.results.filter((r) => r.round === x.round).length < x.clubs.size / 2; }
  /** The kick-off times of a round that are still to come, in order */
  #moments(round: number): Moment[] {
    const s = this.#state(), all = new Map<string, Moment>();
    for (const x of s.seasons) {
      const played = new Set(x.results.filter((r) => r.round === round).map((r) => r.home));
      for (const f of x.fixtures) {
        if (f.round !== round || played.has(f.home)) continue;
        const k = this.#slot(x, round, f.home), date = dateOf(s.world.year, round, k.day), key = `${date} ${String(k.at).padStart(4, '0')}`;
        let m = all.get(key);
        if (!m) all.set(key, (m = { round, date, at: k.at, games: [] }));
        m.games.push({ x, f });
      }
    }
    return [...all.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, m]) => m);
  }
  #nextMoment(): Moment | undefined { const x = this.#state().seasons[0], round = this.#state().seasons.some((q) => this.#isOpen(q)) ? x.round : x.round + 1; return round > lastRound(x) ? undefined : this.#moments(round)[0]; }
  #plays(me: Seat, m: Moment): boolean { return m.games.some((g) => g.f.home === me.club || g.f.away === me.club); }
  /** Time stops there for him: he plays, or he marked a match */
  #stops(me: Seat, m: Moment): boolean { return this.#plays(me, m) || !!this.#marked(me, m); }
  /** The match of this kick-off time that he wants to watch */
  #marked(me: Seat, m: Moment): Fixture | undefined { return m.games.find((g) => me.marks.has(markOf(m.round, g.f.home)))?.f; }
  /** Only matches without managers: a brother's match is live anyway. And none at the time of his own. */
  #mark(me: Seat, round: number, home: number, on: boolean): void {
    const s = this.#state(), x = this.#seasonOf(home), f = x.fixtures.find((q) => q.round === round && q.home === home) ?? no('There is no such match');
    if (on) {
      if (x.results.some((q) => q.round === round && q.home === home)) no('That match has been played');
      if (s.seats.some((h) => h.club === f.home || h.club === f.away)) no(me.club === f.home || me.club === f.away ? 'That is your own match' : 'A brother plays in it. You can watch it while he plays.');
      const own = this.#own(me).fixtures.find((q) => q.round === round && (q.home === me.club || q.away === me.club));
      if (own && !minutesBetween(this.#slot(x, round, home), this.#slot(this.#own(me), round, own.home))) no('You play at that time yourself');
      me.marks.add(markOf(round, home));
    } else me.marks.delete(markOf(round, home));
    saveMark(this.#db!, me, round, home, on);
  }
  #managersIn(m: Moment): Seat[] { return this.#state().seats.filter((h) => m.games.some((g) => g.f.home === h.club || g.f.away === h.club)); }
  /** Plays a kick-off time at once, by result. A manager in `away` has the assistant's team. */
  async #pass(m: Moment, away: ReadonlySet<number> = new Set(this.#state().seats.map((h) => h.id))): Promise<FixtureView[]> {
    const g = (this.#playing = this.#prepare(m, away));
    for (const v of g.views) v.live.finish();
    return this.#finish(g, true, true);
  }
  /** A match that started before `m` is still being played when `m` kicks off */
  #runningAt(q: Moment, m: Moment): boolean { return q.date === m.date && q.at < m.at && q.at + WHISTLE > m.at && !this.#managersIn(q).length; }
  /** What comes before the next kick-off where `stop` holds, in this round: the kick-off times to play first. Those still running at that kick-off are played with it. */
  #ahead(stop: (m: Moment) => boolean): { at?: Moment; first: Moment[] } {
    const next = this.#nextMoment();
    if (!next) return { first: [] };
    const all = this.#moments(next.round), k = all.findIndex(stop), at = k < 0 ? undefined : all[k];
    return { at, first: (k < 0 ? all : all.slice(0, k)).filter((q) => !at || !this.#runningAt(q, at)) };
  }
  /** Plays what comes before the next kick-off where `stop` holds, at once, and gives that kick-off. Within `round` only, if it is given. Stops at the day `until`. Every result goes into `days`. */
  async #advance(stop: (m: Moment) => boolean, days: DayView[], me: Seat | undefined, away: ReadonlySet<number> = new Set(), until?: string, round?: number): Promise<Moment | 'until' | undefined> {
    for (;;) {
      const next = this.#nextMoment();
      if (!next || (round !== undefined && next.round !== round)) return undefined;
      const { at, first } = this.#ahead(stop);
      if (!first.length) return at;
      if (until && first[0]!.date > until) return 'until';
      // kick-off times without managers are played together. One with a manager who is not here is played on its own, with his assistant's team.
      const quiet: Moment[] = [];
      for (const q of first) { if (this.#managersIn(q).length || (until && q.date > until)) break; quiet.push(q); }
      const run = quiet.length ? quiet : [first[0]!];
      this.#walk(days, me, run[0]!.date);
      const got = quiet.length ? await this.#passQuiet(quiet) : [await this.#pass(first[0]!, away)];
      run.forEach((q, k) => days.push({ ...this.#step(me, q.date), clock: q.at + WHISTLE, results: got[k] }));
    }
  }
  /** Plays kick-off times without managers at once, all in parallel, and closes them in order. Gives the results of each. */
  async #passQuiet(run: readonly Moment[]): Promise<FixtureView[][]> {
    const s = this.#state();
    if (this.#busy || this.#playing) no('A match is already being played');
    this.#busy = true;
    try {
      if (!s.seasons.some((q) => this.#isOpen(q))) for (const q of s.seasons) beginRound(q);
      const readies = run.map((m) => s.seasons.flatMap((q) => readyMatches(q, m.games.filter((g) => g.x === q).map((g) => g.f)))), played = await Promise.all(readies.map((rs) => Promise.all(rs.map((r) => this.crew.play(r)))));
      return run.map((m, k) => {
        const out = s.seasons.flatMap((x) => closeRound(x, readies[k]!.map((ready, i) => ({ ready, match: played[k]![i]! })).filter((q) => x.clubs.has(q.ready.home))).map((p): FixtureView => { this.#unsaved.set(matchKey(x.division, p.round, p.home), p.seed); return { division: x.division, round: p.round, ...this.#when(x, p.round, p.home), home: p.home, away: p.away, score: p.score }; }));
        this.#reach(m.date, m.at + WHISTLE);
        return out;
      });
    } finally { this.#ovrs = new WeakMap(); this.#busy = false; }
  }
  /** Matches played at once and not saved yet, by their seed */
  #unsaved = new Map<string, number>();
  /** Saves what was played at once. If it cannot be saved, the league goes back to the file. */
  #flush(): void {
    if (!this.#unsaved.size) return;
    try { saveMatchday(this.#db!, this.#state(), this.#unsaved); this.#unsaved.clear(); } catch (e) {
      const file = basename(this.#file);
      this.#shut(); this.#open(file);
      this.tell({ type: 'problem', text: 'A matchday could not be saved', detail: e instanceof Error ? e.stack : String(e) });
      no('The matchday could not be saved. You are back before kick-off, and nothing else is lost.');
    }
  }
  #calendar(me: Seat, month: string): DayView[] {
    if (!/^\d{4}-\d\d$/.test(month)) no('A month looks like 2026-11');
    const first = `${month}-01`, n = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate(), all = this.#myDays(me);
    const games = Map.groupBy(this.#fixtures(me, {}).filter((f) => f.date.startsWith(month) && f.home !== me.club && f.away !== me.club), (f) => f.date);
    return [first, ...daysAfter(first, n - 1)].map((d) => { const other = games.get(d) ?? [], marked = other.filter((f) => f.marked); return { ...this.#day(me, d, all), ...(other.length && { games: other.length }), ...(marked.length && { marked }) }; });
  }
  #fixtures(me: Seat, a: Commands['fixtures'][0]): FixtureView[] {
    const s = this.#state();
    return s.seasons.filter((x) => (a.division ? x.division === a.division : a.club ? x.clubs.has(a.club) : true)).flatMap((x) => {
      const done = new Map(x.results.map((r) => [`${r.round}/${r.home}`, r.score]));
      return x.fixtures.filter((f) => (!a.round || f.round === a.round) && (!a.club || f.home === a.club || f.away === a.club)).map((f): FixtureView => ({ division: x.division, round: f.round, ...this.#when(x, f.round, f.home), home: f.home, away: f.away, score: done.get(`${f.round}/${f.home}`), reported: me.reports.has(f.round) && (f.home === me.club || f.away === me.club), ...(me.marks.has(markOf(f.round, f.home)) && { marked: true }) })).filter((f) => !a.date || f.date === a.date);
    });
  }
  #why(x: Season, p: Player): { hurts?: Reason; helps?: Reason; all: Reason[] } { const m = x.players.get(p.id)!.memory; if (!m.seen) return { all: [] }; const all = explain(x, p, usualScores(m)).map((r) => ({ ...r, pull: round1(r.pull) })), r = mainReason(all); return { hurts: r.against, helps: r.for, all }; }
  #status(o: PlayerSeason): { status: Status; out?: PlayerRow['out'] } { return o.injured ? { status: 'injured', out: { matches: o.injured, why: o.injury ?? 'injured' } } : o.banned ? { status: 'suspended', out: { matches: o.banned, why: 'suspended' } } : { status: o.energy < 78 ? 'tired' : 'fit' }; }
  #row(p: Player, own: boolean): PlayerRow {
    const { x, own: o } = this.#find(p.id), m = o.memory, h = m.history, mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), now = this.#why(x, p), r = own ? (now.hurts && (!now.helps || -now.hurts.pull >= now.helps.pull) ? now.hurts : now.helps ?? now.hurts) : undefined;
    return {
      id: p.id, name: p.name, number: p.number, position: p.position, unit: UNIT_OF[p.position], others: POSITIONS.filter((q) => q !== p.position && (p.learned[q] ?? 0) >= 0.88), age: ageAt(p, x.world.year), nationality: p.nationality, foot: p.foot, ovr: round1(ovrOf(p, m)), trend: h.length >= 4 ? round1(mean(h.slice(-3).map((q) => q.over)) - mean(h.slice(-8, -3).map((q) => q.over))) : 0,
      energy: Math.round(o.energy), ...this.#status(o), apps: o.apps, goals: o.goals, assists: o.assists, yellows: o.yellows, reds: o.reds, rating: o.apps ? Math.round((o.ratings / o.apps) * 100) / 100 : 0, recent: o.recent.map(round1), look: this.#state().looks.get(p.id)!, note: r ? { good: r.pull > 0, text: r.text } : undefined,
    };
  }
  #card(me: Seat, id: number): PlayerCard {
    const { p, club, x, own: o } = this.#find(id), s = this.#state(), own = club.id === me.club, m = o.memory, now = this.#why(x, p), needs = known(p, m), ovr = ovrOf(p, m), level = (over: number) => round1(showingAt(p, SHIFT.ordinary + over));
    // a rough idea of his limit: off by a little, and narrower the longer he has been watched. The real number never leaves the server.
    const rng = createRng(`limit/${s.world.seed}/${id}`), known_ = own ? Math.min(1, m.seen / 24) : 0, wide = 7 - 3 * known_, middle = rate(p.limits, p.position) + (rng.next() * 2 - 1) * wide * 0.6, attributes = showing(p, SHIFT.ordinary + m.now);
    for (const k of Object.keys(attributes) as (keyof typeof attributes)[]) attributes[k] = Math.round(attributes[k]);
    const mate = m.partner === undefined ? undefined : club.squad.find((q) => q.id === m.partner);
    return {
      ...this.#row(p, own), attributes, traits: p.traits, best: m.seen >= 3 ? level(m.best) : round1(ovr), worst: m.seen >= 3 ? level(m.worst) : round1(ovr), limit: [Math.round(Math.max(ovr, middle - wide)), Math.round(Math.max(ovr + 1, Math.min(99, middle + wide)))],
      hurts: own ? now.hurts : undefined, helps: own ? now.helps : undefined, reasons: own ? now.all : [], needs: { main: own ? needs.main : undefined, second: own ? needs.second : undefined, seen: m.seen }, partner: own && mate ? { name: mate.name, bond: Math.round(understanding(x.pairs, p.id, mate.id)) } : undefined, levels: m.history.map((h) => ({ round: h.round, ovr: level(h.over) })),
    };
  }

  /* ---- the club screen ---- */
  /** Matchdays that are behind us. The engine counts one from its kick-off. */
  /** matchdays that are over */
  #played(x: Season): number { return x.round - (this.#isOpen(x) ? 1 : 0); }
  #next(me: Seat): FixtureView | undefined { return this.#fixtures(me, { club: me.club }).find((f) => !f.score); }
  #home(me: Seat): Home {
    const s = this.#state(), x = this.#own(me), round = this.#played(x), club = me.club, next = this.#next(me), ahead = this.#ahead((q) => this.#stops(me, q)), stop = ahead.at, look = stop && !this.#plays(me, stop) ? this.#marked(me, stop) : undefined, rows = [...this.#club(club).squad].map((p) => this.#status(x.players.get(p.id)!).status), table = this.#table(x);
    return {
      handed: s.handed ? this.#me(s.handed).name : undefined, missed: me.seen < round && !s.handed ? this.#missed(me, round) : undefined, save: s.name, date: s.today, clock: s.clock, kickoff: !ahead.first.length && !!stop && stop.date === s.today && stop.at === s.clock, watch: look && this.#fixtures(me, { club: look.home, round: look.round })[0], matches: this.#matches(), today: this.#day(me, s.today, this.#myDays(me)), week: ((all) => daysAfter(s.today, 7).map((d) => this.#day(me, d, all)))(this.#myDays(me)), round, rounds: lastRound(x), manager: { name: me.name, look: me.look, g: me.g, club }, next, opponent: next && this.#scout(next.home === club ? next.away : next.home, table), problems: next ? sheetProblems(x, club, me.sheet) : [], table, last: me.reports.get(Math.max(0, ...me.reports.keys())), inbox: me.inbox.slice(-12).reverse().map((m) => this.#mailView(me, m)),
      form: this.#form(x, club), squad: { fit: rows.filter((r) => r === 'fit').length, tired: rows.filter((r) => r === 'tired').length, out: rows.filter((r) => r === 'injured' || r === 'suspended').length, ovr: round1(this.#ovr(x, club)) }, over: !next, live: !!this.#eye(me.id),
    };
  }
  /** His place after a matchday, if there was one */
  #placeAt(club: number, round: number): number | undefined { const x = this.#seasonOf(club); return round ? makeTable([...x.clubs.keys()], x.results.filter((r) => r.round <= round)).findIndex((r) => r.club === club) + 1 : undefined; }
  /** One club's part of matchdays `from` to `to` */
  #stretch(me: Seat, from: number, to: number) {
    const { club } = me, results = this.#fixtures(me, { club }).filter((f) => f.round >= from && f.round <= to);
    return { results, was: this.#placeAt(club, from - 1), place: this.#placeAt(club, to) ?? 0, points: results.reduce((n, f) => { const d = f.score ? (f.score[0] - f.score[1]) * (f.home === club ? 1 : -1) : -1; return n + (d > 0 ? 3 : d === 0 ? 1 : 0); }, 0) };
  }
  #missed(me: Seat, to: number): Missed {
    const from = me.seen + 1, x = this.#own(me);
    return { from, to, ...this.#stretch(me, from, to), out: this.#club(me.club).squad.flatMap((p) => { const o = this.#status(x.players.get(p.id)!).out; return o ? [{ id: p.id, name: p.name, ovr: round1(ovrOf(p, x.players.get(p.id)!.memory)), look: this.#state().looks.get(p.id)!, age: ageAt(p, x.world.year), ...o }] : []; }), unread: me.inbox.filter((m) => !m.read).length };
  }
  /** What was played after matchday `after`, for everybody: results, places and the games between brothers */
  recap(after: number): Recap {
    const s = this.#state(), to = this.#played(s.seasons[0]), from = after + 1, managed = new Set(s.seats.map((h) => h.club)), people = s.seats.map((h) => ({ id: h.id, name: h.name, look: h.look, g: h.g, club: h.club, ...this.#stretch(h, from, to) }));
    const meetings = people.flatMap((p) => p.results).filter((f) => f.home !== undefined && managed.has(f.home) && managed.has(f.away)).filter((f, i, all) => all.findIndex((q) => q.round === f.round && q.home === f.home) === i), seen = new Set(people.flatMap((p) => [p.club, ...p.results.flatMap((f) => [f.home, f.away])]));
    // whether somebody has a report of a match is his own business
    for (const f of [...people.flatMap((p) => p.results), ...meetings]) delete f.reported;
    return { title: s.name, from, to, people, meetings, clubs: this.#clubViews(s.world, s.seasons, s).filter((c) => seen.has(c.id)), handed: s.handed ? this.#me(s.handed).name : undefined };
  }
  #scout(id: number, table: TableLine[]): OpponentReport {
    const x = this.#seasonOf(id), c = this.#club(id), b = x.bosses.get(id)!, last = b.last, notes: string[] = [];
    if (last) {
      if (last.press === 2) notes.push('They press high and hunt the ball.'); else if (last.press === 0) notes.push('They drop off and let you have the ball.');
      if (last.line === 2) notes.push('Their defence stands high. There is space behind it.'); else if (last.line === 0 && last.compact === 2) notes.push('They defend deep and tight. Space will be wide.');
      if (last.win === 'counter') notes.push('They break fast when they win the ball.');
      if (last.tempo === 0 && last.pass === 0) notes.push('They keep the ball and wait for a gap.');
    } else notes.push('First match of the season, so we only know their usual style.');
    const best = c.squad.filter((p) => { const o = x.players.get(p.id)!; return !o.injured && !o.banned; }).map((p) => ({ p, o: x.players.get(p.id)! })).sort((a, q) => (q.o.goals * 3 + ovrOf(q.p, q.o.memory)) - (a.o.goals * 3 + ovrOf(a.p, a.o.memory)))[0];
    return { club: id, ovr: round1(this.#ovr(x, id)), place: table.find((r) => r.club === id)?.place ?? 0, style: b.system.preset, shape: describe(b.system), notes, danger: best && { id: best.p.id, name: best.p.name, look: this.#state().looks.get(best.p.id)!, age: ageAt(best.p, x.world.year), ovr: round1(ovrOf(best.p, best.o.memory)), goals: best.o.goals, apps: best.o.apps } };
  }
  /** Numbers run through the whole league, so no two messages share one */
  #mail(s: State, me: Seat, sender: string, subject: string, body: string, link?: string): void { me.inbox.push({ id: Math.max(0, ...s.seats.map((h) => h.inbox.at(-1)?.id ?? 0)) + 1, round: s.seasons[0].round, sender, subject, body, link, read: false }); }
  #mailView(me: Seat, m: Mail): MailView {
    // every club has its own people. The host's keep the faces they had before there were seats.
    const s = this.#state(), key = `${s.world.seed}/${me.id === HOST ? '' : `${me.id}/`}${m.sender}`, rng = createRng(`staff/${key}`), g = rng.next() < 0.5 ? 'f' : 'm', age = rng.int(34, 58), look: Look = makeLook(`staff/${key}`, rng.pick(['ENG', 'ENG', 'IRL', 'NGA', 'FRA', 'ESP'] as const), age, g);
    return { ...m, face: { look, g, age } };
  }

  /* ---- the team ---- */
  /** After somebody moves, his role must fit the new position. Anything else wrong is left for the checks. */
  #fixed(me: Seat, sheet: Sheet): Sheet { const wrong = sheetProblems(this.#own(me), me.club, sheet); if (wrong.some((w) => /Unknown shape|eleven players from|incomplete/.test(w))) no(wrong[0]!); return fixRoles(this.#own(me), me.club, sheet); }
  /** Safe to do sums with: ids exist and every part is there. It may still name injured players. */
  #readable(me: Seat, sheet: Sheet): void { const wrong = sheetProblems(this.#own(me), me.club, sheet).filter((w) => !/injured|suspended|twice|goalkeeper/.test(w)); if (wrong.length) no(wrong[0]!); }
  #planProblems(me: Seat, sheet: Sheet): string[] { return sheetProblems(this.#own(me), me.club, sheet).filter((w) => !/injured|suspended|twice|goalkeeper/.test(w)); }
  #legal(me: Seat, sheet: Sheet): void { const wrong = sheetProblems(this.#own(me), me.club, sheet); if (wrong.length) no(wrong[0]!); }
  #tonight(me: Seat, sheet: Sheet): TonightView {
    const x = this.#own(me);
    this.#readable(me, sheet);
    const t = teamTonight(x, me.club, sheet);
    return { overall: round1(t.overall), usual: round1(t.usual), units: t.units, style: round1(t.style), settled: t.settled, players: t.players.map((p) => { const r = mainReason(p.reasons); return { player: p.player, level: round1(p.level), levels: [round1(p.levels[0]), round1(p.levels[1]), round1(p.levels[2])], usual: round1(p.usual), fit: p.fit, energy: Math.round(p.energy), hurts: r.against, helps: r.for }; }), problems: sheetProblems(x, me.club, sheet) };
  }
  #team(me: Seat): TeamView { return { sheet: me.sheet, tonight: this.#tonight(me, me.sheet), presets: [...me.presets.keys()].sort() }; }

  /* ---- a matchday ---- */
  #view(who: number): View | undefined { return this.#playing?.views.find((v) => v.me.id === who); }
  #eye(who: number): Eye | undefined { return this.#playing?.eyes.find((e) => e.me.id === who); }
  #may(wrong: string | undefined): void { if (wrong) no(wrong); }
  /** Does he decide about the clock? Also when his own match is over, and from the stands when no manager plays. Gives the match he does it for. */
  #clock(who: number): LiveMatch {
    const day = this.#playing?.day, e = this.#eye(who);
    if (!day) return this.#live(who);
    if (!e || day.over) return no('No match is being played');
    if (!day.decides(who)) no('Only those who play decide about the clock');
    if (!day.presence.here(who)) no('You are away and the assistant is in charge. Say that you are back first.');
    return e.on.live;
  }
  /** His match, if he may do something in it */
  #live(who: number): LiveMatch {
    const v = this.#view(who), day = this.#playing?.day;
    if (!v && this.#eye(who)) return no('You are watching. Only those who play can do that');
    if (!v || day?.over || v.live.over) return no('No match is being played');
    if (day && !day.presence.here(who)) no('You are away and the assistant is in charge. Say that you are back first.');
    return v.live;
  }
  #pushed(): null { this.#push(true); return null; }
  /** What a manager's club plays with. In a league played together nobody is there to be asked, so a team that cannot play is put right. */
  #sheetFor(me: Seat, away: ReadonlySet<number>): Sheet {
    const x = this.#own(me), { sheet: s } = me;
    return away.has(me.id) ? assistantSheet(x, me.club, { form: s.form, formIn: s.formIn, base: s.base }, s.style, s.plan) : sheetProblems(x, me.club, s).length ? repair(x, me.club, s).sheet : s;
  }
  /** Sets up the matches of one kick-off time, with every team as it is now. The round begins with its first kick-off. */
  #prepare(m: Moment, away?: ReadonlySet<number>, shared = false): Playing {
    const s = this.#state(), them = this.#managersIn(m);
    if (this.#busy || this.#playing) no('A match is already being played');
    if (!away) for (const me of them) this.#legal(me, me.sheet);
    const sheets = new Map(them.map((h) => [h, away ? this.#sheetFor(h, away) : h.sheet]));
    if (!s.seasons.some((q) => this.#isOpen(q))) for (const q of s.seasons) beginRound(q);
    // matches without a manager that kicked off earlier and are still going are played with these
    const games = [...this.#moments(m.round).filter((q) => this.#runningAt(q, m)).flatMap((q) => q.games), ...m.games];
    const readies = s.seasons.flatMap((q) => readyMatches(q, games.filter((g) => g.x === q).map((g) => g.f), new Map(them.filter((h) => q.clubs.has(h.club)).map((h) => [h.club, choiceOf(q, h.club, sheets.get(h)!)]))));
    const done = new Map<Ready, Match>(), lives = new Map<Ready, LiveMatch>(), round = s.seasons.flatMap((x) => x.fixtures.filter((f) => f.round === m.round).map((f) => ({ x, f })));
    const views = them.map((me): View => {
      const ready = readies.find((r) => r.home === me.club || r.away === me.club)!, side: Side = ready.home === me.club ? 0 : 1, met = lives.get(ready), live = met ?? new LiveMatch(ready, side, sheets.get(me)!, shared);
      met?.join(side, sheets.get(me)!);
      lives.set(ready, live);
      return { me, side, live, ready, start: this.#start(ready, round, { side, may: 'all', beside: shared }) };
    });
    const all = Promise.all(readies.filter((r) => !lives.has(r)).map(async (r) => { done.set(r, await this.crew.play(r)); })).then(() => undefined);
    this.#reach(m.date, m.at);
    return { away, views, eyes: views.map(({ me, live, ready }) => ({ me, on: { live, ready }, seen: 0, sent: 0, lastNow: 0 })), lives, moment: m, readies, round, done, all };
  }
  /** Turns somebody's screens to a match that is being played. One between AI clubs is played on the clock from then on, and starts at the minute it has reached. */
  #look(me: Seat, home: number): void {
    const g = this.#playing, day = g?.day;
    // before the first match is on the clock nothing is over
    if (!g || !day || (day.lives.length && day.over)) return no('No match is being played');
    if (!day.presence.here(me.id)) no('You are away. Say that you are back first.');
    const ready = g.readies.find((r) => r.home === home) ?? no('That match is not being played now');
    let live = g.lives.get(ready);
    if (!live) {
      const k = this.#slot(this.#seasonOf(home), ready.round, home), before = minutesBetween(k, { ...k, at: g.moment.at }), lead = day.lead, wall = (lead ? this.#wall(lead) : 0) + before;
      if (wall >= WHISTLE) no('That match is over');
      live = new LiveMatch(ready, 0, undefined, true);
      if (before) { const rest = wall >= 45 && wall < 45 + BREAK; live.enter(minuteAt(wall)!, wall >= 45 + BREAK ? 2 : 1, rest ? LIVE.halfTime * (1 - (wall - 45) / BREAK) : undefined); } else if (lead) live.beside(lead);
      day.join(live, before > 0); g.lives.set(ready, live);
    }
    let e = this.#eye(me.id);
    if (!e) g.eyes.push((e = { me, on: { live, ready }, seen: 0, sent: 0, lastNow: 0 }));
    Object.assign(e, { on: { live, ready }, seen: 0, sent: live.visible, again: false, told: false, hold: true });
    this.#list(true);
  }
  #startFor(e: Eye): LiveStart {
    const v = this.#view(e.me.id), g = this.#playing!;
    if (v && v.ready === e.on.ready) return v.start;
    return this.#start(e.on.ready, g.round, { side: 0, watching: true, may: v ? 'all' : g.day!.decides(e.me.id) ? 'clock' : 'nothing', beside: true });
  }
  #start(ready: Ready, round: Playing['round'], how: Pick<LiveStart, 'side' | 'watching' | 'may' | 'beside'>): LiveStart {
    const s = this.#state(), x = this.#seasonOf(ready.home), [h, a] = [s.kits.get(ready.home)!, s.kits.get(ready.away)!], away = a[awayChoice(h, a)], k0 = keeperKit(h.home, away, h.keeper), k1 = keeperKit(away, h.home, a.keeper, k0), rng = createRng(ready.seed).stream('day'), c = this.#club(ready.home);
    const person = (p: Player): LivePlayer => ({ id: p.id, name: p.name, number: p.number, look: s.looks.get(p.id)!, age: ageAt(p, s.world.year) }), place = tableOf(x).findIndex((r) => r.club === ready.home);
    return {
      round: ready.round, home: ready.home, away: ready.away, ...how, kits: [h.home, away], keepers: [k0, k1], players: [ready.lineups[0].xi.map(person), ready.lineups[1].xi.map(person)], bench: [ready.lineups[0].bench.map(person), ready.lineups[1].bench.map(person)],
      attendance: Math.round(c.capacity * Math.min(1, 0.74 + 0.16 * (1 - place / 20) + rng.next() * 0.12)), ...this.#when(x, ready.round, ready.home), others: round.filter((q) => q.f.home !== ready.home).map(({ x: q, f }) => ({ division: q.division, home: f.home, away: f.away, ...this.#when(q, f.round, f.home) })),
    };
  }
  /** Plays what comes before your next kick-off, at once. With `marks` it stops before that at a match you marked. */
  async #toMine(who: number, alone = true, marks = false): Promise<Moment> {
    const me = this.#me(who);
    if (alone && this.#state().seats.length > 1) no('A league with several managers is played together, under Online');
    // another manager's match on the way is played with the team he saved
    const m = (await this.#advance((q) => (marks ? this.#stops(me, q) : this.#plays(me, q)), [], me)) || no('The season is over');
    if (m === 'until') return no('The season is over');
    this.#flush();
    return m;
  }
  async #kickoff(who: number): Promise<LiveStart> {
    const m = await this.#toMine(who, true, true), me = this.#me(who);
    if (!this.#plays(me, m)) {
      // from the stands. If the page is closed, the match still ends by itself.
      this.#playLive(m, new Set(), { here: () => true, absent: () => false }, true).catch((e: unknown) => this.tell({ type: 'problem', text: e instanceof Error ? e.message : String(e) }));
      const e = this.#eye(who) ?? no('No match is being played');
      e.hold = false;
      return this.#startFor(e);
    }
    const g = (this.#playing = this.#prepare(m)), v = g.views[0]!;
    let last = performance.now();
    g.timer = setInterval(() => {
      const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      if (this.#playing !== g) return;
      v.live.advance(dt);
      this.#push();
      if (v.live.over && !this.#busy) { clearInterval(g.timer); this.#finish(g).then(() => this.tell({ type: 'over', report: v.me.reports.get(v.ready.round)! }, v.me.id), (e: unknown) => this.tell({ type: 'problem', text: e instanceof Error ? e.message : String(e) })); }
    }, 50);
    return v.start;
  }
  /** Sends what the clock has reached, and nothing after it */
  #push(now = false): void { for (const e of this.#playing?.eyes ?? []) this.#send(e, now); }
  /** Tells everybody what is being played, once a second at most and only when something changed */
  #list(now = false): void {
    const g = this.#playing, at = performance.now();
    if (!g?.day || (!now && g.list && at - g.list.at < 1000)) return;
    const matches = this.#matches(), text = JSON.stringify(matches);
    if (text !== g.list?.text) this.tell({ type: 'matches', matches });
    g.list = { at, text };
  }
  /** The matches of this hour, those with a manager or a watcher first */
  #matches(): MatchNow[] {
    const g = this.#playing, lead = g?.day?.lead;
    if (!g || !lead) return [];
    const wall = this.#wall(lead), seats = this.#state().seats;
    return g.readies.map((r): MatchNow => {
      const x = this.#seasonOf(r.home), now = this.#standing(g, x, r, g.moment, wall);
      return { home: r.home, away: r.away, division: x.division, score: now.score ?? [0, 0], minute: Math.floor(now.minute), over: now.over, managers: seats.filter((h) => h.club === r.home || h.club === r.away).map((h) => h.id), watching: g.eyes.filter((e) => e.on.ready === r && !g.views.some((v) => v.me === e.me && v.ready === r)).map((e) => e.me.id) };
    }).sort((a, b) => b.managers.length - a.managers.length || b.watching.length - a.watching.length);
  }
  #send(g: Eye, now: boolean): void {
    if (g.hold) return;
    const { live } = g.on;
    const to = live.visible, from = Math.max(g.sent, to - 2400);
    // while a goal is shown again there are no new frames, but the screens must know where the replay is, and when it is over
    if (to >= g.sent || live.replay || g.again) {
      g.again = !!live.replay;
      const n = to - from + 1, size = FRAME.size * 2, first = FRAME.header * 8, head = new Float64Array(FRAME.header), data = new Uint8Array(first + n * size);
      head[0] = from; head[1] = live.head; head[2] = live.now(live.m.ev.length).moment ? 1 : 0; head[3] = performance.now();
      const r = live.replay;
      head[4] = r ? r.at : -1; head[5] = r?.angle ?? 0; head[6] = r?.strike ?? 0; head[7] = r?.goal ?? 0;
      data.set(new Uint8Array(head.buffer), 0);
      for (let i = 0; i < n; i++) { const f = live.frame(from + i); data.set(new Uint8Array(f.buffer), first + i * size); }
      g.sent = to + 1;
      this.tell({ type: 'frames', data: data.buffer }, g.me.id);
    }
    if (now || performance.now() - g.lastNow > 240 || (live.over && !g.told)) { g.told = live.over; g.lastNow = performance.now(); this.tell({ type: 'live', now: this.#nowFor(g) }, g.me.id); }
  }
  /** For a screen that has just joined: everything it missed */
  catchUp(who = this.host): LiveNow | undefined { const e = this.#eye(who); return e && this.#nowFor(e, 0); }
  #nowFor(e: Eye, from = e.seen): LiveNow {
    const g = this.#playing!, own = this.#view(e.me.id), { live, ready } = e.on, { seen: upTo, ...now } = live.now(from, own?.ready === ready ? own.side : null);
    e.seen = upTo;
    if (own) now.timeouts = own.live.timeouts[own.side];
    if (g.day) now.shared = g.day.view(e.me.id, live);
    const mine = this.#slot(this.#seasonOf(ready.home), ready.round, ready.home), wall = this.#wall(live), at = { date: this.#when(this.#seasonOf(ready.home), ready.round, ready.home).date, at: mine.at };
    now.clock = mine.at + wall;
    now.others = g.round.filter((q) => q.f.home !== ready.home).map(({ x, f }) => this.#standing(g, x, f, at, wall));
    return now;
  }
  /** Minutes on the wall since a live match kicked off */
  #wall(l: LiveMatch): number { return l.over ? WHISTLE : l.phase === 'half-time' ? 45 + BREAK * (1 - Math.max(0, l.left) / LIVE.halfTime) : wallAt(l.minute, l.half); }
  /** Another match as it stands `wall` minutes after the kick-off `at`: some finished yesterday, some have not begun */
  #standing(g: Playing, x: Season, f: Fixture, at: { date: string; at: number }, wall: number): OtherNow {
    const r = g.readies.find((q) => q.home === f.home);
    // played at an earlier kick-off, or still to come
    if (!r) { const done = x.results.find((q) => q.round === f.round && q.home === f.home); return done ? { score: done.score, minute: 90, over: true } : { minute: 0, over: false }; }
    const live = g.lives.get(r), open = !!g.day && !g.day.over;
    if (live) return { score: live.score, minute: live.minute, over: live.over, ...(open && { open }) };
    const k = this.#slot(x, f.round, f.home), late = wall + daysBetween(this.#when(x, f.round, f.home).date, at.date) * 1440 + at.at - k.at, minute = minuteAt(late);
    if (minute === undefined) return { minute: 0, over: false };
    const m = g.done.get(r), over = late >= WHISTLE, score: [number, number] = [0, 0];
    for (const e of m?.ev ?? []) if (e.k === 'goal' && (over || e.m <= minute)) score[e.t]++;
    return { score, minute, over, ...(open && !over && { open }) };
  }
  async #quick(who: number): Promise<MatchReport> { const g = (this.#playing = this.#prepare(await this.#toMine(who, false))); for (const v of g.views) v.live.finish(); await this.#finish(g); return this.#me(who).reports.get(g.views[0]!.ready.round)!; }
  /** Closes the matches of a kick-off time and saves them, or with `later` keeps them for `#flush`. Gives their results. */
  async #finish(g: Playing, quiet = false, later = false): Promise<FixtureView[]> {
    this.#busy = true;
    try {
      await g.all;
      const s = this.#state(), seeds = new Map<string, number>(), before = new Map(g.views.map(({ me }) => [me, new Map(this.#club(me.club).squad.map((p) => [p.id, known(p, this.#own(me).players.get(p.id)!.memory)]))]));
      for (const [ready, live] of g.lives) { live.finish(); g.done.set(ready, live.m); }
      // the report reads the event record, so it is written before the record is cleared
      const played = s.seasons.map((x) => closeRound(x, g.readies.filter((r) => x.clubs.has(r.home)).map((ready) => ({ ready, match: g.done.get(ready)! })), true));
      this.#ovrs = new WeakMap();
      this.#reach(g.moment.date, g.moment.at + WHISTLE);
      s.seasons.forEach((x, i) => { for (const p of played[i]!) seeds.set(matchKey(x.division, p.round, p.home), p.seed); });
      for (const v of g.views) {
        const { me } = v, mine = played.flat().find((p) => p.home === me.club || p.away === me.club)!, report = this.#report(v, mine);
        me.reports.set(mine.round, report);
        // whoever was not there at the end is told about it when he comes back
        if (me.seen === mine.round - 1 && !(g.day ? g.day.presence.absent(me.id) : g.away?.has(me.id))) me.seen = mine.round;
        this.#after(me, report, before.get(me)!);
        // the plan he ended the match with is not kept: the team sheet is, with anybody who cannot play next week replaced
        const fixed = repair(this.#own(me), me.club, me.sheet);
        if (fixed.changes.length && this.#next(me)) this.#mail(s, me, 'Assistant coach', 'I had to change your team', `${fixed.changes.join('. ')}. Have a look before the next match.`, 'team');
        me.sheet = fixed.sheet;
        if (!this.#next(me)) this.#seasonEnd(me);
      }
      for (const [k, v] of seeds) this.#unsaved.set(k, v);
      if (!later) { saveMatchday(this.#db!, s, this.#unsaved); this.#unsaved.clear(); }
      return s.seasons.flatMap((x, i) => played[i]!.map((p): FixtureView => ({ division: x.division, round: p.round, ...this.#when(x, p.round, p.home), home: p.home, away: p.away, score: p.score })));
    } catch (e) {
      // what is in memory has moved on but the file has not, so go back to the file
      const file = basename(this.#file);
      this.#busy = false; this.#shut(); this.#open(file);
      this.tell({ type: 'problem', text: 'A matchday could not be saved', detail: e instanceof Error ? e.stack : String(e) });
      return no('The matchday could not be saved. You are back before kick-off, and nothing else is lost.');
    } finally { this.#busy = false; this.#playing = undefined; if (g.day) this.tell({ type: 'matches', matches: [] }); if (!quiet) this.tell({ type: 'home' }); }
  }
  #report(g: View, p: Played): MatchReport {
    const s = this.#state(), { side } = g, m = p.match, x = this.#own(g.me), l = p.lineups[side], squad = this.#club(g.me.club).squad, places = slotsOf(l.base ?? l.form), off = new Map(m.rec.filter((e) => e.action === 'sub' && e.team === side).map((e) => [e.second!, Math.min(90, Math.floor(e.s / 60) + 1)]));
    const players = [...m.P, ...m.gone].filter((a) => a.t === side).map((a): ReportPlayer => {
      const q = squad.find((z) => z.id === a.q.id)!, i = l.xi.indexOf(q), scores = i >= 0 ? g.ready.conditions[side][i]!.scores : undefined, r = scores ? mainReason(explain(x, q, scores)) : {};
      return { id: q.id, name: q.name, slot: i >= 0 ? places[i]! : 'on', rating: round1(a.rt), goals: a.g, assists: a.a, energy: Math.round(a.cond), minutes: Math.max(0, (off.get(a.num) ?? 90) - a.came), shown: i >= 0 ? round1(p.shown[side][i]!) : undefined, hurts: r.against, helps: r.for, yellow: a.yel > 0, red: !!a.sent, injured: a.hurt > 0 };
    }).sort((a, b) => (a.slot === 'on' ? 1 : 0) - (b.slot === 'on' ? 1 : 0) || l.xi.findIndex((q) => q.id === a.id) - l.xi.findIndex((q) => q.id === b.id));
    const started = players.filter((q) => q.shown !== undefined), mean = started.reduce((a, q) => a + q.shown!, 0) / started.length, notes: string[] = [], up = started.toSorted((a, b) => b.shown! - a.shown!)[0]!, down = started.toSorted((a, b) => a.shown! - b.shown!)[0]!;
    const [us, them] = [m.st[side], m.st[1 - side]!], better = us.xg - them.xg, result = m.score[side]! - m.score[1 - side]!;
    notes.push(`${Math.abs(better) < 0.4 ? 'The chances were about even' : better > 0 ? 'You had the better chances' : 'They had the better chances'} (quality ${us.xg.toFixed(1)} against ${them.xg.toFixed(1)})${better > 0.4 && result < 0 ? ', but they took theirs' : better < -0.4 && result > 0 ? ', but you took yours' : ''}.`);
    notes.push(Math.abs(mean) < 0.35 ? 'The eleven played at about their usual level.' : `The eleven showed ${Math.abs(round1(mean))} points ${mean > 0 ? 'more' : 'less'} than on an ordinary day.`);
    if (up.shown! > 1 && up.helps) notes.push(`${up.name} was at his best (+${up.shown}): ${up.helps.text}.`);
    if (down.shown! < -1 && down.hurts) notes.push(`${down.name} was held back (${down.shown}): ${down.hurts.text}.`);
    return { round: p.round, ...this.#when(this.#own(g.me), p.round, p.home), home: p.home, away: p.away, score: p.score, goals: m.ev.filter((e) => e.k === 'goal').map((e) => ({ minute: e.m, side: e.t, text: e.n })), stats: m.st, events: m.ev.filter((e) => e.big || e.k === 'yel' || e.k === 'sub').map((e) => ({ minute: e.m, text: e.x, side: e.t })), players, changes: g.live.changes[side], attendance: g.start.attendance, notes };
  }
  /** Messages about things that really happened */
  #after(me: Seat, r: MatchReport, before: Map<number, ReturnType<typeof known>>): void {
    const s = this.#state(), x = this.#own(me), squad = this.#club(me.club).squad;
    for (const p of r.players) {
      const o = x.players.get(p.id)!;
      if (p.injured) this.#mail(s, me, 'Head physio', `${p.name}: ${o.injury}`, `He misses the next ${o.injured === 1 ? 'match' : `${o.injured} matches`}.`, `player/${p.id}`);
      else if (o.banned) this.#mail(s, me, 'Assistant coach', `${p.name} is suspended`, `He misses the next ${o.banned === 1 ? 'match' : `${o.banned} matches`}${p.red ? ' after the red card' : ' for too many bookings'}.`, `player/${p.id}`);
    }
    for (const p of squad) {
      const now = known(p, x.players.get(p.id)!.memory), was = before.get(p.id)!;
      const need = !was.main && now.main ? now.main : !was.second && now.second ? now.second : undefined;
      if (need) this.#mail(s, me, 'Assistant coach', `I understand ${p.name} better now`, `${need === now.main && !was.main ? 'More than anything, he needs' : 'He also needs'} ${need === 'involvement' ? 'to feel involved' : need}. ${NEED_TIP[need]}`, `player/${p.id}`);
    }
    const tired = me.sheet.xi.map((id) => ({ p: squad.find((q) => q.id === id)!, e: x.players.get(id)!.energy })).filter((q) => q.e < 78);
    if (tired.length >= 3) this.#mail(s, me, 'Head physio', `${tired.length} starters are tired`, `${tired.sort((a, b) => a.e - b.e).slice(0, 3).map((q) => `${q.p.name} (${Math.round(q.e)}%)`).join(', ')}. Rest one or two if you can.`, 'team');
  }
  #seasonEnd(me: Seat): void {
    const s = this.#state(), t = tableOf(this.#own(me)), place = t.findIndex((r) => r.club === me.club) + 1, row = t[place - 1]!;
    this.#mail(s, me, 'Owner', `The season is over: you finished ${ordinal(place)}`, `${row.points} points, ${row.won} wins, ${row.scored} goals scored and ${row.conceded} conceded. ${place === 1 ? 'Champions. I will never forget this.' : place <= 6 ? 'Better than anybody expected.' : place <= 14 ? 'A solid year. Next time, more.' : place <= 17 ? 'Too close to the drop for my liking.' : 'We go down. That hurts.'}`, 'table');
  }
}
export const ordinal = (n: number): string => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
const NEED_TIP: Record<string, string> = {
  'a clear role': 'Keep him in one position and one role.', freedom: 'Give him an attacking duty and few personal instructions.', 'the ball': 'Play through him.', space: 'Quick, forward passing puts him in behind.', backing: 'Keep picking him after a bad day.', teaching: 'He grows with a coach who is strong with his unit, and a settled system.',
  'a trusted partner': 'Keep the same men beside him.', 'a leader': 'Put an experienced leader near him.', involvement: 'Good matches feed him, bad ones linger.', 'the big stage': 'He comes alive when a match matters.',
};
