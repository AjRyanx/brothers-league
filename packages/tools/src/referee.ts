/** Finds one decision of the referee of each kind in real matches and writes them for the try-out page /referee.html. Run it again after a change to `referee.ts` or `FRAME`. */
import { writeFileSync } from 'node:fs';
import { awayChoice, keeperKit, makeBadges, makeKits, makeLook } from '@bl/art';
import { ageAt, assistantSheet, choiceOf, type Club, type MatchRecord, makeWorld, openRound, type Ready, startSeason, TUNED } from '@bl/engine';
import { createRng } from '@bl/shared';
import { LiveMatch } from '@bl/server';
import { type ClubView, FRAME, type LiveNow, type LivePlayer, type LiveStart } from '@bl/server/protocol';

type Player = Club['squad'][number];
const seed = 'referee', world = makeWorld(createRng(seed), seed), x = startSeason(world, 1, [10]), badges = makeBadges(world.clubs, seed), sheet = (club: number) => assistantSheet(x, club), readies = openRound(x, new Map([[10, choiceOf(x, 10, sheet(10))]])) as Ready[];
const club = (id: number): Club => world.clubs.find((c) => c.id === id)!, kits = (id: number) => makeKits(`${seed}/${club(id).name}`, club(id).colours);
const view = (id: number): ClubView => { const c = club(id); return { id, name: c.name, short: c.short, division: c.division, colours: c.colours, badge: badges[world.clubs.indexOf(c)]!, kits: kits(id), ground: c.ground, capacity: c.capacity, stands: [1, 1, 1, 1], ovr: 70, style: 'balanced', shape: '' } as unknown as ClubView; };
const person = (p: Player): LivePlayer => ({ id: p.id, name: p.name, number: p.number, look: makeLook(`${seed}/${p.id}/${p.name}`, p.nationality, ageAt(p, world.year), 'm', p.attributes.strength), age: ageAt(p, world.year), apps: 12, goals: p.id % 7, assists: p.id % 4 });
function start(r: Ready): LiveStart {
  const h = kits(r.home), a = kits(r.away), away = a[awayChoice(h, a)], k0 = keeperKit(h.home, away, h.keeper), k1 = keeperKit(away, h.home, a.keeper, k0);
  return { round: 1, home: r.home, away: r.away, side: 0, watching: true, may: 'nothing', beside: false, kits: [h.home, away], keepers: [k0, k1], players: [r.lineups[0].xi.map(person), r.lineups[1].xi.map(person)], bench: [r.lineups[0].bench.map(person), r.lineups[1].bench.map(person)], attendance: Math.round(club(r.home).capacity * 0.9), date: '2026-10-10', time: '15:00', others: [] };
}
const BEFORE = 22, AFTER = 52;
/** the first that fits is the kind it is shown as */
const KINDS: [string, (e: MatchRecord, card: MatchRecord | undefined) => boolean][] = [
  ['second', (e, c) => c?.outcome === 'second' && !e.factors!.air], ['dangerous', (e) => e.why === 'dangerous' && !e.factors!.air], ['chance', (e, c) => c?.why === 'chance' && c.outcome === 'red'],
  ['penalty held', (e) => e.outcome === 'penalty' && !!e.factors!.holds], ['penalty', (e) => e.outcome === 'penalty' && !e.factors!.air], ['back', (e) => e.action === 'call'], ['later', (e, c) => e.outcome === 'advantage' && !!c], ['advantage', (e) => e.outcome === 'advantage'],
  ['persistent', (e) => e.why === 'persistent'], ['promising', (e, c) => e.why === 'promising' && !!c], ['reckless', (e) => e.why === 'reckless' && !e.factors!.air], ['hold', (e) => !e.why && !!e.factors!.holds], ['air', (e) => !e.why && !!e.factors!.air], ['slide', (e) => !e.why && e.factors!.speed! > 2.2], ['free', (e) => !e.why && e.factors!.speed! <= 2.2],
];
const found = new Map<string, object>(), clubs = new Map<number, ClubView>();
for (let n = 0; n < 160 && found.size < KINDS.length; n++) {
  const base = readies[n % readies.length]!, ready: Ready = { ...base, seed: base.seed + n * 7919 }, g = new LiveMatch(ready, 0); g.finish();
  const list = g.m.rec.filter((e) => e.action === 'foul' || (e.action === 'call' && e.outcome === 'brought back')), steps: number[] = [], id = (i: number) => g.frame(i)[FRAME.call]! * 100 + g.frame(i)[FRAME.call + 1]!;
  for (let i = 1; i < g.frames; i++) if (id(i) && id(i) !== id(i - 1)) steps.push(i);
  // two at once cannot be told apart: such a match is left out
  if (steps.length !== list.length) continue;
  for (const [k, e] of list.entries()) {
    const at = steps[k]!, next = g.m.rec.slice(g.m.rec.indexOf(e)).find((r) => r.action === 'foul' && r !== e), card = g.m.rec.slice(g.m.rec.indexOf(e), next ? g.m.rec.indexOf(next) : undefined).find((r) => r.action === 'card' && r.who === e.who && r.team === e.team), key = KINDS.find(([, fits]) => fits(e, card))?.[0];
    if (!key || found.has(key) || at < BEFORE + 4 || at + AFTER >= g.frames || g.frame(at + AFTER)[47]! < g.frame(at)[47]! || (e.action === 'foul' && e.outcome === 'advantage' && g.frame(at)[47]! / 4 > 5300)) continue;
    // up to there once more, for what the screens know at every moment
    const live = new LiveMatch(ready, 0); let from = 0; const news: [number, LiveNow][] = [], first = at - BEFORE;
    while (live.head < at + AFTER && !live.over) { live.advance(0.05); if (live.phase === 'half-time') live.resume(); const { seen, ...now } = live.now(from, null); from = seen; if (live.head >= first && (!news.length || now.events.length)) news.push([news.length ? live.head - first : 0, { ...now, events: news.length ? now.events : [], replay: undefined, cheer: undefined }]); }
    if (!news.length) continue;
    const data = Buffer.concat(Array.from({ length: BEFORE + AFTER }, (_, i) => { const f = g.frame(first + i); return Buffer.from(f.buffer, f.byteOffset, FRAME.size * 2); }));
    for (const c of [ready.home, ready.away]) clubs.set(c, view(c));
    const source = e.action === 'call' ? g.m.rec.slice(0, g.m.rec.indexOf(e)).findLast((r) => r.action === 'foul' && r.who === e.who && r.team === e.team) ?? e : e, facts = source.factors ?? {}, all = [...g.m.P, ...g.m.gone], name = (t: number, num?: number) => all.find((p) => p.t === t && p.num === num)?.n ?? '', by = name(e.team, e.who), on = name(1 - e.team, e.second);
    found.set(key, { key, live: start(ready), news, at: BEFORE, facts, by, on, ruling: { outcome: source.outcome, ...(source.why && { why: source.why }), ...(card && { card: card.outcome, for: card.why }) }, frames: data.toString('base64') });
    console.log(`${key}: ${news.flatMap(([, w]) => w.events.map((v) => v.text)).join(' / ')}`);
  }
}
const missing = KINDS.filter(([k]) => !found.has(k)); if (missing.length) console.log(`Not found: ${missing.map(([k]) => k).join(', ')}`);
writeFileSync(new URL('../../client/public/referee.json', import.meta.url), JSON.stringify({ size: FRAME.size, limits: { fair: TUNED.fair, reckless: TUNED.reckless, excess: TUNED.excess }, clubs: [...clubs.values()], calls: KINDS.flatMap(([k]) => found.get(k) ?? []) }));
