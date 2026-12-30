import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { acceptsApproach, approachChance, approachCompensation, intake, makeWorld, YOUTH, type YouthApproach } from '../src/index.ts';

test('a youth approach is seeded, promises help, and compensation grows with age and time', () => {
  const world = makeWorld(createRng('approach-test'), 'approach-test'), club = world.clubs.find((c) => c.division === 1)!, boy = intake('approach-test', 'one', club, world.year, 701_001, 1, [15], 3, 0, new Set())[0]!;
  const approach: YouthApproach = { id: 'a/one', boy: boy.p.id, from: 9, year: world.year, until: `${world.year}-06-30` };
  const unpromised = approachChance(boy, world.year, 65, 80), promised = approachChance(boy, world.year, 65, 80, 'team');
  assert.ok(unpromised > promised); assert.equal(acceptsApproach('same', approach, boy, 65, 80), acceptsApproach('same', approach, boy, 65, 80));
  const older = { ...boy, p: { ...boy.p, born: `${world.year - YOUTH.sign}-01-01` } };
  assert.ok(approachCompensation(older, world.year) > approachCompensation(boy, world.year));
  assert.ok(approachCompensation({ ...boy, came: world.year - 2 }, world.year) > approachCompensation(boy, world.year));
  assert.ok(approachCompensation(boy, world.year) > 0);
});
