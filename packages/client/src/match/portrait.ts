import { menuIdle } from '../menu-idle.ts';
/** The 3D men of the menus: Home, the player card and the manager behind the main menu. One small studio for all of them, with one graphics context: each man is photographed there, and his picture goes to the canvas on the screen. */
import { gloved } from './gloves.ts';
import { shod } from './boots-real.ts';
import { AddEquation, BackSide, type Blending, type BufferGeometry, CanvasTexture, CustomBlending, DirectionalLight, Euler, ExtrudeGeometry, Group, HemisphereLight, type Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, Shape, ShapeGeometry, SphereGeometry, SrcAlphaFactor, SRGBColorSpace, SubtractEquation, Vector3, WebGLRenderer, ZeroFactor, LatheGeometry, Vector2, TorusGeometry, CylinderGeometry, ConeGeometry, DoubleSide } from 'three';
import { type Kit, type Look, SIZES, WEAR_COLOURS } from '@bl/art';
import { Cloth } from './cloth.ts';
import { leather } from './leather.ts';
import { ballSkin, matchBall } from './balls.ts';
import { TONES } from './lens.ts';
import { Man, Wardrobe } from './man.ts';
import { bossFiles, type Files, menFiles } from './men-files.ts';
import { Library, Mover } from './motion.ts';
import { outfit } from './outfits.ts';
import { grow, recipe } from './people.ts';
import { keep, recall, type Snapshot } from './snapshots.ts';
import { round, type Side, warm, warmup, type Warmup } from './prematch.ts';
import { type Act, armsOf, HANGS, momentAt, type Photo } from './poses.ts';
import { Touch } from './touch.ts';

export interface Sitter { id: number; look: Look; age: number; g?: 'm' | 'f'; number?: number; keeper?: boolean; /** only his head is photographed, and it looks straight at you */ head?: true; /** he wears the captain's band */ captain?: boolean; /** he smiles and holds the award for the player of the match, or the champions' cup */ award?: boolean | 'cup'; /** he keeps still like this, for a photo */ still?: Photo; /** he stands like this, breathes and looks round */ act?: Act; /** he warms up as before a match, with the movements of this side, beginning with number `from` */ moves?: { side: Side; from: number }; /** a football kit, or what a manager chose to wear, for a club in these colours */ clothes: Kit | { tie: readonly [string, string] } }
/** What of him is in the picture, in metres above the ground, and from how far to his left it is taken (radians) */
export interface Framing { top: number; bottom: number; turn?: number }
interface Room { files: Files; w: Wardrobe; lib: Library }
interface Made { man: Man; mover: Mover; cloth: Cloth; slot: number; since: number; award?: Group; ball?: Mesh; /** his head when he looks straight ahead */ ahead?: Quaternion; touch?: Touch; /** how he stands now */ act?: Act; warm?: { w: Warmup; list: ReturnType<typeof round> }; end(): void; ready: boolean }
interface Shot { who: Sitter; key: string; frame: Framing; canvas: HTMLCanvasElement; drawn: string; onReady: () => void; onFail: () => void }

/** How many men are kept, so that the last few players looked at are there at once */
const KEPT = 6,  DISTANCE = 7.5, /** seconds without anybody on the screen until the studio is cleared */ REST = 60;
/** The hair is made of points that are partly there, and what they write as see-through would show the page behind his head. So the picture first keeps where nobody is, and that is turned round at the end. */
function solid(m: Material): void {
  m.blendSrc = m.transparent ? SrcAlphaFactor : OneFactor; m.blendDst = m.transparent ? OneMinusSrcAlphaFactor : ZeroFactor; m.blendEquation = AddEquation;
  m.blendSrcAlpha = ZeroFactor; m.blendDstAlpha = m.transparent ? OneFactor : ZeroFactor; m.blending = CustomBlending as Blending;
}
/** a manager smiles at whoever opens the game */
function friendly(m: Record<string, number>): void { for (const [n, v] of [['corners', 0.55], ['browAngle', 0.4], ['browUp', 0.25], ['cheekUp', 0.4], ['laugh', 0.25]] as const) m[n] = Math.min(1, Math.max(0, m[n] ?? 0) + v); }
/** the player of the match smiles with his whole mouth */
function proud(m: Record<string, number>): void { for (const [n, v] of [['corners', 2], ['laugh', 1], ['cheekUp', 1], ['browUp', 0.4], ['browAngle', 0.6]] as const) m[n] = Math.max(0, m[n] ?? 0) * 0.3 + v; }
/** half the width of the award, and its height at the left and right edge, in metres: the top is cut at a slant */
const WIDE = 0.118, LEFT = 0.128, RIGHT = 0.168, FOOT = -0.135;
function slab(by: number): Shape {
  const w = WIDE - by, s = new Shape(); s.moveTo(-w, FOOT + by); s.lineTo(w, FOOT + by); s.lineTo(w, RIGHT - by * 1.1); s.lineTo(-w, LEFT - by * 1.1); s.closePath(); return s;
}
/** A photo from the hips up, in metres: his face is always at the same place in it */
export const PHOTO = { wide: 1.02, tall: 1.36, /** from the top to his neck */ head: 0.36, /** how many times as wide it is for a man with his arms spread */ spread: 1.8 };
/** A head photo, in metres: from above the neck to the top, and how much it shows */
const HEAD = { above: 0.2, tall: 0.35, turn: 0 };
/** The face of the award: a star, and what it is for */
function words(): CanvasTexture {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, k = 1800; c.width = Math.round(WIDE * 2 * k); c.height = Math.round((RIGHT - FOOT) * k);
  const t = new CanvasTexture(c), mid = c.width / 2, draw = () => {
    const back = x.createLinearGradient(0, 0, c.width, c.height); back.addColorStop(0, '#26324a'); back.addColorStop(1, '#101722'); x.fillStyle = back; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#f2c14a'; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 31 : 74, a = (i * Math.PI) / 5 - Math.PI / 2; x.lineTo(mid + Math.cos(a) * r, 168 + Math.sin(a) * r); } x.closePath(); x.fill();
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = "800 80px 'Bricolage Grotesque', sans-serif"; x.fillText('PLAYER', mid, 326, c.width - 60); x.fillText('MATCH', mid, 454, c.width - 60);
    x.fillStyle = '#f2c14a'; x.font = "800 44px 'Bricolage Grotesque', sans-serif"; x.fillText('OF THE', mid, 380); t.needsUpdate = true;
  };
  t.colorSpace = SRGBColorSpace; t.anisotropy = 8; draw(); void document.fonts.load("800 80px 'Bricolage Grotesque'").then(draw, () => undefined); return t;
}
/** The award for the player of the match: an upright plaque with a gold edge. Its middle is where his hands are. */
function prize(): Group {
  const g = new Group(), gold = new MeshStandardMaterial({ color: '#e0a92a', metalness: 0.75, roughness: 0.28, emissive: '#5a3c00', emissiveIntensity: 0.5 }), map = words(), face = new MeshStandardMaterial({ map, metalness: 0.1, roughness: 0.35 });
  const add = (geo: BufferGeometry, m: Material, z: number) => { const o = new Mesh(geo, m); o.position.z = z; o.castShadow = o.receiveShadow = true; g.add(o); };
  add(new ExtrudeGeometry(slab(0.003), { depth: 0.022, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 3 }), gold, -0.011);
  const front = new ShapeGeometry(slab(0.009)), at = front.getAttribute('position'), uv = front.getAttribute('uv'); for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) + WIDE) / (WIDE * 2), (at.getY(i) - FOOT) / (RIGHT - FOOT));
  add(front, face, 0.0146); g.rotation.x = -0.1; face.addEventListener('dispose', () => map.dispose());
  return g;
}
/** The champions' cup: a gold bowl with two handles and a crown on its lid. His hands are at its handles. */
function cup(): Group {
  const g = new Group(), gold = new MeshStandardMaterial({ color: '#f0bc42', metalness: 0.8, roughness: 0.24, emissive: '#5a3c00', emissiveIntensity: 0.45 }), dark = new MeshStandardMaterial({ color: '#1b2233', metalness: 0.2, roughness: 0.4 }), red = new MeshStandardMaterial({ color: '#a3182c', roughness: 0.75 });
  const add = (geo: BufferGeometry, m: Material, y = 0) => { const o = new Mesh(geo, m); o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); return o; }, turned = (p: readonly (readonly [number, number])[]) => new LatheGeometry(p.map(([r, y]) => new Vector2(r, y)), 48);
  add(turned([[0, -0.2], [0.072, -0.2], [0.072, -0.155], [0.066, -0.15], [0, -0.15]]), dark);
  add(turned([[0.058, -0.15], [0.05, -0.14], [0.022, -0.115], [0.017, -0.09], [0.027, -0.078], [0.017, -0.066], [0.04, -0.054], [0.078, -0.035], [0.096, -0.005], [0.101, 0.04], [0.102, 0.09], [0.105, 0.13], [0.11, 0.135], [0.105, 0.141], [0.088, 0.146], [0.055, 0.165], [0.05, 0.168]]), gold);
  for (const k of [-1, 1]) { const o = add(new TorusGeometry(0.042, 0.0085, 12, 28, Math.PI * 1.15), gold, 0.078); o.position.x = k * 0.1; o.rotation.z = k > 0 ? -Math.PI * 0.575 : Math.PI * 0.425; }
  // the crown: a band, eight points with a pearl on each, and red velvet inside
  add(new CylinderGeometry(0.05, 0.047, 0.022, 32, 1, true), gold, 0.177); (gold as MeshStandardMaterial).side = DoubleSide; add(new SphereGeometry(0.043, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), red, 0.178);
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + Math.PI / 8, x = Math.sin(a) * 0.05, z = Math.cos(a) * 0.05, tip = add(new ConeGeometry(0.0155, 0.04, 4), gold, 0.205), ball = add(new SphereGeometry(0.0065, 10, 8), gold, 0.228); tip.position.x = x; tip.position.z = z; tip.rotation.y = a; tip.scale.z = 0.45; ball.position.x = x; ball.position.z = z; }
  g.rotation.x = -0.06; return g;
}
class Studio {
  #sun: DirectionalLight | undefined;
  #gl: WebGLRenderer; #scene = new Scene(); #eye = new PerspectiveCamera(20, 1, 1, 20); #flip = new Scene(); #flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  #rooms = new Map<boolean, Promise<Room>>(); #men = new Map<string, Promise<Made>>(); #shots = new Set<Shot>(); #run = 0; #last = 0; #count = 0; #idle = 0; #slow = 0; #ended = false;
  /** a slow computer, or somebody who wants no movement: one picture, and he stands still */
  #still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(onLost: () => void) {
    const gl = (this.#gl = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })), s = this.#scene;
    gl.setPixelRatio(1); gl.setClearColor('#000000', 1); gl.toneMapping = TONES; gl.toneMappingExposure = 1.12; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.autoClear = false;
    gl.domElement.addEventListener('webglcontextlost', () => { if (!this.#ended) onLost(); });
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d')!, l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#5f8fc4'); l.addColorStop(0.48, '#cfdde6'); l.addColorStop(0.52, '#8b9088'); l.addColorStop(1, '#4a5048'); g.fillStyle = l; g.fillRect(0, 0, 4, 256);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; const dome = new Mesh(new SphereGeometry(60, 24, 16), new MeshBasicMaterial({ map: t, side: BackSide })), small = new Scene(), pm = new PMREMGenerator(gl); small.add(dome);
    s.environment = pm.fromScene(small, 0.02, 1, 900).texture; s.environmentIntensity = 0.5; pm.dispose(); dome.geometry.dispose(); dome.material.dispose(); t.dispose();
    const sun = (this.#sun = new DirectionalLight('#fff1dc', 2.9)), rim = new DirectionalLight('#dbe8ff', 1.5); sun.position.set(-5, 7, 9); sun.target.position.set(0, 1, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 1.3, bottom: -1.3, near: 4, far: 20 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.006; rim.position.set(5, 5, -6);
    s.add(sun, sun.target, rim, new HemisphereLight('#dfeaf6', '#6a6f68', 0.8));
    const m = new MeshBasicMaterial({ color: '#000000', depthTest: false, depthWrite: false, toneMapped: false }); Object.assign(m, { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendEquation: AddEquation, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor, blendEquationAlpha: SubtractEquation });
    const quad = new Mesh(new PlaneGeometry(2, 2), m); quad.frustumCulled = false; this.#flip.add(quad);
  }
  #room(suit: boolean): Promise<Room> {
    let r = this.#rooms.get(suit);
    if (!r) { r = (suit ? bossFiles() : menFiles()).then((files) => ({ files, w: new Wardrobe(files), /* they only stand and look at you */ lib: new Library({ ...files, sets: {} }) })); this.#rooms.set(suit, r); }
    return r;
  }
  async #make(who: Sitter): Promise<Made> {
    const suit = 'tie' in who.clothes, { files, w, lib } = await this.#room(suit);
    if (this.#ended) throw new Error('the studio is closed');
    const r = recipe(who, !!who.keeper, files); if (suit) friendly(r.mix); if (who.award) proud(r.mix); for (const [n, v] of Object.entries(who.still?.mood ?? {})) r.mix[n] = Math.max(0, r.mix[n] ?? 0) * 0.3 + v;
    const worn = 'tie' in who.clothes ? outfit(files, who.look.wear ?? { is: 'suit', c: who.id % WEAR_COLOURS.suit.length }, who.clothes.tie) : undefined, body = grow('tie' in who.clothes ? files : who.keeper ? gloved(shod(files, who.id), who.id) : shod(files, who.id), r, who.keeper, worn?.parts), slot = ++this.#count, skins = w.skins(r);
    const clothes = 'tie' in who.clothes ? worn!.clothes : { shirt: w.shirt(slot, who.clothes, '', who.number ?? 0, who.captain), ...w.kit(who.clothes), boots: w.bootsFor(who.id), ...(who.keeper && { gloves: w.gloves(who.clothes, who.id) }) };
    const man = new Man(w, body, skins, clothes); man.level(0); man.group.visible = false; this.#scene.add(man.group);
    man.group.traverse((o) => { if (o instanceof Mesh) solid(o.material as Material); });
    // arms folded close to him crease the sleeves, and a crease throws no shadow of its own
    if (who.still || who.act || who.moves) { await w.sewn(slot); man.group.traverse((o) => { if (o instanceof Mesh && o.material === clothes.shirt) o.castShadow = false; }); }
    const award = who.award === 'cup' ? cup() : who.award ? prize() : undefined; if (award) { award.visible = false; this.#scene.add(award); award.traverse((o) => { if (o instanceof Mesh) solid(o.material as Material); }); }
    const ball = who.still && armsOf(who.still.act).ball ? new Mesh(new SphereGeometry(SIZES.ball, 48, 32), new MeshStandardMaterial({ map: await ballSkin(matchBall.slug).catch(() => leather(512, false)), roughness: 0.45 })) : undefined; if (ball) { ball.visible = false; ball.castShadow = ball.receiveShadow = true; ball.rotation.set(0.5, 0.6, 0.2); solid(ball.material as Material); this.#scene.add(ball); }
    const made: Made = { man, mover: new Mover(lib, who.id % 97), cloth: new Cloth(), slot, since: 0, ready: false, ...(award && { award }), ...(ball && { ball }), end: () => { if (ball) { this.#scene.remove(ball); ball.geometry.dispose(); (ball.material as MeshStandardMaterial).map?.dispose(); (ball.material as Material).dispose(); } if (award) { this.#scene.remove(award); award.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } }); } man.end(); worn?.end(); w.drop(slot); } };
    if (award || who.still || who.act || who.head) { man.group.updateMatrixWorld(true); made.ahead = man.bone('head').getWorldQuaternion(new Quaternion()); }
    if (who.moves) { const all = await warmup(); made.warm = { w: all, list: round(all, who.moves.side, who.moves.from) }; man.stretches(); }
    // a breath or two, so that he already stands as he will stand
    for (let i = 0; i < 40; i++) this.#pose(made, who, 0.04, 0);
    if (made.warm) { made.since = 0; this.#pose(made, who, 0, 0); }
    // the graphics card gets ready while the page goes on
    man.group.visible = true; const job = this.#gl.compileAsync(man.group, this.#eye, this.#scene); man.group.visible = false; await job;
    if (this.#ended) throw new Error('the studio is closed');
    made.ready = true; return made;
  }
  /** he turns his head to whoever looks at the picture */
  #ahead(m: Made, by: number): void { const h = m.man.bone('head'), q = h.getWorldQuaternion(new Quaternion()).slerp(m.ahead!, by); h.quaternion.copy(h.parent!.getWorldQuaternion(new Quaternion()).invert().multiply(q)); }
  /** what keeps his hands out of his clothes */
  #touch(m: Made, who: Sitter): Touch { if (!m.touch) { const kit = !('tie' in who.clothes); m.mover.still(m.man, HANGS); m.touch = new Touch(m.man, 0, kit ? 0.008 : 0, who.keeper && kit ? 0.006 : 0); } return m.touch; }
  /** He stands in his own way. A manager's feet are not in the picture, so his weight may go from one leg to the other. */
  #waits(m: Made, who: Sitter, turn: number): void {
    const feet = !('tie' in who.clothes), touch = this.#touch(m, who); if (m.act !== who.act) { m.act = who.act!; m.since = 0; touch.anew(); for (let i = 0; i < 8; i++) { const w = momentAt(m.act, 0, feet); touch.still(m.mover, w.still, w.over, w.grips); } }
    const { still, look, weight, breath, over, grips } = momentAt(m.act!, m.since, feet), b = (n: string) => m.man.bone(n), lean = 0.02 * weight;
    touch.still(m.mover, still, over, grips);
    if (!feet) { b('root').position.x += 0.022 * weight; b('root').rotateZ(-lean); }
    b('spine05').rotateZ(lean * 1.2); b('spine02').rotateX(-0.012 * breath); b('spine01').rotateX(-0.01 * breath);
    b('neck02').rotateY(look[0] * 0.4); m.man.group.updateMatrixWorld(true);
    const h = b('head'), to = new Quaternion().setFromEuler(new Euler(look[1] + 0.012 * breath, turn * 0.8 + look[0], 0.03 * weight, 'YXZ')).multiply(m.ahead!); h.quaternion.copy(h.parent!.getWorldQuaternion(new Quaternion()).invert().multiply(to)); m.man.group.updateMatrixWorld(true);
  }
  #pose(m: Made, who: Sitter, dt: number, turn: number): void {
    m.since += dt; if (m.warm) { warm(m.warm.w, m.warm.list, m.man, m.since); m.cloth.step(m.man, dt); return; }
    if (who.act && m.ahead) { this.#waits(m, who, turn); if (!('tie' in who.clothes)) m.cloth.step(m.man, dt, false, true); return; }
    if (who.still && m.ahead) { const { over, grips, ball, ...arms } = armsOf(who.still.act), touch = this.#touch(m, who), { look = [0, 0, 0], yaw = 0 } = who.still; touch.still(m.mover, { ...who.still, ...arms }, over, grips);
      if (m.ball && ball) m.ball.position.set(ball[0], ball[1], ball[2]).applyAxisAngle(new Vector3(0, 1, 0), yaw).add(new Vector3().setFromMatrixPosition(m.man.bone('spine01').matrixWorld));
      m.man.bone('neck02').rotateY((look[0] - yaw) * 0.3); m.man.group.updateMatrixWorld(true); this.#ahead(m, 0.96); const h = m.man.bone('head'), to = new Quaternion().setFromEuler(new Euler(look[1], look[0], look[2], 'YXZ')).multiply(h.getWorldQuaternion(new Quaternion())); h.quaternion.copy(h.parent!.getWorldQuaternion(new Quaternion()).invert().multiply(to)); m.man.group.updateMatrixWorld(true); if (!('tie' in who.clothes)) m.cloth.step(m.man, dt, false, /* a posed picture: folded arms are left as they were made */ true); return; }
    m.mover.step(m.man, { x: 0, z: 0, vx: 0, vz: 0, size: 1, dt, pose: 'stand', since: 0, who: who.id, ball: who.award ? new Vector3(0, 1.3, 0.5) : new Vector3(Math.sin(turn) * 8, 1.7, 8), ballSpeed: 0, owns: !!who.award, ...(who.award && { carries: true, calm: true }), keeper: false, still: false, detail: 0 });
    if (m.award && m.ahead) {
      // he looks at whoever is looking at him, not at the ball in his hands
      this.#ahead(m, 0.92); m.award.position.copy(m.mover.held.at);
    } else { m.man.bone('neck02').rotateX(-0.14); m.man.bone('head').rotateX(-0.16); }
    if (!('tie' in who.clothes)) m.cloth.step(m.man, dt);
  }
  /** Shows him on this canvas until the answer is called */
  show(who: Sitter, frame: Framing, canvas: HTMLCanvasElement, onReady: () => void, onFail: () => void): () => void {
    const shot: Shot = { who, key: JSON.stringify([who.id, who.look, who.age, who.g, who.number, !!who.keeper, !!who.captain, who.award, !!who.act, who.moves, who.clothes]), frame, canvas, drawn: '', onReady, onFail };
    this.#shots.add(shot); clearTimeout(this.#idle);
    let job = this.#men.get(shot.key);
    if (!job) { job = this.#make(who); this.#men.set(shot.key, job); job.catch(() => { this.#men.delete(shot.key); this.#rooms.clear(); }); }
    job.then(() => { this.#tidy(); if (this.#shots.has(shot)) this.#go(); }, () => { if (this.#shots.has(shot)) onFail(); });
    return () => { this.#shots.delete(shot); this.#rest(); };
  }
  /** One picture of a man who keeps still, `h` points high. He is not kept. */
  async photo(who: Sitter, h: number): Promise<Blob> {
    clearTimeout(this.#idle); this.#busy++;
    try {
      const m = await this.#make(who), c = document.createElement('canvas'), at = m.man.bone('head').matrixWorld.elements; c.height = Math.round(h); c.width = Math.round((h * PHOTO.wide * (who.still?.wide ? PHOTO.spread : 1)) / PHOTO.tall);
      try { const top = at[13]! + PHOTO.head; this.#expose(m, c, { top, bottom: top - PHOTO.tall }, at[12]!); } finally { m.end(); }
      return await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/webp', 0.92));
    } finally { this.#busy--; this.#rest(); }
  }
  /** His head and shoulders, `px` points square, looking at you. He is not kept. */
  async head(who: Sitter, px: number): Promise<Blob> {
    clearTimeout(this.#idle); this.#busy++;
    try {
      const m = await this.#make({ ...who, head: true }), c = document.createElement('canvas'), at = m.man.bone('head').matrixWorld.elements; c.width = c.height = px; this.#ahead(m, 0.95); m.man.group.updateMatrixWorld(true);
      try { const top = at[13]! + HEAD.above; this.#expose(m, c, { top, bottom: top - HEAD.tall, turn: HEAD.turn }, at[12]!); } finally { m.end(); }
      return await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/webp', 0.92));
    } finally { this.#busy--; this.#rest(); }
  }
  #busy = 0;
  #rest(): void { if (!this.#shots.size && !this.#busy && !this.#ended) { clearTimeout(this.#idle); this.#idle = window.setTimeout(close, REST * 1000); } }
  /** the men who were not looked at for longest go */
  #tidy(): void {
    const on = new Set([...this.#shots].map((s) => s.key)), old = [...this.#men].filter(([k]) => !on.has(k));
    for (const [k, job] of old.slice(0, Math.max(0, this.#men.size - KEPT))) { this.#men.delete(k); void job.then((m) => m.end(), () => {}); }
  }
  #go(): void { if (!this.#run && !this.#ended) { this.#last = 0; this.#run = requestAnimationFrame(this.#step); } }
  /** the canvas has another size */
  fresh(canvas: HTMLCanvasElement): void { for (const s of this.#shots) if (s.canvas === canvas) this.#go(); }
  #step = (now: number): void => {
    this.#run = 0; if (this.#ended || !this.#shots.size) return;
    // thirty pictures a second are enough for a man who stands
    if (this.#last && now - this.#last < 30) { this.#run = requestAnimationFrame(this.#step); return; }
    const dt = this.#last ? Math.min(0.1, (now - this.#last) / 1000) : 0; this.#last = now;
    void this.#take(dt).then((all) => { if (!this.#ended && this.#shots.size && all && !this.#still) this.#run ||= requestAnimationFrame(this.#step); });
  };
  async #take(dt: number): Promise<boolean> {
    let all = true; const t = performance.now(); let took = 0;
    for (const s of [...this.#shots]) {
      const m = await Promise.race([this.#men.get(s.key), undefined]).catch(() => undefined); if (!m?.ready || !this.#shots.has(s) || this.#ended) continue;
      try { this.#shoot(s, m, dt); took++; } catch { all = false; s.onFail(); }
    }
    // four slow pictures in a row, and they stand still from now on
    this.#slow = took && dt && (performance.now() - t) / took > 16 ? this.#slow + 1 : 0; if (this.#slow > 3) this.#still = true;
    return all;
  }
  #shoot(s: Shot, m: Made, dt: number): void {
    const c = s.canvas, k = Math.min(2, devicePixelRatio), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (!w || !h) return;
    const up = m.award ? /* with the award he fills the picture, however tall he is */ m.man.bone('head').matrixWorld.elements[13]! + 0.29 - s.frame.top : 0, { top, bottom, turn = 0 } = s.frame;
    this.#pose(m, s.who, dt, turn); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.#expose(m, c, { top: top + up, bottom: bottom + up, turn }, 0);
    if (!s.drawn) { s.drawn = 'yes'; s.onReady(); }
  }
  /** Takes the picture. `x`: how far beside the middle of the studio he is. */
  #expose(m: Made, c: HTMLCanvasElement, { top, bottom, turn = 0 }: Framing, x: number): void {
    const gl = this.#gl, e = this.#eye, w = c.width, h = c.height, size = gl.domElement; if (size.width < w || size.height < h) gl.setSize(Math.max(size.width, w), Math.max(size.height, h), false);
    const eyeY = 1.35, near = 1 / DISTANCE, wide = ((top - bottom) * w) / h / 2; e.position.set(Math.sin(turn) * DISTANCE, eyeY, Math.cos(turn) * DISTANCE); e.rotation.set(0, turn, 0); e.updateMatrixWorld();
    e.projectionMatrix.makePerspective((x - wide) * near, (x + wide) * near, (top - eyeY) * near, (bottom - eyeY) * near, 1, 20, e.coordinateSystem); e.projectionMatrixInverse.copy(e.projectionMatrix).invert();
    // a man who stretches throws hands and knees across himself, and a full shadow looks grey on skin
    this.#sun!.shadow.intensity = m.warm ? 0.45 : 1;
    gl.setViewport(0, 0, w, h); gl.setScissor(0, 0, w, h); gl.setScissorTest(true); gl.clear();
    m.man.group.visible = true; if (m.award) m.award.visible = true; if (m.ball) m.ball.visible = true; gl.render(this.#scene, e); m.man.group.visible = false; if (m.award) m.award.visible = false; if (m.ball) m.ball.visible = false; gl.render(this.#flip, this.#flat);
    const g = c.getContext('2d')!; g.clearRect(0, 0, w, h); g.drawImage(size, 0, size.height - h, w, h, 0, 0, w, h);
  }
  end(): void {
    this.#ended = true; cancelAnimationFrame(this.#run); clearTimeout(this.#idle); for (const s of this.#shots) s.onFail(); this.#shots.clear();
    for (const m of this.#men.values()) void m.then((x) => x.end(), () => {}); for (const r of this.#rooms.values()) void r.then((x) => x.w.end(), () => {});
    this.#scene.environment?.dispose(); this.#gl.dispose(); this.#gl.forceContextLoss();
  }
}
let studio: Studio | undefined;
const close = (): void => { const s = studio; studio = undefined; s?.end(); };
/** Puts the kept picture of him on the canvas, if it has the same shape */
async function paint(p: Snapshot, c: HTMLCanvasElement, gone: () => boolean): Promise<boolean> {
  const bitmap = await createImageBitmap(p.blob), k = Math.min(2, devicePixelRatio), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k);
  const fits = !gone() && w > 0 && h > 0 && Math.abs(p.w / p.h - w / h) < 0.03;
  if (fits) { c.width = w; c.height = h; c.getContext('2d')!.drawImage(bitmap, 0, 0, w, h); }
  bitmap.close(); return fits;
}
/** Shows a man on a canvas. `onFail`: this computer cannot do it, so he is drawn as before. His last picture comes at once, and then he himself. */
export function portrait(who: Sitter, frame: Framing, canvas: HTMLCanvasElement, onReady: () => void, onFail: () => void): () => void {
  // which of his ways of standing it is makes no difference to the picture that bridges the wait
  const kept = JSON.stringify([who.id, who.look, who.age, who.g, who.number, !!who.keeper, !!who.captain, who.award, !!who.act, who.moves?.side, who.clothes, frame]);
  let gone = false, later = 0, stop = (): void => {};
  const start = (): void => {
    if (gone) return;
    try { studio ??= new Studio(close); } catch { onFail(); return; }
    const s = studio, ready = (): void => { onReady(); keep(kept, canvas); };
    const off = s.show(who, frame, canvas, ready, onFail), sees = new ResizeObserver(() => s.fresh(canvas)); sees.observe(canvas);
    stop = () => { sees.disconnect(); off(); };
  };
  void recall(kept).then(async (p) => {
    if (gone) return;
    if (!p || !(await paint(p, canvas, () => gone).catch(() => false))) {
      if (!who.award) await menuIdle();
      return start();
    }
    onReady();
    // the page shows the picture first: making him holds it up for a moment
    later = window.setTimeout(() => void menuIdle().then(start), 60);
  });
  return () => { gone = true; clearTimeout(later); stop(); };
}
export async function photoOfHead(who: Sitter, px: number): Promise<Blob> { studio ??= new Studio(close); return studio.head(who, px); }
/** A photo of a man who keeps still. It fails where this computer cannot do it. */
export async function photo(who: Sitter, h: number): Promise<Blob> { studio ??= new Studio(close); return studio.photo(who, h); }
