import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SWING } from '@bl/art';
import { Relay } from '../src/match/relay.ts';

test('at full speed the ball is at a man’s feet or on its way from a kick to the next man, and never jumps', () => {
  const r = new Relay(), out = { x: 0, y: 0, z: 0 }, dt = 1 / 60, man = (i: number, t: number): [number, number] => [20 + ((i * 37) % 65) + Math.sin(t + i) * 4, 8 + ((i * 17) % 52) + Math.cos(t * 1.3 + i) * 4];
  let held = 0, kicks = 0, was = { ...out }, kicked = false;
  for (let n = 0; n < 60 * 60; n++) {
    const t = n * dt, owner = n % 11 < 8 ? (Math.floor(n / 5) * 7) % 22 : -1, from = r.from, to = r.to;
    r.update(dt, owner, (i) => man(i, t), () => 1, 1.5, out);
    if (r.from < 0) continue;
    if (to < 0 && r.to >= 0) { kicks++; kicked = false; assert.equal(r.kicker, from); }
    if (r.swing >= SWING.strike) kicked = true;
    const p = man(r.from, t);
    if (r.to < 0) { held++; assert.ok(Math.hypot(out.x - p[0], out.y - p[1]) < 0.75, 'at his feet'); }
    else if (Math.hypot(out.x - p[0], out.y - p[1]) > 1.2) assert.ok(kicked, 'it only leaves after the strike');
    if (n > 5 && held > 1) assert.ok(Math.hypot(out.x - was.x, out.y - was.y) < 2.2, `jumped ${Math.hypot(out.x - was.x, out.y - was.y).toFixed(1)} m`);
    was = { ...out };
  }
  assert.ok(kicks > 40 && kicks < 130, `${kicks} passes in a minute`); assert.ok(held > 900, `${held} pictures at somebody’s feet`);
});
