/** Postures that no movement of a match has: turning a bone to point somewhere, taking a wrist to a place, and sitting on the grass. */
import { type Bone, Quaternion, Vector3 } from 'three';
import type { Man } from './man.ts';

const UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0);

/** turns a bone so that `end` lies the way `to` says, as seen by a man who looks along z when `yaw` is 0 */
export function swing(man: Man, bone: Bone, end: Bone, to: Vector3, yaw: number): Quaternion {
  const now = end.getWorldPosition(new Vector3()).sub(bone.getWorldPosition(new Vector3())).normalize(), turn = new Quaternion().setFromUnitVectors(now, to.applyAxisAngle(UP, yaw).normalize()), from = bone.parent!.getWorldQuaternion(new Quaternion());
  bone.quaternion.premultiply(from.clone().invert().multiply(turn).multiply(from)); man.group.updateMatrixWorld(true);
  return turn;
}

/** takes one wrist to a place in the world. Shoulder, elbow and wrist make a triangle whose three sides are known. */
export function reachFor(man: Man, n: 'L' | 'R', goal: Vector3, yaw: number): void {
  const side = n === 'L' ? 1 : -1, upper = man.bone(`upperarm01.${n}`), lower = man.bone(`lowerarm01.${n}`), wrist = man.bone(`wrist.${n}`);
  const S = upper.getWorldPosition(new Vector3()), E = lower.getWorldPosition(new Vector3()), one = S.distanceTo(E), two = E.distanceTo(wrist.getWorldPosition(new Vector3()));
  const along = goal.clone().sub(S), far = Math.max(Math.abs(one - two) + 0.01, Math.min(one + two - 0.002, along.length())), cos = (one * one + far * far - two * two) / (2 * one * far);
  along.normalize(); const out = new Vector3(side, -0.7, -0.25).applyAxisAngle(UP, yaw); out.addScaledVector(along, -out.dot(along)).normalize();
  const own = (v: Vector3) => v.applyAxisAngle(UP, -yaw);
  swing(man, upper, lower, own(along.clone().multiplyScalar(cos).addScaledVector(out, Math.sqrt(Math.max(0, 1 - cos * cos)))), yaw);
  swing(man, lower, wrist, own(goal.clone().sub(lower.getWorldPosition(new Vector3()))), yaw);
}

/** on the grass with his knees up, his arms on them and his head down. Every third one hides his face. `k`: which man, so that not all sit alike */
export function sit(man: Man, k: number): void {
  const yaw = man.group.rotation.y + ((k % 5) - 2) * 0.12, size = man.group.scale.y, ground = man.group.position.y;
  for (const b of man.bones) b.quaternion.identity();
  man.bones[0]!.position.set(...man.body.heads[0]!);
  man.group.rotation.set(0, yaw, 0); man.group.updateMatrixWorld(true);
  // lowered until his seat is on the grass
  const hip = man.bone('upperleg01.L').getWorldPosition(new Vector3()).y - ground;
  man.group.position.y = ground - hip + 0.13 * size; man.group.updateMatrixWorld(true);
  for (const [n, side] of [['L', 1], ['R', -1]] as const) {
    const wide = 0.2 + (k % 4) * 0.05;
    swing(man, man.bone(`upperleg01.${n}`), man.bone(`lowerleg01.${n}`), new Vector3(side * wide, 0.62, 0.8), yaw);
    swing(man, man.bone(`lowerleg01.${n}`), man.bone(`foot.${n}`), new Vector3(side * 0.02, -0.82, 0.57), yaw);
  }
  // bent forward over them
  for (const [name, by] of [['spine04', 0.14], ['spine02', 0.16], ['neck01', 0.14], ['head', k % 3 ? 0.3 : 0.42]] as const) man.bone(name)?.quaternion.multiply(new Quaternion().setFromAxisAngle(RIGHT, by));
  man.group.updateMatrixWorld(true);
  const at = (name: string) => man.bone(name).getWorldPosition(new Vector3()), ahead = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  for (const n of ['L', 'R'] as const) {
    const goal = k % 3 === 0 ? at('head').add(new Vector3((n === 'L' ? 0.07 : -0.07) * Math.cos(yaw), -0.02, (n === 'L' ? -0.07 : 0.07) * Math.sin(yaw))).addScaledVector(ahead, 0.13)
      // the wrists hang a little past the knees
      : at(`lowerleg01.${n}`).add(new Vector3(0, 0.04, 0)).addScaledVector(ahead, 0.09);
    reachFor(man, n, goal, yaw);
  }
  man.fist(0.1); man.group.updateMatrixWorld(true);
}
