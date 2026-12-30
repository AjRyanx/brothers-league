/** A page to try out: whole squads as 3D players, side by side. It takes the clubs from the goals of `/celebrations.html`. The game itself never opens it. */
import { gloved } from './match/gloves.ts';
import { shod } from './match/boots-real.ts';
import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BackSide, CanvasTexture, CircleGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Raycaster, Scene, SphereGeometry, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } from 'three';
import type { Kit } from '@bl/art';
import type { LiveStart } from '@bl/server/protocol';
import { Face } from './bits.tsx';
import { TONES } from './match/lens.ts';
import { Cloth } from './match/cloth.ts';
import { Man, Wardrobe } from './match/man.ts';
import { type Files, menFiles } from './match/men-files.ts';
import { Library, Mover } from './match/motion.ts';
import { grow, recipe } from './match/people.ts';

type One = LiveStart['players'][number][number];
interface Shown { p: One; man: Man; mover: Mover; cloth: Cloth; x: number; z: number; clothes: Kit }
const surname = (n: string) => n.split(' ').slice(1).join(' ') || n;
/** the squads on the grass, and a camera that looks at all of them or at one */
class Show {
  readonly all: Shown[] = []; pick: Shown | undefined; turn = 0; onPick: (s: Shown | undefined) => void = () => {};
  #gl: WebGLRenderer; #scene = new Scene(); #eye = new PerspectiveCamera(26, 1, 0.1, 120); #box: HTMLElement; #run = 0; #at = new Vector3(0, 1.1, 0); #from = new Vector3(0, 3, 17); #last = 0; #wardrobe: Wardrobe;
  constructor(box: HTMLElement, files: Files, live: LiveStart) {
    this.#box = box; const gl = (this.#gl = new WebGLRenderer({ antialias: true })), s = this.#scene; box.append(gl.domElement); gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.toneMapping = TONES; gl.toneMappingExposure = 1.12; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap;
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d')!, l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#5f8fc4'); l.addColorStop(0.48, '#cfdde6'); l.addColorStop(0.52, '#7f9a72'); l.addColorStop(1, '#3f6a3c'); g.fillStyle = l; g.fillRect(0, 0, 4, 256);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; const dome = new Mesh(new SphereGeometry(60, 24, 16), new MeshBasicMaterial({ map: t, side: BackSide })); s.add(dome);
    const pm = new PMREMGenerator(gl), small = new Scene(); small.add(dome.clone()); s.environment = pm.fromScene(small, 0.02, 1, 900).texture; s.environmentIntensity = 0.42; pm.dispose();
    const sun = new DirectionalLight('#fff1dc', 3.1); sun.position.set(-7, 12, 12); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 8, bottom: -8, far: 40 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.01; s.add(sun, new HemisphereLight('#dfeaf6', '#5c7a4a', 0.85));
    const grass = new Mesh(new CircleGeometry(60, 48).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: new Color('#4d8a3f'), roughness: 1 })); grass.receiveShadow = true; s.add(grass);
    const w = (this.#wardrobe = new Wardrobe(files)), /* here they only stand and look at you: nobody leans on his knees */ lib = new Library({ ...files, sets: {} });
    for (const team of [0, 1] as const) [...live.players[team], ...live.bench[team]].slice(0, 18).forEach((p, i) => {
      const keeper = i === 0, clothes = (keeper ? live.keepers : live.kits)[team], r = recipe(p, keeper, files), man = new Man(w, grow(keeper ? gloved(shod(files, p.id), p.id) : shod(files, p.id), r, keeper), w.skins(r), { shirt: w.shirt(p.id, clothes, surname(p.name), p.number ?? 0), ...w.kit(clothes), boots: w.bootsFor(p.id), ...(keeper && { gloves: w.gloves(clothes, p.id) }) }), back = i >= 9;
      this.all.push({ p, man, mover: new Mover(lib, i), cloth: new Cloth(), clothes, x: ((i % 9) - 4) * 0.84 + (team ? 4.15 : -4.15) + (back ? 0.42 : 0), z: back ? -1.3 : 0.2 }); s.add(man.group);
    });
    gl.domElement.onclick = (e) => { const b = gl.domElement.getBoundingClientRect(), ray = new Raycaster(); ray.setFromCamera(new Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.#eye); let best: Shown | undefined, near = 0.4; for (const o of this.all) { const d = ray.ray.distanceToPoint(new Vector3(o.x, 1.2, o.z)); if (d < near) { near = d; best = o; } } this.onPick(this.pick ? undefined : best); };
    this.#last = performance.now(); this.#run = requestAnimationFrame(this.#step);
  }
  #step = (now: number): void => {
    this.#run = requestAnimationFrame(this.#step); const dt = Math.min(0.05, (now - this.#last) / 1000), e = this.#eye, w = this.#box.clientWidth, h = this.#box.clientHeight, size = this.#gl.getSize(new Vector2()); this.#last = now; const first = !size.x || size.x === 300;
    if (size.x !== w || size.y !== h) { this.#gl.setSize(w, h); e.aspect = w / h; e.updateProjectionMatrix(); }
    const s = this.pick, far = 8.8 / (Math.tan((e.fov * Math.PI) / 360) * e.aspect), a = this.turn, head = s ? s.man.tall - 0.12 : 0, to = s ? new Vector3(s.x, head, s.z) : new Vector3(0, 0.95, 0), from = s ? new Vector3(s.x + Math.sin(a) * 1.25, head - 0.02, s.z + Math.cos(a) * 1.25) : new Vector3(0, 1.9, far), k = first ? 1 : 1 - Math.exp(-dt * 6);
    this.#at.lerp(to, k); this.#from.lerp(from, k); e.position.copy(this.#from); e.lookAt(this.#at);
    for (const o of this.all) { o.man.group.visible = !s || o === s; o.man.level(s ? 0 : 1); o.mover.step(o.man, { x: o.x, z: o.z, vx: 0, vz: 0, size: 1, dt, pose: 'stand', since: 0, who: o.p.id, ball: new Vector3(o.x, 1.7, o.z + 8), ballSpeed: 0, owns: false, keeper: false, still: false, detail: 0 }); o.man.bone('neck02').rotateX(-0.14); o.man.bone('head').rotateX(-0.16); o.cloth.step(o.man, dt); }
    this.#gl.render(this.#scene, e);
  };
  end(): void { cancelAnimationFrame(this.#run); for (const o of this.all) o.man.end(); this.#wardrobe.end(); this.#gl.dispose(); this.#gl.domElement.remove(); }
}
const HAIR: Record<string, string> = { short: 'short hair', side: 'side parting', crop: 'crop', buzz: 'buzz cut', undercut: 'undercut', slick: 'slicked back', shaved: 'shaved head', spiky: 'spiky hair', mullet: 'mullet', bun: 'bun', curly: 'curls', fro: 'short afro', afro: 'afro', braids: 'braids', locs: 'locs' }, BEARD: Record<string, string> = { stubble: ', stubble', beard: ', beard', goatee: ', goatee', mous: ', moustache' };
function Page({ files, lives }: { files: Files; lives: LiveStart[] }) {
  const box = useRef<HTMLDivElement>(null), show = useRef<Show>(null), [k, setK] = useState(0), [pick, setPick] = useState<Shown>(), [turn, setTurn] = useState(0);
  useEffect(() => { const s = new Show(box.current!, files, lives[k]!); show.current = s; s.onPick = setPick; Object.assign(window, { show: s }); setPick(undefined); return () => { s.end(); show.current = null; }; }, [files, lives, k]);
  useEffect(() => { if (show.current) { show.current.pick = pick; show.current.turn = turn; } }, [pick, turn]);
  const next = (n: number) => { const all = show.current!.all; setPick(all[((pick ? all.indexOf(pick) : n > 0 ? -1 : 0) + n + all.length) % all.length]); };
  return <div className="match"><div className="stage" ref={box} style={{ cursor: 'pointer' }} />
    <div className="controls"><button onClick={() => next(-1)}>Previous man</button><button className="go" onClick={() => next(1)}>Next man</button><button disabled={!pick} onClick={() => setPick(undefined)}>Everybody</button><label>Turn<input type="range" min={-3.2} max={3.2} step={0.05} value={turn} onChange={(e) => setTurn(Number(e.target.value))} /></label></div>
    <aside><h2 style={{ margin: '4px 0 10px' }}>Two whole squads</h2><p className="small soft">Click a man to see his face.</p>
      {pick && <div style={{ margin: '12px 0' }}><Face who={pick.p} size={120} clothes={pick.clothes} /><h3>{pick.p.number} {pick.p.name}</h3><p className="small">{pick.p.age} years, {Math.round(pick.man.tall * 100)} cm, {HAIR[pick.p.look.hs] ?? pick.p.look.hs}{BEARD[pick.p.look.fh] ?? ''}</p><p className="small soft">This is his drawn face from the menus.</p></div>}
      {lives.map((_, i) => <button key={i} className="bt" aria-pressed={i === k} style={{ marginRight: 8, marginBottom: 8, ...(i === k && { borderColor: 'var(--club)' }) }} onClick={() => setK(i)}>Match {i + 1}</button>)}
    </aside></div>;
}
const [files, goals] = await Promise.all([menFiles(), fetch('/celebrations.json').then((r) => r.json() as Promise<{ goals: { live: LiveStart }[] }>).then((d) => d.goals)]), seen = new Set<string>();
createRoot(document.getElementById('root')!).render(<StrictMode><Page files={files} lives={goals.map((g) => g.live).filter((l) => { const k = `${l.players[0][0]!.id}/${l.players[1][0]!.id}`; return !seen.has(k) && seen.add(k); })} /></StrictMode>);
