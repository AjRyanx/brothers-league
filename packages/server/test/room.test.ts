/** Hosting, joining and the lobby, over real connections: one door for the host's computer, one for the brothers. */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { homeAddresses, serve } from '../src/http.ts';
import { Crew, Game, openSave } from '../src/index.ts';
import { Screen } from './screen.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-room-')), pages = join(dir, 'pages'), crew = new Crew(3);
mkdirSync(pages); writeFileSync(join(pages, 'index.html'), '<script src="/assets/index-new.js"></script>');
const sites: { close(): Promise<void> }[] = [];
after(async () => { for (const s of sites) await s.close().catch(() => undefined); await crew.close(); rmSync(dir, { recursive: true, force: true }); });
/** `live`: matchdays run on the clock. Without it they are played by result, at once. */
const open = async (name: string, live = false) => { const game = new Game(join(dir, name), crew), trouble: string[] = []; game.walk = 0; game.summer = false; const site = await serve(game, pages, 0, { log: (_, m, d) => { trouble.push(`${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']); site.room.live = live; site.room.dressing = false; sites.push(site); return { game, site, trouble, host: await Screen.at(`http://127.0.0.1:${site.port}`) }; };
// The clubs must be on offer in that world, and the fixtures depend on which three are taken.
// In the first world Dan plays on Saturday at 12:00, Sam at 17:30 and Leo on Sunday. In the other one Leo plays on Saturday, and Dan and Sam meet on Sunday.
const APART = { seed: 'seven 18', sam: 6, leo: 13 }, MEET = { seed: 'seven 5', sam: 6, leo: 11 };
const dan = { title: 'Brothers', seed: APART.seed, name: 'Dan', g: 'm' as const, face: 1, pin: '1111', club: 10 }, sam = { name: 'Sam', g: 'm' as const, face: 2, pin: '2222', club: APART.sam };

test('an evening: host, join with the code, pick clubs, start, leave, come back, stop', async () => {
  const { game, site, host } = await open('evening');
  const { lobby } = await host.ask('host.new', dan), at = lobby!.addresses![0]!, code = lobby!.code!;
  assert.match(code, /^[A-Z2-9]{5}$/);
  const a = await Screen.at(at);
  assert.deepEqual(await a.ask('hello', {}), { host: false, stage: 'code' });
  await assert.rejects(a.ask('lobby.clubs'), /join code/); await assert.rejects(a.ask('join.new', sam), /join code/); await assert.rejects(a.ask('home'), /Sign in/);
  const inside = await a.ask('join.code', { code: ` ${code.toLowerCase()} ` });
  assert.equal(inside.stage, 'name'); assert.equal(inside.lobby!.code, undefined, 'only the host sees the code');
  assert.equal((await a.ask('lobby.clubs')).length, 6);
  await assert.rejects(a.ask('join.new', { ...sam, name: 'dan' }), /that name/); await assert.rejects(a.ask('join.new', { ...sam, pin: '12' }), /four numbers/); await assert.rejects(a.ask('join.new', { ...sam, club: 3 }), /clubs shown/);
  const { key, place } = await a.ask('join.new', sam);
  assert.deepEqual([place.stage, place.me], ['signed', 2]);
  await assert.rejects(a.ask('home'), /not started/); await assert.rejects(a.ask('host.start'), /Only the host/); await assert.rejects(a.ask('saves'), /not started/);
  // a club for the one who is not here tonight, and nobody after that
  await host.ask('host.keep', { name: 'Leo', club: APART.leo });
  const c = await Screen.at(at); await c.ask('join.code', { code }); await assert.rejects(c.ask('join.new', { ...sam, name: 'Fay' }), /places are taken/);
  // two want the same club: the draw decides, and the league waits for the other
  await a.ask('lobby.club', { club: 10 });
  assert.ok((await host.until(() => (host.lobby?.people.some((p) => p.clash) ? host.lobby : undefined))).people.every((p) => p.clash === (p.name !== 'Leo')));
  await host.ask('host.start');
  const drawn = await host.until(() => (host.lobby?.note ? host.lobby : undefined)), out = drawn.people.find((p) => p.club === undefined)!;
  assert.equal(drawn.started, false); assert.match(drawn.note!, /The draw gave it to (Dan|Sam)/);
  await assert.rejects(host.ask('host.start'), /has no club yet/);
  await (out.name === 'Dan' ? host : a).ask('lobby.club', { club: APART.sam });
  await host.ask('host.start');
  await a.until(() => a.lobby?.started);
  const mine = (await a.ask('home')).manager; assert.equal(mine.name, 'Sam'); assert.equal((await host.ask('home')).manager.name, 'Dan');
  // his computer remembers him. Another one needs his PIN.
  a.w.close(); await host.until(() => host.lobby!.people.find((p) => p.name === 'Sam')!.here === false);
  const b = await Screen.at(at); assert.deepEqual([(await b.ask('hello', { key })).stage, (await b.ask('home')).manager.club], ['signed', mine.club]);
  await assert.rejects(c.ask('join.sign', { id: 1, pin: '1111' }), /own computer/); await assert.rejects(c.ask('join.sign', { id: 2, pin: '9999' }), /not your PIN/);
  // the one a club was kept for chooses his PIN when he first comes
  const leo = await c.ask('join.sign', { id: 3, pin: '3333' }); assert.equal((await c.ask('home')).manager.name, 'Leo');
  await assert.rejects(host.ask('open', { file: 'x' }), /Stop hosting/); await assert.rejects(c.ask('host.stop'), /Only the host/); await assert.rejects(c.ask('close'), /Stop hosting/);
  await assert.rejects(host.ask('quick'), /Press Ready/); await host.ask('host.go'); assert.equal((await b.ask('home')).round, 1);
  // stopping shuts the door. The league is still there, apart from the ones played alone, and everybody is still known.
  await host.ask('host.stop'); await b.until(() => b.shut); await assert.rejects(Screen.at(at));
  const [save] = await host.ask('saves'); assert.deepEqual([save!.online, save!.managers], [true, 'Dan, Sam, Leo']);
  await assert.rejects(host.ask('open', { file: save!.file }), /under Online/);
  const again = (await host.ask('host.open', { file: save!.file })).lobby!; assert.equal(again.started, true); assert.notEqual(again.code, code);
  const d = await Screen.at(again.addresses![0]!); assert.equal((await d.ask('hello', { key: leo.key })).me, 3); assert.equal((await d.ask('home')).round, 1);
  // no PIN or key can be read from the file
  await host.ask('host.stop');
  const db = openSave(join(dir, 'evening', save!.file)), rows = JSON.stringify([db.prepare('SELECT * FROM humans').all(), db.prepare('SELECT * FROM devices').all()]); db.close();
  assert.ok(!/"pin":"\d{4}"/.test(rows) && !rows.includes(key) && !rows.includes(leo.key));
  assert.ok(!host.heard.concat(b.heard, c.heard).some((t) => /"pin"/.test(t)), 'and none is ever sent');
  await site.close(); void game;
});
test('news goes to the manager it is for, and to nobody who has not signed in', async () => {
  const { site, host } = await open('news'), l = (await host.ask('host.new', dan)).lobby!, a = await Screen.at(l.addresses![0]!), stranger = await Screen.at(l.addresses![0]!);
  await a.ask('join.code', { code: l.code! }); await a.ask('join.new', sam); await host.ask('host.start');
  const { sheet } = await a.ask('team'); assert.ok(sheet.xi.every((id) => Math.floor(id / 1000) !== 10), 'the seat comes from the connection, whatever the message says');
  await a.ask('team.save', { sheet });
  await assert.rejects(a.ask('host.go'), /Only the host/);
  await host.ask('home'); await assert.rejects(stranger.ask('home'), /Sign in/);
  const told = (s: Screen) => s.said.filter((x) => x.type === 'home').length;
  assert.deepEqual([told(a), told(host), told(stranger)], [1, 0, 0]);
  await host.ask('host.go'); await a.until(() => told(a) === 2); await a.ask('home');
  assert.equal(stranger.said.filter((x) => x.type).length, 0, 'a stranger hears nothing at all');
  await site.close();
});
test('guessing codes and PINs means waiting, also after coming in again', async () => {
  const { site, host } = await open('guess'), l = (await host.ask('host.new', dan)).lobby!, at = l.addresses![0]!, a = await Screen.at(at);
  for (let i = 0; i < 5; i++) await assert.rejects(a.ask('join.code', { code: 'WRONG' }), /not the code/);
  await assert.rejects(a.ask('join.code', { code: l.code! }), /Wait \d+ seconds/);
  const b = await Screen.at(at); await assert.rejects(b.ask('join.code', { code: l.code! }), /Too many/);
  const later = Date.now() + 61_000; site.room.now = () => later;
  assert.equal((await b.ask('join.code', { code: l.code! })).stage, 'name');
  await site.close();
});
test('only the home network, only this game, only the newest page', async () => {
  const { site, host } = await open('doors'), l = (await host.ask('host.new', dan)).lobby!, at = l.addresses![0]!;
  await assert.rejects(Screen.at(at, { origin: 'http://evil.test' }));
  await assert.rejects(Screen.at(at, { origin: 'http://evil.test', host: 'evil.test' }), 'a name that points at this computer is not enough');
  await assert.rejects(Screen.at(`http://127.0.0.1:${site.port}`, { origin: 'http://evil.test', host: 'evil.test' }));
  assert.equal((await host.ask('hello', { page: '/assets/index-old.js' })).reload, true);
  assert.equal((await host.ask('hello', { page: '/assets/index-new.js' })).reload, undefined);
  const net = (address: string, internal = false) => [{ address, internal, family: 'IPv4' as const, netmask: '', mac: '', cidr: null }];
  assert.deepEqual(homeAddresses({ lo0: net('127.0.0.1', true), en1: net('10.0.0.4'), en0: net('192.168.1.20'), utun3: net('10.8.0.2'), en7: net('81.2.69.142'), 'vEthernet (WSL)': net('172.20.0.1') }), ['192.168.1.20', '10.0.0.4']);
  await site.close();
});
test('a brother can be taken out before the start, and a league needs two', async () => {
  const { site, host } = await open('drop'), l = (await host.ask('host.new', dan)).lobby!, a = await Screen.at(l.addresses![0]!);
  await assert.rejects(host.ask('host.start'), /Wait for a brother/); await assert.rejects(host.ask('host.drop', { id: 1 }), /your own/);
  await a.ask('join.code', { code: l.code! }); const { key } = await a.ask('join.new', sam);
  await host.ask('host.drop', { id: 2 });
  assert.equal((await a.ask('hello', { key })).stage, 'name'); assert.deepEqual(host.lobby!.people.map((p) => p.name), ['Dan']);
  await a.ask('join.new', { ...sam, name: 'Samuel' }); await host.ask('host.start');
  assert.equal((await a.ask('home')).manager.name, 'Samuel', 'the seats close up, and he is in his own');
  await site.close();
});

/** Three signed in, in a league that has started. A second lasts `ms`. */
const three = async (name: string, ms: number, live = false, world = APART) => {
  const { game, site, host, trouble } = await open(name, live), l = (await host.ask('host.new', { ...dan, seed: world.seed })).lobby!, at = l.addresses![0]!, a = await Screen.at(at), b = await Screen.at(at);
  await a.ask('join.code', { code: l.code! }); const { key } = await a.ask('join.new', { ...sam, club: world.sam });
  await b.ask('join.code', { code: l.code! }); await b.ask('join.new', { ...sam, name: 'Leo', club: world.leo });
  site.room.second = ms; await host.ask('host.start');
  const round = async () => (await host.ask('home')).round, state = (n: string) => host.lobby!.people.find((p) => p.name === n)!.state, played = (n: number) => host.until(() => host.said.filter((x) => x.type === 'played').length === n);
  return { game, site, host, trouble, a, b, at, key, round, state, played };
};
test('the matchday starts when everybody is ready, and the clock runs from the first', async () => {
  const { site, host, a, b, round, state, played } = await three('ready', 1000);
  await a.ask('ready', { on: true }); await host.until(() => state('Sam') === 'ready');
  assert.ok(host.lobby!.left! > 170 && host.lobby!.left! <= 180); assert.equal(state('Leo'), 'choosing');
  await host.ask('host.more'); assert.ok(host.lobby!.left! > 230); assert.match(host.lobby!.said!, /Dan added a minute/);
  // he may change his mind, and then nothing is running
  await a.ask('ready', { on: false }); await host.until(() => state('Sam') === 'choosing'); assert.equal(host.lobby!.left, undefined); await assert.rejects(host.ask('host.more'), /not running/);
  await assert.rejects(a.ask('host.timer', { seconds: 0 }), /Only the host/); await assert.rejects(host.ask('host.timer', { seconds: 7 }), /choices/);
  await host.ask('host.timer', { seconds: 0 }); await host.ask('ready', { on: true }); await a.ask('ready', { on: true });
  await host.until(() => state('Sam') === 'ready'); assert.equal(host.lobby!.left, undefined, 'no limit now'); assert.equal(await round(), 0);
  await b.ask('ready', { on: true }); await played(1);
  assert.equal(await round(), 1); await host.until(() => !host.lobby!.playing && state('Leo') === 'choosing'); assert.equal(host.lobby!.timer, 0);
  // away: nobody waits for him, and he can come back
  await b.ask('away', { on: true }); await host.until(() => state('Leo') === 'away'); await host.ask('ready', { on: true }); await a.ask('ready', { on: true }); await played(2);
  assert.equal(await round(), 2); assert.equal(state('Leo'), 'away', 'until he says otherwise'); assert.equal((await b.ask('home')).last!.round, 2);
  await b.ask('away', { on: false }); await host.until(() => state('Leo') === 'choosing');
  await site.close();
});
test('a dated holiday keeps the brothers on their shared clock and brings its manager back on the chosen date', async () => {
  const { site, game, host, a, b, state, played } = await three('dated-holiday', 5);
  const before = await a.ask('home'), until = before.next!.date;
  await a.ask('away', { on: true, until, saved: true, early: [] });
  await host.until(() => state('Sam') === 'away');
  assert.equal(host.lobby!.people.find((p) => p.name === 'Sam')!.awayUntil, until);
  assert.equal((await host.ask('home')).date, before.date, 'starting the holiday did not move the shared date');
  await host.ask('ready', { on: true }); await b.ask('ready', { on: true }); await played(1);
  await host.until(() => state('Sam') !== 'away');
  assert.ok((await host.ask('home')).date >= until, 'the shared clock reached his date');
  const report = await a.ask('back');
  assert.ok(report); assert.ok(report!.results.length > 0); assert.ok((await a.ask('home')).back);
  assert.equal(game.holidays().length, 0, 'the date ended the Away period');
  await site.close();
});
test('when the time is up, the others play with the team they saved', async () => {
  const { site, host, a, round, played } = await three('late', 6);
  const { sheet } = await a.ask('team'), mine = { ...sheet, plan: { ...sheet.plan, press: 2 as const } };
  await a.ask('team.save', { sheet: mine }); await a.ask('team.try', { sheet: { ...mine, plan: { ...mine.plan, press: 0 } } });
  const from = performance.now(); await host.ask('ready', { on: true }); await played(1);
  assert.ok(performance.now() - from > 1000, 'it waited'); assert.equal(await round(), 1); assert.equal((await a.ask('team')).sheet.plan.press, 2);
  await site.close();
});
test('a lost connection is waited for, a minute and no longer', async () => {
  const { site, host, a, b, at, key, round, state, played } = await three('lost', 15);
  await host.ask('host.timer', { seconds: 0 }); await b.ask('ready', { on: true }); await host.ask('ready', { on: true });
  a.w.close(); await host.until(() => state('Sam') === 'lost'); assert.equal(await round(), 0);
  const c = await Screen.at(at); assert.equal((await c.ask('hello', { key })).stage, 'signed'); await host.until(() => state('Sam') === 'choosing');
  c.w.close(); await played(1); assert.equal(await round(), 1); await host.until(() => state('Sam') === 'away');
  // back after a real absence: he is waited for again
  const d = await Screen.at(at); await d.ask('hello', { key }); await host.until(() => state('Sam') === 'choosing'); assert.equal((await d.ask('home')).last!.round, 1);
  await site.close();
});
test('for somebody who is away the assistant picks fit men, and keeps his system and his saved team', async () => {
  const { game, site, host, b } = await three('cover', 1000), { sheet } = await b.ask('team'), mine = { ...sheet, plan: { ...sheet.plan, press: 2 as const, line: 2 as const } };
  await b.ask('team.save', { sheet: mine }); await b.ask('away', { on: true }); await host.ask('host.go');
  const r = await b.ask('report', { round: 1 }), after = (await b.ask('team')).sheet;
  assert.equal(r.players.filter((p) => p.shown !== undefined).length, 11); assert.deepEqual([after.plan.press, after.plan.line, after.form], [2, 2, mine.form]);
  // somebody who is there but has an injured man in a team nobody could check still takes the field
  assert.equal((await b.ask('home')).problems.length, 0); void game;
  await site.close();
});
test('a live weekend: each brother at his own kick-off, a dropout, the way back, and one report each', async () => {
  // the match runs forty times as fast. People's seconds stay real. Dan plays on Saturday at 12:00, Sam at 17:30 and Leo on Sunday.
  const { game, site, host, a, b, at, key, round, trouble } = await three('live', 1000, true); game.second = 25;
  const now = (s: Screen) => s.said.filter((x) => x.type === 'live').at(-1)?.now, kick = (s: Screen) => s.until(() => s.said.some((x) => x.type === 'kickoff')), over = (s: Screen) => s.until(() => s.said.some((x) => x.type === 'over'));
  for (const s of [host, a, b]) await s.ask('ready', { on: true });
  await kick(host); assert.equal(host.lobby!.playing, true); assert.equal(a.said.some((x) => x.type === 'kickoff'), false);
  const dan = await host.ask('live'); assert.equal(await round(), 0); assert.equal(`${dan.date} ${dan.time}`, '2026-08-08 12:00');
  await assert.rejects(host.ask('quick'), /Press Ready/); await assert.rejects(a.ask('ready', { on: true }), /being played/);
  // the others carry on with their own work, but there is no match of theirs to look at yet
  await assert.rejects(a.ask('live'), /No match/); const { sheet } = await a.ask('team'); await a.ask('team.save', { sheet: { ...sheet, plan: { ...sheet.plan, press: 2 } } });
  await host.until(() => now(host)?.shared); assert.deepEqual(now(host)!.shared!.people.map((p) => [p.name, p.state]), [['Dan', 'here']]); assert.equal(now(host)!.shared!.matches.length, 0);
  await host.ask('live.timeout'); await host.until(() => now(host)?.phase === 'timeout'); assert.equal(now(host)!.timeouts, 1); await host.ask('live.resume').catch(() => null);
  await host.ask('live.skip'); await over(host);
  // Sam's kick-off in the evening, with the team he changed while Dan played. His browser goes and comes back.
  await kick(a); const sam = await a.ask('live'); assert.equal(sam.time, '17:30'); await a.until(() => now(a)?.sheet); assert.equal(now(a)!.sheet!.plan.press, 2);
  a.w.close(); const c = await Screen.at(at); await c.ask('hello', { key }); assert.equal((await c.ask('home')).live, true); await c.ask('live'); await c.until(() => now(c)?.shared?.people[0]!.state === 'here'); assert.ok(now(c)!.minute > 0);
  // secrets: what Sam planned is in nobody else's messages
  const mine = JSON.stringify(now(c)!.sheet!.xi); assert.equal(b.heard.some((t) => t.includes(mine)) || host.heard.some((t) => t.includes(mine)), false);
  await c.ask('live.skip'); await over(c);
  // Leo leaves during his own match on Sunday: the assistant takes over at once, and he can do nothing until he is back
  await kick(b); const leo = await b.ask('live'); assert.equal(leo.date, '2026-08-09');
  await b.ask('away', { on: true }); await b.until(() => now(b)?.shared?.people[0]!.state === 'assistant'); await assert.rejects(b.ask('live.timeout'), /You are away/); await b.ask('away', { on: false });
  await b.ask('live.skip'); await over(b);
  await host.until(() => !host.lobby!.playing); assert.equal(await round(), 1);
  const homes = await Promise.all([host, c, b].map(async (s) => (await s.ask('report', { round: 1 })).home)); assert.deepEqual(homes, [dan, sam, leo].map((x) => x.home));
  assert.deepEqual(trouble, []);
  await site.close();
});
test('stopping in the middle of a weekend loses only what was not finished', async () => {
  // Leo plays on Saturday, Dan and Sam meet on Sunday
  const { game, site, host, b, trouble } = await three('stopped', 1000, true, MEET); game.second = 25;
  await host.ask('host.go'); await b.until(() => b.said.some((x) => x.type === 'kickoff')); await b.ask('live'); await host.ask('host.stop'); await b.until(() => b.shut);
  const file = (await host.ask('saves')).find((s) => s.online)!.file; await host.ask('host.open', { file }); assert.equal((await host.ask('home')).round, 0); assert.equal((await host.ask('home')).live, false); assert.equal((await host.ask('home')).last, undefined);
  // the others are gone now, so Leo's match is played for him, and Dan's is the first one live
  await host.ask('host.go'); await host.until(() => host.said.some((x) => x.type === 'kickoff')); const s = await host.ask('live'); assert.equal(s.time, '16:30'); assert.deepEqual(trouble, []);
  await site.close();
});
test('brother against brother: one clock, and nothing secret is ever sent to the other side', async () => {
  const { game, site, host, a, b, trouble } = await three('duel', 1000, true, MEET); game.second = 60;
  const last = (s: Screen) => s.said.filter((x) => x.type === 'live').at(-1)?.now;
  // Leo plays on Saturday. Dan and Sam meet on Sunday.
  const set = async (s: Screen, press: 0 | 2) => { const { sheet } = await s.ask('team'); await s.ask('team.save', { sheet: { ...sheet, plan: { ...sheet.plan, press } } }); }; await set(host, 2); await set(a, 0);
  await host.ask('host.go'); await b.until(() => b.said.some((x) => x.type === 'kickoff')); const o = await b.ask('live'); await assert.rejects(host.ask('live'), /No match/);
  await b.until(() => last(b)); await b.ask('live.skip'); await b.until(() => b.said.some((q) => q.type === 'over'));
  await a.until(() => a.said.some((x) => x.type === 'kickoff')); const [h, g] = await Promise.all([host, a].map((s) => s.ask('live')));
  assert.equal(h!.home, g!.home); assert.notEqual(h!.side, g!.side); assert.notEqual(o.home, h!.home); assert.equal(h!.time, '16:30');
  for (const s of [host, a]) await s.until(() => last(s)); assert.equal(last(host)!.sheet!.plan.press, 2); assert.equal(last(a)!.sheet!.plan.press, 0);
  // the result from Saturday is in before they kick off
  assert.ok(last(host)!.others.some((x) => x.over));
  // both change something at the same time
  const x = last(host)!.sheet!, y = last(a)!.sheet!; await Promise.all([host.ask('live.plan', { sheet: { ...x, plan: { ...x.plan, line: 2, width: 0 } } }), a.ask('live.plan', { sheet: { ...y, plan: { ...y.plan, line: 0 } } })]);
  await host.until(() => last(host)!.change && last(host)!.sheet!.plan.line === 2); await a.until(() => last(a)!.change && last(a)!.sheet!.plan.line === 0);
  await host.ask('live.timeout'); await a.until(() => last(a)!.phase === 'timeout'); assert.equal(last(a)!.timeouts, 2); await host.ask('live.resume').catch(() => null);
  // everything anybody was ever sent: only his own sheet, and only his own men's energy
  const club = new Map<Screen, Set<number>>([[host, h!], [a, g!], [b, o]].map(([s, l]) => { const st = l as typeof h & object; return [s as Screen, new Set([...st.players[st.side], ...st.bench[st.side]].map((p) => p.id))]; }));
  for (const s of [host, a, b]) for (const { now } of s.said) if (now) { if (now.sheet) assert.ok(now.sheet.xi.every((id) => club.get(s)!.has(id))); for (const p of now.on) if (p.energy > 0) assert.ok(club.get(s)!.has(p.id)); }
  for (const s of [a, b]) assert.equal(s.heard.some((t) => t.includes('"line":2') && t.includes('"press":2') && t.includes('"width":0')), false);
  await host.ask('live.skip'); await a.ask('live.vote', { yes: true }); for (const s of [host, a]) await s.until(() => s.said.some((q) => q.type === 'over'));
  const [r, q] = await Promise.all([host, a].map((s) => s.ask('report', { round: 1 }))); assert.deepEqual(r!.score, q!.score); assert.ok(r!.changes.some((c) => c.what === 'Timeout')); assert.equal(q!.changes.some((c) => c.what === 'Timeout'), false); assert.ok(q!.changes.length > 0);
  assert.deepEqual(trouble, []); await site.close();
});
