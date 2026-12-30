/** The 3D players: foot, head and hands meet the ball, a standing foot stays where it is, and in the real game they come on, change to drawn ones and back. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ballHeight, type Look, makeLook, type PoseName, touchAt } from '@bl/art';
import { ageAt, makeWorld } from '@bl/engine';
import { Crew, Game } from '@bl/server';
import { createRng } from '@bl/shared';
import { chromium } from 'playwright-core';
import { type BufferGeometry, MeshBasicMaterial, type SkinnedMesh, Vector3 } from 'three';
import { build } from 'vite';
import { serve } from '../../server/src/http.ts';
import { CASTS, Man } from '../src/match/man.ts';
import { unpack } from '../src/match/men-files.ts';
import { Library, Mover, type Say, TEMPO } from '../src/match/motion.ts';
import { grow, recipe } from '../src/match/people.ts';

const at = (n: string) => new URL(`../public/men/${n}`, import.meta.url), raw = readFileSync(at('men.bin')), files = { ...unpack(JSON.parse(readFileSync(at('men.json'), 'utf8')), raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer), pictures: {} };
const plain = new MeshBasicMaterial(), wardrobe = { files, lashes: plain, boots: plain }, skins = { skin: plain, hair: plain, brows: plain, eyes: plain, twist: plain, scalp: undefined, beard: undefined, layers: { scalp: { value: 1 }, beard: { value: 1 } }, end() {} }, lib = new Library(files);
/** the man in the middle, the shortest and thinnest, the tallest and heaviest, and one of another build */
const look = (o: Partial<Look>): Look => ({ skin: 1, hair: 0, eye: 1, hs: 'short', tx: 0, fh: '', fc: [], build: 0, tall: 1, ...o }), KINDS = [0, 1, 2, 3], PEOPLE = [look({}), look({ build: -0.6, tall: 0.92 }), look({ build: 0.7, tall: 1.08 }), look({ skin: 5, build: 0.3, hs: 'locs', tx: 3 })];
const someone = (kind: number, keeper = false) => { const r = recipe({ id: 40 + kind, look: PEOPLE[kind]!, age: 26 }, keeper, files); return new Man(wardrobe, grow(files, r, keeper), skins, { shirt: plain, shorts: plain, socks: plain, ...(keeper && { gloves: plain }) }); };
test('a goalkeeper wears gloves from near and from far, and nobody else does', () => {
  for (const kind of KINDS) {
    const { body } = someone(kind, true), wrist = body.heads[files.order.indexOf('wrist.L')]!, tip = body.heads[files.order.indexOf('finger3-3.L')]!, long = Math.hypot(...tip.map((v, k) => v - wrist[k]!));
    for (const l of body.levels) {
      const g = l.gloves!, at = g.getAttribute('position').array, used = new Set(g.index!.array); let far = 0, near = 9;
      for (const i of used) if (at[i * 3]! > 0) { const d = Math.hypot(at[i * 3]! - wrist[0], at[i * 3 + 1]! - wrist[1], at[i * 3 + 2]! - wrist[2]); far = Math.max(far, d); near = Math.min(near, d); }
      assert.ok(far > long && far < long + 0.06, `man ${kind}: over his fingers, and not up his arm: ${far} for ${long}`); assert.ok(near < 0.06, 'and round his wrist');
    }
    const seen = (m: Man) => m.group.children.filter((c) => 'geometry' in c && (c as { geometry: BufferGeometry }).geometry.hasAttribute('cuff') && c.visible).length;
    for (const keeper of [true, false]) { const m = someone(kind, keeper); for (const l of [0, 1, 2] as const) { m.level(l); assert.equal(seen(m), keeper ? 1 : 0, `level ${l}`); } }
  }
});
test('on a pitch one simple shape throws his shadow, and close up every part of him does', () => {
  const m = someone(1, true), meshes = () => m.group.children.filter((c): c is SkinnedMesh => 'isSkinnedMesh' in c), throws = () => meshes().filter((c) => c.castShadow && c.visible);
  m.level(1); assert.ok(throws().length > 4, 'a man by himself needs nobody else');
  m.among(); const [one, ...more] = throws(); assert.equal(more.length, 0); assert.equal(one!.layers.mask, 1 << CASTS, 'no camera sees it');
  // it is as tall and as wide as he is
  const box = (g: BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!; }, his = box(m.body.levels[2].skin!), cast = box(one!.geometry);
  assert.ok(cast.max.y >= his.max.y - 0.005 && cast.min.y <= 0.03 && cast.max.x >= his.max.x - 0.05, 'from head to boots, and out to his hands');
  const seen = () => meshes().filter((c) => c.visible && c !== one).length, all = seen(); m.small(true); assert.ok(seen() < all, 'far away he has fewer parts'); m.small(false); assert.equal(seen(), all);
  m.small(true); m.level(0); assert.ok(throws().length > 4 && !one!.visible, 'close up he throws his own shadow'); m.end();
});
const place = (m: Man, n: string) => new Vector3().setFromMatrixPosition(m.bone(n).matrixWorld), dt = 1 / 60;
const say = (o: Partial<Say>): Say => ({ x: 0, z: 0, vx: 0, vz: 0, size: 1, dt, pose: 'stand', since: 0, ball: new Vector3(9, 0.15, 0), ballSpeed: 0, owns: false, keeper: false, still: false, detail: 0, ...o });

test('foot and head are at the ball when the match says he strikes it', () => {
  for (const kind of KINDS) for (const [pose, how] of [['kick', 'foot'], ['shoot', 'foot'], ['header', 'head']] as const) for (const angle of [0, 0.7, 1.9, 3, -1.2, -2.4]) for (const pace of [0, 4]) {
    const man = someone(kind), mover = new Mover(lib, 3), v = pace * TEMPO, t = touchAt(how, angle), size = 1; let x = 0;
    const ball = () => new Vector3(x + t[0], ballHeight(t[2]), t[1]);
    for (let i = 0; i < 60; i++) { mover.step(man, say({ x, vx: v, ball: ball(), pose: pace ? 'run' : 'stand', since: i * dt, size })); x += v * dt; }
    // two steps before the strike he begins, at 6.8 steps a second
    for (let i = 0; i <= 18; i++) { mover.step(man, say({ x, vx: v, ball: ball(), pose, strike: { swing: Math.min(2, (i * 2) / 18), angle }, since: i * dt, size })); if (i < 18) x += v * dt; }
    const B = ball(), far = how === 'head' ? Math.abs(place(man, 'head').distanceTo(B) - 0.25) : Math.min(...['ball.L', 'ball.R'].map((n) => Math.abs(place(man, n).distanceTo(B) - 0.2)));
    assert.ok(far < 0.06, `${pose} at ${angle}, man ${kind}, ${pace} m/s: ${(far * 100).toFixed(1)} cm`);
    assert.ok(Math.hypot(man.group.position.x - x, man.group.position.z) < 0.9, 'he strikes it from where the match has him');
  }
});
test('every player has a face and body of his own, always the same, as tall and as heavy as his look says', () => {
  const world = makeWorld(createRng('faces'), 'faces'), KEYS = Object.keys(files.axes).filter((k) => !['tall', 'short'].includes(k)); let men = 0, near = 9; const tall: number[] = [], styles = new Set<string>();
  for (const club of world.clubs) {
    const squad = club.squad.map((p) => { const who = { id: p.id, age: ageAt(p, world.year), look: makeLook(`${world.seed}/${p.id}/${p.name}`, p.nationality, ageAt(p, world.year), 'm', p.attributes.strength) }, r = recipe(who, false, files); assert.deepEqual(recipe(who, false, files), r); return { who, r }; });
    for (const { who, r } of squad) {
      men++; const height = files.tall + Object.entries(r.mix).reduce((n, [k, v]) => n + v * files.axes[k]!.tall, 0); tall.push(height); styles.add(who.look.hs); assert.ok(Math.abs(height - Math.max(1.66, 1.815 * who.look.tall)) < 0.005, `${height}`);
      for (const [k, v] of Object.entries(r.mix)) assert.ok(files.axes[k] && Math.abs(v) <= (k === 'short' || k === 'tall' ? 3.2 : 1.8), `${k} ${v}`); for (const m of [r.brows, ...r.meshes]) assert.ok(files.parts[m], m); assert.ok(files.tones[r.skin]);
      // how different two faces are: the middle difference over everything that can be changed
      for (const o of squad) if (o.who.id > who.id) near = Math.min(near, Math.sqrt(KEYS.reduce((n, k) => n + ((r.mix[k] ?? 0) - (o.r.mix[k] ?? 0)) ** 2, 0) / KEYS.length));
    }
  }
  assert.ok(men > 400, `${men}`); assert.ok(near > 0.2, `two team-mates look alike: ${near}`); assert.ok(Math.max(...tall) - Math.min(...tall) > 0.22, 'short and tall men'); assert.ok(styles.size >= 14, [...styles].join(' '));
  // and the body that comes out is that tall, with every bone inside it
  for (const kind of KINDS) { const r = recipe({ id: 40 + kind, look: PEOPLE[kind]!, age: 26 }, false, files), b = grow(files, r), top = (n: string) => { const a = b.levels[0][n]!.getAttribute('position').array; let y = 0; for (let i = 1; i < a.length; i += 3) y = Math.max(y, a[i]!); return y; }; assert.ok(Math.abs(top('skin') - b.tall) < 0.02, `${top('skin')} for ${b.tall}`); assert.ok(b.heads.every((h) => h[1] < b.tall && h.every(Number.isFinite))); assert.ok(b.heads[files.order.indexOf('head')]![1] > b.tall - 0.2); b.end(); }
});
test('there are twenty painted skins, each has its picture and its colour, and each is worn by somebody', () => {
  const j = JSON.parse(readFileSync(at('men.json'), 'utf8')) as { tones: Record<string, number[]>; pictures: Record<string, string> }, all = Object.keys(j.tones), worn = new Map<string, number>(); assert.equal(all.length, 20);
  for (const k of all) { assert.ok(existsSync(at(j.pictures[`skin-${k}`]!)), k); assert.ok(j.tones[k]!.length === 3 && j.tones[k]!.every((v) => v > 20 && v < 256), k); }
  const N = 6000; for (let id = 0; id < N; id++) { const s = recipe({ id, look: look({ skin: id % 7, fh: id % 3 ? '' : 'stubble', fc: Array.from({ length: 18 }, (_, i) => (i === 15 && id % 5 === 0 ? 2 : 0)) }), age: 17 + (id % 22) }, false, files).skin; assert.ok(all.includes(s), s); worn.set(s, (worn.get(s) ?? 0) + 1); }
  for (const k of all) assert.ok((worn.get(k) ?? 0) > N / 1000, `${k}: ${worn.get(k)}`); assert.ok(Math.max(...worn.values()) < N * 0.2, 'and none by everybody');
});
test('a foot that stands does not slide, whatever he does', () => {
  const man = someone(0), mover = new Mover(lib, 0), last: Record<string, Vector3 | undefined> = {}; let x = 0, z = 0, worst = 0, stood = 0, low = 1;
  const go = (seconds: number, vx: number, vz: number, pose: PoseName) => { for (let i = 0; i < seconds * 60; i++) { x += vx * dt; z += vz * dt; mover.step(man, say({ x, z, vx, vz, pose, since: i * dt, ball: new Vector3(x + 6 * Math.sin(i / 40), 0.15, z + 6) })); for (const s of ['L', 'R'] as const) { const p = place(man, `ball.${s}`); low = Math.min(low, p.y); if (mover.stands[s]) { const q = last[s]; if (q) worst = Math.max(worst, Math.hypot(p.x - q.x, p.z - q.z)); else last[s] = p; stood++; } else last[s] = undefined; } } };
  go(1, 0, 0, 'stand'); go(1.5, 2, 0.5, 'walk'); go(1.5, 7, -2, 'run'); go(1, 1, -2, 'walk'); go(0.5, 2, 0, 'tackle'); go(1.5, 5, 3, 'run'); go(1, 0, 0, 'fist'); go(1, 6, 0, 'celebrate'); go(0.6, 0, 0, 'slide'); go(2, 0.5, 0, 'walk');
  /* only a man who does not go from the spot, or does something, plants a foot */ assert.ok(stood > 150, `${stood}`); assert.ok(worst < 0.03, `${(worst * 100).toFixed(1)} cm`); assert.ok(low > 0.02, `nothing goes into the grass: ${low}`);
});

test('three fingers go up over his head, and his hand lies on the badge', () => {
  for (const kind of KINDS) for (const pose of ['three', 'badge'] as const) {
    const man = someone(kind), mover = new Mover(lib, 1);
    for (let i = 0; i < 90; i++) mover.step(man, say({ pose, since: i * dt, ball: new Vector3(0, 1, 20) }));
    const hand = place(man, 'wrist.R'), head = place(man, 'head'), chest = place(man, 'spine01'), tip = (k: number) => place(man, `finger${k}-3.R`).y - hand.y;
    if (pose === 'three') { assert.ok(hand.y > head.y, `man ${kind}: ${hand.y} against ${head.y}`); assert.ok(Math.min(tip(2), tip(3), tip(4)) > tip(5) + 0.03, 'three are up, the little one is not'); }
    else { assert.ok(hand.z > chest.z + 0.12 && Math.abs(hand.y - chest.y) < 0.15 && Math.abs(hand.x - chest.x) < 0.12, `man ${kind}: ${hand.toArray()} against ${chest.toArray()}`); assert.ok(place(man, 'lowerarm01.R').x < hand.x - 0.1, 'his elbow is out'); }
  }
});

test('the movement fits the moment: how far a kick goes, how high the ball comes, who stands where, and it still meets the ball', () => {
  const far = (d: number, high = false) => ({ far: d, high });
  const cases: [string, PoseName, 'foot' | 'head' | 'hand', number, { far?: number; high?: boolean }, Partial<Say>][] = [
    ['short', 'kick', 'foot', 0, far(9), {}], ['pass', 'kick', 'foot', 0, far(22), {}], ['long', 'kick', 'foot', 0, far(40, true), {}], ['cross', 'kick', 'foot', 0, far(30, true), { x: 40, z: 25 }],
    ['place', 'shoot', 'foot', 0, far(9), {}], ['shoot', 'shoot', 'foot', 0, far(16), {}], ['drive', 'shoot', 'foot', 0, far(25), {}], ['volley', 'shoot', 'foot', 0.55, far(20), {}],
    ['nod', 'header', 'head', 1.6, {}, {}], ['header', 'header', 'head', 1.95, {}, {}], ['leap', 'header', 'head', 2.2, {}, {}], ['fling', 'header', 'head', 1.2, {}, {}], ['hurl', 'throw', 'hand', 1.7, {}, { keeper: true, owns: true }],
  ];
  for (const [clip, pose, how, high, goes, where] of cases) for (const kind of KINDS) for (const angle of [0, 1.9, -2.4]) for (const pace of [0, 4]) {
    const man = someone(kind), mover = new Mover(lib, 3), v = pace * TEMPO, z = where.z ?? 0, c = Math.cos(angle), n = Math.sin(angle), [a, b] = how === 'hand' ? [c * 0.42, n * 0.42] : touchAt(how, angle); let x = where.x ?? 0;
    const ball = () => new Vector3(x + a!, ballHeight(high), z + b!), one = (o: Partial<Say>) => mover.step(man, say({ ...where, x, z, vx: v, ...o }));
    for (let i = 0; i < 40; i++) { one({ ball: new Vector3(x + 0.3, how === 'hand' ? 1.1 : 0.15, z), pose: pace ? 'run' : 'stand', since: i * dt }); x += v * dt; }
    for (let i = 0; i <= 18; i++) { one({ ball: ball(), pose, strike: { swing: i / 9, angle, ...goes, ball: ball() }, since: i * dt }); if (i < 18) x += v * dt; }
    assert.equal(mover.act?.clip, clip);
    const B = ball(), off = how === 'head' ? Math.abs(place(man, 'head').distanceTo(B) - 0.25) : how === 'foot' ? Math.min(...['ball.L', 'ball.R'].map((q) => Math.abs(place(man, q).distanceTo(B) - 0.2))) : Math.abs(Math.min(...['L', 'R'].map((q) => place(man, `wrist.${q}`).distanceTo(B))) - 0.2);
    assert.ok(off < 0.06, `${clip} at ${angle}, man ${kind}, ${pace} m/s: ${(off * 100).toFixed(1)} cm`);
  }
});
test('a keeper picks up, catches, punches or tips it, and holds only what the match says he holds', () => {
  for (const [clip, high, holds] of [['pickup', 0.15, true], ['catch', 1.1, true], ['claim', 2.1, true], ['punch', 1.4, false], ['tip', 2.05, false], ['catch', 0.8, false]] as const) for (const kind of KINDS) {
    const man = someone(kind, true), mover = new Mover(lib, 0), base = { x: -50, keeper: true, save: { high, holds } }; let near = 9;
    for (let i = 0; i < 60; i++) mover.step(man, say({ ...base, ball: new Vector3(-30, high, 0), since: i * dt }));
    for (let i = 0; i <= 18; i++) { const B = new Vector3(-49.7 + (18 - i) * dt * 22, high, 0); mover.step(man, say({ ...base, ball: B, ballSpeed: 22, pose: 'catch', since: i * dt })); near = Math.min(near, ...['L', 'R'].map((q) => place(man, `wrist.${q}`).distanceTo(B))); }
    assert.equal(mover.act?.clip, clip); assert.ok(near < 0.3, `${clip}, man ${kind}: ${(near * 100).toFixed(1)} cm`);
    for (let i = 0; i < 20; i++) mover.step(man, say({ ...base, ball: new Vector3(holds ? -49.75 : -49 + i * 0.2, 1.1, 0), owns: holds, pose: 'catch', since: 0.3 + i * dt }));
    assert.equal(mover.held.w > 0.9, holds, clip);
  }
});
test('he walks sideways and backwards with his eyes on the ball, takes a pass, and a trick never puts his foot through the ball', () => {
  const man = () => someone(0), turn = (m: Mover) => Math.abs(Math.atan2(Math.sin(m.yaw), Math.cos(m.yaw)));
  for (const [bx, bz, want] of [[0, 9, 0], [9, 0, Math.PI / 2], [-9, 0, Math.PI / 2], [0, -9, Math.PI]] as const) { const a = man(), m = new Mover(lib, 0); let z = 0; for (let i = 0; i < 150; i++) { z += 2 * dt; m.step(a, say({ z, vz: 2, pose: 'walk', ball: new Vector3(bx, 0.15, z + bz), since: i * dt })); } assert.ok(Math.abs(turn(m) - want) < 0.1, `${turn(m)} for ${want}`); }
  { const a = man(), m = new Mover(lib, 0), to = new Vector3(0.36, 0.15, 0.05); for (let i = 0; i < 60; i++) m.step(a, say({ ball: new Vector3(9, 0.15, 0), since: i * dt })); let ball = to; for (let i = 0; i <= 18; i++) { ball = to.clone().setX(0.36 + (18 - i) * 0.2); m.step(a, say({ ball, takes: { steps: (18 - i) / 9, ball: to }, since: 1 + i * dt })); } assert.equal(m.act?.clip, 'control'); assert.ok(Math.min(...['ball.L', 'ball.R'].map((q) => place(a, q).distanceTo(ball))) < 0.26); }
  // the first collection has three of them, for when the second one is not there
  const seen = new Set<string>();
  for (const pace of [2, 3, 4.6]) for (const kind of ['feint', 'push', 'cut', 'show'] as const) { const a = man(), m = new Mover(lib, 0), v = pace * TEMPO; let x = 0; for (let i = 0; i < 160; i++) { x += v * dt; const ball = new Vector3(x + 0.5, 0.15, 0.05), t = (i - 80) * dt * 6.8; m.step(a, say({ x, vx: v, pose: 'run', ball, owns: true, ...(t > -4 && t < 5 && { trick: { kind, turn: 0, t } }), since: i * dt })); if (m.act) { seen.add(m.act.clip); ball.lerp(m.held.at, m.held.w); const gap = Math.min(...['ball.L', 'ball.R'].map((q) => place(a, q).distanceTo(ball))); assert.ok(gap > 0.08, `${m.act.clip}: ${gap}`); } } assert.equal(m.act, undefined, 'and then he runs on'); }
  assert.deepEqual([...seen].sort(), ['sidestep', 'stepover', 'stopgo']);
});

const apps = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'], browserPath = apps.find((a) => a && existsSync(a));
test('in a match they come on, change to drawn players and back, and the choice is kept', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 90_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-men-')), pages = join(dir, 'dist'), wrong: string[] = [], asked: string[] = [];
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  const site = await serve(new Game(join(dir, 'saves'), new Crew(3)), pages, 0, { log: () => {} }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  site.room.game.walk = 0;
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }), picture = p.getByLabel('Picture'), shot = async (n: string) => { if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${n}.png`) }); };
    p.setDefaultTimeout(20_000); p.on('pageerror', (e) => wrong.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /THREE|3D players/.test(m.text())) wrong.push(m.text()); }); p.on('request', (r) => asked.push(r.url()));
    // counts every body part that is drawn: only 3D players have pictures of bones
    await p.addInitScript(() => { const gl = WebGL2RenderingContext.prototype, own = gl.texSubImage2D, w = window as unknown as { solid: number }; w.solid = 0; gl.texSubImage2D = function (this: WebGL2RenderingContext, ...a: unknown[]) { const d = a.at(-1); if (d instanceof Float32Array && d.length >= 20 * 20 * 4 && Number.isInteger(Math.sqrt(d.length / 4))) w.solid++; return (own as (...a: unknown[]) => void).apply(this, a); } as typeof own; });
    await site.room.run([...site.room.links][0] ?? { local: true, from: '', seat: 1, send() {}, close() {} }, 'new', { name: 'Solid', manager: 'Dan', seed: 'seven', club: 10, g: 'm', face: 1 }); await site.room.game.run('scouts', { stops: false }, 1);
    await p.goto(`http://localhost:${site.port}`); await p.locator('.menu .cont').click(); await p.waitForSelector('.hero');
    const quick = p.locator('header').getByRole('button', { name: 'Quick result' }); await p.getByRole('button', { name: 'Continue' }).click(); await quick.waitFor({ timeout: 60_000 }); await p.locator('header .ready').click(); await p.waitForSelector('.match .stage canvas');
    const count = async () => { await p.evaluate(() => ((window as unknown as { solid: number }).solid = 0)); await p.waitForTimeout(1200); return p.evaluate(() => (window as unknown as { solid: number }).solid); };
    await p.waitForFunction(() => (window as unknown as { solid: number }).solid > 50); await shot('60-solid'); assert.ok((await count()) > 50);
    await picture.selectOption('drawn'); await p.waitForTimeout(400); assert.ok((await count()) < 5, 'no 3D player is left'); await shot('61-drawn');
    await p.reload(); await p.locator('.menu .cont').click(); await p.waitForSelector('.match .stage canvas'); assert.equal(await picture.inputValue(), 'drawn', 'the choice is kept');
    await picture.selectOption('low'); await p.waitForFunction(() => (window as unknown as { solid: number }).solid > 50);
    const wide = await p.locator('.controls').evaluate((e) => e.scrollWidth - e.clientWidth); assert.ok(wide <= 0, `the buttons under the match do not fit: ${wide}`);
    assert.deepEqual(wrong, []); assert.deepEqual(asked.filter((u) => !u.startsWith(`http://localhost:${site.port}`) && !/^(data|blob):/.test(u)), [], 'nothing comes from the internet');
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
