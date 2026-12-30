/** Before the clock starts: what is told, what may be done, and when it ends */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { assistantSheet, choiceOf, makeWorld, openRound, type Ready, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { DAY, Day } from '../src/day.ts';
import { serve } from '../src/http.ts';
import { Crew, Game } from '../src/index.ts';
import { LIVE, LiveMatch } from '../src/live.ts';
import type { LiveNow, LivePlayer, LiveStart } from '../src/protocol.ts';
import { Screen } from './screen.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-walk-')), crew = new Crew(2); after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const s = startSeason(makeWorld(createRng('walk'), 'walk'), 1, [10]), sheet = assistantSheet(s, 10), ready = openRound(s, new Map([[10, choiceOf(s, 10, sheet)]])).find((r) => r.home === 10 || r.away === 10) as Ready, side = ready.home === 10 ? 0 : 1;

test('it lasts its time, or ends at once, and the match is the same as without it', () => {
  const plain = new LiveMatch(ready, side, sheet); plain.finish();
  for (const skip of [false, true]) {
    const g = new LiveMatch(ready, side, sheet); g.comesOut(); let t = 0;
    assert.equal(g.phase, 'walk-out'); assert.equal(g.now(0, side).walk, -LIVE.lead);
    if (skip) g.resume(); else for (; g.phase === 'walk-out'; t += 0.05) { assert.equal(g.head, 0, 'the clock stands'); assert.equal(g.now(0, side).minute, plain.now(0, side).minute && g.now(0, side).minute); g.advance(0.05); }
    if (!skip) assert.ok(Math.abs(t - LIVE.walkOut) < 0.2, `${t}`);
    assert.equal(g.phase, 'play'); assert.equal(g.now(0, side).walk, undefined); g.comesOut(); g.finish();
    assert.deepEqual([g.now(0, side).score, g.now(0, side).stats], [plain.now(0, side).score, plain.now(0, side).stats]);
  }
  const g = new LiveMatch(ready, side, sheet); g.comesOut(); g.finish(); assert.equal(g.phase, 'full time', 'straight to the end from here too');
  const late = new LiveMatch(ready, side, sheet); late.advance(1); late.comesOut(); assert.equal(late.phase, 'play', 'only before the first kick-off');
});
test('on one clock it ends when everybody who is there has seen enough', () => {
  const make = (here: number[]) => {
    const a = new LiveMatch(ready, side, sheet, true), other = side ? 0 : 1; a.join(other, assistantSheet(s, side ? ready.home : ready.away)); const l = new Set(here);
    const day = new Day([{ id: 1, name: 'Dan', club: 10, side, live: a }, { id: 2, name: 'Sam', club: 11, side: other, live: a }], { here: (id) => l.has(id), absent: (id) => !l.has(id) }, () => 'x'); day.comesOut(LIVE.walkOut); return { a, day };
  };
  const both = make([1, 2]); both.day.resume(1); both.day.advance(0.05); assert.equal(both.a.phase, 'walk-out'); assert.deepEqual(both.day.view(1).people.map((p) => p.ready), [true, false]);
  both.day.resume(2); both.day.advance(0.05); assert.equal(both.a.phase, 'play'); assert.ok(both.day.view(1).people.every((p) => !p.ready), 'nobody is ready for the second half yet');
  const one = make([1]); one.day.resume(1); one.day.advance(0.05); assert.equal(one.a.phase, 'play', 'nobody waits for somebody who is not there');
  const slow = make([1, 2]); let t = 0; slow.day.drawn(1); slow.day.drawn(2); slow.day.resume(1); while (slow.a.phase === 'walk-out' && t < 60) { slow.day.advance(0.05); t += 0.05; } assert.ok(Math.abs(t - LIVE.walkOut) < 0.2, `${t}`);
});
test('they set off when every screen is there, and wait for a slow one, but not for long', () => {
  const other = side ? 0 : 1, make = (l: Set<number>) => { const a = new LiveMatch(ready, side, sheet, true); a.join(other, assistantSheet(s, side ? ready.home : ready.away)); const day = new Day([{ id: 1, name: 'Dan', club: 10, side, live: a }, { id: 2, name: 'Sam', club: 11, side: other, live: a }], { here: (id) => l.has(id), absent: (id) => !l.has(id) }, () => 'x'); day.comesOut(LIVE.walkOut); return { a, day, walk: () => a.now(0, side).walk!, run: (n: number) => { for (let i = 0; i < n * 20; i++) day.advance(0.05); } }; };
  const x = make(new Set([1, 2])); x.day.drawn(1); x.run(5); assert.equal(x.walk(), -LIVE.lead, 'Sam is still loading'); x.day.drawn(2); x.run(3); assert.ok(Math.abs(x.walk() - (3 - LIVE.lead)) < 0.1);
  const y = make(new Set([1, 2])); y.day.drawn(1); y.run(DAY.hold + 2); assert.ok(Math.abs(y.walk() - (2 - LIVE.lead)) < 0.2, 'not longer than that');
  const z = make(new Set([1])); z.day.drawn(1); z.run(2); assert.ok(Math.abs(z.walk() - (2 - LIVE.lead)) < 0.1, 'nobody waits for a screen that is not there');
});
test('somebody who is lost on the way out is not waited for, and one more match joins at the same moment', () => {
  const other = side ? 0 : 1, a = new LiveMatch(ready, side, sheet, true), here = new Set([1, 2]); a.join(other, assistantSheet(s, side ? ready.home : ready.away));
  const day = new Day([{ id: 1, name: 'Dan', club: 10, side, live: a }, { id: 2, name: 'Sam', club: 11, side: other, live: a }], { here: (id) => here.has(id), absent: () => false }, () => 'x'); day.comesOut(LIVE.walkOut);
  for (let i = 0; i < 100; i++) day.advance(0.05);
  // from the stands: another match of this hour is just as far
  const b = new LiveMatch(ready, 0, undefined, true); b.beside(day.lead!); day.join(b); day.advance(0.05); assert.equal(b.phase, 'walk-out'); assert.equal(b.now(0, 0).walk, a.now(0, side).walk);
  day.resume(1); day.advance(0.05); assert.equal(a.phase, 'walk-out'); here.delete(2); let gone2 = 0; while (a.phase === 'walk-out' && gone2 < 20) { day.advance(0.05); gone2 += 0.05; } assert.ok(Math.abs(gone2 - DAY.grace) < 0.2, `a moment to come back, not more: ${gone2}`); assert.equal(b.phase, 'play', 'both clocks start together');
  // nobody at all is there: it lasts its time, and somebody who comes back finds it going on
  const c = new LiveMatch(ready, side, sheet, true), gone = new Day([{ id: 1, name: 'Dan', club: 10, side, live: c }], { here: () => false, absent: () => false }, () => 'x'); gone.comesOut(LIVE.walkOut); let t = 0; while (c.phase === 'walk-out' && t < 60) { gone.advance(0.05); t += 0.05; } assert.ok(Math.abs(t - LIVE.walkOut) < 0.2, `${t}`);
});
test('the cards say who plays where and nothing of the plan, and nobody changes anything before the clock starts', async () => {
  const pages = join(dir, 'pages'); mkdirSync(pages); writeFileSync(join(pages, 'index.html'), 'x');
  const game = Object.assign(new Game(join(dir, 'duel'), crew), { summer: false }), trouble: string[] = [], site = await serve(game, pages, 0, { log: (_, m, d) => { trouble.push(`${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']); after(() => site.close().catch(() => undefined));
  site.room.dressing = false;
  // in this world the clubs 10 and 9 meet on the first day
  const dan = await Screen.at(`http://127.0.0.1:${site.port}`), l = (await dan.ask('host.new', { title: 'B', seed: 'seven 33', name: 'Dan', g: 'm', face: 1, pin: '1111', club: 10 })).lobby!, sam = await Screen.at(l.addresses![0]!); await sam.ask('join.code', { code: l.code! }); await sam.ask('join.new', { name: 'Sam', g: 'm', face: 2, pin: '2222', club: 9 }); await dan.ask('host.start');
  const now = (p: Screen) => p.said.filter((x) => x.type === 'live').at(-1)?.now as LiveNow | undefined;
  await dan.ask('host.go'); for (const p of [dan, sam]) await p.until(() => p.said.some((x) => x.type === 'kickoff')); const lives = await Promise.all([dan, sam].map((p) => p.ask('live'))) as LiveStart[];
  for (const live of lives) {
    assert.deepEqual(live.met, []); assert.deepEqual(live.cards!.map((c) => c.manager?.name).sort(), ['Dan', 'Sam']);
    live.cards!.forEach((c, t) => { assert.deepEqual(Object.keys(c).sort(), ['base', 'captain', 'division', 'form', 'manager', 'place'], 'nothing else is told'); assert.deepEqual(Object.keys(c.manager!).sort(), ['g', 'id', 'look', 'name']); assert.ok(live.players[t]!.some((p) => p.id === c.captain)); assert.ok(c.place >= 1 && c.place <= 20); });
    assert.equal(/"(style|plan|formIn|press|mentality)"/.test(JSON.stringify(live, (k, v) => (k === 'players' || k === 'bench' ? (v as LivePlayer[][]).map((t) => t.map(({ style: _, ...p }) => p)) : v))), false, 'a man may be known for his playstyle, a team’s style is a secret');
  }
  for (const p of [dan, sam]) await p.until(() => now(p)?.phase === 'walk-out');
  const own = now(dan)!.sheet!, off = own.xi[8]!, on = own.bench.at(-1)!;
  await Promise.all([dan.ask('live.plan', { sheet: { ...own, plan: { ...own.plan, press: 2 } } }), dan.ask('live.sub', { off, on }), dan.ask('live.swap', { a: own.xi[2]!, b: own.xi[3]! })].map((x) => assert.rejects(x, /has not begun/))); await assert.rejects(dan.ask('live.timeout'));
  await dan.ask('live.resume'); await sam.until(() => now(sam)!.shared!.people.find((p) => p.name === 'Dan')!.ready); assert.equal(now(sam)!.phase, 'walk-out'); await sam.ask('live.resume'); await dan.until(() => now(dan)!.phase === 'play'); assert.equal(now(dan)!.walk, undefined);
  await dan.ask('live.sub', { off, on }); assert.deepEqual(trouble, []); await site.close();
});
