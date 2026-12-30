/** Looking back: what came of the men who joined a manager, whether the men his profiles find stay good, and how often his analyst and his scout are right. All of it goes to him only. Plan: Moneyball (v1), step 5. */
import { ageAt, DRAFTS, FIGURES, KEY, HABITS, LOOKBACK, type Part, patternOf, PROFILE, ROLES, type RoleId, scoreOf, shownOf, tierOf, type Work, workOf } from '@bl/engine';
import { type Letter, type Man, manOf, priceOf } from './buying.ts';
import type { Db } from './db.ts';
import { roomOf } from './people.ts';
import type { JudgedView, RecordView } from './protocol.ts';
import { profilesOf, rankedMen, yearFor, yearsOf, seasonsOf } from './recruit.ts';
import { knows, thinks } from './staff.ts';
import type { Seat, Shown, Signed, State, Trial } from './store.ts';

const signedBy = (s: State, me: Seat): Signed[] => ((s.settings.signed ??= {})[me.id] ??= []), KEPT = 40, NAME = new Map(FIGURES.map((f, i) => [f.id as string, { name: f.name as string, i }]));
const lastRound = (db: Db, year: number): number => Math.max(0, ...seasonsOf(db, year).map((x) => x.matches));
/** What a man did in a year after a matchday, among the men of his division */
function shownIn(db: Db, id: number, year: number, after = 0): Shown | undefined {
  const m = rankedMen(db, year, after).find((q) => q.id === id); if (!m) return undefined;
  const one = (table: string, more = '') => db.prepare(`SELECT sum(n.goals) - sum(n.xg) AS over FROM ${table} n JOIN seasons s ON s.id = n.season_id WHERE n.player_id = ? AND s.year = ?${more}`).get(id, year) as { over: number | null };
  return { work: m.work, division: m.division, matches: m.matches, minutes: m.minutes, above: m.above, over: Math.round((one('match_numbers', ` AND n.round > ${after}`).over ?? one('season_numbers').over ?? 0) * 10) / 10 };
}
/** Somebody has joined: keeps what was known and thought of him on that day */
export function signs(db: Db, s: State, me: Seat, man: Man | undefined, d: { from?: number; fee: number }): boolean {
  const all = signedBy(s, me); if (!man || knows(s, me, man) || all.some((q) => q.id === man.p.id && !q.found && !q.left)) return false;
  const { p } = man, t = thinks(s, me, man), levels = [...(t.analyst ? [t.analyst] : []), t.scout], w = levels.map((q) => 1 / q.off ** 2), level = levels.reduce((a, q, i) => a + q.level * w[i]!, 0) / w.reduce((a, b) => a + b, 0);
  const years = yearsOf(db), year = yearFor(db, years), before = year === undefined ? undefined : shownIn(db, p.id, year), work = before?.work ?? workOf(p.position), from = d.from === undefined ? undefined : s.world.clubs.find((c) => c.id === d.from);
  const own = profilesOf(s, me).filter((q) => q.work === work).map((q) => ({ id: q.id, name: q.name, parts: q.parts })), drafts = (Object.keys(ROLES) as RoleId[]).flatMap((r) => (DRAFTS[r]?.work === work ? [{ name: `A good ${r}`, parts: DRAFTS[r]!.parts }] : [])), scored = (list: readonly { id?: number; name: string; parts: Part[] }[]) => (before ? list.flatMap((q) => { const score = scoreOf(q.parts, before.above); return score === undefined ? [] : [{ ...q, score }]; }).sort((a, b) => b.score - a.score) : []);
  const by = scored(own);
  all.push({
    id: p.id, name: p.name, position: p.position, date: s.today, year: s.world.year, round: lastRound(db, s.world.year), played: roomOf(s, me).matches, age: ageAt(p, s.world.year), ...(from && { from: from.id, division: from.division }), fee: d.fee, ...(s.contracts.get(p.id)?.loan && { loan: true as const }),
    said: { tier: tierOf(level), scout: tierOf(t.scout.level), ...(t.analyst && { analyst: tierOf(t.analyst.level) }) }, ...(before && { before }), by: by.length ? by : scored(drafts).slice(0, 1),
  });
  if (all.length > KEPT) all.splice(0, all.length - KEPT);
  return true;
}
/** What explains how he turned out. Each of these is something that happened. */
function why(s: State, me: Seat, q: Signed, tier: number, apps: number, of: number, after?: Shown): string[] {
  const out: string[] = [], b = q.before, worse = tier < q.said.tier - LOOKBACK.right, own = s.world.clubs.find((c) => c.id === me.club)!, from = s.world.clubs.find((c) => c.id === q.from);
  if (apps * 3 < of) out.push(`He played in only ${apps} of your ${of} matches.`);
  if (worse && b && b.matches < 8) out.push(`His numbers came from only ${b.matches} ${b.matches === 1 ? 'match' : 'matches'} when you bought him.`);
  if (worse && b?.division === 2 && own.division === 1) out.push('He did it in Division 2. In Division 1 the same work is harder.');
  if (worse && b && b.over >= 2 && after && after.over / Math.max(1, after.matches) < b.over / b.matches / 2) out.push(`He had scored ${Math.round(b.over)} goals more than his chances were worth. That did not go on.`);
  if (worse && b && from && from.division === own.division && from.reputation >= own.reputation + 12) out.push(`${from.name} is a bigger club, and good teammates lift a man’s numbers.`);
  if (b && after && b.work !== after.work) out.push('He does different work for you than he did there, so his numbers can’t be compared.');
  else if (b && after) {
    // the figure that says most: the one that moved furthest the way he went, or held best
    const ids = new Set([...q.by.flatMap((x) => x.parts.map((p) => p.id)), ...KEY[after.work as Work]]), rows = [...ids].flatMap((id) => { const { name, i } = NAME.get(id)!, x = b.above[i], y = after.above[i]; return id === 'team' || x == null || y == null ? [] : [{ name, x, y }]; });
    const down = [...rows].sort((m, n) => m.y - m.x - (n.y - n.x))[0], up = [...rows].sort((m, n) => n.y - n.x - (m.y - m.x))[0], held = rows.filter((r) => r.x >= 70 && r.y >= 70).sort((m, n) => n.y - m.y)[0];
    if (tier < q.said.tier && down && down.y - down.x <= -20) out.push(`${down.name}: he was better than ${down.x} of 100 men, and now than ${down.y}.`);
    else if (held) out.push(`${held.name} held: better than ${held.x} of 100 men then, and than ${held.y} now.`);
    else if (up && up.y - up.x >= 20) out.push(`${up.name}: he was better than ${up.x} of 100 men, and now than ${up.y}.`);
  }
  // the numbers do not always explain it, and a compliment would be no reason
  if (!out.length && worse) out.push(b ? 'His numbers don’t explain it. We thought too much of him.' : 'There were no numbers on him when he came, only your scout’s word.');
  if (!out.length && after) {
    const best = KEY[after.work as Work].flatMap((id) => { const { name, i } = NAME.get(id)!, y = after.above[i]; return id === 'team' || y == null ? [] : [{ name, y }]; }).sort((m, n) => n.y - m.y)[0];
    if (best) out.push(`${best.y >= 50 ? 'His best' : 'Even his best'} number with you is ${best.name.toLowerCase()}: better than ${best.y} of 100 men.`);
  }
  if (!out.length) out.push(`He played in ${apps} of your ${of} matches.`);
  const right = (v?: number) => v !== undefined && Math.abs(v - tier) <= LOOKBACK.right;
  if (q.said.analyst !== undefined && right(q.said.analyst) !== right(q.said.scout)) out.push(right(q.said.scout) ? 'Your scout was right about him, your analyst was not.' : 'Your analyst was right about him, your scout was not.');
  return out.slice(0, 3);
}
/** Goes through what is waiting for an answer: signings after 12 matches, and profiles after 12 matchdays. Gives letters, and whether anything has to be saved. */
export function lookBack(db: Db, s: State): { letters: Letter[]; changed: boolean } {
  const letters: Letter[] = []; let changed = false; const played = new Map<number, number>(), last = (year: number) => played.get(year) ?? played.set(year, lastRound(db, year)).get(year)!;
  for (const me of s.seats) {
    for (const q of s.settings.signed?.[me.id] ?? []) {
      if (q.found || q.left) continue;
      const man = manOf(s, q.id), of = roomOf(s, me).matches - q.played; if (man?.club?.id !== me.club) { q.left = s.today; changed = true; continue; }
      if (of < LOOKBACK.after || !knows(s, me, man)) continue;
      // since he came, in the season he has played more of
      const spans = [{ year: s.world.year, after: q.year === s.world.year ? q.round : 0 }, ...(q.year < s.world.year ? [{ year: s.world.year - 1, after: q.year === s.world.year - 1 ? q.round : 0 }] : [])].sort((a, b) => last(b.year) - b.after - (last(a.year) - a.after)), after = shownIn(db, q.id, spans[0]!.year, spans[0]!.after), tier = tierOf(shownOf(man.p, man.own.memory));
      const apps = Math.min(of, spans.reduce((a, x) => a + (db.prepare('SELECT count(*) AS n FROM match_numbers n JOIN seasons s ON s.id = n.season_id WHERE n.player_id = ? AND n.club_id = ? AND s.year = ? AND n.round > ?').get(q.id, me.club, x.year, x.after) as { n: number }).n, 0));
      q.by = q.by.map((x) => { const now = after && after.work === q.before?.work ? scoreOf(x.parts, after.above) : undefined; return { ...x, ...(now !== undefined && { now }) }; });
      q.found = { date: s.today, tier, apps, of, ...(after && { after }), worth: priceOf(s, man, true).price, why: why(s, me, q, tier, apps, of, after) }; changed = true;
      const by = tier - q.said.tier, as = by > LOOKBACK.right ? 'better than we thought' : by < -LOOKBACK.right ? 'not what we hoped for' : 'what we thought he was';
      letters.push({ to: me.id, subject: `${q.name} after ${of} matches`, body: `He is ${as}. ${q.found.why.join(' ')}`, link: `record/${q.id}` });
    }
    const trials = ((s.settings.trials ??= {})[me.id] ??= {}), mine = profilesOf(s, me), year = yearFor(db, yearsOf(db));
    for (const id of Object.keys(trials)) if (!mine.some((p) => p.id === Number(id))) { delete trials[Number(id)]; changed = true; }
    if (year === undefined) continue;
    for (const p of mine) {
      const key = `${p.work}/${p.parts.map((x) => `${x.id}:${x.w}`).sort().join()}`; let t: Trial | undefined = trials[p.id]; if (t?.key !== key) { t = trials[p.id] = { key, done: [] }; changed = true; }
      // the name of his club stays the same, so only the other numbers can hold or fall
      const bare = p.parts.filter((x) => x.id !== 'team');
      if (t.open) {
        const o = t.open, now = s.world.year, span = o.year === now ? { year: now, after: o.round } : last(o.year) - o.round >= LOOKBACK.after ? { year: o.year, after: o.round } : { year: now, after: 0 };
        if (last(span.year) - span.after < LOOKBACK.after) continue;
        const all = rankedMen(db, span.year, span.after, span.after + LOOKBACK.after).filter((m) => m.work === p.work).flatMap((m) => { const v = scoreOf(bare, m.above); return v === undefined ? [] : [{ id: m.id, v }]; }), those = all.filter((m) => o.men.includes(m.id)), good = (m: { v: number }) => m.v >= PROFILE.good;
        if (those.length >= 3) t.done = [...t.done, { date: s.today, held: those.filter(good).length, of: those.length, usual: Math.round((100 * all.filter(good).length) / all.length) }].slice(-4);
        delete t.open; changed = true;
      }
      const n = last(year); if (n < PROFILE.early) continue;
      const men = rankedMen(db, year).filter((m) => m.work === p.work).flatMap((m) => { const v = scoreOf(p.parts, m.above); return v === undefined ? [] : [{ id: m.id, v }]; }).sort((a, b) => b.v - a.v || a.id - b.id).slice(0, 5).map((m) => m.id);
      if (men.length === 5) { t.open = { date: s.today, year, round: n, men }; changed = true; }
    }
  }
  return { letters, changed };
}
/** How often one of the two was right, about whom, and what he always gets wrong */
export function judged(s: State, me: Seat, by: 'analyst' | 'scout'): JudgedView {
  const done = (roomOf(s, me).said ?? []).filter((c) => c.by === by && c.found !== undefined), all = done.filter((c) => !c.tip), tips = done.filter((c) => c.tip), right = (v: typeof done) => v.filter((c) => Math.abs(c.said - c.found!) <= LOOKBACK.right).length, p = patternOf(all.flatMap((c) => (c.kinds && c.miss !== undefined ? [{ kinds: c.kinds, miss: c.miss }] : [])));
  const told = all.filter((c) => c.buy !== undefined && c.was !== undefined), of = (buy: boolean) => { const v = told.filter((c) => c.buy === buy); return { n: v.length, right: v.filter((c) => c.was === buy).length }; };
  return { n: all.length, right: right(all), ...(told.length && { calls: { sign: of(true), leave: of(false) } }), ...(tips.length && { tips: { n: tips.length, right: right(tips) } }), ...(p && { habit: { kind: HABITS[p.kind], high: p.high, n: p.n, of: p.of } }) };
}
export function recordFor(db: Db, s: State, me: Seat): RecordView {
  const matches = roomOf(s, me).matches, signed = s.settings.signed?.[me.id] ?? [], trials = s.settings.trials?.[me.id] ?? {}, brief = (x: Shown | undefined) => x && { work: x.work as Work, division: x.division, matches: x.matches, above: x.above, over: x.over };
  return {
    after: LOOKBACK.after, right: LOOKBACK.right,
    signings: signed.map((q) => { const man = manOf(s, q.id), here = man?.club?.id === me.club; return { id: q.id, name: q.name, position: q.position, date: q.date, age: q.age, ...(q.from !== undefined && { from: q.from, division: q.division! }), fee: q.fee, ...(q.loan && { loan: true as const }), here, played: Math.max(0, matches - q.played), said: q.said, before: brief(q.before), by: q.by.map(({ name, score, now, parts }) => ({ name, score, parts, ...(now !== undefined && { now }) })), ...(q.found && { found: { date: q.found.date, is: q.found.tier, apps: q.found.apps, of: q.found.of, worth: q.found.worth, why: q.found.why, after: brief(q.found.after) } }), ...(q.left && { left: q.left }) }; }).reverse(),
    profiles: profilesOf(s, me).map((p) => {
      const t = trials[p.id], had = signed.filter((q) => q.found && q.by.some((x) => x.id === p.id && x.score >= PROFILE.good)), last = lastRound(db, s.world.year);
      return { id: p.id, name: p.name, work: p.work, bought: had.length, good: had.filter((q) => q.found!.tier >= q.said.tier - LOOKBACK.right).length, tests: t?.done ?? [], ...(t?.open && { open: { date: t.open.date, men: t.open.men.flatMap((id) => { const m = manOf(s, id); return m ? [{ id, name: m.p.name }] : []; }), left: Math.max(1, LOOKBACK.after - (t.open.year === s.world.year ? last - t.open.round : last)) } }) };
    }),
    staff: { analyst: judged(s, me, 'analyst'), scout: judged(s, me, 'scout'), least: LOOKBACK.judged, waiting: (roomOf(s, me).said ?? []).filter((c) => c.found === undefined && c.by === 'scout').length },
  };
}
