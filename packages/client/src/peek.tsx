/** Rest on a name, and a small card says who that is. Whatever carries `data-man` or `data-club` has one. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Home, PlayerCard, TableLine } from '@bl/server/protocol';
import { Badge, Face, Form, inLeague, Level, Ovr, plural, StatusPill, STYLE_NAME, Trend } from './bits.tsx';
import { call } from './net.ts';
import { clubOf, get } from './state.ts';
import { ord } from './screens/club.tsx';
import { countryOf } from './words.ts';

type Seen = { man: PlayerCard } | { club: number; line?: TableLine };
/** Asked for once in each moment of the league */
let kept: { home?: Home; all: Map<string, Promise<unknown>> } = { all: new Map() };
function once<T>(key: string, ask: () => Promise<T>): Promise<T> {
  const { home } = get();
  if (kept.home !== home) kept = { home, all: new Map() };
  const { all } = kept, was = all.get(key) as Promise<T> | undefined;
  if (was) return was;
  const now = ask(); all.set(key, now); now.catch(() => all.delete(key));
  return now;
}
async function look(el: HTMLElement): Promise<Seen> {
  if (el.dataset.man) { const id = Number(el.dataset.man); return { man: await once(`man/${id}`, () => call('player', { id })) }; }
  const club = Number(el.dataset.club), { division } = clubOf(club); if (division === 3) return { club };
  const { table } = await once(`table/${division}`, () => call('table', { division }));
  return { club, line: table.find((l) => l.club === club) };
}
const REST = 350, GAP = 8;
export function Peek() {
  const [at, setAt] = useState<{ el: HTMLElement; seen: Seen }>(), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let on: HTMLElement | undefined, wait = 0;
    const off = () => { clearTimeout(wait); on = undefined; setAt(undefined); };
    const over = (e: PointerEvent) => {
      const el = e.pointerType === 'touch' ? null : (e.target as Element).closest<HTMLElement>('[data-man],[data-club]');
      if (el === (on ?? null)) return;
      off();
      if (!el) return;
      // a card that fails to load is simply not shown: the name still works
      on = el; wait = window.setTimeout(() => { look(el).then((seen) => { if (on === el && el.isConnected) setAt({ el, seen }); }).catch(() => undefined); }, REST);
    };
    const all = ['pointerdown', 'keydown', 'wheel', 'blur'] as const;
    document.addEventListener('pointerover', over); document.documentElement.addEventListener('pointerleave', off); addEventListener('scroll', off, true); for (const k of all) addEventListener(k, off, { passive: true });
    return () => { off(); document.removeEventListener('pointerover', over); document.documentElement.removeEventListener('pointerleave', off); removeEventListener('scroll', off, true); for (const k of all) removeEventListener(k, off); };
  }, []);
  // under the name, or above it where there is no room
  useLayoutEffect(() => {
    const b = box.current; if (!b || !at) return;
    const n = at.el.getBoundingClientRect(), low = n.bottom + GAP + b.offsetHeight <= innerHeight - GAP;
    b.style.left = `${Math.max(GAP, Math.min(n.left, innerWidth - b.offsetWidth - GAP))}px`; b.style.top = `${Math.max(GAP, low ? n.bottom + GAP : n.top - GAP - b.offsetHeight)}px`; b.style.visibility = 'visible';
  }, [at]);
  if (!at || !at.el.isConnected) return null;
  const { seen } = at;
  return <div className="peek" ref={box} role="tooltip">{'man' in seen ? <Man p={seen.man} /> : <Team id={seen.club} line={seen.line} />}</div>;
}
function Man({ p }: { p: PlayerCard }) {
  const c = p.club === undefined ? undefined : clubOf(p.club);
  return <><Face who={p} size={52} clothes={c && (p.position === 'GK' ? c.kits.keeper : c.kits.home)} /><div><p className="row"><b>{p.name}</b><Level p={p} />{p.trend !== undefined && <Trend v={p.trend} />}</p><p>{p.position}, {p.age} years</p><p className="row">{c ? <><Badge club={c} size={16} />{c.name}</> : p.abroad ? `Plays in ${countryOf(p.abroad)}` : 'No club'}</p>
    <p className="soft num">{p.apps ? `${plural(p.apps, 'match', 'matches')}, ${plural(p.goals, 'goal')}, rating ${p.rating.toFixed(2)}` : 'No match this season'}</p><StatusPill p={p} /></div></>;
}
function Team({ id, line }: { id: number; line?: TableLine }) {
  const c = clubOf(id);
  return <><Badge club={c} size={52} /><div><p className="row"><b>{c.name}</b><Ovr v={c.ovr} title="The team" /></p><p className="num">{line?.played ? `${ord(line.place)}, ${plural(line.points, 'point')}` : inLeague(c.division)}</p><p>{STYLE_NAME[c.style]}, {c.shape}</p>{line && line.form.length > 0 && <Form of={line.form} />}</div></>;
}
