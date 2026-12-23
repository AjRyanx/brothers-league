/** Draws the match in a 3D ground. It only shows what the server sent. Who draws the men: see figures.ts. */
import { CanvasTexture, CircleGeometry, Color, Fog, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, Quaternion, Scene, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { Spin } from './spin.ts';
import { ballHeight, facing, type Kit, LASTS, type PoseName, POSES, SIZES, swingAt, SWING } from '@bl/art';
import type { ClubView, LiveNow, LivePlayer, LiveStart } from '@bl/server/protocol';
import type { Actor, Dressed, Figures } from './figures.ts';
import { Flat } from './flat.ts';
import { type Files, menFiles, type Players } from './men-files.ts';
import { Men } from './men.ts';
import { breathAt, type Climate, climateOf, fades, under } from './climate.ts';
import { Falling, Puffs } from './falling.ts';
import { type Ground, ground, pitch } from './ground.ts';
import { Net } from './net.ts';
import { paint, Sky } from './sky.ts';
import { type Light, lightAt } from './sun.ts';
import { type Turf, turfOf } from './turf.ts';
import type { Mood } from './crowd.ts';
import { FRAME, TRICKS } from '@bl/server/protocol';
import { official, Referee, REFEREE } from './referee.ts';
import { type Again, ballAt, playback } from './playback.ts';
import { type Presentation, type Scene as Part, sceneAt, type Shot, STEP, walkClock, WalkOut } from './walkout.ts';

export type View = 'auto' | 'tv' | 'tactical' | 'low';
const BALL = SIZES.ball;

/** Everything one view of the match remembers from picture to picture */
interface Lens { actors: Actor[]; pose: { code: number; since: number }[]; at: Float32Array | undefined; cut: number; eye: PerspectiveCamera; look: Vector3; nets: Net[]; spot: Vector3; turn: Quaternion; ref: Referee }

export class Stage {
  view: View = 'auto'; still = false; /** how much he sees before the kick-off */ presentation: Presentation = 'full'; #walk: WalkOut; #walked: { key: string; frames: Int16Array[] } = { key: '', frames: [] };
  /** told where the man on the ball is on screen, for his name */
  label: (id: number, x: number, y: number) => void = () => {};
  /** where on the screen a goal is shown again while the match goes on */
  corner: HTMLElement | null = null;
  #second: Lens | undefined; #small = false;
  #gl: WebGLRenderer; #scene = new Scene(); #eye = new PerspectiveCamera(30, 2, 1, 600); #look = new Vector3(); #box: HTMLElement;
  #actors: Actor[] = []; #ball: Mesh; #ballShade: Mesh; #ground: Ground; #light: Light; #sky = new Sky(); #shade = new MeshBasicMaterial({ color: '#000', transparent: true, depthWrite: false }); #date: string; /** the time of day: what the match says, what the picture shows, and when the light was last changed */ #clock = -1; #hour = -1; #lit = -9; #mood: Mood = { joy: [0, 0], tense: [0, 0], gloom: [0, 0] }; /** who scored the goal that is shown again */ #by: 0 | 1 = 0; #nets: Net[]; /** steps a second the match runs at, evened out */ #pace = 5; #cut = -1; /** of the ball in the match, and in the small picture */ #spins: [Spin, Spin] = [new Spin(), new Spin()]; #people = new Map<number, Dressed>(); #men: Figures; #solid = false; #field: Mesh; #turf: Turf; #climate: Climate; /** what comes down, if anything does */ #falling: Falling | undefined; #puffs = new Puffs(); #spray = 0; #leather: [CanvasTexture, CanvasTexture | undefined];
  #at: Float32Array | undefined; #last = 0; #raf = 0; #resize: ResizeObserver; #joy: [number, number] = [0, 0]; #score: [number, number] | undefined; #slow = 0; #ratio = Math.min(2, devicePixelRatio); #pose = Array.from({ length: 22 }, () => ({ code: 0, since: 0 }));

  /** who has been sent off and is still on his way to the side */ #leaves = new Set<number>();
  #ref = new Referee(); #judge: Dressed; /** cards he has shown */ #shown = new Set<string>(); #phase: LiveNow['phase'] | undefined; /** whose goal kick he has shown */ #kicks = -1;
  constructor(box: HTMLElement, live: LiveStart, home: ClubView) {
    this.#box = box; this.#walk = new WalkOut(live);
    this.#gl = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.#gl.setPixelRatio(this.#ratio);
    box.prepend(this.#gl.domElement);
    const start = Number(live.time.slice(0, 2)) * 60 + Number(live.time.slice(3)), sky = (this.#climate = climateOf(live.weather)), light = (this.#light = under(lightAt(live.date, start), sky)), g = (this.#ground = ground(home, [live.kits[1].shirt, live.kits[1].second], Math.min(0.98, live.attendance / home.capacity), Number(live.date.slice(5, 7)) - 1, sky));
    this.#leather = [leather(128, sky.white > 0), undefined];
    this.#date = live.date; this.#scene.background = new Color(); this.#scene.fog = new Fog('#000', 150, 420);
    this.#scene.add((this.#field = pitch()), g.group, this.#sky.group, this.#puffs.points); this.#turf = turfOf(this.#field);
    if (sky.rain || sky.snow) this.#scene.add((this.#falling = new Falling(sky)).mesh);
    this.#nets = g.nets;
    const add = (t: 0 | 1) => (p: LivePlayer, i: number, list: LivePlayer[]) => { const kit: Kit = list === live.players[t] && i === 0 ? live.keepers[t] : live.kits[t]; this.#people.set(p.id, { ...p, clothes: kit }); };
    for (const t of [0, 1] as const) { live.players[t].forEach(add(t)); live.bench[t].forEach(add(t)); }
    this.#keepers = live.keepers;
    const shade = this.#shade;
    this.#actors = Array.from({ length: 22 }, (_, i) => ({ id: 0, beat: i * 0.7, dir: i < 11 ? 1 : -1, face: i < 11 ? 1 : -1, vx: 0, vy: 0, lean: 0, idle: 0, back: false, shown: true }));
    this.#men = new Flat(light, shade); this.#scene.add(this.#men.group);
    this.#ball = new Mesh(new SphereGeometry(BALL, 20, 14), new MeshLambertMaterial({ map: this.#leather[0], emissive: '#444' }));
    this.#ballShade = new Mesh(new CircleGeometry(BALL * 1.15, 14), shade.clone()); this.#ballShade.rotation.x = -Math.PI / 2;
    this.#scene.add(this.#ball, this.#ballShade);
    this.#eye.position.set(0, 34, 82);
    live.players.flat().forEach((p, i) => this.#dress(i, p.id)); this.#judge = official(live); this.#men.dress(REFEREE, this.#judge, false);
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(box); this.#fit();
    this.#lighten(start);
    this.#raf = requestAnimationFrame(this.#loop);
  }
  /** 3D players or drawn ones. 3D ones take over as soon as they are loaded, and if they cannot be loaded the drawn ones stay. */
  set players(v: Players) {
    this.#wants = v;
    if (v === 'drawn') this.#take(false); else if (!this.#solid) menFiles().then((f) => { if (this.#wants === '3d' && !this.#over) this.#take(true, f); }).catch((e: unknown) => console.warn('3D players could not be loaded', e));
  }
  #wants: Players = 'drawn'; #over = false;
  #take(solid: boolean, files?: Files): void {
    if (solid === this.#solid) return;
    this.#men.end(); this.#scene.remove(this.#men.group); this.#solid = solid;
    this.#men = solid ? new Men(this.#gl, this.#scene, this.#sky, this.#field, this.#turf, files!) : new Flat(this.#light, this.#shade); this.#scene.add(this.#men.group);
    // they come on in the same shirts
    this.#actors.forEach((a, i) => { const id = a.id; a.id = 0; this.#dress(i, id); }); this.#men.dress(REFEREE, this.#judge, false);
    const m = this.#ball.material as MeshLambertMaterial; m.map = solid ? (this.#leather[1] ??= leather(512, this.#climate.white > 0)) : this.#leather[0]; m.emissive.set(solid ? '#1c1c1c' : '#444'); this.#ball.castShadow = solid; this.#ballShade.visible = !solid;
    this.#lighten(this.#lit < 0 ? this.#clock : this.#lit);
  }
  /** The teams change ends, so in the second half the wind comes from the other side */
  half: 1 | 2 = 1;
  get #blows(): number { return this.#climate.blows + (this.half === 2 ? Math.PI : 0); }
  /** Everything as it looks at this time of day */
  #lighten(clock: number): void {
    const l = (this.#light = under(lightAt(this.#date, clock), this.#climate));
    this.#lit = clock; this.#sky.set(l); this.#ground.light(l);
    paint(this.#scene.background as Color, l.low); paint(this.#scene.fog!.color, l.low);
    this.#men.light(l);
    const low = paint(new Color(), l.low); this.#turf.set(this.#climate, low.clone().multiplyScalar(0.92), l.lamps); this.#falling?.tint(low.clone().lerp(WHITE, this.#climate.snow ? 0.75 : 0.5)); this.#mist.copy(low).lerp(WHITE, 0.6);
  }
  /** the colour of spray and breath */
  #mist = new Color();
  #keepers: [Kit, Kit];
  #fit(): void { const w = this.#box.clientWidth, h = this.#box.clientHeight; if (!w || !h) return; this.#gl.setSize(w, h, false); this.#eye.aspect = w / h; this.#eye.updateProjectionMatrix(); }
  /** Puts the right man in place `i` */
  #dress(i: number, id: number): void {
    const a = this.#actors[i]!, p = this.#people.get(id), keeper = i % 11 === 0, twin = this.#second?.actors[i];
    if (!p || a.id === id) return;
    a.id = id; if (twin) twin.id = id;
    this.#men.dress(i, keeper ? { ...p, clothes: this.#keepers[i ? 1 : 0] } : p, keeper);
  }
  now(n: LiveNow): void { this.half = n.half;
    this.#clock = n.clock;
    n.on.forEach((p, i) => { this.#dress(i, p.id); const him = this.#actors[i]!; if (!p.off) { him.shown = true; this.#leaves.delete(i); } else if (him.shown && this.#phase) this.#leaves.add(i); else him.shown = false; const twin = this.#second?.actors[i]; if (twin) twin.shown = !p.off; });
    if (this.#score) for (const t of [0, 1] as const) if (n.score[t] > this.#score[t]) { this.#joy[t] = 6; this.#ref.goal(); }
    // what he has to show. Somebody who joins a match does not see the cards of the last hour.
    for (const e of n.events) if ((e.kind === 'yel' || e.kind === 'red') && e.player !== undefined) { const key = `${e.kind}${e.player}`, i = n.on.findIndex((p) => p.id === e.player); if (!this.#shown.has(key) && this.#phase && i >= 0) this.#ref.card(i, e.kind === 'red' ? 'red' : 'yellow', e.again); this.#shown.add(key); }
    if (n.phase !== this.#phase) { if (n.phase === 'half-time' || n.phase === 'full time') { if (this.#phase) this.#ref.ends(); } else if (n.phase === 'play' && (this.#phase === 'half-time' || this.#phase === 'walk-out' || (!this.#phase && n.minute <= 1))) this.#ref.begins(); this.#phase = n.phase; }
    this.#score = [...n.score];
    if (n.replay) this.#by = n.replay.side;
    this.still = n.phase !== 'play' && n.phase !== 'walk-out';
  }
  #loop = (t: number): void => {
    this.#raf = requestAnimationFrame(this.#loop);
    const real = this.#last ? (t - this.#last) / 1000 : 0.016, dt = Math.min(0.05, Math.max(0.001, real));
    this.#last = t;
    if (document.hidden) return;
    // a slower computer gets a smaller picture before it gets a stutter
    if (real < 0.5) this.#slow = this.#slow * 0.97 + (real > 0.024 ? 1 : 0) * 0.03;
    if (this.#slow > 0.6) { if (this.#ratio > 0.75) { this.#ratio = Math.max(0.75, this.#ratio - 0.25); this.#gl.setPixelRatio(this.#ratio); this.#fit(); this.#slow = 0; } else if (this.#falling?.fewer() || this.#ground.crowd.fewer() || this.#men.simpler?.()) this.#slow = 0; }
    // the sun moves on evenly, also through the break, and at once for somebody who has just joined
    if (this.#clock >= 0) { this.#hour = this.#hour < 0 ? this.#clock : this.#hour + Math.max(0, this.#clock - this.#hour) * Math.min(1, dt * 0.8); if (Math.abs(this.#hour - this.#lit) > 0.4) this.#lighten(this.#hour); }
    const q = playback.now();
    const out = q && walkClock.on ? this.#out(q.a, q.cuts) : undefined;
    if (out) this.#show(out, dt, playback.moment, undefined, out); else if (q) this.#show(q, q.again ? dt * Math.max(0.2, Math.min(1, q.pace / 6.8)) : dt, playback.moment || !!q.again, q.again);
    this.#turf.update(dt); if (this.#falling) { this.#falling.blows = this.#blows; this.#falling.update(dt); } this.#puffs.update(q?.again ? dt * 0.4 : dt);
    this.#feel(dt, q);
    this.#picture(this.#eye, this.#box.clientWidth, this.#box.clientHeight, !!q?.again);
    if (this.corner) this.#beside(dt, this.corner);
  };
  #picture(eye: PerspectiveCamera, w: number, h: number, again: boolean): void {
    const f = this.#scene.fog as Fog, d = fades(this.#climate, eye.position.distanceTo(this.#ball.position)); f.near = d.near; f.far = d.far;
    this.#falling?.aim(eye, h * this.#ratio); this.#puffs.aim(h * this.#ratio);
    if (this.#men.render) this.#men.render(eye, Math.round(w * this.#ratio), Math.round(h * this.#ratio), again ? this.#focus : undefined); else this.#gl.render(this.#scene, eye); }
  /** The teams come out: pictures like the match's own, worked out here */
  #out(first: Int16Array, cuts: number) {
    const t = walkClock.t(), scene = sceneAt(t, this.presentation), at = t * STEP, n = Math.floor(at), key = `${scene}/${n}`, shot = this.#walk.shot(scene, t);
    if (this.#walked.key !== key) this.#walked = { key, frames: [-1, 0, 1, 2, 4].map((k) => this.#walk.frame(n + k, scene, first)) };
    const [before, a, b, after, later] = this.#walked.frames as [Int16Array, Int16Array, Int16Array, Int16Array, Int16Array];
    return { a, b, before, after, later, u: at - n, pace: STEP, cuts, t, scene, ...(shot && { shot }) };
  }
  /** what a replay is about */
  #focus = new Vector3();
  /** The same ground once more in a corner, from behind the net or behind the scorer. The two views share the men's bodies and keep everything else apart. */
  #beside(dt: number, box: HTMLElement): void {
    const q = playback.again(), w = box.clientWidth, h = box.clientHeight, W = this.#box.clientWidth, H = this.#box.clientHeight;
    if (!q || !w || !h) return;
    if (!this.#second) {
      const nets = ([-1, 1] as const).map((x) => { const n = new Net(x); n.mesh.visible = false; this.#scene.add(n.mesh); return n; });
      this.#second = { actors: this.#actors.map((a) => ({ ...a })), pose: Array.from({ length: 22 }, () => ({ code: 0, since: 0 })), at: undefined, cut: -1, eye: this.#eye.clone(), look: new Vector3(), nets, spot: new Vector3(), turn: new Quaternion(), ref: new Referee() };
    }
    this.#swap();
    const main = this.#second.nets, x = box.offsetLeft + box.clientLeft, y = box.offsetTop + box.clientTop;
    for (const n of main) n.mesh.visible = false;
    for (const n of this.#nets) n.mesh.visible = true;
    this.#eye.aspect = w / h; this.#small = true;
    this.#show(q, dt * Math.max(0.2, Math.min(1, q.pace / 6.8)), true, q.again);
    const g = this.#gl;
    g.setViewport(x, H - y - h, w, h); g.setScissor(x, H - y - h, w, h); g.setScissorTest(true);
    this.#picture(this.#eye, w, h, true);
    g.setScissorTest(false); g.setViewport(0, 0, W, H);
    this.#small = false; this.#ground.south(false);
    for (const n of this.#nets) n.mesh.visible = false;
    for (const n of main) n.mesh.visible = true;
    this.#swap();
  }
  #swap(): void {
    const o = this.#second!, ball = this.#ball, spot = ball.position.clone(), turn = ball.quaternion.clone();
    [this.#actors, o.actors] = [o.actors, this.#actors]; [this.#pose, o.pose] = [o.pose, this.#pose]; [this.#at, o.at] = [o.at, this.#at]; [this.#cut, o.cut] = [o.cut, this.#cut];
    [this.#eye, o.eye] = [o.eye, this.#eye]; [this.#look, o.look] = [o.look, this.#look]; [this.#nets, o.nets] = [o.nets, this.#nets]; [this.#ref, o.ref] = [o.ref, this.#ref];
    ball.position.copy(o.spot); ball.quaternion.copy(o.turn); o.spot = spot; o.turn = turn;
  }
  /** The crowd lives with the match: it gets up when its team comes near the goal, and jumps when it scores */
  #feel(dt: number, q: { a: Int16Array; again?: Again } | undefined): void {
    const m = this.#mood, /** everybody gets up when the teams come out */ comes = walkClock.on, x = q ? q.a[44]! / 100 - 52.5 : 0, again = q?.again, near = (d: number) => Math.max(0, Math.min(1, (d - 18) / 20));
    for (const t of [0, 1] as const) {
      this.#joy[t] = Math.max(0, this.#joy[t] - dt);
      // in a replay they live through it once more
      const joy = again ? (t === this.#by && again.since > 0 ? 1 : 0) : Math.min(1, this.#joy[t] / 1.5), tense = again ? (t === this.#by && again.since > -6 ? 0.9 : 0) : comes ? 0.85 : playback.moment && !this.still ? near(t ? -x : x) : 0, ease = (from: number, to: number, fast: number) => from + (to - from) * Math.min(1, dt * fast);
      m.joy[t] = ease(m.joy[t], joy, 7); m.tense[t] = ease(m.tense[t], tense, 2.5);
    }
    for (const t of [0, 1] as const) m.gloom[t] = ease1(m.gloom[t], m.joy[1 - t]!, dt * 3);
    this.#ground.crowd.update(dt, m); const gale = Math.max(0, Math.min(1, (this.#climate.wind - 6) / 12));
    for (const f of this.#ground.flags) { f.beat += dt * (1.6 + m.joy[f.side] * 5 + gale * 7); f.cloth.rotation.z = Math.sin(f.beat) * (0.22 + m.joy[f.side] * 0.4) * (1 - gale * 0.5) - gale * 0.25; f.cloth.scale.x = 0.9 + Math.sin(f.beat * 2.3) * 0.1; }
  }
  #show({ a, b, before, after, later, u, pace, cuts }: { a: Int16Array; b: Int16Array; before: Int16Array; after: Int16Array; later?: Int16Array | undefined; u: number; pace: number; cuts: number }, dt: number, moment: boolean, again?: Again, out?: { scene: Part; t: number; shot?: Shot }): void {
    // a cut to a replay, to its other side, back, or from a celebration to the kick-off: nobody glides there
    const scene = again?.angle ?? (out?.shot ? (out.scene === 'out' ? 10 : 11) : -1 - cuts), cut = scene !== this.#cut;
    if (cut) { this.#cut = scene; this.#at = undefined; for (const p of this.#pose) p.code = p.since = 0; for (const p of this.#actors) { p.vx = p.vy = p.lean = 0; } this.#ref.cut(); this.#men.cut(this.#small ? 1 : 0); }
    // left, right, front and back as the camera sees them
    if (again) R.set(1, 0, 0).applyQuaternion(this.#eye.quaternion); else R.set(1, 0, 0);
    const rx = R.x, rz = R.z, yaw = Math.atan2(rz, rx);
    const at = (this.#at ??= Float32Array.from({ length: 47 }, (_, i) => a[i]! / 100)), to = (i: number) => (a[i]! + (b[i]! - a[i]!) * u) / 100;
    const mode = this.view === 'auto' ? (moment ? 'tv' : 'wide') : this.view;
    const /* everybody and the ball are as big as in life, in every picture */ size = 1, d1 = a[FRAME.dive + 2]!, d2 = b[FRAME.dive + 2]!, diver = (d1 || d2) - 1, d = d2 ? b : a, stage = d1 && d2 ? to(FRAME.dive + 1) : d2 ? to(FRAME.dive + 1) : 3, aim = d[FRAME.dive]! / 100;
    const star = again ? -1 : a[FRAME.star]! - 1;
    if (pace > 0.5) this.#pace += (pace - this.#pace) * (cut ? 1 : Math.min(1, dt * 9));
    // between two passages minutes go by in a second or two. Nobody can follow that, so everybody is where he was on average, and the teams drift to where they are next.
    const quick = !again && !moment, mean = again || pace < LEAP ? undefined : playback.mean((pace - LEAP) * 0.7);
    /** how much faster than TEMPO in motion.ts the match runs: men move just as much quicker, whatever they do */
    const hurry = again ? 1 : Math.max(0.4, Math.min(3.6, this.#pace / 6.8)), T = dt * hurry;
    const curve = (i: number) => { const p1 = a[i]!, p2 = b[i]!; if (Math.abs(p2 - p1) > 400) return to(i); const m1 = Math.abs(p1 - before[i]!) > 400 ? p2 - p1 : (p2 - before[i]!) / 2, m2 = Math.abs(after[i]! - p2) > 400 ? p2 - p1 : (after[i]! - p1) / 2, v = u * u, w = v * u; return ((2 * w - 3 * v + 1) * p1 + (w - 2 * v + u) * m1 + (3 * v - 2 * w) * p2 + (w - v) * m2) / 100; };
    // a swing that began in the frame before
    const kicks = a[FRAME.kick] ? a : b, kicker = kicks[FRAME.kick]! - 1, angle = kicks[FRAME.kick + 1]! / 100, swing = a[FRAME.kick] ? a[FRAME.kick + 2]! / 100 + u : -1;
    // where the ball will be struck, and who takes it in the next two steps
    // seen from him, so that it stays with him on the way there
    const drawn = (f: Int16Array, i: number) => new Vector3(at[i * 2]! - 52.5 + ((f[44]! - f[i * 2]!) / 100) * size, ballHeight(f[46]! / 100) + BALL * (size - 1), at[i * 2 + 1]! - 34 + ((f[45]! - f[i * 2 + 1]!) / 100) * size), hits = [a, b, after].find((f) => f[FRAME.kick] === kicker + 1 && f[FRAME.kick + 2] === SWING.strike * 100), far = kicks[FRAME.touch]! / 10, goes = { ...(far && { far: Math.abs(far), high: far < 0 }), ...(kicks[FRAME.foot] && { foot: kicks[FRAME.foot]! > 0 ? 'R' as const : 'L' as const }) };
    const taker = a[48]! < 0 ? (b[48]! >= 0 ? b : after[48]! >= 0 ? after : undefined) : undefined, takes = taker && !quick ? (taker === b ? 1 : 2) - u : undefined, meets = (a[FRAME.touch + 1] || b[FRAME.touch + 1])!, save = meets ? { high: ballHeight((Math.abs(meets) - 1) / 100), holds: meets > 0 } : undefined;
    // the screen's z is the pitch's y, so a turn to the left is one to the right here
    const tf = a[FRAME.trick] ? a : b, tricky = quick ? -1 : tf[FRAME.trick]! - 1, trick = tricky < 0 ? undefined : { kind: TRICKS[tf[FRAME.trick + 1]! - 1]!, turn: -tf[FRAME.trick + 2]! / 100, t: tf[FRAME.trick + 3]! / 100 + u - (tf === a ? 0 : 1) };
    let fell = -1; /* metres a second as motion.ts counts them */ const speed = (i: number, from: Int16Array, till: Int16Array, steps: number) => ({ vx: ((till[i]! - from[i]!) * 0.068) / steps, vz: ((till[i + 1]! - from[i + 1]!) * 0.068) / steps }), soon = (i: number) => { if (!later) return undefined; const one = speed(i, b, after, 1), then = speed(i, after, later, 2); return Math.hypot(one.vx, one.vz) > 20 || Math.hypot(then.vx, then.vz) > 20 ? undefined : { ...then, soon: one, steps: 1.4 - u }; };
    for (let i = 0; i < 22; i++) {
      const p = this.#actors[i]!, x0 = at[i * 2]!, y0 = at[i * 2 + 1]!, jumps = !mean && Math.abs(to(i * 2) - x0) + Math.abs(to(i * 2 + 1) - y0) > 45;
      // a man on the ground stays where he fell until he is up
      const down = i !== diver && LYING.has(this.#pose[i]!.code) && this.#pose[i]!.since > 0.35, pull = down && !jumps ? Math.min(1, dt * 14) * 0.08 : 1, wx = mean ? mean[i * 2]! : curve(i * 2), wy = mean ? mean[i * 2 + 1]! : curve(i * 2 + 1);
      // sent off: he waits for the card and then walks to the side by himself
      const leaves = p.shown && this.#leaves.has(i); if (leaves && (again || y0 < -3)) { p.shown = false; this.#leaves.delete(i); }
      if (leaves) { if (!down && !this.still && !this.#ref.books(i)) at[i * 2 + 1] = y0 - 4.2 * dt * hurry; }
      else { at[i * 2]! += (wx - x0) * pull; at[i * 2 + 1]! += (wy - y0) * pull; }
      const vx = jumps ? 0 : (at[i * 2]! - x0) / dt / hurry, vy = jumps ? 0 : (at[i * 2 + 1]! - y0) / dt / hurry, v = Math.hypot(vx, vy), X = at[i * 2]! - 52.5, Z = at[i * 2 + 1]! - 34, own = (a[49 + (i >> 1)]! >> (i % 2 ? 8 : 0)) & 255, code = quick ? 0 : own, was = this.#pose[i]!;
      if (!p.shown || out && this.#walk.hidden(out.scene, { x: X, z: Z })) { this.#men.hide(i, this.#small ? 1 : 0); continue; }
      p.beat += T * Math.min(3.4, v * 0.3);
      const soft = Math.min(1, dt * 9), ax = vx - p.vx;
      p.vx += ax * soft; p.vy += (vy - p.vy) * soft;
      const sv = cut || jumps ? v : Math.hypot(p.vx, p.vy);
      if (was.code !== code) { if (code === TRIP) fell = i; was.code = code; was.since = 0; } else was.since += T;
      const pose: PoseName = code ? POSES[code - 1]! : sv < 0.7 || (this.still && !this.#small) ? 'stand' : sv < 2.6 ? 'walk' : 'run', lasts = LASTS[pose];
      // a man who stands still watches the ball
      p.idle = sv < 0.7 ? p.idle + dt : 0;
      const waits = pose === 'stand' && p.idle > 1.2, wish = waits ? (at[44]! - at[i * 2]!) * rx + (at[45]! - at[i * 2 + 1]!) * rz : p.vx * rx + p.vy * rz, turn = waits ? 3 : 1.1;
      // nobody turns round in the middle of a kick or a dive
      if (!lasts && Math.abs(wish) > turn) p.dir = wish > 0 ? 1 : -1;
      if (lasts && was.since === 0) p.face = p.back ? 1 : p.dir;
      if (v > 0.7 && !lasts) p.back = p.vy * rx - p.vx * rz < -Math.abs(p.vx * rx + p.vy * rz) * (p.back ? 0.55 : 0.8);
      if (i === star && p.idle > 0.1) p.back = false;
      const strikes = !quick && i === kicker && swing >= 0 && code > 0, /* a goal kick is known a second before */ early = !quick && i === kicker && a[FRAME.kick] && a[FRAME.kick + 2]! < 0 && swing < 1.02;
      if (strikes) { const f = facing(angle - yaw); p.back = f.back; p.dir = f.side; if (swing < 0.5) p.face = f.side; }
      p.face += Math.max(-dt * 18, Math.min(dt * 18, (p.back ? 1 : p.dir) - p.face));
      const step = strikes ? swingAt(pose, swing) : lasts ? Math.min(0.999, was.since / lasts) : pose === 'stand' ? was.since * 0.28 + i * 0.13 : pose === 'walk' || pose === 'run' ? p.beat : was.since * (pose === 'plane' ? 1.7 : pose === 'fist' ? 1.9 : 1.5);
      // nobody stands in front of the camera behind the scorer
      const clear = again?.angle === 1 && i !== kicker && i !== a[48], /* not while a jump begins or ends: then everybody changes his way at once */ on = !quick && pace < 13 && !this.still && star < 0 ? soon(i * 2) : undefined;
      const eyes = out && this.#walk.eyes(i, out.scene, { x: X, z: Z }); this.#men.draw(i, p, { ...(eyes && { eyes }), x: X, z: Z, vx: p.vx, vz: p.vy, ax, size, dt: T, close: moment, pose, since: was.since, step, clear, ...(on && { next: on }), ...(strikes && { strike: { swing, angle, ...goes, ...(hits && { ball: drawn(hits, i) }) } }), ...(early && !strikes && { windup: { swing, angle, ...goes } }), ...(save && pose === 'catch' && { save }), ...(takes !== undefined && taker![48] === i && { takes: { steps: takes, ball: drawn(taker!, i) } }), ...(trick && i === tricky && { trick }), ...(i === diver && { dive: { q: stage, aim } }) }, this.#eye, this.#small ? 1 : 0);
    }
    // the referee: he sees a foul when a man goes down over an opponent who slid at him
    const ref = this.#ref, code = (i: number) => (a[49 + (i >> 1)]! >> (i % 2 ? 8 : 0)) & 255, foe = fell < 11 ? 11 : 0;
    if (fell >= 0) for (let i = foe; i < foe + 11; i++) if (code(i) === SLIDE && Math.hypot(at[i * 2]! - at[fell * 2]!, at[i * 2 + 1]! - at[fell * 2 + 1]!) < 5) { ref.foul({ x: at[fell * 2]! - 52.5, z: at[fell * 2 + 1]! - 34 }, fell < 11 ? 1 : -1); break; }
    const kicked = a[FRAME.kick] && a[FRAME.kick + 2]! < 0 ? kicker : -1; if (kicked !== this.#kicks && !this.#small) { this.#kicks = kicked; if (kicked >= 0 && !quick) ref.goalKick(at[kicked * 2]! > 52.5 ? 1 : -1); }
    const leads = out && out.scene !== 'wait' ? this.#walk.referee(out.scene, out.t) : undefined;
    if (leads) this.#men.draw(REFEREE, ref.actor, ref.leads(T, leads.x, leads.z, this.#walk.eyes(REFEREE, out!.scene, leads)), this.#eye, 0);
    else this.#men.draw(REFEREE, ref.actor, ref.step(T, hurry, { x: at[44]! - 52.5, z: at[45]! - 34 }, (i) => (this.#actors[i]!.shown ? { x: at[i * 2]! - 52.5, z: at[i * 2 + 1]! - 34 } : undefined)), this.#eye, this.#small ? 1 : 0);
    // the ball flies as the server says
    ballAt(a, b, u, S);
    // a man at the ball runs in a curve between two frames, and the ball goes with him
    // only when the ball is at his feet, not during a pass or shot in flight
    const own0 = a[48]!, dribbling = own0 >= 0 && S.z < 0.15 && Math.hypot(S.x - at[own0 * 2]! / 100, S.y - at[own0 * 2 + 1]! / 100) < 0.9, bend = (c: number) => (dribbling ? curve(own0 * 2 + c) - to(own0 * 2 + c) : 0), x0 = this.#ball.position.x, z0 = this.#ball.position.z;
    if (mean) { S.x = mean[44]!; S.y = mean[45]!; S.z = 0; } else { S.x += bend(0); S.y += bend(1); }
    // men drawn bigger than life have it as much further from them
    if (dribbling && !mean) { S.x += (S.x - at[own0 * 2]!) * (size - 1); S.y += (S.y - at[own0 * 2 + 1]!) * (size - 1); }
    at[44] = S.x; at[45] = S.y; at[46] = S.z;
    const bx = at[44]! - 52.5, bz = at[45]! - 34, high = at[46]!;
    this.#ball.position.set(bx, ballHeight(high) + BALL * (size - 1), bz); this.#ball.scale.setScalar(size); this.#ballShade.position.set(bx, 0.05, bz);
    this.#ballShade.scale.setScalar((1 + high * 0.2) * size); (this.#ballShade.material as MeshBasicMaterial).opacity = 0.32 / (1 + high * 0.45);
    const way = Math.hypot(bx - x0, bz - z0);
    for (const n of this.#nets) n.update(Math.min(0.05, T), this.#ball.position, this.#climate.wind);
    if (!this.#small && !quick) this.#mists(dt, high, way / Math.max(dt, 1e-3), bx - x0, bz - z0);
    // calm while the ball is in the middle of the picture, quicker the nearer it gets to the edge, so that it is never lost
    const edge = (x: number, z: number) => { V.set(x, 0.1, z).project(this.#eye); return Math.max(Math.abs(V.x), Math.abs(V.y)); };
    // while somebody is sent off the referee is in the picture too: it goes to the middle between him and the ball, and is wider when they are far apart
    const both = star < 0 && !again && ref.sends, cx = both ? (bx + ref.x) / 2 : bx, cz = both ? (bz + ref.z) / 2 : bz;
    const hurryUp = star >= 0 || this.view === 'tactical' ? 0 : Math.max(0, Math.min(1, (Math.max(edge(bx, bz), both ? edge(ref.x, ref.z) : 0) - 0.35) / 0.55));
    // near a goal the camera comes round to face it, so that shots and dives go across the picture
    const end = cx < 0 ? -1 : 1, n0 = Math.max(0, Math.min(1, (Math.abs(cx) - 24) / 16)), n = n0 * n0 * (3 - 2 * n0), mix = (from: number, to: number) => from + (to - from) * n;
    const hx = star < 0 ? 0 : at[star * 2]! - 52.5, hz = star < 0 ? 0 : at[star * 2 + 1]! - 34, /** the camera comes closer once he stands */ close = star >= 0 && Math.hypot(this.#actors[star]!.vx, this.#actors[star]!.vy) < 3 && this.#pose[star]!.code > 0 ? 1 : 0, [ex, ey, ez, lx, ly, lz, fov] = mode === 'tv' && star >= 0 ? [hx - Math.sign(hx) * 5, 5, hz + 21, hx, 1.15 + 0.15 * (1 - close), hz, 23 - 8 * close] : mode === 'tv' ? [mix(cx * 0.72, end * 13), mix(17, 15), mix(cz * 0.3 + 52, 31 + Math.max(0, cz - 6) * 0.9), mix(cx * 0.9, end * (24 + Math.abs(cx) * 0.48)), mix(1, -0.6), mix(cz * 0.55, cz * 0.42), mix(23, 17 + Math.max(0, Math.abs(cz) - 10) * 0.45)] : mode === 'wide' ? [cx * 0.6, 38, 65 + cz * 0.15, cx * 0.8, 0, cz * 0.4 + 1, 32] : mode === 'low' ? [cx * 0.8, 4.5, 41, cx, 1.6, cz * 0.6, 34] : [cx * 0.12, 66, 74, cx * 0.12, 0, 3, 34], c = Math.min(1, dt * ((moment ? 3.2 : 2.6) + 14.6 * hurryUp * hurryUp)), narrow = Math.max(1, 1.55 / this.#eye.aspect), /** metres from the middle of the picture to its side */ reach = Math.hypot(ex! - lx!, ey! - ly!, ez! - lz!) * Math.tan((fov! * narrow * Math.PI) / 360) * this.#eye.aspect, wide = narrow * (both ? Math.max(1, Math.min(2, (Math.abs(bx - ref.x) / 2 + 5) / reach)) : 1);
    this.#eye.position.lerp(V.set(ex!, ey!, ez!), c); this.#look.lerp(V.set(lx!, ly!, lz!), c);
    this.#eye.fov += (fov! * wide - this.#eye.fov) * c; this.#eye.updateProjectionMatrix(); this.#eye.lookAt(this.#look);
    if (out?.shot) { const { eye, look, fov } = out.shot; this.#ground.south(false); this.#eye.position.set(...eye); this.#look.set(...look); this.#eye.fov = fov * Math.max(1, 1.5 / this.#eye.aspect); this.#eye.updateProjectionMatrix(); this.#eye.lookAt(this.#look); }
    else if (again) {
      // first from behind the net, then from behind the man who shoots
      const g = again.goal[44]! > 5250 ? 1 : -1, sx = again.strike[44]! / 100 - 52.5, sz = again.strike[45]! / 100 - 34, d = Math.hypot(g * 52.5 - sx, sz) || 1;
      if (again.angle === 0) { V.set(g * 57, 1.9, sz * 0.15); R.set(g * 40, 1.1, bz * 0.5 + sz * 0.2); } else { V.set(sx - ((g * 52.5 - sx) / d) * 10, 3.4, Math.min(40, sz + (sz / d) * 10 + 1.5)); R.set(g * 52.5, 1, bz * 0.3); }
      this.#ground.south(true); this.#eye.position.copy(V); this.#look.lerp(R, cut ? 1 : 1 - Math.exp(-dt * 7.5)); this.#eye.fov = (again.angle ? 30 : 40) * wide; this.#eye.updateProjectionMatrix(); this.#eye.lookAt(this.#look);
    } else if (cut) { this.#ground.south(false); this.#eye.position.set(ex!, ey!, ez!); this.#look.set(lx!, ly!, lz!); this.#eye.fov = fov! * wide; this.#eye.updateProjectionMatrix(); this.#eye.lookAt(this.#look); }
    this.#men.finish(this.#ball.position, quick ? -1 : a[48]!, this.#eye, T, this.#small ? 1 : 0, (this.#small ? this.corner!.clientHeight : this.#box.clientHeight) * this.#ratio, star);
    this.#spins[this.#small ? 1 : 0].step(this.#ball.position, this.#ball.quaternion, BALL * size, dt, this.#men.grip ?? (a[48]! % 11 === 0 && high > 0.7 ? STILL : undefined));
    if (again) this.#focus.copy(again.angle === 1 && kicker >= 0 ? V.set(at[kicker * 2]! - 52.5, 1, at[kicker * 2 + 1]! - 34) : this.#ball.position);
    if (this.#small) return;
    const own = a[48]!;
    if (own >= 0 && this.#men.label(own, size, V) && !quick) { V.project(this.#eye); this.label(this.#actors[own]!.id, (V.x + 1) / 2, (1 - V.y) / 2); } else this.label(0, 0, 0);
  }
  /** Water or snow that the ball throws up, and breath on a cold day. Only when it goes slowly enough to be seen. */
  #mists(dt: number, high: number, speed: number, dx: number, dz: number): void {
    const c = this.#climate, b = this.#ball.position, wet = Math.max(c.wet > 0.35 ? c.wet : 0, c.white * 0.8);
    if (wet && high < 0.12 && speed > 5 && speed < 45) {
      this.#spray += dt * Math.min(90, speed * 4.5) * wet; const w = 1 / Math.max(0.01, Math.hypot(dx, dz));
      for (; this.#spray > 1; this.#spray--) { const k = 0.12 * speed * (0.5 + Math.random()); this.#puffs.add(V.set(b.x + (Math.random() - 0.5) * 0.15, 0.05, b.z + (Math.random() - 0.5) * 0.15), R.set(dx * w * k + (Math.random() - 0.5) * 1.6, 0.8 + Math.random() * 0.09 * speed, dz * w * k + (Math.random() - 0.5) * 1.6), 0.5, [0.05, 0.09], this.#mist, 0.75, 1); }
    }
    const cold = breathAt(c, this.#hour);
    if (cold > 0.05) this.#actors.forEach((a, i) => {
      if (!a.shown) return;
      // he breathes out for a third of the time, and faster when he runs
      const v = Math.hypot(a.vx, a.vy), beat = (this.#breath[i] = (this.#breath[i]! + dt * (0.38 + Math.min(0.5, v * 0.07))) % 1); if (beat > 0.34 || Math.random() > dt * 22) return;
      if (this.#men.mouth) { if (!this.#men.mouth(i, V, R)) return; } else { const at = this.#at!, w = v > 0.5 ? 1 / v : 0; R.set(w ? a.vx * w : a.dir, 0, w ? a.vy * w : 0); V.set(at[i * 2]! - 52.5 + R.x * 0.2, 1.62, at[i * 2 + 1]! - 34 + R.z * 0.2); }
      if (V.distanceToSquared(this.#eye.position) > 70 * 70) return;
      R.multiplyScalar(1.1).add(Q3.set(a.vx * 1.05 + c.wind * 0.04 * Math.cos(this.#blows), 0.25, a.vy * 1.05 + c.wind * 0.04 * Math.sin(this.#blows))); this.#puffs.add(V, R, 0.75, [0.1, 0.42], this.#mist, 0.26 * cold, 0);
    });
  }
  #breath = Float32Array.from({ length: 22 }, (_, i) => (i * 0.37) % 1);
  end(): void {
    this.#over = true; cancelAnimationFrame(this.#raf); this.#resize.disconnect();
    this.#men.end(); this.#scene.remove(this.#men.group);
    this.#scene.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of [m.material].flat().filter(Boolean) as Material[]) { (x as MeshBasicMaterial).map?.dispose(); x.dispose(); } });
    this.#leather[0].dispose(); this.#leather[1]?.dispose(); this.#gl.dispose(); this.#gl.domElement.remove();
  }
}
const TRIP = POSES.indexOf('trip') + 1, SLIDE = POSES.indexOf('slide') + 1, LYING = new Set((['slide', 'injured', 'trip'] as const).map((p) => POSES.indexOf(p) + 1));
const ease1 = (from: number, to: number, w: number) => from + (to - from) * Math.min(1, w);
/** steps a second from which on the match is on its way to another passage. At 4× a passage runs at 22. */
const LEAP = 30;
/** drawn men have no hands to turn a ball: it is still while a keeper holds it */
const STILL = { w: 1, turn: new Quaternion() };
const V = new Vector3(), R = new Vector3(), S = { x: 0, y: 0, z: 0 }, F = { x: 52.5, y: 34, z: 0 }, Q = new Quaternion(), Q3 = new Vector3(), WHITE = new Color('#fff');
/** White, or orange for the snow, with twelve dark patches */
function leather(w: number, orange = false): CanvasTexture {
  const h = w / 2, c = document.createElement('canvas'), x = c.getContext('2d')!, g = (1 + Math.sqrt(5)) / 2, spots: Vector3[] = [];
  c.width = w; c.height = h;
  for (const a of [-1, 1]) for (const b of [-g, g]) spots.push(new Vector3(0, a, b).normalize(), new Vector3(a, b, 0).normalize(), new Vector3(b, 0, a).normalize());
  const im = x.createImageData(w, h), d = new Vector3();
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const f = ((i + 0.5) / w) * Math.PI * 2, t = ((j + 0.5) / h) * Math.PI;
    d.set(-Math.cos(f) * Math.sin(t), Math.cos(t), Math.sin(f) * Math.sin(t));
    im.data.set(spots.some((s) => s.dot(d) > 0.93) ? [38, 44, 54, 255] : orange ? [255, 106, 19, 255] : [255, 255, 255, 255], (j * w + i) * 4);
  }
  x.putImageData(im, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  if (w > 128) t.anisotropy = 4;
  return t;
}
