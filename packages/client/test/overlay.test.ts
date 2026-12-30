/** The tactics view belongs to the men: rings at their feet, a way back only for who is out of place, and the back men joined */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assistantSheet, makeWorld, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import type { Mesh } from 'three';
import { overlayOf, PlanView } from '../src/match/overlay.ts';

const sheet = assistantSheet(startSeason(makeWorld(createRng('grass'), 'grass'), 1, [10]), 10);
for (const side of [0, 1] as const) test(`rings go with the men, and lines only to who is away (${side ? 'away' : 'home'})`, () => {
  const v = new PlanView(), o = overlayOf(sheet, side, 52, false), at = new Float32Array(47).fill(-50); at[44] = 52; at[45] = 2; const man = (s: number) => side * 11 + s;
  o.places.forEach((p, i) => { at[man(i) * 2] = p.x; at[man(i) * 2 + 1] = p.y; });
  const lost = o.places.find((p) => p.slot > 0 && p.y > 34)!.slot; at[man(lost) * 2 + 1]! -= 15;
  const kids = v.group.children as Mesh[], ring = (i: number) => kids[i * 3]!, way = (i: number) => kids[i * 3 + 1]!, show = (gone = -1) => v.show(sheet, side, at, (i) => i !== gone, side ? 3 : 14, 0.02);
  show(); for (let i = 0; i < 11; i++) { assert.ok(Math.abs(ring(i).position.x + 52.5 - at[man(i) * 2]!) < 0.01 && Math.abs(ring(i).position.z + 34 - at[man(i) * 2 + 1]!) < 0.01); assert.equal(way(i).visible, i === lost, `man ${i}`); }
  assert.equal(kids.slice(33, 38).filter((m) => m.visible).length, o.back.length - 1);
  show(man(lost)); assert.equal(ring(lost).visible, false); assert.equal(way(lost).visible, false);
  // everybody somewhere else, as at a corner
  for (let i = 1; i < 11; i++) at[man(i) * 2]! += 20; show(); assert.ok(Array.from({ length: 11 }, (_, i) => way(i)).every((m) => !m.visible));
  v.hide(); assert.equal(v.group.visible, false);
});
