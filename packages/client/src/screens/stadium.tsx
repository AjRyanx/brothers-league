/** His ground: seen from any side, stand by stand, and what each would be like a size up before he pays for it */
import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { ClubView, SponsorsView, WorksView } from '@bl/server/protocol';
import { cash, Card, Pick } from '../bits.tsx';
import { call } from '../net.ts';
import { fail, refresh } from '../state.ts';
import { type Look, Showroom } from '../match/showroom.ts';
import { keep, recall } from '../match/snapshots.ts';
import { longDay } from './deals.tsx';

type Side = WorksView['stands'][number]['side'];
const seats = (v: number) => v.toLocaleString('en-GB');
/** what a stand of each size is, as ../match/stands.ts draws it */
const IS = ['A grass bank', 'A standing terrace in the open', 'Seats under a roof on posts', 'Two tiers under a wide roof', 'Three tiers and a row of glass boxes'];
export const Size = ({ v, of }: { v: number; of: number }) => <span className="size9" role="img" aria-label={`${v} of ${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} data-on={i < v || undefined} />)}</span>;

/** The ground from above, flat: for a computer that cannot draw it in 3D. The higher a stand, the deeper it is drawn. */
export function Plan({ d }: { d: WorksView }) {
  return <svg className="plan9" viewBox="0 0 240 170" role="img" aria-label={`${d.ground} from above`}>
    <rect x="62" y="48" width="116" height="74" rx="2" className="grass9" /><path d="M120 48v74M62 66h14v38H62M178 66h-14v38h14" className="line9" /><circle cx="120" cy="85" r="12" className="line9" />
    {d.stands.map((s) => { const deep = 8 + s.level * 8, building = d.now.some((n) => n.what === s.side), at = { N: [62, 44 - deep, 116, deep], S: [62, 126, 116, deep], W: [58 - deep, 48, deep, 74], E: [182, 48, deep, 74] }[s.side] as [number, number, number, number];
      return <rect key={s.side} x={at[0]} y={at[1]} width={at[2]} height={at[3]} rx="3" className="stand9" data-building={building || undefined}><title>{s.name}</title></rect>; })}
  </svg>;
}

/** The last ground looked at stays built for a while, so that coming back to it takes no time */
let spare: { key: string; room: Showroom; until: number } | undefined;
const forget = (): void => { if (spare) { clearTimeout(spare.until); spare.room.end(); spare = undefined; } };

/** The drawn ground. `names`: the stands are labelled and can be clicked. `flat`: what is shown if it cannot be drawn. */
export function Ground3D({ club, date, look = 'all', night = false, full = 0.9, chosen, fresh = false, names, onPick, spin = false, flat }: { club: ClubView; date: string; look?: Look; night?: boolean; full?: number; chosen?: number; fresh?: boolean; names?: readonly string[]; onPick?: (k: number) => void; spin?: boolean; flat: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), tags = useRef<(HTMLButtonElement | null)[]>([]), [room, setRoom] = useState<Showroom>(), [broken, setBroken] = useState(false);
  const [before, setBefore] = useState<string>(), picture = JSON.stringify(['ground', club.id, club.stands, club.site, !!names]);
  useEffect(() => {
    let s: Showroom | undefined, gone = false, later = 0, url = '';
    const key = JSON.stringify([club.id, date, spin, !!names]);
    const set = (r: Showroom): void => {
      s = r; r.spin = spin;
      r.drawn = (canvas) => keep(picture, canvas);
      r.tags = (at) => at.forEach((p, k) => { const t = tags.current[k]; if (!t) return; t.style.display = p ? '' : 'none'; if (p) t.style.transform = `translate(-50%,-100%) translate(${p[0]}px,${p[1]}px)`; });
      setBefore(undefined); setRoom(r);
    };
    const build = (): void => { if (gone) return; forget(); try { set(new Showroom(box.current!, date, club.id % 4)); } catch { setBroken(true); } };
    if (spare?.key === key) { const r = spare.room; clearTimeout(spare.until); spare = undefined; r.wake(box.current!); set(r); }
    // building holds up the page, so the last picture of this ground is put there first
    else void recall(picture).then((p) => { if (gone) return; if (p) setBefore((url = URL.createObjectURL(p.blob))); later = window.setTimeout(build, 60); });
    return () => {
      gone = true; clearTimeout(later); if (url) URL.revokeObjectURL(url); setRoom(undefined);
      if (!s) return;
      forget(); s.rest(); spare = { key, room: s, until: window.setTimeout(forget, 5 * 60_000) };
    };
  }, [club.id, date, spin]);
  useEffect(() => { if (!room) return; room.pick = (k) => onPick?.(k); });
  const stands = club.stands.join();
  useEffect(() => { room?.show(club, full); room?.mark(chosen, fresh); }, [room, stands, club.site, full, chosen, fresh]);
  useEffect(() => { room?.look(look); }, [room, look]);
  useEffect(() => { room?.hour(night ? 22 * 60 + 30 : 14 * 60); }, [room, night]);
  if (broken) return <>{flat}</>;
  return <div className="show9" ref={box} style={before ? { backgroundImage: `url(${before})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>{!room && !before && <p className="soft small" role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>Building the ground…</p>}{names?.map((n, k) => <button key={k} ref={(e) => { tags.current[k] = e; }} type="button" className="tag9" style={{ display: 'none' }} aria-pressed={k === chosen} onClick={() => onPick?.(k)}>{n}</button>)}</div>;
}

export function Stadium({ d, club, date, off, busy, onBuild, pick }: { d: WorksView; club: ClubView; date: string; off: boolean; busy: boolean; onBuild: (side: Side) => Promise<void>; pick: ReactNode }) {
  const at = (side: Side) => d.now.find((n) => n.what === side);
  const [chosen, setChosen] = useState(() => { const i = d.stands.findIndex((s) => at(s.side)); return i >= 0 ? i : Math.max(0, d.stands.findIndex((s) => s.level < 4)); });
  const [look, setLook] = useState<Look>('all'), [night, setNight] = useState<'day' | 'night'>('day'), [crowd, setCrowd] = useState<'full' | 'empty'>('full'), [then, setThen] = useState<'now' | 'then'>('now'), [ask, setAsk] = useState(false), [price, setPrice] = useState<SponsorsView['price']>();
  useEffect(() => { let on = true; call('sponsors').then((sp) => { if (on && sp) setPrice(sp.price); }).catch(() => undefined); return () => { on = false; }; }, [date]);
  const setTicket = async (level: SponsorsView['price']['now']) => { try { const sp = await call('sponsor.price', { level }); if (sp) setPrice(sp.price); await refresh(); } catch (e) { fail(e); } };
  const s = d.stands[chosen]!, building = at(s.side), more = building?.seats ?? s.seats, can = s.level < 4, shows = then === 'then' && can;
  const choose = (k: number) => { setChosen(k); setLook(k as Look); setThen('now'); setAsk(false); };
  // as it would be: the one stand a size up, and no crane
  const drawn: ClubView = shows ? { ...club, capacity: club.capacity + more, stands: club.stands.map((l, k) => (k === chosen ? l + 1 : l)) as ClubView['stands'], site: undefined } : club;
  const gone = building ? Math.min(1, Math.max(0, (Date.parse(date) - Date.parse(building.began)) / (Date.parse(building.ends) - Date.parse(building.began)))) : 0;
  const short = s.cost - d.money;
  return <div className="g ground9">
    <div className="full row sp">{pick}<span className="small soft">Drag to turn, scroll to come closer, click a stand.</span></div>
    <section className="card stage9">
      <Ground3D club={drawn} date={date} look={look} night={night === 'night'} full={crowd === 'full' ? 0.92 : 0} chosen={chosen} fresh={shows} names={d.stands.map((x) => x.name)} onPick={choose} flat={<Plan d={d} />} />
      <div className="row sp bar9">
        <Pick label="Where to stand" value={look} options={[['all', 'Whole ground'], ['above', 'From above'], ['pitch', 'From the pitch']]} onChange={setLook} />
        <div className="row"><Pick label="Time of day" value={night} options={[['day', 'Day'], ['night', 'Floodlights']]} onChange={setNight} /><Pick label="Crowd" value={crowd} options={[['full', 'Crowd'], ['empty', 'Empty']]} onChange={setCrowd} /></div>
      </div>
    </section>
    <Card title={d.ground} className="side9">
      <p className="num"><b className="seats9">{seats(shows ? d.capacity + more : d.capacity)}</b> seats{shows && <span className="up"> +{seats(more)}</span>}</p>
      {d.shut > 0 && <p className="small soft num">{seats(d.shut)} of them are closed while they build.</p>}
      <ul className="stands9">{d.stands.map((x, k) => <li key={x.side}><button type="button" aria-pressed={k === chosen} onClick={() => choose(k)}><span>{x.name}</span>{at(x.side) && <span className="small soft">building</span>}<Size v={x.level} of={4} /></button></li>)}</ul>
      <div className="one9">
        <h3>{s.name}</h3>
        <p className="small">{IS[s.level]}.</p>
        {can ? <>
          <Pick label="Which to show" value={then} options={[['now', 'As it is'], ['then', 'As it would be']]} onChange={(v) => { setThen(v); setLook(chosen as Look); }} />
          <p className="small"><b>Next: </b>{IS[s.level + 1]!.toLowerCase()}.</p>
          {building ? <>
            <div className="built9" role="img" aria-label={`${Math.round(gone * 100)} per cent built`}><i style={{ width: `${gone * 100}%` }} /></div>
            <p className="small soft">Ready on {longDay(building.ends)}.</p>
          </> : <>
            <dl className="facts9 num">
              <dt>More seats</dt><dd>{seats(s.seats)}</dd>
              <dt>Price</dt><dd>{cash(s.cost)}</dd>
              <dt>A year, in mid-table</dt><dd>{cash(s.brings)}</dd>
              {s.brings > 0 && <><dt>Paid for after</dt><dd>about {Math.max(1, Math.round(s.cost / s.brings))} years</dd></>}
              <dt>{short > 0 ? 'You are short' : 'You would have left'}</dt><dd className={short > 0 ? 'down' : undefined}>{cash(Math.abs(short))}</dd>
            </dl>
            {s.closed ? <p className="small soft">{s.closed}</p> : ask ? <div className="row"><button className="go" autoFocus disabled={off} onClick={() => void onBuild(s.side).then(() => { setAsk(false); setThen('now'); })}>Pay {cash(s.cost)}</button><button className="bt" disabled={busy} onClick={() => setAsk(false)}>Not now</button></div> : <button className="bt" disabled={off} aria-label={`Enlarge the ${s.name.toLowerCase()} for ${cash(s.cost)}`} onClick={() => setAsk(true)}>Build for {cash(s.cost)}</button>}
          </>}
        </> : <p className="small soft">As big as it can be.</p>}
      </div>
      <p className="soft small">A stand takes {d.months[0]} months, and half of it is closed until then. New seats sell better the higher you stand. The bank lends nothing for building.</p>
      {price && <div className="stadium-price"><h3>Ticket price</h3><Pick label="Ticket price" value={price.now} disabled={off || price.locked} options={[['cheap', 'Cheap'], ['normal', 'Normal'], ['dear', 'Dear']]} onChange={(to) => void setTicket(to)} /><p className="soft small">{price.locked ? 'Locked until next summer.' : 'Cheap fills the ground; dear earns more per seat when you win.'}</p></div>}
    </Card>
  </div>;
}
