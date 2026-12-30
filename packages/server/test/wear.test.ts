/** A manager wears what he chose, also after the game was closed. What is not an outfit is a suit. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fullBody, makeLook, type Wear, WEAR_COLOURS, type WearName, wearOf } from '@bl/art';
import { Crew, Game } from '@bl/server';
import { serve } from '../src/http.ts';
import { Screen } from './screen.ts';

test('only real outfits are kept, in colours that exist', () => {
  assert.deepEqual(wearOf({ is: 'jumper', c: 7 }), { is: 'jumper', c: 2 }); assert.deepEqual(wearOf({ is: 'tracksuit', c: 3, more: 1 }), { is: 'tracksuit', c: 0 }); assert.deepEqual(wearOf({ is: 'shirt', c: -1.5 }), { is: 'shirt', c: 0 });
  for (const x of [undefined, null, 'suit', {}, { is: 'toString', c: 0 }, { is: '<svg>' }]) assert.equal(wearOf(x), undefined);
});
test('every outfit is drawn in its own way, and nobody else changes', () => {
  const look = makeLook('wear', 'ENG', 40), draw = (wear?: Wear, clothes: 'suit' | 'tracksuit' = 'suit') => fullBody({ id: 1, look: { ...look, ...(wear && { wear }) }, age: 40, clothes, colours: ['#1c4f9e', '#f0c419'] }, 400), all = (Object.keys(WEAR_COLOURS) as WearName[]).flatMap((is) => (WEAR_COLOURS[is].length ? WEAR_COLOURS[is] : [0]).map((_, c) => draw({ is, c })));
  assert.equal(new Set(all).size, all.length); assert.equal(draw({ is: 'suit', c: 1 }), draw(), 'the suit from before there was a choice'); assert.equal(draw({ is: 'jumper', c: 0 }, 'tracksuit'), draw(undefined, 'tracksuit'));
});
test('the outfit of a manager is in his save', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-wear-')), game = new Game(dir, new Crew(1)), again = new Game(dir, new Crew(1));
  try {
    await game.run('new', { name: 'Test', manager: 'Dan', seed: 'seven', club: 1, g: 'f', face: 2, wear: { is: 'jumper', c: 3 } });
    const [save] = await game.run('saves', undefined); assert.deepEqual(save!.look.wear, { is: 'jumper', c: 3 }); await game.close();
    await again.run('open', { file: save!.file }); assert.deepEqual(again.league()!.seats[0]!.look.wear, { is: 'jumper', c: 3 });
    await again.run('new', { name: 'Other', manager: 'Dan', seed: 'eight', club: 1, g: 'm', face: 2, wear: { is: 'crown', c: 1 } as unknown as Wear }); assert.equal(again.league()!.seats[0]!.look.wear, undefined);
  } finally { await game.close(); await again.close(); rmSync(dir, { recursive: true, force: true }); }
});
test('in a league each brother sees what the others wear, before and after the start', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-wear-')), site = await serve(new Game(dir, new Crew(1)), dir, 0, { log: () => {} }, () => ['127.0.0.1']), host = await Screen.at(`http://127.0.0.1:${site.port}`);
  try {
    const clubs = await host.ask('host.clubs', { seed: 'seven' }), place = await host.ask('host.new', { title: 'League', seed: 'seven', name: 'Dan', g: 'm', face: 1, wear: { is: 'open', c: 2 }, pin: '1111', club: clubs[0]!.id }), sam = await Screen.at(place.lobby!.addresses![0]!);
    await sam.ask('join.code', { code: place.lobby!.code! }); assert.deepEqual((await sam.ask('lobby.face', { g: 'f', face: 3, wear: { is: 'shirt', c: 1 } })).wear, { is: 'shirt', c: 1 });
    await sam.ask('join.new', { name: 'Sam', g: 'f', face: 3, wear: { is: 'tracksuit', c: 0 }, pin: '2222', club: clubs[1]!.id });
    const worn = (s: Screen) => s.lobby!.people.map((p) => p.look.wear?.is); await host.until(() => host.lobby?.people.length === 2); assert.deepEqual(worn(host), ['open', 'tracksuit']);
    await host.ask('host.start'); await sam.until(() => sam.lobby?.started); assert.deepEqual(worn(sam), ['open', 'tracksuit']); sam.w.close();
  } finally { host.w.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
