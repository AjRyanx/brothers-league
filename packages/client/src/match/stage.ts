import { target } from './motion.ts';
/** Draws the match in a 3D ground. It only shows what the server sent. Who draws the men: see figures.ts. */
import { cupName, isEuro, type Sheet, type Step } from '@bl/engine';
import { Arrows, overlook } from './arrows.ts';
import { CanvasTexture, CircleGeometry, Color, Fog, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, Quaternion, Scene, SphereGeometry, SRGBColorSpace, type Texture, Vector3, WebGLRenderer } from 'three';
import { Spin } from './spin.ts';
import { ballHeight, facing, type Kit, LASTS, type PoseName, POSES, SIZES, swingAt, SWING } from '@bl/art';
import type { ClubView, LiveNow, LivePlayer, LiveStart } from '@bl/server/protocol';
import type { Actor, Dressed, Figures, Guest, Reach } from './figures.ts';
import { Flat } from './flat.ts';
import { PlanView } from './overlay.ts';
import { type Files, type Players } from './men-files.ts';
import { matchFiles } from './jacket.ts';
import { Men } from './men.ts';
import { breathAt, type Climate, climateOf, fades, under } from './climate.ts';
import { Falling, Puffs } from './falling.ts';
import { type Ground, ground } from './ground.ts';
import { Net } from './net.ts';
import { drawing, found, type Level, lower, Pace, type Quality, qualitySetting } from './quality.ts';
import { cued, Loudspeaker, MatchSound, soundSetting } from './sound.ts';
import { Booth, commentators, type OnBall, saidBefore } from './commentary.ts';
import { paint, Sky } from './sky.ts';
import { type Light, lightAt } from './sun.ts';
import { type Turf, turfOf, wornOn } from './turf.ts';
import { leaves, type Mood } from './crowd.ts';
import { BACKS, CALLS, FOULS, FRAME, STRIKES, TRICKS } from '@bl/server/protocol';
import { official, Referee, REFEREE } from './referee.ts';
import { leather } from './leather.ts';
import { ballFor, ballSetting, ballSkin, matchBall } from './balls.ts';
import { type Again, ballAt, playback, type Touch } from './playback.ts';
import { type Closing, closingAt, endClock, FullTime, type Whistle } from './fulltime.ts';
import { atHost, cupAt, DECK, FROM, hold, medalled, onCup, PLINTH, raised, RAISE, rest, REST, type Feast, heading, type Part as Part_ } from './ceremony.ts';
import { type Prize, Trophies } from './trophy.ts';
import { type Pageant, type Presentation, type Scene as Part, sceneAt, type Shot, STEP, walkClock, WalkOut } from './walkout.ts';

export type View = 'auto' | 'tv' | 'tactical' | 'low';
const BALL = SIZES.ball;

/** Everything one view of the match remembers from picture to picture */
interface Lens { actors: Actor[]; pose: Pose[]; at: Float32Array | undefined; cut: number; eye: PerspectiveCamera; look: Vector3; nets: Net[]; spot: Vector3; turn: Quaternion; ref: Referee }

/** What a man does and for how long. `wx`, `wy`: where the match had him in the last picture. After he has been on the ground he is `ox`, `oy` away from that, and gets there `left` seconds from now. */
interface Pose { code: number; since: number; wx: number; wy: number; lay: boolean; ox: number; oy: number; left: number; of: number }
/** milliseconds */
const WAITS = 3000;
const still = (): Pose => ({ code: 0, since: 0, wx: NaN, wy: NaN, lay: false, ox: 0, oy: 0, left: 0, of: 1 });
export class Stage {
  /** how fast the camera moves, turns and zooms: it has weight, and never starts or stops at once */ #glide = new Float64Array(7);
  view: View = 'auto'; /** only for the try-out page: two men from close by, seen across the way one goes at the other, how much slower than TEMPO that is, and whether the picture stands still */ near: { by: number; on: number; way: [number, number] } | undefined; slow: number | undefined; halt = false; still = false; /** how much he sees before the kick-off */ presentation: Presentation = 'full'; #walk: WalkOut; #end: { show: FullTime; how: Presentation; winner: 0 | 1 | undefined; feast: Feast | undefined } | undefined; #walked: { key: string; frames: Int16Array[] } = { key: '', frames: [] };
  /** told where the man on the ball is on screen, for his name */
  label: (id: number, x: number, y: number) => void = () => {};
  /** where on the screen a goal is shown again while the match goes on */
  corner: HTMLElement | null = null;
  /** his own plan, to be drawn on the grass. Without it nothing is drawn. */ plan: Sheet | undefined; #plan = new PlanView(); #own: 0 | 1 = 0;
  /** the move behind the goal that is being shown again. Without it nothing is drawn. */ story: readonly Step[] | undefined; #arrows = new Arrows(); #told: readonly Step[] | undefined; #above: { eye: Vector3; look: Vector3 } | undefined;
  #second: Lens | undefined; #small = false;
  #gl: WebGLRenderer; #scene = new Scene(); #eye = new PerspectiveCamera(30, 2, 1, 600); #look = new Vector3(); #box: HTMLElement;
  #actors: Actor[] = []; #ball: Mesh; #ballShade: Mesh; #ground: Ground; #light: Light; #sky = new Sky(); #shade = new MeshBasicMaterial({ color: '#000', transparent: true, depthWrite: false }); #date: string; /** the time of day: what the match says, what the picture shows, and when the light was last changed */ #clock = -1; #hour = -1; #lit = -9; #mood: Mood = { joy: [0, 0], tense: [0, 0], gloom: [0, 0], groans: [0, 0], gone: [0, 0], scarves: [0, 0] }; /** seconds they still groan about a chance that was missed */ #groan: [number, number] = [0, 0]; /** how many of each side go home early */ #leave: [number, number] = [0, 0]; /** who scored the goal that is shown again */ #by: 0 | 1 = 0; #nets: Net[]; /** steps a second the match runs at, evened out */ #pace = 5; #cut = -1; /** of the ball in the match, and in the small picture */ #spins: [Spin, Spin] = [new Spin(), new Spin()]; #people = new Map<number, Dressed>(); #men: Figures; #solid = false; #field: Mesh; #turf: Turf; #climate: Climate; /** what comes down, if anything does */ #falling: Falling | undefined; #puffs = new Puffs(); #spray = 0; #leather: [CanvasTexture, CanvasTexture | undefined];
  #at: Float32Array | undefined; #last = 0; #raf = 0; #resize: ResizeObserver; #joy: [number, number] = [0, 0]; #score: [number, number] | undefined; #tempo = new Pace(); #quality: Quality = 'auto'; /** how it is drawn now */ #level: Level = 'high'; #ratio = Math.min(2, devicePixelRatio); #pose = Array.from({ length: 22 }, () => still());

  /** who has been sent off and is still on his way to the side */ #leaves = new Set<number>();
  /** what takes the server's cues */ #hears: typeof cued.to; /** none where the browser cannot play, and on the try-out pages */ #speaker: Loudspeaker | undefined; #sound: MatchSound | undefined; /** the two commentators, once their recordings are known */ #booth: Booth | undefined;
  #ref = new Referee(); #judge: Dressed; /** cards he has shown */ #shown = new Set<string>(); #phase: LiveNow['phase'] | undefined; /** whose goal kick he has shown, and which decision */ #kicks = -1; #ruled = 0;
  constructor(box: HTMLElement, live: LiveStart, home: ClubView, /** the visitors' short name, for the big screen */ guest?: string, /** their whole name, for the commentators */ visitors?: string, /** the final of the cup is played on another club's ground: that club, in the colours of the first team */ where: ClubView = home) {
    this.#box = box; this.#walk = new WalkOut(live);
    this.#teams = [home.name, visitors ?? '']; this.#squads = live.squads; this.#cards = live.cards; this.#colours = [home.colours, [live.kits[1].shirt, live.kits[1].second]]; this.#kits = live.kits; this.#round = live.round;
    if (live.cards) try { this.#speaker = new Loudspeaker(live, soundSetting.get()); this.#sound = new MatchSound(this.#speaker); this.#ref.blows = (ahead) => this.#sound!.foul(this.turned ? !ahead : ahead); cued.to = this.#hears = (list) => { this.#sound!.cues(list); this.#booth?.cues(list); for (const c of list) if (c.kind === 'post' || ((c.kind === 'save' || c.kind === 'wide') && c.big)) this.#groan[c.side] = c.kind === 'post' ? 3.2 : 2.4; for (const c of list) if (c.kind === 'pin') this.#joy[c.side] = 4; else if (c.kind === 'pout') { this.#groan[c.side] = 3; this.#joy[c.side ? 0 : 1] = 3; } }; } catch { /* it is then a quiet match */ }
    if (this.#speaker && visitors) void commentators(this.#speaker.mic, live, { club: (id) => (id === home.id ? home.name : visitors), ground: where.ground }).then((b) => { if (b && !this.#over) { this.#booth = b; if (this.#news) b.now(this.#news); } });
    this.#gl = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.#gl.setPixelRatio(this.#ratio);
    this.#gl.domElement.style.cssText = 'opacity:0;transition:opacity .25s'; box.prepend(this.#gl.domElement);
    const start = Number(live.time.slice(0, 2)) * 60 + Number(live.time.slice(3)), sky = (this.#climate = climateOf(live.weather)), light = (this.#light = under(lightAt(live.date, start), sky)), g = (this.#ground = ground(where, [live.kits[1].shirt, live.kits[1].second], Math.min(0.98, live.attendance / where.capacity), Number(live.date.slice(5, 7)) - 1, sky, guest, { short: home.short, colour: live.kits[0].shirt }));
    this.#leather = [leather(128, sky.white > 0), undefined]; this.#sky.weather(sky);
    this.#date = live.date; this.#scene.background = new Color(); this.#scene.fog = new Fog('#000', 150, 420);
    this.#turf = turfOf(home.id % 4, wornOn(live.date)); this.#scene.add((this.#field = this.#turf.field), g.group, this.#sky.group, this.#puffs.points);
    if (sky.rain || sky.snow) this.#scene.add((this.#falling = new Falling(sky)).mesh);
    this.#nets = g.nets;
    const add = (t: 0 | 1) => (p: LivePlayer, i: number, list: LivePlayer[]) => { const kit: Kit = list === live.players[t] && i === 0 ? live.keepers[t] : live.kits[t]; this.#people.set(p.id, { ...p, clothes: kit, coat: live.kits[t] }); };
    for (const t of [0, 1] as const) { live.players[t].forEach(add(t)); live.bench[t].forEach(add(t)); }
    this.#keepers = live.keepers;
    const shade = this.#shade;
    this.#actors = Array.from({ length: 22 }, (_, i) => ({ id: 0, beat: i * 0.7, dir: i < 11 ? 1 : -1, face: i < 11 ? 1 : -1, vx: 0, vy: 0, lean: 0, idle: 0, back: false, shown: true }));
    this.#men = new Flat(light, shade); this.#scene.add(this.#men.group);
    this.#ball = new Mesh(new SphereGeometry(BALL, 32, 22), new MeshLambertMaterial({ map: this.#leather[0], emissive: '#444' }));
    this.#division = isEuro(live.round) ? 3 : home.division; this.ball = ballSetting.get();
    this.#ballShade = new Mesh(new CircleGeometry(BALL * 1.15, 14), shade.clone()); this.#ballShade.rotation.x = -Math.PI / 2;
    this.#scene.add(this.#ball, this.#ballShade, this.#arrows.group, this.#plan.group); this.#own = live.side;
    this.#eye.position.set(0, 34, 82); /* known before the first picture: otherwise the ball on the centre spot is 0/0, and the pitch stays grey until the next cut */ this.#eye.updateMatrixWorld();
    this.#captains = live.cards?.map((c) => c.captain) ?? []; this.#men.captains(this.#captains);
    live.players.flat().forEach((p, i) => this.#dress(i, p.id)); this.#judge = official(live); this.#men.dress(REFEREE, this.#judge, false);
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(box); this.#fit();
    this.quality = qualitySetting.get();
    this.#lighten(start);
    this.#raf = requestAnimationFrame(this.#loop);
  }
  /** the real ball, once its picture is here: until then, and if it cannot be loaded, the painted one */
  #skin?: Texture; #wanted = ''; #division: 1 | 2 | 3 = 1;
  set ball(choice: string) {
    const slug = (this.#wanted = matchBall.slug = ballFor(choice, this.#division, this.#climate.white > 0));
    ballSkin(slug).then((t) => { if (this.#over || slug !== this.#wanted) { t.dispose(); return; } this.#skin?.dispose(); this.#skin = t; this.#cover(); }).catch((e: unknown) => console.warn('the ball could not be loaded', e));
  }
  /** lit a little from within, by its own picture, so that its colours stay clear and do not turn grey */
  #cover(): void {
    const m = this.#ball.material as MeshLambertMaterial, solid = this.#solid;
    m.map = this.#skin ?? (solid ? (this.#leather[1] ??= leather(512, this.#climate.white > 0)) : this.#leather[0]);
    m.emissiveMap = this.#skin ?? null; m.emissive.set(this.#skin ? (solid ? '#242424' : '#555') : solid ? '#1c1c1c' : '#444'); m.needsUpdate = true;
  }
  /** 3D players or drawn ones. 3D ones take over as soon as they are loaded, and if they cannot be loaded the drawn ones stay. */
  set players(v: Players) {
    this.#wants = v;
    if (v === 'drawn') this.#take(false); else if (!this.#solid) matchFiles().then((f) => { if (this.#wants === '3d' && !this.#over) this.#take(true, f); }).catch((e: unknown) => console.warn('3D players could not be loaded', e));
  }
  #wants: Players = 'drawn'; #over = false; /** the graphics card is being prepared for the men */ #making = false;
  /** How fine it is drawn. Auto begins with what this computer managed last time. */
  set quality(q: Quality) { this.#quality = q; this.#tempo.again(); this.#draws(q === 'auto' ? found.get() : q); }
  get quality(): Quality { return this.#quality; }
  get level(): Level { return this.#level; }
  #draws(l: Level): void { this.#level = l; const d = drawing(l, devicePixelRatio), c = this.#ground.crowd; this.#ratio = d.ratio; this.#gl.setPixelRatio(d.ratio); this.#fit(); c.fine(d.photos); c.share(d.fans); this.#ground.fine(!d.simple); this.#turf.simple(d.simple); this.#men.simple?.(d.simple, d.shadow); }
  #take(solid: boolean, files?: Files): void {
    if (solid === this.#solid) return;
    this.#men.end(); this.#scene.remove(this.#men.group); this.#solid = solid;
    this.#men = solid ? new Men(this.#gl, this.#scene, this.#sky, this.#field, this.#turf, files!, this.#ground.casts) : new Flat(this.#light, this.#shade); this.#scene.add(this.#men.group); this.#men.captains(this.#captains); this.#draws(this.#level);
    // they come on in the same shirts
    this.#actors.forEach((a, i) => { const id = a.id; a.id = 0; this.#dress(i, id); }); this.#men.dress(REFEREE, this.#judge, false);
    this.#cover(); this.#ball.castShadow = solid; this.#ballShade.visible = !solid;
    this.#lighten(this.#lit < 0 ? this.#clock : this.#lit);
    // no picture until the graphics card is prepared, or the first one would stand still for a second. A card that does not answer is not waited for.
    const men = this.#men, go = () => { if (this.#men === men) this.#making = false; }; this.#making = !!men.ready;
    if (men.ready) { void men.ready(this.#eye).catch((e: unknown) => console.warn('the graphics card could not be prepared', e)).then(go); setTimeout(go, 4000); }
  }
  /** The teams change ends at half-time, and a shoot-out is seen at one goal. The frames come turned already; this is for what the screen works out itself. */
  turned = false;
  /** the move of the goal that is shown again, turned the same way as the frames */
  #turnedStory: { from: Stage['story']; to: Stage['story'] } | undefined;
  get #story(): Stage['story'] {
    const s = this.story; if (!s || !this.turned) return s;
    if (this.#turnedStory?.from !== s) this.#turnedStory = { from: s, to: s.map((p) => ({ ...p, from: [105 - p.from[0], 68 - p.from[1]] as typeof p.from, to: [105 - p.to[0], 68 - p.to[1]] as typeof p.to })) };
    return this.#turnedStory.to;
  }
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
  #keepers: [Kit, Kit]; /** who wears the band */ #captains: readonly number[];
  #fit(): void { const w = this.#box.clientWidth, h = this.#box.clientHeight; if (!w || !h) return; this.#gl.setSize(w, h, false); this.#eye.aspect = w / h; this.#eye.updateProjectionMatrix(); }
  /** Puts the right man in place `i` */
  #dress(i: number, id: number): void {
    const a = this.#actors[i]!, p = this.#people.get(id), keeper = i % 11 === 0, twin = this.#second?.actors[i];
    if (!p || a.id === id) return;
    a.id = id; if (twin) twin.id = id;
    this.#men.dress(i, keeper ? { ...p, clothes: this.#keepers[i ? 1 : 0] } : p, keeper);
  }
  /** 0 to 100 */
  set volume(v: number) { if (this.#speaker) this.#speaker.volume = v; }
  set commentary(v: number) { if (this.#speaker) this.#speaker.mic.volume = v; }
  now(n: LiveNow): void { this.turned = !!n.turned;
    this.#sound?.now(n); this.#news = n; this.#booth?.now(n);
    this.#clock = n.clock;
    if (n.captains && !this.#lifter && n.captains.some((id, t) => id !== this.#captains[t])) { this.#captains = n.captains; this.#men.captains(n.captains); }
    n.on.forEach((p, i) => { this.#dress(i, this.#lifter?.at === i ? this.#lifter.id : p.id); const him = this.#actors[i]!; if (!p.off) { him.shown = true; this.#leaves.delete(i); } else if (him.shown && this.#phase) this.#leaves.add(i); else him.shown = false; const twin = this.#second?.actors[i]; if (twin) twin.shown = !p.off; });
    if (this.#score) for (const t of [0, 1] as const) if (n.score[t] > this.#score[t]) { this.#joy[t] = 6; this.#ref.goal(); }
    // what he has to show. Somebody who joins a match does not see the cards of the last hour.
    for (const e of n.events) if ((e.kind === 'yel' || e.kind === 'red') && e.player !== undefined) { const key = `${e.kind}${e.player}`, i = n.on.findIndex((p) => p.id === e.player); if (!this.#shown.has(key) && this.#phase && i >= 0) this.#ref.card(i, e.kind === 'red' ? 'red' : 'yellow', e.again); this.#shown.add(key); }
    if (n.phase !== this.#phase) { if (n.phase === 'half-time' || n.phase === 'full time') { if (this.#phase) this.#ref.ends(); } else if (n.phase === 'play' && (this.#phase === 'half-time' || this.#phase === 'walk-out' || (!this.#phase && n.minute <= 1))) this.#ref.begins(); this.#phase = n.phase; }
    const shows = n.cheer ?? n.replay; this.#ground.tells({ score: n.score, minute: n.minute, goal: shows && { side: shows.side, name: this.#people.get(shows.scorer)?.name ?? '' } });
    this.#score = [...n.score]; for (const t of [0, 1] as const) this.#leave[t] = leaves(n.minute, n.score[1 - t]! - n.score[t]);
    if (n.replay) this.#by = n.replay.side;
    this.still = n.phase !== 'play' && n.phase !== 'walk-out';
  }
  /** The picture is shown once it is right: it is known whether the teams are still to come out, the men are there, and the first slow pictures are over. Never later than `WAITS`, or three times that while the server has not said what is going on. */
  #ready = false; #calm = 0; #began = 0; /** called once, when the picture is there */ seen?: () => void;
  #opens(t: number, real: number): void {
    this.#began ||= t; const known = !!this.#phase && (this.#phase !== 'walk-out' || walkClock.on), there = (this.#wants !== '3d' || this.#solid) && !this.#making && this.#ground.crowd.ready;
    this.#calm = known && there && real < 0.05 ? this.#calm + 1 : 0;
    if (this.#calm > 5 || t - this.#began > (known ? WAITS : 3 * WAITS)) { this.#ready = true; this.#gl.domElement.style.opacity = '1'; this.seen?.(); }
  }
  #loop = (t: number): void => {
    this.#raf = requestAnimationFrame(this.#loop);
    const real = this.#last ? (t - this.#last) / 1000 : 0.016, dt = Math.min(0.05, Math.max(0.001, real));
    this.#last = t;
    if (document.hidden) return;
    if (!this.#ready) this.#opens(t, real);
    // a slower computer gets a simpler picture before it gets a stutter, but never in the middle of an attack
    if (this.#ready && this.#tempo.see(real) && this.#quality === 'auto' && (!playback.moment || t - this.#began < 12000)) { this.#tempo.again(); const l = lower(this.#level); if (l) { this.#draws(l); found.set(l); } else this.#falling?.fewer(); }
    // the sun moves on evenly, also through the break, and at once for somebody who has just joined
    if (this.#clock >= 0) { this.#hour = this.#hour < 0 ? this.#clock : this.#hour + Math.max(0, this.#clock - this.#hour) * Math.min(1, dt * 0.8); if (Math.abs(this.#hour - this.#lit) > 0.4) this.#lighten(this.#hour); }
    if (this.halt) { this.#picture(this.#eye, this.#box.clientWidth, this.#box.clientHeight, false); return; }
    const q = playback.now(t);
    const out = q && walkClock.on ? this.#out(q.a, q.cuts, t) : q && this.#end && endClock.on ? this.#close(q.a, q.cuts, t) : undefined;
    if (out) this.#show(out, dt, playback.moment || out.ends, undefined, out); else if (q) this.#show(q, q.again ? dt * Math.max(0.2, Math.min(1, q.pace / 6.8)) : dt, playback.moment || !!q.again, q.again);
    this.#turf.update(dt); if (this.#falling) { this.#falling.blows = this.#climate.blows; this.#falling.update(dt); } this.#puffs.update(q?.again ? dt * 0.4 : dt);
    this.#feel(dt, q);
    // nothing of the ground is seen behind the line-ups
    if (!out || out.ends || (out.scene !== 'home' && out.scene !== 'away')) this.#picture(this.#eye, this.#box.clientWidth, this.#box.clientHeight, !!q?.again && !(q.again.angle === 0 && this.story));
    if (this.corner) this.#beside(dt, this.corner);
    if (this.#snap && out?.ends && (out.scene === 'photo' || out.scene === 'card') && ++this.#stood > 45) this.#develop();
  };
  #picture(eye: PerspectiveCamera, w: number, h: number, again: boolean): void {
    if (this.#making) return;
    const f = this.#scene.fog as Fog, d = fades(this.#climate, eye.position.distanceTo(this.#ball.position)); f.near = d.near; f.far = d.far;
    this.#falling?.aim(eye, h * this.#ratio); this.#puffs.aim(h * this.#ratio);
    if (this.#men.render) this.#men.render(eye, Math.round(w * this.#ratio), Math.round(h * this.#ratio), again ? this.#focus : undefined); else this.#gl.render(this.#scene, eye); }
  /** The teams come out: pictures like the match's own, worked out here */
  #out(first: Int16Array, cuts: number, now: number) {
    // before zero they still wait in the tunnel for a brother's screen
    const t = Math.max(0, walkClock.t(now)), scene = sceneAt(t, this.presentation), at = t * STEP, n = Math.floor(at), key = `${scene}/${n}`, shot = this.#walk.shot(scene, t);
    if (this.#walked.key !== key) this.#walked = { key, frames: [-1, 0, 1, 2, 4].map((k) => this.#walk.frame(n + k, scene, first)) };
    const [before, a, b, after, later] = this.#walked.frames as [Int16Array, Int16Array, Int16Array, Int16Array, Int16Array];
    return { a, b, before, after, later, u: at - n, pace: STEP, cuts, t, scene, ends: false, by: this.#walk as Pageant, take: scene === 'out' ? 10 : 11, ...(shot && { shot }) };
  }
  /** The result is saved: the ending begins, from where the match left everybody */
  ending(w: Whistle, how: Presentation): boolean {
    // the cup lift needs 3D men and its full length
    const feast = w.winner !== undefined && how === 'full' && this.#solid ? w.feast : undefined;
    const first = feast ? this.#leads(w) : w.first;
    this.#end = { show: new FullTime({ ...w, first, feast }), how, winner: w.winner, feast }; if (w.winner !== undefined) this.#joy[w.winner] = 7;
    if (feast) {
      const club = this.#teams[w.winner!], kit = this.#kits[w.winner!];
      this.#prize = feast !== 'cup' ? 'title' : isEuro(this.#round) ? 'euro' : 'cup';
      this.#trophies = new Trophies(feast === 'cup' ? `${cupName(this.#round)} winners` : 'League champions', club, this.#prize, [kit.shirt, kit.second]); this.#trophies.group.visible = false; this.#scene.add(this.#trophies.group);
      if (feast === 'party') this.#trophies.bare();
      if (w.company) this.#squads = w.winner ? [this.#squads?.[0] ?? [], w.company] : [w.company, this.#squads?.[1] ?? []];
    }
    return !!feast;
  }
  #prize: Prize = 'cup';
  /** The winners' captain takes the middle place. If he went off or never came on, another man's figure becomes him. */
  #leads(w: Whistle): Whistle['first'] {
    const t = w.winner!, id = w.lifter; if (!id) return w.first;
    const extra = [...(w.company ?? []), ...(this.#squads?.[t] ?? [])].find((p) => p.id === id);
    if (extra && !this.#people.has(id)) this.#people.set(id, { ...extra, clothes: extra.keeper ? this.#keepers[t] : this.#kits[t], coat: this.#kits[t] });
    const p = this.#people.get(id); if (!p) return w.first;
    let at = this.#actors.findIndex((a, i) => a.id === id && !w.off[i] && (i < 11 ? 0 : 1) === t);
    if (at < 0) {
      // a keeper takes the keeper's place, anybody else a place in the field
      const field = Array.from({ length: 10 }, (_, k) => t * 11 + 1 + k).filter((i) => !w.off[i]);
      at = extra?.keeper || p.clothes === this.#keepers[t] ? t * 11 : field.includes(w.first[t]) ? w.first[t] : field[0]!;
      this.#dress(at, id);
    }
    this.#lifter = { at, id }; this.#captains = this.#captains.map((c, k) => (k === t ? id : c)); this.#men.captains(this.#captains);
    return (t ? [w.first[0], at] : [at, w.first[1]]);
  }
  /** the figure which is the captain now, whatever the match says of it */
  #lifter: { at: number; id: number } | undefined;
  /** what the cup lift needs: the stage and the rest, the names of the two teams, and whether its man with the medals has come on */
  #trophies: Trophies | undefined; #teams: [string, string]; #kits: [Kit, Kit]; #round: number; #host = false; #roared = false; #snap: ((image: string) => void) | undefined; #stood = 0;
  /** A picture of what is on screen, once the team has stood still for it. */
  photograph(give: (image: string) => void): void { this.#snap = give; this.#stood = 0; }
  #develop(): void {
    const from = this.#gl.domElement, c = document.createElement('canvas'), w = Math.min(from.width, (from.height * 16) / 9), h = (w * 9) / 16;
    c.width = 800; c.height = 450; c.getContext('2d')!.drawImage(from, (from.width - w) / 2, (from.height - h) / 2, w, h, 0, 0, c.width, c.height);
    this.#snap!(c.toDataURL('image/jpeg', 0.82)); this.#snap = undefined;
  }
  /** the man in the dark jacket who gives the medals: he comes on in the referee's place */
  #presenter(): void {
    if (this.#host) return; this.#host = true;
    const dark: Kit = { ...(this.#judge.clothes as Kit), shirt: '#1c2333', second: '#10131c' };
    this.#men.dress(REFEREE, { ...this.#judge, id: this.#judge.id + 1, age: 63, clothes: dark, coat: dark }, false);
  }
  /** the manager and the rest of the squad: who is at the club and not among the eleven on the pitch */
  #others: Guest[] | undefined; #squads: LiveStart['squads']; #cards: LiveStart['cards']; #was = new Map<number, { x: number; z: number }>();
  #company(part: Part_, t: number, dt: number): void {
    const show = this.#end!.show, w = this.#end!.winner!;
    if (!this.#others) {
      const playing = new Set(this.#actors.filter((a, i) => show.won(i) && show.order[i]! <= 10).map((a) => a.id)), kit = this.#kits[w], boss = this.#cards?.[w].manager;
      this.#others = [
        ...(boss ? [{ p: { id: boss.id, name: boss.name, number: 0, age: boss.coach ?? 45, look: boss.look, clothes: kit, g: boss.g }, keeper: false, tie: this.#colours[w] }] : []),
        ...(this.#squads?.[w] ?? []).filter((p) => !playing.has(p.id)).map((p) => ({ p: { ...p, clothes: p.keeper ? this.#keepers[w] : kit }, keeper: !!p.keeper })),
      ].slice(boss ? 0 : 0, REST.length);
      // without a manager his place stays empty
      this.#first = boss ? 0 : 1;
    }
    this.#men.others?.(this.#others, this.#others.map((_, n) => {
      const to = rest(n + this.#first, part, t, show.side); if (!to) return undefined;
      const was = this.#was.get(n) ?? to, vx = dt > 0 ? (to.x - was.x) / dt : 0, vz = dt > 0 ? (to.z - was.z) / dt : 0, fast = Math.hypot(vx, vz); this.#was.set(n, { x: to.x, z: to.z });
      const moves = fast > 0.5 && fast < 5;
      return { x: to.x, z: to.z, vx: moves ? vx : 0, vz: moves ? vz : 0, ax: 0, size: 1, dt, close: true, pose: to.pose ?? (moves ? 'walk' : 'stand'), since: 0, step: 0, clear: false, up: raised(to) };
    }), this.#prize);
  }
  #first = 0; #colours: [[string, string], [string, string]];
  /** after the men have taken their poses: the cup goes into the hands that hold it, and the medals onto their chests */
  #present(t: number, scene: Closing, dt: number): void {
    const show = this.#end?.show, part = show?.part(scene), kit = this.#trophies; if (!show || !kit) return;
    kit.group.visible = !!part; if (!part) return;
    const cup = cupAt(part, t);
    for (let i = 0; i < 22; i++) this.#men.medal?.(i, !show.gone(i, scene) && show.order[i]! <= 10 && medalled(show.order[i]!, show.won(i), part, t, show.side), this.#prize, !show.won(i));
    this.#men.medals = medalled(0, true, part, t, show.side);
    const holder = cup.by === undefined ? -1 : this.#holder(cup.by), column = R.set(PLINTH.x, DECK.low + PLINTH.high, PLINTH.z);
    if (holder < 0) kit.put(column);
    else {
      const where = this.#cupFoot(holder, cup.up);
      if (cup.to === undefined) {
        // between his two hands, wherever his arms really got to
        const l = this.#men.bone?.(holder, 'wrist.L', V), r = this.#men.bone?.(holder, 'wrist.R', Q3);
        if (l !== undefined && r !== undefined) where.set((V.x + Q3.x) / 2, (V.y + Q3.y) / 2 - 0.22, (V.z + Q3.z) / 2 + 0.03);
      } else where.lerp(this.#cupFoot(this.#holder(cup.to), cup.up), cup.mix);
      // he carries it the way he walks
      if (heading(part)) where.x += 0.04 * Math.sin(heading(part));
      if (part === 'lift' && cup.mix < 1) where.lerpVectors(column, where.clone(), cup.mix);
      kit.put(where);
    }
    const since = part === 'party' ? t - FROM.party : t - FROM.lift - RAISE; kit.update(dt, since);
    if (since >= 0 && !this.#roared) { this.#roared = true; this.#sound?.lifted(); }
  }
  /** which way the champions walk in this picture */
  #facing = 0;
  #holder(k: number): number { const show = this.#end!.show; return show.order.findIndex((o, i) => o === k && show.won(i)); }
  /** where the foot of the cup is when man `i` holds it `up` high */
  #cupFoot(i: number, up: number): Vector3 {
    const at = this.#at!, h = hold(up), x = at[i * 2]! - 52.5, z = at[i * 2 + 1]! - 34, face = this.#facing;
    return new Vector3(x + Math.sin(face) * h.z, raised({ x, z }) + h.y, z + Math.cos(face) * h.z);
  }
  /** his hands on the cup, if it is in them now */
  #onCup(i: number, scene: Closing, t: number, size: number): { L?: Reach; R?: Reach } | undefined {
    const show = this.#end!.show, part = show.part(scene); if (!part || !show.won(i) || show.order[i]! > 10) return undefined;
    this.#facing = heading(part); const cup = cupAt(part, t); if (cup.by === undefined) return undefined;
    const by = this.#holder(cup.by), to = cup.to === undefined ? -1 : this.#holder(cup.to); if (i !== by && i !== to) return undefined;
    const column = new Vector3(PLINTH.x, DECK.low + PLINTH.high, PLINTH.z), foot = this.#cupFoot(by, cup.up); if (to >= 0) foot.lerp(this.#cupFoot(to, cup.up), cup.mix); if (part === 'lift' && cup.mix < 1) foot.lerpVectors(column, foot.clone(), cup.mix);
    // while it changes hands each has one side of it
    const near = to < 0 ? undefined : (this.#at![i * 2]! < this.#at![(i === by ? to : by) * 2]! ? 'L' : 'R');
    // men are posed on the grass and then stood on the stage, so his hands are aimed that much lower
    return onCup([foot.x, foot.y - raised({ x: this.#at![i * 2]! - 52.5, z: this.#at![i * 2 + 1]! - 34 }), foot.z], size, cup.up, near, this.#facing);
  }
  #close(last: Int16Array, cuts: number, now: number) {
    const { show, how, winner, feast } = this.#end!, t = endClock.t(now), scene = closingAt(t, winner === undefined, how, feast), at = t * STEP, n = Math.floor(at), key = `end/${scene}/${n}`;
    if (this.#walked.key !== key) this.#walked = { key, frames: [-1, 0, 1, 2, 4].map((k) => show.frame(n + k, scene, last)) };
    const [before, a, b, after, later] = this.#walked.frames as [Int16Array, Int16Array, Int16Array, Int16Array, Int16Array];
    return { a, b, before, after, later, u: at - n, pace: STEP, cuts, t, scene, ends: true, by: show as Pageant, take: { joy: 12, gloom: 13, hands: 14, thanks: 15, card: feast ? 20 : 15, medals: 16, climb: 17, lift: 18, round: 19, photo: 20, honour: 21, party: 22, lap1: 23, lap2: 24, lap3: 25 }[scene], shot: show.shot(scene, t) };
  }
  /** what a replay is about */
  #focus = new Vector3();
  /** The same ground once more in a corner, from behind the net or behind the scorer. The two views share the men's bodies and keep everything else apart. */
  #beside(dt: number, box: HTMLElement): void {
    const q = playback.again(), w = box.clientWidth, h = box.clientHeight, W = this.#box.clientWidth, H = this.#box.clientHeight;
    if (!q || !w || !h) return;
    if (!this.#second) {
      const nets = ([-1, 1] as const).map((x) => { const n = new Net(x); n.mesh.visible = false; this.#scene.add(n.mesh); return n; });
      this.#second = { actors: this.#actors.map((a) => ({ ...a })), pose: Array.from({ length: 22 }, () => still()), at: undefined, cut: -1, eye: this.#eye.clone(), look: new Vector3(), nets, spot: new Vector3(), turn: new Quaternion(), ref: new Referee() };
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
  /** the last news, for commentators who come later than it */ #news: LiveNow | undefined;
  /** who has the ball in this picture, and how near he is to their goal */
  #onBall(f: Int16Array): OnBall | undefined {
    const i = f[48]!, him = this.#actors[i]; if (i < 0 || !him?.id) return undefined;
    const side = i < 11 ? 0 : 1, x = f[44]! / 100; return { id: him.id, side, left: (side === 0) !== this.turned ? 105 - x : x, aside: Math.abs(f[45]! / 100 - 34) };
  }
  #feel(dt: number, q: { a: Int16Array; again?: Again } | undefined): void {
    const m = this.#mood, /** everybody gets up when the teams come out */ comes = walkClock.on || (endClock.on && !!this.#end && this.#end.winner === undefined), x = q ? q.a[44]! / 100 - 52.5 : 0, again = q?.again, near = (d: number) => Math.max(0, Math.min(1, (d - 18) / 20));
    for (const t of [0, 1] as const) {
      this.#joy[t] = Math.max(0, this.#joy[t] - dt);
      // in a replay they live through it once more
      const joy = again ? (t === this.#by && again.since > 0 ? 1 : 0) : Math.min(1, this.#joy[t] / 1.5), tense = again ? (t === this.#by && again.since > -6 ? 0.9 : 0) : comes ? 0.85 : playback.moment && !this.still ? near(!!t !== this.turned ? -x : x) : 0, ease = (from: number, to: number, fast: number) => from + (to - from) * Math.min(1, dt * fast);
      m.joy[t] = ease(m.joy[t], joy, 7); m.tense[t] = ease(m.tense[t], tense, 2.5);
    }
    for (const t of [0, 1] as const) { this.#groan[t] = Math.max(0, this.#groan[t] - dt); m.groans[t] = again ? 0 : ease1(m.groans[t], Math.min(1, this.#groan[t]), dt * 6); m.scarves[t] = walkClock.on ? 1 : 0; m.gone[t] = ease1(m.gone[t], this.#leave[t], dt * 0.06); }
    for (const t of [0, 1] as const) m.gloom[t] = ease1(m.gloom[t], m.joy[1 - t]!, dt * 3);
    this.#ground.crowd.update(dt, m); this.#ground.update(dt); this.#sky.update(dt);
    if (q && !again && Math.abs(q.a[44]! - 5250) < 60 && Math.abs(q.a[45]! - 3400) < 60) { this.#sound?.centre(); this.#booth?.centre(); }
    if (this.#booth) { this.#booth.tick(dt, q && !again ? this.#onBall(q.a) : undefined); this.#speaker!.under(this.#booth.talking); }
    this.#sound?.tick(dt, Math.max(m.tense[0], m.tense[1] * 0.6)); const gale = Math.max(0, Math.min(1, (this.#climate.wind - 6) / 12));
    for (const f of this.#ground.flags) { f.wave.value = f.beat; f.beat += dt * (1.6 + m.joy[f.side] * 5 + gale * 7); f.cloth.rotation.z = Math.sin(f.beat) * (0.22 + m.joy[f.side] * 0.4) * (1 - gale * 0.5) - gale * 0.25; f.cloth.scale.x = 0.9 + Math.sin(f.beat * 2.3) * 0.1; }
  }
  #show({ a, b, before, after, later, taps: touch, touches, u, pace, cuts }: { taps?: { steps: number; foot: 'L' | 'R' } | undefined; touches?: Touch[]; a: Int16Array; b: Int16Array; before: Int16Array; after: Int16Array; later?: Int16Array | undefined; u: number; pace: number; cuts: number }, dt: number, moment: boolean, again?: Again, out?: { scene: Part | Closing; t: number; /** the ending, not the walk-out */ ends: boolean; by: Pageant; /** one number for each camera */ take: number; shot?: Shot }): void {
    // a cut to a replay, to its other side, back, or from a celebration to the kick-off: nobody glides there
    this.#arrows.show(again && this.#story, (a[47]! + (b[47]! - a[47]!) * u) / 4);
    const scene = again?.angle ?? (out?.shot ? out.take : /* behind the line-ups: the pitch is there at once when they go */ out?.scene === 'home' || out?.scene === 'away' ? 9 : -1 - cuts), cut = scene !== this.#cut;
    if (cut) { this.#cut = scene; this.#at = undefined; for (const p of this.#pose) Object.assign(p, still()); this.#glide.fill(0); for (const p of this.#actors) { p.vx = p.vy = p.lean = 0; } this.#ref.cut(); this.#men.cut(this.#small ? 1 : 0); }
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
    const hurry = this.slow ?? (again ? 1 : Math.max(0.4, Math.min(3.6, this.#pace / 6.8))), T = dt * hurry;
    const curve = (i: number) => { const p1 = a[i]!, p2 = b[i]!; if (Math.abs(p2 - p1) > 400) return to(i); const m1 = Math.abs(p1 - before[i]!) > 400 ? p2 - p1 : (p2 - before[i]!) / 2, m2 = Math.abs(after[i]! - p2) > 400 ? p2 - p1 : (after[i]! - p1) / 2, v = u * u, w = v * u; return ((2 * w - 3 * v + 1) * p1 + (w - 2 * v + u) * m1 + (3 * v - 2 * w) * p2 + (w - v) * m2) / 100; };
    // a swing that began in the frame before
    const kicks = a[FRAME.kick] ? a : b, kicker = kicks[FRAME.kick]! - 1, angle = kicks[FRAME.kick + 1]! / 100, swing = a[FRAME.kick] ? a[FRAME.kick + 2]! / 100 + u : -1;
    // where the ball will be struck, and who takes it in the next two steps
    // seen from him, so that it stays with him on the way there
    const drawn = (f: Int16Array, i: number) => new Vector3(at[i * 2]! - 52.5 + ((f[44]! - f[i * 2]!) / 100) * size, ballHeight(f[46]! / 100) + BALL * (size - 1), at[i * 2 + 1]! - 34 + ((f[45]! - f[i * 2 + 1]!) / 100) * size), hits = [a, b, after].find((f) => f[FRAME.kick] === kicker + 1 && f[FRAME.kick + 2] === SWING.strike * 100), far = kicks[FRAME.touch]! / 10, goes = { ...((kicks[FRAME.clean]! & 3) && { clean: (kicks[FRAME.clean]! & 3) - 2 }), ...(far && { far: Math.abs(far), high: far < 0 }), ...(kicks[FRAME.foot] && { foot: kicks[FRAME.foot]! > 0 ? 'R' as const : 'L' as const, ...(Math.abs(kicks[FRAME.foot]!) === 2 && { curl: true }), ...(Math.abs(kicks[FRAME.foot]!) > 2 && { way: STRIKES[Math.abs(kicks[FRAME.foot]!) - 1]! }) }) };
    const taker = a[48]! < 0 ? (b[48]! >= 0 ? b : after[48]! >= 0 ? after : undefined) : undefined, takes = taker && !quick ? (taker === b ? 1 : 2) - u : undefined, meets = (a[FRAME.touch + 1] || b[FRAME.touch + 1])!, save = meets ? { high: ballHeight((Math.abs(meets) - 1) / 100), holds: meets > 0 } : undefined;
    // the screen's z is the pitch's y, so a turn to the left is one to the right here
    const tf = a[FRAME.trick] ? a : b, tricky = quick ? -1 : tf[FRAME.trick]! - 1, trick = tricky < 0 ? undefined : { kind: TRICKS[tf[FRAME.trick + 1]! - 1]!, turn: -tf[FRAME.trick + 2]! / 100, t: tf[FRAME.trick + 3]! / 100 + u - (tf === a ? 0 : 1) };
    // a foul, from the moment he goes in on him
    const ff = a[FRAME.foul] ? a : b, clash = quick || !ff[FRAME.foul] ? undefined : { by: ff[FRAME.foul]! - 1, on: ff[FRAME.foul + 1]! - 1, kind: FOULS[ff[FRAME.foul + 2]! - 1]!, t: ff[FRAME.foul + 3]! / 100 + u - (ff === a ? 0 : 1), hard: (ff[FRAME.foul + 4]! & 1) > 0, stays: (ff[FRAME.foul + 4]! & 2) > 0 };
    // how well it comes off, as the match says: the movement is picked to look like it
    const received = taker ? ((taker[FRAME.clean]! >> 2) & 3) - 2 : -2, atBack = taker ? BACKS[(taker[FRAME.clean]! >> 11) - 1] : undefined, goesFor = ((a[FRAME.clean]! >> 4) & 127 ? a : b)[FRAME.clean]! >> 4 & 127;
    const taps = quick ? undefined : touch, runner = a[48]! >= 0 ? a[48]! : b[48]!;
    // the ball is won from an opponent's feet, in the step before this one or in this one: `won` in ballpath.ts
    const wins = quick ? undefined : ([[before, a, -u], [a, b, 1 - u]] as const).flatMap(([from, till, steps]) => { const l = from[48]!, w = till[48]!, near = (i: number) => Math.hypot(till[i * 2]! - till[44]!, till[i * 2 + 1]! - till[45]!); return l >= 0 && w >= 0 && l < 11 !== w < 11 && steps > -0.6 && till[46]! < 40 && near(w) < 140 && near(l) < 260 ? [{ i: w, steps, x: till[44]! / 100 - 52.5, z: till[45]! / 100 - 34 }] : []; }).at(-1);
    /* metres a second as motion.ts counts them */ const speed = (i: number, from: Int16Array, till: Int16Array, steps: number) => ({ vx: ((till[i]! - from[i]!) * 0.068) / steps, vz: ((till[i + 1]! - from[i + 1]!) * 0.068) / steps }), soon = (i: number) => { if (!later) return undefined; const one = speed(i, b, after, 1), then = speed(i, after, later, 2); return Math.hypot(one.vx, one.vz) > 20 || Math.hypot(then.vx, then.vz) > 20 ? undefined : { ...then, soon: one, steps: 1.4 - u }; };
    for (let i = 0; i < 22; i++) {
      const p = this.#actors[i]!, x0 = at[i * 2]!, y0 = at[i * 2 + 1]!, jumps = !mean && Math.abs(to(i * 2) - x0) + Math.abs(to(i * 2 + 1) - y0) > 45;
      // a man on the ground stays where he fell until he is up
      const was = this.#pose[i]!, /* a slide begins before he gets there */ stops = was.code === SLIDES ? 0.5 : 0.35, down = !jumps && !mean && i !== diver && LYING.has(was.code) && was.since > stops, wx = mean ? mean[i * 2]! : curve(i * 2), wy = mean ? mean[i * 2 + 1]! : curve(i * 2 + 1);
      // sent off: he waits for the card and then walks to the side by himself
      const leaves = p.shown && this.#leaves.has(i); if (leaves && (again || y0 < -3)) { p.shown = false; this.#leaves.delete(i); }
      if (leaves) { if (!down && !this.still && !this.#ref.books(i)) at[i * 2 + 1] = y0 - 4.2 * dt * hurry; }
      else if (down && !Number.isNaN(was.wx)) {
        // he slides to a stop, and drifts to where the match has him
        const e = Math.min(1, (was.since - stops) / 0.3), go = 1 - e * e * (3 - 2 * e), k = (1 - go) * (1 - Math.exp(-dt * 1.1));
        at[i * 2] = x0 + (wx - was.wx) * go + (wx - x0) * k; at[i * 2 + 1] = y0 + (wy - was.wy) * go + (wy - y0) * k; was.lay = true;
      } else {
        // up again: he catches up with the match in a few steps, and is not simply there
        if (was.lay) { was.lay = false; was.ox = x0 - was.wx; was.oy = y0 - was.wy; was.left = was.of = Math.min(1.4, 0.45 + Math.hypot(was.ox, was.oy) * 0.3); }
        if (jumps || mean) was.left = 0; else was.left = Math.max(0, was.left - dt);
        const e = was.left / was.of, off = e * e * (3 - 2 * e); at[i * 2] = wx + was.ox * off; at[i * 2 + 1] = wy + was.oy * off;
      }
      was.wx = wx; was.wy = wy;
      const vx = jumps ? 0 : (at[i * 2]! - x0) / dt / hurry, vy = jumps ? 0 : (at[i * 2 + 1]! - y0) / dt / hurry, v = Math.hypot(vx, vy), X = at[i * 2]! - 52.5, Z = at[i * 2 + 1]! - 34, own = (a[49 + (i >> 1)]! >> (i % 2 ? 8 : 0)) & 255, code = quick ? 0 : own;
      if (!p.shown || out && (out.by.hidden(out.scene, { x: X, z: Z }) || (out.ends && !!this.#end?.show.gone(i, out.scene as Closing)))) { this.#men.hide(i, this.#small ? 1 : 0); continue; }
      p.beat += T * Math.min(3.4, v * 0.3);
      const soft = Math.min(1, dt * 9), ax = vx - p.vx;
      p.vx += ax * soft; p.vy += (vy - p.vy) * soft;
      const sv = cut || jumps ? v : Math.hypot(p.vx, p.vy);
      if (was.code !== code) { was.code = code; was.since = 0; } else was.since += T;
      const pose: PoseName = code ? POSES[code - 1]! : sv < 0.7 || (this.still && !this.#small && !out?.ends) ? 'stand' : sv < 2.6 ? 'walk' : 'run', lasts = LASTS[pose];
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
      const pair = this.near, clear = pair ? i !== pair.by && i !== pair.on && Math.hypot(X - this.#eye.position.x, Z - this.#eye.position.z) < NEAR.far + 0.4 : again?.angle === 1 && i !== kicker && i !== a[48], /* not while a jump begins or ends: then everybody changes his way at once */ on = !quick && pace < 13 && !this.still && star < 0 ? soon(i * 2) : undefined;
      const look = quick || out ? undefined : target([[a, 0], [b, 1], [after, 2], [later, 4]], i, u);
      const g_ = ((a[FRAME.glance + (i >> 3)]! >> ((i & 7) * 2)) & 3); const eyes = out && out.by.eyes(i, out.scene, { x: X, z: Z }); const up = out?.ends && this.#trophies ? this.#end!.show.up(out.scene as Closing, { x: X, z: Z }) : 0, reach = out?.ends && this.#trophies ? this.#onCup(i, out.scene as Closing, out.t, size) : undefined; this.#men.draw(i, p, { ...(up && { up }), ...(out?.ends && this.#trophies && this.#end!.show.part(out.scene as Closing) && { posed: true }), ...(reach && { reach }), ...(out?.ends && this.#end!.show.sits(i, out.scene as Closing) && { sits: true }), ...(eyes && { eyes }), ...(g_ && !out && { glance: g_ === 1 ? 1 : -1 }), ...(look !== undefined && { target: look }), x: X, z: Z, vx: p.vx, vz: p.vy, ax, size, dt: T, close: moment, pose, since: was.since, step, clear, ...(on && { next: on }), ...(strikes && { strike: { swing, angle, ...goes, ...(hits && { ball: drawn(hits, i) }) } }), ...(early && !strikes && { windup: { swing, angle, ...goes } }), ...(save && pose === 'catch' && { save }), ...(takes !== undefined && taker![48] === i && { takes: { steps: takes, ball: drawn(taker!, i), ...(atBack && { back: atBack }), ...(received > -2 && { clean: received }) } }), ...(goesFor && !quick && (goesFor >> 2) - 1 === i && { tackles: (goesFor & 3) - 2 }), ...(trick && i === tricky && { trick }), ...(clash && (i === clash.by || i === clash.on) && { foul: { does: i === clash.by, other: i === clash.by ? clash.on : clash.by, kind: clash.kind, t: clash.t, hard: clash.hard, stays: clash.stays } }), ...(wins?.i === i && { wins }), ...(taps && i === runner && { taps: taps.steps, tapFoot: taps.foot, ...(touches && { touches: touches.map((o) => ({ steps: o.steps, foot: o.foot, x: o.x - 52.5, z: o.y - 34 })) }) }), ...(i === diver && { dive: { q: stage, aim } }) }, this.#eye, this.#small ? 1 : 0);
    }
    // the referee shows what was decided. A decision is in the frames for a second, so that none is missed
    const ref = this.#ref, ruled = quick ? 0 : a[FRAME.call]! && a[FRAME.call]! * 100 + a[FRAME.call + 1]!;
    if (ruled !== this.#ruled && !this.#small) {
      this.#ruled = ruled; const him = a[FRAME.call + 1]! - 1;
      if (ruled) { const where = { x: at[him * 2]! - 52.5, z: at[him * 2 + 1]! - 34 }, ahead = (him < 11) !== this.turned ? 1 : -1; switch (CALLS[a[FRAME.call]! - 1]) { case 'penalty': ref.penalty(where, ahead); break; case 'advantage': ref.advantage(ahead); break; default: ref.foul(where, ahead); } }
    }
    const kicked = a[FRAME.kick] && a[FRAME.kick + 2]! < 0 ? kicker : -1; if (kicked !== this.#kicks && !this.#small) { this.#kicks = kicked; if (kicked >= 0 && !quick) ref.goalKick(at[kicked * 2]! > 52.5 ? 1 : -1); }
    // jackets, children and the referee's ball from the tunnel to the handshakes; all gone when the camera turns to the men jogging to their places
    this.#men.walk?.(!out || out.ends || out.scene === 'places' || out.scene === 'wait' ? undefined : out.scene === 'out' ? 'walk' : out.scene === 'shake' ? 'line' : 'cards');
    const leads = out && out.scene !== 'wait' ? out.by.referee(out.scene, out.t) : undefined;
    const lifting = out?.ends && this.#trophies ? this.#end!.show.part(out.scene as Closing) : undefined; if (lifting) this.#presenter();
    if (leads) {
      const d = ref.leads(T, leads.x, leads.z, out!.by.eyes(REFEREE, out!.scene, leads)), near = lifting === 'medals' ? atHost(this.#end!.show.order.filter((o) => o <= 10).length / 2, out!.t, this.#end!.show.side) : undefined;
      // both hands to the neck of the man before him
      if (near) { const hand = (s: 1 | -1): Reach => ({ at: [near.x + s * 0.11, 1.5, near.z - 0.17], elbow: [s, -0.6, -0.2] }); d.reach = { L: hand(1), R: hand(-1) }; }
      this.#men.draw(REFEREE, ref.actor, lifting ? { ...d, posed: true } : d, this.#eye, 0);
    }
    else this.#men.draw(REFEREE, ref.actor, ref.step(T, hurry, { x: at[44]! - 52.5, z: at[45]! - 34 }, (i) => (this.#actors[i]!.shown ? { x: at[i * 2]! - 52.5, z: at[i * 2 + 1]! - 34 } : undefined)), this.#eye, this.#small ? 1 : 0);
    // the ball flies as the server says
    ballAt(a, b, u, S, after);
    // nothing here may tie it to a man: between two touches it rolls by itself, and he runs after it
    const x0 = this.#ball.position.x, z0 = this.#ball.position.z;
    if (mean) { S.x = mean[44]!; S.y = mean[45]!; S.z = 0; }
    at[44] = S.x; at[45] = S.y; at[46] = S.z;
    if (this.plan && !again && !out) this.#plan.show(this.plan, this.#own, at, (i) => this.#actors[i]!.shown, a[48]!, dt, this.turned); else this.#plan.hide();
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
    const pair = this.near;
    if (pair) {
      const [dx, dz] = pair.way, s = dx > 0 ? 1 : -1, /* afterwards it stays with the man who is fouled */ w = clash ? 0.5 + 0.35 * Math.max(0, Math.min(1, (clash.t - 1) / 3)) : 0.85, x = at[pair.by * 2]! * (1 - w) + at[pair.on * 2]! * w - 52.5, z = at[pair.by * 2 + 1]! * (1 - w) + at[pair.on * 2 + 1]! * w - 34;
      R.set(x, 0.85, z); this.#look.lerp(R, cut ? 1 : 1 - Math.exp(-dt * 5)); this.#eye.position.set(this.#look.x - dz * s * NEAR.far, NEAR.high, this.#look.z + dx * s * NEAR.far); this.#eye.fov = NEAR.fov * narrow; this.#eye.updateProjectionMatrix(); this.#eye.lookAt(this.#look);
    } else if (!again && !out?.shot) {
      const g = this.#glide, w = 1 - Math.exp(-Math.max(14, (4 * c) / dt) * dt), move = (i: number, from: number, to: number) => from + (g[i]! += (((to - from) * c) / dt - g[i]!) * w) * dt, p = this.#eye.position, l = this.#look;
      p.set(move(0, p.x, ex!), move(1, p.y, ey!), move(2, p.z, ez!)); l.set(move(3, l.x, lx!), move(4, l.y, ly!), move(5, l.z, lz!)); this.#eye.fov = move(6, this.#eye.fov, fov! * wide); this.#eye.updateProjectionMatrix(); this.#eye.lookAt(l);
    }
    if (out?.shot) { const { eye, look, fov } = out.shot; this.#ground.south(false); this.#eye.position.set(...eye); this.#look.set(...look); this.#eye.fov = fov * Math.max(1, 1.5 / this.#eye.aspect); this.#eye.updateProjectionMatrix(); this.#eye.lookAt(this.#look); }
    else if (again) {
      // first from behind the net, then from behind the man who shoots
      const g = again.goal[44]! > 5250 ? 1 : -1, sx = again.strike[44]! / 100 - 52.5, sz = again.strike[45]! / 100 - 34, d = Math.hypot(g * 52.5 - sx, sz) || 1;
      // with the move on the grass the first look is from above, on all of it: from behind the net the arrows would lie too flat to be read
      const over = again.angle === 0 && this.#story;
      if (over) { if (cut || this.#told !== over) { this.#told = over; this.#above = overlook(over, g, 30 * wide, this.#eye.aspect); this.#look.copy(this.#above.look); } V.copy(this.#above!.eye); R.copy(this.#above!.look); }
      else if (again.angle === 0) { V.set(g * 57, 1.9, sz * 0.15); R.set(g * 40, 1.1, bz * 0.5 + sz * 0.2); } else { V.set(sx - ((g * 52.5 - sx) / d) * 10, 3.4, Math.min(40, sz + (sz / d) * 10 + 1.5)); R.set(g * 52.5, 1, bz * 0.3); }
      this.#ground.south(!over); this.#eye.position.copy(V); this.#look.lerp(R, cut ? 1 : 1 - Math.exp(-dt * 7.5)); this.#eye.fov = (again.angle || over ? 30 : 40) * wide; this.#eye.updateProjectionMatrix(); this.#eye.lookAt(this.#look);
    } else if (cut && !pair) { this.#ground.south(false); this.#eye.position.set(ex!, ey!, ez!); this.#look.set(lx!, ly!, lz!); this.#eye.fov = fov! * wide; this.#eye.updateProjectionMatrix(); this.#eye.lookAt(this.#look); }
    if (lifting && this.#host) this.#company(lifting, out!.t, T);
    this.#men.finish(this.#ball.position, quick ? -1 : a[48]!, this.#eye, T, this.#small ? 1 : 0, (this.#small ? this.corner!.clientHeight : this.#box.clientHeight) * this.#ratio, star);

    if (out?.ends && this.#trophies) this.#present(out.t, out.scene as Closing, dt);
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
      R.multiplyScalar(1.1).add(Q3.set(a.vx * 1.05 + c.wind * 0.04 * Math.cos(this.#climate.blows), 0.25, a.vy * 1.05 + c.wind * 0.04 * Math.sin(this.#climate.blows))); this.#puffs.add(V, R, 0.75, [0.1, 0.42], this.#mist, 0.26 * cold, 0);
    });
  }
  #breath = Float32Array.from({ length: 22 }, (_, i) => (i * 0.37) % 1);
  end(): void { if (this.#hears && cued.to === this.#hears) cued.to = undefined; if (this.#booth) saidBefore.set(this.#booth.said); this.#sound?.end();
    this.#over = true; cancelAnimationFrame(this.#raf); this.#resize.disconnect();
    this.#men.end(); this.#scene.remove(this.#men.group); this.#arrows.end(); this.#scene.remove(this.#arrows.group);
    this.#scene.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of [m.material].flat().filter(Boolean) as Material[]) { (x as MeshBasicMaterial).map?.dispose(); x.dispose(); } });
    this.#leather[0].dispose(); this.#leather[1]?.dispose(); this.#skin?.dispose(); this.#sky.end(); this.#gl.dispose();
    // or the browser keeps this match on the graphics card until it finds time to look, and after an evening there are many
    this.#gl.forceContextLoss(); this.#gl.domElement.remove();
  }
}
/** the camera beside two men, in metres and degrees */
const NEAR = { far: 6.6, high: 1.5, fov: 30 };
const SLIDES = POSES.indexOf('slide') + 1, LYING = new Set((['slide', 'injured', 'trip'] as const).map((p) => POSES.indexOf(p) + 1));
const ease1 = (from: number, to: number, w: number) => from + (to - from) * Math.min(1, w);
/** steps a second from which on the match is on its way to another passage. At 4× a passage runs at 22. */
const LEAP = 30;
/** drawn men have no hands to turn a ball: it is still while a keeper holds it */
const STILL = { w: 1, turn: new Quaternion() };
const V = new Vector3(), R = new Vector3(), S = { x: 0, y: 0, z: 0 }, F = { x: 52.5, y: 34, z: 0 }, Q = new Quaternion(), Q3 = new Vector3(), WHITE = new Color('#fff');
