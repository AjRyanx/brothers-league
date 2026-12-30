import { sit } from './sit.ts';
import { bossFiles } from './men-files.ts';
import { medal, type Prize } from './trophy.ts';
/** 3D players in the match, with real shadows and the light that goes with them. The other way to draw them is flat.ts. */
import { gloved } from './gloves.ts';
import { shod } from './boots-real.ts';
import { gear } from './gear.ts';
import { BoxGeometry, type BufferGeometry, Color, DirectionalLight, Frustum, Group, Matrix4, Mesh, MeshStandardMaterial, NoToneMapping, PCFShadowMap, type PerspectiveCamera, PMREMGenerator, Quaternion, Scene, Sphere, type Texture, Vector3, type WebGLRenderer } from 'three';
import { type Kit, SIZES } from '@bl/art';
import { Cloth } from './cloth.ts';
import { COAT } from './jacket.ts';
import { carries, child, escort, gives, HEAD, young, type Procession, sideOf } from './escort.ts';
import { type Outfit, outfit } from './outfits.ts';
import type { Actor, Dressed, Drawn, Figures, Guest } from './figures.ts';
import { Lens, TONES } from './lens.ts';
import { CASTS, type Level, Man, Wardrobe } from './man.ts';
import type { Files } from './men-files.ts';
import { type Held, Library, Mover } from './motion.ts';
import { grow, recipe } from './people.ts';
import { type Body, inside, PARTS, Room } from './room.ts';
import { REFEREE } from './referee.ts';
import type { Grip } from './spin.ts';
import type { Sky } from './sky.ts';
import { Shade } from './shade.ts';
import type { Light } from './sun.ts';
import type { Turf } from './turf.ts';

/** what goes on a shirt */
const surname = (n: string): string => n.split(' ').slice(1).join(' ') || n;
/** half of what the sun's shadow covers, in metres. It only changes in steps, or its edges would swim. */
const COVERS = [7, 11, 17, 26, 40, 62], SHADOW = 2048;
const LAMP = new Color('#fff8ec');
interface Place { /** his club's kit */ kit?: Kit | undefined; man: Man | undefined; id: number; movers: [Mover, Mover]; cloths: [Cloth, Cloth]; now: Drawn | undefined; shown: boolean }
interface View { ball: Vector3; speed: number; fresh: boolean; /** who had the ball, and who lost it to an opponent how many seconds ago */ owner: number; lost: number; ago: number }

export class Men implements Figures {
  readonly group = new Group();
  /** how much simpler the men are than they could be, on a slow computer */
  #less = 0; #warm = false; #gl: WebGLRenderer; #scene: Scene; #sky: Sky; #field: Mesh; #turf: Turf; #places: Place[]; #wardrobe: Wardrobe; #lens = new Lens(); #key = new DirectionalLight('#fff', 1); #rim = new DirectionalLight('#e6efff', 0); #from = new Vector3(0, 1, 0); #env: Texture | undefined; #pm: PMREMGenerator; #lit = ''; #views: [View, View] = [0, 1].map(() => ({ ball: new Vector3(), speed: 0, fresh: true, owner: -1, lost: -1, ago: 9 })) as [View, View]; #sight = new Frustum(); #cover = 3; #shade: Shade;
  constructor(gl: WebGLRenderer, scene: Scene, sky: Sky, field: Mesh, turf: Turf, files: Files, casts: readonly BufferGeometry[] = []) {
    this.#gl = gl; this.#scene = scene; this.#sky = sky; this.#field = field; this.#turf = turf; this.#wardrobe = new Wardrobe(files); this.#pm = new PMREMGenerator(gl);
    const lib = (this.#lib = new Library(files)); this.#places = Array.from({ length: REFEREE + 1 }, (_, i) => ({ man: undefined, id: 0, movers: [new Mover(lib, i), new Mover(lib, i)], cloths: [new Cloth(), new Cloth()], now: undefined, shown: false }));
    gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.toneMapping = TONES;
    const k = this.#key; k.castShadow = true; k.shadow.mapSize.set(SHADOW, SHADOW); k.shadow.bias = -0.0004; k.shadow.camera.near = 1; k.shadow.camera.far = 220; k.shadow.camera.layers.enable(CASTS);
    this.#rim.position.set(40, 45, -50); this.#shade = new Shade(casts, SHADOW); /* the big shadow has to be the second */ this.group.add(k, k.target, this.#shade.group, this.#rim);
    field.receiveShadow = true; turf.blades(true);
  }
  light(l: Light): void {
    const { sun, lamps, air, dome } = this.#sky.lights, night = l.lamps, day = sun.intensity * 1.12, lit = lamps.intensity * 1.15, k = this.#key;
    // the stronger of sun and floodlights throws the shadows, the other one only shines
    if (day >= lit) { k.color.copy(sun.color); k.intensity = day; this.#from.copy(sun.position).normalize(); sun.intensity = 0; } else { k.color.copy(lamps.color); k.intensity = lit; this.#from.set(-30, 62, 46).normalize(); lamps.intensity = 0; }
    // the floodlights come from all sides, so the stands only stand in the sun's way
    this.#shade.aim(this.#from, day >= lit ? 0.92 * Math.min(1, (day - lit) / (0.4 * day + 1e-6)) : 0); k.shadow.intensity = 1 - 0.3 * night;
    air.intensity *= 0.78 - 0.32 * night; air.color.lerp(LAMP, 0.7 * night); k.color.lerp(LAMP, night * (day >= lit ? 0 : 0.8)); this.#rim.intensity = 1.8 * night; this.#gl.toneMappingExposure = 1.12 + 0.06 * night; this.#scene.environmentIntensity = 0.42 + 1.1 * night;
    // the sky as it is seen in skin, boots and cloth. It changes slowly, so not every time.
    const now = `${Math.round(night * 6)}/${Math.round(l.from[1] / 12)}/${Math.round(l.power * 3)}`;
    if (now === this.#lit) return;
    this.#lit = now; const small = new Scene(); small.add(dome.clone()); const next = this.#sky.plain(() => this.#pm.fromScene(small, 0.02, 1, 900).texture); this.#env?.dispose(); this.#env = next; this.#scene.environment = next;
  }
  dress(i: number, p: Dressed, keeper: boolean): void {
    const q = this.#places[i]!, w = this.#wardrobe, kit = p.clothes;
    q.man?.end(); q.id = p.id; q.kit = p.coat;
    const r = recipe(p, keeper, w.files); const jacket = w.files.parts.top && p.coat ? this.#jacket(p.coat) : undefined;
    q.man = new Man(w, grow(keeper ? gloved(shod(w.files, p.id), p.id) : shod(w.files, i === REFEREE ? -1 : p.id), r, keeper, ['shirt', 'shorts', 'socks', 'boots', ...(jacket ? COAT : [])]), w.skins(r), { ...jacket, shirt: w.shirt(p.id, kit, surname(p.name ?? ''), p.number ?? 0, this.#captains.includes(p.id)), ...w.kit(kit, p.number ?? 0), boots: w.bootsFor(i === REFEREE ? -1 : p.id), ...(keeper && { gloves: w.gloves(kit, p.id) }) });
    if (i === REFEREE) gear(q.man, w.files.order); q.man.among(); q.man.coat(!!this.#walk || (i === REFEREE && !!p.coat));
    this.group.add(q.man.group); q.man.group.visible = false;
    for (const m of [...q.movers, ...q.cloths]) m.cut();
  }
  medal(i: number, on: boolean, prize: Prize, second = false): void {
    const q = this.#places[i]!; if (!q.man) return; let m = this.#medals.get(q.man);
    if (!m && !on) return; if (!m) this.#medals.set(q.man, (m = medal(q.man, this.#wardrobe.files.order, prize, undefined, second))); m.visible = on;
  }
  #medals = new WeakMap<Man, Group>();
  /** whether the rest of the club wear theirs yet */
  medals = true; #hung = new WeakMap<Man, Group>();
  /** the rest of the club and its manager, at the cup lift */
  #guests: readonly Guest[] | undefined; #company: ({ man: Man; mover: Mover; cloth: Cloth; since: number; pose: string; end: () => void } | undefined)[] = []; #put: readonly (Drawn | undefined)[] = []; #prize: Prize = 'cup'; #boss: { files: Files; w: Wardrobe } | undefined; #asked = false;
  others(who: readonly Guest[] | undefined, at: readonly (Drawn | undefined)[] = [], prize: Prize = 'cup'): void {
    if (who !== this.#guests) { for (const c of this.#company) c?.end(); this.#company = []; this.#guests = who; }
    this.#put = at; this.#prize = prize;
  }
  #gather(): void {
    let left = 2;
    for (const [i, guest] of (this.#guests ?? []).entries()) {
      if (this.#company[i] || !left) continue;
      const { p, keeper, tie } = guest;
      // the manager's clothes are in files of their own
      if (tie && !this.#boss) { if (!this.#asked) { this.#asked = true; void bossFiles().then((files) => { this.#boss = { files, w: new Wardrobe(files) }; }).catch((e: unknown) => console.warn('the manager could not be dressed', e)); } continue; }
      left--;
      const w = tie ? this.#boss!.w : this.#wardrobe, r = recipe(p, keeper, w.files), skins = w.skins(r); let man: Man, worn: Outfit | undefined;
      if (tie) { worn = outfit(w.files, p.look.wear ?? { is: 'suit', c: p.id % 4 }, tie); man = new Man(w, grow(w.files, r, false, [...worn.parts, 'boots']), skins, worn.clothes); }
      else man = new Man(w, grow(keeper ? gloved(shod(w.files, p.id), p.id) : shod(w.files, p.id), r, keeper), skins, { shirt: w.shirt(p.id, p.clothes, surname(p.name ?? ''), p.number ?? 0), ...w.kit(p.clothes, p.number ?? 0), boots: w.bootsFor(p.id), ...(keeper && { gloves: w.gloves(p.clothes, p.id) }) });
      man.among(); man.group.visible = false; this.group.add(man.group); this.#hung.set(man, medal(man, w.files.order, this.#prize, worn?.parts));
      this.#company[i] = { man, mover: new Mover(this.#lib, i + 40), cloth: new Cloth(), since: 0, pose: '', end: () => { man.end(); worn?.end(); } };
    }
  }
  #crowd(eye: PerspectiveCamera, dt: number, points: number): void {
    if (!this.#guests) return; this.#gather();
    for (const [i, c] of this.#company.entries()) {
      if (!c) continue;
      const d = this.#put[i], g = c.man.group;
      if (!d) { g.visible = false; c.mover.cut(); c.cloth.cut(); continue; }
      const hung = this.#hung.get(c.man); if (hung) hung.visible = this.medals;
      S.center.set(d.x, 1.5, d.z); S.radius = 3;
      if (!this.#sight.intersectsSphere(S)) { g.visible = false; c.mover.cut(); continue; }
      const tall = (points * SIZES.man) / (2 * S.center.distanceTo(eye.position) * Math.tan((eye.fov * Math.PI) / 360)); g.visible = true; /* the manager's clothes come in the fine size only */ c.man.level(this.#guests[i]!.tie ? 0 : Math.min(2, (tall > 260 ? 0 : tall > 74 ? 1 : 2) + this.#less) as Level);
      if (c.pose !== d.pose) { c.pose = d.pose; c.since = 0; } else c.since += dt;
      c.mover.step(c.man, { x: d.x, z: d.z, vx: d.vx, vz: d.vz, size: 1, dt, pose: d.pose, since: c.since, ball: new Vector3(d.x, 1.6, d.z + 25), ballSpeed: 0, owns: false, keeper: false, still: true, calm: true, who: i + 40, detail: tall > 200 ? 0 : 1 });
      if (d.up) { g.position.y += d.up; g.updateMatrixWorld(true); }
      c.cloth.step(c.man, dt, tall < 60, tall < 110);
    }
  }
  #walk: Procession | undefined; #lib!: Library; #kids: ({ man: Man; mover: Mover; cloth: Cloth } | undefined)[] = [];
  walk(how: Procession | undefined): void {
    if (how === this.#walk) return; const was = this.#walk; this.#walk = how;
    for (const q of this.#places) q.man?.coat(!!how);
    // the children leave the pitch, and nobody needs them again
    if (was && !how) { for (const k of this.#kids) k?.man.end(); this.#kids = []; }
    if (how === 'cards') for (const k of this.#kids) if (k) { k.man.group.visible = false; k.mover.cut(); }
  }
  /** a few in every picture, or the first of the walk would stand still while they are made */
  #born(): void {
    let left = 4;
    for (let i = 0; i < REFEREE && left; i++) {
      const q = this.#places[i]!; if (this.#kids[i] || !q.kit) continue; left--;
      const p = escort(i, q.kit, this.#places[i < 11 ? 0 : 11]!.id), w = this.#wardrobe, r = young(recipe(p, false, w.files)), man = new Man(w, grow(shod(w.files, -1), r), w.skins(r), { shirt: w.shirt(p.id, p.clothes, '', 0), ...w.kit(p.clothes, 0), boots: w.bootsFor(-1) });
      man.among(); man.level(1); man.group.visible = false; this.group.add(man.group); this.#kids[i] = { man, mover: new Mover(this.#lib, i), cloth: new Cloth() };
    }
  }
  #escorts(eye: PerspectiveCamera, dt: number, points: number): void {
    const how = this.#walk; if (how !== 'walk' && how !== 'line') return; this.#born();
    for (const [i, k] of this.#kids.entries()) {
      if (!k) continue;
      const q = this.#places[i]!, g = k.man.group;
      if (!q.now || !q.man) { g.visible = false; k.mover.cut(); continue; }
      const d = child(q.now, i, how, this.#captains.includes(q.id)); S.center.set(d.x, 1, d.z); S.radius = 3;
      if (!this.#sight.intersectsSphere(S)) { g.visible = false; k.mover.cut(); continue; }
      const tall = (points * SIZES.man * d.size) / (2 * S.center.distanceTo(eye.position) * Math.tan((eye.fov * Math.PI) / 360)); g.visible = true; k.man.level(Math.min(2, (tall > 200 ? 0 : tall > 60 ? 1 : 2) + this.#less) as Level);
      // hand in hand: his arm is as long as it is, so the child takes it where it is
      const holds = d.reach?.[sideOf(i) > 0 ? 'R' : 'L']; if (holds) { const w = new Vector3().setFromMatrixPosition(q.man.bone(sideOf(i) > 0 ? 'wrist.L' : 'wrist.R').matrixWorld); holds.at = [w.x + sideOf(i) * 0.045 * q.now.size, w.y - 0.02 * q.now.size, w.z]; }
      k.mover.step(k.man, { x: d.x, z: d.z, vx: d.vx, vz: d.vz, size: d.size, dt, pose: d.pose, since: q.now.since, ball: new Vector3(d.x + sideOf(i) * 0.01, 1.2, d.z + 20), ballSpeed: 0, owns: false, keeper: false, still: true, calm: true, who: 900_100 + i, detail: tall > 200 ? 0 : 1, ...(d.reach && { reach: d.reach }) });
      k.man.bone('head').scale.setScalar(HEAD); k.cloth.step(k.man, dt, true);
    }
  }
  #jackets = new Map<string, Outfit>();
  /** one for each club, shared by its men */
  #jacket(k: Kit): Outfit['clothes'] {
    const key = JSON.stringify(k); let o = this.#jackets.get(key); if (!o) this.#jackets.set(key, (o = outfit(this.#wardrobe.files, { is: 'tracksuit', c: 0 }, [k.shirt, k.second], k)));
    return { top: o.clothes.top!, collar: o.clothes.collar! };
  }
    #captains: readonly number[] = [];
  captains(ids: readonly number[]): void { this.#captains = ids; this.#wardrobe.captains(ids); }
  /** yellow or red, in the hand he holds up */
  readonly #card = new Mesh(new BoxGeometry(0.075, 0.105, 0.004), new MeshStandardMaterial({ roughness: 0.6 }));
  draw(i: number, _: Actor, d: Drawn): void { this.#places[i]!.now = d; }
  hide(i: number, lens: 0 | 1): void { const q = this.#places[i]!; q.now = undefined; q.movers[lens].cut(); if (q.man) q.man.group.visible = false; }
  cut(lens: 0 | 1): void { this.#views[lens].fresh = true; this.#rooms[lens].cut(); for (const q of this.#places) { q.movers[lens].cut(); q.cloths[lens].cut(); } }
  /** Everybody takes his pose, once it is known where ball and camera are. The ball may be moved a little: into the hands that hold it, or to the foot that does a trick with it. */
  /** how far a trick had the ball from its way in the last picture, and whose trick it is */ #off = new Vector3(); #tricks = -1;
  grip: Grip | undefined; #grip: Grip = { w: 0, turn: new Quaternion() }; /** the referee's hands, with the ball before the kick-off */ #carried: Grip = { w: 1, turn: new Quaternion() };
  finish(ball: Vector3, owner: number, eye: PerspectiveCamera, dt: number, lens: 0 | 1, points: number, star = -1): void {
    const v = this.#views[lens], old = v.ball, way = Math.hypot(ball.x - old.x, ball.z - old.z); v.speed = v.fresh || way > 8 ? 0 : v.speed + (way / Math.max(dt, 1e-3) - v.speed) * Math.min(1, dt * 15); v.fresh = false; old.copy(ball);
    v.ago += dt; if (owner >= 0 && owner !== v.owner) { const a = this.#places[v.owner]?.now, b = this.#places[owner]?.now; if (a && b && owner < 11 !== v.owner < 11 && Math.hypot(a.x - b.x, a.z - b.z) < 2.6) { v.lost = v.owner; v.ago = 0; } v.owner = owner; }
    const at = old.clone().add(this.#off), has = owner < 0 ? undefined : this.#places[owner]!.now;
    eye.updateMatrixWorld(); this.#sight.setFromProjectionMatrix(M.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    let x0 = ball.x, x1 = ball.x, z0 = ball.z, z1 = ball.z, hold: Held | undefined, by: Man | undefined;
    // after a goal his team looks at the scorer, and he looks at the camera
    const hero = star < 0 ? undefined : this.#places[star]!.now, to = hero && new Vector3(hero.x, 1.2, hero.z), us = eye.position.clone();
    // who stands nearest to a man from the other team
    const rival = (i: number, d: Drawn): Drawn | undefined => { let best: Drawn | undefined, near = 30; for (const [k, o] of this.#places.entries()) { const e = o.now; if (!e || k === REFEREE || k < 11 === i < 11) continue; const l = (e.x - d.x) ** 2 + (e.z - d.z) ** 2; if (l < near) { near = l; best = e; } } return best; };
    // before anybody takes his pose: men give each other room. Not at a celebration, where they mean to hug.
    const posed = this.#places.some((q) => q.now?.posed);
    if (star < 0 && !posed) this.#room(this.#rooms[lens], ball, owner, dt);
    // before the kick-off hands are given to the children, and the referee has the ball in his
    if (this.#walk === 'walk') for (let i = 0; i < REFEREE; i++) { const d = this.#places[i]!.now; if (d && this.#kids[i]) d.reach = gives(d, sideOf(i)); }
    const judge_ = this.#places[REFEREE]!.now; if (judge_ && (this.#walk === 'walk' || this.#walk === 'line')) judge_.reach = carries(judge_);
    const seen: [Place, Man, boolean, boolean][] = [], fouls: [Place, Man, Drawn][] = [];
    for (const [i, q] of this.#places.entries()) {
      const d = q.now, man = q.man; if (!man || !d) continue;
      const g = man.group, m = q.movers[lens]; S.center.set(d.x, 1, d.z); S.radius = 4.5 * d.size; const far = S.center.distanceTo(eye.position);
      if (!this.#sight.intersectsSphere(S) || (d.clear && far < 9)) { g.visible = q.shown = false; m.cut(); continue; }
      const tall = (points * SIZES.man * d.size) / (2 * far * Math.tan((eye.fov * Math.PI) / 360)), level = Math.min(2, (tall > 260 ? 0 : tall > 74 ? 1 : 2) + this.#less) as Level;
      g.visible = q.shown = true; man.level(level); man.small(tall < 130);
      if (far < 48 || lens === 0) { x0 = Math.min(x0, d.x); x1 = Math.max(x1, d.x); z0 = Math.min(z0, d.z); z1 = Math.max(z1, d.z); }
      const judge = i === REFEREE, r = !judge && (owner === i || d.pose === 'tackle') ? rival(i, d) : undefined, press = !judge && !!has && star < 0 && owner < 11 !== i < 11 && Math.hypot(has.x - d.x, has.z - d.z) < 9;
      m.step(man, { ...(r && { rival: { x: r.x, z: r.z, vx: r.vx, vz: r.vz, slides: r.pose === 'slide' && r.since < 0.4 } }), ...(d.next && { next: d.next }), ...(press && { press }), ...(!judge && star < 0 && v.owner >= 0 && v.owner < 11 !== i < 11 && { guards: true }), ...(v.lost === i && v.ago < 0.35 && { robbed: true }), ...(d.sign && { sign: d.sign }), /* before the kick-off nobody stretches, crouches or turns after the ball */ ...((d.eyes || this.#walk) && { calm: true }), ...(d.glance && { glance: d.glance }), ...(d.target !== undefined && { target: d.target }), x: d.x, z: d.z, vx: d.vx, vz: d.vz, size: d.size, dt, pose: d.pose, since: d.since, ...((d.strike ?? d.windup) && { strike: d.strike ?? d.windup }), ...(d.dive && { dive: d.dive }), ...(d.save && { save: d.save }), ...(d.takes && { takes: d.takes }), ...(d.trick && { trick: d.trick }), ...(d.foul && this.#places[d.foul.other]?.now && { foul: { ...d.foul, x: this.#places[d.foul.other]!.now!.x, z: this.#places[d.foul.other]!.now!.z, ...(this.#places[d.foul.other]!.man && this.#places[d.foul.other]!.shown && { man: this.#places[d.foul.other]!.man! }) } }), ...(d.wins && { wins: d.wins }), ...(d.taps !== undefined && { taps: d.taps }), ...(d.tapFoot && { tapFoot: d.tapFoot }), ...(d.touches && { touches: d.touches }), who: q.id, mate: !judge && star < 0 && owner >= 0 && owner !== i && owner < 11 === i < 11, ball: d.eyes ? new Vector3(d.eyes.x, 1.6, d.eyes.z) : to && !judge && owner !== star && i % 11 && i < 11 === star < 11 ? (i === star ? us : to) : i === this.#tricks || this.#tricks < 0 ? old : at, ballSpeed: v.speed, ...(d.reach && { reach: d.reach }), owns: owner === i, carries: i === star, keeper: !judge && i % 11 === 0, still: !d.close || !!this.#walk, detail: tall > 200 ? 0 : tall > 60 ? 1 : 2 });
      if (judge) { const c = this.#card, up = d.sign?.card && m.act?.clip === 'refcard' && m.act.t > 0.3; c.visible = !!up; if (up) { const h = man.bone('wrist.R'); if (c.parent !== h) { /* upright between his thumb and his first finger */ c.position.set(-0.007, -0.12, 0.151); c.quaternion.set(-0.866, 0.014, -0.328, -0.378).normalize(); h.add(c); } c.material.color.set(d.sign!.card === 'red' ? '#d3121f' : '#ffd60a'); } }
      if (m.held.w > (hold?.w ?? 0.01)) { hold = m.held; by = man; }
      if (d.up) { g.position.y += d.up; g.updateMatrixWorld(true); }
      if (d.sits) sit(man, i);
      seen.push([q, man, tall < 60, tall < 110]); if (d.foul?.does) fouls.push([q, man, d]);
    }
    // a foul meets the other man where he is in this picture
    for (const [q, man, d] of fouls) { const o = this.#places[d.foul!.other]; if (o?.man && o.shown) q.movers[lens].strikes(man, o.man, d.foul!, d.size, dt); }
    if (star < 0 && !posed) this.#legs(this.#rooms[lens], dt);
    for (const [q, man, small, mid] of seen) q.cloths[lens].step(man, dt, small, mid);
    if (lens === 0) { this.#escorts(eye, dt, points); this.#crowd(eye, dt, points); }
    // the others keep their feet out of where it is then
    this.#off.set(0, 0, 0); this.#tricks = -1; if (hold) { ball.lerp(hold.at, hold.w); if (by && !hold.tight) { this.#off.copy(ball).sub(old); this.#tricks = this.#places.findIndex((q) => q.man === by); } }
    this.grip = undefined; if (hold?.tight && by) { this.#grip.w = hold.w; this.#grip.turn.setFromRotationMatrix(M.extractRotation(by.bone('spine01').matrixWorld)); this.grip = this.#grip; }
    // the ball lies between his two hands
    const judge = this.#places[REFEREE]!; if (judge.shown && judge.man && judge.now?.reach && !judge.now.posed) { const at = (n: string) => new Vector3().setFromMatrixPosition(judge.man!.bone(n).matrixWorld); ball.copy(at('wrist.L').add(at('wrist.R')).multiplyScalar(0.5)); ball.y += 0.02; ball.z += 0.07 * judge.now.size; /* and does not roll as he walks: it only turns if he does */ this.#carried.turn.copy(judge.man.group.quaternion); this.grip = this.#carried; }
    // the shadows cover those who can be seen, as sharp as that allows
    const need = Math.max(x1 - x0, z1 - z0) / 2 + 4; let c = COVERS.findIndex((n) => n >= need); if (c < 0) c = COVERS.length - 1; if (c < this.#cover && COVERS[c]! < need * 1.12) c = Math.min(this.#cover, c + 1); this.#cover = c;
    const wide = COVERS[c]!, s = this.#key.shadow, k = s.camera, step = wide / 32; if (k.right !== wide) { k.left = k.bottom = -wide; k.right = k.top = wide; k.updateProjectionMatrix(); s.normalBias = Math.max(0.012, wide * 0.0012); }
    this.#key.target.position.set(Math.round((x0 + x1) / 2 / step) * step, 0.8, Math.round((z0 + z1) / 2 / step) * step); this.#key.position.copy(this.#key.target.position).addScaledVector(this.#from, 90);
  }
  #rooms: [Room, Room] = [new Room(), new Room()]; #bodies: Body[] = [];
  /** moves those who would go through each other: see room.ts */
  #room(room: Room, ball: Vector3, owner: number, dt: number): void {
    const list = this.#bodies; list.length = 0;
    for (const [i, q] of this.#places.entries()) {
      const d = q.now; if (!d || d.eyes || d.dive) continue;
      const down = d.pose === 'slide' || d.pose === 'dive' || d.pose === 'injured' || !!d.foul, near = Math.hypot(d.x - ball.x, d.z - ball.z) < 1.3 * d.size;
      const plays = !!d.strike || !!d.save || (d.taps !== undefined && Math.abs(d.taps) < 1) || (!!d.takes && d.takes.steps < 2);
      const gives = down ? 0 : plays ? 0.06 : i === owner ? 0.12 : near ? 0.2 : 1;
      list.push({ ...(i === owner && { holds: true }), ...(i === owner && { holds: true }), i, x: d.x, z: d.z, vx: d.vx, vz: d.vz, gives, ...(d.foul ? { meets: d.foul.other } : d.pose === 'tackle' && owner >= 0 ? { meets: owner, challenge: true } : {}) });
    }
    room.step(list, dt);
    for (const b of list) { const d = this.#places[b.i]!.now!; d.x = b.x; d.z = b.z; }
  }
  /** now that everybody has his pose: whose arms or legs are still in another man gets more room */
  #legs(room: Room, dt: number): void {
    const list: [number, Drawn, [V3, V3, number][]][] = [];
    for (const [i, q] of this.#places.entries()) if (q.now && q.man && q.shown && !q.now.foul) list.push([i, q.now, []]);
    const parts = (i: number, out: [V3, V3, number][]) => { if (!out.length) { const man = this.#places[i]!.man!, at = (n: string): V3 => { const e = man.bone(n).matrixWorld.elements; return [e[12]!, e[13]!, e[14]!]; }; for (const [a, b, r] of PARTS) out.push([at(a), at(b), r]); } return out; };
    for (let k = 0; k < list.length; k++) for (let l = k + 1; l < list.length; l++) {
      const [i, a, pa] = list[k]!, [j, b, pb] = list[l]!;
      if (Math.abs(a.x - b.x) > 1.3 || Math.abs(a.z - b.z) > 1.3) continue;
      const deep = inside(parts(i, pa), parts(j, pb)) - 0.03;
      if (deep > 0) room.still(i, j, deep, dt);
    }
  }
  #ended = false;
  /** Prepares everything for the first picture. The graphics card makes its programs by itself in the meantime, and the men's pictures go to it a few at a time, so nothing stands still. */
  async ready(eye: PerspectiveCamera): Promise<void> {
    const gl = this.#gl, made = Promise.all([gl.compileAsync(this.#scene, eye), this.#lens.compile(gl, this.#scene, eye)]); let from = performance.now();
    for (const t of this.#wardrobe.pictures()) { if (this.#ended) return; if (t.image) gl.initTexture(t); if (performance.now() - from > 10) { await new Promise((r) => setTimeout(r)); from = performance.now(); } }
    await made;
  }
  /** `focus`: what a replay looks at. Without it everything is sharp. `w` and `h` in screen points. */
  render(eye: PerspectiveCamera, w: number, h: number, focus?: Vector3): void {
    if (!this.#warm && this.#places.every((q) => q.man)) {
      // everything a replay needs goes to the graphics card now, or the first replay would begin or end with a jolt
      this.#warm = true; const was = this.#places.map((q) => q.man && [q.man, q.man.shown, q.man.group.visible] as const);
      for (const x of was) if (x) { x[0].level(0); x[0].group.visible = true; }
      this.#lens.shoot(this.#gl, this.#scene, eye, w, h, 10);
      this.#gl.render(this.#scene, eye);
      for (const x of was) if (x) { x[0].level(x[1]); x[0].group.visible = x[2]; }
    }
    if (!focus || this.#less) this.#gl.render(this.#scene, eye); else this.#lens.shoot(this.#gl, this.#scene, eye, w, h, Math.max(3, eye.position.distanceTo(focus)));
  }
  simple(yes: boolean, shadow: number): void { this.#less = yes ? 1 : 0; this.#shade.size(shadow); const s = this.#key.shadow; if (s.mapSize.x === shadow) return; s.mapSize.set(shadow, shadow); s.map?.dispose(); s.map = null; }
  bone(i: number, name: string, out: Vector3): number | undefined { const q = this.#places[i]!; if (!q.shown || !q.man) return undefined; out.setFromMatrixPosition(q.man.bone(name).matrixWorld); return q.man.group.rotation.y; }
  label(i: number, size: number, out: Vector3): boolean { const q = this.#places[i]!; if (!q.shown || !q.man) return false; out.copy(q.man.group.position).setY(SIZES.man * size + 0.25); return true; }
  mouth(i: number, out: Vector3, to: Vector3): boolean { const q = this.#places[i]!; if (!q.shown || !q.man) return false; const head = q.man.bone('head'); head.updateWorldMatrix(true, false); to.set(0, 0, 1).transformDirection(head.matrixWorld); out.setFromMatrixPosition(head.matrixWorld).addScaledVector(to, 0.13); return true; }
  /** for tests: what a man is doing, and where his bones are */
  look(i: number, lens: 0 | 1 = 0): { man: Man | undefined; mover: Mover; shown: boolean } { const q = this.#places[i]!; return { man: q.man, mover: q.movers[lens], shown: q.shown }; }
  end(): void {
    this.others(undefined);
    this.#ended = true; for (const q of this.#places) q.man?.end(); for (const k of this.#kids) k?.man.end();
    this.#card.geometry.dispose(); this.#card.material.dispose(); this.#wardrobe.end(); for (const o of this.#jackets.values()) o.end(); this.#lens.end(); this.#env?.dispose(); this.#pm.dispose(); this.#key.dispose(); this.#shade.end(); this.#rim.dispose(); this.#scene.environment = null;
    this.#turf.blades(false); this.#field.receiveShadow = false;
    this.#gl.shadowMap.enabled = false; this.#gl.toneMapping = NoToneMapping; this.#gl.toneMappingExposure = 1;
  }
}
type V3 = [number, number, number];
const S = new Sphere(), M = new Matrix4();
