import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lightAt, sunAt } from '../src/match/sun.ts';

/** the minute it goes under, as clocks show it */
const sets = (date: string) => { for (let m = 12 * 60; m < 1440; m++) if (sunAt(date, m).high < -0.83) return m; return 1440; };
test('the sun sets when it really does in London', () => {
  for (const [date, h, m] of [['2026-08-08', 20, 35], ['2026-10-24', 17, 46], ['2026-10-31', 16, 34], ['2026-12-19', 15, 53], ['2027-03-20', 18, 14], ['2027-04-24', 20, 13]] as const) assert.ok(Math.abs(sets(date) - (h * 60 + m)) <= 4, `${date}: ${Math.floor(sets(date) / 60)}:${sets(date) % 60}`);
  const noon = sunAt('2026-12-19', 720); assert.ok(noon.high > 14 && noon.high < 16 && noon.z > 0.98, 'low in the south at noon in December');
  const late = sunAt('2026-08-08', 19 * 60); assert.ok(late.x < -0.9, 'in the west in the evening');
});
test('a late kick-off starts in daylight in August and in the dark in December', () => {
  const aug = lightAt('2026-08-08', 17 * 60 + 30), dec = lightAt('2026-12-19', 17 * 60 + 30), end = lightAt('2026-08-07', 21 * 60 + 47);
  assert.equal(aug.lamps, 0); assert.ok(aug.shadows[0]!.dark > 0.2 && aug.power > 2); assert.equal(dec.lamps, 1); assert.equal(dec.power, 0); assert.ok(dec.stars > 0.9); assert.ok(end.lamps > 0.9);
});
test('the light changes little by little', () => {
  for (const date of ['2026-08-08', '2026-11-14', '2026-12-19', '2027-03-20']) for (let m = 720; m < 1310; m += 0.5) {
    const a = lightAt(date, m), b = lightAt(date, m + 0.5);
    for (const c of ['top', 'low', 'men', 'land', 'town', 'crowd'] as const) a[c].forEach((v, i) => { assert.ok(v >= 0 && v <= 1 && Math.abs(v - b[c][i]!) < 0.02, `${c} at ${date} ${m}`); });
    assert.ok(Math.abs(a.power - b.power) < 0.09 && Math.abs(a.fill - b.fill) < 0.05 && Math.abs(a.lamps - b.lamps) < 0.03);
    a.shadows.forEach((s, i) => assert.ok(Math.abs(s.dark - b.shadows[i]!.dark) < 0.02 && s.long <= 3));
    // the pitch is never dark: sun, floodlights and sky together
    const up = a.from[1] / Math.hypot(...a.from), grass = a.power * up + 2.1 * a.lamps * 0.85 + a.fill; assert.ok(grass > 2.6 && grass < 4.3, `${grass.toFixed(2)} at ${date} ${m}`);
  }
});
