import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import type { Cue, LiveNow } from '@bl/server/protocol';
import { MatchSound, type Name, type Play } from '../src/match/sound.ts';

function ground() {
  const heard: [Name, Play][] = [], loops = new Map<Name, number>();
  const sound = new MatchSound({ play: (n, how = {}) => { heard.push([n, how]); }, loop: (n, level) => { loops.set(n, level); }, end: () => {} }, () => 0.5);
  /** the news, and what the picture has got to: a goal for each that has been added to the score, and the rest */
  let last: [number, number] = [0, 0];
  const now = (phase: LiveNow['phase'], score: [number, number] = last, events: Cue[] = [], minute = 20): string[] => {
    heard.length = 0; sound.now({ phase, score, minute, half: 1 } as LiveNow);
    sound.cues([...([0, 1] as const).filter((t) => score[t] > last[t]).map((side): Cue => ({ kind: 'goal', side })), ...events]); last = score; return heard.map(([n]) => n);
  };
  return { sound, heard, loops, now };
}

test('a kick makes no sound: the news alone is heard only as the crowd and the whistle', () => {
  const g = ground();
  assert.deepEqual(g.now('play'), []);
  assert.deepEqual(g.now('play'), []);
});

test('the crowd belongs to the home team', () => {
  const g = ground();
  g.now('play');
  const home = g.now('play', [1, 0]), loud = g.heard.find(([n]) => n.startsWith('roar'))![1];
  assert.ok(home.includes('net') && loud.gain! > 1 && !loud.muffled);
  g.now('play', [1, 1]);
  const away = g.heard.find(([n]) => n.startsWith('roar'))![1];
  assert.ok(away.muffled && away.gain! < 0.5);
});

test('a near miss, the post, the whistle and the boos', () => {
  const g = ground();
  g.now('play');
  assert.ok(g.now('play', [0, 0], [{ kind: 'post', side: 0 }]).includes('post'));
  g.sound.tick(10, 0);
  assert.ok(g.now('play', [0, 0], [{ kind: 'wide', side: 0, big: true }]).some((n) => n.startsWith('ooh')));
  assert.ok(g.now('play', [0, 0], [{ kind: 'red', side: 0 }]).some((n) => n.startsWith('boo')));
  assert.ok(g.now('play', [0, 0], [{ kind: 'off', side: 1 }]).includes('whistle'));
  assert.ok(g.now('play', [0, 0], [{ kind: 'pen', side: 0 }]).includes('whistle'));
  g.sound.tick(10, 0);
  assert.ok(g.now('half-time').includes('whistle'));
  assert.ok(g.now('play').includes('whistle'));
  assert.ok(g.now('full time', [0, 1]).includes('whistlelong'));
});

test('the ground is louder as a goal comes near, and there is a whistle for the kick-off after it', () => {
  const g = ground();
  g.now('play');
  g.sound.tick(1, 1);
  assert.ok(g.loops.get('tense')! > 0.5);
  g.now('play', [1, 0]);
  g.sound.tick(30, 0);
  g.heard.length = 0;
  g.sound.centre(); g.sound.centre();
  assert.deepEqual(g.heard.map(([n]) => n), ['whistle']);
});

test('every recording is there, and its maker is named', () => {
  const g = ground(), at = (f: string) => new URL(`../public/sound/${f}`, import.meta.url);
  for (const n of ['bed', 'tense', 'roar1', 'roar2', 'ooh1', 'ooh2', 'ooh3', 'ooh4', 'applause', 'boo1', 'boo2', 'chant1', 'drums1', 'drums2', 'swell', 'whistle', 'whistlelong', 'net', 'post']) assert.ok(existsSync(at(`${n}.m4a`)), n);
  assert.ok(existsSync(at('CREDITS.md')));
  g.sound.end();
});
