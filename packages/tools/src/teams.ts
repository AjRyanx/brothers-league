import { bestXI, forMatch, makePlayer, pickLineup, slotsOf, teamSheet, type Group, PLAYS, type Skill, SKILLS, type SquadPlayer, type Tactics, type TeamSheet } from '@bl/engine';
import type { Player, Rng } from '@bl/shared';

const SQUAD: Group[] = ['GK', 'GK', 'DC', 'DC', 'DC', 'DC', 'FB', 'FB', 'FB', 'CM', 'CM', 'CM', 'CM', 'CM', 'WG', 'WG', 'WG', 'ST', 'ST', 'ST'];
const BEST_AT: Record<Group, Skill[]> = { GK: ['kee'], DC: ['def', 'str'], FB: ['def', 'pac', 'sta'], CM: ['pas', 'vis', 'tec'], WG: ['pac', 'tec'], ST: ['sho', 'pac'] };
export const BALANCED = { form: '4-4-2', ment: 0, pass: 1, press: 1, line: 1 } as const satisfies Tactics;
export const STYLES: Record<string, Partial<Tactics>> = { ...PLAYS, attacking: { ment: 1 }, cautious: { ment: -1 } };

/** A made-up team of a given strength, the same way Harrow Bay's own tests build one. */
export function sampleTeam(rng: Rng, strength: number, tactics: Partial<Tactics> = {}, familiarity = 60): TeamSheet {
  const squad: SquadPlayer[] = SQUAD.map((pos, i) => {
    const s = Object.fromEntries(SKILLS.map((k) => {
      const v = strength - 7 + (rng.next() + rng.next() - 1) * 16 + (BEST_AT[pos].includes(k) ? 14 : 0);
      return [k, k === 'kee' && pos !== 'GK' ? 8 : Math.max(8, Math.min(95, v))];
    })) as Record<Skill, number>;
    return { n: `${pos}${i + 1}`, num: i + 1, pos, s, cond: 100, mor: 55 };
  });
  const tac: Tactics = { ...BALANCED, ...tactics }, { xi, bench } = bestXI(squad, tac.form);
  return { n: 'Team', tac, fam: familiarity, xi, bench: bench.slice(0, 7) };
}

/** A team of generated players with all 23 attributes. Every starter is exactly as good as `overall`.
 * Shapes come up as often as clubs in generated worlds choose them, unless one is asked for. */
export function realTeam(rng: Rng, overall: number, tactics: Partial<Tactics> = {}): TeamSheet {
  const roll = rng.next(), form = tactics.form ?? (roll < 0.49 ? '4-4-2' : roll < 0.85 ? '4-2-3-1' : '4-3-3'), make = (pos: Player['position'], i: number, level: number) => makePlayer(rng, i, pos, level, 2026);
  const squad = [...slotsOf(form).map((pos, i) => ({ ...make(pos, i + 1, overall), number: i + 1 })), ...(['GK', 'CB', 'RB', 'CM', 'LM', 'ST', 'ST'] as const).map((pos, i) => ({ ...make(pos, i + 12, overall - 6), number: i + 12 }))];
  const sheet = teamSheet('Team', pickLineup(squad, form)!);
  return { ...sheet, xi: squad.slice(0, 11).map((p) => forMatch(p)), bench: squad.slice(11).map((p) => forMatch(p)), tac: { ...sheet.tac, ...tactics } };
}
