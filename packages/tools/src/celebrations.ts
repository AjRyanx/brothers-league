/** Finds one goal of each kind in real matches and writes them for the try-out page /celebrations.html. Run it again after a change to the celebrations. */
import { writeFileSync } from 'node:fs';
import { awayChoice, keeperKit, makeBadges, makeKits, makeLook } from '@bl/art';
import { ageAt, assistantSheet, choiceOf, type Club, makeWorld, openRound, type Ready, type Side, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { LiveMatch, OWN } from '@bl/server';
import { type ClubView, FRAME, type LiveNow, type LivePlayer, type LiveStart } from '@bl/server/protocol';

type Player = Club['squad'][number];
const seed = 'goals', world = makeWorld(createRng(seed), seed), x = startSeason(world, 1, [10]), badges = makeBadges(world.clubs, seed), sheet = (club: number) => assistantSheet(x, club), readies = openRound(x, new Map([[10, choiceOf(x, 10, sheet(10))]])) as Ready[];
const club = (id: number): Club => world.clubs.find((c) => c.id === id)!, kits = (id: number) => makeKits(`${seed}/${club(id).name}`, club(id).colours);
const view = (id: number): ClubView => { const c = club(id); return { id, name: c.name, short: c.short, division: c.division, colours: c.colours, badge: badges[world.clubs.indexOf(c)]!, kits: kits(id), ground: c.ground, capacity: c.capacity, stands: [1, 1, 1, 1], ovr: 70, style: 'balanced', shape: '' } as unknown as ClubView; };
const person = (p: Player): LivePlayer => ({ id: p.id, name: p.name, number: p.number, look: makeLook(`${seed}/${p.id}/${p.name}`, p.nationality, ageAt(p, world.year), 'm', p.attributes.strength), age: ageAt(p, world.year), apps: 12, goals: p.id % 7, assists: p.id % 4 });
function start(r: Ready): LiveStart {
  const h = kits(r.home), a = kits(r.away), away = a[awayChoice(h, a)], k0 = keeperKit(h.home, away, h.keeper), k1 = keeperKit(away, h.home, a.keeper, k0);
  return { round: 1, home: r.home, away: r.away, side: 0, watching: true, may: 'nothing', beside: false, kits: [h.home, away], keepers: [k0, k1], players: [r.lineups[0].xi.map(person), r.lineups[1].xi.map(person)], bench: [r.lineups[0].bench.map(person), r.lineups[1].bench.map(person)], attendance: Math.round(club(r.home).capacity * 0.9), date: '2026-10-10', time: '15:00', others: [] };
}
/** each favourite of his own is a button */
const WANT = [...OWN.map((p) => `own/${p}`), 'plane', 'three', 'pile', 'badge', 'none'], found = new Map<string, object>(), clubs = new Map<number, ClubView>();
for (let n = 0; n < 400 && found.size < WANT.length; n++) {
  const base = readies[n % readies.length]!, ready: Ready = { ...base, seed: base.seed + n * 7919 }, make = (brothers: boolean) => { const g = new LiveMatch(ready, 0, brothers ? sheet(ready.home) : undefined); if (brothers) g.join(1, sheet(ready.away)); return g; }, brothers = n % 4 === 3, g = make(brothers); g.finish();
  for (const q of g.goals) {
    const key = q.cheer === 'own' ? `own/${OWN[q.scorer % OWN.length]}` : q.cheer;
    if (found.has(key) || q.end === undefined || q.kick === undefined) continue;
    // up to the goal once more, for what the screens know at that moment
    const live = make(brothers); let from = 0; const events: LiveNow['events'] = [];
    while (live.head < q.at + 4 && !live.over) { live.advance(0.05); if (live.phase === 'half-time') live.resume(); const w = live.now(from, null); from = w.seen; events.push(...w.events); }
    const { seen: _, ...now } = live.now(from, null), event = events.findLast((e) => e.kind === 'goal' && e.minute === q.minute), first = q.at - 24, all = [...Array.from({ length: q.kick + 14 - first }, (_, i) => g.frame(first + i)), ...q.more], data = Buffer.concat(all.map((f) => Buffer.from(f.buffer, f.byteOffset, FRAME.size * 2)));
    // a match with two managers may go another way when nobody is there to change anything
    if (!event) continue;
    for (const id of [ready.home, ready.away]) clubs.set(id, view(id));
    found.set(key, { key, live: start(ready), now: { ...now, events: [], replay: undefined, cheer: undefined }, event, at: q.at - first, end: q.end - first, kick: q.kick - first, more: q.more.length, frames: data.toString('base64') });
    console.log(`${key}: ${event.text} (${event.score!.join('-')}, ${event.minute}')`);
  }
}
const missing = WANT.filter((k) => !found.has(k)); if (missing.length) console.log(`Not found: ${missing.join(', ')}`);
writeFileSync(new URL('../../client/public/celebrations.json', import.meta.url), JSON.stringify({ size: FRAME.size, clubs: [...clubs.values()], goals: WANT.flatMap((k) => found.get(k) ?? []) }));
