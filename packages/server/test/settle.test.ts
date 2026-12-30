/** A new man is a guess at first. Plan: Moneyball (v1), step 3. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { RUNGS } from '@bl/engine';
import { Crew } from '../src/crew.ts';
import { Game } from '../src/game.ts';
import type { Command, Commands } from '../src/protocol.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-veil-')), crew = new Crew(2);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
test('a man you sign is a guess until you have watched him for five matches', async () => {
  const g = new Game(join(dir, 'new'), crew), ask = <K extends Command>(c: K, a?: Commands[K][0]) => g.run(c, a as Commands[K][0], 1);
  g.create('New', 'new', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); g.summer = false;
  const m = await ask('money'); let got = 0;
  for (const p of (await ask('market')).filter((q) => q.club !== undefined && q.club !== 10 && q.price < m.money / 2 && q.position !== 'GK' && RUNGS.indexOf(q.view.step) < 2).sort((a, b) => b.price - a.price)) { const d = await ask('deal', { player: p.id }); if (!d.comes || d.closed || d.wants > d.wages) continue; await ask('offer', { player: p.id, fee: d.asks, wage: d.wants, ends: d.ends[2]! }); got = p.id; break; }
  assert.ok(got, 'somebody can be had'); while (!(await ask('squad')).some((p) => p.id === got)) await ask('continue');
  let card = await ask('player', { id: got }); assert.equal(card.guess, true); assert.equal(card.attributes, undefined); assert.equal(card.staff!.settles, 5); assert.ok(Number.isInteger(card.ovr));
  const team = await ask('team'), i = team.sheet.xi.findIndex((_, n) => n && team.sheet.bench.length > 0), out = team.sheet.xi[i]!, sheet = { ...team.sheet, xi: team.sheet.xi.map((id) => (id === out ? got : id)), bench: team.sheet.bench.filter((id) => id !== got) }, seen = (await ask('team.try', { sheet })).tonight.players.find((p) => p.player === got)!;
  assert.equal(seen.guess, true); assert.deepEqual(seen.levels.map((v) => v % 1), [0, 0, 0]);
  const { file } = (await ask('saves'))[0]!; await ask('close'); await ask('open', { file }); assert.equal((await ask('player', { id: got })).staff!.settles, 5, 'the save remembers it');
  const before = card.needs.seen; let n = 0;
  for (; n < 60 && (await ask('player', { id: got })).guess; n++) { if (n % 3) { await g.matchday(new Set()); continue; } const t = await ask('team'); if (!t.sheet.xi.includes(got)) { const w = t.sheet.xi[t.sheet.xi.length - 1]!; await ask('team.save', { sheet: { ...t.sheet, xi: t.sheet.xi.map((id) => (id === w ? got : id)), bench: t.sheet.bench.filter((id) => id !== got) } }).catch(() => undefined); } await g.matchday(new Set()); }
  card = await ask('player', { id: got }); assert.equal(card.guess, undefined); assert.ok(card.attributes && !card.staff); assert.ok(card.needs.seen - before === 5 || card.needs.seen - before === 6); g.close();
});
