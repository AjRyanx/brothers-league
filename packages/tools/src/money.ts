/** Do prices, wages and budgets come out as the plan says? `npm run money -- [leagues]`. Transfers and Seasons (v2), section 9. */
import { ageAt, billOf, firstContracts, firstPurses, MONEY, makeWorld, outlook, shownOf, startSeason, valueOf, wageFor, yearsLeft } from '@bl/engine';
import { createRng } from '@bl/shared';

const leagues = Number(process.argv[2]) || 20, mid = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!, cash = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}m` : `${Math.round(v / 1e3)}k`);
let missed = 0;
const check = (what: string, got: number, want: number, off: number) => { const ok = Math.abs(got / want - 1) <= off; if (!ok) missed++; console.log(`${ok ? 'ok    ' : 'MISSED'} ${what}: ${cash(got)}, plan ${cash(want)}`); };
for (const [ovr, price, wage] of [[65, 1, 9], [70, 2.7, 22], [75, 7.8, 54], [80, 22, 134], [84, 52, 275]] as const) { check(`OVR ${ovr}, price`, valueOf(ovr, ovr, 27, false, 4), price * 1e6, 0.08); check(`OVR ${ovr}, wage`, wageFor(ovr, 27), wage * 1e3, 0.08); }
const worth: [number[], number[]] = [[], []], bills: [number[], number[]] = [[], []], last: number[] = []; let own = 0;
for (let i = 0; i < leagues; i++) {
  const w = makeWorld(createRng(`money-${i}`), `money-${i}`), seasons = [startSeason(w, 1), startSeason(w, 2)] as const, ids = w.clubs.slice(8, 11).map((c) => c.id), contracts = firstContracts(w, seasons, ids), purses = firstPurses(w, contracts, ids), today = `${w.year}-07-01`;
  for (const c of w.clubs) {
    const x = seasons[c.division - 1]!;
    worth[c.division - 1]!.push(c.squad.reduce((a, p) => { const m = x.players.get(p.id)!.memory, age = ageAt(p, w.year), [lo, hi] = outlook(w.seed, p, m, age); return a + valueOf(shownOf(p, m), (lo + hi) / 2, age, p.position === 'GK', yearsLeft(contracts.get(p.id)!.ends, today)); }, 0));
    bills[c.division - 1]!.push(billOf(c, contracts));
    const ends = c.squad.filter((p) => contracts.get(p.id)!.ends === `${w.year + 1}-06-30`).length;
    if (ids.includes(c.id)) { own = Math.max(own, ends); if (purses.get(c.id)!.money !== MONEY.start) missed++; } else last.push(ends);
  }
}
check('Division 1, whole squad of the middle club', mid(worth[0]), 122e6, 0.25); check('Division 2, whole squad of the middle club', mid(worth[1]), 8e6, 0.35);
check('Division 1, wages a month of the middle club', mid(bills[0]), 907e3, 0.15); check('Division 2, wages a month of the middle club', mid(bills[1]), 90e3, 0.2);
console.log(`Squads are worth ${cash(Math.min(...worth[0]))} to ${cash(Math.max(...worth[0]))} in Division 1, ${cash(Math.min(...worth[1]))} to ${cash(Math.max(...worth[1]))} in Division 2`);
if (own > 3) missed++;
console.log(`${own > 3 ? 'MISSED' : 'ok    '} men of a brother in their last year: at most ${own}, wanted at most 3. AI clubs: ${(last.reduce((a, b) => a + b, 0) / last.length).toFixed(1)} on average`);
console.log(missed ? `${missed} missed` : 'Everything as planned'); if (missed) process.exitCode = 1;
