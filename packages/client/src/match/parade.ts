/**
 * The champions' bus: everybody at the club on the open top deck with the league trophy, through a street full of their own
 * people. Watched from Home once the season is over. The bus stands still and the street goes past it, so the men on it stay
 * where they were put. Plan: Awards and Ceremonies (v1), step 3.
 */
import {
  ACESFilmicToneMapping, BoxGeometry, type BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial,
  MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, Shape, ShapeGeometry, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { PoseName } from '@bl/art';
import type { ClubView, ParadeView } from '@bl/server/protocol';
import { shod } from './boots-real.ts';
import { hold, onCup } from './ceremony.ts';
import { Cloth } from './cloth.ts';
import { Crowd } from './crowd.ts';
import { gloved } from './gloves.ts';
import { Man, Wardrobe } from './man.ts';
import type { Files } from './men-files.ts';
import { Library, Mover } from './motion.ts';
import { type Outfit, outfit } from './outfits.ts';
import { grow, recipe } from './people.ts';
import { dusk } from './shade.ts';
import type { Seat } from './stands.ts';
import { medal, trophy } from './trophy.ts';

/** how high the top deck is, and how long one stretch of street before it comes round again */
const DECK = 2.75, STRETCH = 60, SPEED = 2.2;
/** seconds after which the camera has been through all its places */
export const ROUND = 30;
const smooth = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
const surname = (n: string): string => n.split(' ').slice(1).join(' ') || n;
/** the same street every time */
const dice = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

const painted = (w: number, h: number, draw: (p: CanvasRenderingContext2D) => void): CanvasTexture => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
const box = (into: Group, w: number, h: number, d: number, m: MeshLambertMaterial | MeshStandardMaterial, x: number, y: number, z: number) => { const b = new Mesh(new BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; into.add(b); return b; };

/** One stretch of the street: road and pavements, houses on the far side with their windows, lamp posts, and bunting in the club's colours */
function street(colours: readonly [string, string], seed: number): Group {
  const g = new Group(), rnd = dice(seed), lit = (c: string) => new MeshLambertMaterial({ color: c });
  const flat = (w: number, d: number, m: MeshLambertMaterial, z: number, y: number) => { const p = new Mesh(new PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(0, y, z); p.receiveShadow = true; g.add(p); };
  flat(STRETCH, 9, lit('#4a4d52'), 0, 0); flat(STRETCH, 9, lit('#a7a39b'), -9, 0.02); flat(STRETCH, 14, lit('#a7a39b'), 11.5, 0.02);
  for (let x = -STRETCH / 2; x < STRETCH / 2; x += 6) { const line = new Mesh(new PlaneGeometry(2.6, 0.16), lit('#e8e4da')); line.rotation.x = -Math.PI / 2; line.position.set(x + 1.5, 0.008, 3.4); g.add(line); }
  const walls = ['#b0674f', '#c9a183', '#e3d8c2', '#a9705a', '#d4c0a0', '#ece5d6', '#955a48', '#9fa9b0'];
  for (let x = -STRETCH / 2; x < STRETCH / 2 - 1; ) {
    const wide = Math.min(STRETCH / 2 - x, 5 + Math.floor(rnd() * 3) * 1.5), floors = 2 + Math.floor(rnd() * 3), high = floors * 2.9 + 0.6, wall = walls[Math.floor(rnd() * walls.length)]!, shop = rnd() < 0.5;
    const map = painted(256, Math.round((256 * high) / wide), (p) => {
      const k = 256 / wide, H = high * k; p.fillStyle = wall; p.fillRect(0, 0, 256, H);
      const many = Math.max(2, Math.floor(wide / 1.9)), step = wide / many;
      for (let f = 0; f < floors; f++) for (let i = 0; i < many; i++) {
        const wx = (i + 0.5) * step * k, wy = H - (f * 2.9 + 2.3) * k;
        if (f === 0 && shop) continue;
        p.fillStyle = '#f4efe4'; p.fillRect(wx - 0.52 * k, wy - 0.06 * k, 1.04 * k, 1.56 * k); p.fillStyle = rnd() < 0.25 ? '#c8d6e2' : '#34404d'; p.fillRect(wx - 0.44 * k, wy, 0.88 * k, 1.42 * k); p.fillStyle = '#f4efe4'; p.fillRect(wx - 0.44 * k, wy + 0.68 * k, 0.88 * k, 0.07 * k);
      }
      if (shop) { p.fillStyle = '#262b33'; p.fillRect(0.25 * k, H - 2.5 * k, (wide - 0.5) * k, 2.5 * k); p.fillStyle = rnd() < 0.5 ? colours[0] : '#7d3b36'; p.fillRect(0.25 * k, H - 2.95 * k, (wide - 0.5) * k, 0.5 * k); p.fillStyle = '#8fa4b5'; p.fillRect(0.5 * k, H - 2.2 * k, (wide - 2) * k, 1.8 * k); }
      // a flag out of a window here and there
      if (rnd() < 0.4) { const fx = (0.6 + rnd() * (wide - 2.4)) * k, fy = H - (floors - 1) * 2.9 * k; p.fillStyle = colours[0]; p.fillRect(fx, fy, 1.5 * k, 0.9 * k); p.fillStyle = colours[1]; p.fillRect(fx, fy + 0.34 * k, 1.5 * k, 0.22 * k); }
    });
    const plain = lit(wall), front = new MeshLambertMaterial({ map }), house = new Mesh(new BoxGeometry(wide - 0.04, high, 6), [plain, plain, plain, plain, front, plain]); house.position.set(x + wide / 2, high / 2, -16.5); house.castShadow = house.receiveShadow = true; g.add(house);
    const tiles = lit(rnd() < 0.5 ? '#6d4638' : '#47505c'); for (const s of [-1, 1]) { const roof = box(g, wide - 0.02, 0.14, 3.5, tiles, x + wide / 2, high + 0.85, -16.5 + s * 1.6); roof.rotation.x = s * 0.5; }
    box(g, 0.5, 1.2, 0.6, plain, x + 0.8 + rnd() * (wide - 1.6), high + 1.6, -16.5);
    x += wide;
  }
  const post = lit('#2b3038');
  for (let x = -STRETCH / 2 + 5; x < STRETCH / 2; x += 15) {
    box(g, 0.14, 7.4, 0.14, post, x, 3.7, -12.6);
    // a string of little flags from each post to the next
    const tri = new Shape(); tri.moveTo(-0.17, 0); tri.lineTo(0.17, 0); tri.lineTo(0, -0.36); tri.closePath(); const flag = new ShapeGeometry(tri), many = 30, flags = new InstancedMesh(flag, new MeshLambertMaterial({ side: DoubleSide }), many), at = new Matrix4();
    for (let i = 0; i < many; i++) { const u = (i + 0.5) / many; flags.setMatrixAt(i, at.makeTranslation(x + u * 15, 7.3 - 1.1 * 4 * u * (1 - u), -12.5)); flags.setColorAt(i, new Color(colours[i % 2]!)); }
    g.add(flags);
  }
  return g;
}

/** The open-top bus in the club's colours, its nose towards +x, with the words on the side that the camera sees */
function bus(name: string, colours: readonly [string, string]): { group: Group; wheels: Mesh[] } {
  const g = new Group(), [main, second] = colours, lit = (c: string) => new MeshStandardMaterial({ color: c, roughness: 0.42, metalness: 0.15 }), body = lit(main), trim = lit(second), dark = lit('#1a212b'), tyre = lit('#14161a'), metal = new MeshStandardMaterial({ color: '#cfd4da', roughness: 0.3, metalness: 0.8 });
  const L = 13.4, W = 3;
  box(g, L, 1.05, W, body, 0, 1.02, 0); box(g, L, 0.62, W - 0.06, dark, 0, 1.86, 0); box(g, L, DECK - 2.17, W, body, 0, (DECK + 2.17) / 2, 0); box(g, L + 0.04, 0.1, W + 0.04, trim, 0, 1.55, 0);
  for (let x = -L / 2 + 0.1; x <= L / 2; x += (L - 0.2) / 8) box(g, 0.12, 0.62, W, body, x, 1.86, 0);
  box(g, L, 0.04, W - 0.1, dark, 0, DECK + 0.02, 0);
  // the side of the deck: a panel, and a rail to hold on to
  for (const z of [-W / 2 + 0.04, W / 2 - 0.04]) { box(g, L, 0.55, 0.08, body, 0, DECK + 0.28, z); box(g, L, 0.05, 0.05, metal, 0, DECK + 0.95, z); for (let x = -L / 2 + 0.05; x <= L / 2; x += (L - 0.1) / 11) box(g, 0.05, 0.4, 0.05, metal, x, DECK + 0.74, z); }
  for (const x of [-L / 2 + 0.04, L / 2 - 0.04]) { box(g, 0.08, 0.55, W, body, x, DECK + 0.28, 0); box(g, 0.05, 0.05, W, metal, x, DECK + 0.95, 0); }
  box(g, 0.06, 0.9, W - 0.5, dark, L / 2 + 0.01, 1.9, 0); for (const z of [-0.95, 0.95]) box(g, 0.08, 0.16, 0.4, lit('#fff3c4'), L / 2 + 0.01, 0.85, z);
  const wheels: Mesh[] = [];
  for (const x of [-L / 2 + 2.3, L / 2 - 2.3]) for (const z of [-W / 2 + 0.12, W / 2 - 0.12]) {
    const w = new Mesh(new CylinderGeometry(0.55, 0.55, 0.4, 28), tyre); w.rotation.x = Math.PI / 2; w.position.set(x, 0.55, z); w.castShadow = true; const hub = new Mesh(new CylinderGeometry(0.24, 0.24, 0.44, 6), metal); w.add(hub); g.add(w); wheels.push(w);
  }
  // how bright the colour looks, which its lightness does not say: yellow is bright, blue is not
  const c = new Color(main), light = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 0.3, words = painted(2048, 150, (p) => { p.fillStyle = main; p.fillRect(0, 0, 2048, 150); p.fillStyle = second; p.fillRect(0, 134, 2048, 16); p.fillStyle = light ? '#14161c' : '#ffffff'; p.font = '800 92px system-ui, sans-serif'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText(`CHAMPIONS · ${name.toUpperCase()}`, 1024, 70, 1960); });
  const banner = new Mesh(new PlaneGeometry(11.6, 11.6 * (150 / 2048)), new MeshLambertMaterial({ map: words, emissive: '#3a3a3a', emissiveMap: words })); banner.position.set(0, 2.46, W / 2 + 0.012); g.add(banner);
  return { group: g, wheels };
}

/** the people along both pavements of one stretch, standing four and three deep */
function people(seed: number): Seat[] {
  const rnd = dice(seed + 11), out: Seat[] = [];
  for (const [from, rows, turn, up] of [[-6.4, 6, 0, 0.16], [7.2, 4, Math.PI, 0]] as const) for (let row = 0; row < rows; row++) for (let x = -STRETCH / 2 + 0.3; x < STRETCH / 2; x += 0.62) if (rnd() > 0.06) out.push({ x: x + (rnd() - 0.5) * 0.3, y: 0.02 + row * up, z: from + (turn ? 1 : -1) * (row * 0.75 + rnd() * 0.25), turn, along: x, row, terrace: true, shade: 1 });
  return out;
}

interface Rider { man: Man; mover: Mover; cloth: Cloth; x: number; z: number; pose: PoseName; since: number; k: number; captain: boolean; keeper: boolean; end: () => void }

export class Parade {
  #gl: WebGLRenderer; #scene = new Scene(); #eye = new PerspectiveCamera(32, 2, 0.5, 300); #holder: HTMLElement; #crowd: Crowd; #streets: Group[]; #wheels: Mesh[]; #cup = trophy('title'); #men: Rider[] = []; #wardrobes: Wardrobe[]; #lib: Library;
  #paper: InstancedMesh; #bits: number[][] = []; #raf = 0; #last = 0; #resize: ResizeObserver; #sun = new DirectionalLight('#fff1d8', 2.4); #env: { dispose(): void };
  /** seconds since it set off */ t = 0;
  constructor(holder: HTMLElement, view: ParadeView, club: ClubView, files: Files, suits: Files) {
    this.#holder = holder;
    const colours = [club.kits.home.shirt, club.kits.home.second] as const, gl = (this.#gl = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.toneMapping = ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; holder.prepend(gl.domElement);
    dusk.value = 0;
    const s = this.#scene; s.background = new Color('#a9c8e8'); s.fog = new Fog('#a9c8e8', 45, 110);
    const pm = new PMREMGenerator(gl); this.#env = s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); s.environmentIntensity = 0.35;
    const sun = this.#sun; sun.position.set(14, 30, 26); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; const c = sun.shadow.camera; c.left = c.bottom = -22; c.right = c.top = 22; c.near = 1; c.far = 90;
    s.add(sun, new HemisphereLight('#dfecff', '#6d6355', 1.35));
    this.#crowd = new Crowd({ home: colours, away: colours, full: 1, coats: 0.05 });
    this.#streets = [0, 1, 2].map((k) => { const g = street(colours, 77); const fans = this.#crowd.add([0, 2, 3][k]!, people(5)); fans.frustumCulled = false; g.add(fans); g.position.x = (k - 1) * STRETCH; s.add(g); return g; });
    this.#crowd.fine(true);
    const ride = bus(club.name, colours); this.#wheels = ride.wheels; s.add(ride.group);
    const cup = this.#cup; s.add(cup);
    const w = new Wardrobe(files), dressed = new Wardrobe(suits); this.#wardrobes = [w, dressed]; this.#lib = new Library(files);
    const captain = view.players.find((p) => p.captain) ?? view.players[0]!, others = view.players.filter((p) => p !== captain);
    // thirteen along the near rail, the captain in the middle of them, the others behind
    const near = [-1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6].map((k) => ({ x: k * 0.98, z: 0.78 })), far = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6, -0.5, 0.5, -1.5, 1.5, -2.5, 2.5, -3.5].map((x, i) => ({ x: x * 0.98, z: i < 13 ? -0.62 : 0.05 }));
    const places = [...near, ...far];
    const add = (p: ParadeView['players'][number] | undefined, at: { x: number; z: number }, k: number, lead = false) => {
      const boss = view.manager, who = p ?? { id: boss.id, name: boss.name, number: 0, age: boss.coach ?? 45, look: boss.look, g: boss.g }, kit = p?.keeper ? club.kits.keeper : club.kits.home, person = { ...who, clothes: kit };
      let man: Man, worn: Outfit | undefined;
      if (!p) { const r = recipe(person, false, suits); worn = outfit(suits, boss.look.wear ?? { is: 'suit', c: boss.id % 4 }, colours as [string, string]); man = new Man(dressed, grow(suits, r, false, [...worn.parts, 'boots']), dressed.skins(r), worn.clothes); }
      else { const r = recipe(person, !!p.keeper, files); man = new Man(w, grow(p.keeper ? gloved(shod(files, p.id), p.id) : shod(files, p.id), r, p.keeper), w.skins(r), { shirt: w.shirt(p.id, kit, surname(p.name), p.number), ...w.kit(kit, p.number), boots: w.bootsFor(p.id), ...(p.keeper && { gloves: w.gloves(kit, p.id) }) }); }
      man.among(); man.level(lead ? 0 : p ? 1 : 0); s.add(man.group); medal(man, (p ? files : suits).order, 'title', worn?.parts);
      this.#men.push({ man, mover: new Mover(this.#lib, k + 40), cloth: new Cloth(), x: at.x, z: at.z, pose: 'stand', since: 0, k, captain: lead, keeper: !!p?.keeper, end: () => { man.end(); worn?.end(); } });
    };
    add(captain, { x: 0, z: 0.86 }, 0, true);
    // the manager stands beside him
    add(undefined, places[0]!, 1);
    others.slice(0, places.length - 1).forEach((p, i) => add(p, places[i + 1]!, i + 2));
    // paper in the air, in their colours
    const paper = (this.#paper = new InstancedMesh(new PlaneGeometry(0.07, 0.11), new MeshLambertMaterial({ side: DoubleSide, emissive: '#444' }), 900)), rnd = dice(3), tones = [colours[0], colours[1], '#f5d77a', '#ffffff'];
    for (let i = 0; i < 900; i++) { paper.setColorAt(i, new Color(tones[i % 4]!)); this.#bits.push([rnd() * 40 - 20, rnd() * 11, rnd() * 18 - 7, 0.4 + rnd() * 0.7, rnd() * 6.3]); }
    paper.frustumCulled = false; s.add(paper);
    this.#resize = new ResizeObserver(() => this.#fit()); this.#resize.observe(holder); this.#fit();
    this.#raf = requestAnimationFrame(this.#tick);
  }
  #fit(): void { const w = this.#holder.clientWidth, h = this.#holder.clientHeight; if (!w || !h) return; this.#gl.setSize(w, h); this.#eye.aspect = w / h; this.#eye.updateProjectionMatrix(); }
  #tick = (now: number): void => {
    this.#raf = requestAnimationFrame(this.#tick);
    const dt = this.#last ? Math.min(0.05, (now - this.#last) / 1000) : 1 / 60; this.#last = now; const t = (this.t += dt);
    for (const [k, g] of this.#streets.entries()) g.position.x = (k - 1) * STRETCH - ((t * SPEED) % STRETCH);
    for (const w of this.#wheels) w.rotation.y = -t * (SPEED / 0.55);
    this.#crowd.update(dt, { joy: [1, 1], tense: [0.6, 0.6], gloom: [0, 0], groans: [0, 0], gone: [0, 0], scarves: [1, 1] });
    const lead = this.#men[0]!, up = 1 - 0.55 * smooth(Math.sin(t * 0.7) * 3 - 2), h = hold(up);
    for (const m of this.#men) {
      // everybody has his own time for waving, clapping and jumping
      const at = (t + m.k * 1.37) % 9, pose: PoseName = m.captain ? 'stand' : at < 3 ? 'applaud' : at < 4.6 ? 'celebrate' : at < 6 ? 'thanks' : at < 7.4 ? (m.k % 2 ? 'fist' : 'hop') : 'stand';
      if (m.pose !== pose) { m.pose = pose; m.since = 0; } else m.since += dt;
      // he is posed on the ground and then stood on the deck, so his hands are aimed from down there
      const reach = m.captain ? onCup([m.x, h.y, m.z + h.z], 1, up) : undefined;
      m.mover.step(m.man, { x: m.x, z: m.z, vx: 0, vz: 0, size: 1, dt, pose, since: m.since, ball: new Vector3(m.x * 0.6, 1.6, 30), ballSpeed: 0, owns: false, keeper: false, still: true, calm: true, who: m.k + 40, detail: m.captain ? 0 : 1, ...(reach && { reach }) });
      m.man.group.position.y += DECK; m.man.group.updateMatrixWorld(true); m.cloth.step(m.man, dt, true);
    }
    const at = (n: string) => new Vector3().setFromMatrixPosition(lead.man.bone(n).matrixWorld), between = at('wrist.L').add(at('wrist.R')).multiplyScalar(0.5);
    this.#cup.position.set(between.x, between.y - 0.22, between.z + 0.03);
    const paper = this.#paper, spot = new Vector3(), turn = new Quaternion(), one = new Vector3(1, 1, 1), M = new Matrix4(), axis = new Vector3();
    for (const [i, [x, y, z, fall, way]] of (this.#bits as [number, number, number, number, number][]).entries()) {
      spot.set(x + 0.4 * Math.sin(t * 1.6 + way), 11 - ((y + t * fall) % 11), z + 0.3 * Math.cos(t * 1.2 + way)); turn.setFromAxisAngle(axis.set(Math.sin(way), 0.6, Math.cos(way)).normalize(), t * 3 * fall + way); paper.setMatrixAt(i, M.compose(spot, turn, one));
    }
    paper.instanceMatrix.needsUpdate = true;
    this.#look(t % ROUND);
    this.#gl.render(this.#scene, this.#eye);
  };
  /** three places for the camera, ten seconds each: the whole bus coming, the captain, and from up above the street */
  #look(t: number): void {
    const eye = this.#eye, u = smooth((t % 10) / 10), which = Math.floor(t / 10);
    const [from, to, fov] = which === 0 ? [new Vector3(15 - 5 * u, 4.6, 15), new Vector3(0.5, 3.1, 0), 36] : which === 1 ? [new Vector3(-2.5 + 3 * u, 4.6, 9.5 - u), new Vector3(0, 4.25, 0), 30] : [new Vector3(-17 + 4 * u, 9.5, 13), new Vector3(1, 2.8, -2), 36];
    eye.position.copy(from as Vector3); eye.lookAt(to as Vector3); if (eye.fov !== fov) { eye.fov = fov as number; eye.updateProjectionMatrix(); }
  }
  end(): void {
    cancelAnimationFrame(this.#raf); this.#resize.disconnect();
    for (const m of this.#men) m.end(); for (const w of this.#wardrobes) w.end();
    this.#scene.traverse((o) => { const m = o as Mesh; (m.geometry as BufferGeometry | undefined)?.dispose(); });
    this.#env.dispose(); this.#sun.dispose(); this.#gl.dispose(); this.#gl.domElement.remove();
  }
}
