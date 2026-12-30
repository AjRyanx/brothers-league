/** Club Finances (v1), step 2: the deals pay what "Sponsors" paid, a manager signs his own, the shirt and ground carry the names, and a season ends with bonuses and new offers. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { INCOME } from '@bl/engine';
import { Crew, Game } from '../src/index.ts';
import { playOut } from './playout.ts';

test('deals, offers, names, a June with bonuses and offers, and a July', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-sponsors-')), crew = new Crew(), g = new Game(join(dir, 'a'), crew);
  try {
    g.create('Deals', 'deals', [{ name: 'Leo', g: 'm', face: 1, club: 10 }, { name: 'Sam', g: 'm', face: 2, club: 3 }]);
    const ask = <T extends Parameters<Game['run']>[0]>(c: T, a?: Parameters<Game['run']>[1], who = 1) => g.run(c, a as never, who);
    const before = (await g.run('ahead', undefined, 1))!, v = (await g.run('sponsors', undefined, 1))!;
    assert.equal(v.slots.length, 3); assert.equal(v.slots[0]!.offers!.length, 3); assert.ok(!v.slots[1]!.offers && !v.slots[2]!.offers, 'only the shirt is open at the start');
    assert.equal(v.year, v.slots.reduce((n, c) => n + c.now.year, 0));
    // the ticket price is chosen before the first match, and each level says what it would bring
    const [cheap, normal, dear] = v.price.levels; assert.equal(v.price.now, 'normal'); assert.ok(!v.price.locked);
    assert.ok(cheap!.full > normal!.full && dear!.full < normal!.full && cheap!.tickets < normal!.tickets && cheap!.shirts > normal!.shirts, JSON.stringify(v.price.levels));
    assert.equal((await g.run('sponsor.price', { level: 'dear' }, 2))!.price.now, 'dear');
    assert.ok(before.come.shirts > 0 && before.come.tv > 0 && before.come.tickets > 0);
    assert.ok((await g.run('home', undefined, 1)).inbox.some((m) => m.link === 'sponsors'));
    // the long one: money today, the name on the shirt, and nobody else's deals change
    const money = (await g.run('money', undefined, 1)).money, other = (await g.run('sponsors', undefined, 2))!, long = v.slots[0]!.offers![2]!;
    const after = (await g.run('sponsor.sign', { slot: 'shirt', pick: 2 }, 1))!;
    assert.equal(after.slots[0]!.now.firm, long.firm); assert.equal((await g.run('money', undefined, 1)).money, money + long.down!);
    const kits = (await g.run('world', undefined, 2)).find((c) => c.id === 10)!.kits; assert.equal(kits.home.sponsor, long.firm); assert.equal(kits.third.sponsor, long.firm);
    assert.deepEqual(await g.run('sponsors', undefined, 2), other);
    await assert.rejects(ask('sponsor.sign', { slot: 'shirt', pick: 0 } as never), /not there/);
    assert.notEqual((await g.run('ahead', undefined, 1))!.june, before.june);
    // closed and opened, it is all as it was
    const file = (await g.run('saves', undefined, 1))[0]!.file; await g.run('close', undefined, 1); await g.run('open', { file }, 1);
    assert.deepEqual(await g.run('sponsors', undefined, 1), after);
    // the season is over at once, and 1 June comes
    await g.run('close', undefined, 1); playOut(join(dir, 'a', file), '2027-05-20'); await g.run('open', { file }, 1);
    for (let i = 0; i < 10 && (await g.run('home', undefined, 1)).date < '2027-06-02'; i++) await g.run('continue', { to: '2027-06-03' }, 1);
    const june = (await g.run('sponsors', undefined, 2))!;
    assert.ok(june.price.locked, 'the season has begun'); await assert.rejects(ask('sponsor.price', { level: 'cheap' } as never, 2), /season has begun/);
    const year = await g.run('books', undefined, 1), sum = (k: 'tickets' | 'tv' | 'tvPlace' | 'tvLive' | 'shirts') => year.reduce((n, r) => n + r[k], 0);
    assert.ok(sum('tvPlace') > 0 && sum('shirts') > 0, 'the jump to May books one month of football');
    console.log('season to June', { tickets: sum('tickets'), tv: sum('tv'), place: sum('tvPlace'), shown: sum('tvLive'), shirts: sum('shirts') });
    const [, men] = [0, (await g.run('squad', {}, 1)) as unknown as { id: number }[]], sold = await Promise.all(men.map(async (p) => (await g.run('player', { id: p.id }, 1)).shirts ?? 0)); console.log('his best sellers', sold.sort((a, b) => b - a).slice(0, 3));
    assert.ok(june.slots[0]!.offers, 'his shirt deal ran out: three offers'); assert.equal(june.slots[0]!.now.ends, '2027-06-30');
    const ground = june.slots[2]!; assert.ok(!ground.offers, 'the ground runs longer');
    const signed = (await g.run('sponsor.sign', { slot: 'shirt', pick: 1 }, 2))!; assert.ok(signed.slots[0]!.next, 'it begins on 1 July'); assert.equal(signed.slots[0]!.now.firm, june.slots[0]!.now.firm);
    for (let i = 0; i < 30 && (await g.run('home', undefined, 1)).year === 2026; i++) await g.run('continue', undefined, 1);
    assert.equal((await g.run('home', undefined, 1)).year, 2027);
    const july = (await g.run('sponsors', undefined, 2))!, mine = (await g.run('sponsors', undefined, 1))!;
    assert.equal(july.slots[0]!.now.firm, signed.slots[0]!.next!.firm); assert.ok(!july.slots[0]!.offers && !july.slots[0]!.next);
    assert.equal((await g.run('world', undefined, 1)).find((c) => c.id === 3)!.kits.home.sponsor, july.slots[0]!.now.firm);
    assert.equal(mine.slots[0]!.now.firm, long.firm, 'a long deal goes on');
    const books = await g.run('books', undefined, 2); console.log('June books', books.filter((r) => r.month === '2027-06').map((r) => [r.sponsors, r.prize]), 'year pays', v.year, '->', mine.year);
  } finally { g.close(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
});
