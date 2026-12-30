/** Together, time stops at a kick-off until the teams of those who play are in */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { serve } from '../src/http.ts';
import { Crew, Game } from '../src/index.ts';
import type { FixtureView } from '../src/protocol.ts';
import { pair } from './pair.ts';
import { Screen } from './screen.ts';

/** Dan's match begins before Sam's */
const apart = (a: FixtureView, b: FixtureView): boolean => a.date < b.date || (a.date === b.date && a.time < b.time);
test('the match waits for the team, for nobody else, and not for ever', { timeout: 240_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-dress-')), pages = join(dir, 'pages'), crew = new Crew(2), trouble: string[] = []; mkdirSync(pages); writeFileSync(join(pages, 'index.html'), '');
  const game = Object.assign(new Game(join(dir, 's'), crew), { summer: false, second: 40, walk: 0 }), site = await serve(game, pages, 0, { log: (_, m, d) => { trouble.push(`${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']);
  try {
    const file = await pair(game, apart, 10, 14), host = await Screen.at(`http://127.0.0.1:${site.port}`), l = (await host.ask('host.open', { file })).lobby!;
    const sam = await Screen.at(l.addresses![0]!); await sam.ask('join.code', { code: l.code! }); await sam.ask('join.sign', { id: 2, pin: '2222' });
    const calls = (s: Screen) => s.said.filter((x) => x.type === 'kickoff').length, inside = (id: number) => host.until(() => (host.lobby?.dressing?.ids.includes(id) ? host.lobby : undefined));
    await host.ask('ready', { on: true }); await sam.ask('ready', { on: true });
    let v = await inside(1); assert.deepEqual(v.dressing, { ids: [1], in: [] }); assert.equal(v.playing, false); assert.ok(v.left! > 100 && v.left! <= 180); assert.equal(v.people[0]!.state, 'choosing', 'that he was ready before says nothing now');
    const h = await host.ask('home'); assert.equal(h.kickoff, true); assert.equal(h.next!.date, h.date); assert.equal((await sam.ask('home')).kickoff, false); assert.equal(calls(host), 0);
    // the other one cannot start it, and nobody can move time on
    await assert.rejects(sam.ask('ready', { on: true }), /being played/); await assert.rejects(host.ask('continue'), /everybody is ready/); await assert.rejects(host.ask('kickoff'), /Press Ready/);
    // a change made in the room is in the match
    const { sheet } = await host.ask('team'), captain = sheet.captain === 3 ? 4 : 3; await host.ask('team.save', { sheet: { ...sheet, captain } }); await host.ask('host.more'); assert.ok((await host.until(() => (host.lobby!.left! > 180 ? host.lobby : undefined))).left! <= 240);
    await host.ask('ready', { on: true }); await host.until(() => calls(host) || undefined); const live = await host.ask('live'); assert.equal(live.cards![live.side]!.captain, sheet.xi[captain]); assert.equal(calls(sam), 0); assert.equal(host.lobby!.dressing, undefined);
    await host.ask('live.leave').catch(() => undefined); await host.ask('away', { on: true });
    // Dan's match is played out without him, and then it is Sam's turn: he is called when his own team is in, not before
    const asked = (): boolean => !!host.lobby?.dressing?.ids.includes(2);
    for (const end = Date.now() + 150_000; !asked();) { assert.ok(Date.now() < end, `Sam is never asked: ${JSON.stringify([host.lobby, (await host.ask('live').catch(String))]).slice(0, 700)}`); await new Promise((r) => setTimeout(r, 100)); }
    assert.equal(calls(sam), 0); await sam.ask('ready', { on: true }); await sam.until(() => calls(sam) || undefined);
    assert.deepEqual(trouble, []);
  } finally { await site.close(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
});
test('whoever leaves the room is not waited for, the clock runs out, and the host may start', { timeout: 240_000 }, async () => {
  for (const how of ['away', 'time', 'host', 'stop'] as const) {
    const dir = mkdtempSync(join(tmpdir(), 'bl-dress-')), pages = join(dir, 'pages'), crew = new Crew(2), trouble: string[] = []; mkdirSync(pages); writeFileSync(join(pages, 'index.html'), '');
    const game = Object.assign(new Game(join(dir, 's'), crew), { summer: false, second: 40, walk: 0 }), site = await serve(game, pages, 0, { log: (_, m, d) => { trouble.push(`${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']);
    try {
      const host = await Screen.at(`http://127.0.0.1:${site.port}`); const file = await pair(game, apart, 10, 14);
      if (how === 'time') site.room.second = 8;
      await host.ask('host.open', { file }); await host.ask('ready', { on: true }); await host.until(() => host.lobby?.dressing);
      const done = () => host.until(() => (host.lobby && !host.lobby.dressing && host.lobby.playing) || undefined), called = () => host.until(() => host.said.some((x) => x.type === 'kickoff') || undefined);
      if (how === 'away') { await host.ask('away', { on: true }); await done(); }
      if (how === 'time') await called();
      if (how === 'host') { await host.ask('host.go'); await called(); }
      if (how === 'stop') { await host.ask('host.stop'); assert.equal((await host.ask('hello', {})).lobby, undefined); }
      assert.deepEqual(trouble, [], how);
    } finally { await site.close(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
  }
});
