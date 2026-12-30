/** A promise of a place: a man who fears he would sit comes as if he were first choice. It has to be kept: enough starts in your next matches, or he goes on the list and nobody believes you again that season. */
import { ageAt } from '@bl/engine';
import { priceOf, seasonOf, type Letter } from './buying.ts';
import type { Db } from './db.ts';
import { list } from './selling.ts';
import type { Seat, State } from './store.ts';

export const PLEDGE = { matches: 10, starts: 6 };
/** His word is no good until next season */
export const noWord = (s: State, me: Seat): boolean => s.settings.brokenWord?.[me.id] === s.world.year;

/** Every morning: a promise begins when the man arrives, and is looked at once you have played enough matches */
export function pledges(db: Db, s: State, me: Seat): { letters: Letter[]; changed: boolean } {
  const mine = s.settings.places?.[me.id], out = { letters: [] as Letter[], changed: false };
  if (!mine) return out;
  const x = seasonOf(s, me.club), club = x.clubs.get(me.club)!, drop = (id: string) => { delete mine[Number(id)]; out.changed = true; };
  for (const [id, pledge] of Object.entries(mine)) {
    const p = club.squad.find((q) => q.id === Number(id));
    if (!pledge.since) {
      if (p) { pledge.since = { year: s.world.year, round: x.round }; out.changed = true; }
      // he never came: nothing was promised to anybody
      else if (!me.offers.some((o) => o.player === Number(id) && (o.state === 'open' || o.state === 'price' || o.state === 'wage')) && s.contracts.get(Number(id))?.next?.club !== me.club) drop(id);
      continue;
    }
    if (!p || pledge.since.year !== s.world.year) { drop(id); continue; }
    const since = pledge.since.round, played = x.results.filter((q) => (q.home === me.club || q.away === me.club) && q.round > since).length;
    // a man who is hurt is waited for
    if (played < PLEDGE.matches || x.players.get(p.id)!.injured > 0) continue;
    const { n } = db.prepare('SELECT count(*) AS n FROM match_numbers n JOIN seasons s ON s.id = n.season_id WHERE n.player_id = ? AND n.club_id = ? AND n.started = 1 AND s.year = ? AND n.round > ?').get(p.id, me.club, s.world.year, since) as { n: number };
    drop(id);
    if (n >= PLEDGE.starts) continue;
    (s.settings.brokenWord ??= {})[me.id] = s.world.year;
    list(s, me, p.id, priceOf(s, { p, club, x, own: x.players.get(p.id)! }, true).price);
    out.letters.push({ to: me.id, subject: `${p.name}: you promised me a place`, body: `I have started ${n} of the ${played} matches since I came. You said I would play. I am ${ageAt(p, s.world.year)} and I want to, so I am on the list. And the others have heard: nobody will take your word on a place again this season.`, link: 'squad' });
  }
  return out;
}
