/** Starting a game: who you are and which club you take */
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { type Look, makeBadges, makeKits, makeLook, type Wear, WEAR_COLOURS, type WearName, wearOf } from '@bl/art';
import type { ClubView } from '@bl/server/protocol';
import { Figure } from '../figure.tsx';
import { cash, Badge, KitPic, Ovr, Pick, STYLE_NAME } from '../bits.tsx';
import { call } from '../net.ts';
import type { Scene } from './dressing-room.tsx';
import { arrive, enter, fail, set, useApp } from '../state.ts';

const STARTER = { colours: ['#1d3a6e', '#f1ece0'] as [string, string] };
/** The dressing room before there is a club */
export const FIRST: Scene = { badge: makeBadges([{ name: 'Brothers League', ...STARTER }], 'menu')[0]!, kit: makeKits('menu', STARTER.colours).home, colours: STARTER.colours, look: makeLook('menu/first', 'ENG', 40, 'm'), g: 'm', shirts: [] };
/** The clubs to choose from, with what matters about each */
export const PickClub = ({ clubs, value, onPick }: { clubs: ClubView[]; value?: number; onPick: (id: number) => void }) => <div className="pickclub">{clubs.map((c) => <button type="button" key={c.id} aria-pressed={c.id === value} onClick={() => onPick(c.id)}><Badge club={c} size={44} /><b>{c.name}</b><span className="soft small">{c.ground}, {c.capacity.toLocaleString('en-GB')}</span>{c.budget !== undefined && <span className="small num">{cash(c.budget)} to spend</span>}<span className="row small"><Ovr v={c.ovr} title="The team" /> {STYLE_NAME[c.style]}</span><span className="row"><KitPic kit={c.kits.home} size={26} label="Home kit" /><KitPic kit={c.kits.away} size={26} label="Away kit" /></span></button>)}</div>;
const WEARS: [WearName, string][] = [['suit', 'Suit'], ['open', 'Suit, no tie'], ['tracksuit', 'Tracksuit'], ['shirt', 'Shirt'], ['jumper', 'Jumper']];
/** the mirror shows him down to his belt */
const MIRROR = { top: 2.0, bottom: 1.04, turn: -0.2 };
/** what a new manager wears until he chooses */
export const SUIT: Wear = { is: 'suit', c: 1 };
/** Who you are: a face and clothes for the touchline */
export const Myself = ({ look, g, wear, colours, onG, onFace, onWear }: { look: Look; wear: Wear; onWear: (w: Wear) => void; g: 'm' | 'f'; colours?: readonly [string, string]; onG: (g: 'm' | 'f') => void; onFace: () => void }) => <><div className="mirror" aria-hidden="true"><Figure who={{ id: 1, look, age: 40, g }} height={330} clothes={{ tie: colours ?? STARTER.colours }} frame={MIRROR} /></div><div className="me"><span>Your manager</span><div className="row"><Pick label="Manager" value={g} options={[['m', 'Man'], ['f', 'Woman']]} onChange={onG} /><button type="button" className="bt" onClick={onFace}>Another face</button></div><div className="row"><Pick label="Outfit" value={wear.is} options={WEARS} onChange={(is) => onWear(wearOf({ is, c: 0 })!)} /><button type="button" className="bt" style={{ visibility: WEAR_COLOURS[wear.is].length > 1 ? undefined : 'hidden' }} onClick={() => onWear(wearOf({ is: wear.is, c: wear.c + 1 })!)}>Another colour</button></div></div></>;
export const PinField = ({ value, onChange, label = 'Your PIN: four numbers' }: { value: string; onChange: (v: string) => void; label?: string }) => <label>{label}<input value={value} inputMode="numeric" autoComplete="off" pattern="\d{4}" maxLength={4} required placeholder="0000" title="Four numbers" onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} /></label>;
/** `online` starts a league to play with others: same form, with a PIN, and the clubs are always close in strength */
export function NewGame({ onLook, online }: { onLook: (s: Scene) => void; online?: boolean }) {
  const [name, setName] = useState(online ? 'Brothers League' : 'Our league'), [manager, setManager] = useState(''), [pin, setPin] = useState(''), [seed, setSeed] = useState(() => Math.random().toString(36).slice(2, 8)), [clubs, setClubs] = useState<ClubView[]>([]), [club, setClub] = useState(0), [g, setG] = useState<'m' | 'f'>('m'), [face, setFace] = useState(1), [wear, setWear] = useState(SUIT), [all, setAll] = useState(false), app = useApp();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { let on = true; void call(online ? 'host.clubs' : 'clubs', { seed }).then((c) => { if (on) { const first = c.filter((x) => x.division === 1); setClubs(first); setClub(first[online ? 0 : 9]!.id); } }).catch(fail); return () => { on = false; }; }, [seed]);
  const mine = clubs.find((c) => c.id === club), shown = all || online ? clubs : clubs.slice(5, 11), look = useMemo((): Look => ({ ...makeLook(`manager/${seed}/${g}/${face}`, 'ENG', 40, g), wear }), [seed, g, face, wear]);
  useEffect(() => { if (mine) onLook({ badge: mine.badge, kit: mine.kits.home, colours: mine.colours, look, g, shirts: [] }); }, [mine, look, g, onLook]);
  const begin = (e: FormEvent) => { e.preventDefault(); set({ working: true }); (online ? call('host.new', { title: name, seed, name: manager, g, face, wear, pin, club }).then((place) => { set({ home: undefined, live: undefined }); arrive(place); }) : call('new', { name, manager, seed, club, g, face, wear }).then(enter)).catch(fail).finally(() => set({ working: false })); };
  return <form className="new" onSubmit={begin}>
    <h2>{online ? 'New league to play together' : 'New game'}</h2>
    <div className="fields">
      <label>{online ? 'Name of the league' : 'Name of the save'}<input value={name} maxLength={40} required onChange={(e) => setName(e.target.value)} /></label>
      <label>Your name<input value={manager} maxLength={30} required autoFocus placeholder="Manager" onChange={(e) => setManager(e.target.value)} /></label>
      {online && <PinField value={pin} onChange={setPin} />}
      <Myself look={look} g={g} wear={wear} onWear={setWear} colours={mine?.colours} onG={setG} onFace={() => setFace(face + 1)} />
    </div>
    <div className="row sp"><h3>{all ? 'Every Division 1 club' : 'Mid-table clubs, close in strength'}</h3><span className="row">{!online && <button type="button" className="bt" onClick={() => setAll(!all)}>{all ? 'Only mid-table' : 'Show all twenty'}</button>}<button type="button" className="bt" title="New names, players and strengths" onClick={() => setSeed(Math.random().toString(36).slice(2, 8))}>Another world</button></span></div>
    <PickClub clubs={shown} value={club} onPick={setClub} />
    <button className="go big" disabled={app.working || !mine}>{app.working ? 'Making the world…' : mine ? (online ? 'Open the lobby' : `Take over ${mine.name}`) : 'Loading clubs…'}</button>
  </form>;
}
