/** Training: focus, special men, the youth coach, the physio and January. Plan: Staff (v1), step 3. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ATTRIBUTES, createRng, type Player } from '@bl/shared';
import { ageAt, aged, awaits, trainingFor, courseOf, earlyBack, type Focus, FOCUS, FOCUSES, foretold, healing, INJURIES, makeWorld, playRound, pushOf, rate, startSeason, focusFor, TRAINERS, type Trained, trainerOf, TRAINING, turnYear } from '../src/index.ts';

const world = makeWorld(createRng('train'), 'train'), men = world.clubs.flatMap((c) => c.squad.map((p) => ({ c, p, age: ageAt(p, world.year) })));
const with_ = (q: number, focus: Trained['focus'] = {}, special: number[] = []): Trained => ({ teaches: { Keeper: q, Defence: q, Midfield: q, Attack: q }, youth: q, focus, special: new Set(special) });
const grown = (p: Player, age: number, t?: Trained, apps = 20) => aged(p, age + 1, apps, createRng(`g/${p.id}`), t && trainingFor(t, p, age)), avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

test('an ordinary coach without a focus changes nothing, a good one helps the young grow and the old last, and nobody passes his limit', () => {
  const young = men.filter((m) => m.age <= 22), old = men.filter((m) => m.age >= 31), by = (list: typeof men, q: number, sp = false) => avg(list.map((m) => grown(m.p, m.age, with_(q, {}, sp ? [m.p.id] : [])).ability - m.p.ability));
  for (const m of men.slice(0, 200)) assert.deepEqual(grown(m.p, m.age, with_(0.5)), grown(m.p, m.age));
  const y = [0, 0.5, 1].map((q) => by(young, q)), o = [0, 0.5, 1].map((q) => by(old, q)); console.log('young', y, 'special', by(young, 0.5, true), 'old', o, 'special', by(old, 0.5, true));
  assert.ok(y[0]! < y[1]! && y[1]! < y[2]! && y[2]! - y[0]! < 2 && o[0]! < o[2]! && by(young, 0.5, true) > y[1]!);
  for (const m of men) { const q = grown(m.p, m.age, with_(1, { attack: 'finishing', defence: 'line', keepers: 'reflexes', youth: 'body' }, [m.p.id])); for (const k of ATTRIBUTES) assert.ok(q.attributes[k] <= Math.max(m.p.attributes[k], m.p.limits[k]) + 0.06, `${k} of ${m.p.id}`); }
  // three years with the best and with the worst
  const three = (q: number) => avg(men.filter((m) => m.age <= 20).map((m) => { let p = m.p; for (let i = 0; i < 3; i++) p = aged(p, m.age + 1 + i, 20, createRng(`y/${p.id}/${i}`), trainingFor(with_(q), p, m.age + i)); return p.ability - m.p.ability; })); console.log('three years', three(0), three(0.5), three(1));
});
test('a focus moves growth and gives none', () => {
  for (const job of TRAINERS) for (const f of FOCUSES[job].filter((q) => q !== 'all')) {
    const his = men.filter((m) => trainerOf(m.p, m.age) === job && m.age <= 24), a = his.map((m) => ({ m, plain: grown(m.p, m.age), turned: grown(m.p, m.age, with_(0.5, { [job]: f })) }));
    const on = avg(a.flatMap((x) => FOCUS[f].on.map((k) => x.turned.attributes[k] - x.plain.attributes[k]))), all = avg(a.map((x) => x.turned.ability - x.plain.ability)), off = avg(a.flatMap((x) => ATTRIBUTES.filter((k) => !FOCUS[f].on.includes(k)).map((k) => x.turned.attributes[k] - x.plain.attributes[k])));
    console.log(job, f, his.length, 'in focus', on.toFixed(2), 'rest', off.toFixed(2), 'level', all.toFixed(2));
    assert.ok(on > 0.1 && off < 0 && Math.abs(all) < 0.12, `${job} ${f}`);
  }
  for (const m of men) assert.ok(TRAINERS.includes(trainerOf(m.p, m.age)));
  assert.equal(focusFor('high press', 'attack'), 'pressing'); for (const s of ['balanced', 'possession', 'counter-attack', 'high press', 'low block', 'gegenpress'] as const) for (const j of TRAINERS) assert.ok(FOCUSES[j].includes(focusFor(s, j) as Focus));
});
test('a good physio shortens injuries by about a quarter, and sees who is not ready', () => {
  const out = (q: number) => avg(Array.from({ length: 20000 }, (_, i) => { const r = createRng(`h/${i}`); let roll = r.next(); return healing((INJURIES.find(([, , s]) => (roll -= s) < 0) ?? INJURIES[0]!)[1], q, r.next()); })); const v = [0, 0.5, 1].map(out); console.log('matches out', v);
  assert.ok(v[0]! / v[1]! > 1.18 && v[0]! / v[1]! < 1.3 && v[2]! / v[1]! < 0.85 && v[2]! / v[1]! > 0.7); assert.equal(healing(8, 0.5, 0), 8); assert.equal(healing(1, 1, 0.9), 1);
  const right = (q: number) => avg(Array.from({ length: 5000 }, (_, i) => { const e = earlyBack(`${i}`, q); return +(e.wrong === e.waits); })); assert.ok(right(1) > 0.9 && right(0) < 0.55); console.log('physio right', right(0), right(0.5), right(1));
});
test('January: what a coach says is about what really comes in July, and a good one is right more often', () => {
  const seasons = [startSeason(world, 1, [1]), startSeason(world, 2, [1])] as never, t = with_(0.8, { attack: 'finishing' }, [world.clubs[0]!.squad[0]!.id]), club = world.clubs[0]!, turn = turnYear(world, seasons, [club.id], new Map([[club.id, t]]));
  for (const p of club.squad) { const g = turn.grew.get(p.id); if (g) assert.equal(Math.round((g[1] - g[0]) * 10), Math.round(awaits(world, club.id, p, 0, t) * 10)); }
  const real = men.map((m) => awaits(world, m.c.id, m.p, 20)), share = (q: number) => avg(real.map((v, i) => +(foretold(`k/${i}`, v, q) === courseOf(v)))); console.log('classes', [1, 0, -1].map((c) => avg(real.map((v) => +(courseOf(v) === c)))), 'right', share(0), share(0.5), share(1));
  assert.ok(share(1) > 0.8 && share(0.5) > 0.55 && share(0) < share(0.5) - 0.05);
  const youth = (y: number) => avg(Array.from({ length: 5 }, (_, i) => { const w = makeWorld(createRng(`youth${i}`), `youth${i}`), humans = w.clubs.filter((c) => c.division !== 3).map((c) => c.id), r = turnYear(w, [startSeason(w, 1, humans), startSeason(w, 2, humans)] as never, humans, new Map(humans.map((id) => [id, { ...with_(0.5), youth: y }]))), young = new Set(r.came.filter((c) => c.from === 'youth').map((c) => c.id)); return avg(r.world.clubs.flatMap((c) => c.squad).filter((p) => young.has(p.id)).map((p) => p.potential)); })); const u = [youth(0), youth(0.5), youth(1)]; console.log('youngsters could reach', u);
  assert.ok(u[2]! - u[0]! > 3 && u[2]! - u[0]! < 7);
});
test('an ordinary physio leaves a whole round as it was', () => {
  const run = (q?: number) => { const w = makeWorld(createRng('phys'), 'phys'); if (q !== undefined) w.physios = new Map(w.clubs.map((c) => [c.id, q])); const s = startSeason(w, 2); playRound(s); return [...s.players].filter(([, x]) => x.injured).map(([id, x]) => [id, x.injured, x.injury]); };
  assert.deepEqual(run(), run(0.5)); assert.ok(pushOf(trainingFor(with_(0.5), men[0]!.p, 25)).grows === 1 && rate(men[0]!.p.attributes, men[0]!.p.position) > 0 && TRAINING.men === 3);
});
test('a better academy: as many youngsters, better ones, and level 1 is as it always was', () => {
  const w = makeWorld(createRng('academy'), 'academy'), humans = w.clubs.filter((c) => c.division !== 3).map((c) => c.id), year = (academy?: number) => { const r = turnYear(w, [startSeason(w, 1, humans), startSeason(w, 2, humans)] as never, humans, new Map(humans.map((id) => [id, { ...with_(0.5), ...(academy && { academy }) }]))), ids = new Set(r.came.filter((c) => c.from === 'youth').map((c) => c.id)), all = r.world.clubs.flatMap((c) => c.squad).filter((p) => ids.has(p.id)).map((p) => p.potential); return { n: all.length, best: avg(all), top: all.filter((v) => v >= 78).length }; };
  const none = year(), one = year(1), five = year(5); console.log(one, five); assert.deepEqual(one, none); assert.equal(five.n, one.n); assert.ok(five.best - one.best > 3 && five.best - one.best < 6.5, `${five.best - one.best}`);
});
