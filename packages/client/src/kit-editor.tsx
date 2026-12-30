import { useEffect, useState } from 'react';
import { type Badge, BADGE_PATTERNS, badgeSvg, type BadgePattern, type BadgeShape, type BadgeSymbol, CLASH, contrast, type Kit, KIT_PATTERNS, kitDistance, type Kits, SHAPES_OF_BADGE,  SYMBOLS, type Wears } from '@bl/art';
import type { PlayerRow, Wardrobe } from '@bl/server/protocol';
import { Figure } from './figure.tsx';
import { KitPic, Pick, seasonName } from './bits.tsx';
import { call } from './net.ts';
import { clubOf, fail, refresh, useApp } from './state.ts';

type Part = Wears | 'badge' | 'past';
const NAMES: Record<Wears, string> = { home: 'Home', away: 'Away', third: 'Third', keeper: 'Keeper' }, WEARS = Object.keys(NAMES) as Wears[];
const COLOURS: [keyof Kit & ('shirt' | 'second' | 'sleeve' | 'collar' | 'number' | 'shorts' | 'sock'), string][] = [['shirt', 'Shirt'], ['second', 'Pattern'], ['sleeve', 'Sleeves'], ['collar', 'Collar'], ['number', 'Name and number'], ['shorts', 'Shorts'], ['sock', 'Socks']];
const plain = ({ badge: _, ...k }: Kit): Kit => k, all = (k: Kits, f: (x: Kit) => Kit): Kits => ({ home: f(k.home), away: f(k.away), third: f(k.third), keeper: f(k.keeper) });
const Crest = ({ badge, size }: { badge: Badge; size: number }) => <span className="art" dangerouslySetInnerHTML={{ __html: badgeSvg(badge, size) }} />;
const Colour = ({ name, value, on }: { name: string; value: string; on: (v: string) => void }) => <label className="colour1"><input type="color" value={value} onChange={(e) => on(e.target.value)} /><span>{name}</span></label>;

/** The club's badge and four kits, drawn by its manager */
export function KitEditor({ shut }: { shut: () => void }) {
  const home = useApp().home!, club = clubOf(home.manager.club), [men, setMen] = useState<PlayerRow[]>([]);
  useEffect(() => { call('squad', { club: club.id }).then(setMen).catch(fail); }, [club.id]);
  const [kits, setKits] = useState<Kits>(() => all(club.kits, plain)), [badge, setBadge] = useState<Badge>(club.badge), [part, setPart] = useState<Part>('home'), [keep, setKeep] = useState(false), [room, setRoom] = useState<Wardrobe>(), [busy, setBusy] = useState(false), [said, setSaid] = useState<string>();
  useEffect(() => { call('wardrobe').then((w) => { setRoom(w); setKeep(w.keep); }).catch(fail); }, []);
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); });
  const wear: Wears = part === 'badge' || part === 'past' ? 'home' : part, kit: Kit = { ...kits[wear], badge };
  const man = men.find((p) => (p.position === 'GK') === (wear === 'keeper') && p.look) ?? men[0];
  // sleeves and collar go with the colour they had, until they are given one of their own
  const paint = (key: (typeof COLOURS)[number][0], v: string) => { setSaid(undefined); setKits((k) => { const was = k[wear]; return { ...k, [wear]: { ...was, [key]: v, ...(key === 'shirt' && was.sleeve === was.shirt && { sleeve: v }), ...(key === 'second' && was.collar === was.second && { collar: v }) } }; }); };
  const set = (x: Partial<Kit>) => { setSaid(undefined); setKits((k) => ({ ...k, [wear]: { ...k[wear], ...x } })); };
  const mark = (x: Partial<Badge>) => { setSaid(undefined); setBadge((b) => ({ ...b, ...x })); };
  const save = async () => { setBusy(true); try { setRoom(await call('club.dress', { kits, badge, keep })); await refresh(); setSaid('Saved. Your men wear it from the next match.'); } catch (e) { setSaid(e instanceof Error ? e.message : String(e)); } setBusy(false); };
  const alike = kitDistance(kits.home, kits.away) < CLASH, faint = contrast(kits[wear].number, kits[wear].shirt) < 2;
  return <div className="veil" onClick={(e) => e.target === e.currentTarget && shut()}><div className="drawer dresser" role="dialog" aria-label="Badge and kits">
    <div className="row sp head"><h2><Crest badge={badge} size={30} /> Badge and kits</h2><button className="bt" onClick={shut}>Close</button></div>
    <Pick label="What to draw" value={part} options={[...WEARS.map((w) => [w, NAMES[w]] as const), ['badge', 'Badge'] as const, ['past', 'Museum'] as const]} onChange={setPart} />
    <div className="dress1">
      <div className="seen1">{man && <Figure who={man} height={420} clothes={kit} number={man.number} keeper={wear === 'keeper'} frame={{ top: 1.98, bottom: -0.04 }} />}<div className="row"><KitPic kit={kit} size={64} label={`${NAMES[wear]} kit`} />{part === 'badge' && <><Crest badge={badge} size={96} /><Crest badge={badge} size={18} /></>}</div></div>
      <div className="draw1">
        {part === 'badge' ? <>
          <h3>Shape</h3><div className="picks1">{(Object.keys(SHAPES_OF_BADGE) as BadgeShape[]).map((q) => <button key={q} title={q} aria-pressed={badge.shape === q} onClick={() => mark({ shape: q })}><Crest badge={{ ...badge, shape: q }} size={34} /></button>)}</div>
          <h3>Pattern</h3><div className="picks1">{(Object.keys(BADGE_PATTERNS) as BadgePattern[]).map((q) => <button key={q} title={q} aria-pressed={badge.pattern === q} onClick={() => mark({ pattern: q })}><Crest badge={{ ...badge, pattern: q }} size={34} /></button>)}</div>
          <h3>Symbol</h3><div className="picks1">{(Object.keys(SYMBOLS) as BadgeSymbol[]).map((q) => <button key={q} title={q} aria-pressed={badge.symbol === q} onClick={() => mark({ symbol: q })}><Crest badge={{ ...badge, symbol: q }} size={34} /></button>)}</div>
          <h3>Colours</h3><div className="row"><Colour name="Background" value={badge.colours[0]} on={(v) => mark({ colours: [v, badge.colours[1]] })} /><Colour name="Symbol" value={badge.colours[1]} on={(v) => mark({ colours: [badge.colours[0], v] })} /></div>
        </> : part === 'past' ? <>
          {!room?.past.length && <p className="soft">Nothing here yet. When a season ends, its kits are kept here.</p>}
          {room?.past.map((s) => <div key={s.year}><h3>Season {seasonName(s.year)}</h3><div className="row">{WEARS.map((w) => <button key={w} className="old1" title={`Wear this ${NAMES[w].toLowerCase()} kit again`} onClick={() => { setKits((k) => ({ ...k, [w]: plain(s.kits[w]) })); setPart(w); }}><KitPic kit={{ ...s.kits[w], badge }} size={54} label={`${NAMES[w]} ${seasonName(s.year)}`} /></button>)}</div></div>)}
        </> : <>
          <h3>Pattern</h3><div className="picks1">{KIT_PATTERNS.map((q) => <button key={q} title={q} aria-pressed={kits[wear].pattern === q} onClick={() => set({ pattern: q })}><KitPic kit={{ ...kits[wear], pattern: q, sponsor: undefined }} size={34} label={q} /></button>)}</div>
          <h3>Colours</h3><div className="colours1">{COLOURS.map(([key, name]) => <Colour key={key} name={name} value={kits[wear][key]} on={(v) => paint(key, v)} />)}</div>
          <h3>Sponsor</h3><p className="soft small">The name on the chest is your shirt deal: Finances, Deals.</p>
          {faint && <p className="note1 small">The name and number will be hard to read on this shirt.</p>}
          {alike && (wear === 'home' || wear === 'away') && <p className="note1 small">Home and away look much the same. In some matches both sides will be hard to tell apart.</p>}
        </>}
      </div>
    </div>
    <div className="row sp acts1"><label className="row small"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Wear these again next season (otherwise new kits come out each summer)</label>
      <span className="row"><span className="small" role="status">{said}</span><button className="go" disabled={busy || !!home.handed} onClick={() => void save()}>Save</button></span></div>
  </div></div>;
}
