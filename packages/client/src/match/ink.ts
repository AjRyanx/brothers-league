/** Arm tattoos: which man has which, and how the ink is wound round his arms.
 * The pictures (public/ink, made by design/tattoo-concept/bake.mjs) are his two arms unrolled: the left one in the left
 * half, the right one in the right, from the shoulder at the top to the wrist at the bottom. White is bare skin. */
import { BufferAttribute, type BufferGeometry, Vector3 } from 'three';
import type { Files } from './men-files.ts';

export const INKS = 100;

/** Say for every point of the skin where on the unrolled arms it lies. The last number is how much of the ink shows there, below zero:
 * a mesh without all this (the shins, which wear the same skin) reads as 0, 0, 0, 1 and so stays bare. */
export function inkOn(g: BufferGeometry, order: Files['order'], heads: [number, number, number][]): void {
  if (g.getAttribute('inkAt')) return;
  const at = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), out = new Float32Array(at.count * 4);
  const arm = order.map((n) => /^(upperarm|lowerarm)/.test(n));
  const limbs = ['L', 'R'].map((side) => ['upperarm01', 'lowerarm01', 'wrist'].map((bone) => new Vector3(...heads[order.indexOf(`${bone}.${side}`)]!)));
  const p = new Vector3();
  for (let v = 0; v < at.count; v++) {
    p.fromBufferAttribute(at, v);
    const side = p.x > 0 ? 1 : -1, joints = limbs[side > 0 ? 0 : 1]!;
    let nearest = Infinity, along = 0, across = 0, ahead = 1;
    for (let i = 0; i < 2; i++) {
      const u = joints[i + 1]!.clone().sub(joints[i]!), length = u.length(); u.divideScalar(length);
      const front = new Vector3(0, 0, 1).addScaledVector(u, -u.z).normalize(), right = u.clone().cross(front), q = p.clone().sub(joints[i]!);
      const down = Math.min(1, Math.max(0, q.dot(u) / length)), off = q.clone().addScaledVector(u, -down * length).length();
      if (off < nearest) { nearest = off; along = i + down; across = q.dot(right) * side; ahead = q.dot(front); }
    }
    let share = 0; for (let k = 0; k < 4; k++) if (arm[si.getComponent(v, k)]) share += sw.getComponent(v, k);
    const round = Math.hypot(across, ahead) || 1;
    // the right arm is 10 further down, so that the shader can tell the two apart
    out.set([across / round, ahead / round, along + (side > 0 ? 0 : 10), -Math.min(1, Math.max(0, (share - 0.3) / 0.4))], v * 4);
  }
  g.setAttribute('inkAt', new BufferAttribute(out, 4));
}

export const INK_VERTEX = { head: 'attribute vec4 inkAt; varying vec4 vInk; varying float vInkRight;', body: 'vInkRight = step(5., inkAt.z); vInk = vec4(inkAt.xy, inkAt.z - 10. * vInkRight, max(0., -inkAt.w));' };
export const INK_HEAD = 'uniform sampler2D uInk; uniform float uInked; varying vec4 vInk; varying float vInkRight;';
/** goes on top of the skin. The turn round the arm jumps once from 1 to 0, which must not pick a smaller picture there. */
export const INK_SKIN = `if (uInked > 0. && vInk.w > 0.) { float turn = atan(vInk.x, vInk.y) / 6.28318 + .5; vec2 place = vec2((turn + step(.5, vInkRight)) * .5, vInk.z * .5), dx = dFdx(place), dy = dFdy(place); dx.x -= floor(dx.x * 2. + .5) * .5; dy.x -= floor(dy.x * 2. + .5) * .5;
    diffuseColor.rgb *= mix(vec3(1.), pow(textureGrad(uInk, place, dx, dy).rgb, vec3(1.35)), vInk.w * smoothstep(0., .08, 2. - vInk.z)); }`;
