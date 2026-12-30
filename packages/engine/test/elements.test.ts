/** Weather on the pitch. `npm run weather` checks fairness and goals over thousands of matches. Plan: Calendar and Weather (v1), section 5. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { createMatch, dateOf, HARROW_BAY, kickoffs, lastRound, makeWorld, type Match, type MatchElements, matchWeather, type MatchSetup, openRound, pitchWords, playMatch, startSeason, TUNED } from '../src/index.ts';

const s = startSeason(makeWorld(createRng('weather'), 'weather'), 1), ready = openRound(s), inputs = ready.map((r): MatchSetup => ({ home: r.sheets[0], away: r.sheets[1], seed: r.seed }));
const day = (more: Partial<MatchElements>): MatchElements => ({ sky: 'cloud', deg: 12, wind: 4, wet: 0, mud: 0, lying: 0, blows: 1, ...more });
const facts = (m: Match) => JSON.stringify([m.score, m.st, m.ev, m.rec]);
const KINDS = { storm: day({ sky: 'storm', wind: 20, wet: 1 }), rain: day({ sky: 'rain', wet: 0.9 }), mud: day({ mud: 1, wet: 0.3 }), snow: day({ sky: 'snow', deg: -3, wet: 0.3, lying: 1 }), heat: day({ sky: 'sun', deg: 32 }) };
const played = (weather?: MatchElements, seeds = [0, 1]) => inputs.flatMap((x) => seeds.map((k) => playMatch({ ...x, seed: x.seed + k, weather })));
const dry = played(), count = (ms: Match[], action: string, outcome?: string) => ms.reduce((n, m) => n + m.rec.filter((e) => e.action === action && (!outcome || e.outcome === outcome)).length, 0), sum = (ms: Match[], k: 'cond' | 'km') => ms.reduce((n, m) => n + m.P.filter((p) => !p.came).reduce((a, p) => a + p[k], 0), 0);

test('fog, cold, clouds and a breeze change nothing at all', () => {
  for (const w of [day({}), day({ sky: 'fog', deg: 2, wind: 1, wet: 0.3 }), day({ sky: 'sun', deg: -6, wind: 7, lying: 1 }), day({ deg: 24 })]) {
    assert.deepEqual(pitchWords(w), []);
    assert.equal(facts(playMatch({ ...inputs[0]!, weather: w })), facts(dry[0]!));
  }
});
test('the worst weather changes nothing in a match with Harrow Bay settings', () => {
  const cases: { input: MatchSetup }[] = JSON.parse(readFileSync(new URL('./fixtures/harrow-bay.json', import.meta.url), 'utf8'));
  for (const { input } of cases.slice(0, 2)) for (const w of Object.values(KINDS)) assert.equal(facts(playMatch({ ...input, weather: w }, HARROW_BAY)), facts(playMatch(input, HARROW_BAY)));
});
test('on a wet pitch keepers spill more, defenders slip and first touches fail', () => {
  const wet = played(KINDS.rain), rate = (ms: Match[]) => count(ms, 'spill') / count(ms, 'shot', 'save'), done = (ms: Match[]) => count(ms, 'pass', 'complete') / count(ms, 'pass');
  // a match has fewer than two spills, so this needs more matches than the rest
  const more = [2, 3, 4, 5, 6, 7], often = [rate([...wet, ...played(KINDS.rain, more)]), rate([...dry, ...played(undefined, more)])] as const;
  assert.ok(often[0] > often[1] * 1.2, `${often[0]} against ${often[1]}`);
  assert.equal(count(dry, 'slip'), 0); assert.ok(count(wet, 'slip') > wet.length, `${count(wet, 'slip')}`);
  assert.ok(done(wet) < done(dry) - 0.01, `${done(wet)} against ${done(dry)}`);
  // what the commentary says about a wet ball happened
  for (const m of [...dry, ...wet]) assert.equal(m.ev.filter((e) => e.x.includes('wet ball')).length, m.rec.filter((e) => e.action === 'spill' && e.outcome === 'wet').length);
  assert.equal(count(dry, 'spill', 'wet'), 0);
});
test('mud, snow and heat tire the legs, and heavy ground slows everybody', () => {
  for (const k of ['mud', 'snow', 'heat'] as const) { const ms = played(KINDS[k]); assert.ok(sum(ms, 'cond') < sum(dry, 'cond') * 0.97, k); if (k !== 'heat') assert.ok(sum(ms, 'km') < sum(dry, 'km') * 0.985, k); }
});
test('the wind takes high balls one way in the first half and the other way in the second, and leaves passes on the grass alone', () => {
  const m = createMatch({ ...inputs[0]!, weather: KINDS.storm }, TUNED), seen = new Set<object>(), way = [0, 0];
  while (!m.over) {
    m.step(); if (m.brk) m.second();
    const f = m.ball.f; if (!f || seen.has(f) || f.k === 'shot') continue; seen.add(f);
    if (f.hi) { assert.ok(Math.hypot(f.wx!, f.wy!) < 20); way[m.half - 1]! += Math.sign(f.wx! * Math.cos(1) + f.wy! * Math.sin(1)); } else assert.equal(f.wx, undefined);
  }
  assert.ok(way[0]! > 10 && way[1]! < -10, `${way}`);
});
test('every match of a round is played in the weather of its own day', () => {
  const at = kickoffs('weather', 1, lastRound(s), 1, s.fixtures.filter((f) => f.round === 1));
  for (const r of ready) assert.deepEqual(r.weather, matchWeather('weather', dateOf(s.world.year, 1, at.get(r.home)!.day)));
});
test('the words say what the pitch does', () => {
  assert.match(pitchWords(KINDS.rain).join(), /^Wet/); assert.match(pitchWords(KINDS.storm).join(), /wind/); assert.match(pitchWords(KINDS.mud).join(), /^Heavy/); assert.match(pitchWords(KINDS.snow).join(), /Snow/); assert.match(pitchWords(KINDS.heat).join(), /Heat/);
});
