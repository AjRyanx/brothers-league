/** A club's ground on its own, to be looked round from any side: the same stands, crowd, lights and town the match is played in. */
import type { ClubView } from '@bl/server/protocol';
import { BoxGeometry, Color, EdgesGeometry, Fog, Group, InstancedMesh, LineBasicMaterial, LineSegments, Material, Mesh, MeshBasicMaterial, type Object3D, PCFShadowMap, PerspectiveCamera, Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from 'three';
import { climateOf } from './climate.ts';
import { type Ground, ground } from './ground.ts';
import { facade } from './facade.ts';
import { drawing, found, qualitySetting } from './quality.ts';
import { paint, Sky } from './sky.ts';
import { roofOf } from './stands.ts';
import { lightAt } from './sun.ts';
import { type Turf, turfOf, wornOn } from './turf.ts';

/** 0 to 3: the stand it looks at, clockwise from the main one */
export type Look = 'all' | 'above' | 'pitch' | 0 | 1 | 2 | 3;
/** where the front of each stand is, from the middle of the pitch */
const OUT = [42, 60, 42, 60] as const, WAY = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const, TURN = Math.PI / 2;
const middle = (k: number, level: number): Vector3 => { const out = OUT[k]! + roofOf(level).depth / 2, [x, z] = WAY[k]!; return new Vector3(x * out, roofOf(level).y * 0.45, z * out); };
/** how the camera stands for each look: turned, raised, how far, at what */
const stance = (look: Look, levels: readonly number[]): { yaw: number; pitch: number; far: number; at: Vector3 } => look === 'all' ? { yaw: 0.62, pitch: 0.52, far: 250, at: new Vector3(0, 2, 0) }
  : look === 'above' ? { yaw: 0, pitch: 1.45, far: 290, at: new Vector3() }
  : look === 'pitch' ? { yaw: 0.35, pitch: 0.012, far: 34, at: new Vector3(-6, 3.4, -16) }
  : { yaw: -look * TURN, pitch: 0.24, far: 112, at: middle(look, levels[look]!) };
function drop(root: Object3D): void {
  root.traverse((o) => {
    const m = o as Mesh; m.geometry?.dispose();
    for (const x of ([] as Material[]).concat(m.material ?? [])) { (x as MeshBasicMaterial).map?.dispose(); x.dispose(); }
    if (o instanceof InstancedMesh) o.dispose();
  });
}

export class Showroom {
  #gl = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); #scene = new Scene(); #eye = new PerspectiveCamera(32, 2, 1, 1200); #sky = new Sky(); #turf: Turf; #ground: Ground | undefined; #built = ''; #levels: readonly number[] = [1, 1, 1, 1];
  #marks = new Group(); #hits: Mesh[] = []; #raf = 0; #last = 0; #resize: ResizeObserver; #date: string; #clock = 15 * 60; #over = false; #windows: MeshBasicMaterial | undefined;
  #goal = stance('all', [1, 1, 1, 1]); #now = stance('all', [1, 1, 1, 1]);
  /** told once, right after the ground was first drawn and the camera has settled */ drawn: ((canvas: HTMLCanvasElement) => void) | undefined; #since = 0;
  /** turns slowly by itself */ spin = false;
  /** told where each stand's name belongs on screen, in pixels */ tags: (at: ([number, number] | undefined)[]) => void = () => {};
  /** a stand was clicked */ pick: (k: number) => void = () => {};

  constructor(box: HTMLElement, date: string, pattern: number) {
    this.#date = date;
    const gl = this.#gl, level = qualitySetting.get();
    const d = drawing(level === 'auto' ? found.get() : level, devicePixelRatio);
    gl.setPixelRatio(d.ratio); gl.shadowMap.enabled = !d.simple; gl.shadowMap.type = PCFShadowMap;
    box.prepend(gl.domElement);
    this.#turf = turfOf(pattern, wornOn(date));
    this.#turf.field.receiveShadow = true;
    this.#scene.background = new Color(); this.#scene.fog = new Fog('#000', 420, 900);
    this.#scene.add(this.#turf.field, this.#sky.group, this.#marks);
    this.#sky.weather(climateOf(undefined));
    this.#resize = this.#fit(box);
    this.#drag(gl.domElement);
    this.#raf = requestAnimationFrame(this.#loop);
  }

  #fit(box: HTMLElement): ResizeObserver {
    const sees = new ResizeObserver(() => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; this.#gl.setSize(w, h, false); this.#eye.aspect = w / h; this.#eye.updateProjectionMatrix(); });
    sees.observe(box); return sees;
  }
  /** off the screen, but all of it stays built for the next visit */
  rest(): void { cancelAnimationFrame(this.#raf); this.#resize.disconnect(); this.#gl.domElement.remove(); this.tags = () => {}; this.pick = () => {}; this.drawn = undefined; }
  wake(box: HTMLElement): void { box.prepend(this.#gl.domElement); this.#resize = this.#fit(box); this.#last = 0; this.#since = 0; this.#raf = requestAnimationFrame(this.#loop); }

  /** Puts up the ground. It is built again only when something about it has changed. */
  show(club: ClubView, full: number): void {
    const key = JSON.stringify([club.id, club.stands, club.site, full]);
    if (key === this.#built) return;
    this.#built = key; this.#levels = club.stands;
    if (this.#ground) { this.#scene.remove(this.#ground.group); drop(this.#ground.group); }
    const g = (this.#ground = ground(club, ['#d9dde2', '#2a313b'], full, Number(this.#date.slice(5, 7)) - 1));
    const level = qualitySetting.get(), d = drawing(level === 'auto' ? found.get() : level, devicePixelRatio);
    g.south(true); g.crowd.fine(d.photos); g.crowd.share(d.fans); g.fine(!d.simple); this.#turf.simple(d.simple);
    g.group.traverse((o) => { if (o instanceof Mesh && g.casts.includes(o.geometry)) o.castShadow = true; });
    const outside = facade(club); this.#windows = outside.windows; g.group.add(outside.group);
    this.#scene.add(g.group);
    this.#hits = club.stands.map((l, k) => {
      const [x, z] = WAY[k]!, depth = roofOf(l).depth, high = roofOf(l).y + 1, long = k % 2 ? 72 : 108;
      const m = new Mesh(new BoxGeometry(k % 2 ? depth : long, high, k % 2 ? long : depth), new MeshBasicMaterial({ visible: false }));
      m.position.set(x * (OUT[k]! + depth / 2), high / 2, z * (OUT[k]! + depth / 2)); m.updateMatrixWorld();
      return m;
    });
    this.#light();
  }

  /** The stand he is thinking about, outlined. `fresh`: it is shown as it would be, not as it is */
  mark(k: number | undefined, fresh: boolean): void {
    drop(this.#marks); this.#marks.clear();
    const hit = k === undefined ? undefined : this.#hits[k];
    if (!hit) return;
    const lines = new LineSegments(new EdgesGeometry(hit.geometry), new LineBasicMaterial({ color: fresh ? '#ffd451' : '#ffffff', fog: false }));
    lines.position.copy(hit.position); lines.scale.setScalar(1.015);
    this.#marks.add(lines);
  }

  look(to: Look): void {
    const s = stance(to, this.#levels);
    // the short way round
    s.yaw += Math.round((this.#now.yaw - s.yaw) / (Math.PI * 2)) * Math.PI * 2;
    this.#goal = s;
  }

  hour(clock: number): void { if (clock !== this.#clock) { this.#clock = clock; this.#light(); } }

  #light(): void {
    const l = lightAt(this.#date, this.#clock), low = paint(new Color(), l.low);
    this.#sky.set(l); this.#ground?.light(l);
    (this.#scene.background as Color).copy(low); this.#scene.fog!.color.copy(low);
    this.#turf.set(climateOf(undefined), low.clone().multiplyScalar(0.92), l.lamps);
    this.#windows?.color.set(l.lamps > 0.5 ? '#ffd48f' : '#56697d');
    const sun = this.#sky.lights.sun, s = sun.shadow;
    sun.position.set(...l.from).multiplyScalar(2.6); sun.castShadow = l.power > 0.3; s.intensity = 0.7;
    s.mapSize.set(2048, 2048); s.bias = -0.0005; s.normalBias = 0.2;
    Object.assign(s.camera, { left: -120, right: 120, top: 100, bottom: -100, near: 10, far: 600 }); s.camera.updateProjectionMatrix();
  }

  #drag(at: HTMLCanvasElement): void {
    let from: { x: number; y: number; moved: number } | undefined;
    at.addEventListener('pointerdown', (e) => { from = { x: e.clientX, y: e.clientY, moved: 0 }; at.setPointerCapture(e.pointerId); });
    at.addEventListener('pointermove', (e) => {
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      from.x = e.clientX; from.y = e.clientY; from.moved += Math.abs(dx) + Math.abs(dy);
      if (from.moved < 4) return;
      this.spin = false;
      this.#goal.yaw -= dx * 0.006;
      this.#goal.pitch = Math.min(1.45, Math.max(0.012, this.#goal.pitch + dy * 0.004));
    });
    at.addEventListener('pointerup', (e) => {
      if (from && from.moved < 4) {
        const r = at.getBoundingClientRect(), ray = new Raycaster();
        ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.#eye);
        const first = ray.intersectObjects(this.#hits)[0];
        if (first) this.pick(this.#hits.indexOf(first.object as Mesh));
      }
      from = undefined;
    });
    at.addEventListener('wheel', (e) => { e.preventDefault(); this.#goal.far = Math.min(330, Math.max(24, this.#goal.far * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
  }

  #loop = (t: number): void => {
    if (this.#over) return;
    this.#raf = requestAnimationFrame(this.#loop);
    // half as often as a match is drawn: nothing here moves fast
    if (t - this.#last < 30) return;
    const dt = Math.min(0.1, (t - this.#last) / 1000); this.#last = t;
    if (this.spin) this.#goal.yaw += dt * 0.05;
    const n = this.#now, g = this.#goal, c = 1 - Math.exp(-dt * 5);
    n.yaw += (g.yaw - n.yaw) * c; n.pitch += (g.pitch - n.pitch) * c; n.far += (g.far - n.far) * c; n.at.lerp(g.at, c);
    const flat = Math.cos(n.pitch) * n.far;
    this.#eye.position.set(n.at.x + Math.sin(n.yaw) * flat, Math.max(1.7, n.at.y + Math.sin(n.pitch) * n.far), n.at.z + Math.cos(n.yaw) * flat);
    this.#eye.lookAt(n.at); this.#eye.updateMatrixWorld();
    this.#turf.update(dt); this.#sky.update(dt);
    this.#ground?.crowd.update(dt, { joy: [0, 0], tense: [0, 0], gloom: [0, 0], groans: [0, 0], gone: [0, 0], scarves: [0, 0] });
    this.#ground?.update(dt);
    for (const f of this.#ground?.flags ?? []) f.wave.value += dt * 2;
    this.#gl.render(this.#scene, this.#eye);
    this.#since += dt; if (this.drawn && this.#since > 0.8) { this.drawn(this.#gl.domElement); this.drawn = undefined; }
    const w = this.#gl.domElement.clientWidth, h = this.#gl.domElement.clientHeight;
    this.tags(this.#levels.map((l, k) => {
      const [x, z] = WAY[k]!, v = new Vector3(x * (OUT[k]! + 6), roofOf(l).y + 4, z * (OUT[k]! + 6)).project(this.#eye);
      return v.z > 1 || Math.abs(v.x) > 0.92 || Math.abs(v.y) > 0.92 ? undefined : [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
    }));
  };

  end(): void {
    this.#over = true; cancelAnimationFrame(this.#raf); this.#resize.disconnect();
    if (this.#ground) drop(this.#ground.group);
    drop(this.#marks); this.#sky.end(); this.#gl.domElement.remove(); this.#gl.dispose(); this.#gl.forceContextLoss();
  }
}
