/** Three plans, quick calls and rules in a match: they work for each brother alone, come back after a break, and run for somebody who is away */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { assistantSheet, choiceOf, makeWorld, noPlans, openRound, type Plans, type Ready, type Sheet, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { serve } from '../src/http.ts';
import { Crew, Game } from '../src/index.ts';
import { LiveMatch } from '../src/live.ts';
import { recordOf } from '../src/working.ts';
import { Screen } from './screen.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-plans-')), crew = new Crew(2), open: { close(): Promise<void> }[] = [];
after(async () => { for (const s of open) await s.close().catch(() => undefined); await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const world = startSeason(makeWorld(createRng('plans'), 'plans'), 1, [10]), first = assistantSheet(world, 10), other: Sheet = { ...assistantSheet(world, 10, { form: '4-4-2', formIn: '4-4-2', base: '4-4-2' }, first.style, first.plan), captain: 3 };
const ready = (openRound(world, new Map([[10, choiceOf(world, 10, first)]])) as Ready[]).find((r) => r.home === 10 || r.away === 10)!, side = ready.home === 10 ? 0 : 1, foe = side ? 0 : 1, plans = (rules: Plans['rules'] = []): Plans => ({ ...noPlans(), names: { B: 'Chase it' }, others: { B: other }, rules });
const match = (n: number, p: Plans) => { const g = new LiveMatch({ ...ready, seed: ready.seed + n }, side, undefined); g.join(side, first, p); return g; }, run = (g: LiveMatch, s: number) => { for (let i = 0; i < s; i++) { g.advance(1); if (g.phase === 'play' && g.replay) g.resume(); } };

test('a call and another plan: the plan comes back untouched, and nobody else hears of it', () => {
  const g = match(0, plans()); run(g, 5); const was = JSON.stringify(g.now(0, side).sheet), tac = () => g.told(side).tac.at(-1)!;
  assert.equal(g.call('win', side), undefined); assert.equal(tac().line, 2); assert.equal(tac().press, 2); assert.equal(JSON.stringify(g.now(0, side).sheet), was); assert.equal(g.now(0, side).plans!.call, 'win');
  // his hand on something the call holds
  const x = g.sheets[side]!; g.plan({ ...x, plan: { ...x.plan, line: 0 } }, side); assert.equal(tac().line, 0); assert.equal(tac().press, 2);
  assert.equal(g.call(undefined, side), undefined); assert.equal(tac().press, first.plan.press); assert.equal(tac().line, 0);
  g.call('out', side); const eleven = g.m.team(side).map((p) => p.q.id!).sort(); assert.equal(g.use('B', side), undefined); const now = g.now(0, side);
  assert.equal(now.plans!.on, 'B'); assert.equal(now.plans!.call, undefined); assert.equal(now.sheet!.form, '4-4-2'); assert.deepEqual(g.m.team(side).map((p) => p.q.id!).sort(), eleven); assert.deepEqual(now.sheet!.xi, g.m.team(side).map((p) => p.q.id!)); assert.match(g.use('C', side)!, /empty/);
  // back to the first one, with what he changed in it by hand
  g.use('A', side); assert.equal(g.sheets[side]!.plan.line, 0); assert.equal(g.sheets[side]!.form, first.form);
  for (const who of [foe, null] as const) { const n = JSON.stringify(g.now(0, who)); assert.equal('plans' in g.now(0, who), false); assert.equal(/Chase it|"call"|See it out|Win it back/.test(n), false); }
  g.use('B', side); g.finish(); const w = g.working(side, []); assert.ok(new Set(w.rows.map((r) => r.plan)).size > 1 || w.rows.length < 2); assert.equal(w.names?.B ?? 'Chase it', 'Chase it');
  const sum = recordOf([{ working: w }] as never); for (const r of sum) assert.equal(r.tries, w.rows.filter((q) => q.key === r.key).reduce((a, q) => a + q.tries, 0));
});
test('a rule works once when its case has come, never before, and stops when he changes the plan himself', () => {
  let came = 0, not = 0;
  // until he has lost one and not lost another
  for (let n = 0; n < 40 && (n < 8 || !came || !not); n++) {
    const g = match(n, plans([{ when: 'losing', after: 60, use: 'B' }])); g.finish(); const c = g.changes[side].filter((q) => /by your rule/.test(q.what)); assert.ok(c.length <= 1);
    if (c.length) { came++; assert.ok(c[0]!.minute >= 60); assert.match(c[0]!.what, /Chase it/); } else not++;
  }
  assert.ok(came && not, `${came} came, ${not} did not`);
  for (let n = 0; n < 8; n++) { const g = match(n, plans([{ when: 'losing', after: 1, use: 'B' }])); run(g, 3); g.use('B', side); g.use('A', side); g.finish(); assert.equal(g.changes[side].some((q) => /by your rule/.test(q.what)), false); }
});
test('two brothers in one match, one of them away: each has his own plans, and the rules of the one who is away still count', () => {
  const theirs = assistantSheet(world, foe ? ready.away : ready.home), b: Sheet = { ...theirs, style: theirs.style, plan: { ...theirs.plan, ment: 1 } }; let away = 0;
  for (let n = 0; n < 6; n++) {
    const g = new LiveMatch({ ...ready, seed: ready.seed + n }, side, undefined, true); g.join(side, first, plans()); g.join(foe, theirs, { ...noPlans(), names: { B: 'All in' }, others: { B: b }, rules: [{ when: 'losing', after: 30, use: 'B' }, { when: 'drawing', after: 60, use: 'B' }] }); g.assist[foe] = true; g.finish();
    const him = g.changes[foe].filter((q) => /All in, by your rule/.test(q.what)); away += him.length; assert.ok(him.length <= 1); assert.equal(g.changes[side].length, 0); assert.equal(g.now(0, side).plans!.on, 'A'); assert.equal(g.now(0, foe).plans!.on, him.length ? 'B' : 'A'); assert.equal(/All in/.test(JSON.stringify(g.now(0, side))), false);
  }
  assert.ok(away >= 2, `${away}`);
});
test('plans of two brothers: kept in the save, secret, and there again after a break', async () => {
  const pages = join(dir, 'pages'); mkdirSync(pages); writeFileSync(join(pages, 'index.html'), '<p>x</p>');
  const game = Object.assign(new Game(join(dir, 'saves'), crew), { summer: false }), site = await serve(game, pages, 0, { log: () => undefined }, () => ['127.0.0.1']); open.push(site);
  site.room.dressing = false;
  const url = `http://127.0.0.1:${site.port}`, host = await Screen.at(url), { lobby } = await host.ask('host.new', { title: 'Brothers', seed: 'seven 33', name: 'Dan', g: 'm', face: 1, pin: '1111', club: 10 });
  await host.ask('host.keep', { name: 'Sam', club: 9 }); await host.ask('host.start');
  const enter = async () => { const s = await Screen.at(lobby!.addresses![0]!); await s.ask('join.code', { code: lobby!.code! }); await s.ask('join.sign', { id: 2, pin: '2222' }); return s; }, sam = await enter();
  const b = await sam.ask('team', { plan: 'B' }); assert.equal(b.copy, true); assert.deepEqual([b.plan, b.starts], ['B', 'A']);
  await assert.rejects(sam.ask('plan.rules', { rules: [{ when: 'losing', after: 60, use: 'B' }] }), /empty/);
  await sam.ask('team.save', { sheet: { ...b.sheet, plan: { ...b.sheet.plan, ment: 1 } }, plan: 'B' }); await sam.ask('plan.name', { plan: 'B', name: 'Everybody up' });
  await sam.ask('plan.rules', { rules: [{ when: 'losing', after: 60, use: 'B' }] });
  assert.equal(/Everybody up/.test(JSON.stringify([await host.ask('team', {}), await host.ask('home')])), false, 'secret');
  const again = await (await enter()).ask('team', {}); assert.equal(again.plans[1]!.name, 'Everybody up'); assert.equal(again.rules.length, 1); assert.equal(again.sheet.plan.ment, b.sheet.plan.ment);
  const started = await sam.ask('plan.start', { plan: 'B' }); assert.deepEqual([started.starts, started.sheet.plan.ment], ['B', 1]); assert.ok(started.plans[0]!.shape); await sam.ask('plan.start', { plan: 'A' });
  assert.deepEqual(await sam.ask('season.ideas'), []);
});
