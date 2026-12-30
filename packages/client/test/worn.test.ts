/** The graphics of a match show the shirts on the pitch, not the colours of the clubs */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { awayChoice, contrast, makeKits } from '@bl/art';
import { makeWorld } from '@bl/engine';
import { createRng } from '@bl/shared';
import { cardOf, colourOf, worn } from '../src/match/worn.ts';

const kits = makeWorld(createRng('worn'), 'worn').clubs.map((c) => makeKits(`worn/${c.name}`, c.colours));
test('each side has the colours of the kit it wears, also away', () => {
  let changed = 0;
  for (const h of kits) for (const a of kits) if (h !== a) {
    const away = a[awayChoice(h, a)], live = { kits: [h.home, away] as [typeof away, typeof away] };
    assert.equal((worn(live, 0) as Record<string, string>)['--c'], h.home.shirt); assert.equal((worn(live, 1) as Record<string, string>)['--c'], away.shirt);
    if (away.shirt !== a.home.shirt) changed++;
  }
  assert.ok(changed > 1000, `${changed}`);
});
test('it can be read and seen whatever the shirt', () => {
  for (const k of kits.flatMap((c) => [c.home, c.away, c.third])) {
    const c = colourOf(k); assert.ok(contrast(c['--c'], c['--on']) >= 3, `${c['--c']} ${c['--on']}`);
    assert.equal(c['--c2'], k.second, `${k.shirt} ${k.second}`);
  }
});
test('the line-up cards have the colours of the shirt, and everything on them can be read', () => {
  for (const k of kits.flatMap((c) => [c.home, c.away, c.third])) {
    const c = cardOf(k), say = `${k.shirt} ${k.second}`; if (contrast(k.shirt, '#ffffff') >= 1.35) assert.equal(c['--m'], k.shirt); else assert.ok(contrast(c['--m'], k.shirt) >= 1.35, `${say}: white shirts on white`);
    assert.ok(contrast(c['--c'], '#fffdf8') >= 4.5, say); assert.ok(contrast(c['--lo'], '#ffffff') >= 7, say); assert.ok(contrast(c['--n'], c['--hi']) >= 2.4 && contrast(c['--n'], c['--m']) >= 2.4, say); assert.ok(contrast(c['--sub'], c['--lo']) >= 4.5 && contrast(c['--cap'], c['--on']) >= 4.5, say);
  }
});
