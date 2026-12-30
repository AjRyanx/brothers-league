import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { shod, shoeOf, shoesOf } from '../src/match/boots-real.ts';
import { gloved, gloveOf, glovesOf } from '../src/match/gloves.ts';
import { unpack, type Files } from '../src/match/men-files.ts';
import { grow, recipe } from '../src/match/people.ts';

const at = (n: string): URL => new URL(`../public/${n}`, import.meta.url);
const bin = (n: string): ArrayBuffer => new Uint8Array(readFileSync(at(n))).buffer, json = (n: string) => JSON.parse(readFileSync(at(n), 'utf8'));
const files = { ...unpack(json('men/men.json'), bin('men/men.bin')), pictures: {}, shoes: shoesOf(json('boots/boots.json'), bin('boots/boots.bin')) } as Files;

test('every pair of real boots fits: on the ground, on his feet, bent by his bones', () => {
  const ids = new Map<number, number>(); for (let id = 1; ids.size < files.shoes!.length; id++) ids.set(shoeOf(files.shoes!, id), id);
  const start = performance.now();
  for (const [k, id] of ids) {
    const g = shod(files, id).parts.boots!.levels[0], p = g.getAttribute('position').array, w = g.getAttribute('skinWeight').array, name = files.shoes![k]!.id;
    let low = Infinity, high = 0, side = Infinity;
    for (let i = 0; i < p.length; i += 3) { assert.ok([p[i], p[i + 1], p[i + 2]].every(Number.isFinite), name); low = Math.min(low, p[i + 1]!); high = Math.max(high, p[i + 1]!); side = Math.min(side, Math.abs(p[i]!)); }
    assert.ok(Math.abs(low) < 0.002 && high < 0.2 && side > 0.1, `${name}: ${low} ${high} ${side}`);
    for (let v = 0; v < w.length; v += 4) assert.ok(w[v]! + w[v + 1]! + w[v + 2]! + w[v + 3]! > 250, name);
  }
  console.log(`one pair takes ${((performance.now() - start) / ids.size).toFixed(0)} ms to fit`);
});

test('every pair of real keeper gloves sits on his hands, bent by his finger bones', () => {
  const all = { ...files, gloves: glovesOf(json('gloves/gloves.json'), bin('gloves/gloves.bin')) } as Files, seen = new Set<number>(), bad: string[] = [];
  const r = recipe({ id: 7, look: { skin: 1, hair: 0, eye: 1, hs: 'short', tx: 0, fh: '', fc: [], build: 0, tall: 1 }, age: 26 } as Parameters<typeof recipe>[0], true, all);
  for (let id = 1; seen.size < all.gloves!.length; id++) {
    const k = gloveOf(all.gloves!, id); if (seen.has(k)) continue; seen.add(k);
    const b = grow(gloved(all, id), r, true), p = b.levels[0].gloves!.getAttribute('position').array;
    let far = 0, nan = 0;
    for (let i = 0; i < p.length; i += 3) { const wrist = b.heads[files.order.indexOf(p[i]! > 0 ? 'wrist.L' : 'wrist.R')]!, d = Math.hypot(p[i]! - wrist[0], p[i + 1]! - wrist[1], p[i + 2]! - wrist[2]); if (Number.isFinite(d)) far = Math.max(far, d); else nan++; }
    if (nan || far > 0.27) bad.push(`${all.gloves![k]!.id}: ${far.toFixed(2)} ${nan}`);
    b.end();
  }
  assert.deepEqual(bad, []);
});
