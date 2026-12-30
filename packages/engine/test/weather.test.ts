import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysAfter, forecast, ODDS, seasonOf, type Sky, underfoot, WARMTH, weatherOn } from '../src/index.ts';

const year = daysAfter('2026-07-31', 365 * 4);
test('every day has the weather Harrow Bay would give it, and always the same', () => {
  const seen = new Map<string, Map<Sky, number>>(), heat = Array.from({ length: 12 }, () => [] as number[]);
  for (const d of year) {
    const w = weatherOn('seven', d), m = Number(d.slice(5, 7)) - 1, s = seasonOf(m);
    assert.deepEqual(w, weatherOn('seven', d));
    if (w.sky === 'snow') assert.ok(w.deg < 0, `snow at ${w.deg}°`);
    if (w.sky === 'rain' || w.sky === 'storm') assert.ok(w.deg >= 3);
    if (w.sky === 'storm') assert.ok(w.wind >= 14);
    assert.ok(!(w.sky in ODDS[s]) || (ODDS[s][w.sky] ?? 0) > 0, `${w.sky} in ${s}`);
    const k = seen.get(s) ?? new Map(); k.set(w.sky, (k.get(w.sky) ?? 0) + 1); seen.set(s, k); heat[m]!.push(w.deg);
  }
  for (const [s, k] of seen) { const all = [...k.values()].reduce((a, b) => a + b, 0), total = Object.values(ODDS[s as keyof typeof ODDS]).reduce((a, b) => a + b, 0); for (const [sky, n] of k) assert.ok(Math.abs(n / all - (ODDS[s as keyof typeof ODDS][sky] ?? 0) / total) < 0.06, `${sky} in ${s}: ${n} of ${all}`); }
  heat.forEach((h, m) => { const mean = h.reduce((a, b) => a + b, 0) / h.length; assert.ok(Math.abs(mean - WARMTH[m]!) < 2.5, `month ${m + 1}: ${mean.toFixed(1)}°`); });
  assert.notDeepEqual(year.slice(0, 30).map((d) => weatherOn('seven', d).sky), year.slice(0, 30).map((d) => weatherOn('eight', d).sky), 'another league, other weather');
});
test('the forecast is right for the next three days and now and then wrong after', () => {
  let wrong = 0;
  for (const today of year.slice(0, 200)) {
    for (const d of daysAfter(today, 3)) assert.deepEqual(forecast('seven', d, today), weatherOn('seven', d));
    const far = daysAfter(today, 7)[6]!; if (forecast('seven', far, today).sky !== weatherOn('seven', far).sky) wrong++;
    assert.deepEqual(forecast('seven', today, '2030-01-01'), weatherOn('seven', today), 'the past is what it was');
  }
  assert.ok(wrong > 5 && wrong < 80, `${wrong} of 200 forecasts a week ahead were wrong`);
});
test('the ground remembers the days before', () => {
  let muddy = 0, white = 0;
  const wet = (d: string) => ['rain', 'storm'].includes(weatherOn('seven', d).sky);
  year.forEach((d, i) => {
    const u = underfoot('seven', d), w = weatherOn('seven', d);
    assert.deepEqual(u, underfoot('seven', d)); for (const v of Object.values(u)) assert.ok(v >= 0 && v <= 1);
    if (wet(d)) assert.ok(u.wet >= 0.75);
    if (w.sky === 'snow') assert.ok(u.lying >= 0.8, 'fresh snow lies'); else if (w.deg > 8) assert.ok(u.lying < 0.2, 'and melts when it gets warm');
    if (i > 14 && year.slice(i - 13, i + 1).every((x) => !wet(x) && weatherOn('seven', x).sky !== 'snow')) assert.ok(u.mud < 0.05, 'two dry weeks leave no mud');
    if (i > 5 && year.slice(i - 3, i + 1).every(wet)) assert.ok(u.mud > 0.5, 'four wet days do');
    if (u.mud > 0.3) muddy++; if (u.lying > 0.1) white++;
  });
  const s = (n: number) => n / 4; assert.ok(s(muddy) > 5 && s(muddy) < 120, `${s(muddy)} muddy days a year`); assert.ok(s(white) > 20 && s(white) < 110, `${s(white)} days with snow on the roofs`);
});

test('however far ahead, the forecast stays close to the day and believable', () => {
  const year = daysAfter('2026-06-30', 365);
  for (const today of ['2026-07-01', '2026-12-31']) for (const d of daysAfter(today, 365).concat(year)) {
    const said = forecast('seven', d, today).deg;
    assert.ok(Math.abs(said - weatherOn('seven', d).deg) <= 3, `${d} seen from ${today}: ${said}°`);
    assert.ok(said >= -10 && said <= 36, `${d} seen from ${today}: ${said}°`);
  }
});
