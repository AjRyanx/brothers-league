import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { avatar, body, figure, type HarrowPerson, OUTFITS, partSvg, poseOf, svgPen } from '../src/harrow.js';

const golden = JSON.parse(readFileSync(new URL('./harrow-golden.json', import.meta.url), 'utf8')) as { person: HarrowPerson; avatar: string; figure: string; run: string }[];
const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);
test('the copied drawing code draws exactly what Harrow Bay draws', () => {
  OUTFITS.kH = { n: 'Football kit', tag: 'sport', q: 0, neck: 'crew', sl: 'short', bot: 'shorts', bc: '#ffffff', fix: '#b3202c', trim: '#ffffff' };
  assert.equal(golden.length, 12);
  for (const x of golden) {
    const p = x.person, D = svgPen(); D.parts = partSvg(p); body(D, p, poseOf('run', 1.57 / 11, { id: p.id }), {});
    assert.equal(hash(avatar(p, 64, 60)), x.avatar, `portrait of ${p.id}`);
    assert.equal(hash(figure(p, 230, 60)), x.figure, `figure of ${p.id}`);
    assert.equal(hash(D.s), x.run, `running picture of ${p.id}`);
  }
});
