import { TUNED, PRESETS, tacticsFor, pairUp, type PresetId, type Tactics, ROLES, READY_MADE, slotsOf, rolesFor, castIdeas, IDEA_IDS, type IdeaId, type Formation } from '@bl/engine';
import { playCases, type Case, type Mean } from './effects.ts';

const n = Number(process.argv[2] ?? 60);
const pts = (m: Mean) => (m.win * 3 + m.draw) / 100;
const ids = Object.keys(PRESETS) as PresetId[];
const base = tacticsFor('balanced', '4-4-2');

const cases: { name: string; c: Case }[] = [];
for (const id of ids) {
  for (const form of PRESETS[id].forms) {
    const t = tacticsFor(id, form);
    cases.push({ name: `${id} ${form} vs base 442`, c: { a: { tac: t }, b: { tac: base } } });
    for (const into of (await import('@bl/engine')).WITH_BALL[id][form] ?? []) {
      const t2 = { ...t, formIn: pairUp(form, into) };
      cases.push({ name: `${id} ${form}->${into} vs base 442`, c: { a: { tac: t2 }, b: { tac: base } } });
      cases.push({ name: `${id} ${form}->${into} vs ${id} ${form} one-shape`, c: { a: { tac: t2 }, b: { tac: t } } });
    }
  }
}
console.log('parallelism', (await import('node:os')).availableParallelism(), 'cases', cases.length, 'n', n);
const t0 = performance.now();
const out = await playCases(cases.map((x) => x.c), n);
cases.forEach((x, i) => {
  const m = out[i]!;
  console.log(`${pts(m).toFixed(2).padStart(5)}  g ${m.goals.toFixed(2)} ag ${m.conceded.toFixed(2)}  sh ${m.shots.toFixed(1)}  poss ${(m.possession ?? 0).toFixed(0)}  ${x.name}`);
});
console.log('done', ((performance.now() - t0) / 1000).toFixed(0), 's');
