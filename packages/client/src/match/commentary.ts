/** The two commentators. One calls the play, the other, a former player, says something about it when there is time. Everything they can say was recorded beforehand (`packages/tools/commentary`), nothing is made up during a match. `Booth` decides what is said, and like the crowd it only follows what the screen shows. `Microphone` plays it. */
import { isCup } from '@bl/engine';
import type { Cue, LiveNow, LiveStart } from '@bl/server/protocol';

const KEY = 'bl.commentary', SAID = 'bl.said';
export const commentarySetting = {
  get: (): number => { try { const v = Number(localStorage.getItem(KEY) ?? 85); return v >= 0 && v <= 100 ? v : 85; } catch { return 85; } },
  set: (v: number): void => { try { localStorage.setItem(KEY, String(v)); } catch { /* only for now then */ } },
};
/** Every recording and how long it is, in seconds: `goal/3`, `name.up/hartley`, `goal.lead/ashmere-rovers`, `score/2-1` */
export type Index = Record<string, number>;
export interface Mouth { /** says it now */ say(id: string, gain?: number): void; /** breaks off what is being said */ hush(): void }
/** What the club names are, by id. The match only knows numbers. */
export interface Names { club: (id: number) => string; ground: string }
/** The man on the ball, seen from his own side: metres to their goal line, and from the middle of the pitch */
export interface OnBall { id: number; side: 0 | 1; left: number; aside: number }

export const slug = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** How much it matters. Something that matters more breaks off what is being said. */
const TALK = 0, PLAY = 1, ACTION = 2, SHOT = 3, HUGE = 4;
interface Bit { id: string; /** seconds of silence before it */ gap: number; worth: number; /** when it is too late for it */ until: number }
type Say = string | [group: string, key: string];

export class Booth {
  #out: Mouth; #index: Index; #live: LiveStart; #names: Names; #rnd: () => number; #groups = new Map<string, string[]>();
  /** recordings in the order they were last used, also in earlier matches */ #said: string[];
  /** seconds on the clock of this object, which `tick` moves on */
  #t = 0; #free = 0; #worth = -1; #queue: Bit[] = [];
  #now: LiveNow | undefined; #phase: LiveNow['phase'] | undefined; #last = new Map<number, string>(); #sides = new Map<number, 0 | 1>();
  /** the last man named, and when */ #named = { id: 0, at: -9 }; /** names in a row without a breath */ #row = 0; #ball: OnBall | undefined; #had = 0; /** who had it last */ #lately: 0 | 1 | undefined; /** when play last stopped */ #dead = -9;
  #remark = 30; #alone = -9; #corner: { side: 0 | 1; minute: number } | undefined; #subbed = -99; #shown = -1; #restart = false; #told = new Set<string>(); #behind: [boolean, boolean] = [false, false]; #tries = new Map<number, number>(); #saves: [number, number] = [0, 0]; #score: [number, number] = [0, 0];
  constructor(out: Mouth, index: Index, live: LiveStart, names: Names, said: string[] = [], rnd: () => number = Math.random) {
    this.#out = out; this.#index = index; this.#live = live; this.#names = names; this.#said = said; this.#rnd = rnd;
    for (const id of Object.keys(index)) { const g = id.slice(0, id.indexOf('/')); (this.#groups.get(g) ?? this.#groups.set(g, []).get(g)!).push(id); }
    for (const t of [0, 1] as const) for (const p of [...live.players[t], ...live.bench[t]]) { this.#last.set(p.id, slug(p.name.slice(p.name.indexOf(' ') + 1))); this.#sides.set(p.id, t); }
  }
  get said(): string[] { return this.#said.slice(-900); }
  /** whether somebody is talking, for the crowd to be a little quieter */
  get talking(): boolean { return this.#t < this.#free; }

  /* ---- finding a recording ---- */
  /** One of the group, never one that was used lately while there is another */
  #one(group: string): string | undefined {
    const all = this.#groups.get(group); if (!all) return undefined;
    const old = all.map((id) => [id, this.#said.lastIndexOf(id)] as const).sort((a, b) => a[1] - b[1]), fresh = old.filter(([, at]) => at < 0), from = fresh.length ? fresh : old.slice(0, Math.ceil(old.length / 2));
    return from[Math.floor(this.#rnd() * from.length) % from.length]![0];
  }
  #find(x: Say): string | undefined { if (typeof x === 'string') return this.#one(x); const id = `${x[0]}/${x[1]}`; return id in this.#index ? id : undefined; }
  #name(how: 'flat' | 'up' | 'shout' | 'co', id: number | undefined): Say { return [`name.${how}`, this.#last.get(id ?? 0) ?? '']; }
  #club(side: 0 | 1): string { return slug(this.#names.club(side ? this.#live.away : this.#live.home)); }
  #chance(p: number): boolean { return this.#rnd() < p; }
  /** The same for tackles, clearances and lost balls: not one after the other */
  #small(p: number): boolean { if (this.#t - this.#tackle < 7 || !this.#chance(p)) return false; this.#tackle = this.#t; return true; }
  #tackle = -9;

  /** Puts these one after another, with the silence before each. What there is no recording of is left out. `late`: seconds after which it is not worth saying any more. */
  #say(worth: number, late: number, ...list: [gap: number, what: Say | undefined | false][]): void {
    // whoever is in the middle of something that matters as much goes on, and this comes after it
    if (worth > this.#worth || !this.talking) { if (this.talking && worth > this.#worth) { this.#out.hush(); this.#free = this.#t; } }
    this.#queue = this.#queue.filter((b) => b.worth >= worth || worth < ACTION);
    let until = this.#t + late;
    for (const [gap, what] of list) {
      const id = what ? this.#find(what) : undefined; if (!id) continue;
      this.#queue.push({ id, gap, worth, until }); until += gap + this.#index[id]! + 1.5; this.#use(id);
    }
  }
  #use(id: string): void { if (id.startsWith('name.')) return; const at = this.#said.lastIndexOf(id); if (at >= 0) this.#said.splice(at, 1); this.#said.push(id); }
  #clear(): void { this.#queue = []; if (this.talking) { this.#out.hush(); this.#free = this.#t; } }

  /* ---- the news ---- */
  now(n: LiveNow): void {
    const was = this.#phase; this.#now = n; this.#phase = n.phase;
    if (!was) this.#score = [...n.score];
    if (n.phase !== was) this.#turn(n, was);
    const key = n.replay && n.replay.minute * 100 + n.replay.scorer % 100;
    if (key && key !== this.#shown) { this.#shown = key; if (!this.#queue.length && this.#chance(0.6)) this.#say(PLAY, 2.5, [0.6, 'replay.co']); }
  }
  #turn(n: LiveNow, was: LiveNow['phase'] | undefined): void {
    const [h, a] = n.score, gap = Math.abs(h - a), night = Number(this.#live.time.slice(0, 2)) >= 18, w = this.#live.weather, c = this.#live.cards;
    if (n.phase === 'walk-out') {
      const sky = w && (w.sky === 'rain' || w.sky === 'storm' ? 'rain' : w.sky === 'snow' ? 'snow' : w.sky === 'fog' ? 'fog' : w.wind >= 10 ? 'wind' : undefined);
      const early = (c?.[0].form.length ?? 0) < 4, same = c && c[0].division === c[1].division, story = this.#live.met || (c?.[0].manager && !c[0].manager.coach && c[1].manager && !c[1].manager.coach) ? 'derby' : early || !same ? undefined : c.every((x) => x.place <= 5) ? 'top' : c.every((x) => x.place >= 12) ? 'low' : undefined;
      this.#say(TALK, 6, [1.5, ['hello', slug(this.#names.ground)]], [0.4, ['home', this.#club(0)]], [0.25, ['visitors', this.#club(1)]], [0.9, sky ? `hello.${sky}` : night && 'hello.night'], [0.3, sky && sky !== 'fog' && `hello.${sky}.co`], [0.9, story && `hello.${story}`], [0.3, story ? `hello.${story}.co` : !sky && 'hello.co']);
    } else if (n.phase === 'play' && (was === 'walk-out' || (!was && n.minute <= 1 && n.half === 1))) { this.#clear(); this.#remark = this.#t + 35; this.#say(ACTION, 2, [0.5, 'kickoff']); }
    else if (n.phase === 'play' && was === 'half-time' && n.half !== 2) { this.#clear(); this.#remark = this.#t + 30; }
    else if (n.phase === 'play' && was === 'half-time') { this.#clear(); this.#remark = this.#t + 30; this.#say(ACTION, 2, [0.5, 'kickoff.second']); }
    // for extra time and penalties there are no recordings, so only what is true of any break is said
    else if (n.phase === 'half-time' && was && n.after) { this.#queue = []; this.#say(ACTION, 14, [1.4, h === a ? 'score.level' : ['stand', this.#club(h > a ? 0 : 1)]], [0.3, h + a > 0 && this.#standing(n)]); }
    else if (n.phase === 'half-time' && was) { this.#queue = []; this.#say(ACTION, 14, [1.4, 'half'], [0.4, this.#standing(n)], [0.8, h + a === 0 ? 'half.nil.co' : gap >= 3 ? 'half.lots.co' : h + a >= 4 ? 'half.goals.co' : gap === 0 ? 'half.level.co' : gap === 1 && 'half.one.co']); }
    // nobody gets points in the cup
    else if (n.phase === 'full time' && was && isCup(this.#live.round)) { this.#queue = []; this.#say(HUGE, 14, [1.9, 'full'], [0.4, !n.pens && gap > 0 && this.#standing(n)], [0.4, n.pens || gap === 1 ? 'full.close.co' : gap >= 4 && 'full.big'], [1, 'full.bye']); }
    else if (n.phase === 'full time' && was) {
      const win = h > a ? 0 : 1, more = n.stats[win].sh - n.stats[1 - win]!.sh;
      this.#queue = []; this.#say(HUGE, 14, [1.9, 'full'], [0.5, h === a ? (h ? 'full.draw' : 'full.nil') : ['full.win', this.#club(win)]], [0.25, this.#standing(n)],
        [0.6, gap && this.#behind[win] ? 'full.comeback' : gap >= 4 ? 'full.big' : win === 1 && gap > 0 && this.#chance(0.5) && 'full.away'],
        [0.5, h === a ? 'full.draw.co' : more >= 3 ? 'full.win.co' : more <= -5 ? 'full.lucky.co' : gap === 1 && 'full.close.co'], [1, 'full.bye']);
    }
  }
  /** "Two one": the side in front comes first */
  #standing(n: Pick<LiveNow, 'score'>): Say { const [h, a] = n.score; return ['score', `${Math.max(h, a)}-${Math.min(h, a)}`]; }

  /* ---- what the picture has just got to ---- */
  cues(list: Cue[]): void { for (const c of list) this.#event(c); }
  #event(e: Cue): void {
    // while the clock runs ahead nobody sees it happen
    if (this.#now?.skips && !SEEN.has(e.kind)) return;
    const minute = this.#now?.minute ?? 0, far = (e.metres ?? 0) >= 22, again = e.player !== undefined && this.#named.id === e.player && this.#t - this.#named.at < 2.5;
    const name = (how: 'flat' | 'up' | 'co', id = e.player): Say | false => { if (id === undefined) return false; this.#named = { id, at: this.#t }; return this.#name(how, id); };
    switch (e.kind) {
      case 'goal': this.#goal(e, minute); break;
      case 'strike':
        // his name is just being said: that is the call
        if (e.how === 'penalty' || (this.talking && this.#named.id === e.player && this.#t - this.#named.at < 0.8)) break;
        this.#say(SHOT, 0.35, [0, !again && this.#chance(0.7) ? name('up') : e.how === 'header' ? 'shot.head' : far ? 'shot.far' : 'shot']); break;
      case 'save': {
        this.#saves[e.side]++; const one = this.#t - this.#alone < 5;
        if (e.big) this.#say(SHOT, 1.2, [0, one ? 'save.one' : 'save.big'], [0.7, one ? 'save.one.co' : 'save.big.co']);
        else this.#say(SHOT, 1.2, [0.05, far || this.#chance(0.55) ? 'save' : 'save.good'], [0.8, this.#chance(0.25) && 'save.co']);
        this.#try(e); break;
      }
      case 'wide':
        if (e.big) this.#say(SHOT, 1.2, [0, 'wide.big'], [0.6, e.how === 'header' ? 'wide.head.co' : 'wide.big.co']);
        else this.#say(SHOT, 1.2, [0.1, e.what === 'over' ? 'over' : 'wide'], [0.8, this.#chance(0.35) && (e.how === 'header' ? 'wide.head.co' : far && 'wide.far.co')]);
        this.#try(e); break;
      case 'pin': this.#say(HUGE, 1, [0.1, name('up')], [0.1, 'goal.pen']); break;
      case 'pout': this.#say(HUGE, 1, [0.1, e.what === 'save' ? 'save.big' : e.what === 'post' ? 'post' : e.what === 'over' ? 'over' : 'wide']); break;
      case 'post': this.#say(SHOT, 1.2, [0, 'post'], [0.8, 'post.co']); this.#try(e); break;
      case 'block': this.#say(SHOT, 1, [0, e.big ? 'block.big' : 'block'], [0.7, this.#chance(e.big ? 0.8 : 0.2) && 'block.co']); break;
      case 'alone': this.#alone = this.#t; this.#say(SHOT, 0.5, [0, 'play.through']); break;
      case 'off': this.#say(ACTION, 2, [0.5, !again && this.#chance(0.5) && name('flat')], [0.1, 'offside'], [0.6, this.#chance(0.4) && 'offside.co']); break;
      case 'pen': this.#say(HUGE, 1.5, [0.2, 'pen'], [1.4, 'pen.co'], [2.2, 'pen.wait']); break;
      case 'yel': this.#say(SHOT, 6, [1.3, name('flat')], [0.15, 'yellow'], [0.6, e.why === 'persistent' || e.why === 'promising' ? `yellow.${e.why}.co` : minute < 60 && this.#chance(0.4) ? 'yellow.careful.co' : 'yellow.reckless.co']); break;
      case 'red': this.#say(HUGE, 6, [1, e.again ? 'red.second' : 'red'], [0.5, name('flat')], [1, 'red.co']); break;
      case 'inj': this.#say(SHOT, 5, [1.5, name('flat')], [0.3, 'injury'], [0.8, 'injury.co']); break;
      case 'sub': {
        // two or three changes at once are one piece of news
        if (this.#t - this.#subbed < 20) break; this.#subbed = this.#t; const s = this.#now?.score ?? [0, 0], d = s[e.side] - s[1 - e.side]!;
        this.#say(ACTION, 12, [1, 'sub'], [0.5, name('flat')], [0.1, 'sub.on'], [0.7, minute > 55 && this.#chance(0.6) && (d < 0 ? 'sub.chasing.co' : d > 0 ? 'sub.ahead.co' : 'sub.level.co')]); break;
      }
      case 'foul': if (e.what === 'advantage') { this.#say(PLAY, 1, [0.3, this.#chance(0.7) && 'advantage']); break; }
        if (e.big) this.#say(ACTION, 1.5, [0.1, 'foul.hard']); else if (this.#chance(0.75)) this.#say(ACTION, 1.5, [0.2, `foul.${e.what}`], [0.8, this.#chance(0.3) && e.what === 'trip' && 'foul.co']); break;
      case 'dead': this.#dead = this.#t; this.#lately = undefined;
        if (e.what === 'corner') { const more = this.#corner?.side === e.side && minute - this.#corner.minute <= 2; this.#corner = { side: e.side, minute }; this.#say(PLAY, 4, [0.5, more ? 'corner.again' : 'corner'], [1, this.#chance(0.4) && 'corner.co']); }
        else if (e.what === 'free' && (e.metres ?? 99) <= 28) this.#say(ACTION, 5, [0.8, 'free.near'], [0.6, this.#chance(0.7) && 'free.near.co']);
        break;
      case 'cross': this.#say(ACTION, 0.4, [0, !again && this.#chance(0.3) && name('flat')], [0, 'play.cross']); break;
      case 'past': if (this.#chance(0.55)) this.#say(ACTION, 0.6, [0, !again && name('up')], [0.05, 'play.past']); break;
      case 'won': this.#dead = this.#t; if (this.#small(0.5)) this.#say(PLAY, 0.5, [0, name('flat')], [0.1, 'play.won']); break;
      case 'clear': if (this.#small(0.6)) this.#say(PLAY, 0.8, [0.2, e.what === 'header' ? 'play.headed' : 'play.away']); break;
      case 'claim': { const how = e.what === 'caught' ? 'claim' : e.what === 'punched' ? 'punch' : e.what === 'dropped' ? 'drop' : undefined; if (how) this.#say(ACTION, 0.8, [0.1, `play.${how}`]); break; }
      case 'sweep': this.#say(ACTION, 0.5, [0, 'play.sweep']); break;
    }
  }
  /** who has had chances, for the one who has had too many */
  #try(e: Cue): void { if (e.player !== undefined && e.big) this.#tries.set(e.player, (this.#tries.get(e.player) ?? 0) + 1); }
  #goal(e: Cue, minute: number): void {
    const t = e.side, was = this.#score, s = (this.#score = e.score ? [...e.score] : t ? [was[0], was[1] + 1] : [was[0] + 1, was[1]]), mine = s[t], theirs = s[1 - t]!, d = mine - theirs, nth = e.nth ?? 1, m = e.metres ?? 12, corner = e.from === 'corner', club = this.#club(t), id = this.#last.get(e.player ?? 0) ?? '';
    this.#restart = true; this.#dead = this.#t; this.#lately = undefined; this.#named = { id: e.player ?? 0, at: this.#t }; this.#remark = this.#t + 45;
    if (d < 0) this.#behind[t] = true; if (d > 0) this.#behind[1 - t as 0 | 1] = true;
    // the call itself. It says what kind of goal it was, when that is worth more than the name.
    const late = minute >= 86 && (d === 0 || d === 1), kind = e.how === 'penalty' ? 'goal.pen' : e.how === 'free kick' ? 'goal.free' : m >= 22 ? 'goal.far' : late ? 'goal.late' : e.how === 'header' && this.#chance(0.7) ? 'goal.head' : m <= 4 && this.#chance(0.6) ? 'goal.tap' : undefined;
    const named: Say | undefined = kind ? undefined : nth >= 2 && this.#find(['goal.name.again', id]) ? ['goal.name.again', id] : this.#chance(0.45) && this.#find(['goal.name', id]) ? ['goal.name', id] : undefined;
    // where it leaves them
    const state: Say = d === 0 ? ['goal.level', club] : d < 0 ? ['goal.back', club] : d === 1 ? (this.#behind[t] ? 'goal.turned' : ['goal.lead', club]) : ['goal.more', club];
    const extra = nth === 3 ? 'goal.three' : nth === 4 ? 'goal.four' : d >= 4 ? 'goal.rout' : d === -1 && minute < 88 ? 'goal.game' : d <= -3 ? 'goal.comfort' : minute <= 4 ? 'goal.quick' : minute >= 43 && minute <= 45 ? 'goal.halftime' : nth === 2 ? 'goal.two' : undefined;
    const why = late ? 'goal.late.co' : e.how === 'penalty' ? 'goal.pen.co' : e.how === 'free kick' ? 'goal.free.co' : m >= 22 ? 'goal.far.co' : corner && this.#chance(0.7) ? 'goal.corner.co' : e.how === 'header' ? 'goal.head.co' : m <= 4 ? 'goal.tap.co' : `goal.${HOW[e.from ?? ''] ?? ''}.co`;
    const first = mine + theirs === 1 && nth < 3 && this.#chance(0.6);
    this.#say(HUGE, 1.5, [0, named ?? kind ?? 'goal'], [0.35, !named && this.#name('shout', e.player)],
      // the crowd has this moment
      [2, nth >= 3 ? extra : first && 'goal.first'], [nth >= 3 || first ? 0.4 : 2, state], [0.3, mine + theirs > 1 && ['score', `${Math.max(mine, theirs)}-${Math.min(mine, theirs)}`]], [0.7, this.#groups.has(why) ? why : 'goal.co'], [0.8, nth < 3 && extra]);
  }
  /** the ball is on the centre spot */
  centre(): void { if (!this.#restart || this.#phase !== 'play') return; this.#restart = false; if (!this.#queue.length) this.#say(PLAY, 1.5, [0.6, 'restart']); }

  /* ---- in between ---- */
  /** Once for every picture. `ball`: who has it. */
  tick(dt: number, ball?: OnBall): void {
    this.#t += dt; const n = this.#now;
    if (ball?.id !== this.#ball?.id) {
      this.#had = this.#t;
      // the other side has it, and nobody was tackled
      if (ball && this.#lately !== undefined && this.#lately !== ball.side && n?.phase === 'play' && !n.replay && !n.skips && this.#t - this.#dead > 6 && this.#small(0.25)) this.#say(PLAY, 0.4, [0, 'play.cut']);
      if (ball) this.#lately = ball.side;
    }
    this.#ball = ball;
    if (this.talking) return;
    this.#worth = -1; const quiet = this.#t - this.#free, b = this.#queue[0];
    if (b) {
      if (this.#t > b.until) { this.#queue.shift(); return; }
      if (quiet >= b.gap) { this.#queue.shift(); this.#speak(b); }
      return;
    }
    if (n?.phase !== 'play' || n.replay || n.cheer || n.skips) return;
    if (quiet > 2.2 && this.#t > this.#remark && (!ball || ball.left > 45) && !n.moment) { this.#remark = this.#t + 28 + this.#rnd() * 20; this.#talk(n); return; }
    // the men on the ball, as they get it, with a breath now and then. In fast play nobody could follow.
    if (!ball || n.speed === 4 || ball.id === this.#named.id || this.#t - this.#had < 0.12 || this.#t - this.#had > 0.9) return;
    if (quiet < (this.#row >= 3 ? 3.5 : ball.left < 35 ? 0.25 : 0.9)) return;
    if (this.#row >= 3) this.#row = 0;
    this.#named = { id: ball.id, at: this.#t }; this.#row++;
    if (!this.#chance(ball.left < 35 ? 0.9 : 0.65)) return;
    const box = ball.left < 16.5 && ball.aside < 20, tail = box ? 'play.box' : ball.left < 38 && ball.aside > 20 && this.#chance(0.3) ? 'play.wide' : ball.left < 55 && ball.left > 25 && this.#chance(0.12) ? 'play.forward' : undefined;
    this.#say(box ? ACTION : PLAY, 0.4, [0, this.#name(box ? 'up' : 'flat', ball.id)], [0.25, tail]);
  }
  #speak(b: Bit): void { this.#out.say(b.id); this.#worth = b.worth; this.#free = this.#t + this.#index[b.id]!; }
  /** Something about the match as it stands, and only what the numbers say */
  #talk(n: LiveNow): void {
    if (n.half === 5) return;
    const [h, a] = n.score, d = Math.abs(h - a), m = n.minute, st = n.stats, all = st[0].pos + st[1].pos, open: [string, ...[number, Say | false][]][] = [], once = (key: string, ok: boolean, ...say: [number, Say | false][]) => { if (ok && !this.#told.has(key)) open.push([key, ...say]); };
    once('late', m >= 80 && m < 86, [0, 'clock.late'], [0.6, d === 0 ? 'late.level.co' : d === 1 ? 'late.one.co' : d >= 3 && 'late.done.co']);
    once('close', m >= 87 && d === 1, [0, 'clock.close']);
    once('hour', m >= 60 && m < 64, [0, 'clock.hour'], [0.4, d > 0 && ['stand', this.#club(h > a ? 0 : 1)]], [0.1, h + a > 0 && this.#standing(n)]);
    once('break', m >= 40 && m < 45, [0, 'clock.half']);
    if (!open.length) {
      once(`stand/${Math.floor(m / 15)}/${h}-${a}`, h + a > 0 && m > 10, [0, d === 0 ? 'score.level' : ['stand', this.#club(h > a ? 0 : 1)]], [0.1, this.#standing(n)]);
      once('nil', h + a === 0 && m >= 25, [0, 'clock.nil']);
      once('ball', m > 20 && all > 0 && Math.max(st[0].pos, st[1].pos) / all > 0.62, [0, 'ball.one.co']);
      once('shots', m > 25 && Math.abs(st[0].sh - st[1].sh) >= 7, [0, 'shots.one.co']);
      once('keeper', m > 40 && Math.max(...this.#saves) >= 6, [0, 'keeper.busy.co']);
      const [who] = [...this.#tries].find(([, k]) => k >= 3) ?? []; once('misses', who !== undefined && !n.on.find((p) => p.id === who)?.goals && n.on.some((p) => p.id === who && !p.off), [0, this.#name('co', who)], [0.2, 'misses.co']);
      once(`quiet/${Math.floor(m / 20)}`, m > 8 && st[0].sh + st[1].sh < m / 5, [0, 'quiet.co']);
    }
    if (!open.length) return;
    const [key, ...say] = open[Math.floor(this.#rnd() * open.length) % open.length]!; this.#told.add(key); this.#say(TALK, 2, ...say);
  }
}
/** what is told even when the clock has run past it */
const SEEN = new Set(['goal', 'red', 'pen', 'sub', 'inj']);
/** What the analyst looks at, for how the chance came about */
const HOW: Record<string, string> = { 'high cross': 'cross', 'low cross': 'cross', 'cut-back': 'cross', 'through ball': 'through' };

/** Plays them. It speaks into the same loudspeaker as the crowd, which makes room for it. */
export class Microphone implements Mouth {
  #ctx: AudioContext; #to: GainNode; #files = new Map<string, Promise<ArrayBuffer | undefined>>(); #on: { src: AudioBufferSourceNode; gain: GainNode } | undefined; #turn = 0; #waiting: string[] = []; #busy = 0; #done = false;
  constructor(ctx: AudioContext, out: AudioNode, volume: number) {
    this.#ctx = ctx; this.#to = ctx.createGain(); this.volume = volume;
    // the sound of a lip microphone in a commentary box: no rumble, a little closer, always the same level
    const low = ctx.createBiquadFilter(), near = ctx.createBiquadFilter(), press = ctx.createDynamicsCompressor();
    low.type = 'highpass'; low.frequency.value = 110; near.type = 'peaking'; near.frequency.value = 2800; near.gain.value = 2.5; near.Q.value = 0.8;
    press.threshold.value = -20; press.ratio.value = 3.5; press.attack.value = 0.004; press.release.value = 0.18;
    this.#to.connect(low).connect(near).connect(press).connect(out);
  }
  set volume(v: number) { this.#to.gain.value = 1.5 * (v / 100) ** 1.6; }
  /** Fetches these before they are needed, a few at a time, the first ones first */
  ready(ids: string[]): void { this.#waiting.push(...ids); while (this.#busy < 4 && this.#waiting.length) this.#next(); }
  #next(): void { const id = this.#waiting.shift(); if (!id || this.#done) return; this.#busy++; void this.#get(id).finally(() => { this.#busy--; this.#next(); }); }
  #get(id: string): Promise<ArrayBuffer | undefined> {
    let p = this.#files.get(id);
    if (!p) this.#files.set(id, (p = fetch(`/voice/${id}.m4a`).then((r) => (r.ok ? r.arrayBuffer() : undefined)).catch(() => undefined)));
    return p;
  }
  say(id: string, gain = 1): void {
    const turn = ++this.#turn, asked = this.#ctx.currentTime; if (this.#ctx.state !== 'running') return;
    // the browser empties what it decodes, so it gets a copy
    void this.#get(id).then((b) => b && this.#ctx.decodeAudioData(b.slice(0))).then((buffer) => {
      if (!buffer || this.#done || turn !== this.#turn || this.#ctx.currentTime - asked > 0.6) return;
      const src = this.#ctx.createBufferSource(), g = this.#ctx.createGain(); src.buffer = buffer; g.gain.value = gain; src.connect(g).connect(this.#to); src.start(); this.#on = { src, gain: g };
    }).catch(() => undefined);
  }
  hush(): void {
    this.#turn++; const on = this.#on; this.#on = undefined; if (!on) return; const t = this.#ctx.currentTime;
    on.gain.gain.setTargetAtTime(0, t, 0.025); on.src.stop(t + 0.15);
  }
  end(): void { this.#done = true; this.hush(); }
}
export const saidBefore = { get: (): string[] => { try { return JSON.parse(localStorage.getItem(SAID) ?? '[]') as string[]; } catch { return []; } }, set: (l: string[]): void => { try { localStorage.setItem(SAID, JSON.stringify(l)); } catch { /* then he may repeat himself in the next match */ } } };
/** The commentators for this match, with what they need for it on its way. None where there are no recordings. */
export async function commentators(mic: Microphone, live: LiveStart, names: Names): Promise<Booth | undefined> {
  const index = await fetch('/voice/index.json').then((r) => (r.ok ? (r.json() as Promise<Index>) : undefined)).catch(() => undefined); if (!index) return undefined;
  const men = [...live.players[0], ...live.players[1], ...live.bench[0], ...live.bench[1]].map((p) => slug(p.name.slice(p.name.indexOf(' ') + 1))), clubs = [slug(names.club(live.home)), slug(names.club(live.away))], own = new Set([...men, ...clubs, slug(names.ground)]);
  // first what opens the match, then what cannot wait, then the names, then the rest. Other clubs' and other men's recordings stay where they are.
  const of = (id: string) => id.slice(id.indexOf('/') + 1), each = (id: string) => /^(name\.|goal\.name|hello\/|home\/|visitors\/|stand\/|full\.win\/|goal\.(lead|level|more|back)\/)/.test(id), first = (id: string) => (/^(hello|home|visitors|kickoff)/.test(id) ? 0 : /^(shot|goal|save|wide|over|post|block)/.test(id) && !id.endsWith('.co') ? 1 : id.startsWith('name.') ? 2 : 3);
  mic.ready(Object.keys(index).filter((id) => !each(id) || own.has(of(id))).sort((a, b) => first(a) - first(b)));
  return new Booth(mic, index, live, names, saidBefore.get());
}
