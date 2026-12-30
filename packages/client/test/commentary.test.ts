import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Cue, LiveNow, LiveStart } from '@bl/server/protocol';
import { Booth, type Index } from '../src/match/commentary.ts';
import { script } from '../../tools/commentary/script.ts';

const lines = new Map(script().map((l) => [l.id, l])), index: Index = Object.fromEntries([...lines].map(([id, l]) => [id, 0.35 + l.text.length * 0.062]));
function box(names = 'Hartley Dawson Mercer') {
  const heard: string[] = []; let hushed = 0;
  const list = (t: number) => names.split(' ').map((n, i) => ({ id: t * 10 + i + 1, name: `Sam ${n}` })), live = { home: 1, away: 2, time: '15:00', players: [list(0), list(1)], bench: [[], []] } as unknown as LiveStart;
  const b = new Booth({ say: (id) => heard.push(id), hush: () => { hushed++; } }, index, live, { club: (id) => (id === 1 ? 'Penhallow' : 'Severn Quay'), ground: 'Tin Lane' }, [], () => 0.1);
  const now = (more: Partial<LiveNow> = {}) => b.now({ phase: 'play', minute: 30, half: 1, score: [0, 0], stats: [{ pos: 1, sh: 5 }, { pos: 1, sh: 5 }], on: [], speed: 1, ...more } as unknown as LiveNow), run = (s: number) => { for (let i = 0; i < s * 20; i++) b.tick(0.05); }, cue = (c: Partial<Cue>) => b.cues([{ side: 0, ...c } as Cue]);
  now(); return { b, heard, now, run, cue, hushed: () => hushed, groups: () => heard.map((id) => id.split('/')[0]) };
}
test('a goal is called at once, whoever is talking, then who, the score and why', () => {
  const g = box(); g.cue({ kind: 'dead', what: 'corner', player: 1 }); g.run(1); assert.equal(g.groups()[0], 'corner');
  g.cue({ kind: 'goal', player: 1, score: [1, 0], nth: 1, metres: 9, from: 'high cross', how: 'header' }); g.run(0.1);
  assert.equal(g.hushed(), 1); assert.ok(g.groups()[1]!.startsWith('goal')); g.run(20);
  assert.ok(g.heard.includes('name.shout/hartley')); assert.ok(g.heard.includes('goal.lead/penhallow')); assert.ok(g.groups().includes('goal.head.co'));
});
test('the score is what it is, with the side in front first, and a comeback is one', () => {
  const g = box(), goal = (side: 0 | 1, score: [number, number], nth = 1) => { g.heard.length = 0; g.cue({ kind: 'goal', side, player: side * 10 + 1, score, nth, metres: 12 }); g.run(25); return g.heard; };
  goal(1, [0, 1]); assert.ok(goal(0, [1, 1]).includes('goal.level/penhallow') && g.heard.includes('score/1-1'));
  const l = goal(0, [2, 1], 2); assert.ok(l.some((x) => x.startsWith('goal.turned')) && l.includes('score/2-1'));
  goal(1, [2, 2], 2); assert.ok(goal(1, [2, 3], 3).some((x) => x.startsWith('goal.three'))); assert.ok(g.heard.includes('score/3-2'));
});
test('small things never break off big ones, and what is too late is not said', () => {
  const g = box(); g.cue({ kind: 'goal', player: 1, score: [1, 0], nth: 1, metres: 9 }); g.run(0.2); const n = g.hushed();
  g.cue({ kind: 'won', player: 2 }); g.cue({ kind: 'cross', player: 2 }); g.run(25); assert.equal(g.hushed(), n); assert.ok(!g.groups().some((x) => x!.startsWith('play.')));
});
test('a name nobody has recorded is left out, and the line still makes sense', () => {
  const g = box('Nobody Known Here'); g.cue({ kind: 'goal', player: 1, score: [1, 0], nth: 1, metres: 9 }); g.run(20); assert.ok(g.heard.length >= 3); assert.ok(!g.groups().some((x) => x!.startsWith('name')));
});
test('nothing is said twice while there is something else to say', () => {
  const g = box(), all = [...lines.keys()].filter((id) => id.startsWith('wide.big/')).length; for (let i = 0; i < all; i++) { g.cue({ kind: 'wide', big: true, player: 1 }); g.run(12); }
  const said = g.heard.filter((id) => id.startsWith('wide.big/')); assert.equal(new Set(said).size, all);
});
test('every group the commentators ask for is written, and every one that is written can be said', () => {
  const code = readFileSync(new URL('../src/match/commentary.ts', import.meta.url), 'utf8'), groups = new Set([...lines.values()].map((l) => l.group)), built = /^(hello|foul|play|yellow|name|goal)\./;
  for (const g of groups) assert.ok(code.includes(`'${g}'`) || built.test(g), `${g} is never used`);
  for (const [, g] of code.matchAll(/'((?:goal|save|wide|half|full|late|clock|sub|red|pen|shot|quiet|block|post|offside|injury|corner|free)(?:\.[a-z]+)+)'/g)) assert.ok(groups.has(g!), `${g} is not written`);
});
test('every recording is there, with its words', { skip: !existsSync(new URL('../public/voice/index.json', import.meta.url)) }, () => {
  const at = new URL('../public/voice/', import.meta.url), have = JSON.parse(readFileSync(new URL('index.json', at), 'utf8')) as Index;
  for (const id of lines.keys()) { assert.ok(have[id]! > 0.15, `${id} has no length`); assert.ok(existsSync(new URL(`${id}.m4a`, at)), id); }
});
