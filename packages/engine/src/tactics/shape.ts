/** Where a team stands, for the tactics board. The match engine's own placing rules, without opponents, runs or marking. */
import { type Position, type Unit, UNIT_OF } from '@bl/shared';
import { finishingOf, IN_FRONT, lastRow, nearSpot, whoDoes } from '../match/attack.ts';
import { comeShort } from '../match/free.ts';
import { frontOf, momentOf, momentPlace, standAt } from '../match/defend.ts';
import { gather, startAt, startersOf } from '../match/build.ts';
import { placesOf, slotsOf } from '../match/formations.ts';
import { habitsOf } from '../match/roles.ts';
import { TUNED } from '../match/tunables.ts';
import type { Tactics } from '../match/types.ts';

export interface Spot { slot: number; unit: Unit; /** metres from the own goal line, and from the left touchline */ x: number; y: number }
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)), K = TUNED;
export function teamShape(tac: Tactics, ball: number, withBall: boolean, asks: ReadonlyMap<number, readonly unknown[]> = new Map()): Spot[] {
  const width = tac.width ?? 1;
  const form = (withBall && tac.formIn) || tac.form, roles = (withBall && tac.rolesIn) || tac.roles, duties = (withBall && tac.dutyIn) || tac.duty, slots = slotsOf(form), jobs = withBall ? whoDoes(tac, K.roleFar, K.ideaShape) : [], start = startersOf(tac, finishingOf(tac, K.ideaShape));
  return placesOf(form).map(([role, hu, hv], slot): Spot => {
    const pos = slots[slot]!, hab = habitsOf(roles?.[slot], undefined, undefined, undefined, K.roleHabits), job = jobs[slot], duty = (job && job.why !== 'role' ? [-1, 0, 1, 1][job.far]! : role === 'DC' ? Math.max(0, duties?.[slot] ?? 0) : (duties?.[slot] ?? 0)) * K.roleDuty, ask = asks.get(slot) ?? [], has = (a: string) => ask.includes(a);
    let x: number, y = 34;
    if (role === 'GK') x = cl(ball * 0.1 + hab.push * cl(ball / 60, 0, 1), 1.5, (tac.line === 2 ? 14 : 9) + hab.push);
    else if (withBall) {
      x = hu * 105 * 0.55 + ball * 0.5 + 7 + tac.ment * (hu > 0.3 ? K.mentPush : K.mentPush / 2) + duty * K.dutyPush + hab.push - (hab.drop && ball < 50 ? hab.drop : 0) + (has('forward') ? 5 : has('hold') ? -6 : 0);
      const spread = (1 + (width - 1) * (width > 1 ? 0.14 : 0.2)) * (ball > 45 ? hab.wide : 1) * (has('wide') ? 1.25 : has('inside') ? 0.6 : 1);
      y = cl(34 + (hv - 0.5) * 66 * spread, 2, 66);
      if (tac.pass === 2 && role === 'ST') x += 4;
      if (role === 'FB' && ball > 45) x += tac.ment * 3 + 3;
      if (ball > 78 && role === 'ST' && hab.push >= 0) x = Math.max(x, K.strikerSpot);
      // the same rules as in the match: see `target` in match.ts
      const spot = job?.why === 'you' ? tac.near?.[slot] : 0, u = cl((ball - 62) / 10, 0, 1);
      if (job?.far === 0) { x = Math.min(lastRow(tac.line, ball) + (job.row ? 0 : IN_FRONT), Math.max(ball + 9, 14)); if (spot && ball > 66) y = nearSpot(spot)[1]; }
      else if (job && job.firm && u > 0) {
        if (spot) { const [sx, sy] = nearSpot(spot); x += (sx - x) * u; y += (sy - y) * u; }
        else if (job.far === 1) x = Math.min(x, ball - 5 + (1 - u) * 12);
        else if (job.far === 2) x = Math.max(x, x + (Math.min(85, ball + 1) - x) * u);
        else { x = Math.max(x, x + (94 - x) * u); y += (34 - y) * 0.55 * u; }
      }
      if (job && job.far !== 0 && !(spot && ball > 62)) { if (has('short')) [x, y] = comeShort(x, y, ball, 34); else if (has('behind') && hu > 0.5 && ball > 25 && ball < 84) x += 6; }
      if (job) { if (job.far !== 0 && !spot && ball > 52) y = gather(start.way, hu, ball, y); else if (ball <= 52) { const [sx, sy] = startAt(start, slot, ball, tac.line, ball < 20, x, y); y = sx === x && sy === y && job.far !== 0 ? gather(start.way, hu, ball, y) : sy; x = sx; } }
      x = cl(x, 8, 101);
    } else {
      const place = momentPlace(tac, slot, ball);
      [x, y] = standAt({ group: role, hu, hv, hold: hab.hold, across: hab.across, duty, line: tac.line, compact: tac.compact ?? 1, front: frontOf(tac), ment: tac.ment, push: tac.push, step: K.guards ? K.lineStep : undefined }, place, ball, 34);
    }
    return { slot, unit: UNIT_OF[pos], x, y };
  });
}
export interface ShapeFacts { units: { unit: Unit; players: number; height: number }[]; length: number; width: number; /** plain warnings about gaps */ warnings: string[] }
export function shapeFacts(tac: Tactics, ball: number, withBall: boolean): ShapeFacts {
  const spots = teamShape(tac, ball, withBall), field = spots.filter((s) => s.unit !== 'Keeper'), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), warnings: string[] = [];
  const units = (['Defence', 'Midfield', 'Attack'] as const).map((unit) => { const own = field.filter((s) => s.unit === unit); return { unit, players: own.length, height: mean(own.map((s) => s.x)) }; }).filter((u) => u.players);
  units.slice(1).forEach((u, i) => { const gap = u.height - units[i]!.height; if (gap > 18 && !withBall) warnings.push(`${Math.round(gap)} metres between ${units[i]!.unit.toLowerCase()} and ${u.unit.toLowerCase()}. Opponents will play in that gap.`); });
  const form = (withBall && tac.formIn) || tac.form, duty = (withBall && tac.dutyIn) || tac.duty, roles = (withBall && tac.rolesIn) || tac.roles, slots = slotsOf(form), places = placesOf(form), count = (f: (p: Position, i: number) => boolean) => slots.filter(f).length, d = (i: number) => duty?.[i] ?? 0;
  const wide = (p: Position) => p[0] === 'L' || p[0] === 'R', backs = count((p, i) => wide(p) && UNIT_OF[p] === 'Defence' && d(i) === 1), centre = count((p) => p === 'CB');
  if (withBall) {
    const stay = count((p, i) => i > 0 && places[i]![1] < 0.38 && d(i) < 1);
    if (stay < 3) warnings.push(`${stay === 0 ? 'Nobody stays' : stay === 1 ? 'Only one man stays' : 'Only two men stay'} behind the ball. Losing it will hurt.`);
    if (backs === 2 && centre === 2) warnings.push('Both full-backs attack.');
    if (!count((p) => p === 'ST')) warnings.push('Nobody plays up front in the middle.');
    for (const [side, name] of [['L', 'left'], ['R', 'right']] as const) if (!count((p) => p[0] === side)) warnings.push(`Nobody is wide on the ${name}.`);
  } else {
    if (centre < 2) warnings.push(centre ? 'Only one centre-back guards the middle.' : 'No centre-back guards the middle.');
    if (!count((p, i) => p === 'DM' || (p === 'CM' && (d(i) < 0 || roles?.[i] === 'ball-winner' || roles?.[i] === 'screen')))) warnings.push('Nobody is told to hold in midfield.');
    for (const [side, name] of [['L', 'left'], ['R', 'right']] as const) { const own = slots.filter((p) => p[0] === side); if (!own.length) warnings.push(`Nobody defends the ${name} wing.`); else if (own.length === 1) warnings.push(`One man defends the whole ${name} wing.`); }
  }
  return { units, length: Math.max(...field.map((s) => s.x)) - Math.min(...field.map((s) => s.x)), width: Math.max(...field.map((s) => s.y)) - Math.min(...field.map((s) => s.y)), warnings };
}
