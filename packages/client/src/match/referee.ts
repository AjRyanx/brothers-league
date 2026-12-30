/** The referee as he is seen. The decisions are made in the match (`engine/src/match/referee.ts`): here he follows the play, whistles and shows what was decided, and nothing depends on him. */
import { CLASH, type Kit, kitDistance, makeLook } from '@bl/art';
import type { LiveStart } from '@bl/server/protocol';
import type { Actor, Dressed, Drawn, Sign } from './figures.ts';

/** his place among those on the pitch, after the 22 */
export const REFEREE = 22;
/** key moments run this much faster than life, and so does he */
const TEMPO = 1.7, FASTEST = 6.6 * TEMPO, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const plain = (shirt: string, trim: string, dark = '#16181d'): Kit => ({ pattern: 'plain', shirt, second: trim, sleeve: shirt, shorts: dark, sock: dark, number: trim, collar: trim });
const KITS = [plain('#16181d', '#e8ecef'), plain('#f2d21f', '#16181d'), plain('#23b7c9', '#16181d'), plain('#e2502f', '#16181d'), plain('#e8468c', '#16181d'), plain('#8fd63a', '#16181d'), plain('#6b3fa0', '#e8ecef'), plain('#eef0f2', '#16181d'), plain('#8ec9f0', '#16181d')];
const KEEPER = 15;
/** In black, unless somebody else on the pitch wears that */
export function official(live: Pick<LiveStart, 'home' | 'round' | 'date' | 'kits' | 'keepers'>): Dressed {
  const worn = [...live.kits, ...live.keepers];
  /** how unlike a shirt he is. A yellow one with a black band is still a yellow one: the main colour alone counts too. */
  const from = (k: Kit, w: Kit) => Math.min(kitDistance(k, w), kitDistance(k, { ...w, pattern: 'plain', second: w.shirt }));
  // the two teams matter most: beside a keeper he is seldom seen
  const near = (k: Kit) => Math.min(...live.kits.map((w) => from(k, w)), ...live.keepers.map((w) => from(k, w) + KEEPER));
  /* how far the darkest shirt is from black: from the stands a dark green one looks the same */
  const dark = Math.min(...worn.map((k) => Math.hypot(...[1, 3, 5].map((i, n) => parseInt(k.shirt.slice(i, i + 2), 16) - [22, 24, 29][n]!)))), best = KITS.reduce((x, y) => (near(y) > near(x) ? y : x)), id = 900000 + live.home * 100 + live.round;
  return { id, name: '', number: 0, age: 34 + (id % 14), look: { ...makeLook(`referee/${live.date}/${live.home}`, 'ENG', 40), build: -0.15, gl: '' }, clothes: (dark > 115 && near(KITS[0]!) >= CLASH) || best === KITS[0] ? KITS[0]! : best };
}
/** how long each sign takes, in seconds of the recording, and the order in which they matter */
const TAKES: Record<string, number> = { refwhistle: 1.7, refrun: 1.4, refplay: 1.5, refpoint: 2.7, reflow: 2.4, refstart: 2.5, refcard: 2.6, refend: 4.8 };
interface Wish { kind: string; /** towards this place */ to: { x: number; z: number }; card?: 'yellow' | 'red'; /** he goes to this man first, but not for ever */ man?: number; wait: number }

/** faster than this he is not walking out, but a picture came late */
const LEADS = 5;
export class Referee {
  x = 0; z = -9; vx = 0; vz = 0; readonly actor: Actor = { id: 0, beat: 0, dir: 1, face: 1, vx: 0, vy: 0, lean: 0, idle: 0, back: false, shown: true };
  /** called when the whistle goes for a foul: was the man who was fouled one of the home team? */ blows?: (home: boolean) => void;
  #fresh = true; #wishes: Wish[] = []; #sign: (Sign & { left: number; man?: number }) | undefined; #n = 0; #spot: { x: number; z: number; left: number; /** metres he keeps away from it, 4 if it does not say */ off?: number } | undefined; #since = 0;
  /** The picture has jumped: he is where he would be by now */
  cut(): void {
    // the whistle for a kick-off belongs to the new picture
    if (this.#sign?.kind === 'refstart' || this.#wishes.some((w) => w.kind === 'refstart')) return;
    this.#fresh = true; this.#wishes = []; this.#sign = undefined; this.#spot = undefined;
  }
  get sign(): Sign | undefined { return this.#sign; }
  get #busy(): boolean { return !!this.#sign || this.#wishes.length > 0; }
  /** He whistles, and points the way the team that was fouled is going. Then he goes to the place. */
  foul(at: { x: number; z: number }, ahead: 1 | -1): void { /* heard at once, however long it takes him to turn */ this.blows?.(ahead > 0); if (this.#busy) return; this.#add('whistle', at); this.#add('refpoint', { x: this.x + ahead * 40, z: this.z }); this.#spot = { ...at, left: 5 }; }
  /** He whistles, points at the spot and goes there. It comes before anything but a red card. */
  penalty(at: { x: number; z: number }, ahead: 1 | -1): void { if (this.sends) return; this.#wishes = this.#wishes.filter((w) => w.card); const spot = { x: ahead * 41.5, z: 0 }; this.#wishes.unshift({ kind: 'whistle', to: at, wait: 0 }, { kind: 'reflow', to: spot, wait: 0 }); /* he waits beside the spot, on his own side, where he sees the ball, the keeper and the edge of the box */ this.#spot = { x: ahead * 43, z: this.z > 0 ? 9 : -9, left: 14, off: 0 }; }
  /** No whistle: he runs on with his arms out, the way the attack goes */
  advantage(ahead: 1 | -1): void { if (!this.#busy) this.#add('refplay', { x: this.x + ahead * 40, z: this.z }); }
  /** `again`: a red card for a second yellow, so he shows that one first */
  card(man: number, colour: 'yellow' | 'red', again = false): void {
    // whoever is sent off waits for it, so it comes before everything else
    if (colour === 'red') { this.#wishes = []; if (this.#sign?.kind === 'refpoint') this.#sign = undefined; }
    for (const card of again ? ['yellow', 'red'] as const : [colour]) this.#wishes.push({ kind: 'refcard', to: { x: 0, z: 0 }, card, man, wait: 3 });
  }
  /** a card for this man is on its way, or up */
  books(man: number): boolean { return this.#sign?.man === man || this.#wishes.some((w) => w.man === man); }
  /** somebody is being sent off: the red card is up or still to come */
  get sends(): boolean { return this.#sign?.card === 'red' || this.#wishes.some((w) => w.card === 'red'); }
  goal(): void { this.#wishes = []; this.#spot = undefined; this.#add('refpoint', { x: 0, z: 0 }); }
  goalKick(end: 1 | -1): void { if (!this.#busy) this.#add('reflow', { x: end * 47, z: 0 }); }
  /** The kick-off of a half: he is at the middle again */
  begins(): void { this.#wishes = []; this.#sign = this.#spot = undefined; this.#fresh = false; this.x = 0; this.z = -10.5; this.vx = this.vz = 0; this.#add('refstart', { x: 0, z: 0 }); }
  ends(): void { this.#wishes = []; this.#add('refend', { x: 0, z: 0 }); }
  #add(kind: string, to: { x: number; z: number }): void { this.#wishes.push({ kind, to, wait: 0 }); }
  /** Before the match he leads the teams out, and stands between the captains */
  leads(dt: number, x: number, z: number, eyes?: { x: number; z: number }): Drawn {
    const far = this.#fresh || Math.hypot(x - this.x, z - this.z) > 3, wasX = this.vx, p = this.actor; this.#fresh = false; const vx = dt ? (x - this.x) / dt : 0, vz = dt ? (z - this.z) / dt : 0;
    // nobody leads a team out at a sprint: after a late picture he is further on, and goes on walking as before
    if (far) this.vx = this.vz = 0; else if (dt && Math.hypot(vx, vz) < LEADS) { const w = Math.hypot(this.vx, this.vz) ? 1 - Math.exp(-dt * 12) : 1; this.vx += (vx - this.vx) * w; this.vz += (vz - this.vz) * w; }
    this.x = x; this.z = z;
    const v = Math.hypot(this.vx, this.vz), pose = v < 0.7 ? 'stand' : v < 2.6 ? 'walk' : 'run'; p.beat += dt * Math.min(3.4, v * 0.3); p.vx = this.vx; p.vy = this.vz; p.back = false; this.#since = pose === 'stand' ? this.#since + dt : 0;
    return { x, z, vx: this.vx, vz: this.vz, ax: this.vx - wasX, size: 1, dt, close: true, pose, since: this.#since, step: pose === 'stand' ? this.#since * 0.28 : p.beat, clear: false, ...(eyes && { eyes }) };
  }
  /** `dt`: seconds as he moves, `hurry` times faster than those on the clock. `men`: where everybody is, in metres from the middle, or undefined for who is not there. */
  step(dt: number, hurry: number, ball: { x: number; z: number }, men: (i: number) => { x: number; z: number } | undefined): Drawn {
    // he runs from corner to corner, ten metres and more from the ball, so that he sees it from the side
    const dx = ball.x * 0.72 - ball.x, dz = clamp(-ball.x * 0.42, -19, 19) - ball.z, l = Math.hypot(dx, dz), side = ball.z > -4 ? -1 : 1, near = 12;
    let tx = clamp(ball.x + (l > 4 ? (dx / l) * near : -Math.sign(ball.x) * 5), -41, 41), tz = clamp(ball.z + (l > 4 ? (dz / l) * near : side * (near - 1.5)), -30, 30);
    const now = this.#wishes[0], who = now?.man === undefined ? undefined : men(now.man);
    if (this.#spot && (this.#spot.left -= dt) < 0) this.#spot = undefined;
    if (who) { const a = Math.atan2(this.x - who.x, this.z - who.z); tx = who.x + Math.sin(a) * 2.4; tz = who.z + Math.cos(a) * 2.4; now!.to = who; } else if (this.#spot) { const a = Math.atan2(this.x - this.#spot.x, this.z - this.#spot.z); const off = this.#spot.off ?? 4; tx = this.#spot.x + Math.sin(a) * off; tz = this.#spot.z + Math.cos(a) * off; }
    if (this.#fresh) { this.#fresh = false; const middle = Math.hypot(ball.x, ball.z) < 10; /* a kick-off */ this.x = middle ? 0 : tx; this.z = middle ? -10.5 : tz; this.vx = this.vz = 0; }
    /* the next sign */
    if (this.#sign && (this.#sign.left -= (dt / hurry) * Math.pow(hurry, SLOW) * TEMPO) < 0) this.#sign = undefined;
    if (!this.#sign && now) {
      now.wait -= dt;
      if (!who || now.wait < 0 || Math.hypot(who.x - this.x, who.z - this.z) < 5.8) { this.#wishes.shift(); const v = Math.hypot(this.vx, this.vz), kind = now.kind === 'whistle' ? (v > 2.4 * TEMPO ? 'refrun' : 'refwhistle') : now.kind; this.#sign = { n: ++this.#n, kind, go: kind === 'refrun' || (kind === 'refplay' && v > 1) ? Math.atan2(this.vx, this.vz) : Math.atan2(now.to.x - this.x, now.to.z - this.z), ...(now.card && { card: now.card, man: now.man!, holds: true }), left: now.card === 'red' ? 4 : TAKES[kind]! }; }
    }
    /* where he runs: not at all while he shows something, walking when it is near, and round everybody else */
    let gx = tx - this.x, gz = tz - this.z; const far = Math.hypot(gx, gz), stands = this.#sign && this.#sign.kind !== 'refrun' && this.#sign.kind !== 'refplay', v0 = Math.hypot(this.vx, this.vz), want = stands || far < (v0 > 1 ? 1.2 : 3.2) ? 0 : clamp((far - 0.8) * 0.75 * TEMPO, 1.2 * TEMPO, FASTEST);
    gx = far > 0.01 ? (gx / far) * want : 0; gz = far > 0.01 ? (gz / far) * want : 0;
    for (let i = -1; i < 22; i++) { const o = i < 0 ? ball : men(i), room = i < 0 ? 6 : 2.2; if (!o || (stands && i >= 0)) continue; const ax = this.x - o.x, az = this.z - o.z, d = Math.hypot(ax, az); if (d < room && d > 0.01) { const k = ((room - d) / room) * 6 * TEMPO; gx += (ax / d) * k; gz += (az / d) * k; } }
    // he walks a few steps while he points
    if (stands && /^ref(point|low)$/.test(this.#sign!.kind) && this.#sign!.left > 0.9) { const w = 1.35 * TEMPO * Math.pow(hurry, SLOW - 1); gx = Math.sin(this.#sign!.go) * w; gz = Math.cos(this.#sign!.go) * w; }
    const g = Math.hypot(gx, gz); if (g > FASTEST) { gx *= FASTEST / g; gz *= FASTEST / g; }
    let ax = gx - this.vx, az = gz - this.vz; const a = Math.hypot(ax, az), most = (stands ? 9 : 6) * TEMPO * TEMPO * dt; if (a > most) { ax *= most / a; az *= most / a; }
    const wasX = this.vx; this.vx += ax; this.vz += az; if (Math.hypot(this.vx, this.vz) < 0.12 && !g) this.vx = this.vz = 0; this.x += this.vx * dt; this.z += this.vz * dt;
    /* the same for the drawn one */
    const v = Math.hypot(this.vx, this.vz), p = this.actor; p.beat += (dt / hurry) * Math.min(3.4, v * 0.3); p.vx = this.vx; p.vy = this.vz; const to = v > 1 ? this.vx : ball.x - this.x; if (Math.abs(to) > 1) p.dir = to > 0 ? 1 : -1; p.back = v > 0.7 && this.vz < -Math.abs(this.vx) * (p.back ? 0.55 : 0.8); p.face += clamp((p.back ? 1 : p.dir) - p.face, -dt * 18, dt * 18);
    const pose = v < 0.7 ? 'stand' : v < 2.6 ? 'walk' : 'run'; this.#since = pose === 'stand' ? this.#since + dt / hurry : 0;
    return { x: this.x, z: this.z, vx: this.vx, vz: this.vz, ax: this.vx - wasX, size: 1, dt: (dt / hurry) * Math.pow(hurry, stands ? SLOW : 0.7), close: true, pose, since: this.#since, step: pose === 'stand' ? this.#since * 0.28 : p.beat, clear: true, ...(this.#sign && { sign: this.#sign }) };
  }
}
/** a sign is not hurried as much as his legs when the match is on fast-forward */
const SLOW = 0.3;
