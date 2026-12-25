/** Small pieces used on every screen */
import { type CSSProperties, type ReactNode, useMemo } from 'react';
import { badgeSvg, type Clothes, type Kit, kitSvg, type Look, type Mood, portrait } from '@bl/art';
import type { ClubView, PlayerRow, Reason, Weather } from '@bl/server/protocol';
import type { TeamStats } from '@bl/engine';
import { clubOf, go } from './state.ts';
import { cap } from './words.ts';

const raw = (html: string) => ({ dangerouslySetInnerHTML: { __html: html } });
export const Badge = ({ club, size }: { club: ClubView; size: number }) => { const html = useMemo(() => badgeSvg(club.badge, size, club.name), [club.badge, club.name, size]); return <span className="art" {...raw(html)} />; };
export const Face = ({ who, size = 34, clothes, colours, mood }: { who: { id: number; look: Look; age: number; g?: 'm' | 'f'; name?: string }; size?: number; clothes?: Clothes; colours?: readonly [string, string]; mood?: Mood }) => {
  const html = useMemo(() => portrait({ ...who, clothes, colours, mood }, size), [who.id, who.look, who.age, who.g, clothes, colours, mood, size]);
  return <span className="face" style={{ '--s': `${size}px` } as CSSProperties} {...raw(html)} />;
};
export const KitPic = ({ kit, size, label }: { kit: Kit; size: number; label: string }) => { const html = useMemo(() => kitSvg(kit, size, label), [kit, size, label]); return <span className="art" {...raw(html)} />; };
/** Neutral steps: darker is better. Green and red only ever mean better or worse than before. */
const tier = (v: number) => { const n = Math.round(v); return n >= 80 ? 4 : n >= 75 ? 3 : n >= 70 ? 2 : 1; };
export const Ovr = ({ v, big, title = 'Overall: what he is showing now' }: { v: number; big?: boolean; title?: string }) => <b className={`ovr num ${big ? 'big' : ''}`} title={title} data-tier={tier(v)}>{Math.round(v)}</b>;
export const Club = ({ id, size = 18, short, ovr }: { id: number; size?: number; short?: boolean; ovr?: boolean }) => { const c = clubOf(id); return <button className="plain row club" onClick={() => go({ at: 'squad', club: id })}><Badge club={c} size={size} /><span>{short ? c.short : c.name}</span>{ovr && <Ovr v={c.ovr} title="Team overall" />}</button>; };
/** A result in the colour of how it went for the club `of` */
export const outcome = (f: { home: number; score?: [number, number] }, of: number): 'W' | 'D' | 'L' => { const d = (f.score![0] - f.score![1]) * (f.home === of ? 1 : -1); return d > 0 ? 'W' : d < 0 ? 'L' : 'D'; };
export const Score = ({ f, of }: { f: { home: number; score?: [number, number] }; of: number }) => { const r = outcome(f, of); return <span className="sc num" data-r={r} title={{ W: 'Won', D: 'Drew', L: 'Lost' }[r]}>{f.score!.join('–')}</span>; };
/** Money: 12.4m, 907k */
export const cash = (v: number): string => (v >= 1e6 ? `${(v / 1e6).toFixed(v >= 1e8 ? 0 : 1).replace('.0', '')}m` : v >= 1e4 ? `${Math.round(v / 1e3)}k` : v >= 1e3 ? `${(v / 1e3).toFixed(1).replace('.0', '')}k` : String(Math.round(v)));
export const plural = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;
export const Form = ({ of }: { of: ('W' | 'D' | 'L')[] }) => <span className="form">{of.map((r, i) => <i key={i} data-r={r} title={{ W: 'Won', D: 'Drew', L: 'Lost' }[r]}>{r}</i>)}</span>;
export const Diff = ({ v, unit = '', hide = 0.05 }: { v: number; unit?: string; hide?: number }) => (Math.abs(v) < hide ? null : <span className={`diff num ${v > 0 ? 'up' : 'down'}`}>{v > 0 ? '+' : '−'}{Math.abs(v).toFixed(1)}{unit}</span>);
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
export const STYLE_NAME: Record<string, string> = { possession: 'Possession', 'counter-attack': 'Counter-attack', 'high press': 'High press', balanced: 'Balanced', 'low block': 'Low block', gegenpress: 'Gegenpress' };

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
/** A season by the years it lies in: 2026/27 */
export const seasonName = (year: number): string => `${year}/${String(year + 1).slice(2)}`;
