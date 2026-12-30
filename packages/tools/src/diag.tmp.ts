import { makeWorld, startSeason, openRound, playReady, teamSheet, tacticsFor, type Ready, type Tactics } from '@bl/engine';
import { createRng } from '@bl/shared';
const seed = (n: number) => `season-check/${n}`;
const keys = ['sh', 'on', 'cor', 'foul', 'off', 'pas', 'ok', 'pos'] as const;
type Tot = Record<(typeof keys)[number], number> & { g: number };
const zero = (): Tot => ({ sh: 0, on: 0, cor: 0, foul: 0, off: 0, pas: 0, ok: 0, pos: 0, g: 0 });
const variants = ['as-is', 'neutral', 'noIdeas', 'noRoles', 'noFormIn', 'plain', 'plainNoFormIn'] as const;
for (const division of [1, 2] as const) {
  const tot = Object.fromEntries(variants.map((v) => [v, zero()])) as Record<(typeof variants)[number], Tot>;
  let m = 0;
  for (let w = 1; w <= 3; w++) {
    const s = startSeason(makeWorld(createRng(seed(w)), seed(w)), division);
    for (let round = 0; round < 2; round++) {
      for (const r of openRound(s)) {
        m++;
        const sheets = (x: Ready, tac: [Tactics, Tactics], asks: Ready['settings'][0]['asks'][], weather: boolean): Ready => ({ ...x, weather: weather ? x.weather : undefined, minds: [undefined, undefined], sheets: ([0, 1] as const).map((t) => teamSheet(x.sheets[t]!.n, x.lineups[t]!, () => ({}), 60, tac[t], asks[t])) as Ready['sheets'] });
        const neutralTac = r.tactics, asks = [r.settings[0].asks, r.settings[1].asks] as const;
        const stripRoles = neutralTac.map((t) => { const { roles: _r, duty: _d, rolesIn: _ri, dutyIn: _di, ...rest } = t; return rest; }) as [Tactics, Tactics];
        const stripIdeas = neutralTac.map((t) => ({ ...t, ideas: [] })) as [Tactics, Tactics];
        const noFormIn = neutralTac.map((t) => ({ ...t, formIn: t.form, base: undefined, rolesIn: t.roles, dutyIn: t.duty })) as [Tactics, Tactics];
        const plainTac = ([0, 1] as const).map((t) => { const l = r.lineups[t]!; return { ...tacticsFor('balanced', l.form), formIn: l.formIn, base: l.base, pen: l.penalties, taker: l.corners } as Tactics; }) as [Tactics, Tactics];
        const plainSameForm = plainTac.map((t) => ({ ...t, formIn: t.form, base: undefined })) as [Tactics, Tactics];
        const none: Ready['settings'][0]['asks'][] = [new Map(), new Map()];
        const cases: Record<(typeof variants)[number], Ready> = {
          'as-is': { ...r, minds: [undefined, undefined] },
          neutral: sheets(r, neutralTac as [Tactics, Tactics], asks as never, false),
          noIdeas: sheets(r, stripIdeas, asks as never, false),
          noRoles: sheets(r, stripRoles, asks as never, false),
          noFormIn: sheets(r, noFormIn, asks as never, false),
          plain: sheets(r, plainTac, none as never, false),
          plainNoFormIn: sheets(r, plainSameForm, none as never, false),
        };
        for (const v of variants) {
          const mm = playReady(cases[v]);
          for (const t of mm.st) for (const k of keys) tot[v][k] += t[k];
          tot[v].g += mm.score[0] + mm.score[1];
        }
      }
    }
  }
  console.log(`\nDivision ${division}, ${m} matches`);
  for (const v of variants) { const x = tot[v]; console.log(`${v.padEnd(14)} goals ${(x.g / m).toFixed(2)} shots ${(x.sh / m).toFixed(1)} on ${(x.on / m).toFixed(1)} cor ${(x.cor / m).toFixed(1)} foul ${(x.foul / m).toFixed(1)} off ${(x.off / m).toFixed(1)} passes ${(x.pas / m).toFixed(0)} pass% ${(100 * x.ok / x.pas).toFixed(1)}`); }
}
