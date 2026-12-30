/** The sound of the ground: the crowd, the whistle, the frame and the net. A kick makes none. It only follows what the screen shows and never decides anything. The recordings and who made them are in `public/sound/CREDITS.md`. */
import type { Cue, LiveNow, LiveStart } from '@bl/server/protocol';
import { commentarySetting, Microphone } from './commentary.ts';

const KEY = 'bl.sound';
export const soundSetting = {
  get: (): number => { try { const v = Number(localStorage.getItem(KEY) ?? 80); return v >= 0 && v <= 100 ? v : 80; } catch { return 80; } },
  set: (v: number): void => { try { localStorage.setItem(KEY, String(v)); } catch { /* only for now then */ } },
};
const FILES = ['bed', 'tense', 'roar1', 'roar2', 'ooh1', 'ooh2', 'ooh3', 'ooh4', 'applause', 'boo1', 'boo2', 'chant1', 'drums1', 'drums2', 'swell', 'whistle', 'whistlelong', 'net', 'post'] as const;
export type Name = (typeof FILES)[number];
/** `gain`: 1 is as recorded. `after`: seconds from now. `muffled`: heard from the far end. `crowd`: it grows and shrinks with the number of people there. */
export interface Play { gain?: number; after?: number; muffled?: boolean; crowd?: boolean; /** it ends after this many seconds */ for?: number }
/** What makes the noise. A test puts its own in. */
export interface Speaker {
  play(name: Name, how?: Play): void;
  /** a sound that goes on for as long as it has a level, which it moves to over `over` seconds */
  loop(name: Name, level: number, over: number): void;
  end(): void;
}
const pick = <T>(l: readonly T[], r: number): T => l[Math.floor(r * l.length) % l.length]!;

/** How loud a ground is for the number in it */
export const size = (attendance: number): number => Math.max(0.45, Math.min(1.15, Math.sqrt(attendance / 30000)));

/** Where the server's cues go: to the match that is on the screen */
export const cued: { to?: ((list: Cue[]) => void) | undefined } = {};

/** Decides what is heard. The home crowd is the one that is heard: team 0 is theirs. */
export class MatchSound {
  #out: Speaker; #rnd: () => number; #phase: LiveNow['phase'] | undefined;
  /** seconds on the clock of this object, which `tick` moves on */
  #t = 0; #tense = 0; #chant = 12; #chanting = 0; /** until then the home crowd has nothing to sing about */ #sad = 0; #oohs = -9; #whistled = -9; #booed = -9; /** a goal has been scored, and the next kick-off needs a whistle */ #restart = false;
  constructor(out: Speaker, rnd: () => number = Math.random) { this.#out = out; this.#rnd = rnd; }

  /** The news of the match, for what part of it this is */
  now(n: LiveNow): void {
    const was = this.#phase; this.#phase = n.phase;
    if (n.phase !== was) this.#turn(n, was);
  }
  /** What the picture has just got to */
  cues(list: Cue[]): void { for (const c of list) this.#event(c); }
  #turn(n: LiveNow, was: LiveNow['phase'] | undefined): void {
    const [h, a] = n.pens?.score ?? n.score;
    if (n.phase === 'walk-out') { this.#out.play('swell', { gain: 0.9, after: 1, crowd: true }); this.#out.play('drums1', { gain: 0.6, after: 4, crowd: true }); this.#chant = this.#t + 45; }
    else if (n.phase === 'play' && (was === 'walk-out' || was === 'half-time' || (!was && n.minute <= 1 && n.half === 1))) { this.#whistle('whistle'); this.#out.play('applause', { gain: 0.7, crowd: true }); this.#chant = Math.min(this.#chant, this.#t + 10); }
    else if (n.phase === 'half-time' && was) {
      this.#whistle('whistle'); this.#out.play('whistlelong', { after: 0.55, gain: 0.8 });
      if (a - h >= 2) this.#out.play('boo1', { gain: 0.8, after: 1.2, crowd: true }); else this.#out.play('applause', { gain: h > a ? 0.9 : 0.5, after: 1.2, crowd: true });
    } else if (n.phase === 'full time' && was) {
      this.#whistle('whistle'); this.#out.play('whistle', { after: 0.6 }); this.#out.play('whistlelong', { after: 1.2 });
      if (h > a) { this.#out.play('swell', { gain: 1, after: 1.6, crowd: true }); this.#out.play('drums2', { gain: 0.8, after: 5, crowd: true }); }
      else if (h < a) { this.#out.play('boo2', { gain: 0.6, after: 1.6, crowd: true }); this.#out.play('roar2', { gain: 0.3, after: 2.5, muffled: true, crowd: true }); }
      else this.#out.play('applause', { gain: 0.8, after: 1.6, crowd: true });
    }
  }
  #whistle(name: 'whistle' | 'whistlelong', gain = 1): void { this.#whistled = this.#t; this.#out.play(name, { gain }); }
  #goal(side: 0 | 1): void {
    this.#restart = true; this.#out.play('net', { gain: 0.9 });
    if (side === 0) {
      this.#out.play(pick(['roar1', 'roar2'] as const, this.#rnd()), { gain: 1.15, crowd: true });
      this.#out.play('drums2', { gain: 0.7, after: 7, crowd: true }); this.#chant = this.#t + 50; this.#sad = 0;
    } else {
      // the away end, and everybody else with their heads in their hands
      this.#out.play('roar2', { gain: 0.34, muffled: true, crowd: true, for: 12 }); this.#out.play('ooh4', { gain: 0.5, crowd: true });
      if (this.#chanting > this.#t) this.#out.play('boo2', { gain: 0.3, after: 2, crowd: true });
      this.#sad = this.#t + 35;
    }
  }
  #ooh(gain: number): void {
    if (this.#t - this.#oohs < 2.5) return; this.#oohs = this.#t;
    this.#out.play(pick(['ooh1', 'ooh2', 'ooh3'] as const, this.#rnd()), { gain, crowd: true });
  }
  #boo(gain: number): void {
    if (this.#t - this.#booed < 6) return; this.#booed = this.#t;
    this.#out.play(pick(['boo1', 'boo2'] as const, this.#rnd()), { gain, crowd: true, for: 5 });
  }
  #event(e: Cue): void {
    const home = e.side === 0;
    switch (e.kind) {
      case 'goal': this.#goal(e.side); break;
      case 'pin': this.#out.play('net', { gain: 0.9 }); if (home) this.#out.play(pick(['roar1', 'roar2'] as const, this.#rnd()), { gain: 1, crowd: true, for: 7 }); else { this.#out.play('roar2', { gain: 0.34, muffled: true, crowd: true, for: 7 }); this.#ooh(0.4); } break;
      case 'pout': if (e.what === 'post') this.#out.play('post'); if (home) this.#ooh(1.2); else this.#out.play('roar1', { gain: 0.9, crowd: true, for: 7 }); break;
      case 'post': this.#out.play('post'); this.#ooh(home ? 1.2 : 0.8); break;
      case 'save': this.#ooh(home ? (e.big ? 1.1 : 0.6) : e.big ? 0.6 : 0.35); if (e.big && !home) this.#out.play('applause', { gain: 0.6, after: 1.3, crowd: true }); break;
      case 'wide': this.#ooh(home ? (e.big ? 1.1 : 0.55) : e.big ? 0.55 : 0.25); break;
      case 'block': this.#ooh(home ? 0.35 : 0.2); break;
      case 'off': this.#whistle('whistle', 0.8); if (home) this.#boo(0.35); break;
      // a penalty for them brings the house down, one against them as well
      case 'pen': this.#whistle('whistle'); if (home) { this.#out.play('applause', { gain: 1, crowd: true }); this.#out.play('tense', { gain: 0.9, crowd: true, for: 7 }); } else this.#boo(1.1); break;
      // the side of a card is the side of the man who gets it
      case 'yel': this.#boo(home ? 0.6 : 0.35); break;
      case 'red': this.#boo(home ? 1.1 : 0.5); if (!home) this.#out.play('applause', { gain: 0.7, after: 1, crowd: true }); break;
      case 'inj': this.#out.play('applause', { gain: 0.35, after: 2.5, crowd: true }); break;
    }
  }
  /** The referee has blown for a foul. `home`: it was a home man who was fouled. */
  /** the cup goes up: the ground is as loud as it gets */
  lifted(): void { this.#out.play('roar1', { gain: 1.3, crowd: true }); this.#out.play('roar2', { gain: 1.1, after: 0.35, crowd: true }); this.#out.play('applause', { gain: 1.1, after: 0.8, crowd: true }); this.#out.play('roar1', { gain: 0.8, after: 3.4, crowd: true }); this.#out.play('drums1', { gain: 0.6, after: 1.5, crowd: true, for: 14 }); }
  foul(home: boolean): void { this.#whistle('whistle', 0.9); if (this.#rnd() < (home ? 0.5 : 0.3)) this.#boo(home ? 0.35 : 0.6); }
  /** the ball is on the centre spot: after a goal he whistles for the game to go on */
  centre(): void { if (!this.#restart || this.#phase !== 'play') return; this.#restart = false; if (this.#t - this.#whistled > 2) this.#whistle('whistle'); }
  /** Once for every picture. `tense`: how near a goal is, 0 to 1. */
  tick(dt: number, tense: number): void {
    this.#t += dt;
    this.#tense += (Math.max(0, Math.min(1, tense)) - this.#tense) * Math.min(1, dt * 2);
    const phase = this.#phase, playing = phase === 'play', level = phase === undefined ? 0 : playing ? (this.#t < this.#sad ? 0.85 : 1.35) : phase === 'walk-out' ? 1.2 : 0.75;
    this.#out.loop('bed', level, 1.5);
    this.#out.loop('tense', playing ? this.#tense * this.#tense * 0.9 : 0, 0.5);
    if (playing && this.#t >= this.#chant) {
      this.#chant = this.#t + 45 + this.#rnd() * 45;
      if (this.#t >= this.#sad) { const name = pick(['chant1', 'drums1', 'drums2'] as const, this.#rnd()); this.#chanting = this.#t + 26; this.#out.play(name, { gain: 0.55 + this.#rnd() * 0.25, crowd: true }); }
    }
  }
  end(): void { this.#out.end(); }
}

/** how long one round of a loop flows into the next */
const OVER = 2.5;
/** Plays the recordings. A browser lets a page be heard only after somebody has clicked or pressed a key. */
export class Loudspeaker implements Speaker {
  #ctx = new AudioContext(); #all = this.#ctx.createGain(); /** all of it but the commentators */ #field = this.#ctx.createGain(); #low = false; /** what the commentators speak into */ readonly mic: Microphone; #voice = this.#ctx.createGain(); #buffers = new Map<Name, Promise<AudioBuffer | undefined>>(); #crowd: number;
  #loops = new Map<Name, { gain: GainNode; level: number; next: number; busy: boolean }>(); #done = false; #wake: () => void;
  constructor(live: Pick<LiveStart, 'attendance'>, volume: number) {
    this.#crowd = size(live.attendance);
    const press = this.#ctx.createDynamicsCompressor(); press.threshold.value = -10; press.ratio.value = 6; press.attack.value = 0.01; press.release.value = 0.4;
    this.#all.connect(press).connect(this.#ctx.destination); this.volume = volume; this.#field.connect(this.#all);
    this.mic = new Microphone(this.#ctx, this.#voice, commentarySetting.get()); this.#voice.connect(this.#ctx.destination);
    for (const n of FILES) this.#load(n);
    this.#wake = () => { if (this.#ctx.state === 'suspended' && !document.hidden) void this.#ctx.resume(); else if (document.hidden) void this.#ctx.suspend(); };
    addEventListener('pointerdown', this.#wake); addEventListener('keydown', this.#wake); document.addEventListener('visibilitychange', this.#wake); this.#wake();
  }
  set volume(v: number) { this.#all.gain.value = (v / 100) ** 1.6; }
  /** The crowd is a little quieter while somebody talks, and comes back when he stops */
  under(talking: boolean): void { if (talking === this.#low) return; this.#low = talking; this.#field.gain.setTargetAtTime(talking ? 0.62 : 1, this.#ctx.currentTime, talking ? 0.12 : 0.45); }
  #load(n: Name): Promise<AudioBuffer | undefined> {
    let p = this.#buffers.get(n);
    // a sound that cannot be had is left out, the match goes on
    if (!p) this.#buffers.set(n, (p = fetch(`/sound/${n}.m4a`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText)))).then((b) => this.#ctx.decodeAudioData(b)).catch(() => undefined)));
    return p;
  }
  play(name: Name, how: Play = {}): void {
    const asked = this.#ctx.currentTime;
    // nothing is kept for later: what could not be heard when it happened is gone
    if (this.#ctx.state !== 'running') return;
    void this.#load(name).then((buffer) => {
      if (!buffer || this.#done || this.#ctx.currentTime - asked > 1.5) return;
      const src = this.#ctx.createBufferSource(), gain = this.#ctx.createGain(), at = asked + (how.after ?? 0);
      src.buffer = buffer; gain.gain.value = (how.gain ?? 1) * (how.crowd ? this.#crowd : 1);
      let last: AudioNode = src;
      if (how.muffled) { const f = this.#ctx.createBiquadFilter(), side = this.#ctx.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = 1400; side.pan.value = 0.6; last.connect(f).connect(side); last = side; }
      last.connect(gain).connect(this.#field);
      src.start(at);
      if (how.for) { gain.gain.setValueAtTime(gain.gain.value, at + Math.max(0, how.for - 1.5)); gain.gain.linearRampToValueAtTime(0, at + how.for); src.stop(at + how.for); }
    });
  }
  loop(name: Name, level: number, over: number): void {
    let l = this.#loops.get(name);
    if (!l) { if (!level) return; const gain = this.#ctx.createGain(); gain.gain.value = 0; gain.connect(this.#field); this.#loops.set(name, (l = { gain, level: 0, next: 0, busy: false })); }
    if (Math.abs(level - l.level) > 0.02 || (!level && l.level)) { l.level = level; l.gain.gain.setTargetAtTime(level * this.#crowd, this.#ctx.currentTime, over / 3); }
    // the next round is put behind this one shortly before it is over, each fading into the other
    if (l.busy || this.#ctx.state !== 'running' || this.#ctx.currentTime < l.next - 1) return;
    const loop = l; loop.busy = true;
    void this.#load(name).then((buffer) => {
      loop.busy = false;
      if (!buffer || this.#done) { loop.next = this.#ctx.currentTime + 30; return; }
      const src = this.#ctx.createBufferSource(), fade = this.#ctx.createGain(), at = Math.max(this.#ctx.currentTime, loop.next), end = at + buffer.duration;
      src.buffer = buffer; fade.gain.setValueAtTime(0, at); fade.gain.linearRampToValueAtTime(1, at + OVER); fade.gain.setValueAtTime(1, end - OVER); fade.gain.linearRampToValueAtTime(0, end);
      src.connect(fade).connect(loop.gain); src.start(at); loop.next = end - OVER;
    });
  }
  /** what is heard, for somebody who records the screen */
  stream(): MediaStream { const to = this.#ctx.createMediaStreamDestination(); this.#all.connect(to); this.#voice.connect(to); return to.stream; }
  end(): void {
    this.#done = true; this.mic.end(); removeEventListener('pointerdown', this.#wake); removeEventListener('keydown', this.#wake); document.removeEventListener('visibilitychange', this.#wake);
    void this.#ctx.close();
  }
}
