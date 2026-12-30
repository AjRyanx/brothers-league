/** The awards of a season: in the Season page, on a man's card and on the last screen of the year. Plan: Awards and Ceremonies (v1). */
import { useEffect, useState } from 'react';
import { cupName } from '@bl/engine';
import type { AwardId, AwardRow, CupPhoto } from '@bl/server/protocol';
import { Badge, plural, seasonName } from './bits.tsx';
import { call } from './net.ts';
import { clubOf, fail, go, useApp } from './state.ts';

export const AWARD: Record<AwardId, string> = { ballon: 'Ballon d’Or', young: 'Golden Ball', glove: 'Golden Glove', boot: 'Golden Boot', maker: 'Playmaker', manager: 'Manager of the Year', team: 'Team of the Season', champion: 'Champions', cup: 'Open Cup winner', euro: 'Continental Cup winner' };
const SAYS: Partial<Record<AwardId, string>> = { ballon: 'The best player of the year', young: 'The best of 21 or under', glove: 'The best goalkeeper', boot: 'The most goals', maker: 'The most assists', manager: 'The most out of what they had' };
const MEDAL = new Set<AwardId>(['champion', 'cup', 'euro']);
const rating = (r: AwardRow) => r.rating!.toFixed(2);
/** the numbers that won it */
export const why = (r: AwardRow): string => (r.award === 'boot' ? plural(r.goals!, 'goal') : r.award === 'maker' ? plural(r.assists!, 'assist') : r.award === 'glove' ? `${plural(r.clean!, 'clean sheet')}, ${rating(r)}` : r.award === 'manager' ? `${r.finished}${['st', 'nd', 'rd'][r.finished! - 1] ?? 'th'} in the league` : `${plural(r.goals!, 'goal')}, ${plural(r.assists!, 'assist')}, ${rating(r)}`);
const Name = ({ r }: { r: AwardRow }) => (r.player === undefined ? <b>{r.name}</b> : <button className="link name" data-man={r.player} onClick={() => go({ at: 'squad', club: r.club, player: r.player })}>{r.name}</button>);

/** the teams with their cups, the latest first. A click shows one as large as the window. */
function Photos({ of, small }: { of: CupPhoto[]; /** beside a heading, without a line under each: the Awards tab has no more room than that */ small?: true }) {
  const [big, setBig] = useState<CupPhoto>(), said = (p: CupPhoto) => `${cupName(p.round)}, ${seasonName(p.year)}`;
  if (!of.length) return null;
  return <><ul className="photos" data-small={small}>{of.map((p) => <li key={`${p.year}/${p.round}`}><figure><button title={`${said(p)}. Show it large`} onClick={() => setBig(p)}><img src={p.image} alt={`The winners of the ${said(p)}`} /></button>{!small && <figcaption className="small soft">{said(p)}</figcaption>}</figure></li>)}</ul>
    {big && <button className="big" autoFocus aria-label="Close the photo" onClick={() => setBig(undefined)} onKeyDown={(e) => { if (e.key === 'Escape') setBig(undefined); }}><img src={big.image} alt={`The winners of the ${said(big)}`} /></button>}</>;
}
export function Awards() {
  const home = useApp().home!, me = home.manager.club, [all, setAll] = useState<AwardRow[]>(), [year, setYear] = useState<number>(), [photos, setPhotos] = useState<CupPhoto[]>([]);
  useEffect(() => { let on = true; call('awards').then((x) => { if (on) setAll(x); }).catch(fail); call('cup.photos').then((x) => { if (on) setPhotos(x); }).catch(fail); return () => { on = false; }; }, [home.year, home.date]);
  if (!all) return null;
  const years = [...new Set(all.map((r) => r.year))], at = year ?? years[0], of = (id: AwardId) => all.filter((r) => r.year === at && r.award === id);
  if (at === undefined) return <div className="awards"><p className="soft">The awards are given when the last final of the season is over: the Ballon d’Or, the Golden Ball for the best young player, the Golden Glove and more.</p><Photos of={photos} /></div>;
  return <div className="awards">
    {years.length > 1 && <ul className="past">{years.map((y) => <li key={y}><button className="plain" aria-pressed={y === at} onClick={() => setYear(y)}><b className="num">{seasonName(y)}</b></button></li>)}</ul>}
    <div className="prizes">{(['ballon', 'young', 'glove', 'boot', 'maker', 'manager'] as const).map((id) => <section key={id} data-first={id === 'ballon' || undefined}><h3>{AWARD[id]}</h3><p className="soft small">{SAYS[id]}</p>
      <ol>{of(id).map((r) => <li key={r.place} className={r.club === me ? 'mine' : ''}><span className="num soft">{r.place}</span><Badge club={clubOf(r.club)} size={18} /><span className="who"><Name r={r} /><span className="small num soft">{why(r)}</span></span></li>)}</ol></section>)}</div>
    <div className="teamline"><h3>{AWARD.team}</h3><Photos of={photos.filter((p) => p.year === at)} small /></div>
    <ul className="eleven">{of('team').map((r) => <li key={r.place} className={r.club === me ? 'mine' : ''}><b className="small">{r.position}</b><Badge club={clubOf(r.club)} size={18} /><Name r={r} /><span className="small num soft">{rating(r)}</span></li>)}</ul>
  </div>;
}
/** What a man has won, one line a season */
export function Honoured({ of }: { of: AwardRow[] }) {
  const years = [...new Set(of.map((r) => r.year))], said = (r: AwardRow) => (MEDAL.has(r.award) || r.place === 1 || r.award === 'team' ? AWARD[r.award] : `${r.place === 2 ? '2nd' : '3rd'} for the ${AWARD[r.award]}`);
  if (!of.length) return null;
  return <ul className="traits small">{years.map((y) => <li key={y}><b className="num">{seasonName(y)}</b> <span>{of.filter((r) => r.year === y).map(said).join(', ')}</span></li>)}</ul>;
}
