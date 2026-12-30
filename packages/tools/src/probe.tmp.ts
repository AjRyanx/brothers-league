/** Scratch diagnostic: allzero tunables plus tactical transforms. Usage: node probe.tmp.ts <variant> [worlds...] */
import { makeWorld, startSeason, openRound, playReady, teamSheet, TUNED, type Ready, type Tactics, type TeamSheet, type Tunables } from '@bl/engine';
import { createRng } from '@bl/shared';
const variant = process.argv[2] ?? 'zero', worlds = process.argv.slice(3).map(Number), over: Partial<Tunables> = { roleHabits: 0, roleFar: 0, dutyPush: 0, ideaOften: 0, ideaRare: 0, ideaPass: 0 };
const keys = ['sh', 'on', 'cor', 'foul', 'off', 'pas', 'ok'] as const, tot = { g: 0, m: 0, pen: 0, sh: 0, on: 0, cor: 0, foul: 0, off: 0, pas: 0, ok: 0 };
const SET = ['cor', 'aim', 'sp', 'wideFree', 'directFree', 'defCorner', 'stayUp', 'pens', 'pen', 'takerLeft'];
const HAB = ['trap', 'trigger', 'marking', 'theirs', 'high', 'deep'];
const ADP = ['ment', 'compact', 'line', 'pass', 'pressed', 'win', 'width', 'tempo', 'keeperBall', 'watch'];
const del = (t: Tactics, ks: string[]): Tactics => { const o = { ...t } as Record<string, unknown>; for (const k of ks) delete o[k]; return o as unknown as Tactics; };
for (const w of worlds) {
  const s = startSeason(makeWorld(createRng(`season-check/${w}`), `season-check/${w}`), 1);
  for (let round = 0; round < 2; round++) for (const r of openRound(s)) {
    const sides = [0, 1] as const, lineups = [r.lineups[0], r.lineups[1]] as const, asksOf = [r.settings[0].asks, r.settings[1].asks] as const;
    let tac = sides.map((t) => r.tactics[t]!) as [Tactics, Tactics];
    let asks: [Map<number, never[]> | Map<number, any[]> | undefined, any] = [asksOf[0], asksOf[1]];
    if (variant === 'zero') {}
    else if (variant === 'zero_noset') tac = sides.map((t) => del(tac[t]!, SET)) as [Tactics, Tactics];
    else if (variant === 'zero_noformIn') tac = sides.map((t) => { const o = { ...tac[t]! }; if (o.formIn) { o.formIn = o.form; } return o; }) as [Tactics, Tactics];
    else if (variant === 'zero_noformInDel') tac = sides.map((t) => del(tac[t]!, ['formIn'])) as [Tactics, Tactics];
    else if (variant === 'zero_noask') asks = [new Map(), new Map()];
    else if (variant === 'zero_noswap') tac = sides.map((t) => del(tac[t]!, ['swaps'])) as [Tactics, Tactics];
    else if (variant === 'zero_baseHab') tac = sides.map((t) => { const o = { ...tac[t]! } as any, b = (startSeason as any, undefined); return o; }) as [Tactics, Tactics];
    const sheets = sides.map((t) => teamSheet(r.sheets[t]!.n, lineups[t], () => ({}), 60, tac[t], asks[t] as never)) as [TeamSheet, TeamSheet];
    const ready: Ready = { ...r, weather: undefined, minds: [undefined, undefined], sheets, tactics: tac };
    const mm = playReady(ready, { ...TUNED, ...over } as Tunables);
    for (const t of mm.st) for (const k of keys) tot[k] += t[k] ?? 0;
    tot.g += mm.score[0] + mm.score[1]; tot.m++;
    for (const e of mm.rec) if (e.action === 'restart' && e.outcome === 'pen') tot.pen++;
  }
}
const m = tot.m;
console.log(JSON.stringify({ label: variant, m, g: +(tot.g / m).toFixed(3), sh: +(tot.sh / m).toFixed(2), on: +(tot.on / m).toFixed(2), cor: +(tot.cor / m).toFixed(2), foul: +(tot.foul / m).toFixed(2), off: +(tot.off / m).toFixed(2), pas: +(tot.pas / m).toFixed(0), passPct: +(100 * tot.ok / tot.pas).toFixed(1), pens: +(tot.pen / m).toFixed(3) }));
