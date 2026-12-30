/** Photographs the people of the crowd, for `npm run crowd`. The game itself never opens this page: it shows the finished photos.
 * Two sheets: the photos, with club clothes in white, and a map that says where there is somebody (blue), where he wears the club's first colour (red) and its second one (green). */
import { Bone, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Euler, Group, HemisphereLight, type Material, Mesh, MeshStandardMaterial, NoToneMapping, OrthographicCamera, Quaternion, Scene, SkinnedMesh, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer } from 'three';
import { type Kit, makeLook } from '@bl/art';
import { type Fan, FANS, POSES, type Pose, SHEET, SIDES } from './match/fans.ts';
import { Man, Wardrobe } from './match/man.ts';
import { bossFiles, type Files, menFiles } from './match/men-files.ts';
import { Library, Mover, type Still } from './match/motion.ts';
import { outfit } from './match/outfits.ts';
import { grow, recipe } from './match/people.ts';
import { armsOf, HANGS, type StanceName } from './match/poses.ts';
import { Touch } from './match/touch.ts';

const FINE = 4, WHITE = '#e9e9e9', PLAIN: Kit = { pattern: 'plain' as Kit['pattern'], shirt: WHITE, second: WHITE, sleeve: WHITE, shorts: '#30343c', sock: '#30343c', number: WHITE, collar: WHITE };
const gl = new WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true }); gl.setPixelRatio(1); gl.setSize(SHEET.w * FINE, SHEET.h * FINE, false); gl.toneMapping = NoToneMapping; gl.shadowMap.enabled = true; gl.setClearColor('#000000', 1);
const scene = new Scene(), eye = new OrthographicCamera(-SHEET.wide / 2, SHEET.wide / 2, SHEET.tall / 2, -SHEET.tall / 2, 0.1, 20);
// soft light from the sky and a little from the front: the match adds its own
const sky = new HemisphereLight('#ffffff', '#5d6068', 2.35), key = new DirectionalLight('#ffffff', 1.05); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, top: 1.4, bottom: -1.4, near: 1, far: 12 }); key.shadow.radius = 4; key.shadow.normalBias = 0.01; key.target.position.set(0, 1, 0); scene.add(sky, key, key.target);

type Three = readonly [number, number, number];
const arm = (at: Three, elbow: Three, along: Three, palm: Three) => ({ at: [...at] as [number, number, number], elbow: [...elbow] as [number, number, number], palm: [[...along], [...palm]] as [[number, number, number], [number, number, number]] }), both = (at: Three, elbow: Three, along: Three, palm: Three): NonNullable<Still['hands']> => { const m = ([x, y, z]: Three): Three => [-x, y, z]; return { L: arm(at, elbow, along, palm), R: arm(m(at), m(elbow), m(along), m(palm)) }; };
const named = (is: StanceName, wide = 0) => armsOf({ is }, wide);
/** what the arms do in each pose. Two people do not hold their arms quite alike. */
function stance(p: Pose, i: number): Pick<Still, 'hands' | 'fist' | 'shrug' | 'straight'> & Partial<ReturnType<typeof armsOf>> {
  switch (p) {
    case 'sits': return { hands: both([0.15, -0.36, 0.31], [1, -0.3, -0.5], [-0.15, -0.35, 1], [0, -1, -0.3]), fist: 0.1 };
    case 'watches': return i % 3 === 0 ? named('folded') : i % 3 === 1 ? { hands: both([0.03, -0.2, 0.36], [1, -0.6, 0], [-0.6, 0.35, 0.5], [-0.7, 0, -0.5]), fist: 0.6 } : named('thinks');
    case 'stands': return i % 2 ? named('side') : named('clasped');
    case 'together': return named('claps');
    case 'apart': return named('claps', 0.13);
    case 'roars': return { hands: both([0.26 + 0.05 * (i % 3), 0.58, 0.08], [1, 0, -0.1], [0.12, 1, 0], [0, 0, 1]), fist: i % 2 ? -0.1 : 0.95, shrug: { L: 0.45, R: 0.45 } };
    case 'head': return named('head');
    case 'holds': return { hands: both([0.42, 0.42, 0.12], [1, -0.4, -0.1], [0.1, 1, 0.1], [0, 0, 1]), fist: 0.9, shrug: { L: 0.35, R: 0.35 } };
  }
}
/** a band of wool through these places, in the direction it is worn */
function band(path: Vector3[], out: Vector3[], half: number, thick: number): BufferGeometry {
  const at: number[] = [], tri: number[] = [];
  path.forEach((p, i) => { const way = (path[i + 1] ?? p).clone().sub(path[i - 1] ?? p).normalize(), n = out[i]!.clone().normalize(), side = way.clone().cross(n).normalize(); for (const [a, b] of [[1, 0], [0.7, 1], [-0.7, 1], [-1, 0], [-0.7, -1], [0.7, -1]] as const) at.push(...p.clone().addScaledVector(side, a * half).addScaledVector(n, b * thick).toArray()); });
  for (let i = 0; i + 1 < path.length; i++) for (let k = 0; k < 6; k++) { const a = i * 6 + k, b = i * 6 + ((k + 1) % 6); tri.push(a, b, a + 6, b, b + 6, a + 6); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); g.setIndex(tri); g.computeVertexNormals(); return g;
}
const at = (m: Man, n: string) => new Vector3().setFromMatrixPosition(m.bone(n).matrixWorld);
/** sits down: his thighs forward, his feet flat, his hips at the height of a seat */
function sit(m: Man, open: number): void {
  const w = new Quaternion(), turn = (b: Bone, axis: Vector3, a: number) => { b.parent!.getWorldQuaternion(w); b.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis.applyQuaternion(w.invert()), a)); b.updateMatrixWorld(true); };
  for (const [s, x] of [['L', 1], ['R', -1]] as const) { const hip = m.bone(`upperleg01.${s}`), knee = m.bone(`lowerleg01.${s}`); turn(hip, new Vector3(1, 0, 0), -1.42); turn(hip, new Vector3(0, 1, 0), x * open); turn(knee, new Vector3(1, 0, 0), 1.42); }
  m.group.position.y = 0.5 - at(m, 'upperleg01.L').y; m.group.updateMatrixWorld(true);
}
/** his feet are under his hips */
function upright(m: Man): void { for (const s of ['L', 'R']) { const a = at(m, `upperleg01.${s}`), b = at(m, `foot.${s}`), hip = m.bone(`upperleg01.${s}`), w = hip.parent!.getWorldQuaternion(new Quaternion()).invert(); hip.quaternion.premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0).applyQuaternion(w), Math.atan2(b.z - a.z - 0.02, a.y - b.y))); hip.updateMatrixWorld(true); } }
/** where he looks: down, and to his left, in radians */
function looks(m: Man, down: number, left: number): void { m.group.updateMatrixWorld(true); const h = m.bone('head'), to = new Quaternion().setFromEuler(new Euler(down, left, 0, 'YXZ')).multiply(rest.get(m)!); h.quaternion.copy(h.parent!.getWorldQuaternion(new Quaternion()).invert().multiply(to)); m.group.updateMatrixWorld(true); }
interface Model { man: Man; mover: Mover; touch: Touch; first: Set<Material>; second: Set<Material>; extra: Group }
const wool = (c = WHITE) => new MeshStandardMaterial({ color: c, roughness: 1, side: DoubleSide });
/** hats and scarves are put on when he has taken his pose */
function dressed(m: Model, f: Fan, p: Pose, second: Material, first: Material): void {
  const g = m.extra; for (const o of [...g.children]) { g.remove(o); (o as Mesh).geometry.dispose(); }
  const add = (geo: BufferGeometry, mat: Material) => { const o = new Mesh(geo, mat); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, neck = at(m.man, 'neck01'), head = at(m.man, 'head'), q = m.man.bone('head').getWorldQuaternion(new Quaternion()).multiply(rest.get(m.man)!.clone().invert());
  const top = head.clone().add(new Vector3(0, 0.085, 0.025).applyQuaternion(q));
  if (f.hat) {
    const o = add(new SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * (f.hat === 'wool' ? 0.56 : 0.5)), second); o.scale.set(0.093, f.hat === 'wool' ? 0.128 : 0.108, 0.116); o.quaternion.copy(q).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.14)); o.position.copy(top);
    if (f.hat === 'wool') { const r = add(new TorusGeometry(1, 0.13, 8, 28), second); r.scale.set(0.09, 0.113, 0.2); r.quaternion.copy(o.quaternion).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)); r.position.copy(top).add(new Vector3(0, -0.002, 0).applyQuaternion(q)); const b = add(new SphereGeometry(0.034, 12, 10), second); b.position.copy(top).add(new Vector3(0, 0.145, -0.02).applyQuaternion(q)); }
    else { const b = add(new SphereGeometry(1, 20, 8, 0, Math.PI, 0, Math.PI), second); b.scale.set(0.082, 0.012, 0.1); b.quaternion.copy(o.quaternion); b.position.copy(top).add(new Vector3(0, 0.012, 0.085).applyQuaternion(q)); }
  }
  if (f.hood) { const o = add(new SphereGeometry(1, 28, 20, Math.PI * 0.76, Math.PI * 1.48, 0, Math.PI * 0.86), first); o.scale.set(0.118, 0.158, 0.138); o.quaternion.copy(q); o.position.copy(top).add(new Vector3(0, -0.005, -0.012).applyQuaternion(q)); }
  const held = p === 'holds';
  if (held) {
    // a scarf over his head, held at both ends
    const l = at(m.man, 'finger3-1.L'), r = at(m.man, 'finger3-1.R'), path: Vector3[] = [], out: Vector3[] = []; for (let i = 0; i <= 16; i++) { const u = i / 16; path.push(l.clone().lerp(r, u).add(new Vector3(0, -0.05 * Math.sin(u * Math.PI), 0.01))); out.push(new Vector3(0, 0, 1)); } add(band(path, out, 0.09, 0.006), second);
  } else if (f.scarf) {
    const path: Vector3[] = [], out: Vector3[] = [], up = neck.clone().add(new Vector3(0, 0.02, 0.012)); for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2, d = new Vector3(Math.sin(a), 0, Math.cos(a)); path.push(up.clone().add(new Vector3(d.x * 0.088, 0.012 - 0.03 * d.z, d.z * 0.092))); out.push(d.clone().add(new Vector3(0, 0.35, 0))); } add(band(path, out, 0.045, 0.018), second);
    const chest = at(m.man, 'spine01'); for (const x of [-1, 1]) { const p = [0, 0.33, 0.66, 1].map((u) => new Vector3(chest.x + x * (0.055 + 0.03 * u), up.y - 0.02 - u * (x > 0 ? 0.36 : 0.3), up.z + 0.085 + 0.055 * Math.sin(Math.min(1, u * 1.5) * Math.PI * 0.5))); add(band(p, p.map(() => new Vector3(0, 0.1, 1)), 0.06, 0.01), second); }
  }
}
const rest = new Map<Man, Quaternion>();
/** the skin of a man in trousers: without his legs, or his knees would come through */
function trousered(f: Files): Files['parts'][string] {
  const g = f.parts.skin!.levels[0], si = g.getAttribute('skinIndex').array, sw = g.getAttribute('skinWeight').array, leg = f.order.map((n) => /leg|foot|toe|ball/.test(n)), old = g.index!.array, keep: number[] = [], hides = (i: number) => { let s = 0; for (let c = 0; c < 4; c++) if (leg[si[i * 4 + c]!]) s += sw[i * 4 + c]!; return s > 90; };
  for (let i = 0; i < old.length; i += 3) if (![0, 1, 2].some((k) => hides(old[i + k]!))) keep.push(old[i]!, old[i + 1]!, old[i + 2]!);
  const o = new BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) o.setAttribute(k, a); o.setIndex(keep); return { levels: [o, o, o] };
}
async function model(f: Fan, i: number, men: Files, boss: Files, w: Wardrobe, lib: Library): Promise<Model> {
  const files: Files = { ...boss, parts: { ...boss.parts, boots: men.parts.boots!, ...(f.wears === 'shirt' && { shirt: men.parts.shirt!, skin: trousered(men) }) } }, who = { id: 900 + i, look: { ...makeLook(f.look, f.from, f.age, f.g, 58), ...(f.age > 55 && { /* grey */ hair: 6 }) }, age: f.age, g: f.g }, r = recipe(who, false, files);
  if (f.hat || f.hood) { r.meshes = r.meshes.filter((n) => n !== 'short01' && n !== 'short02' && n !== 'short04' && n !== 'locs'); if (r.fur) r.fur = { ...r.fur, top: Math.min(r.fur.top, 0.004) }; }
  const o = f.wears === 'shirt' ? undefined : outfit(files, f.wears === 'top' ? { is: 'tracksuit', c: 0 } : { is: 'shirt', c: 0 }, [WHITE, '#bdbdbd']), legs = new MeshStandardMaterial({ color: ['#2b3344', '#33363c', '#4a4238'][i % 3]!, roughness: 0.95, side: DoubleSide });
  const body = grow(files, r, false, [...(o ? o.parts : ['topLegs', 'shirt']), 'boots']), clothes: Record<string, Material> = o ? o.clothes : { shirt: w.shirt(1000 + i, PLAIN, '', 0), topLegs: legs }, /* shoes or trainers */ boots = new MeshStandardMaterial({ color: ['#b9bbbd', '#e2e1dc', '#4a3324', '#7d5836'][i % 4]!, roughness: 0.6 }), man = new Man({ files: w.files, boots, lashes: w.lashes, ...(!o && { shades: w.shades }) }, body, w.skins(r), clothes); if (!o) await w.sewn(1000 + i);
  man.level(0); man.group.updateMatrixWorld(true); rest.set(man, man.bone('head').getWorldQuaternion(new Quaternion())); man.group.traverse((x) => { if (x instanceof SkinnedMesh) x.receiveShadow = true; });
  const first = new Set<Material>(Object.entries(clothes).filter(([k]) => !k.endsWith('Legs')).map(([, m]) => m)), mover = new Mover(lib, i); mover.still(man, HANGS); const touch = new Touch(man, 0, 0.004, 0), extra = new Group(); scene.add(man.group, extra);
  return { man, mover, touch, first, second: new Set(), extra };
}
/** One sheet cell: `map` shows what is what in place of what it looks like */
function shoot(side: number): void { const a = (side * Math.PI) / 180, b = SHEET.above, mid = SHEET.tall / 2 - SHEET.under; eye.position.set(Math.sin(a) * Math.cos(b) * 6, mid + Math.sin(b) * 6, Math.cos(a) * Math.cos(b) * 6); eye.lookAt(0, mid, 0); key.position.set(Math.sin(a - 0.5) * 5, 6.5, Math.cos(a - 0.5) * 5); gl.render(scene, eye); }
const small = document.createElement('canvas'); small.width = SHEET.w; small.height = SHEET.h; const pen = small.getContext('2d', { willReadFrequently: true })!; pen.imageSmoothingQuality = 'high';
const half = document.createElement('canvas'); half.width = SHEET.w * 2; half.height = SHEET.h * 2; const halfPen = half.getContext('2d')!; halfPen.imageSmoothingQuality = 'high';
function cell(): Uint8ClampedArray { for (const [x, c] of [[halfPen, half], [pen, small]] as const) { x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); } halfPen.drawImage(gl.domElement, 0, 0, half.width, half.height); pen.drawImage(half, 0, 0, SHEET.w, SHEET.h); return pen.getImageData(0, 0, SHEET.w, SHEET.h).data; }
/** colours run on past his edge, or a dark line would be round everybody from far away */
function bleed(c: Uint8ClampedArray, m: Uint8ClampedArray): void {
  const W = SHEET.w, H = SHEET.h, rgb = new Float32Array(W * H * 3); let on = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { const k = m[i * 4 + 2]! / 255; if (k > 0.35) { on[i] = 1; for (let j = 0; j < 3; j++) rgb[i * 3 + j] = Math.min(255, c[i * 4 + j]! / Math.max(0.35, k ** 0.8)); } }
  for (let n = 0; n < 20; n++) { const next = on.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (on[i]) continue; let s = 0, r = 0, g = 0, b = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const o = Y * W + X; if (!on[o]) continue; s++; r += rgb[o * 3]!; g += rgb[o * 3 + 1]!; b += rgb[o * 3 + 2]!; } if (s) { rgb[i * 3] = r / s; rgb[i * 3 + 1] = g / s; rgb[i * 3 + 2] = b / s; next[i] = 1; } } on = next; }
  for (let i = 0; i < W * H; i++) for (let j = 0; j < 4; j++) c[i * 4 + j] = j === 3 ? 255 : on[i] ? rgb[i * 3 + j]! : 90;
}
async function all(only?: number[]): Promise<[string, string]> {
  const [men, boss] = await Promise.all([menFiles(), bossFiles()]), w = new Wardrobe(boss), wm = new Wardrobe(men), lib = new Library({ ...men, sets: {} });
  const sheets = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = SHEET.across * SHEET.w; c.height = SHEET.down * SHEET.h; return c; }), [photos, map] = sheets.map((c) => c.getContext('2d')!) as [CanvasRenderingContext2D, CanvasRenderingContext2D];
  for (const [i, f] of FANS.entries()) {
    if (only && !only.includes(i)) continue;
    const ward = f.wears === 'shirt' ? new Wardrobe({ ...boss, parts: { ...boss.parts, shirt: men.parts.shirt!, shorts: men.parts.shorts!, skin: men.parts.skin! } }) : w, m = await model(f, i, men, boss, ward, lib), second = wool(), own = f.hood ? wool() : second; m.second.add(second); if (f.hood) m.first.add(own);
    for (const [p, pose] of POSES.entries()) {
      const { over, grips, ball: _, ...arms } = { over: undefined, grips: {}, ball: undefined, ...stance(pose, i) }, seated = pose === 'sits' || pose === 'watches', still = { t: 0.5, yaw: 0, ...arms, ...(seated && { lean: pose === 'watches' ? 0.2 : 0.06 }), ...(pose === 'head' && { lean: 0.08 }) } as Still;
      m.touch.anew(); for (let k = 0; k < 8; k++) m.touch.still(m.mover, still, over, grips ?? {});
      if (seated) sit(m.man, i % 2 ? 0.16 : 0.08); else upright(m.man);
      looks(m.man, pose === 'roars' ? -0.22 : pose === 'head' ? 0.16 : seated ? 0.02 : 0.06, pose === 'watches' ? 0.35 : pose === 'stands' ? -0.2 : ((i % 3) - 1) * 0.12); dressed(m, f, pose, second, own);
      const was = new Map<Material, () => void>(), mats = new Set<Material>(); scene.traverse((o) => { if (o instanceof Mesh) mats.add(o.material as Material); });
      for (const [s, side] of SIDES.entries()) {
        const x = (p * SIDES.length + s) * SHEET.w, y = i * SHEET.h; shoot(side); const c = cell().slice() as Uint8ClampedArray;
        // the same picture once more, each thing in its own colour
        sky.visible = key.visible = false; const env = scene.environment; scene.environment = null;
        for (const mat of mats) { const e = mat as MeshStandardMaterial & { opacity: number }; if (!e.emissive) { const v = e.visible; e.visible = false; was.set(mat, () => { e.visible = v; }); continue; } const old = e.emissive.clone(), power = e.emissiveIntensity, em = e.emissiveMap; e.emissive = new Color().setRGB(m.first.has(mat) ? 1 : 0, m.second.has(mat) ? 1 : 0, 1); e.emissiveIntensity = 1; e.emissiveMap = null; was.set(mat, () => { e.emissive = old; e.emissiveIntensity = power; e.emissiveMap = em; }); }
        shoot(side); const k = cell(); for (const back of was.values()) back(); was.clear(); sky.visible = key.visible = true; scene.environment = env;
        for (let q = 3; q < k.length; q += 4) k[q] = 255;
        map.putImageData(new ImageData(k.slice() as Uint8ClampedArray<ArrayBuffer>, SHEET.w, SHEET.h), x, y); bleed(c, k); photos.putImageData(new ImageData(c as Uint8ClampedArray<ArrayBuffer>, SHEET.w, SHEET.h), x, y);
      }
    }
    m.man.end(); scene.remove(m.extra); document.title = `${i + 1} of ${FANS.length}`;
  }
  wm.end();
  const half = document.createElement('canvas'); half.width = map.canvas.width / 2; half.height = map.canvas.height / 2; const h = half.getContext('2d')!; h.imageSmoothingQuality = 'high'; h.drawImage(map.canvas, 0, 0, half.width, half.height);
  return [photos.canvas.toDataURL('image/webp', 0.86), half.toDataURL('image/webp', 0.9)];
}
(globalThis as unknown as { photographs: typeof all }).photographs = all;
