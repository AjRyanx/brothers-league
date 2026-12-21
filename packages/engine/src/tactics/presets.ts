/** Ready-made tactics and the words for every setting. Plan: Tactical Catalogue 5 and 6. */
import { isShape, NAMED } from '../match/formations.ts';
import type { Formation, Tactics } from '../match/types.ts';

export const MENTALITY = { defensive: -1, cautious: -0.5, balanced: 0, positive: 0.5, attacking: 1 } as const;
/** Every setting a manager controls, apart from formation, roles and set pieces */
export interface Plan { ment: number; width: 0 | 1 | 2; tempo: 0 | 1 | 2; pass: 0 | 1 | 2; press: 0 | 1 | 2; line: 0 | 1 | 2; compact: 0 | 1 | 2; win: 'counter' | 'keep'; lose: 'press' | 'regroup' }
export type PresetId = 'possession' | 'counter-attack' | 'high press' | 'balanced' | 'low block';
export interface Preset { forms: Formation[]; plan: Plan }
const plan = (ment: number, width: 0 | 1 | 2, tempo: 0 | 1 | 2, pass: 0 | 1 | 2, press: 0 | 1 | 2, line: 0 | 1 | 2, compact: 0 | 1 | 2, win: Plan['win'], lose: Plan['lose']): Plan => ({ ment, width, tempo, pass, press, line, compact, win, lose });
export const PRESETS: Record<PresetId, Preset> = {
  possession: { forms: ['4-3-3', '4-2-3-1'], plan: plan(0.5, 1, 0, 0, 1, 1, 1, 'keep', 'press') },
  'counter-attack': { forms: ['4-4-2', '4-2-3-1'], plan: plan(-0.5, 1, 2, 2, 0, 0, 2, 'counter', 'regroup') },
  'high press': { forms: ['4-3-3', '4-1-4-1'], plan: plan(0.5, 1, 2, 1, 2, 2, 2, 'counter', 'press') },
  balanced: { forms: ['4-4-2', '4-2-3-1', '3-5-2'], plan: plan(0, 1, 1, 1, 1, 1, 1, 'keep', 'regroup') },
  'low block': { forms: ['5-3-2', '4-1-4-1'], plan: plan(-1, 0, 0, 2, 0, 0, 2, 'counter', 'regroup') },
};
/** Shapes with the ball that go with a style and a shape without it. Each pair is tested in `npm run pairs`. */
export const WITH_BALL: Record<PresetId, Record<Formation, Formation[]>> = {
  possession: { '4-3-3': ['2-3-5'], '4-2-3-1': ['2-3-5'] },
  'counter-attack': { '4-4-2': ['4-2-4'], '4-2-3-1': ['4-2-2-2'] },
  'high press': { '4-3-3': ['3-2-5'], '4-1-4-1': ['4-3-3'] },
  balanced: { '4-2-3-1': ['2-3-5'], '3-5-2': ['3-2-5', '3-4-3'] },
  'low block': { '5-3-2': ['3-5-2'], '4-1-4-1': ['4-3-3'] },
};
/** The shapes AI managers use without the ball */
export const SHAPES: Formation[] = ['4-4-2', '4-3-3', '4-2-3-1', '3-5-2', '5-3-2', '4-1-4-1'];
/** Every ready-made shape a person can start from, for either phase */
export const READY_MADE: Formation[] = Object.keys(NAMED);
export const tacticsFor = (id: PresetId, form: Formation = PRESETS[id].forms[0]!): Tactics => ({ form, ...PRESETS[id].plan });
/** Everything wrong with a set of tactics, in plain words */
export function tacticsProblems(x: Tactics): string[] {
  const out: string[] = [], level = (name: string, v: number | undefined) => { if (v !== undefined && ![0, 1, 2].includes(v)) out.push(`${name} must be 0, 1 or 2`); };
  for (const f of [x.form, x.formIn ?? x.form, x.base ?? x.form]) if (!isShape(f)) out.push('A formation needs ten players on ten different spots');
  if (!Object.values(MENTALITY).includes(x.ment as 0)) out.push('Unknown mentality');
  for (const [k, v] of [['Width', x.width], ['Tempo', x.tempo], ['Passing', x.pass], ['Pressing', x.press], ['Line', x.line], ['Compactness', x.compact]] as const) level(k, v);
  if (x.low) out.push('A low block is set with a deep line and a tight team');
  return out;
}
