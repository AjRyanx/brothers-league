/**
 * Men who act in a scene off the pitch: awards night, a signing, a farewell. They walk, they stand as men stand for a
 * photograph, or they are put in any posture, which no movement of a match has.
 */
import { type Object3D, Quaternion, Scene, Vector3 } from 'three';
import type { Bone } from 'three';
import { reachFor, swing } from './sit.ts';
import type { Look } from '@bl/art';
import { Cloth } from './cloth.ts';
import { Man, Wardrobe } from './man.ts';
import type { Files } from './men-files.ts';
import { Library, Mover } from './motion.ts';
import { grow, recipe } from './people.ts';

/** what is held straight while he walks */
const UPRIGHT = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head'], UPWARD = new Vector3(0, 1, 0);

export interface Actor { man: Man; mover: Mover; cloth: Cloth; since: number; k: number; end: () => void }
export interface Person { id: number; age: number; look: Look; g?: 'm' | 'f' }
/** wrists, from his own feet, when he looks along z */
export interface Hands { L: Vector3; R: Vector3 }
/** which way thigh and shin point, when he looks along z */
export interface Legs { L: [Vector3, Vector3]; R: [Vector3, Vector3] }
/** wrists on both sides of something held: how far apart, how high, how far out */
export const hands = (wide: number, high: number, out: number): Hands => ({ L: new Vector3(wide, high, out), R: new Vector3(-wide, high, out) });

export class Cast {
  readonly all = new Map<string, Actor>(); #scene: Scene; #files: Files; #wardrobe: Wardrobe; #lib: Library;
  /** seconds the scene has run: nobody is quite still */ t = 0;
  constructor(scene: Scene, files: Files) { this.#scene = scene; this.#files = files; this.#wardrobe = new Wardrobe(files); this.#lib = new Library(files); }

  get wardrobe(): Wardrobe { return this.#wardrobe; }
  /** `parts` and `clothes`: what he wears, shoes included */
  add(key: string, who: Person, parts: string[] | undefined, clothes: ConstructorParameters<typeof Man>[3], end: () => void = () => {}, files: Files = this.#files, keeper = false): Actor {
    const rec = recipe(who, keeper, files), man = new Man(this.#wardrobe, grow(files, rec, keeper, parts), this.#wardrobe.skins(rec), clothes);
    /* the fine one: these are seen from near */ man.among(); man.level(0); man.group.visible = false; this.#scene.add(man.group);
    // one small lamp's shadows fall in blotches on cloth: his own shadow still lies on the floor
    man.group.traverse((o: Object3D) => { o.receiveShadow = false; });
    const a: Actor = { man, mover: new Mover(this.#lib, this.all.size + 7), cloth: new Cloth(), since: 0, k: this.all.size, end: () => { man.end(); end(); } };
    this.all.set(key, a);
    return a;
  }

  /** walking: the match's own walk, with his back and head held up. `clap`: and clapping as he goes */
  walk(g: Actor, x: number, y: number, z: number, vx: number, vz: number, dt: number, pose: 'stand' | 'applaud' = 'stand'): void {
    // a man who was not there a picture ago is put down where he belongs, not walked there
    const fresh = !g.man.group.visible; g.man.group.visible = true; g.since = fresh ? 0 : g.since + dt;
    g.mover.step(g.man, { x, z, vx, vz, size: 1, dt: fresh ? 0 : dt, pose, since: g.since, ball: new Vector3(x + vx * 30, 1.6, z + vz * 30), ballSpeed: 0, owns: false, keeper: false, still: false, calm: true, who: g.k + 7, detail: 0 });
    for (const n of UPRIGHT) g.man.bone(n)?.quaternion.identity();
    g.man.group.position.y += y; g.man.group.updateMatrixWorld(true); g.cloth.step(g.man, dt, false);
  }

  /**
   * Standing for a photograph: straight legs, a straight back and his head up, which no movement of a match has. It is the
   * figure as it was built, with his arms brought down, or his wrists taken to where `hands` says (from his own feet).
   */
  stand(g: Actor, x: number, y: number, z: number, yaw: number, dt: number, hands?: Hands, legs?: Legs): void {
    const man = g.man; man.group.visible = true; g.since += dt;
    for (const b of man.bones) b.quaternion.identity();
    man.bones[0]!.position.set(...man.body.heads[0]!);
    man.group.position.set(x, y, z); man.group.rotation.set(0, yaw, 0); man.group.scale.setScalar(1);
    // he is not a statue
    man.bone('head')?.quaternion.setFromAxisAngle(UPWARD, 0.09 * Math.sin(this.t * 0.6 + g.k * 2.1));
    man.group.updateMatrixWorld(true);
    const turns = (bone: Bone, end: Bone, to: Vector3) => swing(man, bone, end, to, yaw);
    for (const [n, side] of [['L', 1], ['R', -1]] as const) {
      if (legs) { const [down, shin] = legs[n]; turns(man.bone(`upperleg01.${n}`), man.bone(`lowerleg01.${n}`), down.clone().normalize()); turns(man.bone(`lowerleg01.${n}`), man.bone(`foot.${n}`), shin.clone().normalize()); }
      // the figure was built with its feet wide apart: the leg comes in from the hip, and the foot stays flat
      else {
        const thigh = man.bone(`upperleg01.${n}`), foot = man.bone(`foot.${n}`), turned = turns(thigh, foot, new Vector3(side * 0.035, -1, 0)), above = foot.parent!.getWorldQuaternion(new Quaternion());
        foot.quaternion.premultiply(above.clone().invert().multiply(turned.invert()).multiply(above)); man.group.updateMatrixWorld(true);
      }
      if (hands) { reachFor(man, n, hands[n].clone().applyAxisAngle(UPWARD, yaw).add(man.group.position), yaw); continue; }
      const upper = man.bone(`upperarm01.${n}`), lower = man.bone(`lowerarm01.${n}`);
      turns(upper, lower, new Vector3(side * 0.17, -1, 0)); turns(lower, man.bone(`wrist.${n}`), new Vector3(side * 0.07, -1, 0.12));
    }
    man.fist(hands ? -0.15 : 0.15); man.group.updateMatrixWorld(true); g.cloth.step(man, dt, true);
  }

  /** takes one wrist to a place in the world */
  arm(g: Actor, n: 'L' | 'R', goal: Vector3, yaw: number): void { reachFor(g.man, n, goal, yaw); }

  /** the hands of a man who claps in front of his chest */
  claps(g: Actor): Hands { return hands(0.035 + 0.1 * Math.abs(Math.sin(this.t * 7 + g.k)), 1.27, 0.3); }

  end(): void { for (const g of this.all.values()) g.end(); this.#wardrobe.end(); }
}
