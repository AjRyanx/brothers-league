/** The tactics view: his own plan, tied to his men. A ring runs with each of them, a thin line leads whoever is out of place back to where the plan wants him, the back men are joined to each other, and an arrow starts at the man who should make a run. Never the other team's. */
import { type IdeaId, settingsOf, type Sheet, teamShape, whoDoes } from '@bl/engine';
import { type BufferGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry } from 'three';

export interface Place { slot: number; x: number; y: number; stays: boolean }
export interface Run { slot: number; to: [number, number] }
export interface Overlay { places: Place[]; /** the men of the last row, by slot, from side to side */ back: number[]; runs: Run[] }
/** where an idea takes the man from where he is, as his own team sees it: metres from the own goal, and from the left */
function run(id: IdeaId, x: number, y: number): [number, number] {
  const out = y < 34 ? -1 : 1;
  if (id === 'overlap') return [Math.min(100, x + 20), 34 + out * 30];
  if (id === 'underlap') return [Math.min(100, x + 20), 34 + out * 14];
  if (id === 'cut-back') return [100, 34 + out * 13];
  if (id === 'late runners') return [92, 34 + out * 4];
  if (id === 'free the winger' || id === 'target man') return [Math.min(100, x + 9), y];
  return [Math.min(100, x + 16), y + (34 - y) * 0.3];
}
/** `ball`: metres from the home goal line */
export function overlayOf(sheet: Sheet, side: 0 | 1, ball: number, withBall: boolean): Overlay {
  const tac = settingsOf(sheet), spots = teamShape(tac, side ? 105 - ball : ball, withBall, new Map(sheet.asks)), jobs = whoDoes(tac), on = ([x, y]: readonly [number, number]): [number, number] => (side ? [105 - x, 68 - y] : [x, y]);
  const back = spots.filter((s) => s.slot && s.unit === 'Defence' && (!withBall || jobs[s.slot]!.far === 0)).sort((a, b) => a.y - b.y).map((s) => s.slot);
  return {
    places: spots.map((s) => { const [x, y] = on([s.x, s.y]); return { slot: s.slot, x, y, stays: s.slot > 0 && jobs[s.slot]!.far === 0 }; }), back,
    runs: withBall ? (tac.ideas ?? []).flatMap((i) => { const s = spots[i.who ?? -1]; return s ? [{ slot: s.slot, to: on(run(i.id, s.x, s.y)) }] : []; }) : [],
  };
}
const paint = (color: string, opacity: number) => new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const DASHES = 12;
/** metres from his place before a line shows the way back, and where it goes again; and how near the ball a man has other things to do */
export const AWAY = { out: 6, home: 4, ball: 9, /** with more men away than this no way back is drawn */ most: 5 };
/** lays a strip of the grass from one point to another, both in metres of the pitch */
function lay(m: Mesh, x: number, y: number, x1: number, y1: number, short = 0): void { const L = Math.hypot(x1 - x, y1 - y) || 1, a = Math.min(0.5, short / L); m.visible = L > short * 1.5; m.scale.x = Math.max(0.01, L - short); m.position.set(x + (x1 - x) * (0.5 + a / 2) - 52.5, 0, y + (y1 - y) * (0.5 + a / 2) - 34); m.rotation.y = -Math.atan2(y1 - y, x1 - x); }
export class PlanView {
  readonly group = new Group();
  #plain = paint('#ffffff', 0.85); #stays = paint('#ffd447', 0.95); #thin = paint('#ffd447', 0.6); #way = paint('#ffffff', 0.5); #arrow = paint('#8fe3ff', 0.9);
  #men: { ring: Mesh; way: Mesh; spot: Mesh; out: boolean }[] = []; #back: Mesh[] = []; #runs: { dashes: Mesh[]; head: Mesh }[] = []; #at: { x: number; y: number }[] = []; #sheet: Sheet | undefined; #with = false; #since = 0;
  constructor() {
    this.group.visible = false; this.group.position.y = 0.04; const flat = <T extends BufferGeometry>(g: T) => g.rotateX(-Math.PI / 2), ring = flat(new RingGeometry(0.72, 0.95, 36)), spot = flat(new RingGeometry(0, 0.5, 24)), strip = flat(new PlaneGeometry(1, 0.16)), band = flat(new PlaneGeometry(1, 0.26)), dash = flat(new PlaneGeometry(1, 0.3)), head = flat(new RingGeometry(0, 1.1, 3));
    for (let i = 0; i < 11; i++) { const m = { ring: new Mesh(ring, this.#plain), way: new Mesh(strip, this.#way), spot: new Mesh(spot, this.#way), out: false }; this.#men.push(m); this.group.add(m.ring, m.way, m.spot); }
    for (let i = 0; i < 5; i++) { const m = new Mesh(band, this.#thin); this.#back.push(m); this.group.add(m); }
    for (let i = 0; i < 4; i++) { const r = { dashes: Array.from({ length: DASHES }, () => new Mesh(dash, this.#arrow)), head: new Mesh(head, this.#arrow) }; this.#runs.push(r); this.group.add(...r.dashes, r.head); }
  }
  hide(): void { this.group.visible = false; }
  /** `at`: where everybody and the ball are drawn now, two numbers each, the ball at 44. `own`: who has the ball, 0 to 21, or -1 while it is on its way. `there`: whether a man is on the pitch. */
  show(sheet: Sheet, side: 0 | 1, at: ArrayLike<number>, there: (i: number) => boolean, own: number, dt: number, /** second half: his team plays the other way */ turned = false): void {
    this.group.visible = true; const bx = at[44]!, by = at[45]!, first = !this.#at.length || this.#sheet !== sheet;
    // a ball that is lost and won back at once does not turn the picture round
    if (own >= 0) { const has = own < 11 === (side === 0); this.#since = has === this.#with ? 0 : this.#since + dt; if (this.#since > 0.35 || !this.#at.length) { this.#with = has; this.#since = 0; } }
    const along = Math.max(0, Math.min(105, bx)), plain = overlayOf(sheet, side, turned ? 105 - along : along, this.#with), spin = (x: number, y: number): [number, number] => [105 - x, 68 - y], o = turned ? { ...plain, places: plain.places.map((p) => ({ ...p, x: 105 - p.x, y: 68 - p.y })), runs: plain.runs.map((r) => ({ ...r, to: spin(...r.to) })) } : plain, k = first ? 1 : 1 - Math.exp(-dt * 3.5), man = (slot: number) => side * 11 + slot, x = (slot: number) => at[man(slot) * 2]!, y = (slot: number) => at[man(slot) * 2 + 1]!; this.#sheet = sheet;
    o.places.forEach((p, i) => {
      const goal = (this.#at[i] ??= { x: p.x, y: p.y }), m = this.#men[i]!, here = there(man(i)); goal.x += (p.x - goal.x) * k; goal.y += (p.y - goal.y) * k;
      m.ring.visible = here; m.ring.position.set(x(i) - 52.5, 0, y(i) - 34); m.ring.material = p.stays ? this.#stays : this.#plain;
      // whoever plays the ball or goes for it is not out of place, and the keeper knows his
      const far = Math.hypot(goal.x - x(i), goal.y - y(i)), busy = i === 0 || own === man(i) || Math.hypot(bx - x(i), by - y(i)) < AWAY.ball; m.out = here && !busy && far > (m.out ? AWAY.home : AWAY.out);
      if (m.out) lay(m.way, x(i), y(i), goal.x, goal.y, 0.95); else m.way.visible = false; m.spot.visible = m.out; m.spot.position.set(goal.x - 52.5, 0, goal.y - 34);
    });
    // at a corner, or just after the ball has changed hands, nearly everybody is somewhere else: lines from all of them would say nothing
    if (this.#men.filter((m) => m.out).length > AWAY.most) for (const m of this.#men) m.way.visible = m.spot.visible = false;
    const back = o.back.filter((i) => there(man(i))); this.#back.forEach((m, i) => { const a = back[i], b = back[i + 1]; if (a === undefined || b === undefined) m.visible = false; else lay(m, x(a), y(a), x(b), y(b)); });
    this.#runs.forEach((r, i) => {
      const w = o.runs[i], sx = w ? x(w.slot) : 0, sy = w ? y(w.slot) : 0, dx = w ? w.to[0] - sx : 0, dy = w ? w.to[1] - sy : 0, L = Math.hypot(dx, dy) || 1;
      // he is there already, past it, or has the ball himself
      const on = !!w && there(man(w.slot)) && own !== man(w.slot) && L > 5 && (!!side !== turned ? -dx : dx) > -2; for (const m of [...r.dashes, r.head]) m.visible = on; if (!w || !on) return;
      const ux = dx / L, uy = dy / L, turn = -Math.atan2(uy, ux);
      r.dashes.forEach((m, j) => { const far = 2 + j * Math.max(1.9, (L - 3) / DASHES); m.visible = far < L - 1.4; m.position.set(sx + ux * far - 52.5, 0, sy + uy * far - 34); m.rotation.y = turn; });
      r.head.position.set(w.to[0] - ux * 0.6 - 52.5, 0, w.to[1] - uy * 0.6 - 34); r.head.rotation.y = turn;
    });
  }
}
