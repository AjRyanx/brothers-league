/** What a referee wears besides his kit: a watch on his left wrist and a small camera by his right ear. */
import { BoxGeometry, type BufferGeometry, CylinderGeometry, Mesh, MeshStandardMaterial, Quaternion, TorusGeometry, Vector3 } from 'three';
import type { Man } from './man.ts';

const black = new MeshStandardMaterial({ color: '#111316', roughness: 0.45 }), steel = new MeshStandardMaterial({ color: '#2a2d33', roughness: 0.3, metalness: 0.6 }), glass = new MeshStandardMaterial({ color: '#05070c', roughness: 0.08, metalness: 0.3 }), screen = new MeshStandardMaterial({ color: '#0d1b16', emissive: '#1d5c46', emissiveIntensity: 0.5, roughness: 0.2 });
const strap = new TorusGeometry(0.0285, 0.0055, 8, 20), face = new CylinderGeometry(0.019, 0.019, 0.01, 20), dial = new CylinderGeometry(0.0145, 0.0145, 0.002, 20), body = new BoxGeometry(0.018, 0.026, 0.05), lens = new CylinderGeometry(0.0075, 0.0085, 0.012, 14), band = new BoxGeometry(0.006, 0.01, 0.075);
const Z = new Vector3(0, 0, 1), Y = new Vector3(0, 1, 0);
/** Puts them on him. They go when he goes: nothing of them belongs to him alone. */
export function gear(man: Man, order: readonly string[]): void {
  const head = (n: string) => new Vector3(...man.body.heads[order.indexOf(n)]!), wrist = head('wrist.L'), up = head('lowerarm02.L').sub(wrist).normalize();
  const P = (man.body.levels[0].skin as BufferGeometry).getAttribute('position'), v = new Vector3();
  // the watch goes round his arm as it is, a finger above the wrist: its middle and how thick it is there. A bone at rest has the directions of the world.
  const round: Vector3[] = [];
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(wrist); const t = v.dot(up); if (Math.abs(t - 0.035) < 0.012 && v.addScaledVector(up, -t).length() < 0.06) round.push(v.clone()); }
  const low = round.reduce((s, p) => s.min(p), new Vector3(9, 9, 9)), high = round.reduce((s, p) => s.max(p), new Vector3(-9, -9, -9)), mid = low.add(high).multiplyScalar(0.5);
  const at = up.clone().multiplyScalar(0.035).add(mid), back = new Vector3(0.7, 0.2, -0.7).addScaledVector(up, -up.dot(new Vector3(0.7, 0.2, -0.7))).normalize();
  // a wrist is not round: the strap is as wide as it is each way, and the watch lies on it
  const lie = new Quaternion().setFromUnitVectors(Z, up), undo = lie.clone().invert(); let across = 0.02, deep = 0.02, out = 0.02;
  for (const p of round) { const q = p.clone().sub(mid); out = Math.max(out, q.dot(back)); q.applyQuaternion(undo); across = Math.max(across, Math.abs(q.x)); deep = Math.max(deep, Math.abs(q.y)); }
  const ring = new Mesh(strap, black), case_ = new Mesh(face, steel), shown = new Mesh(dial, screen);
  ring.position.copy(at); ring.quaternion.copy(lie); ring.scale.set((across + 0.002) / 0.0285, (deep + 0.002) / 0.0285, 1);
  case_.position.copy(at).addScaledVector(back, out + 0.004); case_.quaternion.setFromUnitVectors(Y, back);
  shown.position.copy(at).addScaledVector(back, out + 0.01); shown.quaternion.copy(case_.quaternion);
  man.bone('wrist.L').add(ring, case_, shown);
  const cam = new Mesh(body, black), eye = new Mesh(lens, glass), arm = new Mesh(band, black);
  // just outside his right ear, wherever that is on a head like his: the point of his head that stands out furthest
  const crown = head('head'), ear = new Vector3();
  for (let i = 0; i < P.count; i++) if (P.getY(i) > crown.y && P.getY(i) < crown.y + 0.14 && P.getX(i) < ear.x) ear.fromBufferAttribute(P, i);
  ear.sub(crown); ear.x += 0.004;
  cam.position.set(ear.x, ear.y + 0.012, ear.z + 0.018); eye.position.set(ear.x, ear.y + 0.014, ear.z + 0.048); eye.rotation.x = Math.PI / 2; arm.position.set(ear.x + 0.004, ear.y + 0.014, ear.z - 0.022);
  man.bone('head').add(cam, eye, arm);
  for (const m of [ring, case_, shown, cam, eye, arm]) { m.castShadow = true; man.bits.push(m); }
}
