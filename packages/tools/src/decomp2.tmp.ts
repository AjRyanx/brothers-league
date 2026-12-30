/** Scratch: decompose prepared-tactic layers more precisely. Usage: node decomp2.tmp.ts <division> <worldFrom> <worldTo> */
import { assignRoles, makeWorld, startSeason, openRound, playReady, prepare, PRESETS, rateTeam, teamSheet, tacticsFor, type Ready, type Tactics, type TeamSheet } from '@bl/engine';
import { createRng } from '@bl/shared';

const division = Number(process.argv[2] ?? 1) as 1 | 2, from = Number(process.argv[3] ?? 5), to = Number(process.argv[4] ?? 5);
const seed = (n: number) => `season-check/${n}`;
const keys = ['sh', 'on', 'cor', 'foul', 'off', 'pas', 'ok'] as const;
type Tot = Record<(typeof keys)[number], number> & { g: number; m: number; pen: number };
const zero = (): Tot => ({ sh: 0, on: 0, cor: 0, foul: 0, off: 0, pas: 0, ok: 0, g: 0, m: 0, pen: 0 });
const SET_KEYS = ['cor', 'aim', 'taker', 'takerLeft', 'pen', 'pens', 'sp', 'wideFree', 'directFree', 'defCorner', 'stayUp'] as const;
const strip = (t: Tactics, ks: readonly string[]): Tactics => { const o = { ...t } as Record<string, unknown>; for (const k of ks) delete o[k]; return o as unknown as Tactics; };
const names = ['full', 'noAdapt', 'noIdeas', 'noAsks', 'noSet', 'noSwaps', 'noShape', 'noRolesIn', 'noRolesDef', 'noRolesBoth', 'preset', 'adaptPlan', 'adaptFormIn', 'adaptFormRolesIn', 'adaptFormRolesDef', 'adaptFormRolesBoth'] as const;
type Name = (typeof names)[number];
const tot: Record<Name, Tot> = Object.fromEntries(names.map((n) => [n, zero()])) as Record<Name, Tot>;
let mismatch = 0, mism = '';

for (let w = from; w <= to; w++) {
  const s = startSeason(makeWorld(createRng(seed(w)), seed(w)), division);
  for (let round = 0; round < 2; round++) {
    for (const r of openRound(s)) {
      const sides = [0, 1] as const, lineups = [r.lineups[0], r.lineups[1]] as const, asksOf = [r.settings[0].asks, r.settings[1].asks] as const;
      const presetTac = (t: 0 | 1): Tactics => { const l = lineups[t]; return { ...tacticsFor(s.bosses.get(t ? r.away : r.home)!.system.preset, l.form), pen: l.penalties, taker: l.corners } as Tactics; };
      const P = sides.map(presetTac) as [Tactics, Tactics];
      const full = [r.tactics[0], r.tactics[1]] as [Tactics, Tactics];
      // sanity: prepare with no information about the opponent (no adaptation)
      const noAdapt = sides.map((t) => {
        const id = t ? r.away : r.home, c = s.clubs.get(id)!, b = s.bosses.get(id)!, l = lineups[t], own = rateTeam(l).overall;
        return prepare(l, b.system, c.manager, own, { overall: own }, t === 0);
      });
      const noAdaptTac = noAdapt.map((p) => p.tactics) as [Tactics, Tactics];
      const noAdaptAsks = noAdapt.map((p) => p.asks as Map<number, never[]>) as [Map<number, never[]>, Map<number, never[]>];
      // Check preparation with the real inputs would reproduce r.tactics: skip comparing, just use r.tactics as full.
      const recomputeShape = (t: 0 | 1): Tactics => { const ft = full[t], l = lineups[t], rr = assignRoles(l.xi, l.form, ft); return { ...ft, formIn: l.form, base: undefined, rolesIn: rr.roles, dutyIn: rr.duty }; };
      const recomputeDef = (t: 0 | 1): Tactics => { const ft = full[t], l = lineups[t], rr = assignRoles(l.xi, l.form, ft, false, true); return { ...ft, roles: rr.roles, duty: rr.duty }; };
      const adaptOf = (t: 0 | 1): Tactics => strip(full[t], [...SET_KEYS, 'swaps', 'ideas', 'roles', 'duty', 'rolesIn', 'dutyIn', 'formIn', 'base']);
      const withShape = (t: 0 | 1): Tactics => ({ ...adaptOf(t), formIn: full[t].formIn, base: full[t].base });
      const withShapeRoles = (t: 0 | 1, roleKind: 'in' | 'def' | 'both'): Tactics => {
        const x = withShape(t);
        return { ...x, ...(roleKind !== 'in' ? { roles: full[t].roles, duty: full[t].duty } : {}), ...(roleKind !== 'def' ? { rolesIn: full[t].rolesIn, dutyIn: full[t].dutyIn } : {}) };
      };
      const cases = {} as Record<Name, Ready>;
      const mk = (tac: [Tactics, Tactics], asks: readonly [Map<number, never[]>, Map<number, never[]>]): Ready => {
        const sheets = sides.map((t) => teamSheet(r.sheets[t]!.n, lineups[t], () => ({}), 60, tac[t], asks[t] as never)) as [TeamSheet, TeamSheet];
        return { ...r, weather: undefined, minds: [undefined, undefined], sheets, tactics: tac };
      };
      const empty = [new Map(), new Map()] as unknown as [Map<number, never[]>, Map<number, never[]>];
      cases.full = mk(full, asksOf as never);
      cases.noAdapt = mk(noAdaptTac, noAdaptAsks);
      cases.noIdeas = mk(full.map((t) => ({ ...t, ideas: [] })) as [Tactics, Tactics], asksOf as never);
      cases.noAsks = mk(full, empty);
      cases.noSet = mk(full.map((t) => strip(t, SET_KEYS)) as [Tactics, Tactics], asksOf as never);
      cases.noSwaps = mk(full.map((t) => ({ ...t, swaps: [] })) as [Tactics, Tactics], asksOf as never);
      cases.noShape = mk(sides.map(recomputeShape) as [Tactics, Tactics], asksOf as never);
      cases.noRolesIn = mk(full.map((t) => ({ ...t, rolesIn: undefined, dutyIn: undefined })) as [Tactics, Tactics], asksOf as never);
      cases.noRolesDef = mk(sides.map(recomputeDef) as [Tactics, Tactics], asksOf as never);
      cases.noRolesBoth = mk(full.map((t) => strip(t, ['roles', 'duty', 'rolesIn', 'dutyIn'])) as [Tactics, Tactics], asksOf as never);
      cases.preset = mk(P, empty);
      cases.adaptPlan = mk(sides.map(adaptOf) as [Tactics, Tactics], empty);
      cases.adaptFormIn = mk(sides.map(withShape) as [Tactics, Tactics], empty);
      cases.adaptFormRolesIn = mk(sides.map((t) => withShapeRoles(t, 'in')) as [Tactics, Tactics], empty);
      cases.adaptFormRolesDef = mk(sides.map((t) => withShapeRoles(t, 'def')) as [Tactics, Tactics], empty);
      cases.adaptFormRolesBoth = mk(sides.map((t) => withShapeRoles(t, 'both')) as [Tactics, Tactics], empty);
      for (const n of names) {
        const mm = playReady(cases[n]);
        for (const t of mm.st) for (const k of keys) tot[n][k] += t[k] ?? 0;
        tot[n].g += mm.score[0] + mm.score[1]; tot[n].m++;
        for (const e of mm.rec) if (e.action === 'restart' && e.outcome === 'pen') tot[n].pen++;
      }
    }
  }
}
for (const n of names) {
  const x = tot[n], m = x.m;
  console.log(JSON.stringify({ division, variant: n, m, g: +(x.g / m).toFixed(3), sh: +(x.sh / m).toFixed(2), on: +(x.on / m).toFixed(2), cor: +(x.cor / m).toFixed(2), foul: +(x.foul / m).toFixed(2), off: +(x.off / m).toFixed(2), pas: +(x.pas / m).toFixed(0), passPct: +(100 * x.ok / x.pas).toFixed(1), pens: +(x.pen / m).toFixed(3) }));
}
