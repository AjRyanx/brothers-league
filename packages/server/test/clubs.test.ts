/** The other clubs trade with each other, and bid against the managers. Transfers and Seasons v2, step 8. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import type { Command, Commands } from '../src/protocol.ts';
import { Crew, Game } from '../src/index.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-clubs-')), crew = new Crew(2); after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
test('clubs deal most near the end of the window, and sometimes one of them gets the man a manager wants', async () => {
  const g = new Game(join(dir, 'a'), crew), ask = <K extends Command>(c: K, a?: Commands[K][0]): Promise<Commands[K][1]> => g.run(c, a as never); g.create('Clubs', 'clubs', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
  let lost = 0, asked = 0; const tried = new Set<number>(); const { file } = (await ask('saves'))[0]!;
  while ((await ask('home')).window) {
    // a little too little for many men: nobody comes to him for that, but another club may take one of them
    const rows = (await ask('market')).filter((p) => p.club !== undefined && p.club !== 10 && p.price > 1e6 && p.price < 15e6 && p.wants < 300_000 && !tried.has(p.id)).sort((a, b) => b.price - a.price); let n = 0;
    for (const p of rows) { if (n >= 4) break; const d = await ask('deal', { player: p.id }); if (d.closed || d.open || !d.comes) { tried.add(p.id); continue; } n++; await ask('offer', { player: p.id, fee: Math.round(d.asks * 0.8), wage: d.wants, ends: d.ends[2]! }).then(() => { asked++; }, () => { tried.add(p.id); }); }
    await g.matchday(new Set());
  }
  const mine = (await ask('deals')).offers, came = new Set(mine.filter((o) => o.state === 'done').map((o) => o.player));
  for (const o of mine) { if (o.state === 'lost') { lost++; assert.match(o.text!, /^He chose .+ a month, you .+ a month\.$/); /* he may still come later */ if (!came.has(o.player)) assert.notEqual((await ask('market')).find((p) => p.id === o.player)?.club, 10); } }
  const news = await ask('news'), theirs = news.filter((t) => t.from !== undefined && t.from !== 10 && t.to !== 10), late = theirs.filter((t) => t.date >= '2026-08-08').length; console.log({ asked, lost, theirs: theirs.length, late });
  assert.ok(theirs.length >= 20 && theirs.length <= 107, 'about three a club, for 38 clubs'); assert.ok(late > theirs.length / 2); assert.ok(lost > 0 && lost < asked / 3);
  const rows = await ask('market'); assert.equal(new Set(rows.map((p) => p.id)).size, rows.length); for (const c of await ask('world')) { const men = rows.filter((p) => p.club === c.id); assert.ok(men.length >= 18 && men.length <= 30, `${c.name} ${men.length}`); assert.ok(men.filter((p) => p.position === 'GK').length >= 2); }
  const all = async () => JSON.stringify([await ask('market'), await ask('news'), await ask('home'), await ask('deals')]), one = await all(); await ask('close'); await ask('open', { file }); assert.equal(await all(), one); g.close();
});
