/** Money jobs in the hands of the staff, always inside the manager's limits. Plan: Staff (v1), step 5. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { Crew } from '../src/crew.ts';
import { openSave } from '../src/db.ts';
import { Game } from '../src/game.ts';
import type { JobsPage } from '../src/protocol.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-purse-')), crew = new Crew(2);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const two = [{ name: 'Leo', g: 'm' as const, face: 1, club: 10 }, { name: 'Anton', g: 'm' as const, face: 2, club: 9 }];
const start = (name: string) => { const g = new Game(join(dir, name), crew); g.walk = 0; g.summer = false; g.create(name, 'window', two); return g; };
const again = async (g: Game) => { const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1); await g.run('open', { file }, 1); };
/** a league whose men have played before, so that the analyst has numbers */
const played = async (name: string) => { const g = start(name), { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1); const db = openSave(join(dir, name, file)); db.exec("UPDATE player_seasons SET state_json = json_set(state_json, '$.memory.seen', 25)"); db.close(); await g.run('open', { file }, 1); return g; };
/** day by day, as his Continue button does it */
const on = async (g: Game, days: number, each: () => Promise<void> = async () => undefined) => { for (let i = 0; i < days; i++) { const h = await g.run('home', undefined, 1); if (h.next && h.next.date <= h.date) break; await g.run('continue', { to: new Date(Date.parse(h.date) + 864e5).toISOString().slice(0, 10) }, 1); await each(); } };
const said = (d: JobsPage, job: string) => d.did.filter((x) => x.job === job).map((x) => x.text);

test('all money jobs are his own at the start, limits are kept, checked and private, and no football switch moves money', async () => {
  const g = start('limits'), a = await g.run('jobs', undefined, 1); assert.deepEqual(a.money.jobs.map((j) => [j.job, j.hand]), [['renew', 'me'], ['offers', 'me'], ['lend', 'me'], ['buy', 'me']]);
  const all = await g.run('jobs.set', { all: true }, 1); assert.ok(all.money.jobs.every((j) => j.hand === 'me'));
  for (const bad of [{ job: 'buy', limits: { one: -1 } }, { job: 'buy', limits: { positions: ['XX'] } }, { job: 'offers', limits: { share: 1 } }, { job: 'renew', limits: { years: 9 } }, { job: 'renew', limits: { nonsense: 1 } }, { job: 'eleven', limits: {} }]) await assert.rejects(g.run('jobs.limits', bad as never, 1), /limit|can do that/);
  const him = a.money.men[3]!.id; await g.run('jobs.limits', { job: 'offers', limits: { share: 110, never: [him, 1] } }, 1); await g.run('jobs.limits', { job: 'buy', limits: { one: 3e6, positions: ['ST'] } }, 1); await again(g);
  const b = await g.run('jobs', undefined, 1); assert.deepEqual(b.money.limits.offers, { share: 110, never: [him] }); assert.equal(b.money.limits.buy.one, 3e6); assert.deepEqual((await g.run('jobs', undefined, 2)).money.limits.offers, { share: 100, never: [] });
  await g.run('jobs.set', { job: 'buy', to: 'he' }, 1); assert.match(said(await g.run('jobs', undefined, 1), 'buy').join(), /no numbers yet/); assert.equal((await g.run('deals', undefined, 1)).offers.length, 0);
  assert.ok(!/quality|blind|level/.test(JSON.stringify([b.money, (await g.run('home', undefined, 1)).hands]))); g.close();
});
test('a window where the staff do it: nothing breaks a limit, and what they did is on the list', async () => {
  const g = await played('window'), money = (await g.run('deals', undefined, 1)), before = await g.run('squad', undefined, 1); assert.ok(money.window);
  await g.run('jobs.limits', { job: 'buy', limits: { one: 6e6, window: 9e6, age: 29 } }, 1); await g.run('jobs.limits', { job: 'offers', limits: { share: 90, never: [before[0]!.id] } }, 1);
  for (const p of before.filter((q) => q.position !== 'GK').sort((x, y) => (x.ovr ?? 0) - (y.ovr ?? 0)).slice(0, 4)) await g.run('list', { player: p.id, price: 5e5 }, 1);
  for (const job of ['renew', 'offers', 'lend', 'buy'] as const) await g.run('jobs.set', { job, to: 'he' }, 1);
  const worth = new Map<number, number>();
  await on(g, 38, async () => { const d = await g.run('deals', undefined, 1); for (const b of d.bids) if (b.worth !== undefined) worth.set(b.id, b.worth); const j = await g.run('jobs', undefined, 1); assert.ok(j.money.spent === undefined || j.money.spent <= 9e6); assert.ok(!d.bids.some((b) => b.state === 'open' && (b.kind === 'list' || b.kind === 'ask')), 'he answers the same morning'); });
  const d = await g.run('deals', undefined, 1), j = await g.run('jobs', undefined, 1), his = (await g.run('home', undefined, 1)).hands!.his, wages = j.money.limits.renew.wage;
  console.log(j.did.map((x) => `${x.date} ${x.name}: ${x.text}`)); console.log('bids', d.bids.map((b) => `${b.kind} ${b.name} ${b.fee} ${b.state} ${b.named ?? ''}`));
  for (const o of d.offers) { assert.ok(his.includes(o.id)); assert.ok(o.fee <= 6e6 && o.club !== 9, 'inside the limit, and never a brother'); } assert.ok(d.offers.length > 0 && said(j, 'buy').length > 0, 'he buys');
  assert.ok(d.offers.filter((o) => o.state === 'done').reduce((n, o) => n + o.fee, 0) <= 9e6);
  for (const b of d.bids) if (b.state === 'done' && b.kind !== 'loan') { assert.notEqual(b.player, before[0]!.id); }
  const squad = await g.run('squad', undefined, 1); assert.ok(squad.length >= 18 && squad.length <= 30); assert.ok(squad.filter((p) => p.position === 'GK').length >= 2); assert.deepEqual((await g.run('home', undefined, 1)).problems, []); assert.ok(wages > 0);
  assert.equal((await g.run('jobs', undefined, 2)).did.filter((x) => ['renew', 'offers', 'lend', 'buy'].includes(x.job)).length, 0, 'nothing for a brother who handed over nothing');
  await again(g); assert.deepEqual((await g.run('jobs', undefined, 1)).did, j.did); assert.deepEqual((await g.run('deals', undefined, 1)).offers.map((o) => [o.id, o.state]), d.offers.map((o) => [o.id, o.state])); g.close();
});
test('prepare it: they ask, a yes moves money inside the limit, and an old yes above a new limit is refused', async () => {
  const g = await played('asks'); for (const job of ['renew', 'offers', 'lend', 'buy'] as const) await g.run('jobs.set', { job, to: 'ask' }, 1);
  const h = await g.run('home', undefined, 1); console.log('asks', h.ideas!.map((i) => `${i.job}: ${i.title} ${i.text}`)); assert.ok(h.ideas!.some((i) => i.job === 'buy') && h.ideas!.some((i) => i.job === 'renew'));
  assert.equal((await g.run('deals', undefined, 1)).offers.length, 0, 'nothing happens without a yes'); const buy = h.ideas!.find((i) => i.job === 'buy')!; await g.run('jobs.answer', { id: buy.id, yes: true }, 1); assert.equal((await g.run('deals', undefined, 1)).offers.length, 1);
  await assert.rejects(g.run('jobs.answer', { id: buy.id, yes: true }, 1), /no longer open/); await assert.rejects(g.run('jobs.answer', { id: h.ideas!.find((i) => i.job === 'renew')!.id, yes: true }, 2), /no longer open/);
  await g.run('jobs.limits', { job: 'renew', limits: { wage: 0 } }, 1); assert.ok(!(await g.run('home', undefined, 1)).ideas!.some((i) => i.job === 'renew'), 'a new limit takes the old question back'); await again(g); assert.equal((await g.run('deals', undefined, 1)).offers.length, 1); g.close();
});
