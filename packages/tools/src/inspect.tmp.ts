import { makeWorld, startSeason, openRound, whoDoes, PRESETS, type PresetId } from '@bl/engine';
import { createRng } from '@bl/shared';
const s = startSeason(makeWorld(createRng('season-check/1'), 'season-check/1'), 1);
const r0 = openRound(s);
const counts: Record<string, { n: number; far: number[]; ideas: number; roles: Set<string> }> = {};
for (const r of r0.slice(0, 10) as never[]) {
  for (const t of [0, 1] as const) {
    const tac = r.tactics[t], preset: PresetId = s.bosses.get(t ? r.away : r.home)!.system.preset;
    const jobs = whoDoes(tac);
    const c = (counts[preset] ??= { n: 0, far: [0, 0, 0, 0], ideas: 0, roles: new Set() });
    c.n++; jobs.forEach((j) => c.far[j.far]++); c.ideas += (tac.ideas ?? []).length;
    (tac.rolesIn ?? tac.roles ?? []).forEach((x) => x && c.roles.add(x));
  }
}
for (const [k, c] of Object.entries(counts)) console.log(k, 'teams', c.n, 'avg far counts 0/1/2/3:', c.far.map((x) => (x / c.n).toFixed(2)).join('/'), 'ideas/team', (c.ideas / c.n).toFixed(2), 'roles:', [...c.roles].join(', '));
// one side detail
const r = r0[0]!;
for (const t of [0, 1] as const) {
  const tac = r.tactics[t], l = r.lineups[t], preset = s.bosses.get(t ? r.away : r.home)!.system.preset;
  console.log(`\n${preset} form ${l.form} -> ${l.formIn} ment ${tac.ment}`);
  console.log('rolesIn:', tac.rolesIn?.join(', '));
  console.log('dutyIn:', tac.dutyIn?.join(','));
  console.log('jobs far:', whoDoes(tac).map((j) => `${j.far}(${j.why})`).join(' '));
  console.log('roles:', tac.roles?.join(', '));
  console.log('duty:', tac.duty?.join(','));
  console.log('ideas:', JSON.stringify(tac.ideas));
  console.log('asks:', JSON.stringify([...(r.settings[t].asks.entries())]));
  console.log('plan:', JSON.stringify({ ment: tac.ment, width: tac.width, tempo: tac.tempo, pass: tac.pass, press: tac.press, line: tac.line, compact: tac.compact, win: tac.win, lose: tac.lose, patience: tac.patience, longShots: tac.longShots, keeperBall: tac.keeperBall, extra: tac.extra, pressed: tac.pressed, start: tac.start, push: tac.push, trigger: tac.trigger, marking: tac.marking, theirs: tac.theirs, trap: tac.trap, deep: tac.deep, high: tac.high, watch: tac.watch }));
}
