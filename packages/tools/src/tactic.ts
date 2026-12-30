/** Would the game accept this tactic file? `npm run tactic -- tactics/*.tactic.json`. Says what is wrong, or what the team would look like. */
import { readFileSync } from 'node:fs';
import { assistantSheet, forMatch, makeWorld, readTactic, shapeName, sheetProblems, slotsOf, startSeason, whoDoes, settingsOf } from '@bl/engine';
import { createRng } from '@bl/shared';

const files = process.argv.slice(2);
if (!files.length) { console.log('Give one or more tactic files: npm run tactic -- tactics/my.tactic.json'); process.exit(1); }
const season = startSeason(makeWorld(createRng('tactic'), 'tactic'), 1, [10]), sheet = assistantSheet(season, 10), squad = season.clubs.get(10)!.squad;
for (const file of files) {
  const read = readTactic(readFileSync(file, 'utf8'), sheet, sheet.xi.map((id) => ({ id, q: forMatch(squad.find((p) => p.id === id)!) })));
  const problems = 'problems' in read ? read.problems : sheetProblems(season, 10, read.sheet).filter((w) => !/injured|suspended/.test(w));
  if ('problems' in read || problems.length) { console.log(`✗ ${file}`); for (const p of problems) console.log(`   ${p}`); process.exitCode = 1; continue; }
  const x = read.sheet, far = whoDoes(settingsOf(x)).map((j) => j.far), into = slotsOf(x.formIn), out = slotsOf(x.form), names = ['stays back', 'supports', 'joins in', 'into the box'];
  console.log(`✓ ${file}: the game accepts "${read.name}" (${shapeName(x.formIn)} with the ball, ${shapeName(x.form)} without)`);
  into.forEach((pos, i) => console.log(`   ${String(i).padStart(2)}  ${pos.padEnd(3)} ${x.rolesIn[i]!.padEnd(22)} ${out[i]!.padEnd(3)} ${x.roles[i]!.padEnd(16)} ${i ? names[far[i]!] : ''}`));
  for (const n of read.notes) console.log(`   Note: ${n}`);
}
