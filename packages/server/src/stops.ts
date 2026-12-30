/** What ends a simulation, and the line that says why. It is looked at before and after each day. Plan: Simulate and Holiday (v1), section 4. */
import { big, handled, hisOffers } from './purse.ts';
import { asksOf } from './ambition.ts';
import { cash } from './buying.ts';
import { roomOf } from './people.ts';
import type { SimWhy, StopKind } from './protocol.ts';
import type { Seat, State } from './store.ts';

/** Football questions about the team. They are not put to him while the assistant has the team. */
const TEAM: ReadonlySet<string> = new Set(['eleven', 'rest', 'tactics', 'opponent', 'takers', 'subs']);
const squadOf = (s: State, me: Seat) => { const x = s.seasons.find((q) => q.clubs.has(me.club))!; return { x, squad: x.clubs.get(me.club)!.squad }; };
/** Offers for his men that he has to answer himself */
const bidsOf = (s: State, me: Seat) => me.bids.filter((b) => b.state === 'open' && !handled(s, me, b));
/** Staff questions that stand, by what tells one from another */
function questions(s: State, me: Seat, saved: boolean): { id: string; title: string }[] {
  return [...(roomOf(s, me).ideas ?? []).filter((i) => i.until >= s.today && (saved || !TEAM.has(i.job))).map((i) => ({ id: `idea/${i.id}`, title: i.title })), ...asksOf(s, me).map((a) => ({ id: a.id, title: `${a.name}: ${a.title}` }))];
}

export interface Before { bids: Set<number>; offers: Map<number, string>; asked: Set<string>; hurt: Set<number>; /** his regulars: the eleven he has saved */ eleven: Map<number, string> }
export function before(s: State, me: Seat, saved: boolean): Before {
  const { x, squad } = squadOf(s, me);
  return { bids: new Set(bidsOf(s, me).map((b) => b.id)), offers: new Map(me.offers.map((o) => [o.id, o.state])), asked: new Set(questions(s, me, saved).map((q) => q.id)), hurt: new Set(squad.filter((p) => x.players.get(p.id)!.injured).map((p) => p.id)), eleven: new Map(squad.filter((p) => me.sheet.xi.includes(p.id)).map((p) => [p.id, p.name])) };
}

/** matches out that make an injury a long one */
export const LONG = 4;
/** What there is for him now that was not there this morning, the most pressing first. The window and matches are the game's to say. */
export function news(s: State, me: Seat, was: Before, saved: boolean): { kind: StopKind; why: Omit<SimWhy, 'more'> }[] {
  const out: ReturnType<typeof news> = [], { x } = squadOf(s, me), staffs = new Set(hisOffers(s, me));
  for (const b of bidsOf(s, me)) if (!was.bids.has(b.id)) {
    const why = { text: `${s.world.clubs.find((c) => c.id === b.club)!.name} ${b.kind === 'loan' ? `want ${b.name} on loan.` : `offer ${cash(b.fee)} for ${b.name}.`}`, link: 'deals' };
    if (big(s, me, b)) out.push({ kind: 'bigoffer', why });
    out.push({ kind: 'offer', why });
  }
  for (const o of me.offers) if (!staffs.has(o.id) && ((w) => w !== undefined && w !== o.state)(was.offers.get(o.id))) out.push({ kind: 'answer', why: { text: o.state === 'done' ? `${o.name} is ours.` : `There is an answer about ${o.name}.`, link: 'deals' } });
  for (const [id, name] of was.eleven) {
    const miss = was.hurt.has(id) ? 0 : x.players.get(id)?.injured ?? 0; if (!miss) continue;
    if (miss >= LONG) out.push({ kind: 'longinjury', why: { text: `${name} is out for ${miss} matches.`, link: `player/${id}` } });
    out.push({ kind: 'injury', why: { text: `${name} is injured.`, link: `player/${id}` } });
  }
  for (const q of questions(s, me, saved)) if (!was.asked.has(q.id)) out.push({ kind: 'question', why: { text: `Your staff ask: ${q.title}`, link: 'club' } });
  return out;
}
