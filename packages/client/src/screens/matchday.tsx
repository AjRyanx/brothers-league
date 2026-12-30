/** What the game's own pages show at the hour of his match: the round on Home, what his people say, what it means, his eleven, and the opponent beside his pitch */
import { type ReactNode, useEffect, useState } from 'react';
import { cupName, cupOf, cupPrize, cupStep, isCup, isEuro, isFinal, LEAGUE, slotsOf } from '@bl/engine';
import type { FixtureView, Home, PlayerRow, TableLine, TeamView } from '@bl/server/protocol';
import { Badge, Card, cash, Crown, day, Diff, Face, Level, Ovr, said, Score, StatusPill, STYLE_NAME } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, leftDraft, onTop, useApp } from '../state.ts';
import { cap, styleSays } from '../words.ts';
import { ord, strongest } from './club.tsx';
import { DidLine, Waiting } from './visits.tsx';

/** Where he would stand if he got this many points and nobody else played: the best and the worst place, when others have as many points */
export function placeWith(table: readonly TableLine[], club: number, points: number): [number, number] {
  const me = table.find((r) => r.club === club)!, mine = me.points + points;
  if (table.some((r) => r.start)) {
    // after the cut only his own group counts, and in the title group the better first half decides
    const rest = table.filter((r) => r !== me && !r.start === !me.start), over = rest.filter((r) => r.points > mine).length + (me.start ? 1 : LEAGUE.group + 1), level = rest.filter((r) => r.points === mine);
    return me.start ? [over + level.filter((r) => r.start! > me.start!).length, over + level.filter((r) => r.start! > me.start!).length] : [over, over + level.length];
  }
  const rest = table.filter((r) => r !== me), above = rest.filter((r) => r.points > mine).length;
  return [above + 1, above + 1 + rest.filter((r) => r.points === mine).length];
}
/** The line of days on Home, closer: the matches of this round in the order they are played, with his own where time stands now */
export function Round({ home, n }: { home: Home; n: FixtureView }) {
  const me = home.manager.club, people = useApp().place?.lobby?.people ?? [], [all, setAll] = useState<FixtureView[]>([]), cup = isCup(n.round), own = (f: FixtureView) => f.home === me || f.away === me;
  useEffect(() => { let on = true; call('fixtures', cup ? { date: n.date } : { round: n.round, division: n.division }).then((x) => { if (on) setAll(x.filter((f) => f.round === n.round)); }, fail); return () => { on = false; }; }, [home, n.round]);
  const sorted = [...all].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || Number(!!b.score) - Number(!!a.score) || Number(own(b)) - Number(own(a)) || a.home - b.home), at = sorted.findIndex(own), from = Math.max(0, Math.min(sorted.length - 8, at - 4));
  return <ol className="week round1" aria-label="The matches of this matchday">{(all.length ? sorted.slice(from, from + 8) : [n]).map((f) => <li key={f.home} className={`${f.score || own(f) ? 'past' : ''} ${own(f) ? 'now' : ''}`}><div className="t num">{day(f.date, { weekday: 'short' })} {f.time}</div>
    <div className="what num">{[f.home, f.away].map((id, i) => { const who = people.find((p) => p.club === id); return <span key={id} data-club={id}><b>{clubOf(id).name}</b>{who && ` (${who.name})`}{f.score && <em>{f.score[i]}</em>}</span>; })}</div></li>)}</ol>;
}
const names = (all: PlayerRow[]) => { const l = all.slice(0, 3).map((r) => r.name); return `${l.length > 1 && all.length <= 3 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l.join(', ')}${all.length > 3 ? ` and ${all.length - 3} more` : ''}`; };
/** The three cards under the match when its hour has come */
export function LastLook({ home, n, team, own, mine }: { home: Home; n: FixtureView; team?: TeamView; own: PlayerRow[]; mine: FixtureView[] }) {
  const app = useApp(), me = home.manager.club, c = clubOf(me), other = n.home === me ? n.away : n.home, left = leftDraft(), changed = !!left && !!team && left.plan === team.starts, sheet = team && (changed ? onTop(left!, team.sheet) : team.sheet), at = sheet ? slotsOf(sheet.base) : [];
  const xi = (sheet?.xi ?? []).flatMap((id) => own.find((r) => r.id === id) ?? []), tired = xi.filter((r) => r.energy < 78), out = own.filter((r) => r.out), today = new Map(team?.tonight.players.map((p) => [p.player, p])), low = [...today.values()].filter((p) => xi.some((r) => r.id === p.player) && p.hurts).sort((a, b) => a.level - a.usual - (b.level - b.usual))[0], down = low && low.level - low.usual <= -0.3 ? low : undefined, before = mine.findLast((f) => f.score && (f.home === other || f.away === other));
  const says = (id: number, face: NonNullable<Home['staff']>['coach']['face'], who: string, text: ReactNode) => <li><Face who={{ id, ...face }} size={34} clothes="tracksuit" colours={c.colours} /><span><span>{text}</span><span className="soft small">{who}</span></span></li>;
  return <div className="three3 eve3">
    <Card title="Before kick-off">
      {app.asks?.length ? <Waiting home={home} /> : <DidLine home={home} />}
      {home.staff && team && <ul className="says1">
        {!app.asks?.length && says(7001, home.staff.coach.face, `${home.staff.coach.name}, assistant coach`, down ? <><b data-man={down.player}>{own.find((r) => r.id === down.player)!.name}</b> is {down.level - down.usual <= -2 ? 'well below' : 'below'} his usual level: {down.hurts!.text}.</> : 'Nobody in your eleven is below his usual level.')}
        {says(7002, home.staff.physio.face, `${home.staff.physio.name}, head physio`, <>{tired.length ? `${names(tired)} ${tired.length === 1 ? 'is' : 'are'} short of energy.` : 'Your eleven are fresh.'} {out.length ? `${names(out)} can’t play.` : 'Nobody is out.'}</>)}</ul>}
    </Card>
    <Card title="What it means" side={<button className="link" onClick={() => go({ at: 'season', tab: isEuro(n.round) ? 'euro' : isCup(n.round) ? 'cup' : 'table', ...(n.division !== 3 && { division: n.division }) })}>{isCup(n.round) ? 'All cup matches' : 'Full table'}</button>}>
      {isCup(n.round) ? <table><tbody><tr><td>A win</td><td className="r"><b>{isFinal(n.round) ? `The ${cupName(n.round)}` : cupOf(n.round).names[cupStep(n.round)]}, {cash(cupPrize(n.round))}</b></td></tr><tr><td>Level after 90</td><td className="r"><b>Extra time, penalties</b></td></tr><tr><td>A defeat</td><td className="r"><b>Out of the cup</b></td></tr></tbody></table> : home.round ? <table><tbody>{([[n.crown === other ? 'A win, 4 points' : 'A win', n.crown === other ? 4 : 3], ['A draw', 1], ['A defeat', 0]] as const).map(([name, points]) => { const [a, b] = placeWith(home.table, me, points); return <tr key={name}><td>{name}</td><td></td><td className="r num"><b>{a === b ? ord(a) : `${ord(a)} to ${ord(b)}`}</b></td></tr>; })}</tbody></table> : <p>The first points of the season.{n.crown === other && ' A win is worth 4.'}</p>}
      {before ? <p className="row small num then1"><span className="soft">Earlier this season</span> {clubOf(before.home).short} <Score f={before} of={me} /> {clubOf(before.away).short}</p> : home.round > 0 && !isCup(n.round) && <p className="soft small then1">As the table stands now.</p>}
    </Card>
    <Card className="xi1" title="Your eleven" side={<span className="row small">{changed && <span className="soft">With your changes</span>}<button className="link" onClick={() => go({ at: 'team' })}>Look at the team</button></span>}>
      <ul>{xi.map((r, i) => { const p = changed ? undefined : today.get(r.id); return <li key={r.id}><button className="plain" title="His job, or somebody else for him" data-man={r.id} onClick={() => go({ at: 'team', player: r.id })}><span className="soft small">{at[i]}</span><b>{r.name}</b>{p && <Diff v={p.level - p.usual} hide={0.3} />}</button></li>; })}</ul>
    </Card>
  </div>;
}
/** Beside his pitch: who coaches them, how they play, and their strongest men */
export function Opponent({ home }: { home: Home }) {
  const o = home.opponent!, [them, setThem] = useState<PlayerRow[]>([]), c = clubOf(o.club), kits = c.kits, out = them.filter((r) => r.out), played = them.some((r) => r.apps), brother = useApp().place?.lobby?.people.find((p) => p.club === o.club), boss = brother ? { id: brother.id, look: brother.look, age: 40, g: brother.g, name: brother.name } : c.coach;
  useEffect(() => { let on = true; call('squad', { club: o.club }).then((x) => { if (on) setThem(x); }, fail); return () => { on = false; }; }, [home.date, o.club]);
  if (!them.length) return null;
  return <div className="them1">
    <div className="row sp top1"><span className="row">{boss ? <Face who={boss} size={40} clothes="suit" colours={c.colours} /> : <Badge club={c} size={36} />}<span><b><button className="plain" data-club={o.club} onClick={() => go({ at: 'mine', club: o.club })}>{c.name}</button>{home.next!.crown === o.club && <> <Crown /></>}</b><span className="soft small">{boss && `${boss.name}, ${brother ? 'your brother' : 'head coach'}. `}{STYLE_NAME[o.style]} in a {o.shape}.</span></span></span><Ovr v={home.table.find((x) => x.club === o.club)?.ovr ?? c.ovr} title="The team" /></div>
    {o.notes.length > 0 && <p className="small">{o.notes.join(' ')}</p>}
    <table className="players"><thead><tr><th></th><th>Their strongest men</th><th>Playstyle</th>{played && <><th className="r">Goals</th><th className="r">Rating</th></>}<th className="r" title="Where in the league he belongs, as your staff see it">Level</th></tr></thead><tbody>{strongest(them, [1, 4, 4, 3]).map((r) => <tr key={r.id} className={r.id === o.danger?.id ? 'me' : ''}><td><b>{r.position}</b></td><td><span className="row"><Face who={r} size={22} clothes={r.position === 'GK' ? kits.keeper : kits.home} /><button className="link name" data-man={r.id} onClick={() => go({ at: 'squad', club: o.club, player: r.id })}>{r.name}</button>{r.id === o.danger?.id && <span className="tag">Watch out</span>}<StatusPill p={r} /></span></td><td className="small" title={r.style && styleSays(r.style, r.position)}>{r.style ? cap(r.style) : ''}</td>{played && <><td className="r num">{r.goals || ''}</td><td className="r num">{r.rating ? r.rating.toFixed(2) : ''}</td></>}<td className="r"><Level p={r} /></td></tr>)}</tbody></table>
    <p className="small soft">{out.length ? <><b>Out:</b> {out.map((r) => `${r.name} (${r.position}, ${said(r)})`).join(', ')}.</> : 'Nobody of theirs is out.'} Who plays, you see when both teams are in.</p>
  </div>;
}
