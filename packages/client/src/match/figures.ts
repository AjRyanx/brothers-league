/** What the match view asks of whoever draws the men. flat.ts draws them on paper, men.ts in 3D. */
import type { Grip } from './spin.ts';
import type { Object3D, PerspectiveCamera, Vector3 } from 'three';
import type { Kit, Person, PoseName } from '@bl/art';
import type { BACKS, FOULS, TRICKS } from '@bl/server/protocol';
import type { Light } from './sun.ts';
import type { Procession } from './escort.ts';
import type { Prize } from './trophy.ts';

/** What one view of the match remembers about a man from picture to picture */
export interface Actor { id: number; beat: number; /** which way he looks, across the picture */ dir: number; /** which way the paper figure is turned, on its way from one side to the other */ face: number; vx: number; vy: number; lean: number; /** seconds he has stood still */ idle: number; back: boolean; shown: boolean }
/** Where a hand is wanted, which way its elbow goes, and for an open hand the way of the fingers and of the palm */
export interface Reach { at: [number, number, number]; elbow: [number, number, number]; palm?: [[number, number, number], [number, number, number]] }
/** One man in one picture. Metres from the middle of the pitch. */
export interface Drawn {
  x: number; z: number; /** how fast he is seen to run, and how fast he gets faster */ vx: number; vz: number; ax: number; size: number; dt: number; /** the match is slow enough to see a touch */ close: boolean;
  pose: PoseName; /** seconds in this pose */ since: number; /** how far he is through it, for a drawing */ step: number;
  /** the run-up to a goal kick: `swing` is below zero, and he only stands or runs so far */ windup?: { swing: number; angle: number; far?: number; high?: boolean };
  /** a kick, header or throw: steps since it began and which way it goes. If that is known, also how far in metres, `high` or along the grass, and where the ball is struck. */ strike?: { swing: number; angle: number; far?: number; high?: boolean; ball?: Vector3 };
  /** a keeper on his feet meets a shot this high, and holds it or not */ save?: { high: number; holds: boolean };
  /** the ball comes to him: in how many steps, and where he takes it */ takes?: { steps: number; ball: Vector3; /** with a man at his back, and what he does */ back?: (typeof BACKS)[number] };
  /** he wins the ball from an opponent's feet: in how many steps, below zero just after that, and where it is then */ wins?: { steps: number; x: number; z: number }; /** he runs with the ball: steps until his foot is at it, below zero just after that */ taps?: number; /** and which foot */ tapFoot?: 'L' | 'R'; /** all of them that are known */ touches?: { steps: number; foot: 'L' | 'R'; x: number; z: number }[];
  /** he takes on an opponent: how, how far he turns to get past him (radians, to his left), and steps since it was decided */ trick?: { kind: (typeof TRICKS)[number]; turn: number; t: number };
  /** a foul he does or suffers: with whom, how, and steps since he is hit (below zero before that) */ foul?: { does: boolean; other: number; kind: (typeof FOULS)[number]; t: number; hard: boolean; stays: boolean };
  /** a keeper in the air: see dive.ts */ dive?: { q: number; aim: number };
  /** how he runs half a second from now, metres a second, how in the next step (`soon`), and in how many steps that begins */ next?: { vx: number; vz: number; soon: { vx: number; vz: number }; steps: number };
  /** over which shoulder he looks: see FRAME.glance */ glance?: 1 | -1; /** where he looks before he plays it: see `target` in motion.ts */ target?: number;
  /** he sits on the grass, beaten */ sits?: true; /** his hands are held there, whatever his arms were doing */ reach?: { L?: Reach; R?: Reach };
  /** he looks this way, wherever the ball is */ eyes?: { x: number; z: number };
  /** only the referee: what he shows */ sign?: Sign;
  /** he stands this high above the grass */ up?: number; /** he has been put exactly where he belongs: nobody moves him to make room */ posed?: boolean;
  /** he disappears when he stands right in front of the camera */ clear: boolean;
}
/** Something the referee shows. `n` is another for each, `go` is where he points (0 looks along z), and a card stays up until he is told otherwise. */
export interface Sign { n: number; kind: string; go: number; card?: 'yellow' | 'red'; holds?: boolean }
export type Dressed = Person & { clothes: Kit; /** the kit whose colours and badge his club's jacket has. The referee has none. */ coat?: Kit };
/** Somebody who is not one of the 22: what he wears is his kit, or for the manager his own clothes with a tie in the club's colours. */
export interface Guest { p: Dressed & { g?: 'm' | 'f' }; keeper: boolean; tie?: readonly [string, string] }
export interface Figures {
  /** what stands on the pitch */ readonly group: Object3D;
  /** the man in this place from now on */ dress(i: number, p: Dressed, keeper: boolean): void;
  /** what goes on before the kick-off: jackets, children and the referee's ball, see escort.ts. None once that is over. */ walk?(how: Procession | undefined): void;
  /** the men who wear the captain's band from now on, by id */ captains(ids: readonly number[]): void;
  light(l: Light): void;
  /** `lens`: 0 for the match, 1 for the goal that is shown again beside it */
  draw(i: number, a: Actor, d: Drawn, eye: PerspectiveCamera, lens: 0 | 1): void;
  hide(i: number, lens: 0 | 1): void;
  /** nobody comes from anywhere: the picture has jumped */ cut(lens: 0 | 1): void;
  /** after everybody, once ball and camera are where they belong. `owner`: who has the ball, or -1. `star`: who celebrates a goal, or -1. `points`: how many screen points high the picture is. */
  /** hands that hold the ball in this picture */ readonly grip?: Grip | undefined;
  finish(ball: Vector3, owner: number, eye: PerspectiveCamera, dt: number, lens: 0 | 1, points: number, star: number): void;
  /** draws the whole picture, if these men need more than usual for that */ render?(eye: PerspectiveCamera, w: number, h: number, focus?: Vector3): void;
  /** done when the first picture can be drawn without a long wait */ ready?(eye: PerspectiveCamera): Promise<void>;
  /** on a slow computer: makes them easier to draw. `shadow`: the side of the shadow picture, in points. */ simple?(yes: boolean, shadow: number): void;
  /** where one of his bones is in the picture, and which way he looks. None when he cannot be seen, or has no bones. */ bone?(i: number, name: string, out: Vector3): number | undefined;
  /** a medal hangs on this man, or none */ medal?(i: number, on: boolean, prize: Prize, second?: boolean): void;
  /** whether the guests wear their medals yet */ medals?: boolean;
  /** more of a club than its eleven, and the manager: made a few at a time, and each shown where he is put in this picture. None: they go. */ others?(who: readonly Guest[] | undefined, at?: readonly (Drawn | undefined)[], prize?: Prize): void;
  /** where his breath comes out, and which way. False when he cannot be seen. */ mouth?(i: number, out: Vector3, to: Vector3): boolean;
  /** where his name goes. False when he cannot be seen. */ label(i: number, size: number, out: Vector3): boolean;
  end(): void;
}
