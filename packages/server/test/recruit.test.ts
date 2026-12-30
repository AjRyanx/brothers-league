/** Recruitment: ranks from real matches, profiles and a scout's list that nobody else sees, and that a save keeps. Plan: Moneyball (v1), step 4. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { alike, FIGURES, scoreOf } from '@bl/engine';
import { Crew } from '../src/crew.ts';
import { Game } from '../src/game.ts';
import type { Command, Commands } from '../src/protocol.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-recruit-')), crew = new Crew(2);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('men are ranked by what they did, and profiles and the scout’s list belong to one manager', async () => {
  const g = new Game(join(dir, 'a'), crew); g.summer = false;
  g.create('Recruit', 'recruit', [{ name: 'Leo', g: 'm', face: 1, club: 10 }, { name: 'Anton', g: 'm', face: 2, club: 9 }]);
  const ask = <K extends Command>(c: K, a?: Commands[K][0], who = 1) => g.run(c, a as Commands[K][0], who);
  const none = await ask('recruit'); assert.equal(none.year, undefined); assert.equal(none.men.length, 0); assert.equal(none.drafts.length, 22);
  await g.matchday(new Set([1, 2])); await g.matchday(new Set([1, 2]));
  const r = await ask('recruit'); assert.ok(r.matches >= 1 && r.men.length > 300, `${r.men.length} men`); assert.deepEqual([...new Set(r.men.map((m) => m.division))].sort(), [1, 2]);
  // the same places as on a man's own page
  for (const m of r.men.filter((_, i) => i % 97 === 0)) { const n = (await ask('numbers', { id: m.id }))!; assert.equal(n.work, m.work); assert.equal(n.minutes, m.minutes); for (const f of n.figures) assert.equal(m.above[FIGURES.findIndex((q) => q.id === f.id)], f.above === undefined ? null : Math.round(f.above * 100), f.id); }
  const dm = r.men.filter((m) => m.work === 'DM'); assert.equal(alike('DM', dm[0]!.above, dm[0]!.above), 100);

  const draft = r.drafts.find((d) => d.role === 'ball-winner')!, made = await ask('profile.save', { name: ' Ball  winners ', work: draft.work, parts: draft.parts }); assert.equal(made.all[0]!.name, 'Ball winners');
  await assert.rejects(ask('profile.save', { name: 'ball winners', work: draft.work, parts: draft.parts }), /that name/); await assert.rejects(ask('profile.save', { name: 'Two', work: draft.work, parts: draft.parts.slice(0, 2) }), /3 to 6/); await assert.rejects(ask('profile.save', { name: 'Odd', work: 'GK', parts: draft.parts }), /no sense/); await assert.rejects(ask('profile.save', { id: 77, name: 'Gone', work: draft.work, parts: draft.parts }), /gone/);
  const again = await ask('profile.save', { id: made.id, name: 'Hunters', work: draft.work, parts: draft.parts }); assert.deepEqual(again.all.map((p) => p.name), ['Hunters']);
  assert.ok(dm.some((m) => scoreOf(draft.parts, m.above) !== undefined));

  // the scout: five men, a match a week, and what he has seen stays
  const market = await ask('market'), others = market.filter((p) => p.club !== undefined && p.club !== 10 && p.club !== 9), own = market.find((p) => p.club === 10)!, him = others.find((p) => p.club! > 16)!, seen = async (id: number, who = 1) => (await ask('player', { id }, who)).staff!.scout.seen, before = await seen(him.id), his = await seen(him.id, 2);
  await assert.rejects(ask('follow', { player: own.id, on: true }), /own man/);
  const five = [him, ...others.filter((p) => p !== him).slice(0, 4)]; for (const p of five) await ask('follow', { player: p.id, on: true });
  await assert.rejects(ask('follow', { player: others.at(-1)!.id, on: true }), /5 men/); assert.equal((await ask('recruit')).follows.length, 5); assert.deepEqual((await ask('player', { id: him.id })).follow, { on: true, weeks: 0, room: 0 });
  const b = await ask('recruit', undefined, 2); assert.deepEqual([b.follows.filter((f) => !f.auto), b.profiles], [[], []]);
  await ask('scout.task', { profile: made.id }); await assert.rejects(ask('scout.task', { profile: 99 }), /gone/); assert.equal((await ask('deals')).task.profile, made.id);
  for (let i = 0; i < 12 && !(await ask('recruit')).follows.every((f) => f.weeks >= 3); i++) await g.matchday(new Set([1, 2]));
  const now = (await ask('recruit')).follows.find((f) => f.id === him.id)!; assert.ok(now.weeks >= 3); assert.equal(now.scout.sure, 2); assert.ok((await seen(him.id)) >= before + 3);
  const mails = async (who: number) => (await ask('home', undefined, who)).inbox.filter((m) => /I know enough about/.test(m.subject)); const [said, ...more] = await mails(1); assert.equal(more.length, 0, 'he says it once'); assert.ok(five.every((p) => said!.subject.includes(p.name))); assert.equal((await mails(2)).length, 0);
  // nobody else learns from it: his own scout only knows what he has seen himself
  assert.ok((await seen(him.id, 2)) - his < 3);
  const had = await seen(him.id); assert.equal((await ask('follow', { player: him.id, on: false })).length, 4); assert.equal(await seen(him.id), had, 'called back, and still known');
  const sent = async () => JSON.parse(JSON.stringify(await ask('recruit'))) as unknown, last = await sent(); const { file } = (await ask('saves'))[0]!; await ask('close'); await ask('open', { file }); assert.deepEqual(await sent(), last); assert.equal(await seen(him.id), had);
  await ask('profile.delete', { id: made.id }); assert.deepEqual([(await ask('recruit')).profiles, (await ask('deals')).task], [[], {}]); g.close();
});
