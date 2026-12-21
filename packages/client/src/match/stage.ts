/** Draws the match: flat players who always face the camera, in a 3D ground. It only shows what the server sent. */
import { CanvasTexture, CircleGeometry, Color, DoubleSide, Fog, LinearFilter, LinearMipmapLinearFilter, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, Matrix4, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, SphereGeometry, SRGBColorSpace, Texture, Vector3, WebGLRenderer } from 'three';
import { ATLAS, ballHeight, CELL, DIVE_HIP, diveAt, drawFrame, facing, FRAMES, frameFor, type Kit, LASTS, type Person, type PoseName, POSES, sheetSvg, SIZES, swingAt } from '@bl/art';
import type { ClubView, LiveNow, LivePlayer, LiveStart } from '@bl/server/protocol';
import { type Ground, ground, pitch } from './ground.ts';
import { Net } from './net.ts';
import { paint, Sky } from './sky.ts';
import { type Light, lightAt } from './sun.ts';
import type { Mood } from './crowd.ts';
import { FRAME } from '@bl/server/protocol';
import { Relay } from './relay.ts';
import { type Again, ballAt, playback } from './playback.ts';

export type View = 'auto' | 'tv' | 'tactical' | 'low';
/** a man is 139 units tall in his place of 146 */
const BALL = SIZES.ball, TALL = (SIZES.man * CELL.h) / 139, WIDE = (TALL * CELL.w) / CELL.h, FEET = (7 / CELL.h) * TALL;
interface Actor { body: Mesh; map: Texture | undefined; shade: Mesh; /** his shape on the grass, one for each light */ casts: Mesh[]; id: number; beat: number; dir: number; /** which way the paper figure is turned, on its way from one side to the other */ face: number; vx: number; vy: number; lean: number; /** seconds he has stood still */ idle: number; back: boolean; shown: boolean }

/** Everything one view of the match remembers from picture to picture */
interface Lens { actors: Actor[]; pose: { code: number; since: number }[]; at: Float32Array | undefined; cut: number; relay: Relay; size: number; air: number; eye: PerspectiveCamera; look: Vector3; nets: Net[]; spot: Vector3; turn: Quaternion }

export class Stage {
  view: View = 'auto'; still = false;
  /** told where the man on the ball is on screen, for his name */
  label: (id: number, x: number, y: number) => void = () => {};
  /** where on the screen a goal is shown again while the match goes on */
  corner: HTMLElement | null = null;
  #second: Lens | undefined; #small = false;
  #gl: WebGLRenderer; #scene = new Scene(); #eye = new PerspectiveCamera(30, 2, 1, 600); #look = new Vector3(); #box: HTMLElement;
  #actors: Actor[] = []; #ball: Mesh; #ballShade: Mesh; #ground: Ground; #light: Light; #sky = new Sky(); #shade = new MeshBasicMaterial({ color: '#000', transparent: true, depthWrite: false }); #date: string; /** the time of day: what the match says, what the picture shows, and when the light was last changed */ #clock = -1; #hour = -1; #lit = -9; #mood: Mood = { joy: [0, 0], tense: [0, 0], gloom: [0, 0] }; /** who scored the goal that is shown again */ #by: 0 | 1 = 0; #nets: Net[]; #air = 0; #cut = -1; #relay = new Relay(); /** men and ball are drawn at their real size, and bigger only in the view from far away */ #size = 1; #axis = new Vector3(1, 0, 0); #skins = new Map<number, Texture>(); #people = new Map<number, Person>();
  #at: Float32Array | undefined; #last = 0; #raf = 0; #resize: ResizeObserver; #joy: [number, number] = [0, 0]; #score: [number, number] | undefined; #slow = 0; #ratio = Math.min(2, devicePixelRatio); #pose = Array.from({ length: 22 }, () => ({ code: 0, since: 0 }));

  constructor(box: HTMLElement, live: LiveStart, home: ClubView) {
    this.#box = box;
    this.#gl = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.#gl.setPixelRatio(this.#ratio);
    box.prepend(this.#gl.domElement);
    const start = Number(live.time.slice(0, 2)) * 60 + Number(live.time.slice(3)), light = (this.#light = lightAt(live.date, start)), g = (this.#ground = ground(home, [live.kits[1].shirt, live.kits[1].second], Math.min(0.98, live.attendance / home.capacity), Number(live.date.slice(5, 7)) - 1));
    this.#date = live.date; this.#scene.background = new Color(); this.#scene.fog = new Fog('#000', 150, 420);
    this.#scene.add(pitch(), g.group, this.#sky.group);
    this.#nets = g.nets;
    const add = (t: 0 | 1) => (p: LivePlayer, i: number, list: LivePlayer[]) => { const kit: Kit = list === live.players[t] && i === 0 ? live.keepers[t] : live.kits[t]; this.#people.set(p.id, { ...p, clothes: kit }); };
    for (const t of [0, 1] as const) { live.players[t].forEach(add(t)); live.bench[t].forEach(add(t)); }
    this.#keepers = live.keepers;
    const shade = this.#shade, disc = new CircleGeometry(0.48, 20), card = new PlaneGeometry(WIDE, TALL), flat = new PlaneGeometry(WIDE, TALL).translate(0, TALL / 2 - FEET, 0);
    for (let i = 0; i < 22; i++) {
      const body = new Mesh(card, new MeshBasicMaterial({ transparent: true, alphaTest: 0.35 })), s = new Mesh(disc, shade);
      s.rotation.x = -Math.PI / 2; s.scale.y = 0.55; body.visible = s.visible = false;
      const casts = light.shadows.map((q, k) => {
        const m = new Mesh(flat, new MeshBasicMaterial({ color: '#000', transparent: true, opacity: q.dark, depthWrite: false, side: DoubleSide }));
        m.position.y = 0.02 + k * 0.003; m.visible = false;
        this.#scene.add(m);
        return m;
      });
      this.#scene.add(body, s);
      this.#actors.push({ body, shade: s, casts, map: undefined, id: 0, beat: i * 0.7, dir: i < 11 ? 1 : -1, face: i < 11 ? 1 : -1, vx: 0, vy: 0, lean: 0, idle: 0, back: false, shown: true });
    }
    this.#ball = new Mesh(new SphereGeometry(BALL, 20, 14), new MeshLambertMaterial({ map: leather(), emissive: '#444' }));
    this.#ballShade = new Mesh(new CircleGeometry(0.17, 14), shade.clone()); this.#ballShade.rotation.x = -Math.PI / 2;
    this.#scene.add(this.#ball, this.#ballShade);
    this.#eye.position.set(0, 34, 82);
    live.players.flat().forEach((p, i) => this.#dress(i, p.id));
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(box); this.#fit();
    this.#lighten(start);
    this.#raf = requestAnimationFrame(this.#loop);
  }
  /** Everything as it looks at this time of day */
  #lighten(clock: number): void {
    const l = (this.#light = lightAt(this.#date, clock));
    this.#lit = clock; this.#sky.set(l); this.#ground.light(l);
    paint(this.#scene.background as Color, l.low); paint(this.#scene.fog!.color, l.low);
    this.#shade.opacity = 0.2 + 0.1 * l.lamps;
    // a shadow lies on the grass, head away from the light
    const turn = l.shadows.map((q) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(-q.z, 0, q.x), new Vector3(q.x, 0, q.z), new Vector3(0, 1, 0))));
    for (const a of this.#actors) { paint((a.body.material as MeshBasicMaterial).color, l.men); a.casts.forEach((c, i) => { c.quaternion.copy(turn[i]!); (c.material as MeshBasicMaterial).opacity = l.shadows[i]!.dark; }); }
  }
  #keepers: [Kit, Kit];
  #fit(): void { const w = this.#box.clientWidth, h = this.#box.clientHeight; if (!w || !h) return; this.#gl.setSize(w, h, false); this.#eye.aspect = w / h; this.#eye.updateProjectionMatrix(); }
  /** Puts the right man in place `i`. A substitute's picture is made the first time he comes on. */
  #dress(i: number, id: number): void {
    const a = this.#actors[i]!, p = this.#people.get(id);
    if (!p || a.id === id) return;
    a.id = id;
    let map = this.#skins.get(id);
    if (!map) {
      const who = i % 11 === 0 ? { ...p, clothes: this.#keepers[i ? 1 : 0], gloves: '#eef2f4' } : p, c = document.createElement('canvas'), t = new CanvasTexture(c), im = new Image();
      c.width = ATLAS.w; c.height = ATLAS.h;
      t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4;
      im.onload = () => { const x = c.getContext('2d')!; FRAMES.forEach((f, k) => { const p = ATLAS.at[k]!; x.save(); x.beginPath(); x.rect(p.x + 1, p.y + 1, p.w - 2, CELL.h - 2); x.clip(); drawFrame(x, im, who, f, p.x, p.y, 1, p.w); x.restore(); });
        // whoever is already on the pitch was given an empty picture: send this one to his own view of it
        t.needsUpdate = true;
        for (const o of this.#actors) if (o.id === id && o.map) o.map.needsUpdate = true;
      };
      im.src = `data:image/svg+xml,${encodeURIComponent(sheetSvg(who))}`;
      this.#skins.set(id, (map = t));
    }
    // each place on the pitch has its own view into the picture
    const own = map.clone();
    a.map?.dispose();
    const twin = this.#second?.actors[i];
    if (twin) { twin.id = id; twin.map = own; }
    a.map = own; for (const o of [a.body, ...a.casts]) { const q = o.material as MeshBasicMaterial; q.map = own; q.needsUpdate = true; }
  }
  now(n: LiveNow): void {
    this.#clock = n.clock;
    n.on.forEach((p, i) => { this.#dress(i, p.id); this.#actors[i]!.shown = !p.off; const twin = this.#second?.actors[i]; if (twin) twin.shown = !p.off; });
    if (this.#score) for (const t of [0, 1] as const) if (n.score[t] > this.#score[t]) this.#joy[t] = 6;
    this.#score = [...n.score];
    if (n.replay) this.#by = n.replay.side;
    this.still = n.phase !== 'play';
  }
  #loop = (t: number): void => {
    this.#raf = requestAnimationFrame(this.#loop);
    const dt = Math.min(0.05, (t - this.#last) / 1000 || 0.016), real = (t - this.#last) / 1000;
    this.#last = t;
    if (document.hidden) return;
    // a slower computer gets a smaller picture before it gets a stutter
    if (real < 0.5) this.#slow = this.#slow * 0.97 + (real > 0.024 ? 1 : 0) * 0.03;
    if (this.#slow > 0.6) { if (this.#ratio > 0.75) { this.#ratio = Math.max(0.75, this.#ratio - 0.25); this.#gl.setPixelRatio(this.#ratio); this.#fit(); this.#slow = 0; } else if (this.#ground.crowd.fewer()) this.#slow = 0; }
    // the sun moves on evenly, also through the break, and at once for somebody who has just joined
    if (this.#clock >= 0) { this.#hour = this.#hour < 0 ? this.#clock : this.#hour + Math.max(0, this.#clock - this.#hour) * Math.min(1, dt * 0.8); if (Math.abs(this.#hour - this.#lit) > 0.4) this.#lighten(this.#hour); }
    const q = playback.now();
    if (q) this.#show(q, q.again ? dt * Math.max(0.2, Math.min(1, q.pace / 6.8)) : dt, playback.moment || !!q.again, q.again);
    this.#feel(dt, q);
    this.#gl.render(this.#scene, this.#eye);
    if (this.corner) this.#beside(dt, this.corner);
  };
  /** The same ground once more in a corner, from behind the net or behind the scorer. The two views share the men's bodies and keep everything else apart. */
  #beside(dt: number, box: HTMLElement): void {
    const q = playback.again(), w = box.clientWidth, h = box.clientHeight, W = this.#box.clientWidth, H = this.#box.clientHeight;
    if (!q || !w || !h) return;
    if (!this.#second) {
      const nets = ([-1, 1] as const).map((x) => { const n = new Net(x); n.mesh.visible = false; this.#scene.add(n.mesh); return n; });
      this.#second = { actors: this.#actors.map((a) => ({ ...a })), pose: Array.from({ length: 22 }, () => ({ code: 0, since: 0 })), at: undefined, cut: -1, relay: new Relay(), size: 1, air: 1, eye: this.#eye.clone(), look: new Vector3(), nets, spot: new Vector3(), turn: new Quaternion() };
    }
    this.#swap();
    const main = this.#second.nets, x = box.offsetLeft + box.clientLeft, y = box.offsetTop + box.clientTop;
    for (const n of main) n.mesh.visible = false;
    for (const n of this.#nets) n.mesh.visible = true;
    this.#eye.aspect = w / h; this.#small = true;
    this.#show(q, dt * Math.max(0.2, Math.min(1, q.pace / 6.8)), true, q.again);
    const g = this.#gl;
    g.setViewport(x, H - y - h, w, h); g.setScissor(x, H - y - h, w, h); g.setScissorTest(true);
    g.render(this.#scene, this.#eye);
    g.setScissorTest(false); g.setViewport(0, 0, W, H);
    this.#small = false; this.#ground.south(false);
    for (const n of this.#nets) n.mesh.visible = false;
    for (const n of main) n.mesh.visible = true;
    this.#swap();
  }
  #swap(): void {
    const o = this.#second!, ball = this.#ball, spot = ball.position.clone(), turn = ball.quaternion.clone();
    [this.#actors, o.actors] = [o.actors, this.#actors]; [this.#pose, o.pose] = [o.pose, this.#pose]; [this.#at, o.at] = [o.at, this.#at]; [this.#cut, o.cut] = [o.cut, this.#cut]; [this.#relay, o.relay] = [o.relay, this.#relay];
    [this.#size, o.size] = [o.size, this.#size]; [this.#air, o.air] = [o.air, this.#air]; [this.#eye, o.eye] = [o.eye, this.#eye]; [this.#look, o.look] = [o.look, this.#look]; [this.#nets, o.nets] = [o.nets, this.#nets];
    ball.position.copy(o.spot); ball.quaternion.copy(o.turn); o.spot = spot; o.turn = turn;
  }
  /** The crowd lives with the match: it gets up when its team comes near the goal, and jumps when it scores */
  #feel(dt: number, q: { a: Int16Array; again?: Again } | undefined): void {
    const m = this.#mood, x = q ? q.a[44]! / 100 - 52.5 : 0, again = q?.again, near = (d: number) => Math.max(0, Math.min(1, (d - 18) / 20));
    for (const t of [0, 1] as const) {
      this.#joy[t] = Math.max(0, this.#joy[t] - dt);
      // in a replay they live through it once more
      const joy = again ? (t === this.#by && again.since > 0 ? 1 : 0) : Math.min(1, this.#joy[t] / 1.5), tense = again ? (t === this.#by && again.since > -6 ? 0.9 : 0) : playback.moment && !this.still ? near(t ? -x : x) : 0, ease = (from: number, to: number, fast: number) => from + (to - from) * Math.min(1, dt * fast);
      m.joy[t] = ease(m.joy[t], joy, 7); m.tense[t] = ease(m.tense[t], tense, 2.5);
    }
    for (const t of [0, 1] as const) m.gloom[t] = ease1(m.gloom[t], m.joy[1 - t]!, dt * 3);
    this.#ground.crowd.update(dt, m);
    for (const f of this.#ground.flags) { f.beat += dt * (1.6 + m.joy[f.side] * 5); f.cloth.rotation.z = Math.sin(f.beat) * (0.22 + m.joy[f.side] * 0.4); f.cloth.scale.x = 0.9 + Math.sin(f.beat * 2.3) * 0.1; }
  }
  #show({ a, b, before, after, u, pace }: { a: Int16Array; b: Int16Array; before: Int16Array; after: Int16Array; u: number; pace: number }, dt: number, moment: boolean, again?: Again): void {
    // a cut to a replay, to its other side, or back: nobody glides there
    const cut = (again?.angle ?? -1) !== this.#cut;
    if (cut) { this.#cut = again?.angle ?? -1; this.#at = undefined; for (const p of this.#pose) p.code = p.since = 0; for (const p of this.#actors) { p.vx = p.vy = p.lean = 0; } if (again) this.#air = 1; }
    // left, right, front and back as the camera sees them
    if (again) R.set(1, 0, 0).applyQuaternion(this.#eye.quaternion); else R.set(1, 0, 0);
    const rx = R.x, rz = R.z, yaw = Math.atan2(rz, rx);
    const at = (this.#at ??= Float32Array.from({ length: 47 }, (_, i) => a[i]! / 100)), k = Math.min(1, dt * (moment ? 14 : 3.2)), to = (i: number) => (a[i]! + (b[i]! - a[i]!) * u) / 100;
    const mode = this.view === 'auto' ? (moment ? 'tv' : 'tactical') : this.view;
    this.#size += ((mode === 'tactical' && !again ? 1.5 : 1) - this.#size) * (cut ? 1 : Math.min(1, dt * 3));
    const size = this.#size, d1 = a[FRAME.dive + 2]!, d2 = b[FRAME.dive + 2]!, diver = (d1 || d2) - 1, d = d2 ? b : a, stage = d1 && d2 ? to(FRAME.dive + 1) : d2 ? to(FRAME.dive + 1) : 3, aim = d[FRAME.dive]! / 100;
    // slow enough to see a touch: men and ball are where they were at the same instant. At full speed the men glide.
    this.#air += ((moment || pace < 14 ? 1 : 0) - this.#air) * Math.min(1, dt * 10);
    const exact = this.#air > 0.97 ? 1 : this.#air * 0.6, curve = (i: number) => { const p1 = a[i]!, p2 = b[i]!; if (Math.abs(p2 - p1) > 400) return to(i); const m1 = Math.abs(p1 - before[i]!) > 400 ? p2 - p1 : (p2 - before[i]!) / 2, m2 = Math.abs(after[i]! - p2) > 400 ? p2 - p1 : (after[i]! - p1) / 2, v = u * u, w = v * u; return ((2 * w - 3 * v + 1) * p1 + (w - 2 * v + u) * m1 + (3 * v - 2 * w) * p2 + (w - v) * m2) / 100; };
    // a swing that began in the frame before
    const kicks = a[FRAME.kick] ? a : b, kicker = kicks[FRAME.kick]! - 1, angle = kicks[FRAME.kick + 1]! / 100, swing = a[FRAME.kick] ? a[FRAME.kick + 2]! / 100 + u : -1, relay = this.#relay, quick = this.#air < 0.5;
    for (let i = 0; i < 22; i++) {
      const p = this.#actors[i]!, x0 = at[i * 2]!, y0 = at[i * 2 + 1]!, far = Math.abs(to(i * 2) - x0) + Math.abs(to(i * 2 + 1) - y0) > 45;
      // a man on the ground stays where he fell until he is up
      const down = i !== diver && LYING.has(this.#pose[i]!.code) && this.#pose[i]!.since > 0.35, pull = far ? 1 : down ? k * 0.08 : Math.max(k, exact), wx = exact ? curve(i * 2) : to(i * 2), wy = exact ? curve(i * 2 + 1) : to(i * 2 + 1);
      at[i * 2]! += (wx - x0) * pull; at[i * 2 + 1]! += (wy - y0) * pull;
      const vx = far ? 0 : (at[i * 2]! - x0) / dt, vy = far ? 0 : (at[i * 2 + 1]! - y0) / dt, v = Math.hypot(vx, vy), X = at[i * 2]! - 52.5, Z = at[i * 2 + 1]! - 34, own = (a[49 + (i >> 1)]! >> (i % 2 ? 8 : 0)) & 255, code = !quick ? own : i === relay.kicker ? KICK : BRIEF.has(own) ? 0 : own, was = this.#pose[i]!;
      p.body.visible = p.shade.visible = p.shown;
      if (!p.body.visible) { for (const c of p.casts) c.visible = false; continue; }
      p.beat += dt * Math.min(3.4, v * 0.3);
      const soft = Math.min(1, dt * 9), ax = vx - p.vx;
      p.vx += ax * soft; p.vy += (vy - p.vy) * soft;
      if (was.code !== code) { was.code = code; was.since = 0; } else was.since += dt;
      const pose: PoseName = code ? POSES[code - 1]! : v < 0.7 || (this.still && !this.#small) ? 'stand' : v < 2.6 ? 'walk' : 'run', lasts = LASTS[pose];
      // a man who stands still watches the ball
      p.idle = v < 0.7 ? p.idle + dt : 0;
      const waits = pose === 'stand' && p.idle > 1.2, wish = waits ? (at[44]! - at[i * 2]!) * rx + (at[45]! - at[i * 2 + 1]!) * rz : p.vx * rx + p.vy * rz, turn = waits ? 3 : 1.1;
      // nobody turns round in the middle of a kick or a dive
      if (!lasts && Math.abs(wish) > turn) p.dir = wish > 0 ? 1 : -1;
      if (lasts && was.since === 0) p.face = p.back ? 1 : p.dir;
      if (v > 0.7 && !lasts) p.back = p.vy * rx - p.vx * rz < -Math.abs(p.vx * rx + p.vy * rz) * (p.back ? 0.55 : 0.8);
      const mine = quick ? i === relay.kicker : i === kicker, swings = quick ? relay.swing : swing, strikes = mine && swings >= 0 && code > 0;
      if (strikes) { const f = facing((quick ? relay.angle : angle) - yaw); p.back = f.back; p.dir = f.side; if (swings < 0.5) p.face = f.side; }
      p.face += Math.max(-dt * 18, Math.min(dt * 18, (p.back ? 1 : p.dir) - p.face));
      const step = strikes ? swingAt(pose, swings) : lasts ? Math.min(0.999, was.since / lasts) : pose === 'stand' ? was.since * 0.28 + i * 0.13 : pose === 'walk' || pose === 'run' ? p.beat : was.since * (pose === 'plane' ? 1.7 : pose === 'fist' ? 1.9 : 1.5), f = frameFor(pose, step, p.back);
      const cell = ATLAS.at[f]!;
      p.map!.repeat.set(cell.w / ATLAS.w, CELL.h / ATLAS.h); p.map!.offset.set(cell.x / ATLAS.w, 1 - (cell.y + CELL.h) / ATLAS.h);
      // he leans into a start and back from a stop, and a diving keeper leaves the ground
      p.lean += (Math.max(-0.16, Math.min(0.16, (pose === 'run' || pose === 'walk') && moment ? ax * 0.05 : 0)) - p.lean) * Math.min(1, dt * 8);
      const hop = pose === 'header' ? Math.sin(Math.PI * (strikes ? step : Math.min(1, was.since / 0.55))) * 0.45 : pose === 'celebrate' ? Math.abs(Math.sin(Math.PI * step)) * 0.3 : 0;
      p.body.quaternion.copy(this.#eye.quaternion); p.shade.scale.set(size, size * 0.55, 1);
      if (i === diver) { for (const c of p.casts) c.visible = false; this.#dive(p, X, Z, stage, aim, size); continue; }
      p.body.rotateZ(-p.lean);
      p.body.position.set(X, (TALL / 2 - FEET + hop) * size, Z); p.body.position.x += Math.sin(p.lean) * TALL * 0.45 * size;
      p.body.scale.set((Math.abs(p.face) < 0.4 ? (p.face < 0 ? -0.4 : 0.4) : p.face) * (cell.w / CELL.w) * size, size, 1);
      p.shade.position.set(X, 0.03, Z + 0.05);
      for (const [n, c] of p.casts.entries()) { const q = this.#light.shadows[n]!, off = hop * q.long * size; c.visible = q.dark > 0.01; c.position.x = X + q.x * off; c.position.z = Z + q.z * off; c.scale.set(p.body.scale.x, size * q.long, 1); }
      // nobody stands in front of the camera behind the scorer
      if (again?.angle === 1 && i !== kicker && i !== a[48] && p.body.position.distanceTo(this.#eye.position) < 9) { p.body.visible = false; }
    }
    // when the match slows down the ball flies as the server says. At full speed see relay.ts.
    ballAt(a, b, u, S);
    // a man at the ball runs in a curve between two frames, and the ball goes with him
    const own0 = a[48]!, bend = (c: number) => (exact === 1 && own0 >= 0 ? curve(own0 * 2 + c) - to(own0 * 2 + c) : 0);
    S.x += bend(0); S.y += bend(1);
    // men drawn bigger than life have it as much further from them
    if (own0 >= 0 && exact === 1) { S.x += (S.x - at[own0 * 2]!) * (size - 1); S.y += (S.y - at[own0 * 2 + 1]!) * (size - 1); }
    const kb = this.#air > 0.03 ? Math.max(k, exact) : 1, x0 = this.#ball.position.x, z0 = this.#ball.position.z;
    if (this.#air > 0.97) relay.stop();
    else {
      relay.update(dt, a[48]!, (i) => [at[i * 2]!, at[i * 2 + 1]!], (i) => (this.#actors[i]!.dir < 0 ? -1 : 1), size, F);
      if (relay.from >= 0) { const w = this.#air; S.x = F.x + (S.x - F.x) * w; S.y = F.y + (S.y - F.y) * w; S.z = F.z + (S.z - F.z) * w; }
    }
    at[44]! += (S.x - at[44]!) * kb; at[45]! += (S.y - at[45]!) * kb; at[46] = S.z;
    const bx = at[44]! - 52.5, bz = at[45]! - 34, high = at[46]!;
    this.#ball.position.set(bx, ballHeight(high) + BALL * (size - 1), bz); this.#ball.scale.setScalar(size); this.#ballShade.position.set(bx, 0.05, bz);
    this.#ballShade.scale.setScalar((1 + high * 0.2) * size); (this.#ballShade.material as MeshBasicMaterial).opacity = 0.32 / (1 + high * 0.45);
    // it rolls the way it goes, and never so fast that the pattern seems to turn back
    const way = Math.hypot(bx - x0, bz - z0);
    if (way > 0.002 && way < 8) { this.#axis.set((bz - z0) / way, high > 0.3 ? 0.35 : 0, -(bx - x0) / way).normalize(); this.#ball.quaternion.premultiply(Q.setFromAxisAngle(this.#axis, Math.min(0.55, way / BALL))); }
    for (const n of this.#nets) n.update(dt, this.#ball.position);
    // near a goal the camera comes round to face it, so that shots and dives go across the picture
    const end = bx < 0 ? -1 : 1, n0 = Math.max(0, Math.min(1, (Math.abs(bx) - 24) / 16)), n = n0 * n0 * (3 - 2 * n0), mix = (from: number, to: number) => from + (to - from) * n;
    const [ex, ey, ez, lx, ly, lz, fov] = mode === 'tv' ? [mix(bx * 0.72, end * 13), mix(17, 15), mix(bz * 0.3 + 52, 31 + Math.max(0, bz - 6) * 0.9), mix(bx * 0.9, end * (24 + Math.abs(bx) * 0.48)), mix(1, -0.6), mix(bz * 0.55, bz * 0.42), mix(23, 17 + Math.max(0, Math.abs(bz) - 10) * 0.45)] : mode === 'low' ? [bx * 0.8, 4.5, 41, bx, 1.6, bz * 0.6, 34] : [bx * 0.12, 66, 74, bx * 0.12, 0, 3, 34], c = Math.min(1, dt * (moment ? 3.2 : 1.8)), wide = Math.max(1, 1.55 / this.#eye.aspect);
    this.#eye.position.lerp(V.set(ex!, ey!, ez!), c); this.#look.lerp(V.set(lx!, ly!, lz!), c);
    this.#eye.fov += (fov! * wide - this.#eye.fov) * c; this.#eye.updateProjectionMatrix(); this.#eye.lookAt(this.#look);
    if (again) {
      // first from behind the net, then from behind the man who shoots
      const g = again.goal[44]! > 5250 ? 1 : -1, sx = again.strike[44]! / 100 - 52.5, sz = again.strike[45]! / 100 - 34, d = Math.hypot(g * 52.5 - sx, sz) || 1;
      if (again.angle === 0) { V.set(g * 57, 1.9, sz * 0.15); R.set(g * 40, 1.1, bz * 0.5 + sz * 0.2); } else { V.set(sx - ((g * 52.5 - sx) / d) * 10, 3.4, Math.min(40, sz + (sz / d) * 10 + 1.5)); R.set(g * 52.5, 1, bz * 0.3); }
      this.#ground.south(true); this.#eye.position.copy(V); this.#look.lerp(R, cut ? 1 : 0.12); this.#eye.fov = (again.angle ? 30 : 40) * wide; this.#eye.updateProjectionMatrix(); this.#eye.lookAt(this.#look);
    } else if (cut) { this.#ground.south(false); this.#eye.position.set(ex!, ey!, ez!); this.#look.set(lx!, ly!, lz!); this.#eye.fov = fov! * wide; this.#eye.updateProjectionMatrix(); this.#eye.lookAt(this.#look); }
    if (this.#small) return;
    const own = a[48]!, p = own >= 0 ? this.#actors[own] : undefined;
    if (p?.body.visible && (moment || this.view !== 'auto')) { V.copy(p.body.position).setY(TALL * size + 0.25).project(this.#eye); this.label(p.id, (V.x + 1) / 2, (1 - V.y) / 2); } else this.label(0, 0, 0);
  }
  /** A dive goes along the goal line. The flat figure is turned so that on screen he points where a real body would, and is shortened when he points away from the camera. */
  #dive(p: Actor, x: number, z: number, q: number, aim: number, size: number): void {
    const { hip, up } = diveAt(q, Math.abs(aim)), side = aim < 0 ? -1 : 1, back = (this.#eye.position.x - x) * Math.sign(x) > 0, f = frameFor('dive', Math.min(0.999, q / 3), back), cell = ATLAS.at[f]!, unit = (TALL / CELL.h) * size;
    p.map!.repeat.set(cell.w / ATLAS.w, CELL.h / ATLAS.h); p.map!.offset.set(cell.x / ATLAS.w, 1 - (cell.y + CELL.h) / ATLAS.h);
    V.set(0, Math.sin(up), Math.cos(up) * side);
    const right = V.dot(R.set(1, 0, 0).applyQuaternion(this.#eye.quaternion)), high = V.dot(R.set(0, 1, 0).applyQuaternion(this.#eye.quaternion)), long = Math.max(0.6, Math.hypot(right, high));
    p.body.rotateZ(Math.atan2(-right, high));
    // his chest is to the pitch
    p.dir = p.face = x > 0 ? -1 : 1; p.back = back; if (back) p.dir = p.face = 1;
    p.body.scale.set(p.dir * (cell.w / CELL.w) * size, long * size, 1);
    p.body.position.set(x, hip * size, z).add(R.set(0, DIVE_HIP * unit * long, 0).applyQuaternion(p.body.quaternion));
    p.shade.position.set(x, 0.03, z + Math.cos(up) * side * 0.3); p.shade.scale.set(size, size * (0.55 + 0.9 * Math.cos(up)), 1);
  }
  end(): void {
    cancelAnimationFrame(this.#raf); this.#resize.disconnect();
    this.#scene.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of [m.material].flat().filter(Boolean) as Material[]) { (x as MeshBasicMaterial).map?.dispose(); x.dispose(); } });
    for (const s of this.#skins.values()) s.dispose();
    this.#gl.dispose(); this.#gl.domElement.remove();
  }
}
/** movements too short to be seen at full speed */
const KICK = POSES.indexOf('kick') + 1, BRIEF = new Set((['kick', 'shoot', 'header', 'throw', 'tackle', 'slide', 'dive', 'catch'] as const).map((p) => POSES.indexOf(p) + 1));
const LYING = new Set((['slide', 'injured'] as const).map((p) => POSES.indexOf(p) + 1));
const ease1 = (from: number, to: number, w: number) => from + (to - from) * Math.min(1, w);
const V = new Vector3(), R = new Vector3(), S = { x: 0, y: 0, z: 0 }, F = { x: 52.5, y: 34, z: 0 }, Q = new Quaternion();
/** White, with twelve dark patches */
function leather(): CanvasTexture {
  const w = 128, h = 64, c = document.createElement('canvas'), x = c.getContext('2d')!, g = (1 + Math.sqrt(5)) / 2, spots: Vector3[] = [];
  c.width = w; c.height = h;
  for (const a of [-1, 1]) for (const b of [-g, g]) spots.push(new Vector3(0, a, b).normalize(), new Vector3(a, b, 0).normalize(), new Vector3(b, 0, a).normalize());
  const im = x.createImageData(w, h), d = new Vector3();
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const f = ((i + 0.5) / w) * Math.PI * 2, t = ((j + 0.5) / h) * Math.PI;
    d.set(-Math.cos(f) * Math.sin(t), Math.cos(t), Math.sin(f) * Math.sin(t));
    im.data.set(spots.some((s) => s.dot(d) > 0.93) ? [38, 44, 54, 255] : [255, 255, 255, 255], (j * w + i) * 4);
  }
  x.putImageData(im, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
