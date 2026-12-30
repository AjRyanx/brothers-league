/** A promise of a place: it brings a man who fears he would sit, and breaking it costs. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import { Crew, Game } from '../src/index.ts';
import { seasonOf } from '../src/buying.ts';
import { noWord, PLEDGE, pledges } from '../src/pledges.ts';
import { loadState } from '../src/store.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-pledges-')), crew = new Crew(2);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('a promise brings a man who would sit, and is broken if he does not start', async () => {
  const g = new Game(dir, crew); g.create('Pledges', 'pledges', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
  const ask = <K extends Parameters<Game['run']>[0]>(c: K, a?: unknown) => g.run(c, a as never, 1) as Promise<any>;
  let found: any;
  for (const q of (await ask('market')).filter((r: any) => r.club !== undefined && r.club !== 10)) { const f = await ask('deal', { player: q.id }); if (f.place && !f.closed) { const yes = await ask('deal', { player: q.id, promise: true }); if (yes.comes && (!f.comes || yes.wants < f.wants)) { found = { f, yes }; break; } } }
  assert.ok(found, 'somebody fears he would not play, and a promise helps');
  assert.equal(found.f.place.made, false); assert.equal(found.yes.place.made, true);
  const { file } = (await ask('saves'))[0]; g.close();

  const db = new DatabaseSync(join(dir, file)), s = loadState(db), me = s.seats[0]!, x = seasonOf(s, me.club), his = x.clubs.get(me.club)!.squad[0]!;
  s.settings.places = { [me.id]: { [his.id]: {} } };
  assert.ok(pledges(db, s, me).changed, 'the promise begins when he is here');
  assert.equal(pledges(db, s, me).letters.length, 0, 'too early to say');
  for (let n = 0; n < PLEDGE.matches; n++) x.results.push({ ...({} as (typeof x.results)[number]), home: me.club, away: -1, round: x.round + 1 + n });
  x.players.get(his.id)!.injured = 0;
  const [letter] = pledges(db, s, me).letters;
  assert.match(letter!.body, /0 of the 10 matches/); assert.ok(me.listed.has(his.id)); assert.ok(noWord(s, me));
  assert.equal(pledges(db, s, me).letters.length, 0, 'said once');
  db.close();
});
