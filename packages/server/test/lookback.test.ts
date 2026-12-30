/** Looking back at signings, profiles and the two judges. It belongs to one manager, and a save keeps it. Plan: Moneyball (v1), step 5. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { LOOKBACK } from '@bl/engine';
import { Crew } from '../src/crew.ts';
import { openSave } from '../src/db.ts';
import { Game } from '../src/game.ts';
import type { Command, Commands } from '../src/protocol.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-lookback-')), crew = new Crew(2), both = new Set([1, 2]);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('after twelve matches a signing, a profile and the judges are looked back at', async () => {
  const g = new Game(join(dir, 'a'), crew); g.summer = false;
  g.create('Back', 'back', [{ name: 'Leo', g: 'm', face: 1, club: 10 }, { name: 'Anton', g: 'm', face: 2, club: 9 }]);
  const ask = <K extends Command>(c: K, a?: Commands[K][0], who = 1) => g.run(c, a as Commands[K][0], who);
  const file = (await ask('saves'))[0]!.file, look = <T>(act: (db: ReturnType<typeof openSave>) => T): T => { const db = openSave(join(dir, 'a', file)); try { return act(db); } finally { db.close(); } };
  const again = async (change: (x: any) => void) => { await ask('close'); look((db) => { const x = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j); change(x); db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(x)); }); await ask('open', { file }); };
  const none = await ask('record'); assert.deepEqual([none.signings, none.profiles, none.staff.analyst.n], [[], [], 0]);
  // somebody without a club comes next morning, and one of another club gets an offer that is far too low
  const market = await ask('market'), money = await ask('money'), free = market.filter((p) => p.club === undefined && !p.abroad && p.wants * 1.3 < money.wages - money.bill).sort((a, b) => b.wants - a.wants)[0]!, other = market.find((p) => p.club !== undefined && p.club > 11 && p.price > 1e6 && p.price < 9e6)!;
  const form = await ask('deal', { player: free.id }), wants = form.asksClause ? form.wantsWith : form.wants;
  await ask('offer', { player: free.id, fee: 0, wage: Math.round(Math.min(wants * 1.3, form.wages)), ends: form.ends.at(-1)!, clause: !!form.asksClause } as Commands['offer'][0]);
  await g.matchday(both); let r = await ask('record'); assert.equal(r.signings.length, 1, 'he joined'); const [him] = r.signings; assert.equal(him!.id, free.id); assert.equal(him!.fee, 0); assert.equal(him!.found, undefined); assert.ok(him!.here);
  assert.equal((await ask('record', undefined, 2)).signings.length, 0, 'nobody else sees it');
  for (let i = 0; i < 4; i++) await g.matchday(both);
  const draft = (await ask('recruit')).drafts.find((d) => d.role === 'winger')!; await ask('profile.save', { name: 'Wide', work: draft.work, parts: draft.parts }); await ask('follow', { player: other.id, on: true });
  await g.matchday(both); r = await ask('record'); const [p] = r.profiles; assert.equal(p!.open!.men.length, 5); assert.equal(p!.tests.length, 0); assert.equal(p!.open!.left, LOOKBACK.after - 1);
  // eight matches go by at once: everything that waits began earlier, and the staff know the man who joined, who hardly plays
  await again((x) => { x.fresh[1][free.id] = 0; x.signed[1][0].played -= 8; x.trials[1][p!.id].open.round -= 8; for (const c of x.staff[1].said) if (c.other) c.seen -= 8; });
  for (let i = 0; i < 5; i++) await g.matchday(both);
  r = await ask('record'); const [q] = r.signings, t = r.profiles[0]!.tests[0]!;
  assert.ok(q!.found || q!.left, 'he is judged'); if (q!.found) { assert.ok(q!.found.of >= LOOKBACK.after && q!.found.apps <= q!.found.of && q!.found.is >= 0.5 && q!.found.is <= 5); assert.ok(q!.found.why.length >= 1 && q!.found.why.length <= 3); const mail = look((db) => db.prepare('SELECT body FROM inbox WHERE link = ?').all(`record/${free.id}`)); assert.equal(mail.length, 1, 'one letter'); }
  assert.ok(t.of >= 3 && t.of <= 5 && t.held <= t.of && t.usual > 0 && t.usual < 100);
  // the two are also judged on men who play for others, and that says nothing about them one by one
  const s = r.staff; assert.ok(s.scout.n >= 1 && s.scout.right <= s.scout.n); const scout = (await ask('staff')).people.find((x) => x.job === 'scout')!; assert.deepEqual(scout.judged, s.scout); assert.ok(s.scout.calls && s.scout.calls.sign.n + s.scout.calls.leave.n >= 1 && s.scout.calls.sign.right <= s.scout.calls.sign.n && s.scout.calls.leave.right <= s.scout.calls.leave.n, 'sign him and leave him are judged'); assert.ok(!scout.said!.some((c) => c.id === other.id)); assert.ok(!JSON.stringify(r).includes('miss') && !JSON.stringify(await ask('staff')).includes('"kinds"'));
  const sent = JSON.stringify(r); await ask('close'); await ask('open', { file }); assert.deepEqual(JSON.parse(JSON.stringify(await ask('record'))), JSON.parse(sent));
  // a changed profile starts again, a deleted one is forgotten
  await ask('profile.save', { id: p!.id, name: 'Wide', work: draft.work, parts: draft.parts.slice(0, 3) }); await g.matchday(both); assert.deepEqual((await ask('record')).profiles[0]!.tests, []);
  await ask('profile.delete', { id: p!.id }); assert.deepEqual((await ask('record')).profiles, []); g.close();
});
