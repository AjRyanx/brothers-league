/** One kick-off time played together: the brothers' matches, and any other that somebody watches, on one clock. The matches run by themselves, this decides when they stop and go on. Plan: Multiplayer (v1), sections 5 and 6. */
import type { Side } from '@bl/engine';
import { LIVE, type LiveMatch } from './live.ts';
import type { SharedNow } from './protocol.ts';

/** How long the teams wait in the tunnel for a screen that is still being built, how long a vote waits, how long a goal elsewhere or a notice stays on the screens, and how long the kick-off and the second half wait for somebody whose connection was lost. In seconds. */
export const DAY = { hold: 10, vote: 15, flash: 7, said: 8, grace: 8 };
/** Who is there. `here`: his screen is connected and he takes part. `absent`: long enough gone for the assistant to look after his team. */
export interface Presence { here(id: number): boolean; absent(id: number): boolean }
export interface Party { id: number; name: string; club: number; side: Side; live: LiveMatch }
/** Somebody in the stands */
export interface Watcher { id: number; name: string; club: number }
type What = 2 | 4 | 'skip';
const says = (w: What) => (w === 'skip' ? 'skipping to the end' : `${w}× speed`);

export class Day {
  readonly parties: readonly Party[]; readonly presence: Presence;
  /** the matches that kicked off together. They break and end together. */
  readonly lives: LiveMatch[];
  /** watched matches that kicked off earlier. They take their own break. */
  readonly early: LiveMatch[] = [];
  /** who is in the stands. They decide about the clock only when no manager plays. */
  readonly watchers: () => readonly Watcher[];
  #call: { by: Party; left: number } | undefined;
  #break: { left: number } | undefined;
  /** the teams are coming out, everywhere at once */
  #walk: { left: number; /** seconds they have waited in the tunnel, until they set off */ held?: number | undefined } | undefined;
  /** whose screen shows the ground */
  readonly #drawn = new Set<number>();
  readonly #ready = new Set<number>();
  /** who was here, and for how many seconds he has been gone */
  readonly #gone = new Map<number, number>();
  /** playing alone: half-time lasts until he goes on */
  untimed = false;
  #vote: { what: What; by: Watcher; yes: Set<number>; left: number } | undefined;
  #said: { text: string; left: number } | undefined;
  #flash: { live: LiveMatch; text: string; left: number } | undefined;
  readonly #goals = new Map<LiveMatch, number>();
  /** how a club is called in a goal message */
  readonly #nameOf: (club: number) => string;
  constructor(parties: readonly Party[], presence: Presence, nameOf: (club: number) => string, watchers: () => readonly Watcher[] = () => []) {
    this.watchers = watchers; this.parties = parties; this.presence = presence; this.#nameOf = nameOf;
    this.lives = [...new Set(parties.map((p) => p.live))];
    for (const l of this.lives) this.#goals.set(l, 0);
  }
  get over(): boolean { return this.lives.every((l) => l.over); }
  /** One that says where the clock is */
  get lead(): LiveMatch | undefined { return this.lives.find((l) => !l.over) ?? this.lives[0]; }
  /** Whose clock it is: the managers who play, or whoever watches when none of them does */
  get #deciders(): readonly Watcher[] { return this.parties.length ? this.parties : this.watchers(); }
  /** May he vote on the speed? */
  decides(id: number): boolean { return this.#deciders.some((p) => p.id === id); }
  /** Another match somebody wants to see. `early`: it kicked off before these. */
  join(live: LiveMatch, early = false): void {
    this.#goals.set(live, live.score[0] + live.score[1]);
    if (this.lead) live.speed = this.lead.speed;
    if (this.#call && live.phase === 'play') live.pause(this.#call.left);
    (early ? this.early : this.lives).push(live);
  }
  /** The matches begin with the teams coming out. It ends sooner when everybody who is there has seen enough. */
  comesOut(seconds: number): void { if (seconds <= 0) return; for (const l of this.lives) l.comesOut(seconds); this.#walk = { left: seconds, held: 0 }; }
  /** His screen is built. A slower computer needs some seconds more, and he should see all of it too. */
  drawn(id: number): void { this.#drawn.add(id); }
  /** Nobody is left to watch: the rest is played at once */
  finish(): void { this.#vote = undefined; this.#walk = undefined; this.#call = undefined; for (const l of [...this.lives, ...this.early]) { l.finish(); this.#goals.set(l, l.score[0] + l.score[1]); } }

  /** Moves everything on by `dt` real seconds */
  advance(dt: number): void {
    for (const p of this.parties) p.live.assist[p.side] = this.presence.absent(p.id);
    for (const p of this.#deciders) if (this.presence.here(p.id)) this.#gone.set(p.id, 0); else if (this.#gone.has(p.id)) this.#gone.set(p.id, this.#gone.get(p.id)! + dt);
    if (this.#said && (this.#said.left -= dt) <= 0) this.#said = undefined;
    if (this.#flash && (this.#flash.left -= dt) <= 0) this.#flash = undefined;
    if (this.#vote) { this.#vote.left -= dt; if (!this.#count() && this.#vote && this.#vote.left <= 0) { this.#say(`Not everybody agreed to ${says(this.#vote.what)}`); this.#vote = undefined; } }
    if (this.#call) {
      this.#call.left -= dt;
      for (const l of this.#all) if (l.phase === 'timeout') l.left = this.#call.left;
      if (this.#call.left <= 0) this.#playOn();
    }
    if (this.#walk) {
      if (this.#walk.held !== undefined && ((this.#walk.held += dt) >= DAY.hold || [...this.#deciders, ...this.watchers()].every((p) => !this.presence.here(p.id) || this.#drawn.has(p.id)))) this.#walk.held = undefined;
      if (this.#walk.held === undefined) this.#walk.left -= dt;
      for (const l of this.lives) l.left = this.#walk.left;
      if (this.#walk.left <= 0 || this.#allReady()) { this.#walk = undefined; this.#ready.clear(); for (const l of this.lives) l.resume(); }
    }
    for (const l of this.lives) l.advance(dt);
    for (const l of this.early) { if (l.phase === 'half-time' && !this.#call) { l.left -= dt; if (l.left <= 0) l.resume(); } l.advance(dt); }
    this.#listen();
    // a cup tie can go on when the others are over
    const on = this.lives.filter((l) => !l.over);
    if (on.length && on.every((l) => l.phase === 'half-time')) {
      this.#break ??= { left: Math.max(...on.map((l) => l.rest)) };
      if (!this.untimed) this.#break.left -= dt;
      for (const l of on) l.left = this.#break.left;
      if (this.#break.left <= 0 || this.#allReady()) { this.#break = undefined; this.#ready.clear(); for (const l of on) l.resume(); }
    }
    if (this.over) for (const l of this.early) l.finish();
  }
  /** Everybody who is there has said so. A page that is loaded again is gone for a moment, and he should not miss the kick-off for it. */
  #allReady(): boolean { const there = this.#deciders.filter((p) => !this.#done(p.id)).filter((p) => this.presence.here(p.id) || (!this.presence.absent(p.id) && (this.#gone.get(p.id) ?? DAY.grace) < DAY.grace)); return there.length > 0 && there.every((p) => this.#ready.has(p.id)); }
  /** his own match is over, and nobody waits for him */
  #done(id: number): boolean { return !!this.parties.find((p) => p.id === id)?.live.over; }
  get #all(): LiveMatch[] { return [...this.lives, ...this.early]; }
  /** Goals of the brothers' matches that the clock has reached, for whoever is watching another one */
  #listen(): void {
    for (const l of new Set(this.parties.map((p) => p.live))) {
      const score = l.score, n = score[0] + score[1];
      if (n === this.#goals.get(l)) continue;
      this.#goals.set(l, n);
      const goal = l.lastGoal();
      if (goal) this.#flash = { live: l, left: DAY.flash, text: `${goal.minute}’ ${goal.scorer} scores for ${this.#nameOf(goal.side ? l.ready.away : l.ready.home)}: ${this.#nameOf(l.ready.home)} ${score[0]} – ${score[1]} ${this.#nameOf(l.ready.away)}` };
    }
  }
  #of(id: number): Party { return this.parties.find((p) => p.id === id)!; }
  #who(id: number): Watcher { return this.#deciders.find((p) => p.id === id)!; }
  #say(text: string): void { this.#said = { text, left: DAY.said }; }
  #playOn(): void { this.#call = undefined; for (const l of this.#all) if (l.phase === 'timeout') l.resume(); }

  /* ---- what a manager can do. An answer is why it is not possible. ---- */
  timeout(id: number): string | undefined {
    const me = this.#of(id);
    if (this.#call) return `${this.#call.by.name} has a timeout already`;
    const wrong = me.live.timeout(me.side);
    if (wrong) return wrong;
    for (const l of this.#all) if (l !== me.live) l.pause(LIVE.timeout);
    this.#call = { by: me, left: LIVE.timeout };
    return undefined;
  }
  /** Ends his own timeout, or says that he is ready for the kick-off or the second half */
  resume(id: number): string | undefined {
    if (this.#call) { if (this.#call.by.id !== id) return `Only ${this.#call.by.name} can end this timeout`; this.#playOn(); return undefined; }
    if (this.#walk || (this.parties.length ? this.#of(id).live : this.lead)?.phase === 'half-time') this.#ready.add(id);
    return undefined;
  }
  /** Going slower is free. Going faster needs everybody who is there. */
  speed(id: number, speed: 1 | 2 | 4): string | undefined {
    if (speed === 1 || speed <= this.lives[0]!.speed) {
      if (speed !== this.lives[0]!.speed && this.#deciders.length > 1) this.#say(`${this.#who(id).name} slowed the matches down to ${speed}×`);
      if (this.#vote?.what !== 'skip') this.#vote = undefined;
      for (const l of this.#all) l.speed = speed;
      return undefined;
    }
    return this.#ask(id, speed);
  }
  skip(id: number): string | undefined { return this.#ask(id, 'skip'); }
  answer(id: number, yes: boolean): string | undefined {
    if (!this.#vote) return 'There is nothing to answer any more';
    if (yes) { this.#vote.yes.add(id); this.#count(); return undefined; }
    this.#say(`${this.#who(id).name} said no to ${says(this.#vote.what)}`);
    this.#vote = undefined;
    return undefined;
  }
  #ask(id: number, what: What): string | undefined {
    if (this.#vote && this.#vote.what !== what) return `Answer ${this.#vote.by.name}’s question first`;
    this.#vote ??= { what, by: this.#who(id), yes: new Set(), left: DAY.vote };
    this.#vote.yes.add(id);
    this.#count();
    return undefined;
  }
  /** Has everybody who is there said yes? Then it happens. */
  #count(): boolean {
    const v = this.#vote!, there = this.#deciders.filter((p) => this.presence.here(p.id));
    if (!there.length || !there.every((p) => v.yes.has(p.id))) return false;
    this.#vote = undefined;
    if (v.what === 'skip') this.finish(); else for (const l of this.#all) l.speed = v.what;
    return true;
  }

  /** What one manager's screen shows of all this, besides the match `on` it */
  view(id: number, on = this.#of(id).live): SharedNow {
    const paused = on.phase === 'half-time' || on.over;
    return {
      people: this.#deciders.map((p) => ({ id: p.id, name: p.name, club: p.club, state: this.presence.here(p.id) ? 'here' : this.presence.absent(p.id) ? 'assistant' : 'lost', ready: this.#ready.has(p.id) })),
      here: this.parties.filter((p) => p.live === on).map((p) => p.id),
      waiting: paused && this.lives.some((l) => !l.over && l.phase !== on.phase), caller: this.#call?.by.id,
      vote: this.#vote && { what: this.#vote.what, by: this.#vote.by.id, yes: [...this.#vote.yes], left: Math.max(0, Math.ceil(this.#vote.left)) },
      said: this.#said?.text, flash: this.#flash && this.#flash.live !== on ? this.#flash.text : undefined,
      matches: [...new Set(this.parties.map((p) => p.live))].filter((l) => l !== on).map((l) => ({ home: l.ready.home, away: l.ready.away, score: l.score, minute: l.minute, phase: l.phase, ...((p) => p && { pens: p })(l.pens), managers: this.parties.filter((p) => p.live === l).map((p) => p.id) })),
    };
  }
}
