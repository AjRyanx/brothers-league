/** Is a second formation worth having, and does any shape beat everything? npm run pairs -- [matches] */
import { ROLES, type OutRole, pairUp, PRESETS, type PresetId, READY_MADE, rolesFor, slotsOf, type Tactics, tacticsFor, WITH_BALL } from '@bl/engine';
import { type Case, type Mean, playCases } from './effects.ts';

const n = Number(process.argv[2] ?? 90), start = performance.now(), ids = Object.keys(PRESETS) as PresetId[];
const points = (m: Mean) => (m.win * 3 + m.draw) / 100, f = (v: number, w = 7, d = 2) => v.toFixed(d).padStart(w);
const rows: { group: string; name: string; c: Case; /** worst and best points a match that are fine */ want: [number, number] }[] = [];
const duel = (group: string, name: string, a: Partial<Tactics>, b: Partial<Tactics>, want: [number, number]) => rows.push({ group, name, c: { a: { tac: a }, b: { tac: b } }, want });
// the pairs AI managers use, against the same team that keeps one formation
for (const id of ids) for (const [form, into] of Object.entries(WITH_BALL[id])) for (const x of into) duel('AI pairs against one formation', `${id}: ${form}, ${x} with the ball`, { ...tacticsFor(id, form), formIn: pairUp(form, x) }, tacticsFor(id, form), [1.25, 1.75]);
for (const x of READY_MADE) duel('any shape with the ball, 4-4-2 without', x, { ...tacticsFor('balanced', '4-4-2'), formIn: pairUp('4-4-2', x) }, tacticsFor('balanced', '4-4-2'), [0.8, 1.7]);
for (const x of READY_MADE) duel('any one shape against 4-4-2', x, tacticsFor('balanced', x), tacticsFor('balanced', '4-4-2'), [0.8, 1.9]);
// shapes nobody should get away with, whichever way round
const ODD: [string, Partial<Tactics>][] = [
  ['two men back, eight up front with the ball', { form: '4-4-2', formIn: pairUp('4-4-2', '12 14 41 42 43 44 45 52 53 54') }], ['nobody back with the ball', { form: '4-4-2', formIn: pairUp('4-4-2', '31 32 34 35 41 45 51 52 54 55') }],
  ['nine defenders without the ball, 4-4-2 with it', { form: pairUp('4-4-2', '11 12 13 14 15 22 23 24 32 53'), formIn: '4-4-2' }], ['nine defenders, always', { form: '11 12 13 14 15 22 23 24 32 53' }], ['no defenders, always', { form: '31 32 33 34 35 42 44 52 53 54' }], ['everybody in the middle', { form: '12 13 14 22 23 24 33 43 52 54' }], ['long journeys: defenders attack, strikers defend', { form: '4-4-2', formIn: '52 32 34 54 11 22 24 15 12 14' }],
];
for (const [name, tac] of ODD) duel('odd shapes against 4-4-2', name, { ...tacticsFor('balanced', '4-4-2'), ...tac }, tacticsFor('balanced', '4-4-2'), [0, 1.55]);
// every job without the ball, given to everybody who may have it
const jobs = (Object.keys(ROLES) as OutRole[]).filter((r) => (ROLES[r] as { out?: true }).out && r !== ('hold shape' as OutRole));
for (const job of jobs) { const form = job === 'screen' ? '4-1-4-1' : '4-4-2', slots = slotsOf(form), roles = slots.map((p) => (rolesFor(p, false).includes(job) ? job : p === 'GK' ? 'goalkeeper' as const : 'hold shape' as const)), rolesIn = slots.map(() => undefined); duel('one job for everybody who can do it', job, { ...tacticsFor('balanced', form), roles, rolesIn }, tacticsFor('balanced', form), [0.9, 1.7]); }
// 90 matches could not tell a pair that costs points from one that earns them, so these get many more
const ai = rows.filter((r) => r.group.startsWith('AI')), out = [...await playCases(ai.map((r) => r.c), n * 5), ...await playCases(rows.slice(ai.length).map((r) => r.c), n)];
let last = '', bad = 0;
rows.forEach((r, i) => {
  const m = out[i]!, p = points(m), ok = p >= r.want[0] && p <= r.want[1];
  if (r.group !== last) { console.log(`\n${r.group.padEnd(62)} points  goals against  shots  energy`); last = r.group; }
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'LOOK'} ${r.name.padEnd(58)}${f(p)}${f(m.goals)}${f(m.conceded, 8)}${f(m.shots, 7, 1)}${f(m.energy, 8, 1)}`);
});
console.log(`\n${n} matches each, ${n * 5} for the AI pairs. An even match is worth about 1.37 points, give or take ${(1.3 / Math.sqrt(n) * 2).toFixed(2)}. ${bad} outside the wanted range. ${((performance.now() - start) / 1000).toFixed(0)} s.`);
