import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { get } from 'node:http';
import { WebSocket } from 'ws';
import { serve } from '../src/http.ts';
import { FRAME } from '../src/protocol.ts';
import { Crew, Game, loadState, openSave, Refused } from '../src/index.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-game-')), crew = new Crew(4), games: Game[] = [];
const make = (name: string) => { const g = new Game(join(dir, name), crew); g.walk = 0; g.waits = false; g.summer = false; games.push(g); return g; };
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const start = { name: 'Test league', manager: 'Dan', seed: 'seven', club: 10, g: 'm' as const, face: 1 };
/** as a screen receives it */
const sent = (x: unknown) => JSON.parse(JSON.stringify(x), (k, v) => (k === 'key' && /^[0-9a-f]{16}\/\d+$/.test(v) ? undefined : v)); // every league has a number of its own, and a copy gets a new one
const refuses = (p: Promise<unknown>, why: RegExp) => assert.rejects(p, (e) => e instanceof Refused && why.test(e.message));

test('a save that is closed and opened again carries on exactly like one that was not', async () => {
  const a = make('a'), b = make('b');
  await a.run('new', start); await b.run('new', start);
  for (let i = 0; i < 3; i++) { await a.run('quick', undefined); await b.run('quick', undefined); }
  const file = (await b.run('saves', undefined))[0]!.file;
  await b.run('close', undefined);
  const home = await b.run('open', { file });
  assert.equal(home.last!.round, 3);
  assert.deepEqual(sent(home), sent(await a.run('home', undefined)));
  for (let i = 0; i < 2; i++) assert.deepEqual(sent(await b.run('quick', undefined)), sent(await a.run('quick', undefined)));
  assert.deepEqual(sent(await b.run('table', { division: 2 })), sent(await a.run('table', { division: 2 })));
  assert.deepEqual(sent(await b.run('squad', undefined)), sent(await a.run('squad', undefined)));
  assert.equal(readdirSync(join(dir, 'b', 'backups')).length, 1);
  await b.run('close', undefined);
  // and the file on its own holds the same world
  const db = openSave(join(dir, 'b', file)), s = loadState(db);
  // after your match, the later kick-offs of that weekend are still to come
  const played = async (division: 1 | 2) => (await a.run('table', { division })).table.reduce((n, r) => n + r.played, 0) / 2;
  assert.equal(s.seasons[0].results.length, await played(1)); assert.equal(s.seasons[1].results.length, await played(2)); assert.ok(s.seasons[0].results.length >= 33); assert.equal(s.seats[0]!.reports.size, 5);
  db.close();
});
test('hidden numbers never leave the server', async () => {
  const g = make('c');
  await g.run('new', start); await g.run('quick', undefined);
  const row = (await g.run('squad', undefined))[12]!, card = await g.run('player', { id: row.id }), all = JSON.stringify([await g.run('home', undefined), await g.run('squad', undefined), card, await g.run('team', undefined), await g.run('world', undefined)]);
  assert.ok(!/"limits"|"potential"|"shrugs"|"teaches"/.test(all));
  assert.ok(card.limit![1] - card.limit![0] >= 3);
  assert.equal(card.needs.main, undefined, 'one match is not enough to know what he needs');
  const other = await g.run('player', { id: 11005 });
  assert.equal(other.hurts, undefined); assert.equal(other.needs.main, undefined);
});
test('wrong commands are refused in plain words and change nothing', async () => {
  const g = make('d');
  await refuses(g.run('home', undefined), /No save/);
  await refuses(g.run('new', { ...start, name: '  ' }), /name/);
  await refuses(g.run('new', { ...start, club: 33 }), /Division 1/);
  await refuses(g.run('open', { file: '../../secret.sqlite' }), /does not exist/);
  await g.run('new', start);
  const { sheet } = await g.run('team', undefined);
  await refuses(g.run('team.save', { sheet: { ...sheet, xi: sheet.xi.slice(1) } }), /eleven/);
  await refuses(g.run('team.try', { sheet: {} as typeof sheet }), /Unknown/);
  // many teams in one question: the same answers as one by one, and nothing is saved
  const other = { ...sheet, xi: [sheet.xi[0]!, sheet.xi[2]!, sheet.xi[1]!, ...sheet.xi.slice(3)] };
  assert.deepEqual(await g.run('team.tries', { sheets: [sheet, other] }), [(await g.run('team.try', { sheet })).tonight, (await g.run('team.try', { sheet: other })).tonight]);
  await refuses(g.run('team.tries', { sheets: Array(41).fill(sheet) }), /Forty/);
  await refuses(g.run('nonsense' as 'home', undefined), /Unknown command/);
  await refuses(g.run('live.skip', undefined), /No match/);
  assert.deepEqual((await g.run('team', undefined)).sheet, sheet);
  assert.equal((await g.run('home', undefined)).round, 0);
});
test('a live match: kick off, change things, finish, and find it saved', async () => {
  const g = make('e'), news: string[] = [];
  let over: (() => void) | undefined;
  const ended = new Promise<void>((r) => { over = r; });
  g.tell = (n) => { news.push(n.type); if (n.type === 'frames') { assert.equal((n.data.byteLength - FRAME.header * 8) % (FRAME.size * 2), 0); const x = new Int16Array(n.data, FRAME.header * 8)[44]!; /* it may lie behind a goal line */ assert.ok(x > -1000 && x < 11500 && x !== 0, 'the ball is where it should be'); } if (n.type === 'over') over!(); };
  await g.run('new', start);
  const s = await g.run('kickoff', undefined);
  assert.equal(s.players[0].length, 11); assert.equal(s.others.length, 15);
  await refuses(g.run('quick', undefined), /already being played/);
  await refuses(g.run('team.save', { sheet: (await g.run('team', undefined)).sheet }), /being played/);
  await g.run('live.speed', { speed: 4 });
  await new Promise((r) => setTimeout(r, 600));
  await g.run('live.sub', { off: s.players[s.side][8]!.id, on: s.bench[s.side].at(-1)!.id });
  await g.run('live.timeout', undefined); await g.run('live.resume', undefined);
  await g.run('live.skip', undefined);
  await ended;
  assert.ok(news.includes('frames') && news.includes('live') && news.includes('home'));
  const home = await g.run('home', undefined);
  assert.equal(home.last!.round, 1); assert.equal(home.live, false); assert.ok(home.last!.changes.length >= 2);
  assert.equal(home.last!.goals.length, home.last!.score[0] + home.last!.score[1]);
  assert.equal(home.table.every((r) => r.played <= 1), true); assert.equal(home.table.find((r) => r.club === start.club)!.played, 1);
});
test('a matchday that cannot be saved is played again from the last good one', async () => {
  const g = make('f');
  await g.run('new', start); await g.run('quick', undefined);
  const before = sent(await g.run('table', { division: 1 })), file = (await g.run('saves', undefined))[0]!.file, other = openSave(join(dir, 'f', file));
  other.exec("CREATE TRIGGER broken BEFORE INSERT ON inbox BEGIN SELECT RAISE(ABORT, 'disk trouble'); END; CREATE TRIGGER broken2 BEFORE UPDATE ON season_state BEGIN SELECT RAISE(ABORT, 'disk trouble'); END; CREATE TRIGGER broken3 BEFORE INSERT ON season_state BEGIN SELECT RAISE(ABORT, 'disk trouble'); END;");
  const round = (await g.run('home', undefined)).round;
  await refuses(g.run('quick', undefined), /could not be saved/);
  assert.equal((await g.run('home', undefined)).round, round);
  assert.deepEqual(sent(await g.run('table', { division: 1 })), before);
  other.exec('DROP TRIGGER broken; DROP TRIGGER broken2; DROP TRIGGER broken3'); other.close();
  assert.equal((await g.run('quick', undefined)).round, 2);
});
test('strange requests get nothing and do not stop the game', async () => {
  const pages = join(dir, 'pages');
  mkdirSync(pages); writeFileSync(join(pages, 'index.html'), 'hello'); writeFileSync(join(dir, 'secret.txt'), 'secret');
  const site = await serve(new Game(join(dir, 'g'), new Crew(1)), pages, 0, { log() {} }), at = (path: string) => new Promise<number>((ok, bad) => get({ host: '127.0.0.1', port: site.port, path }, (r) => { r.resume(); ok(r.statusCode!); }).on('error', bad));
  const join_ = (origin?: string) => new Promise<WebSocket | undefined>((ok) => { const w = new WebSocket(`ws://127.0.0.1:${site.port}/play`, origin ? { origin } : {}); w.on('open', () => ok(w)); w.on('error', () => ok(undefined)); });
  assert.deepEqual([await at('/%zz'), await at('/../secret.txt'), await at('/%2e%2e%2fsecret.txt'), await at('/')], [404, 404, 404, 200]);
  assert.equal(await join_('http://evil.test'), undefined);
  const w = (await join_())!, answer = () => new Promise<{ error?: string; data?: unknown }>((ok) => w.once('message', (m) => ok(JSON.parse(String(m)))));
  for (const bad of ['not json', 'null', '{"id":1,"cmd":"constructor"}', '{"id":1,"cmd":"new","args":null}']) { const a = answer(); w.send(bad); assert.ok((await a).error, bad); }
  const a = answer(); w.send('{"id":2,"cmd":"saves"}'); assert.deepEqual((await a).data, []);
  w.close(); await site.close();
});
test('looking at a club during a match does not freeze its overall', async () => {
  const g = make('frozen'); await g.run('new', { name: 'X', manager: 'M', seed: 'seven', club: 10, g: 'm', face: 1 });
  for (let i = 0; i < 2; i++) { await g.run('kickoff', undefined); await g.run('world', undefined); const over = new Promise<void>((r) => { g.tell = (n) => { if (n.type === 'over') r(); }; }); await g.run('live.skip', undefined); await over; }
  const now = (await g.run('world', undefined)).map((c) => c.ovr), [save] = await g.run('saves', undefined); await g.run('close', undefined); await g.run('open', { file: save!.file });
  assert.deepEqual(now, (await g.run('world', undefined)).map((c) => c.ovr));
});
test('days: Continue goes to the next match, the calendar shows the month, and the date is kept', async () => {
  const g = make('days');
  await g.run('new', start); await g.run('scouts', { stops: false });
  const h = await g.run('home', undefined), next = h.next!;
  assert.equal(h.date, h.today.date); assert.equal(h.week.length, 7); assert.ok(next.date > h.date);
  const half = (await g.run('calendar', { month: h.date.slice(0, 7) })).find((d) => d.date > h.date && d.date < next.date)!;
  const some = await g.run('continue', { to: half.date }); assert.equal(some.at(-1)!.date, half.date); assert.equal((await g.run('home', undefined)).date, half.date);
  const rest = await g.run('continue', { to: '2030-01-01' }); assert.equal(rest.at(-1)!.date, next.date, 'never past a match'); assert.ok(rest.at(-1)!.match);
  await refuses(g.run('continue', undefined), /time for your match/);
  const month = await g.run('calendar', { month: next.date.slice(0, 7) }); assert.equal(month.filter((d) => d.match).length >= 3, true); assert.equal(month.length, new Date(Date.UTC(Number(next.date.slice(0, 4)), Number(next.date.slice(5, 7)), 0)).getUTCDate());
  await refuses(g.run('calendar', { month: 'soon' }), /month/);
  const r = await g.run('quick', undefined); assert.equal(r.date, next.date);
  const after = await g.run('home', undefined); assert.ok(after.date >= next.date && after.next!.date > after.date);
  // the season goes on without Continue too: playing moves the day to the match
  await g.run('quick', undefined); const d = (await g.run('home', undefined)).date;
  const file = (await g.run('saves', undefined))[0]!.file; await g.run('close', undefined); assert.equal((await g.run('open', { file })).date, d);
});
test('a weekend in kick-off order: results come in as the hours pass, before and after your match', async () => {
  // a club that does not open the season, so that others have finished before
  const g = make('weekend');
  await g.run('new', { ...start, club: 4 }); await g.run('scouts', { stops: false });
  const steps = await g.run('continue', undefined), h = await g.run('home', undefined), mine = h.next!, at = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  assert.equal(h.kickoff, true); assert.equal(h.date, mine.date); assert.equal(h.clock, at(mine.time)); assert.equal(steps.at(-1)!.clock, at(mine.time));
  await refuses(g.run('continue', undefined), /time for your match/);
  // what is over before is in, and nothing else
  const round = [...(await g.run('fixtures', { round: 1, division: 1 })), ...(await g.run('fixtures', { round: 1, division: 2 }))], key = (f: { date: string; time: string }) => `${f.date} ${f.time}`, over = (f: { date: string; time: string }) => f.date < mine.date || (f.date === mine.date && at(f.time) + 110 <= at(mine.time));
  for (const f of round) assert.equal(!!f.score, over(f), `${key(f)} against ${key(mine)}`);
  const came = steps.flatMap((d) => d.results ?? []); assert.equal(came.length, round.filter((f) => f.score).length); assert.ok(came.length > 0);
  for (const d of steps) for (const f of d.results ?? []) assert.equal(d.clock, at(f.time) + 110, 'a result comes in at the final whistle');
  // after your match the rest of the weekend comes in with the next Continue
  await g.run('quick', undefined);
  const later = round.filter((f) => !over(f) && f.home !== mine.home).length, after = await g.run('continue', undefined);
  assert.equal(after.flatMap((d) => d.results ?? []).filter((f) => f.round === 1).length, later);
  assert.equal((await g.run('home', undefined)).round, 1);
  assert.equal((await g.run('table', { division: 2 })).table.every((r) => r.played >= 1), true);
});
test('a match that kicked off before yours and is still going is played beside yours, and the clock stops at your kick-off', async () => {
  const g = make('beside');
  await g.run('new', start); await g.run('scouts', { stops: false });
  for (let i = 0; i < 12; i++) {
    await g.run('continue', undefined).catch(() => undefined);
    const h = await g.run('home', undefined), mine = h.next!, at = Number(mine.time.slice(0, 2)) * 60 + Number(mine.time.slice(3));
    assert.equal(h.kickoff, true); assert.deepEqual([h.date, h.clock], [mine.date, at], `matchday ${mine.round}`);
    // nothing has a result that was still being played when you kicked off
    for (const d of [1, 2] as const) for (const f of await g.run('fixtures', { round: mine.round, division: d })) if (f.score) assert.ok(f.date < mine.date || Number(f.time.slice(0, 2)) * 60 + Number(f.time.slice(3)) + 110 <= at, `${f.date} ${f.time} before ${mine.time}`);
    await g.run('quick', undefined);
  }
});
