import { useEffect, useRef, useState } from 'react';
import { badgeSvg } from '@bl/art';
import type { SaveInfo } from '@bl/server/protocol';
import { date } from '../bits.tsx';
import { call } from '../net.ts';
import { DressingRoom, type Scene } from './dressing-room.tsx';
import { FIRST, NewGame } from './new-game.tsx';
import { Online } from './online.tsx';
import { enter, fail, go, paint, set, useApp } from '../state.ts';

type Pane = 'new' | 'load' | 'online';
const saved = (iso: string) => { const d = new Date(iso), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5), at = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); return days === 0 ? `Saved today at ${at}` : days === 1 ? `Saved yesterday at ${at}` : `Saved ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`; };

const BUSY = 'You are hosting a league. Stop hosting first, under Online.';
type Desktop = { quit(): Promise<unknown> };

export function Menu() {
  const app = useApp(), hosting = !!app.place?.lobby, [every, setSaves] = useState<SaveInfo[]>([]), saves = every.filter((s) => !s.online), [pane, setPane] = useState<Pane | undefined>(hosting ? 'online' : undefined), [trying, setTrying] = useState<Scene>(), list = useRef<HTMLDivElement>(null);
  const load = () => void call('saves').then(setSaves).catch(fail);
  useEffect(() => { if (app.place?.host) load(); }, [hosting, app.place?.host]);
  useEffect(() => { if (hosting) setPane('online'); }, [hosting]);
  const last = saves.find((s) => s.open) ?? saves[0], [looking, setLooking] = useState<SaveInfo>(), scene = (pane === 'new' || pane === 'online' ? trying : pane === 'load' ? looking : undefined) ?? last ?? FIRST;
  useEffect(() => paint(scene.colours), [scene]);
  const open = (s: SaveInfo) => { if (s.open && app.home) { go({ at: 'club' }); return; } set({ working: true }); call('open', { file: s.file }).then(enter).catch(fail).finally(() => set({ working: false })); };
  const show = (p: Pane) => { setPane(pane === p ? undefined : p); setLooking(undefined); setTrying(undefined); };
  // up and down move through the list, Escape closes what is open
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setPane(undefined); return; }
      if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || (e.target as HTMLElement).closest('.sheet')) return;
      const all = [...list.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')], at = all.indexOf(document.activeElement as HTMLButtonElement);
      e.preventDefault(); all[at < 0 ? 0 : (at + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length]?.focus();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  return <div className="menu">
    <DressingRoom scene={scene} />
    <div className="menu-list" ref={list}>
      <h1>Brothers<br />League</h1>
      <nav aria-label="Main menu">
        {last && <button className="cont" aria-current={!pane || undefined} disabled={app.working || hosting} title={hosting ? BUSY : undefined} onClick={() => open(last)}><span>Continue</span><span className="which"><span className="art" dangerouslySetInnerHTML={{ __html: badgeSvg(last.badge, 38, last.club) }} /><span><b>{last.club}</b><small>{last.name}, {date(last.date, true)}</small><small>{last.open && app.live ? 'Match in progress' : saved(last.changed)}</small></span></span></button>}
        <button aria-current={pane === 'new' || (!last && !pane) || undefined} disabled={!app.place || hosting} title={hosting ? BUSY : undefined} onClick={() => show('new')}>New game</button>
        <button aria-current={pane === 'load' || undefined} disabled={!saves.length || hosting} title={hosting ? BUSY : undefined} onClick={() => show('load')}>Load game</button>
        <button disabled={!app.place} aria-current={pane === 'online' || undefined} onClick={() => show('online')}>Online</button>
        {(window as unknown as { desktop?: Desktop }).desktop && <button onClick={() => void (window as unknown as { desktop: Desktop }).desktop.quit()}>Quit game</button>}
      </nav>
    </div>
    {pane && <section className="sheet">
      <button className="shut" aria-label="Close" onClick={() => setPane(undefined)}>×</button>
      {pane === 'new' ? <NewGame onLook={setTrying} /> : pane === 'load' ? <>
        <h2>Load game</h2>
        <ul className="saves">{saves.map((s) => <li key={s.file}><button disabled={app.working} onClick={() => open(s)} onMouseEnter={() => setLooking(s)} onFocus={() => setLooking(s)}><span className="art" dangerouslySetInnerHTML={{ __html: badgeSvg(s.badge, 46, s.club) }} /><span><b>{s.name}</b><span>{s.manager}, {s.club}</span><span className="soft small">{s.round} of 38 matches played, {date(s.date, true)}</span></span><span className="soft small end">{s.open ? 'Open now' : saved(s.changed)}</span></button></li>)}</ul></> : <Online leagues={every.filter((x) => x.online)} reload={load} onLook={setTrying} />}
    </section>}
  </div>;
}
