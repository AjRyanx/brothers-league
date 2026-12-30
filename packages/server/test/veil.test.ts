/** Nobody but his own manager learns a man's true level, and prices follow what the market believes. Plan: Moneyball (v1), step 3. */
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
const SECRET = ['ovr', 'attributes', 'limit', 'best', 'worst', 'trend', 'ability', 'potential', 'quality', 'blind', 'level'];
/** Every place in a message where a hidden number stands beside somebody's name who is not his */
function told(x: unknown, his: ReadonlySet<number>, at = ''): string[] {
  if (Array.isArray(x)) return x.flatMap((v, i) => told(v, his, `${at}[${i}]`));
  if (!x || typeof x !== 'object') return [];
  const o = x as Record<string, unknown>, id = (o.id ?? o.player) as number | undefined, man = typeof id === 'number' && id >= 1000 && !his.has(id);
  return [...(man ? SECRET.filter((k) => o[k] !== undefined).map((k) => `${at}.${k} of ${id}`) : []), ...Object.entries(o).flatMap(([k, v]) => told(v, his, `${at}.${k}`))];
}

test('no message tells the true level of a man who is not yours, also not a brother’s', async () => {
  const g = new Game(join(dir, 'told'), crew); g.summer = false;
  g.create('Told', 'told', [{ name: 'Leo', g: 'm', face: 1, club: 10 }, { name: 'Anton', g: 'm', face: 2, club: 9 }]);
  const ask = <K extends Command>(c: K, a?: Commands[K][0], who = 1) => g.run(c, a as Commands[K][0], who);
  await g.matchday(new Set([1, 2])); await g.matchday(new Set([1, 2]));
  for (const who of [1, 2]) {
    const his = new Set((await ask('squad', undefined, who)).map((p) => p.id)), other = who === 1 ? 9 : 10, theirs = await ask('squad', { club: other }, who), market = await ask('market', undefined, who);
    const cards = await Promise.all([...theirs.slice(0, 6), ...market.filter((p) => !his.has(p.id)).slice(0, 40)].map((p) => ask('player', { id: p.id }, who))), forms = await Promise.all(market.filter((p) => !his.has(p.id)).slice(40, 70).map((p) => ask('deal', { player: p.id }, who)));
    const all = { theirs, market, cards, forms, home: await ask('home', undefined, who), deals: await ask('deals', undefined, who), table: await ask('table', { division: 1 }, who), money: await ask('money', undefined, who), works: await ask('works', undefined, who), youth: await ask('youth', undefined, who), wardrobe: await ask('wardrobe', undefined, who), team: await ask('team', undefined, who), numbers: await ask('numbers', { id: theirs[0]!.id }, who), follows: await ask('follow', { player: theirs[1]!.id, on: true }, who), recruit: await ask('recruit', undefined, who), record: await ask('record', undefined, who), fashion: await ask('fashion', undefined, who) };
    assert.deepEqual(told(all, his), []);
    for (const c of cards) { assert.ok(c.staff && RUNGS.includes(c.staff.scout.step)); assert.ok(c.staff.scout.says && (!c.staff.analyst || c.staff.analyst.says)); assert.equal(c.levels.length, 0); if (!c.habits) assert.deepEqual([c.traits, c.weak], [[], undefined]); }
    // his own stay exact
    const mine = await ask('player', { id: [...his][3]! }, who); assert.ok(mine.attributes && mine.ovr && mine.limit && !mine.staff && !mine.guess);
  }
  // two managers have two staffs, but the same prices
  const [a, b] = await Promise.all([1, 2].map((who) => ask('market', undefined, who))), rest = a!.filter((p) => p.club !== 9 && p.club !== 10), twin = new Map(b!.map((p) => [p.id, p]));
  assert.ok(rest.every((p) => twin.get(p.id)!.price === p.price && twin.get(p.id)!.wants === p.wants)); assert.ok(rest.some((p) => twin.get(p.id)!.view.step !== p.view.step));
  // loading the league again changes nobody's mind
  const { file } = (await ask('saves'))[0]!; await ask('close'); await ask('open', { file }); assert.deepEqual(await ask('market'), a); g.close();
});
