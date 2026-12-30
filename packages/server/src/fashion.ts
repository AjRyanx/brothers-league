/** What the market makes of men's numbers, and how it learns from what everybody buys. All of it is public, and the same for all managers. The rules are in `engine/src/world/fashion.ts`. Plan: Moneyball (v1), step 6. */
import { ageAt, believed, bestScore, dataClubs, FASHION, FIGURES, type Fashion, fashionOf, hotIn, learn, MEN, shownOf } from '@bl/engine';
import type { Letter } from './buying.ts';
import type { Db } from './db.ts';
import type { FashionView } from './protocol.ts';
import { rankedMen, yearFor, yearsOf } from './recruit.ts';
import type { Deal, State } from './store.ts';

const INDEX = new Map(FIGURES.map((f, i) => [f.id as string, i])), clubsOf = (s: State) => s.seasons.filter((x) => x.division !== 3).flatMap((x) => [...x.clubs.values()]);
/** Puts what the market has learned on every man, after loading, after a new month and in a new season. Prices, wages and offers all read it there. */
export function dress(s: State): void {
  const men = s.settings.fashion?.men ?? {}, put = (id: number, own: { buzz?: number; score?: number } | undefined) => { if (!own) return; const m = men[id]; if (m?.[0]) own.buzz = m[0]; else delete own.buzz; if (m?.[1]) own.score = m[1]; else delete own.score; };
  for (const x of s.seasons) for (const [id, own] of x.players) put(id, own);
  for (const [id, f] of s.free) put(id, f.own);
}
export const numberClubs = (s: State): number[] => dataClubs(s.world.seed, clubsOf(s).map((c) => c.id), new Set(s.seats.map((h) => h.club)));
/** Writes down what is known of the men who have just moved, to look back at it later */
export function bought(db: Db, s: State, deals: readonly Pick<Deal, 'p' | 'own' | 'from' | 'to'>[]): void {
  const sure = deals.filter((d) => d.to !== undefined && !s.contracts.get(d.p.id)?.loan); if (!sure.length) return;
  const year = yearFor(db, yearsOf(db)), men = new Map((year === undefined ? [] : rankedMen(db, year)).map((m) => [m.id, m])), f = (s.settings.fashion ??= { now: {}, hot: [], buys: [], men: {} });
  for (const d of sure) {
    const m = men.get(d.p.id), from = s.world.clubs.find((c) => c.id === d.from);
    f.buys = f.buys.filter((b) => b.id !== d.p.id); f.buys.push({ id: d.p.id, date: s.today, seen: d.own.memory.seen, was: Math.round(believed(s.world.seed, d.p, d.own, ageAt(d.p, s.world.year), from) * 10) / 10, ...(m && { work: m.work, above: m.above }), to: d.to! });
  }
}
/** Every man's numbers against what is in fashion. The average man of each kind stays where he was, so there is no more and no less money about. */
function refresh(db: Db, s: State): void {
  const f = s.settings.fashion!, year = yearFor(db, yearsOf(db)); if (year === undefined) return;
  const all = rankedMen(db, year).map((m) => ({ m, v: fashionOf(f.now, m.work, m.above) })), mid = new Map([...Map.groupBy(all, ({ m }) => `${m.division}/${m.work}`)].map(([k, v]) => [k, v.reduce((a, q) => a + q.v, 0) / v.length]));
  f.men = {}; for (const { m, v } of all) { const buzz = Math.round((v - mid.get(`${m.division}/${m.work}`)!) * 100) / 100, score = bestScore(m.work, m.above) ?? 0, draws = score >= FASHION.draws ? score : 0; if (Math.abs(buzz) >= 0.05 || draws) f.men[m.id] = [Math.abs(buzz) >= 0.05 ? buzz : 0, ...(draws ? [draws] : [])] as [number, number?]; }
  dress(s);
}
/** The first morning of a month: the market looks at the numbers again, and in January and July also at what the signings since were worth. Gives letters when something is dearer or cheaper than before, or nothing if it is no such morning. */
export function market(db: Db, s: State, date: string, ready: () => void): Letter[] | undefined {
  const month = date.slice(0, 7); if (s.handed || s.settings.fashion?.month === month) return undefined;
  ready(); const f = (s.settings.fashion ??= { now: {}, hot: [], buys: [], men: {} }), letters: Letter[] = []; f.month = month;
  if (/-(01|07)$/.test(month)) {
    const men = new Map([...s.seasons.flatMap((x) => [...x.clubs.values()].flatMap((c) => c.squad.map((p) => ({ p, own: x.players.get(p.id)! })))), ...s.free.values()].map((q) => [q.p.id, q])), year = yearFor(db, yearsOf(db)), shown = new Map((year === undefined ? [] : rankedMen(db, year)).map((m) => [m.id, m]));
    // nobody had numbers on him when he moved, as in the first summer: then what he has shown since
    const due = f.buys.flatMap((b) => { const q = men.get(b.id), n = b.above ? { work: b.work!, above: b.above } : shown.get(b.id); return q && n && q.own.memory.seen >= b.seen + FASHION.after ? [{ b: { ...b, work: n.work, above: n.above }, more: shownOf(q.p, q.own.memory) - b.was }] : []; }), done = new Set(due.map((d) => d.b.id));
    const seats = new Map(s.seats.map((h) => [h.club, h])), old: Fashion = f.now, was = f.hot; f.now = learn(old, due.map(({ b, more }) => ({ work: b.work, above: b.above, more, weight: seats.has(b.to) ? FASHION.manager : 1 }))); f.hot = hotIn(was, f.now);
    // whoever is hardly used for a year teaches nothing
    f.buys = f.buys.filter((b) => men.has(b.id) && !done.has(b.id) && Date.parse(date) - Date.parse(b.date) < 400 * 86_400_000);
    const up = f.hot.filter((id) => !was.includes(id)), down = was.filter((id) => !f.hot.includes(id)), list = (v: readonly string[]) => v.map((id) => MEN[id]).join(', ').replace(/, ([^,]*)$/, ' and $1');
    if (up.length || down.length) for (const me of s.seats) {
      // who has taught them that: the manager who bought most of such men
      const { i, n, who } = up.map((i) => s.seats.map((h) => ({ i, who: h, n: due.filter(({ b }) => b.to === h.club && (b.above[INDEX.get(i)!] ?? 0) >= 70).length })).sort((a, b) => b.n - a.n)[0]!).sort((a, b) => b.n - a.n)[0] ?? { i: '', n: 0, who: me };
      letters.push({ to: me.id, subject: up.length ? `Clubs pay more for ${MEN[up[0]!]}` : `Clubs no longer look for ${MEN[down[0]!]}`, body: `${up.length ? `Clubs are paying more for ${list(up)}.` : ''}${n >= 2 ? ` ${who === me ? 'You have' : `${who.name} has`} bought ${n} ${MEN[i]}, and the others copy it.` : ''}${down.length ? ` ${list(down).replace(/^./, (c) => c.toUpperCase())} are not in fashion any more, so they are cheaper again.` : ''}`.trim(), link: 'news' });
    }
  }
  refresh(db, s); return letters;
}
/** What clubs pay for now, the dearest first */
export const fashionView = (s: State): FashionView => { const f = s.settings.fashion; return { hot: (f?.hot ?? []).map((id) => ({ id, men: MEN[id]!, more: f!.now[id] ?? 0 })).sort((a, b) => b.more - a.more).map(({ id, men, more }) => ({ id, men, much: more >= FASHION.much })), clubs: numberClubs(s) }; };
