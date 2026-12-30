/** Extra pictures of a celebration come between two frames, and after a jump of the clock nobody glides */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FRAME } from '@bl/server/protocol';
import { ballAt, playback } from '../src/match/playback.ts';

test('the match waits for the extra pictures and then cuts to the kick-off', (t) => {
  let now = 1000; t.mock.method(performance, 'now', () => now);
  const frame = (x: number) => { const f = new Int16Array(FRAME.size); f[0] = x; return f; };
  const send = (from: number, frames: number[], head: number, party = -1, extra: number[] = [], cuts = 0) => { const all = [...frames, ...extra], b = new Uint8Array(FRAME.header * 8 + all.length * FRAME.size * 2); b.set(new Uint8Array(new Float64Array([from, head, 1, 0, -1, 0, 0, 0, party, 2, extra.length, cuts]).buffer)); all.forEach((x, i) => b.set(new Uint8Array(frame(x).buffer), FRAME.header * 8 + i * FRAME.size * 2)); playback.push(b.buffer); };
  const seen = () => { const q = playback.now()!; return [q.a[0], q.b[0], Math.round(q.u * 10) / 10, q.cuts]; };
  playback.start();
  send(0, [0, 1, 2, 3, 4, 5, 6], 2); now += 50; send(7, [], 2, 0, [100, 101, 102]); now += 50; send(7, [], 2, 1.5); now += 50; send(7, [], 5, -1, [], 1); now += 50; send(7, [], 6, -1, [], 1);
  const at = (ms: number) => { now = 1180 + ms; return seen(); };
  assert.deepEqual(at(0), [2, 3, 0, 0]);
  assert.deepEqual(at(50), [2, 100, 0, 0], 'from the last picture of the match into the first extra one');
  assert.deepEqual(at(75), [2, 100, 0.8, 0]);
  assert.deepEqual(at(149), [100, 101, 0.5, 0], 'nothing glides towards the kick-off');
  assert.deepEqual(at(150), [5, 6, 0, 1]);
});

test('the clock runs evenly, whenever the work on a picture begins and however late a message is', (t) => {
  let now = 5000; t.mock.method(performance, 'now', () => now);
  const send = (at: number, late: number, head: number) => { now = at + late; const b = new Uint8Array(FRAME.header * 8 + FRAME.size * 2); b.set(new Uint8Array(new Float64Array([Math.round((at - 5000) / 50), head, 1, at, -1, 0, 0, 0, -1, 0, 0, 0]).buffer)); playback.push(b.buffer); };
  playback.start(); const steps: number[] = []; let was: number | undefined, next = 5000, k = 0;
  // five steps a second, sent every 50 ms and up to 9 ms late, seen 120 times a second by a page that begins up to 6 ms late
  for (let picture = 5400; picture < 9000; picture += 1000 / 120) {
    while (next <= picture - 12) { send(next, 1 + ((k * 7) % 9), k * 0.25); next += 50; k++; }
    now = picture + ((k * 5) % 7); const q = playback.now(picture)!, at = q.pace;
    if (picture > 7000) { if (was !== undefined) steps.push(Math.abs(at - 5)); was = at; }
  }
  assert.ok(steps.length > 200); assert.ok(Math.max(...steps) < 0.1, `the pace is off by ${Math.max(...steps)}`);
});

test('the ball flies in one curve through its points, and has a corner only where something hits it', () => {
  const frames = (way: (k: number) => [number, number, number]) => [0, 1, 2].map((n) => { const f = new Int16Array(FRAME.size); for (let j = 1; j <= 4; j++) f.set(way(n * 4 + j).map((v) => Math.round(v * 100)), j === 4 ? 44 : FRAME.path + (j - 1) * 3); return f; }) as [Int16Array, Int16Array, Int16Array];
  const to = { x: 0, y: 0, z: 0 }, seen = (f: ReturnType<typeof frames>, u: number) => { ballAt(f[0], f[1], u, to, f[2]); return [to.x, to.y, to.z] as const; };
  // a long ball that bends: between two pictures its speed changes little, also at the points
  const bends = frames((k) => [20 + k * 1.2, 30 + Math.sin(k / 5) * 3, 1 + k * 0.5 - k * k * 0.02]), v = Array.from({ length: 100 }, (_, i) => { const a = seen(bends, i / 101), b = seen(bends, (i + 1) / 101); return Math.hypot(...b.map((x, c) => x - a[c]!)); });
  for (let i = 1; i < v.length; i++) assert.ok(Math.abs(v[i]! - v[i - 1]!) < 0.004, `a jerk at ${i}`);
  // a kick: it lies still until the very moment, and is off at full speed
  const kicked = frames((k) => [30 + Math.max(0, k - 6) * 1.5, 34, 0]); assert.equal(seen(kicked, 0.49)[0], 30); assert.ok(Math.abs(seen(kicked, 0.625)[0] - 30.75) < 0.01);
  // a bounce: never under the grass
  const bounce = frames((k) => [30 + k, 34, Math.abs(k - 6) * 0.4]); for (let u = 0; u <= 1; u += 0.02) assert.ok(seen(bounce, u)[2] >= 0); assert.ok(seen(bounce, 0.5)[2] < 0.01);
});
