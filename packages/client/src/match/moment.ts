/**
 * Two smaller moments. A new man holds up the club's shirt with his name and number, in front of the cameras. A man who stops
 * after years at the club is carried off the pitch on two shoulders while the others clap him out. moment.tsx puts the words
 * over it. Plan: Awards and Ceremonies (v1), step 5.
 */
import {
  ACESFilmicToneMapping, BoxGeometry, type BufferGeometry, CanvasTexture, Color, DirectionalLight, Fog, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ClubView, SmallMoment } from '@bl/server/protocol';
import { type Actor, Cast, hands, type Legs } from './actors.ts';
import { shod } from './boots-real.ts';
import { Crowd } from './crowd.ts';
import type { Files } from './men-files.ts';
import { outfit } from './outfits.ts';
import { dusk } from './shade.ts';
import type { Seat } from './stands.ts';

const smooth = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
const surname = (n: string): string => n.split(' ').slice(1).join(' ') || n;
const painted = (w: number, h: number, draw: (p: CanvasRenderingContext2D) => void): CanvasTexture => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };

/** how fast they carry him, how long they walk, and where they set off */
const PACE = 0.55, WALKS = 16, FROM = -9;
/** how high above the grass the feet of the carried man's figure are, which puts him on their shoulders */
const PERCH = 0.66;

export class Moment {
  #gl: WebGLRenderer; #scene = new Scene(); #eye = new PerspectiveCamera(32, 2, 0.3, 200); #holder: HTMLElement; #cast: Cast; #shirtCast: Cast | undefined; #env: { dispose(): void }; #sun = new DirectionalLight('#fff1d8', 1.6);
  #raf = 0; #last = 0; #resize: ResizeObserver; #what: SmallMoment; #crowd: Crowd | undefined; #shirt: Actor | undefined; #flashes: PointLight[] = [];
  /** seconds since it began */ t = 0;

  constructor(holder: HTMLElement, what: SmallMoment, club: ClubView, files: Files, kitFiles = files) {
    this.#holder = holder; this.#what = what;
    const colours = [club.kits.home.shirt, club.kits.home.second] as const, signing = what.kind === 'signing', gl = (this.#gl = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.toneMapping = ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; holder.prepend(gl.domElement);
    dusk.value = 0;
    const s = this.#scene; s.background = new Color(signing ? '#10141f' : '#9fc0e4'); s.fog = new Fog(signing ? '#10141f' : '#9fc0e4', 40, 110);
    const pm = new PMREMGenerator(gl); this.#env = s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); s.environmentIntensity = 0.3;
    const sun = this.#sun; sun.position.set(5, 12, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; const c = sun.shadow.camera; c.left = c.bottom = -12; c.right = c.top = 12;
    s.add(sun, new HemisphereLight('#dfe8ff', signing ? '#2a2430' : '#4d6b35', signing ? 0.9 : 1.3));
    const lambert = (c: string) => new MeshLambertMaterial({ color: c });
    const box = (w: number, h: number, d: number, m: MeshLambertMaterial | MeshStandardMaterial, x: number, y: number, z: number) => { const b = new Mesh(new BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.receiveShadow = true; s.add(b); return b; };
    this.#cast = new Cast(s, files);
    if (signing) {
      // the club's wall before which every new man is shown
      const wall = painted(1600, 800, (p) => {
        p.fillStyle = '#f4f2ee'; p.fillRect(0, 0, 1600, 800); p.textAlign = 'center'; p.textBaseline = 'middle';
        for (let row = 0; row < 7; row++) for (let i = -1; i < 5; i++) { const x = i * 360 + (row % 2) * 180 + 150, y = 60 + row * 120; p.fillStyle = (row + i) % 2 ? '#1d2330' : colours[0] === '#ffffff' ? colours[1] : colours[0]; p.font = '800 34px system-ui, sans-serif'; p.fillText((row + i) % 2 ? 'BROTHERS LEAGUE' : club.name.toUpperCase(), x, y, 300); }
      });
      const back = new Mesh(new PlaneGeometry(8, 4), new MeshLambertMaterial({ map: wall })); back.position.set(0, 2, -1.1); back.receiveShadow = true; s.add(back);
      box(20, 0.1, 12, lambert('#2a2f3d'), 0, -0.05, 2);
      const worn = outfit(files, { is: 'suit', c: what.id % 4 }, colours as [string, string]);
      this.#cast.add('him', what, [...worn.parts, 'boots'], worn.clothes, () => worn.end());
      // Reuse the game's own skinned, printed kit mesh. Hide its mannequin so only the real garment remains.
      this.#shirtCast = new Cast(s, kitFiles);
      const kit = club.kits.home, wardrobe = this.#shirtCast.wardrobe, print = wardrobe.shirt(what.id, kit, surname(what.name), what.number);
      const jersey = this.#shirtCast.add('held-shirt', what, ['shirt'], { shirt: print, ...wardrobe.kit(kit, what.number), boots: wardrobe.bootsFor(what.id) });
      jersey.man.group.traverse((o) => { if (o instanceof Mesh && o.material !== print) o.visible = false; }); this.#shirt = jersey;
      for (const x of [-2.6, 2.8, -1.2]) { const f = new PointLight('#eaf2ff', 0, 12, 1.4); f.position.set(x, 1.5, 3.4); s.add(f); this.#flashes.push(f); }
    } else {
      // the pitch in its stripes, the boards, and a stand full of their own people
      for (let i = -12; i < 12; i++) box(60, 0.1, 2, lambert(i % 2 ? '#3f7d33' : '#498c3a'), 0, -0.05, i * 2 + 1);
      box(60, 0.9, 0.15, lambert(colours[0]), 0, 0.45, -14);
      for (let row = 0; row < 12; row++) box(60, 0.5 + row * 0.45, 0.85, lambert('#6d737c'), 0, (0.5 + row * 0.45) / 2, -15 - row * 0.85);
      this.#crowd = new Crowd({ home: colours, away: colours, full: 1, coats: 0.05 });
      const seats: Seat[] = [];
      for (let row = 0; row < 12; row++) for (let i = -30; i <= 30; i++) seats.push({ x: i * 0.62 + (row % 2) * 0.25, y: 0.5 + row * 0.45, z: -15 - row * 0.85, turn: 0, along: i, row, terrace: false, shade: 0.9 });
      const stand = this.#crowd.add(0, seats); stand.frustumCulled = false; s.add(stand); this.#crowd.fine(true);
      const w = this.#cast.wardrobe, kit = club.kits.home;
      const dress = (key: string, p: { id: number; name: string; number: number; age: number; look: SmallMoment['look'] }, slot: number) => this.#cast.add(key, p, undefined, { shirt: w.shirt(slot, kit, surname(p.name), p.number), ...w.kit(kit, p.number), boots: w.bootsFor(p.id) }, () => {}, shod(files, p.id));
      dress('him', what, 0);
      (what.mates ?? []).forEach((p, i) => dress(`mate${i}`, p, i + 1));
    }
    this.#resize = new ResizeObserver(() => this.#fit()); this.#resize.observe(holder); this.#fit();
    this.#raf = requestAnimationFrame(this.#tick);
  }

  #fit(): void { const w = this.#holder.clientWidth, h = this.#holder.clientHeight; if (!w || !h) return; this.#gl.setSize(w, h); this.#eye.aspect = w / h; this.#eye.updateProjectionMatrix(); }
  #look(eye: Vector3, at: Vector3, fov: number): void { const e = this.#eye; e.position.copy(eye); e.lookAt(at); if (e.fov !== fov) { e.fov = fov; e.updateProjectionMatrix(); } }

  /** he stands with it low, lifts it to his chest, and turns a little to each side for the cameras */
  #signs(dt: number): void {
    const t = this.t, him = this.#cast.all.get('him')!, up = smooth((t - 1.2) / 1.3), turn = t < 3.5 ? 0 : 0.28 * Math.sin((t - 3.5) * 0.7);
    this.#cast.stand(him, 0, 0, 0, turn, dt, hands(0.27, 0.92 + 0.45 * up, 0.3 + 0.04 * up));
    const wrist = (n: string) => new Vector3().setFromMatrixPosition(him.man.bone(n).matrixWorld), between = wrist('wrist.L').add(wrist('wrist.R')).multiplyScalar(0.5);
    // Present the printed back to the press, with the actual name and number on the kit.
    const jersey = this.#shirt!; this.#shirtCast!.stand(jersey, 0, 0, 0, turn + Math.PI, dt);
    // Match the jersey's shoulder seams to his hands, so he grips cloth instead of holding a sign by its sides.
    jersey.man.group.scale.x = 1.08; jersey.man.group.updateMatrixWorld(true);
    const shoulder = (n: string) => jersey.man.bone(`shoulder01.${n}`).getWorldPosition(new Vector3());
    const centre = shoulder('L').add(shoulder('R')).multiplyScalar(0.5);
    jersey.man.group.position.add(between.sub(centre).add(new Vector3(0.05 * Math.sin(turn), 0, 0.05 * Math.cos(turn)))); jersey.man.group.updateMatrixWorld(true);
    // the cameras go off, more once the shirt is up
    this.#flashes.forEach((f, i) => { const beat = (t * (1.7 + i * 0.6) + i * 0.37) % 1; f.intensity = t > 2 && t < 14 && beat < 0.07 ? 30 : 0; });
    const u = smooth(t / 8);
    this.#look(new Vector3(0.7 - 0.7 * u, 1.55, 3.9 - 0.8 * u), new Vector3(0, 1.3, 0), 32);
  }

  /** two carry him on their shoulders towards us, the others walk beside and behind, clapping */
  #carried(dt: number): void {
    const t = this.t, going = t < WALKS, z = FROM + PACE * Math.min(t, WALKS), v = going ? PACE : 0, him = this.#cast.all.get('him')!, mates = [...this.#cast.all].filter(([k]) => k !== 'him').map(([, a]) => a);
    const bearers = mates.slice(0, 2), others = mates.slice(2);
    // his legs over their shoulders, one arm waving to the stand and then to us
    const legs: Legs = { L: [new Vector3(0.36, -0.2, 1), new Vector3(0.05, -1, 0.02)], R: [new Vector3(-0.36, -0.2, 1), new Vector3(-0.05, -1, 0.02)] };
    const wave = 0.16 * Math.sin(t * 3.2), bob = going ? 0.02 * Math.abs(Math.sin(t * 5.4)) : 0;
    bearers.forEach((g: Actor, i) => this.#cast.walk(g, i ? -0.5 : 0.5, 0, z - 0.02, 0, v, dt));
    this.#cast.stand(him, 0, PERCH + bob, z, 0, dt, { L: new Vector3(0.3, 1.12, 0.3), R: new Vector3(-0.5 + wave, 2.02, 0.12) }, legs);
    // each holds on to the leg that lies over his shoulder
    bearers.forEach((g, i) => {
      const n = i ? 'R' : 'L', knee = new Vector3().setFromMatrixPosition(him.man.bone(`lowerleg01.${n}`).matrixWorld);
      this.#cast.arm(g, n === 'L' ? 'R' : 'L', knee.add(new Vector3(0, -0.12, 0.05)), 0);
    });
    others.forEach((g, i) => { const side = i % 2 ? -1 : 1; this.#cast.walk(g, side * (1.45 + Math.floor(i / 2) * 0.85), 0, z - 0.5 - Math.floor(i / 2) * 0.9, 0, v, dt, 'applaud'); });
    this.#crowd!.update(dt, { joy: [0, 0], tense: [1, 1], gloom: [0, 0], groans: [0, 0], gone: [0, 0], scarves: [0.6, 0.6] });
    const u = smooth(t / WALKS);
    this.#look(new Vector3(2.6 - 3.4 * u, 1.9, z + 6.2 - 1.2 * u), new Vector3(0, 1.45, z), 34);
  }

  #tick = (now: number): void => {
    this.#raf = requestAnimationFrame(this.#tick);
    const dt = this.#last ? Math.min(0.05, (now - this.#last) / 1000) : 1 / 60; this.#last = now; this.t += dt; this.#cast.t = this.t;
    if (this.#what.kind === 'signing') this.#signs(dt); else this.#carried(dt);
    this.#gl.render(this.#scene, this.#eye);
  };

  end(): void {
    cancelAnimationFrame(this.#raf); this.#resize.disconnect(); this.#cast.end(); this.#shirtCast?.end();
    this.#scene.traverse((o) => { const m = o as Mesh; (m.geometry as BufferGeometry | undefined)?.dispose(); const mats = Array.isArray(m.material) ? m.material : [m.material]; for (const mat of mats) (mat as MeshBasicMaterial | undefined)?.map?.dispose?.(); });
    this.#env.dispose(); this.#sun.dispose(); this.#gl.dispose(); this.#gl.domElement.remove();
  }
}
