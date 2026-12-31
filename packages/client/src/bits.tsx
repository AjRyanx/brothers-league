/** Small pieces used on every screen */
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { askFace, keyOf, taken } from './faces.ts';
import type { Sitter } from './match/portrait.ts';
import { shownWage, usePlayers, useWageUnit, wagePeriod } from './prefs.ts';
import { badgeSvg, type Clothes, type Kit, kitSvg, type Look, type Mood, portrait } from '@bl/art';
import type { ClubView, Judged, Opinion, PlayerRow, Reason, Weather } from '@bl/server/protocol';
import { levelAt, type Rung, RUNG_NAME, tierName, tierOf, type TeamStats, VERDICTS } from '@bl/engine';
import { clubOf, go } from './state.ts';
import { cap, countryOf, landOf } from './words.ts';

const raw = (html: string) => ({ dangerouslySetInnerHTML: { __html: html } });
export const Badge = ({ club, size }: { club: ClubView; size: number }) => { const html = useMemo(() => badgeSvg(club.badge, size, club.name), [club.badge, club.name, size]); return <span className="art" {...raw(html)} />; };
const Drawn = ({ who, size = 34, clothes, colours, mood }: { who: { id: number; look: Look; age: number; g?: 'm' | 'f'; name?: string }; size?: number; clothes?: Clothes; colours?: readonly [string, string]; mood?: Mood }) => {
  const html = useMemo(() => portrait({ ...who, clothes, colours, mood }, size), [who.id, who.look, who.age, who.g, clothes, colours, mood, size]);
  return <span className="face" style={{ '--s': `${size}px` } as CSSProperties} {...raw(html)} />;
};
type FaceProps = Parameters<typeof Drawn>[0];
/** the colours of a tracksuit or a tie for somebody whose club is not said */
const PLAIN = ['#3d4652', '#ffffff'] as const;
/** Who sits for the photo of this face */
export function sitterOf({ who, clothes, colours = PLAIN }: FaceProps): Sitter {
  const man = typeof clothes !== 'object';
  return { id: who.id, age: who.age, g: who.g, clothes: man ? { tie: colours } : clothes, look: man && clothes && clothes !== 'suit' ? { ...who.look, wear: { is: clothes, c: who.id % 3 } } : who.look };
}
/** The 3D head photo. It is asked for when it comes near the screen, and the initials keep the player identifiable until it arrives. */
function Photo(p: FaceProps) {
  const { who, size = 34 } = p, box = useRef<HTMLSpanElement>(null), sitter = sitterOf(p);
  const key = keyOf(sitter), [shot, set] = useState<{ key: string; url: string | null }>(), url = taken(key) ?? (shot?.key === key ? shot.url : undefined);
  useEffect(() => {
    if (taken(key)) return;
    let stop: (() => void) | undefined;
    const sees = new IntersectionObserver(([e]) => { if (!e!.isIntersecting) return; sees.disconnect(); stop = askFace(sitter, (u) => set({ key, url: u })); }, { rootMargin: '200px' });
    sees.observe(box.current!);
    return () => { sees.disconnect(); stop?.(); };
  }, [key]);
  if (url === null) return <Drawn {...p} />;
  return <span ref={box} className="face" style={{ '--s': `${size}px` } as CSSProperties} data-ready={!!url}><svg viewBox="0 0 1 1" width={size} height={size} role="img" aria-label={who.name ?? ''}>{url ? <image href={url} width="1" height="1" /> : <text x=".5" y=".65" fontSize=".42" fontWeight="700" textAnchor="middle" fill="#40554f">{who.name?.split(/\s+/).slice(0, 2).map((word) => word[0]).join('')}</text>}</svg></span>;
}
/** A face in the look this computer chose: a 3D photo or drawn */
export const Face = (p: FaceProps) => (usePlayers() === '3d' ? <Photo {...p} /> : <Drawn {...p} />);
export const KitPic = ({ kit, size, label }: { kit: Kit; size: number; label: string }) => { const html = useMemo(() => kitSvg(kit, size, label), [kit, size, label]); return <span className="art" {...raw(html)} />; };
/** The one scale for how good a club, a part of a team or a man is: where in the league he belongs, in five bars. `to`: he could reach this much. */
export const Bars = ({ t, to, big, guess, title }: { t: number; to?: number; big?: boolean; guess?: boolean | undefined; title?: string }) => { const says = `${tierName(t)} level${to && tierName(to) !== tierName(t) ? `, up to ${tierName(to)}` : ''}`; return <span className={`lvl ${big ? 'big' : ''}`} role="img" aria-label={`${says}, ${t} of 5 bars`} title={`${says}${title ? `. ${title}` : ''}`} data-tier={t}>{[1, 2, 3, 4, 5].map((i) => <i key={i} data-on={t >= i ? 'full' : t > i - 1 ? 'half' : undefined} data-to={(to ?? 0) > i - 1 || undefined} />)}{guess !== undefined && <u>{guess && '?'}</u>}</span>; };
/** The same from a level of 1 to 100, which is never shown */
export const Ovr = ({ v, big, guess, title = guess ? 'He is new. This is what your staff think of him; after 5 matches you know' : 'What he is showing now' }: { v: number; big?: boolean; guess?: boolean | undefined; title?: string }) => <Bars t={tierOf(v)} {...(big && { big })} guess={guess} title={title} />;
export const tierSaid = (v: number): string => ((n) => (n === 'Division 2' ? n : n.toLowerCase()))(tierName(tierOf(v)));
export const SURE = ['not sure', 'fairly sure', 'sure'] as const;
/** The one answer on another club's man. For what was only judged, the word for the step he would be on. */
export const Word = ({ v }: { v: Judged }) => <b className="word" data-rung={v.step} data-v={v.verdict} data-sure={v.sure} title={`Your staff: ${RUNG_SAYS[v.step]} They are ${SURE[v.sure]}.${v.could ? ' He could still get better.' : ''}`}>{v.verdict === undefined ? `${RUNG_NAME[v.step]}${v.sure ? '' : '?'}` : VERDICTS[v.verdict]}</b>;
export const RUNG_SAYS: Record<Rung, string> = { star: 'he would be one of your three best men.', starter: 'he is better than the man who plays there now.', squad: 'he would be your second choice.', backup: 'he is a man for emergencies.', not: 'he is not good enough for you.' };
/** One opinion: the word, how sure he is, and why */
export const Said = ({ o }: { o: Opinion }) => <span className="soft small">{RUNG_SAYS[o.step].replace(/^he /, 'He ').replace(/\.$/, `, ${SURE[o.sure]}.`)}</span>;
type Known = { ovr?: number; guess?: true; view: Judged };
/** Where he belongs in the league: sure for your own men, what your staff think for everybody else */
export const Level = ({ p, title }: { p: Known; title?: string }) => (p.ovr === undefined ? <Bars t={p.view.tier} guess={!p.view.sure} title={`Your staff are ${SURE[p.view.sure]}. For you: ${RUNG_NAME[p.view.step].toLowerCase()}`} /> : <Ovr v={p.ovr} guess={p.guess ?? false} {...(title && !p.guess && { title })} />);
/** Only for putting men in order, never to show */
export const lv = (p: { ovr?: number; view: Judged }): number => p.ovr ?? levelAt(p.view.tier);
/** the level as a word, inside a sentence */
export const said = (p: Known): string => (p.ovr === undefined ? ((n) => (n === 'Division 2' ? n : n.toLowerCase()))(tierName(p.view.tier)) : tierSaid(p.ovr));
export const Club = ({ id, size = 18, short, ovr }: { id: number; size?: number; short?: boolean; ovr?: boolean }) => { const c = clubOf(id); return <button className="plain row club" data-club={id} onClick={() => go({ at: 'mine', club: id })}><Badge club={c} size={size} /><span>{short ? c.short : c.name}</span>{ovr && <Ovr v={c.ovr} title="The team" />}</button>; };
/** Where somebody plays who has no club in this game: a country, or nowhere */
export const Away = ({ abroad }: { abroad?: string }) => (abroad ? <span className="small away" title={`Plays in ${countryOf(abroad)}. Your staff know him less than men from here.`}>{landOf(abroad)} <small className="soft">abroad</small></span> : <span className="soft small">No club</span>);
/** Beside the club that wears the Crown */
export const Crown = ({ size = 16, title = 'Wears the Crown. Beating them is worth 4 points.' }: { size?: number; title?: string }) => <span className="crown" role="img" aria-label={title} title={title} {...raw(`<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.2 18.6 1.6 6.9l5.7 4.3L12 3.6l4.7 7.6 5.7-4.3-1.6 11.7z" fill="#f2b632" stroke="#7a4b00" stroke-width="1.5" stroke-linejoin="round"/><path d="M4.4 21.4h15.2" stroke="#7a4b00" stroke-width="2.4" stroke-linecap="round"/></svg>`)} />;
/** A result in the colour of how it went for the club `of` */
type Ended = { score?: [number, number]; extra?: true; pens?: [number, number] };
export const outcome = (f: Ended & { home: number }, of: number): 'W' | 'D' | 'L' => { const s = f.pens ?? f.score!, d = (s[0] - s[1]) * (f.home === of ? 1 : -1); return d > 0 ? 'W' : d < 0 ? 'L' : 'D'; };
/** How a cup tie ended when 90 minutes were not enough */
export const ending = (f: Ended): string => (f.pens ? `${f.pens.join('–')} on penalties` : f.extra ? 'after extra time' : '');
export const Score = ({ f, of }: { f: Ended & { home: number }; of: number }) => { const r = outcome(f, of); return <span className="sc num" data-r={r} title={`${{ W: 'Won', D: 'Drew', L: 'Lost' }[r]}${ending(f) && `, ${ending(f)}`}`}>{f.score!.join('–')}{f.pens ? <small> pens</small> : f.extra && <small> a.e.t.</small>}</span>; };
/** Money: 12.4m, 907k */
export const cash = (v: number): string => (v < 0 ? `−${cash(-v)}` : v >= 1e6 ? `${(v / 1e6).toFixed(v >= 1e8 ? 0 : 1).replace('.0', '')}m` : v >= 1e4 ? `${Math.round(v / 1e3)}k` : v >= 1e3 ? `${(v / 1e3).toFixed(1).replace('.0', '')}k` : String(Math.round(v)));
export function WageAmount({ monthly, suffix = false }: { monthly: number; suffix?: boolean }) { const unit = useWageUnit(); return <>{cash(shownWage(monthly, unit))}{suffix ? ` ${wagePeriod(unit)}` : ''}</>; }
export function WagePeriod() { return wagePeriod(useWageUnit()); }
export const plural = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;
export const Form = ({ of }: { of: ('W' | 'D' | 'L')[] }) => <span className="form">{of.map((r, i) => <i key={i} data-r={r} title={{ W: 'Won', D: 'Drew', L: 'Lost' }[r]}>{r}</i>)}</span>;
/** Better or worse than before, or than somebody else: one arrow for a little, two for clearly. `says`: also in words */
export const Diff = ({ v, hide = 0.05, says }: { v: number; hide?: number; says?: boolean }) => { if (Math.abs(v) < hide) return says ? <span className="soft">same</span> : null; const much = Math.abs(v) >= 2, word = `${much ? 'Clearly' : 'A little'} ${v > 0 ? 'better' : 'worse'}`; return <span className={`diff ${v > 0 ? 'up' : 'down'}`} role="img" aria-label={word} title={word}>{(v > 0 ? '▲' : '▼').repeat(much ? 2 : 1)}</span>; };
export const Trend = ({ v }: { v: number }) => (Math.abs(v) < 0.6 ? <span className="soft" title="Steady">–</span> : <span className={v > 0 ? 'up' : 'down'} title={v > 0 ? 'Getting better' : 'Getting worse'}>{v > 0 ? '▲' : '▼'}<span className="hide">{v > 0 ? 'up' : 'down'}</span></span>);
export const Bar = ({ v, label, warn = 78, bad = 60 }: { v: number; label?: string; warn?: number; bad?: number }) => <span className="bar" title={label}><i style={{ width: `${v}%` }} data-level={v < bad ? 'bad' : v < warn ? 'warn' : 'good'} /></span>;
export function Pick<T extends string | number>({ value, options, onChange, label, disabled }: { value: T; options: readonly (readonly [T, string, string?])[]; onChange: (v: T) => void; label: string; disabled?: boolean }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, name, tip]) => <button key={v} type="button" aria-pressed={v === value} title={tip} disabled={disabled} onClick={() => v !== value && onChange(v)}>{name}</button>)}</div>;
}
export const Card = ({ title, children, className = '', side }: { title?: ReactNode; children: ReactNode; className?: string; side?: ReactNode }) => <section className={`card ${className}`}>{(title || side) && <div className="row sp head">{title && <h2>{title}</h2>}{side}</div>}{children}</section>;
export const date = (d: string, long = false): string => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: long ? 'long' : 'short', ...(long && { year: 'numeric' }), timeZone: 'UTC' });
/** Sat 12 Sep, 17:30. Or only the day of the week, for something in these days. */
export const when = (f: { date: string; time?: string }, near = false): string => `${new Date(`${f.date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', ...(!near && { day: 'numeric', month: 'short' }), timeZone: 'UTC' })}${f.time ? `${near ? '' : ','} ${f.time}` : ''}`;
/** Any part of a date, in English */
export const day = (d: string, o: Intl.DateTimeFormatOptions): string => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
export const hour = (clock: number): string => `${String(Math.floor(clock / 60)).padStart(2, '0')}:${String(Math.floor(clock % 60)).padStart(2, '0')}`;
export const StatusPill = ({ p }: { p: { status: PlayerRow['status']; out?: PlayerRow['out'] } }) => (p.status === 'fit' ? null : <span className="pill" data-k={p.status} title={p.out?.why}>{p.status === 'tired' ? 'Tired' : `${p.status === 'injured' ? 'Injured' : 'Suspended'}, ${p.out!.matches} ${p.out!.matches === 1 ? 'match' : 'matches'}`}</span>);
export const Why = ({ r, good }: { r?: Reason; good: boolean }) => (r ? <p className="why"><b className={good ? 'up' : 'down'} title={good ? 'Helping him' : 'Holding him back'}>{good ? '+' : '−'}</b><span>{cap(r.text)} <Diff v={r.pull} /></span></p> : null);
export { STYLE_NAME } from './words.ts';

export function StatBars({ stats: [a, b], side }: { stats: [TeamStats, TeamStats]; side: 0 | 1 }) {
  const all = a.pos + b.pos || 1, pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0), rows: [string, number, number, string?][] = [['Possession', pct(a.pos, all), 100 - pct(a.pos, all), '%'], ['Shots', a.sh, b.sh], ['On target', a.on, b.on], ['Chance quality', Math.round(a.xg * 10) / 10, Math.round(b.xg * 10) / 10], ['Passes completed', pct(a.ok, a.pas), pct(b.ok, b.pas), '%'], ['Corners', a.cor, b.cor], ['Fouls', a.foul, b.foul], ['Offsides', a.off, b.off]];
  return <div className="stats" data-side={side}>{rows.map(([name, x, y, unit = '']) => <div key={name}><b className="num">{x}{unit}</b><span>{name}</span><b className="num">{y}{unit}</b><i><u style={{ width: `${(x / (x + y || 1)) * 100}%` }} /></i></div>)}</div>;
}

/* ---- days and weather ---- */
/** Saturday 14 November 2026 */
export const longDate = (d: string): string => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const SKY: Record<Weather['sky'], string> = { sun: 'Sunny', cloud: 'Cloudy', rain: 'Rain', storm: 'Storm', snow: 'Snow', fog: 'Fog' };
const CLOUD = '<path d="M6.5 17.5h10a3.6 3.6 0 0 0 .4-7.2 5 5 0 0 0-9.6-1A4.1 4.1 0 0 0 6.5 17.5z" fill="#e9eef3" stroke="#7d8a97" stroke-width="1.2"/>';
const ICON: Record<Weather['sky'], string> = {
  sun: '<circle cx="12" cy="12" r="4.6" fill="#ffc531"/><g stroke="#f0a400" stroke-width="1.7" stroke-linecap="round">' + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const r = (a * Math.PI) / 180; return `<line x1="${12 + Math.cos(r) * 7}" y1="${12 + Math.sin(r) * 7}" x2="${12 + Math.cos(r) * 9.6}" y2="${12 + Math.sin(r) * 9.6}"/>`; }).join('') + '</g>',
  cloud: '<circle cx="15.5" cy="8" r="3.6" fill="#ffc531"/>' + CLOUD,
  rain: CLOUD.replace('#e9eef3', '#c9d3dd') + '<g stroke="#3d86d1" stroke-width="1.6" stroke-linecap="round"><line x1="8" y1="19.5" x2="7" y2="22"/><line x1="12" y1="19.5" x2="11" y2="22"/><line x1="16" y1="19.5" x2="15" y2="22"/></g>',
  storm: CLOUD.replace('#e9eef3', '#8d99a6') + '<path d="M12.5 17l-2.6 3.6h2.3l-1.5 3 3.6-4.3h-2.3l1.4-2.3z" fill="#ffc531"/>',
  snow: CLOUD + '<g fill="#7fb3e6"><circle cx="8" cy="20.5" r="1.2"/><circle cx="12" cy="21.8" r="1.2"/><circle cx="16" cy="20.5" r="1.2"/></g>',
  fog: '<g stroke="#9aa6b2" stroke-width="1.8" stroke-linecap="round"><line x1="4" y1="9" x2="20" y2="9"/><line x1="6" y1="13" x2="18" y2="13"/><line x1="4" y1="17" x2="20" y2="17"/></g>',
};
export const WeatherIcon = ({ w, size = 22 }: { w: Weather; size?: number }) => <span className="wx" title={`${SKY[w.sky]}, ${w.deg}°${w.wind >= 10 ? `, windy (${w.wind} m/s)` : ''}`} {...raw(`<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICON[w.sky]}</svg>`)} />;
export const WeatherText = ({ w }: { w: Weather }) => <span className="row wxt"><WeatherIcon w={w} /><span>{SKY[w.sky]}, <b className="num">{w.deg}°</b>{w.wind >= 10 && <span className="soft">, windy</span>}</span></span>;
/** Where a club plays its league. The Giants play none here. */
export const inLeague = (division: number): string => (division === 3 ? 'Abroad' : `Division ${division}`);
/** A season by the years it lies in: 2026/27 */
export const seasonName = (year: number): string => `${year}/${String(year + 1).slice(2)}`;
