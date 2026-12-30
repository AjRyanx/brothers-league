/** The outside of the stands: cladding, windows, the club's colours, the ways in and its name. A match never looks from out there, so only the stadium page builds it. */
import type { ClubView } from '@bl/server/protocol';
import { CanvasTexture, Group, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { Shapes } from './shapes.ts';
import { inkOn } from './side.ts';
import { roofOf, ROW } from './stands.ts';

const CLAD = [['#d5d8dc', '#aeb4bb'], ['#a9674f', '#8d523d'], ['#e6e1d6', '#c9c2b2']] as const, CORNER = 6;

/** `windows`: their colour is set with the hour */
export function facade(club: ClubView): { group: Group; windows: MeshBasicMaterial } {
  const solid = new Shapes(), glass = new Shapes(), group = new Group(), [clad, trim] = CLAD[club.id % CLAD.length]!, colour = club.colours[0];
  /** one straight piece of outer wall, `wide` long and `high` up, `z` out from the front of its stand */
  const wall = (put: Matrix4, wide: number, high: number, z: number) => {
    solid.place.copy(put); glass.place.copy(put);
    solid.box(wide, high, 0.3, clad, 0, high / 2, -z);
    solid.box(wide + 0.1, 1.5, 0.5, colour, 0, 4.4, -z - 0.05);
    solid.box(wide + 0.1, 0.8, 0.5, colour, 0, high - 0.4, -z - 0.05);
    const bays = Math.max(1, Math.round(wide / 6)), each = wide / bays;
    for (let i = 0; i <= bays; i++) solid.box(0.55, high, 0.7, trim, -wide / 2 + i * each, high / 2, -z - 0.1);
    for (let i = 0; i < bays; i++) {
      const x = -wide / 2 + (i + 0.5) * each, open = Math.min(3.6, each - 1.4);
      // the way in, under a small roof
      solid.box(open, 3, 0.2, '#1a2029', x, 1.5, -z - 0.12); solid.box(open + 0.6, 0.22, 1.5, trim, x, 3.15, -z - 0.6);
      for (let y = 6.4; y < high - 2.4; y += 3.6) glass.box(Math.max(1, each - 1.5), 1.9, 0.12, '#ffffff', x, y, -z - 0.14);
    }
  };
  const height = (level: number) => roofOf(level).y + (level >= 3 ? 0.7 : -0.6);
  club.stands.forEach((level, k) => {
    const next = club.stands[(k + 1) % 4]!, turn = (-k * Math.PI) / 2, spin = (t: number, x: number, z: number, out: number) => new Matrix4().makeTranslation(x, 0, z).multiply(new Matrix4().makeRotationY(t)).multiply(new Matrix4().makeTranslation(0, 0, -out));
    const long = k % 2 ? 72 : level < 2 ? 74 : 108;
    if (level >= 2) wall(spin(turn, 0, 0, k % 2 ? 60 : 42), long, height(level), roofOf(level).depth - 0.1);
    if (level < 3 || next < 3) return;
    const low = Math.min(level, next), angle = Math.PI / 8, back = roofOf(low).depth - 1;
    for (let i = 0; i < 4; i++) { const t = turn - angle * (i + 0.5); wall(spin(t, k < 2 ? 54 : -54, k === 0 || k === 3 ? -36 : 36, CORNER), 2 * (CORNER + back + ROW / 2) * Math.tan(angle / 2), height(low), roofOf(low).depth - 0.1); }
  });
  // its name, high on the outside of the main stand
  const main = club.stands[0]!;
  if (main >= 2) {
    const c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = 1024; c.height = 96;
    x.fillStyle = colour; x.fillRect(0, 0, 1024, 96); x.fillStyle = inkOn(colour); x.font = '800 62px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(club.ground.toUpperCase(), 512, 52, 980);
    const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
    const sign = new Mesh(new PlaneGeometry(36, 3.4), new MeshLambertMaterial({ map })); sign.position.set(0, height(main) - 2.6, -(42 + roofOf(main).depth + 0.5)); sign.rotation.y = Math.PI; group.add(sign);
  }
  const windows = new MeshBasicMaterial({ vertexColors: true });
  if (!solid.empty) { const m = new Mesh(solid.geometry(), new MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; group.add(m); }
  if (!glass.empty) group.add(new Mesh(glass.geometry(), windows));
  return { group, windows };
}
