import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLUBS } from '../../engine/src/world/names.ts';
import { ATLAS, awayChoice, badgeSvg, CELL, contrast, FRAMES, frameFor, frameSvg, fullBody, INK, keeperKit, KIT_PATTERNS, kitDistance, CLASH, makeBadges, makeKits, makeLook, type Person, portrait, POSES, readable, SHAPES_OF_BADGE, BADGE_PATTERNS, SYMBOLS, textOn } from '../src/index.ts';

const kits = CLUBS.map((c) => makeKits(c.name, c.colours));
const people: Person[] = Array.from({ length: 200 }, (_, i) => ({ id: i, age: 18 + (i % 18), look: makeLook(`p${i}`, ['ENG', 'NGA', 'BRA', 'FRA', 'ESP'][i % 5]!, 18 + (i % 18)), number: 1 + (i % 30), clothes: kits[i % 40]!.home }));
test('the parts bin has what the plan promises', () => {
  assert.equal(Object.keys(SHAPES_OF_BADGE).length, 8); assert.equal(Object.keys(BADGE_PATTERNS).length, 10); assert.equal(Object.keys(SYMBOLS).length, 30); assert.equal(KIT_PATTERNS.length, 12);
  for (const p of POSES) assert.ok(FRAMES[frameFor(p, 0.3, false)], p);
  assert.equal(FRAMES[frameFor('run', 0.3, true)]!.back, true);
  // every picture has a place of its own in the match sheet
  for (const [i, a] of ATLAS.at.entries()) { assert.ok(a.x + a.w <= ATLAS.w && a.y + CELL.h <= ATLAS.h, `picture ${i}`); for (const b of ATLAS.at.slice(i + 1)) assert.ok(b.y !== a.y || b.x >= a.x + a.w || a.x >= b.x + b.w, `picture ${i}`); }
  assert.ok(ATLAS.w <= 2048 && ATLAS.h <= 2048);
});
test('no two clubs share shape, symbol and main colour, and every symbol can be read', () => {
  for (const key of ['a', 'b', 'c', 'd', 'e']) {
    const all = makeBadges(CLUBS, key), ids = all.map((b) => `${b.shape}/${b.symbol}/${b.colours[0]}`);
    assert.equal(new Set(ids).size, CLUBS.length);
    assert.ok(all.every(readable));
    assert.ok(!badgeSvg(all[0]!, 18).includes('undefined'));
  }
});
test('in every possible fixture the two teams and both keepers can be told apart, by anybody', () => {
  const worn = { home: 0, away: 0, third: 0, keeper: 0 };
  for (const [i, h] of kits.entries()) for (const [j, a] of kits.entries()) {
    if (i === j) continue;
    const w = awayChoice(h, a), away = a[w], k1 = keeperKit(h.home, away, h.keeper), k2 = keeperKit(away, h.home, a.keeper, k1);
    worn[w]++; if (kitDistance(h.home, a.away) >= CLASH) assert.equal(w, 'away', 'the away kit is changed only for a clash');
    assert.ok(kitDistance(h.home, away) >= CLASH, `${CLUBS[i]!.name} against ${CLUBS[j]!.name}: ${w} is only ${kitDistance(h.home, away).toFixed(0)} apart`);
    for (const [k, x] of [[k1, h.home], [k1, away], [k2, away], [k2, h.home]] as const) assert.ok(kitDistance(k, x) >= 18, `keeper in ${CLUBS[i]!.name} against ${CLUBS[j]!.name}: ${kitDistance(k, x).toFixed(0)}`);
  }
  assert.ok(worn.away > 1560 * 0.7, `the away side wore ${JSON.stringify(worn)}`);
});
test('text on a club colour can always be read', () => {
  for (const c of CLUBS) for (const x of c.colours) assert.ok(contrast(x, textOn(x)) >= 4, `${c.name} ${x}: ${contrast(x, textOn(x)).toFixed(1)}`);
  assert.equal(textOn('#ffffff'), INK);
});
test('a person looks the same in a list, on his profile and on the pitch', () => {
  const colours = (svg: string) => new Set(svg.match(/#[0-9a-f]{6}/g));
  for (const p of people) {
    const small = portrait({ ...p, mood: 'calm' }, 34), big = portrait({ ...p, mood: 'calm' }, 96), pitch = frameSvg(p, FRAMES[0]!), body = fullBody({ ...p, mood: 'calm' }, 230);
    // the same drawing at every size: only the size itself differs
    const inside = (s: string) => s.slice(s.indexOf('<g '));
    assert.equal(inside(small), inside(big));
    // his face, hair and eyes come from the same numbers on the pitch
    const head = [...colours(small)].filter((c) => colours(body).has(c) && !Object.values(p.clothes as object).includes(c)), there = colours(pitch);
    assert.ok(head.filter((c) => there.has(c)).length >= head.length * 0.6, `player ${p.id}: ${head.filter((c) => there.has(c)).length} of ${head.length} colours`);
    for (const s of [small, pitch, body]) assert.ok(!/undefined|NaN/.test(s), `player ${p.id}`);
  }
});
test('the same key always makes the same look, and people differ', () => {
  assert.deepEqual(makeLook('x', 'ENG', 24), makeLook('x', 'ENG', 24));
  assert.equal(new Set(people.map((p) => JSON.stringify(p.look))).size, people.length);
});
