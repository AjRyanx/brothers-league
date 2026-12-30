/**
 * Awards night: a dark hall, a stage and a spotlight. For each award three names, a pause, and the winner walks up in a suit
 * and holds the trophy. The Team of the Season stands together, and the Ballon d'Or is last. This draws the hall and the men;
 * gala.tsx puts the words over it. Plan: Awards and Ceremonies (v1), step 4.
 */
import { makeLook } from '@bl/art';
import {
  ACESFilmicToneMapping, AdditiveBlending, BoxGeometry, type BufferGeometry, CanvasTexture, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight,
  IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, SphereGeometry,
  SpotLight, SRGBColorSpace, TorusGeometry, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { AwardId, AwardRow, GalaView } from '@bl/server/protocol';
import { type Actor, Cast, hands } from './actors.ts';
import { Crowd } from './crowd.ts';
import type { Files } from './men-files.ts';
import { type Outfit, outfit } from './outfits.ts';
import { dusk } from './shade.ts';
import type { Seat } from './stands.ts';

/** the evening's order, the best for last */
const ORDER: AwardId[] = ['boot', 'maker', 'glove', 'young', 'manager', 'team', 'ballon'];
/** how long each takes, and when its winner is named */
const LONG = (a: AwardId): number => (a === 'ballon' ? 21 : a === 'team' ? 12 : 13.5), NAMED = (a: AwardId): number => (a === 'ballon' ? 7.5 : a === 'team' ? 2 : 4.5);
/** the height of the stage, how long his walk to the middle of it takes, from where, and where he and she who hands it over stand */
const UP = 0.6, WALK = 4, FROM = -5, HIS = -0.1, HERS = 0.7;
/** who hands the awards over, the same every year */
const PRESENTER = { id: 990_001, age: 46, g: 'f' as const };
const smooth = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };

export interface Act { award: AwardId; /** the names, the best first */ rows: AwardRow[] }
/** The evening of a season: what is given, in order. An award nobody could win is left out. */
export const acts = (view: GalaView): Act[] => ORDER.map((award) => ({ award, rows: view.rows.filter((r) => r.award === award).sort((a, b) => a.place - b.place) })).filter((a) => a.rows.length > 0);
/** where the evening stands: which act (as many as there are: it is over), and whether the winner has been named */
export interface Now { act: number; named: boolean }
export function at(list: readonly Act[], t: number): Now & { into: number } {
  let left = t;
  for (const [act, a] of list.entries()) { if (left < LONG(a.award)) return { act, named: left >= NAMED(a.award), into: left }; left -= LONG(a.award); }
  return { act: list.length, named: true, into: left };
}
export const startOf = (list: readonly Act[], n: number): number => list.slice(0, n).reduce((s, a) => s + LONG(a.award), 0);

const painted = (w: number, h: number, draw: (p: CanvasRenderingContext2D) => void): CanvasTexture => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };

/** What is handed over, a hand's height on a black base: a ball of gold for the best player, a boot, a glove. It stands on y=0. */
export function award(id: AwardId): Group {
  const g = new Group(), gold = new MeshStandardMaterial({ color: '#f2c24f', metalness: 1, roughness: 0.24, emissive: '#3a2a06' }), silver = new MeshStandardMaterial({ color: '#e8ecf2', metalness: 1, roughness: 0.2, emissive: '#22262d' }), dark = new MeshStandardMaterial({ color: '#15171c', roughness: 0.35, metalness: 0.4 });
  const add = (geo: BufferGeometry, m: MeshStandardMaterial | MeshBasicMaterial, x = 0, y = 0, z = 0) => { const q = new Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; };
  add(new CylinderGeometry(0.07, 0.085, 0.06, 28), dark, 0, 0.03); add(new TorusGeometry(0.072, 0.006, 8, 32), gold, 0, 0.061).rotation.x = Math.PI / 2;
  if (id === 'ballon' || id === 'young') {
    const r = id === 'ballon' ? 0.105 : 0.082, y = 0.11 + r;
    add(new CylinderGeometry(0.014, 0.034, 0.06, 16), id === 'ballon' ? gold : silver, 0, 0.09);
    // a ball of many flat faces, with its seams standing out
    const ball = add(new IcosahedronGeometry(r, 1), gold, 0, y); ball.material = new MeshStandardMaterial({ color: '#f2c24f', metalness: 1, roughness: 0.3, emissive: '#3a2a06', flatShading: true });
    const seams = add(new IcosahedronGeometry(r * 1.004, 1), dark, 0, y); seams.material = new MeshBasicMaterial({ color: '#8a6416', wireframe: true });
  } else if (id === 'boot') {
    add(new CylinderGeometry(0.012, 0.02, 0.07, 12), gold, 0, 0.095);
    add(new CapsuleGeometry(0.034, 0.13, 6, 16), gold, 0.01, 0.155).rotation.z = Math.PI / 2;
    add(new CylinderGeometry(0.034, 0.04, 0.085, 16), gold, -0.05, 0.2).rotation.z = 0.2;
    add(new BoxGeometry(0.2, 0.012, 0.062), silver, 0.005, 0.118); for (const x of [-0.06, -0.01, 0.045, 0.08]) add(new CylinderGeometry(0.007, 0.004, 0.018, 8), silver, x, 0.106);
  } else if (id === 'glove') {
    add(new CylinderGeometry(0.036, 0.042, 0.07, 16), silver, 0, 0.1); add(new CylinderGeometry(0.047, 0.05, 0.05, 20), dark, 0, 0.15);
    add(new BoxGeometry(0.105, 0.09, 0.045), gold, 0, 0.215);
    for (let i = 0; i < 4; i++) add(new CapsuleGeometry(0.014, i === 0 || i === 3 ? 0.05 : 0.068, 4, 10), gold, -0.04 + i * 0.027, i === 0 || i === 3 ? 0.288 : 0.298);
    add(new CapsuleGeometry(0.017, 0.045, 4, 10), gold, 0.074, 0.228).rotation.z = -0.8;
  } else if (id === 'maker') {
    // a ball threaded through a ring: the pass that was seen
    add(new CylinderGeometry(0.012, 0.02, 0.06, 12), silver, 0, 0.09); add(new TorusGeometry(0.095, 0.013, 12, 48), silver, 0, 0.21); add(new SphereGeometry(0.042, 24, 18), gold, 0, 0.21);
  } else {
    add(new CylinderGeometry(0.02, 0.052, 0.24, 4), silver, 0, 0.18); add(new IcosahedronGeometry(0.045, 0), gold, 0, 0.335);
  }
  return g;
}

export class Gala {
  #gl: WebGLRenderer; #scene = new Scene(); #eye = new PerspectiveCamera(30, 2, 0.2, 120); #holder: HTMLElement; #crowd: Crowd; #cast: Cast; #suits: Files; #view: GalaView;
  #host: Actor; #prizes = new Map<AwardId, Group>(); #screens = new Map<AwardId, CanvasTexture>(); #screen: MeshBasicMaterial; #spot = new SpotLight('#fff0d0', 90, 30, 0.2, 0.55, 1.2); #beam: Mesh;
  #step!: Mesh; #seats!: InstancedMesh; #raf = 0; #last = 0; #resize: ResizeObserver; #env: { dispose(): void }; #said = ''; #spoken = -1; #walkDelay = 0; #colours: (club: number) => readonly [string, string];
  readonly list: Act[];
  /** seconds since the lights went down */ t = 0;
  /** told whenever another act begins or a winner is named */
  onStage: (now: Now) => void = () => {};

  constructor(holder: HTMLElement, view: GalaView, colours: (club: number) => readonly [string, string], suits: Files) {
    this.#holder = holder; this.#view = view; this.#suits = suits; this.#colours = colours; this.list = acts(view);
    const gl = (this.#gl = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.toneMapping = ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; holder.prepend(gl.domElement);
    dusk.value = 0;
    const s = this.#scene; s.background = new Color('#07090f'); s.fog = new Fog('#07090f', 16, 40);
    const pm = new PMREMGenerator(gl); this.#env = s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); s.environmentIntensity = 0.28;
    const key = new DirectionalLight('#ffe9c8', 0.9); key.position.set(3, 6, 8);
    s.add(key, new HemisphereLight('#8fa4d8', '#20150f', 0.55));
    const spot = this.#spot; spot.position.set(0, 8, 3.5); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0005; spot.shadow.normalBias = 0.03; s.add(spot, spot.target);
    this.#beam = new Mesh(new ConeGeometry(1.5, 8, 40, 1, true), new MeshBasicMaterial({ color: '#ffe6b0', transparent: true, opacity: 0.05, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, fog: false }));
    s.add(this.#beam);

    const lit = (c: string, rough = 0.55, metal = 0.1) => new MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
    const box = (w: number, h: number, d: number, m: MeshStandardMaterial | MeshLambertMaterial, x: number, y: number, z: number) => { const b = new Mesh(new BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.receiveShadow = true; s.add(b); return b; };
    box(40, 0.1, 40, lit('#14161d'), 0, -0.05, 4);
    box(14, UP, 6, lit('#1b2030', 0.28, 0.35), 0, UP / 2, -0.6);
    const rim = lit('#d9a93c', 0.3, 0.9); box(14.04, 0.05, 0.05, rim, 0, UP, 2.42); box(14.04, 0.03, 0.03, rim, 0, 0.06, 2.42);
    // two steps at the side he comes up from, and a row of small lamps along the edge
    const lamp = new MeshBasicMaterial({ color: '#ffd98a' }); for (let x = -6.6; x <= 6.6; x += 0.66) { const q = new Mesh(new SphereGeometry(0.03, 10, 8), lamp); q.position.set(x, UP - 0.14, 2.44); s.add(q); }
    // the curtain: folds of deep blue, and a gold strip either side of the screen
    const cloth = lit('#171d3d', 0.9, 0), fold = new CylinderGeometry(0.22, 0.22, 7, 12), folds = new InstancedMesh(fold, cloth, 61), m = new Matrix4();
    for (let i = 0; i < 61; i++) folds.setMatrixAt(i, m.makeTranslation((i - 30) * 0.34, 3.5 + UP, -3.7 - (i % 2) * 0.08));
    folds.receiveShadow = true; s.add(folds);
    for (const x of [-3.55, 3.55]) box(0.07, 4.6, 0.07, rim, x, 2.9, -3.35);
    for (const a of this.list) this.#screens.set(a.award, this.#words(a.award));
    this.#screen = new MeshBasicMaterial({ map: this.#screens.get(this.list[0]!.award)!, toneMapped: false });
    const screen = new Mesh(new PlaneGeometry(6.4, 2.2), this.#screen); screen.position.set(0, 3.75, -3.38); s.add(screen);
    box(6.56, 2.36, 0.04, rim, 0, 3.75, -3.42);

    // for the back row of the team
    this.#step = box(8.4, 0.35, 0.9, lit('#232a40', 0.3, 0.35), 0, UP + 0.175, -1.1); const edge = new Mesh(new BoxGeometry(8.4, 0.025, 0.025), rim); edge.position.set(0, 0.175, 0.45); this.#step.add(edge);
    // the guests, in their seats with their backs to the camera
    this.#crowd = new Crowd({ home: ['#262a36', '#e9e6de'], away: ['#1d2029', '#7a2233'], full: 1, coats: 0, polite: true });
    const seats: Seat[] = [];
    for (let row = 0; row < 6; row++) for (let i = -9; i <= 9; i++) if (Math.abs(i) > 0) seats.push({ x: i * 0.66 + (row % 2) * 0.2, y: 0, z: 4.4 + row * 1.05, turn: Math.PI, along: i, row, terrace: false, shade: 0.55 });
    const sat = this.#crowd.add(0, seats); sat.frustumCulled = false; s.add(sat); this.#seats = sat; this.#crowd.fine(true);

    this.#cast = new Cast(s, suits);
    // the man of every award, and the eleven, made before the evening begins
    for (const a of this.list) {
      for (const r of a.award === 'team' ? a.rows : a.rows.slice(0, 1)) this.#guest(r);
      if (a.award !== 'team') { const p = award(a.award); p.visible = false; s.add(p); this.#prizes.set(a.award, p); }
    }
    this.#host = this.#dress('presenter', { ...PRESENTER, look: makeLook('awards/presenter', 'ENG', PRESENTER.age, PRESENTER.g) }, ['#f2c24f', '#1b2030']);
    this.#resize = new ResizeObserver(() => this.#fit()); this.#resize.observe(holder); this.#fit();
    this.#raf = requestAnimationFrame(this.#tick);
  }

  /** what stands on the screen behind the stage */
  #words(id: AwardId): CanvasTexture {
    const name: Record<string, string> = { boot: 'GOLDEN BOOT', maker: 'PLAYMAKER', glove: 'GOLDEN GLOVE', young: 'GOLDEN BALL', manager: 'MANAGER OF THE YEAR', team: 'TEAM OF THE SEASON', ballon: 'BALLON D’OR' };
    return painted(1280, 440, (p) => {
      const back = p.createLinearGradient(0, 0, 0, 440); back.addColorStop(0, '#10173a'); back.addColorStop(1, '#070a1a'); p.fillStyle = back; p.fillRect(0, 0, 1280, 440);
      p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillStyle = '#f2c24f'; p.fillRect(440, 92, 400, 4); p.font = '600 40px system-ui, sans-serif'; p.fillText(`AWARDS NIGHT ${this.#view.year + 1}`, 640, 56);
      p.fillStyle = '#ffffff'; p.font = '800 104px system-ui, sans-serif'; p.fillText(name[id]!, 640, 176, 1180);
    });
  }

  #guest(r: AwardRow): Actor | undefined {
    const key = r.player === undefined ? `m${r.club}` : `p${r.player}`, who = this.#view.people[key];
    return this.#cast.all.get(key) ?? (who ? this.#dress(key, who, [...this.#colours(r.club)] as [string, string]) : undefined);
  }
  #dress(key: string, who: GalaView['people'][string], tie: [string, string]): Actor {
    const worn: Outfit = outfit(this.#suits, { is: 'suit', c: who.id % 4 }, tie);
    return this.#cast.add(key, who, [...worn.parts, 'boots'], worn.clothes, () => worn.end());
  }

  /** to the beginning of an act; past the last, to the end */
  go(n: number): void { this.t = startOf(this.list, Math.min(n, this.list.length)); }

  #fit(): void { const w = this.#holder.clientWidth, h = this.#holder.clientHeight; if (!w || !h) return; this.#gl.setSize(w, h); this.#eye.aspect = w / h; this.#eye.updateProjectionMatrix(); }

  #tick = (now: number): void => {
    this.#raf = requestAnimationFrame(this.#tick);
    const dt = this.#last ? Math.min(0.05, (now - this.#last) / 1000) : 1 / 60; this.#last = now; const t = (this.t += dt), cast = this.#cast, here = at(this.list, t);
    cast.t = t;
    const said = `${here.act}/${here.named}`; if (said !== this.#said) { this.#said = said; this.onStage({ act: here.act, named: here.named }); }
    // after the last act the winner of it stays where he is
    const over = here.act >= this.list.length, n = over ? this.list.length - 1 : here.act, a = this.list[n]!, into = over ? LONG(a.award) + here.into : here.into, named = into - NAMED(a.award);
    // Announce the winner as the card changes, then let the name finish before he starts up the steps.
    if (!over && a.award !== 'team' && here.named && this.#spoken !== here.act) {
      this.#spoken = here.act;
      const announcement = `${a.award === 'ballon' ? 'The Ballon d’Or' : a.award === 'young' ? 'The Golden Ball' : a.award === 'glove' ? 'The Golden Glove' : a.award === 'boot' ? 'The Golden Boot' : a.award === 'maker' ? 'Playmaker of the Year' : 'Manager of the Year'} goes to ${a.rows[0]!.name}.`;
      if (announcement && typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined') {
        const words = announcement.trim().split(/\s+/).length;
        this.#walkDelay = Math.min(3.6, Math.max(1.8, words * 0.34));
        const voice = new SpeechSynthesisUtterance(announcement); voice.lang = 'en-GB'; voice.rate = 0.92; voice.volume = 0.9;
        voice.onend = () => { this.#walkDelay = 0.2; };
        speechSynthesis.cancel(); speechSynthesis.speak(voice);
      } else this.#walkDelay = 0;
    }
    const walking = named - this.#walkDelay;
    this.#screen.map = this.#screens.get(a.award)!;
    const seen = new Set<Actor>();
    let lead = new Vector3(0, UP + 1.3, 0), light = 0;
    if (a.award === 'team') {
      // five in front, the goalkeeper in the middle of them, and six on the step behind, in the gaps
      const places: [number, number][] = [[0, 0], [-2, 0], [-1, 0], [1, 0], [2, 0], [-2.5, 1], [-1.5, 1], [-0.5, 1], [0.5, 1], [1.5, 1], [2.5, 1]];
      a.rows.forEach((r, i) => { const g = this.#guest(r); if (!g) return; seen.add(g); const [x, back] = places[i] ?? [0, 0]; cast.stand(g, x, UP + back * 0.35, back ? -1.05 : 0.3, 0, dt, into > 6 && (i + Math.floor(into / 2.5)) % 3 === 0 ? cast.claps(g) : undefined); });
      light = smooth(named / 1.5);
    } else {
      const g = this.#guest(a.rows[0]!), host = this.#host, prize = this.#prizes.get(a.award)!;
      /** seconds since he reached her */
      const since = walking - WALK, mix = (from: number, to: number, u: number) => from + (to - from) * u;
      const wrists = (of: Actor, yaw: number) => new Vector3().setFromMatrixPosition(of.man.bone('wrist.L').matrixWorld).add(new Vector3().setFromMatrixPosition(of.man.bone('wrist.R').matrixWorld)).multiplyScalar(0.5).add(new Vector3(0.05 * Math.sin(yaw), -0.05, 0.05 * Math.cos(yaw)));
      const offer = smooth(since / 0.7), handed = smooth((since - 0.7) / 0.6), round = smooth((since - 1.4) / 0.7);
      // she waits with it, turned a little his way, meets him with it, and claps
      const hers = mix(mix(-0.4, -1.27, smooth(since + 1)), -0.35, round);
      seen.add(host);
      cast.stand(host, HERS, UP, 0.5, hers, dt, since > 1.5 ? cast.claps(host) : hands(0.11, 1.17, mix(0.29, 0.39, offer)));
      prize.visible = true;
      let held = handed < 1 ? wrists(host, hers) : undefined;
      if (g && walking >= 0) {
        seen.add(g);
        const u = Math.min(1, walking / WALK);
        if (u < 1) cast.walk(g, mix(FROM, HIS, u), UP, 0.5, (HIS - FROM) / WALK, 0, dt);
        else {
          const his = mix(mix(Math.PI / 2, 1.27, smooth(since / 0.6)), 0, round);
          // the best player then lifts his over his head
          const up = a.award === 'ballon' ? smooth((since - 2.6) / 1.2) : 0;
          const takes = hands(0.11 - 0.033 * up, 1.17 + 0.9 * up, mix(0.39, 0.29, round) - 0.19 * up);
          // his hands come up from his sides to meet it
          for (const [v, side] of [[takes.L, 1], [takes.R, -1]] as const) v.lerp(new Vector3(side * 0.22, 0.86, 0.06), 1 - offer);
          cast.stand(g, HIS, UP, 0.5, his, dt, takes);
          if (handed >= 1) held = wrists(g, his); else if (handed > 0) held = held!.lerp(wrists(g, his), handed);
        }
      }
      if (held) prize.position.copy(held);
      lead = new Vector3(walking < 0 ? HERS : mix((mix(FROM, HIS, Math.min(1, walking / WALK)) + HERS) / 2, HIS + 0.15, round), UP + 1.3, 0.5); light = walking < 0 ? 0.55 : 1;
    }
    for (const g of this.#cast.all.values()) if (!seen.has(g)) g.man.group.visible = false;
    for (const [id, p] of this.#prizes) if (id !== a.award) p.visible = false;
    this.#step.visible = a.award === 'team'; this.#seats.visible = a.award !== 'team';
    this.#spot.target.position.set(lead.x, UP, lead.z); this.#spot.position.set(lead.x * 0.6, 8, 3.5); this.#spot.intensity = 90 * light;
    const from = new Vector3(lead.x * 0.75, 8.2, 2.4), down = from.clone().sub(new Vector3(lead.x, UP, lead.z));
    this.#beam.position.set(lead.x, UP, lead.z).addScaledVector(down, 0.5); this.#beam.scale.set(a.award === 'team' ? 2.6 : 1.1, down.length() / 8, a.award === 'team' ? 1 : 0.9); this.#beam.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), down.normalize()));
    (this.#beam.material as MeshBasicMaterial).opacity = 0.05 * light;
    const clap = named > 0.3 && named < WALK + 5;
    this.#crowd.update(dt, { joy: [clap ? 1 : 0, clap ? 1 : 0], tense: [0, 0], gloom: [0, 0], groans: [0, 0], gone: [0, 0], scarves: [0, 0] });
    this.#look(a.award, into, named, lead);
    this.#gl.render(this.#scene, this.#eye);
  };

  /** from the back of the hall while the names are read, then close to the winner */
  #look(id: AwardId, into: number, named: number, lead: Vector3): void {
    const eye = this.#eye, place = (x: number, y: number, z: number, to: Vector3, fov: number) => { eye.position.set(x, y, z); eye.lookAt(to); if (eye.fov !== fov) { eye.fov = fov; eye.updateProjectionMatrix(); } };
    // the seats are cleared for the team; close up the camera stands in front of the first row, or their hands would be in the way
    if (id === 'team') { const u = smooth(into / LONG(id)); place(-0.9 + 1.5 * u, 2.3, 9.6 - 0.5 * u, new Vector3(0, 1.75, -0.4), 27); return; }
    if (named < WALK - 0.6) { const u = smooth(into / (NAMED(id) + WALK)); place(1.6 - 1.2 * u, 3.3 - 0.4 * u, 14 - 3 * u, new Vector3(0, 2.2, -1), 33); return; }
    const u = smooth((named - WALK + 0.6) / 5), high = id === 'ballon' ? smooth((named - WALK - 2.9) / 1.2) : 0;
    place(1.3 - 1.5 * u, UP + 1.55, 3.9 - 0.5 * u + 0.3 * high, new Vector3(lead.x + 0.05, UP + 1.3 + 0.25 * high, lead.z), 36);
  }

  end(): void {
    cancelAnimationFrame(this.#raf); this.#resize.disconnect();
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    this.#cast.end();
    for (const t of this.#screens.values()) t.dispose();
    this.#scene.traverse((o) => { const m = o as Mesh; (m.geometry as BufferGeometry | undefined)?.dispose(); });
    this.#env.dispose(); this.#spot.dispose(); this.#gl.dispose(); this.#gl.domElement.remove();
  }
}
