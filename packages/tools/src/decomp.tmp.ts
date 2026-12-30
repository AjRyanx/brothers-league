/** Scratch: decompose which prepared-tactic layers inflate league match stats. Usage: node decomp.tmp.ts <division> <worldFrom> <worldTo> */
import { makeWorld, startSeason, openRound, playReady, teamSheet, tacticsFor, type Ready, type Tactics, type TeamSheet } from '@bl/engine';
import { createRng } from '@bl/shared';

const division = Number(process.argv[2] ?? 1) as 1 | 2, from = Number(process.argv[3] ?? 1), to = Number(process.argv[4] ?? 2);
const seed = (n: number) => `season-check/${n}`;
const keys = ['sh', 'on', 'cor', 'foul', 'off', 'pas', 'ok', 'idea', 'cross', 'pen'] as const;
type Tot = Record<(typeof keys)[number], number> & { g: number; m: number };
const zero = (): Tot => ({ sh: 0, on: 0, cor: 0, foul: 0, off: 0, pas: 0, ok: 0, idea: 0, cross: 0, pen: 0, g: 0, m: 0 });
const SET_KEYS = ['cor', 'aim', 'taker', 'takerLeft', 'pen', 'pens', 'sp', 'wideFree', 'directFree', 'defCorner', 'stayUp'] as const;
const stripSet = (t: Tactics): Tactics => { const o = { ...t } as Record<string, unknown>; for (const k of SET_KEYS) delete o[k]; return o as unknown as Tactics; };
const stripRoles = (t: Tactics): Tactics => { const o = { ...t } as Record<string, unknown>; for (const k of ['roles', 'duty', 'rolesIn', 'dutyIn']) delete o[k]; return o as unknown as Tactics; };
const names = ['full', 'plain', 'preset', 'pIdeas', 'pFormIn', 'pRoles', 'pAsks', 'pSwaps', 'pSet', 'pAdapt', 'noIdeas', 'noRoles', 'noFormIn', 'noAsks', 'noSwaps'] as const;
type Name = (typeof names)[number];
const tot: Record<Name, Tot> = Object.fromEntries(names.map((n) => [n, zero()])) as Record<Name, Tot>;

for (let w = from; w <= to; w++) {
  const s = startSeason(makeWorld(createRng(seed(w)), seed(w)), division);
  const presetOf = new Map([...s.clubs].map(([id, c]) => [id, s.bosses.get(id)!.system.preset]));
  for (let round = 0; round < 2; round++) {
    for (const r of openRound(s)) {
      const sides = [0, 1] as const;
      const lineups = [r.lineups[0], r.lineups[1]] as const;
      const setOf = [r.tactics[0], r.tactics[1]] as const;
      const asksOf = [r.settings[0].asks, r.settings[1].asks] as const;
      const presetTac = (t: 0 | 1): Tactics => { const l = lineups[t]; return { ...tacticsFor(presetOf.get(t ? r.away : r.home)!, l.form), pen: l.penalties, taker: l.corners } as Tactics; };
      const mk = (tac: [Tactics, Tactics], asks: readonly [Map<number, never[]>, Map<number, never[]>] | [Map<number, never[]>, Map<number, never[]>], weather = false): Ready => {
        const sheets = sides.map((t) => teamSheet(r.sheets[t]!.n, lineups[t], () => ({}), 60, tac[t], asks[t] as never)) as [TeamSheet, TeamSheet];
        return { ...r, weather: weather ? r.weather : undefined, minds: [undefined, undefined], sheets, tactics: tac };
      };
      const full = setOf;
      const P = sides.map(presetTac) as [Tactics, Tactics];
      const cases: Record<Name, Ready> = {
        full: mk(full, asksOf),
        plain: mk(sides.map((t) => ({ ...tacticsFor('balanced', lineups[t].form), formIn: lineups[t].form, base: undefined, pen: lineups[t].penalties, taker: lineups[t].corners })) as [Tactics, Tactics], [new Map(), new Map()]),
        preset: mk(P, [new Map(), new Map()]),
        pIdeas: mk(P.map((t, i) => ({ ...t, ideas: full[i]!.ideas })) as [Tactics, Tactics], [new Map(), new Map()]),
        pFormIn: mk(P.map((t, i) => ({ ...t, formIn: full[i]!.formIn, base: full[i]!.base })) as [Tactics, Tactics], [new Map(), new Map()]),
        pRoles: mk(P.map((t, i) => ({ ...t, formIn: full[i]!.formIn, base: full[i]!.base, roles: full[i]!.roles, duty: full[i]!.duty, rolesIn: full[i]!.rolesIn, dutyIn: full[i]!.dutyIn })) as [Tactics, Tactics], [new Map(), new Map()]),
        pAsks: mk(P, asksOf),
        pSwaps: mk(P.map((t, i) => ({ ...t, swaps: full[i]!.swaps })) as [Tactics, Tactics], [new Map(), new Map()]),
        pSet: mk(P.map((t, i) => { const x = { ...t } as Record<string, unknown>, src = full[i]! as unknown as Record<string, unknown>; for (const k of SET_KEYS) if (src[k] !== undefined) x[k] = src[k]; return x as unknown as Tactics; }) as [Tactics, Tactics], [new Map(), new Map()]),
        pAdapt: mk(sides.map((t) => { const x = stripSet(stripRoles({ ...full[t]!, ideas: [], swaps: [], formIn: full[t]!.form, base: undefined })); return x; }) as [Tactics, Tactics], [new Map(), new Map()]),
        noIdeas: mk(full.map((t) => ({ ...t, ideas: [] })) as [Tactics, Tactics], asksOf),
        noRoles: mk(full.map(stripRoles) as [Tactics, Tactics], asksOf),
        noFormIn: mk(full.map((t) => ({ ...t, formIn: t.form, base: undefined, rolesIn: t.roles, dutyIn: t.duty })) as [Tactics, Tactics], asksOf),
        noAsks: mk(full, [new Map(), new Map()]),
        noSwaps: mk(full.map((t) => ({ ...t, swaps: [] })) as [Tactics, Tactics], asksOf),
      };
      for (const n of names) {
        const mm = playReady(cases[n]);
        for (const t of mm.st) for (const k of keys) tot[n][k] += t[k] ?? 0;
        tot[n].g += mm.score[0] + mm.score[1]; tot[n].m++;
        for (const e of mm.rec) {
          if (e.action === 'pass' && e.outcome === 'offside') tot[n].off += 0;
          if (e.action === 'restart' && e.outcome === 'pen') tot[n].pen++;
        }
      }
    }
  }
}
for (const n of names) {
  const x = tot[n], m = x.m;
  console.log(JSON.stringify({ division, variant: n, m, g: +(x.g / m).toFixed(3), sh: +(x.sh / m).toFixed(2), on: +(x.on / m).toFixed(2), cor: +(x.cor / m).toFixed(2), foul: +(x.foul / m).toFixed(2), off: +(x.off / m).toFixed(2), pas: +(x.pas / m).toFixed(0), passPct: +(100 * x.ok / x.pas).toFixed(1), ideas: +(x.idea / m).toFixed(1), cross: +(x.cross / m).toFixed(1), pens: +(x.pen / m).toFixed(3) }));
}
