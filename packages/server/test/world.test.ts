/** Every Position, step 7: what a manager reads about a man, a pair and the next opponent. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { slotsOf } from '@bl/engine';
import { PLAYSTYLES, POSITIONS } from '@bl/shared';
import { stylesFor } from '@bl/engine';
import type { Command, Commands } from '../src/protocol.ts';
import { Crew, Game } from '../src/index.ts';
import { aboutThem } from '../src/theirs.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-world-')), crew = new Crew(2);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('there is something to say about every playstyle in every position, and never about more than two', () => {
  for (const at of POSITIONS) for (const style of stylesFor(at)) { const [one] = aboutThem([{ name: 'Kane', at, style, level: 70 }]); assert.match(one!, /^Their .+ Kane .+\.$/, `${style} at ${at}`); }
  assert.deepEqual(aboutThem([{ name: 'Kane', at: 'LB', level: 70 }, { name: 'Reid', at: 'LB', style: 'metronome', level: 70 }]), []);
  assert.match(aboutThem([{ name: 'A', at: 'CB', style: 'stopper', level: 60 }, { name: 'B', at: 'CB', style: 'stopper', level: 60 }, ...PLAYSTYLES.map((style) => ({ name: 'C', at: 'ST' as const, style, level: 80 }))])[0]!, /both go to the ball/);
  assert.equal(aboutThem(POSITIONS.map((at) => ({ name: 'X', at, style: stylesFor(at)[0]!, level: 70 }))).length, 2);
});
test('the card says his role in your team, and the men around him; the scout and the report know playstyles', async () => {
  const g = new Game(join(dir, 'one'), crew); g.create('World', 'world', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
  const ask = <K extends Command>(c: K, a?: Commands[K][0]) => g.run(c, a as Commands[K][0], 1), { sheet } = await ask('team'), into = slotsOf(sheet.formIn);
  for (const [i, id] of sheet.xi.entries()) { const { job } = await ask('player', { id }); assert.deepEqual([job!.role, job!.position, job!.plays, job!.men.length], [sheet.rolesIn[i], into[i], true, 10]); }
  const other = (await ask('market')).find((p) => p.club !== undefined && p.club !== 10 && p.position === into[1])!, his = (await ask('player', { id: other.id })).job!; assert.equal(his.plays, false); assert.equal(his.position, other.position); assert.equal(his.men.length, 10);
  await ask('scouts', { stops: false }); for (let i = 0; i < 60 && !(await ask('home')).kickoff; i++) await ask('continue');
  const report = (await ask('home')).opponent!; assert.ok(report.notes.some((n) => /^Their /.test(n)), report.notes.join(' ')); console.log(report.notes.join(' '));
  for (const t of (await ask('deals')).tips) console.log(t.why);
  g.close();
});
