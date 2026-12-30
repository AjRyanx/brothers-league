/** Watching from the stands: any match that is being played, and matches marked beforehand. Plan: Calendar and Weather (v1), section 4. */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { assistantSheet, choiceOf, makeWorld, openRound, playReady, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { Day } from '../src/day.ts';
import { serve } from '../src/http.ts';
import { Crew, Game } from '../src/index.ts';
import { LiveMatch } from '../src/live.ts';
import type { FixtureView, LiveNow } from '../src/protocol.ts';
import { Screen } from './screen.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-watch-')), pages = join(dir, 'pages'), crew = new Crew(3);
mkdirSync(pages); writeFileSync(join(pages, 'index.html'), '<p>x</p>');
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const league = (seed: string) => { const s = startSeason(makeWorld(createRng(seed), seed), 1), a = s.fixtures.find((f) => f.round === 1)!.home, sheet = assistantSheet(s, a), round = openRound(s, new Map([[a, choiceOf(s, a, sheet)]])); return { s, a, sheet, round, own: round.find((r) => r.home === a)!, others: round.filter((r) => r.home !== a) }; };
const all = { here: () => true, absent: () => false };

test('a match between AI clubs ends the same, watched or not', () => {
  for (const r of league('same').others.slice(0, 3)) {
    const l = new LiveMatch(r, 0, undefined, true); for (let i = 0; i < 400; i++) l.advance(0.05); l.finish();
    const at_once = playReady(r); assert.deepEqual(l.m.score, at_once.score); assert.equal(JSON.stringify(l.m.ev), JSON.stringify(at_once.ev));
  }
});
test('whoever comes later sees it from the minute it has reached, and both break and end together', () => {
  for (const from of [60, 200, 260, 400]) {
    const { a, sheet, own, others, s } = league('later'), live = new LiveMatch(own, 0, sheet, true), day = new Day([{ id: 1, name: 'Dan', club: a, side: 0, live }], all, (id) => s.clubs.get(id)!.name);
    let t = 0; const run = (until: () => boolean) => { while (!until()) { day.advance(0.05); t += 0.05; assert.ok(t < 1000); } };
    run(() => t >= from); const other = new LiveMatch(others[0]!, 0, undefined, true); other.beside(live); day.join(other);
    assert.equal(other.phase, live.phase); assert.equal(other.half, live.half); assert.ok(Math.abs(other.minute - live.minute) <= 1, `${other.minute} and ${live.minute}`); assert.equal(other.replay, undefined);
    // a goal in the last minutes of a half is celebrated and shown again before that match gets there
    const late = (minute: number) => [live, other].some((l) => l.m.ev.some((e) => e.k === 'goal' && e.m >= minute && e.m < minute + 7));
    // a manager's timeout stops it as well
    if (live.phase === 'play') { assert.equal(day.timeout(1), undefined); assert.equal(other.phase, 'timeout'); day.resume(1); assert.equal(other.phase, 'play'); }
    if (from < 240) { run(() => live.phase === 'half-time' || other.phase === 'half-time'); const w = t; run(() => live.phase === 'half-time' && other.phase === 'half-time'); assert.ok(t - w < (late(41) ? 60 : 5), `${t - w} s apart`); }
    run(() => live.over || other.over); const w = t; run(() => day.over); /* one league in twelve is about 16 s apart, with chances in both matches at the end: the same before and after the duels were rebuilt */ assert.ok(t - w < (late(88) ? 60 : 20), `${t - w} s apart`);
    assert.deepEqual(other.m.score, playReady(others[0]!).score);
  }
});
test('one that kicked off earlier is watched at its own minute, with its own break', () => {
  const { a, sheet, own, others, s } = league('earlier'), live = new LiveMatch(own, 0, sheet, true), day = new Day([{ id: 1, name: 'Dan', club: a, side: 0, live }], all, (id) => s.clubs.get(id)!.name);
  const other = new LiveMatch(others[0]!, 0, undefined, true), rest = new LiveMatch(others[1]!, 0, undefined, true); other.enter(30, 1); rest.enter(45, 1, 10); day.join(other, true); day.join(rest, true);
  assert.equal(other.minute, 30); assert.equal(rest.phase, 'half-time'); const seen = new Set<string>();
  for (let t = 0; !day.over && t < 500; t += 0.05) { day.advance(0.05); seen.add(`${live.phase}/${other.phase}`); if (t > 11 && t < 11.1) assert.equal(rest.phase, 'play'); }
  assert.ok(seen.has('play/half-time')); assert.ok(seen.has('half-time/play')); assert.ok(seen.has('play/full time')); assert.ok(other.over && rest.over); assert.deepEqual(other.m.score, playReady(others[0]!).score);
});

const start = { name: 'Alone', manager: 'Dan', seed: 'seven', club: 10, g: 'm' as const, face: 1 }, order = (f: { date: string; time: string }) => `${f.date} ${f.time}`;
test('alone: time stops at a match you marked, you watch it, and its result counts', async () => {
  const g = new Game(join(dir, 'alone'), crew), news: string[] = []; g.second = 10; g.walk = 0; g.waits = false; g.tell = (n) => { news.push(n.type); };
  await g.run('new', start); await g.run('scouts', { stops: false }); const own = (await g.run('home', undefined)).next!, round = await g.run('fixtures', { round: 1 }), ai = round.filter((f) => f.home !== own.home), early = ai.filter((f) => order(f) < order(own)).sort((a, b) => order(a).localeCompare(order(b)))[0]!;
  const mark = (f: FixtureView, on = true) => g.run('mark', { round: f.round, home: f.home, on });
  await assert.rejects(mark(own), /your own match/); await assert.rejects(g.run('mark', { round: 1, home: 999, on: true }), /does not exist/); const same = ai.find((f) => order(f) === order(own)); if (same) await assert.rejects(mark(same), /at that time yourself/);
  await mark(early); const day = (await g.run('calendar', { month: early.date.slice(0, 7) })).find((d) => d.date === early.date)!; assert.deepEqual(day.marked!.map((f) => f.home), [early.home]); assert.ok(day.games! >= 1);
  assert.equal((await g.run('fixtures', { date: early.date })).filter((f) => f.marked).length, 1);
  // the mark is in the save
  const [{ file }] = (await g.run('saves', undefined)) as unknown as [{ file: string }]; await g.run('close', undefined); await g.run('open', { file }); assert.equal((await g.run('home', undefined)).watch!.home, early.home); assert.equal((await g.run('home', undefined)).kickoff, false);
  const days = await g.run('continue', undefined); assert.equal(days.at(-1)!.date, early.date); let h = await g.run('home', undefined); assert.equal(h.kickoff, true); assert.equal(order({ date: h.date, time: early.time }), order(early)); await assert.rejects(g.run('continue', undefined), /want to watch/);
  // from the stands: the clock is his, the teams are not
  const s = await g.run('kickoff', undefined); assert.deepEqual([s.home, s.watching, s.may], [early.home, true, 'clock']); h = await g.run('home', undefined); assert.equal(h.live, true); await assert.rejects(g.run('live.timeout', undefined), /You are watching/); await assert.rejects(g.run('continue', undefined), /being played/);
  assert.equal(g.catchUp()!.sheet, undefined); await g.run('live.speed', { speed: 4 }); assert.equal(g.catchUp()!.speed, 4);
  const score = await new Promise<[number, number]>((done) => { const was = g.tell; let last: LiveNow | undefined; g.tell = (n, to) => { was(n, to); if (n.type === 'live') last = n.now; if (n.type === 'ended') done(last!.score); }; void g.run('live.skip', undefined); });
  assert.deepEqual((await g.run('fixtures', { round: 1, club: early.home }))[0]!.score, score); await assert.rejects(mark(early), /has been played/);
  // then his own, as ever; and one he leaves early is over at once
  h = await g.run('home', undefined); assert.equal(h.live, false); assert.equal(h.watch, undefined); assert.equal(h.next!.home, own.home); assert.equal(h.last, undefined);
  await g.run('quick', undefined); const next = (await g.run('home', undefined)).next!, later = (await g.run('fixtures', { round: 2 })).filter((f) => f.home !== next.home && order(f) < order(next)).sort((a, b) => order(a).localeCompare(order(b)))[0];
  if (later) { await mark(later); const l = await g.run('kickoff', undefined); assert.equal(l.home, later.home); await g.run('live.leave', undefined); for (let i = 0; i < 400 && !(await g.run('fixtures', { round: 2, club: later.home }))[0]!.score; i++) await new Promise((r) => setTimeout(r, 10)); assert.ok((await g.run('fixtures', { round: 2, club: later.home }))[0]!.score); }
  assert.equal(news.includes('problem'), false); await g.run('close', undefined);
});

test('together: everybody hears what is played, watches what he likes, and only those who play decide', async () => {
  const game = Object.assign(new Game(join(dir, 'together'), crew), { summer: false }), trouble: string[] = [], site = await serve(game, pages, 0, { log: (_, m, d) => { trouble.push(`${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']); game.second = 40; game.walk = 0;
  site.room.dressing = false;
  // Dan plays on Saturday at 14:00, Sam at 20:00 and Leo on Sunday
  const host = await Screen.at(`http://127.0.0.1:${site.port}`), l = (await host.ask('host.new', { title: 'Brothers', seed: 'seven 37', name: 'Dan', g: 'm', face: 1, pin: '1111', club: 10 })).lobby!; await host.ask('host.keep', { name: 'Sam', club: 9 }); await host.ask('host.keep', { name: 'Leo', club: 7 }); await host.ask('host.start');
  const enter = async (id: number, pin: string) => { const s = await Screen.at(l.addresses![0]!); await s.ask('join.code', { code: l.code! }); await s.ask('join.sign', { id, pin }); return s; }, sam = await enter(2, '2222'), leo = await enter(3, '3333');
  const now = (s: Screen) => s.said.filter((x) => x.type === 'live').at(-1)?.now, calls = (s: Screen, type: string) => s.said.filter((x) => x.type === type).length, list = (s: Screen) => (s.said.filter((x) => x.type === 'matches').at(-1) as unknown as { matches: { home: number; managers: number[]; watching: number[]; over: boolean }[] } | undefined)?.matches;
  const own = (await host.ask('home')).next!, weekend = await host.ask('fixtures', { round: 1 }), clubs = [10, 9, 7], sams = weekend.find((f) => f.home === 9 || f.away === 9)!.home, ai = weekend.filter((f) => !clubs.includes(f.home) && !clubs.includes(f.away)), at3 = ai.find((f) => f.date === own.date && f.time === '15:00')!;
  await assert.rejects(sam.ask('mark', { round: 1, home: own.home, on: true }), /A brother plays/); await sam.ask('mark', { round: 1, home: at3.home, on: true }); assert.equal((await host.ask('fixtures', { round: 1 })).some((f) => f.marked), false, 'his marks are his own');
  await assert.rejects(sam.ask('live.watch', { home: own.home }), /No match/);
  for (const s of [host, sam, leo]) await s.ask('ready', { on: true });
  // Dan's match. Leo goes to see it: he hears nothing secret and decides nothing.
  await host.until(() => calls(host, 'kickoff') === 1); const mine = await host.ask('live'); assert.equal(mine.may, 'all'); await leo.until(() => list(leo)?.length); assert.deepEqual([list(leo)![0]!.home, list(leo)![0]!.managers], [own.home, [1]]); assert.equal(calls(leo, 'kickoff'), 0);
  assert.equal((await leo.ask('home')).matches[0]!.home, own.home, 'also for a page that has just been loaded');
  await leo.ask('live.watch', { home: own.home }); await leo.until(() => calls(leo, 'kickoff') === 1); const seat = await leo.ask('live'); assert.deepEqual([seat.home, seat.watching, seat.may], [own.home, true, 'nothing']); await leo.until(() => now(leo)?.home === own.home);
  assert.deepEqual([now(leo)!.sheet, now(leo)!.timeouts, now(leo)!.on.some((p) => p.energy > 0), now(leo)!.shared!.here], [undefined, 0, false, [1]]); await host.until(() => list(host)![0]!.watching.includes(3));
  for (const x of [leo.ask('live.speed', { speed: 1 }), leo.ask('live.skip'), leo.ask('live.resume'), leo.ask('live.vote', { yes: true })]) await assert.rejects(x, /Only those who play/); await assert.rejects(leo.ask('live.timeout'), /You are watching/); await assert.rejects(leo.ask('live.sub', { off: 1, on: 2 }), /You are watching/); await assert.rejects(leo.ask('ready', { on: true }), /being played/);
  // Dan needs nobody's yes, also with somebody in the stands
  await host.ask('live.speed', { speed: 2 }); await leo.until(() => now(leo)!.speed === 2);
  // Leo has seen enough. Dan looks at another match of that hour and goes back to his own.
  await leo.ask('live.leave'); assert.equal((await leo.ask('home')).live, false); await assert.rejects(leo.ask('live'), /No match/); await assert.rejects(host.ask('live.leave'), /Your own match/); await assert.rejects(leo.ask('live.watch', { home: sams }), /not being played now/);
  const beside = list(host)!.find((m) => m.home !== own.home && !m.over); if (beside) { await host.ask('live.watch', { home: beside.home }); const o = await host.ask('live'); assert.deepEqual([o.home, o.watching, o.may], [beside.home, true, 'all']); await host.until(() => now(host)?.home === beside.home); assert.equal(now(host)!.sheet, undefined); await host.ask('live.watch', { home: own.home }); assert.equal((await host.ask('live')).watching, undefined); }
  await host.ask('live.skip'); await host.until(() => calls(host, 'over') === 1); assert.equal(calls(leo, 'ended'), 0);
  // three o'clock: nobody plays, but Sam marked a match. Leo joins him, and the two decide together.
  await sam.until(() => calls(sam, 'kickoff') === 1); const his = await sam.ask('live'); assert.deepEqual([his.home, his.may, his.time], [at3.home, 'clock', '15:00']); await leo.until(() => list(leo)?.[0]?.home === at3.home); assert.deepEqual([list(leo)![0]!.managers, list(leo)![0]!.watching], [[], [2]]);
  const another = list(leo)!.find((m) => m.home !== at3.home && !m.over)!; await leo.ask('live.watch', { home: another.home }); assert.equal((await leo.ask('live')).may, 'clock'); await leo.until(() => now(leo)?.home === another.home);
  await sam.ask('live.skip'); await leo.until(() => now(leo)?.shared?.vote); await leo.ask('live.vote', { yes: true }); for (const s of [sam, leo]) await s.until(() => calls(s, 'ended') === 1);
  // Sam's own match in the evening, with nobody watching, and then Leo's
  await sam.until(() => calls(sam, 'kickoff') === 2); assert.equal((await sam.ask('live')).may, 'all'); await sam.ask('live.skip'); await sam.until(() => calls(sam, 'over') === 1); const n = calls(leo, 'kickoff'); await leo.until(() => calls(leo, 'kickoff') > n || (now(leo)?.shared?.here[0] === 3)); await leo.ask('live'); await leo.ask('live.skip'); await leo.until(() => calls(leo, 'over') === 1);
  await host.until(() => !host.lobby!.playing); assert.equal((await host.ask('home')).round, 1); assert.deepEqual(list(host), []); assert.deepEqual((await host.ask('home')).matches, []);
  assert.ok((await host.ask('fixtures', { round: 1 })).every((f) => f.score)); assert.deepEqual(trouble, []); await site.close();
});
