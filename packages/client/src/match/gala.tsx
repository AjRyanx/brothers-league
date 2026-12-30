/** Awards night over the whole screen: the hall of gala.ts, and over it the names, the winner and his numbers. */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AwardRow, GalaView } from '@bl/server/protocol';
import { AWARD, why } from '../awards.tsx';
import { Badge, seasonName } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, go, set, useApp } from '../state.ts';
import { acts, Gala, type Now } from './gala.ts';
import { bossFiles } from './men-files.ts';

export function GalaShow() {
  const me = useApp().home?.manager.club, box = useRef<HTMLDivElement>(null), show = useRef<Gala>(undefined), [view, setView] = useState<GalaView>(), [now, setNow] = useState<Now>({ act: 0, named: false }), [says, setSays] = useState('The hall is filling.');
  const shut = () => set({ gala: false });
  useEffect(() => {
    let gone = false;
    Promise.all([call('gala'), bossFiles()]).then(([v, suits]) => {
      if (gone || !box.current) return;
      if (!v) { setSays('There are no awards yet.'); return; }
      setView(v); setSays('');
      // without 3D the names are still read, one after the other
      try { const g = new Gala(box.current, v, (id) => [clubOf(id).kits.home.shirt, clubOf(id).kits.home.second], suits); g.onStage = setNow; show.current = g; } catch (e) { console.warn('the hall could not be shown', e); setNow({ act: acts(v).length, named: true }); }
    }).catch((e: unknown) => { console.warn('awards night could not be shown', e); setSays('Awards night cannot be shown on this computer.'); });
    return () => { gone = true; show.current?.end(); show.current = undefined; };
  }, []);
  const list = view ? acts(view) : [], a = list[now.act], over = !!view && !a, next = () => { if (a) show.current?.go(now.act + 1); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') shut(); else if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); next(); } };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });
  const line = (r: AwardRow) => <><Badge club={clubOf(r.club)} size={22} /><span><b>{r.name}</b><small className="num">{clubOf(r.club).name}{r.award !== 'team' && `, ${why(r)}`}</small></span></>;
  const winner = a?.rows[0];
  return createPortal(<div className="parade gala" role="dialog" aria-label="Awards night" ref={box}>
    {says && <p>{says}</p>}
    {a && winner && (a.award === 'team' ? now.named && <ul className="card roster" key={a.award}>{a.rows.map((r) => <li key={r.place} className={r.club === me ? 'mine' : ''}><em>{r.position}</em>{line(r)}</li>)}</ul>
      : now.named ? <div className="card winner" key={`${a.award}/won`}><h2>{AWARD[a.award]}</h2><div className={winner.club === me ? 'who mine' : 'who'}>{line(winner)}</div></div>
      : <div className="card" key={a.award}><h2>{AWARD[a.award]}</h2>{/* in order of the alphabet: the order of the winners would give it away */}
        <ul>{[...a.rows].sort((x, y) => x.name.localeCompare(y.name)).map((r) => <li key={r.place} className={r.club === me ? 'mine' : ''}><Badge club={clubOf(r.club)} size={22} /><span><b>{r.name}</b><small>{clubOf(r.club).name}</small></span></li>)}</ul></div>)}
    {over && <div className="card list"><h2>Awards of {seasonName(view.year)}</h2><ul>{list.filter((x) => x.award !== 'team').reverse().map((x) => <li key={x.award} className={x.rows[0]!.club === me ? 'mine' : ''}><em>{AWARD[x.award]}</em>{line(x.rows[0]!)}</li>)}</ul>
      <button onClick={() => { shut(); go({ at: 'season', tab: 'awards' }); }}>See all the awards</button></div>}
    <div className="keys">{a && <button onClick={next}>Next</button>}<button onClick={shut}>Close</button></div>
  </div>, document.body);
}
