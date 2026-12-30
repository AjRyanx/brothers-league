/** Coming back after missing something, the end of an evening, and handing the league from one computer to another and back. */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { serve } from '../src/http.ts';
import { Crew, Game } from '../src/index.ts';
import { Screen } from './screen.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-evening-')), pages = join(dir, 'pages'), crew = new Crew(3);
mkdirSync(pages); writeFileSync(join(pages, 'index.html'), '<p>x</p>');
const sites: { close(): Promise<void> }[] = [];
after(async () => { for (const s of sites) await s.close().catch(() => undefined); await crew.close(); rmSync(dir, { recursive: true, force: true }); });
/** One brother's computer, with its own saves. Matchdays are played by result. */
async function computer(name: string) {
  const folder = join(dir, name), game = Object.assign(new Game(folder, crew), { summer: false }), trouble: string[] = [], site = await serve(game, pages, 0, { log: (_, m, d) => { trouble.push(`${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']);
  site.room.live = false; sites.push(site);
  const at = `http://127.0.0.1:${site.port}`;
  const get = async (file: string) => { const r = await fetch(`${at}/league/${file}`); return { ok: r.ok, bytes: new Uint8Array(await r.arrayBuffer()) }; };
  const put = async (bytes: Uint8Array, headers: Record<string, string> = { origin: at }) => (await (await fetch(`${at}/league`, { method: 'POST', body: Buffer.from(bytes), headers })).json()) as { file?: string; error?: string };
  return { folder, game, site, trouble, at, get, put, host: await Screen.at(at) };
}
const dan = { title: 'Brothers', seed: 'seven 6', name: 'Dan', g: 'm' as const, face: 1, pin: '1111', club: 10 };
const enter = async (address: string, code: string, id: number, pin: string) => { const s = await Screen.at(address); await s.ask('join.code', { code }); await s.ask('join.sign', { id, pin }); return s; };

test('who was away is told what he missed, and everybody sees the recap', async () => {
  const { host, trouble } = await computer('recap'), { lobby } = await host.ask('host.new', dan), at = lobby!.addresses![0]!, code = lobby!.code!;
  await host.ask('host.keep', { name: 'Sam', club: 12 }); await host.ask('host.keep', { name: 'Leo', club: 7 }); await host.ask('host.start');
  const sam = await enter(at, code, 2, '2222'); assert.equal((await sam.ask('home')).missed, undefined);
  await host.ask('host.go'); await sam.ask('away', { on: true }); await host.ask('host.go'); await host.ask('host.go');
  assert.equal((await host.ask('home')).missed, undefined);
  const home = await sam.ask('home'), m = home.missed!; assert.deepEqual([m.from, m.to, m.results.length], [2, 3, 2]);
  const line = home.table.find((r) => r.club === 12)!; assert.equal(m.place, line.place); assert.ok(m.was! >= 1 && m.was! <= 16); assert.ok(m.results.every((f) => f.score && f.reported));
  const [first] = await sam.ask('fixtures', { club: 12, round: 1 }), won = (f: typeof first) => { const d = (f!.score![0] - f!.score![1]) * (f!.home === 12 ? 1 : -1); return d > 0 ? (f!.crown !== undefined && f!.crown !== 12 ? 4 : 3) : d === 0 ? 1 : 0; }; assert.equal(m.points + won(first), line.points);
  assert.equal(m.unread, home.inbox.filter((x) => !x.read).length);
  // back, but he has not looked yet: the next one is added. Once he has looked, it is gone, also for another screen of his.
  await sam.ask('away', { on: false }); await host.ask('host.go'); assert.deepEqual([(await sam.ask('home')).missed!.from, (await sam.ask('home')).missed!.to], [2, 4]);
  assert.equal((await sam.ask('seen')).missed, undefined); await host.ask('host.go'); assert.equal((await sam.ask('home')).missed, undefined);
  const leo = await enter(at, code, 3, '3333'); assert.deepEqual([(await leo.ask('home')).missed!.from, (await leo.ask('home')).missed!.to, (await leo.ask('home')).missed!.was], [1, 5, undefined]);
  const tables = (await host.ask('home')).table; await host.ask('host.stop');
  for (const s of [host, sam, leo]) {
    const r = await s.until(() => s.said.find((x) => x.type === 'recap')?.recap); assert.deepEqual([r.from, r.to, r.people.map((p) => p.name)], [1, 5, ['Dan', 'Sam', 'Leo']]);
    for (const p of r.people) { const t = tables.find((x) => x.club === p.club)!; assert.deepEqual([p.place, p.points, p.results.length], [t.place, t.points, 5]); }
    // Dan and Sam met on the first day
    assert.ok(r.meetings.some((f) => f.round === 1 && [f.home, f.away].includes(12) && [f.home, f.away].includes(10))); assert.equal(new Set(r.meetings.map((f) => `${f.round}/${f.home}`)).size, r.meetings.length);
  }
  await sam.until(() => sam.shut);
  // the second evening starts where the first ended. One without matches has no recap, and what somebody missed is kept in the save.
  const [save] = await host.ask('saves'); await host.ask('host.open', { file: save!.file }); await host.ask('host.stop'); assert.equal(host.said.filter((x) => x.type === 'recap').length, 1);
  const again = (await host.ask('host.open', { file: save!.file })).lobby!, l2 = await Screen.at(again.addresses![0]!); await l2.ask('join.code', { code: again.code! }); await l2.ask('join.sign', { id: 3, pin: '3333' }); assert.equal((await l2.ask('home')).missed!.to, 5);
  await host.ask('host.go'); await host.ask('host.stop'); assert.deepEqual([host.said.findLast((x) => x.type === 'recap')!.recap!.from, host.said.findLast((x) => x.type === 'recap')!.recap!.to], [6, 6]);
  assert.deepEqual(trouble, []);
});

test('the league goes to a brother’s computer as one file, and comes back', async () => {
  const a = await computer('dan'), b = await computer('sam'), { host } = a; await host.ask('host.new', dan); await host.ask('host.keep', { name: 'Sam', club: 12 }); await host.ask('host.keep', { name: 'Leo', club: 7 }); await host.ask('host.start');
  const l0 = host.lobby!, sam = await enter(l0.addresses![0]!, l0.code!, 2, '2222'); await host.ask('host.go'); const table = JSON.stringify((await host.ask('home')).table);
  await assert.rejects(sam.ask('host.hand', { to: 2 }), /Only the host/); await assert.rejects(host.ask('host.hand', { to: 1 }), /yourself/); await assert.rejects(host.ask('host.hand', { to: 7 }), /not in this league/);
  const { file } = await host.ask('host.hand', { to: 2 }); assert.match(file, /-for-sam\.league$/); assert.equal((await sam.until(() => sam.said.find((x) => x.type === 'recap')?.recap)).handed, 'Sam'); await sam.until(() => sam.shut);
  // Dan's copy can be looked at, and nothing else
  const [mine] = await host.ask('saves'); assert.deepEqual(mine!.handed, { to: 'Sam', file }); await assert.rejects(host.ask('host.open', { file: mine!.file }), /handed over/);
  const look = await host.ask('open', { file: mine!.file }); assert.equal(look.handed, 'Sam'); assert.equal(JSON.stringify(look.table), table); const { sheet } = await host.ask('team');
  for (const x of [host.ask('team.save', { sheet }), host.ask('quick'), host.ask('kickoff'), host.ask('preset.save', { name: 'x', sheet })]) await assert.rejects(x, /handed to Sam/);
  // the file: only for his own browser, not for another website, and only with its right name
  const { ok, bytes } = await a.get(file); assert.ok(ok); assert.equal((await a.get('../../x.sqlite')).ok, false); assert.equal((await a.get(encodeURIComponent('../dan.league'))).ok, false);
  assert.match((await b.put(bytes, { origin: 'http://evil.example' })).error!, /Not from here/); assert.ok((await b.put(bytes, {})).error);
  assert.match((await b.put(new TextEncoder().encode('holiday photo'))).error!, /not a league file/); const broken = bytes.slice(0, bytes.length / 2); assert.match((await b.put(broken)).error!, /damaged/);
  assert.match((await a.put(bytes)).error!, /for your brother/); assert.deepEqual(readdirSync(b.folder), []);
  // Sam's computer: he is the host now, with everything as it was. Everybody keeps his PIN.
  const got = await b.put(bytes); assert.ok(got.file, got.error); assert.match((await b.put(bytes)).error!, /as new/); const [his] = await b.host.ask('saves'); assert.deepEqual([his!.manager, his!.handed, his!.round], ['Sam', undefined, 1]);
  const open = await b.host.ask('host.open', { file: got.file! }); assert.deepEqual([open.me, open.lobby!.host, open.lobby!.league!.copy], [2, 2, 2]); assert.equal(open.lobby!.league!.id, l0.league?.id ?? open.lobby!.league!.id); const home = await b.host.ask('home'); assert.equal(home.manager.name, 'Sam'); assert.equal(JSON.stringify(home.table), table);
  const out = await Screen.at(open.lobby!.addresses![0]!); await out.ask('join.code', { code: open.lobby!.code! }); await assert.rejects(out.ask('join.sign', { id: 2, pin: '2222' }), /own computer/); await out.ask('join.sign', { id: 1, pin: '1111' }); assert.equal((await out.ask('home')).manager.name, 'Dan'); await assert.rejects(out.ask('host.go'), /Only the host/); await assert.rejects(out.ask('saves'), /Only the host/);
  assert.match((await b.put(bytes)).error!, /hosting/); await b.host.ask('host.go'); await b.host.ask('host.go');
  // and back again: Dan's old copy makes room, and waits in the backups
  const back = await b.host.ask('host.hand', { to: 1 }), second = (await b.get(back.file)).bytes, r = await a.put(second); assert.equal(r.file, mine!.file); const saves = await host.ask('saves'); assert.deepEqual([saves.length, saves[0]!.handed, saves[0]!.round, saves[0]!.manager], [1, undefined, 3, 'Dan']); assert.ok(readdirSync(join(a.folder, 'backups')).length >= 1);
  const p = await host.ask('host.open', { file: r.file! }); assert.deepEqual([p.me, p.lobby!.league!.copy], [1, 3]); await host.ask('host.go'); await host.ask('host.stop'); assert.match((await a.put(second)).error!, /as new/);
  assert.deepEqual(readdirSync(a.folder).filter((f) => f.endsWith('.part')), []); assert.deepEqual([a.trouble, b.trouble], [[], []]);
});

test('a lost file: the league can be taken back, and the old file is then too old', async () => {
  const a = await computer('back'), { host } = a; await host.ask('host.new', dan); await host.ask('host.keep', { name: 'Sam', club: 12 }); await host.ask('host.start'); const { file } = await host.ask('host.hand', { to: 2 }), { bytes } = await a.get(file), [save] = await host.ask('saves');
  await host.ask('open', { file: save!.file }); await host.ask('host.back', { file: save!.file }); await assert.rejects(host.ask('host.back', { file: save!.file }), /not handed over/);
  assert.equal((await host.ask('saves'))[0]!.handed, undefined); assert.equal((await a.get(file)).ok, false); assert.match((await a.put(bytes)).error!, /as new/);
  const p = await host.ask('host.open', { file: save!.file }); assert.equal(p.lobby!.league!.copy, 3); await assert.rejects(host.ask('host.back', { file: save!.file }), /Stop hosting/); await host.ask('host.go'); assert.equal((await host.ask('home')).round, 1); await host.ask('host.stop'); assert.deepEqual(a.trouble, []);
});
