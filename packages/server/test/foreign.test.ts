/** The brief abroad: talents nobody has numbers on, whom only the scout can judge. Plan: Moneyball (v1), step 7. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { Crew, Game } from '../src/index.ts';
import type { Command, Commands } from '../src/protocol.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-later-')), crew = new Crew(1);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('a brief abroad brings talents for later, only the scout judges them, and one can be bought', async () => {
  const g = new Game(join(dir, 'a'), crew); g.create('Later', 'later', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
  const ask = <K extends Command>(c: K, a?: Commands[K][0]) => g.run(c, a as Commands[K][0], 1);
  const here = (await ask('brief', { briefs: [{ at: 'any', where: 'home' }] })).briefs[0]!; assert.ok(here.men.length && here.men.every((m) => !m.abroad));
  const b = (await ask('brief', { briefs: [{ at: 'any', where: 'abroad' }] })).briefs[0]!; assert.equal(b.where, 'abroad'); assert.equal(b.men.length, 5); assert.ok(b.men.every((m) => m.abroad && m.club === undefined));
  const market = new Map((await ask('market')).map((p) => [p.id, p])); assert.ok(b.heard.length > 0 && b.heard.every((m) => market.get(m.id)!.abroad));
  const later = b.men.filter((m) => /he could become/.test(m.why)); assert.ok(later.length >= 1, b.men.map((m) => m.why).join('\n')); assert.ok(later.every((m) => m.age <= 21 && m.view.verdict !== 3), 'never: could become a starter, but leave him');
  assert.ok(b.men.every((m) => !/only have my word/.test(m.risk)), 'the list says it once');
  for (const m of b.men) { const card = await ask('player', { id: m.id }); assert.equal(card.staff!.analyst, undefined); if (!/wage/.test(card.advice!.risk)) assert.match(card.advice!.risk, /only have my word/); assert.ok(card.staff!.scout); }
  assert.deepEqual((await ask('brief')).briefs[0]!.men.map((m) => m.id), b.men.map((m) => m.id), 'the list stays');
  // one of them is bought, and what he is worth is known only once he has played here
  let got = 0; for (const m of later) { const d = await ask('deal', { player: m.id }); if (!d.comes || d.closed) continue; await ask('offer', { player: m.id, fee: Math.round(d.asks * 1.1), wage: Math.round(d.wants * 1.1), ends: d.ends[2]! }); for (let i = 0; i < 12 && (await ask('deals')).offers.find((o) => o.player === m.id)?.state === 'open'; i++) await ask('continue'); if ((await ask('deals')).offers.find((o) => o.player === m.id)?.state === 'done') { got = m.id; break; } }
  assert.ok(got, 'nobody came'); assert.equal((await ask('market')).find((p) => p.id === got)!.club, 10); assert.ok((await ask('player', { id: got })).staff!.settles); g.close();
});
