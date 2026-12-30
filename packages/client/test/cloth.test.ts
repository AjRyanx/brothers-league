/** Shirt and shorts: they swing behind a man who runs, come to rest on one who stands, never fly away, and are quiet far off. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { makeLook } from '@bl/art';
import { MeshBasicMaterial, Vector3 } from 'three';
import { Cloth, CLOTH } from '../src/match/cloth.ts';
import { Man } from '../src/match/man.ts';
import { unpack } from '../src/match/men-files.ts';
import { Library, Mover, type Say, TEMPO } from '../src/match/motion.ts';
import { grow, recipe } from '../src/match/people.ts';

const at = (n: string) => new URL(`../public/men/${n}`, import.meta.url), raw = readFileSync(at('men.bin')), files = { ...unpack(JSON.parse(readFileSync(at('men.json'), 'utf8')), raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer), pictures: {} };
const plain = new MeshBasicMaterial(), skins = { skin: plain, hair: plain, brows: plain, eyes: plain, twist: plain, scalp: undefined, beard: undefined, layers: { scalp: { value: 1 }, beard: { value: 1 } }, end() {} }, lib = new Library(files);
const someone = () => new Man({ files, lashes: plain, boots: plain }, grow(files, recipe({ id: 40, look: { skin: 1, hair: 0, eye: 1, hs: 'short', tx: 0, fh: '', fc: [], build: 0, tall: 1 } as ReturnType<typeof makeLook>, age: 26 }, false, files), false), skins, { shirt: plain, shorts: plain, socks: plain });
/** runs for a second and a half, then stands. `dt`: how long each picture lasts */
const go = (dt: number, each: (t: number, man: Man, cloth: Cloth) => void, seconds = 4) => {
  const man = someone(), mover = new Mover(lib, 1), cloth = new Cloth(); let x = 0;
  for (let t = 0; t < seconds; t += dt) {
    const v = t < 1.5 ? 6 * TEMPO : 0; x += v * dt;
    mover.step(man, { x, z: 0, vx: v, vz: 0, size: 1, dt, pose: v ? 'run' : 'stand', since: t, ball: new Vector3(x + 9, 0.11, 0), ballSpeed: 0, owns: false, keeper: false, still: false, detail: 0 } as Say); cloth.step(man, dt); each(t, man, cloth);
  }
};
/** the furthest any point of a garment is from where the bones put it, and how far on average, in metres */
const off = (c: Cloth, i: number) => { const o = c.drape.off(i)!; let most = 0, sum = 0; for (let j = 0; j < o.length; j += 3) { const d = Math.hypot(o[j]!, o[j + 1]!, o[j + 2]!); most = Math.max(most, d); sum += d; } return { most, mean: sum / (o.length / 3) }; };
/** no further than the loosest hem may go, and the shoulders smoothed by no more than this */
const FAR = 0.16;
test('the cut: every point still hangs on his bones, the thighs hardly pull the shirt, and every body change fits', () => {
  for (const [name, most] of [['shirt', 0.32], ['shorts', 1]] as const) {
    const part = files.parts[name]!, g = part.levels[0], n = g.getAttribute('position').count, si = g.getAttribute('skinIndex').array, sw = g.getAttribute('skinWeight').array;
    for (let i = 0; i < n; i++) { let all = 0, legs = 0; for (let c = 0; c < 4; c++) { all += sw[i * 4 + c]!; if (/^(upperleg|lowerleg|pelvis)/.test(files.order[si[i * 4 + c]!]!)) legs += sw[i * 4 + c]! / 255; } assert.equal(all, 255, `${name} ${i}`); assert.ok(legs <= most + 0.01, `${name} ${i}: ${legs}`); }
    for (const l of part.levels) assert.ok(Math.max(...l!.index!.array) < n);
    for (const [k, a] of Object.entries(files.axes)) assert.ok((a.parts[name]?.i ?? []).every((i) => i < n), `${k} ${name}`);
  }
});
test('cloth swings on a running man, stays on him, and settles when he stands', () => {
  for (const dt of [1 / 120, 1 / 60, 1 / 25]) {
    let most = 0, running = 0, standing = 0, n = 0, m = 0;
    go(dt, (t, man, c) => {
      assert.ok(man.worn.every(Number.isFinite), `${t}`);
      for (const i of [0, 1]) assert.ok(off(c, i).most <= FAR, `${i} at ${t}: ${off(c, i).most}`);
      if (t > 0.5 && t < 1.5) { most = Math.max(most, off(c, 0).most); running += off(c, 0).mean; n++; }
      if (t > 3.2) { standing += off(c, 0).mean; m++; }
    });
    assert.ok(most > 0.03, `it is seen to move: ${most}`); assert.ok(standing / m < (running / n) * 0.85, `then it settles: ${standing / m} against ${running / n}`);
  }
});
test('a hanging picture, a jump to another place and a very long pause do no harm', () => {
  const man = someone(), mover = new Mover(lib, 1), cloth = new Cloth(), step = (x: number, dt: number) => { mover.step(man, { x, z: 0, vx: 0, vz: 0, size: 1, dt, pose: 'stand', since: 1, ball: new Vector3(x + 9, 0.11, 0), ballSpeed: 0, owns: false, keeper: false, still: false, detail: 0 } as Say); cloth.step(man, dt); };
  for (const [x, dt] of [[0, 1 / 60], [30, 1 / 60], [30, 5], [30.4, 0], [30.4, 0.5], [-20, 0.1]] as const) { step(x, dt); assert.ok(man.loose.every(Number.isFinite) && man.worn.every(Number.isFinite), `${x} ${dt}`); for (const i of [0, 1]) assert.ok(off(cloth, i).most <= FAR, `${x} ${dt} ${i}: ${off(cloth, i).most}`); }
  // after a cut it hangs as it would on a man who has stood there all along
  cloth.cut(); step(4, 1 / 60); const hung = off(cloth, 0).mean; cloth.cut(); step(4, 0); assert.ok(Math.abs(off(cloth, 0).mean - hung) < 1e-4);
});
test('what the graphics card reads is behind his bones, and empty from far away', () => {
  const man = someone(), n = files.order.length * 16; assert.equal(man.loose.length, CLOTH); assert.equal(man.loose.byteOffset, n * 4, 'the bones themselves are left alone');
  assert.deepEqual(man.garments.map((g) => g.at), [0, man.garments[0]!.cage.ids.length * 8]); assert.ok(man.worn.length >= man.garments.reduce((a, g) => a + g.cage.ids.length * 8, 0));
  const cloth = new Cloth(); man.group.updateMatrixWorld(true); cloth.step(man, 1 / 60); assert.equal(man.loose[27], 1); assert.ok(man.worn.some((v) => v !== 0));
  cloth.step(man, 1 / 60, false, true); assert.ok(man.worn.every((v) => v === 0), 'further off it does not swing'); assert.equal(man.loose[27], 1);
  cloth.step(man, 1 / 60, true); assert.ok(man.loose.every((v) => v === 0));
});
