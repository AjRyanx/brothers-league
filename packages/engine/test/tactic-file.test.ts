import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { assistantSheet, FILE_ASKS, FILE_VALUES, forMatch, makeWorld, PATTERNS, PRESETS, READY_MADE, readTactic, ROLES, sheetProblems, type Sheet, slotsOf, startSeason, tacticFile } from '../src/index.ts';
import { AGAINST, ASKS, PLAN } from '../../client/src/words.ts';
import { FILE_CLASHES } from '../src/tactics/file.ts';

const root = new URL('../../../', import.meta.url), doc = readFileSync(new URL('docs/tactic-files.md', root), 'utf8');
const season = startSeason(makeWorld(createRng('files'), 'files'), 1, [10]), squad = season.clubs.get(10)!.squad, now = assistantSheet(season, 10);
const menOf = (x: Sheet) => x.xi.map((id) => ({ id, q: forMatch(squad.find((p) => p.id === id)!) }));
const read = (file: unknown, on = now) => readTactic(typeof file === 'string' ? file : JSON.stringify(file), on, menOf(on));
const accepted = (file: unknown) => { const r = read(file); assert.ok(!('problems' in r), JSON.stringify(r)); assert.deepEqual(sheetProblems(season, 10, r.sheet).filter((w) => !/injured|suspended/.test(w)), []); return r.sheet; };

test('a saved tactic comes back as it was, with the same eleven', () => {
  for (const style of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) {
    const x = assistantSheet(season, 10, PRESETS[style].forms[0]!, style), file = tacticFile(x, 'Mine'), back = accepted(file);
    assert.deepEqual(tacticFile(back, 'Mine'), file, style);
    assert.deepEqual([...back.xi].sort(), [...now.xi].sort());
    assert.equal(back.xi[0], now.xi[0]);
  }
});
test('the files that come with the game and the example in the guide are accepted', () => {
  const names = readdirSync(new URL('tactics/', root)).filter((f) => f.endsWith('.tactic.json'));
  assert.ok(names.length >= 3);
  for (const f of names) accepted(readFileSync(new URL(`tactics/${f}`, root), 'utf8'));
  accepted(/```json\n([\s\S]*?)```/.exec(doc)![1]);
});
test('a wrong file is refused, and told what is wrong', () => {
  const good = tacticFile(now, 'Mine'), says = (change: (f: any) => void, words: RegExp) => { const f = structuredClone(good); change(f); const r = read(f); assert.ok('problems' in r, String(words)); assert.match(r.problems.join(' | '), words); };
  says((f) => { f.players[3].withBall.role = 'libero'; }, /Slot 3 withBall: "libero" is not a role for CB.*Allowed: .*central defender/);
  says((f) => { f.instructions.presing = 2; }, /there is no "presing"/);
  says((f) => { delete f.instructions.line; }, /instructions\.line" is missing/);
  says((f) => { f.instructions.tempo = 3; }, /tempo" is 3\. Allowed: 0, 1, 2/);
  says((f) => { f.shape.withBall = '11 11 14 15 23 32 34 51 55 53'; }, /withBall" is not a formation/);
  says((f) => { f.players.pop(); }, /eleven entries/);
  says((f) => { f.ideas = [{ id: 'overlap', often: true, who: 2 }]; }, /slot 2 cannot do "overlap"/);
  says((f) => { f.players[5].instructions = ['simple', 'risk']; }, /cancel each other/);
  says((f) => { f.players[1].withBall.position = 'ST'; }, /puts slot 1 at/);
  assert.ok('problems' in read('{"format":'));
  assert.ok('problems' in read('null'));
});
test('the file knows every choice the screen has, and the guide names them all', () => {
  for (const p of PLAN) assert.deepEqual([...FILE_VALUES[p.key as 'ment']].map(String).sort(), p.options.map(([v]) => String(v)).sort(), p.key);
  assert.deepEqual([...FILE_ASKS].sort(), ASKS.map(([a]) => a).sort());
  for (const [a, others] of Object.entries(AGAINST)) for (const b of others) assert.ok(FILE_CLASHES.some(([x, y]) => (x === a && y === b) || (x === b && y === a)), `${a} and ${b}`);
  for (const word of [...Object.keys(FILE_VALUES), ...Object.keys(ROLES), ...Object.keys(PATTERNS), ...FILE_ASKS]) assert.ok(doc.includes(`\`${word}\``), word);
  for (const f of READY_MADE) assert.ok(doc.includes(`| \`${f}\` | ${slotsOf(f).map((p, i) => `${i} ${p}`).join(', ')} |`), f);
});
