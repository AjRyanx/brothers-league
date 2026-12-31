/** Ctrl+K: one search for every page, club and player */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Home, MarketRow } from '@bl/server/protocol';
import { Badge, inLeague, Level, lv, Ovr } from './bits.tsx';
import { call } from './net.ts';
import { clubOf, fail, jump, type Route, set, useApp } from './state.ts';
import { countryOf } from './words.ts';

/** Letters without accents, so that "Muller" finds Müller */
export const bare = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ|ð/g, 'd').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ß/g, 'ss').replace(/ı/g, 'i').replace(/[’'`.]/g, '').replace(/-/g, ' ').trim();
/** How well a name fits: 0 is the whole name, then its start, then the start of a word in it. None when it does not fit. */
export function fits(name: string, asked: string): number | undefined {
  const n = bare(name), q = bare(asked);
  if (!q) return undefined;
  if (n === q) return 0;
  if (n.startsWith(q)) return 1;
  const words = n.split(/\s+/), all = q.split(/\s+/);
  return words.includes(q) ? 0.5 : all.every((w) => words.some((x) => x.startsWith(w))) ? 2 : undefined;
}
const PAGES: { name: string; where: string; also?: string; to: Route }[] = [
  { name: 'Home', where: 'Next match, who is waiting, last five', also: 'messages inbox news mail', to: { at: 'club' } },
  { name: 'Team', where: 'Line-up and formations', also: 'players lineup eleven bench formation', to: { at: 'team', tab: 'players' } },
  { name: 'Instructions', where: 'Team', also: 'tactics plan ideas pressing defending', to: { at: 'team', tab: 'plan' } },
  { name: 'Set pieces', where: 'Team', also: 'corners free kicks penalties', to: { at: 'team', tab: 'pieces' } },
  { name: 'Squad', where: 'Your players', to: { at: 'squad' } },
  { name: 'Scouting', where: 'Briefs, player discovery, shortlist and scouting staff', also: 'scout watch shortlist recruitment numbers', to: { at: 'scouting', tab: 'briefs' } },
  { name: 'Briefs', where: 'Scouting', also: 'recruitment scout targets positions', to: { at: 'scouting', tab: 'briefs' } },
  { name: 'The numbers', where: 'Scouting', also: 'profiles statistics analyst', to: { at: 'scouting', tab: 'numbers' } },
  { name: 'Scouted', where: 'Scouting', also: 'known watched players', to: { at: 'scouting', tab: 'scouted' } },
  { name: 'Shortlist', where: 'Scouting', also: 'starred players watch', to: { at: 'scouting', tab: 'shortlist' } },
  { name: 'Recruitment record', where: 'Scouting', also: 'looking back signings expected right profiles trust', to: { at: 'scouting', tab: 'record' } },
  { name: 'Transfers', where: 'Buy and borrow players', also: 'market buy scout', to: { at: 'transfers', tab: 'players' } },
  { name: 'My deals', where: 'Transfers', also: 'offers bids loans scouts names', to: { at: 'transfers', tab: 'deals' } },
  { name: 'My contracts', where: 'Transfers', also: 'wages', to: { at: 'transfers', tab: 'contracts' } },
  { name: 'Finances', where: 'Club', also: 'money income budget books debt wages', to: { at: 'mine', tab: 'money' } },
  { name: 'Sponsors', where: 'Club, Finances', also: 'sponsor deals shirt kit maker ground stadium name offers', to: { at: 'mine', tab: 'sponsors' } },
  { name: 'Your ground', where: 'Club', also: 'stadium stands seats build capacity', to: { at: 'mine', tab: 'stadium' } },
  { name: 'Youth academy', where: 'Club', also: 'youngsters talents build', to: { at: 'mine' } },
  { name: 'Badge and kits', where: 'Club', also: 'shirt kit badge crest colours sponsor museum design', to: { at: 'mine' } },
  { name: 'Transfer news', where: 'Transfers', also: 'moves', to: { at: 'transfers', tab: 'news' } },
  { name: 'Staff', where: 'The people who work for you', also: 'coach coaches physio scout analyst assistant youth', to: { at: 'staff' } },
  { name: 'Jobs', where: 'Staff', also: 'delegate hand over assistant line-up substitutions set pieces who does what money limits contracts sell lend buy', to: { at: 'staff', tab: 'jobs' } },
  { name: 'Training', where: 'Staff', also: 'focus coach grow learn habit january youth', to: { at: 'staff', tab: 'training' } },
  { name: 'Staff market', where: 'Staff', also: 'hire sack coach physio scout analyst budget', to: { at: 'staff', tab: 'market' } },
  { name: 'Table', where: 'Season', also: 'standings league', to: { at: 'season', tab: 'table' } },
  { name: 'Fixtures', where: 'Season', also: 'matches results schedule', to: { at: 'season', tab: 'fixtures' } },
  { name: 'Calendar', where: 'Season', also: 'dates days weather', to: { at: 'season', tab: 'calendar' } },
  { name: 'Top scorers', where: 'Season', also: 'goals', to: { at: 'season', tab: 'scorers' } },
  { name: 'Your ideas', where: 'Season', to: { at: 'season', tab: 'ideas' } },
  { name: 'Past seasons', where: 'Season', also: 'history', to: { at: 'season', tab: 'history' } },
];
/** The players of one moment are asked for once */
let known: { home: Home; rows: Promise<MarketRow[]> } | undefined;
const playersOf = (home: Home): Promise<MarketRow[]> => { if (known?.home !== home) { const rows = call('market'); known = { home, rows }; rows.catch(() => { known = undefined; }); } return known.rows; };

type Hit = { key: string; to: Route } & ({ page: (typeof PAGES)[number] } | { club: number } | { man: MarketRow });
const MOST = 9;
export function Find({ home }: { home: Home }) {
  const app = useApp(), [q, setQ] = useState(''), [rows, setRows] = useState<MarketRow[]>(), [at, setAt] = useState(0), box = useRef<HTMLInputElement>(null), shut = () => set({ finding: false });
  useEffect(() => { const was = document.activeElement as HTMLElement | null; box.current?.focus(); return () => { if (was?.isConnected) was.focus(); }; }, []);
  useEffect(() => { let on = true; playersOf(home).then((r) => { if (on) setRows(r); }).catch(fail); return () => { on = false; }; }, [home]);
  const hits = useMemo((): Hit[] => {
    const page = (p: (typeof PAGES)[number]): Hit => ({ key: `page/${p.name}`, to: p.to, page: p });
    if (!bare(q)) return PAGES.slice(0, MOST).map(page);
    const found: { hit: Hit; by: number }[] = [];
    for (const p of PAGES) { const n = fits(p.name, q) ?? (fits(p.also ?? '', q) !== undefined ? 3 : undefined); if (n !== undefined) found.push({ hit: page(p), by: n * 1000 }); }
    for (const c of app.clubs.values()) { const n = fits(c.name, q) ?? (bare(c.short) === bare(q) ? 0.5 : undefined); if (n !== undefined) found.push({ hit: { key: `club/${c.id}`, to: { at: 'mine', club: c.id }, club: c.id }, by: n * 1000 + 100 }); }
    // the better known of two with the same name comes first, and his own men before all others
    for (const p of rows ?? []) { const n = fits(p.name, q); if (n !== undefined) found.push({ hit: { key: `man/${p.id}`, to: p.club === undefined ? { at: 'transfers', tab: 'players', player: p.id } : { at: 'squad', club: p.club, player: p.id }, man: p }, by: n * 1000 + 300 - lv(p) - (p.club === home.manager.club ? 150 : 0) }); }
    return found.sort((a, b) => a.by - b.by).slice(0, MOST).map((f) => f.hit);
  }, [q, rows, app.clubs, home]);
  const now = Math.min(at, hits.length - 1), open = (h?: Hit) => { if (!h) return; shut(); jump(h.to); };
  const key = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape' || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); shut(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) setAt((now + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length); }
    else if (e.key === 'Enter') { e.preventDefault(); open(hits[now]); }
    else if (e.key === 'Tab') e.preventDefault();
  };
  return <div className="veil finder" onMouseDown={(e) => { if (e.target === e.currentTarget) shut(); }} onKeyDown={key}>
    <div role="dialog" aria-modal="true" aria-label="Search">
      <input ref={box} value={q} placeholder="A player, a club or a page" aria-label="Search for a player, a club or a page" role="combobox" aria-expanded aria-controls="found" aria-activedescendant={hits[now] && `hit-${now}`} autoComplete="off" spellCheck={false} onChange={(e) => { setQ(e.target.value); setAt(0); }} />
      <ul id="found" role="listbox" aria-label="Found">{hits.map((h, i) => <li key={h.key} id={`hit-${i}`} role="option" aria-selected={i === now} onMouseMove={() => { if (i !== now) setAt(i); }} onClick={() => open(h)}>
        {'page' in h ? <><i className="to" aria-hidden="true">›</i><b>{h.page.name}</b><span className="soft">{h.page.where}</span></>
          : 'club' in h ? ((c) => <><Badge club={c} size={24} /><b>{c.name}</b><span className="soft">{inLeague(c.division)}</span><Ovr v={c.ovr} title="The team" /></>)(clubOf(h.club))
            : <>{h.man.club === undefined ? <i className="to" aria-hidden="true">–</i> : <Badge club={clubOf(h.man.club)} size={24} />}<b>{h.man.name}</b><span className="soft">{h.man.position}, {h.man.age} years, {h.man.club !== undefined ? clubOf(h.man.club).name : h.man.abroad ? `plays in ${countryOf(h.man.abroad)}` : 'no club'}</span><Level p={h.man} /></>}
      </li>)}</ul>
      {!hits.length && <p className="soft">{rows ? 'Nobody and nothing by that name.' : 'Looking…'}</p>}
      <p className="soft small keys"><span><kbd>↑</kbd> <kbd>↓</kbd> choose</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></p>
    </div>
  </div>;
}
