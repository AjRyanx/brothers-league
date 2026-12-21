/** The bar under the header when you play together: who is ready, how long there is, and what the host can do */
import { useEffect, useState } from 'react';
import type { LobbyPerson, LobbyView, Standing } from '@bl/server/protocol';
import { Face } from './bits.tsx';
import { call } from './net.ts';
import { clubOf, fail, get, getReady, useApp } from './state.ts';

export const STATE: Record<Standing, string> = { choosing: 'Choosing', ready: 'Ready', lost: 'Reconnecting', away: 'Away' };
export const stateOf = (p: LobbyPerson): string => (p.kept ? 'Has not joined yet' : STATE[p.state]);
const LIMITS: [number, string][] = [[90, '90 seconds'], [180, '3 minutes'], [300, '5 minutes'], [0, 'No limit']];
/** Seconds left, counted here from what the server said last */
function useLeft(lobby: LobbyView): number | undefined {
  const [left, setLeft] = useState(lobby.left);
  useEffect(() => { const from = performance.now(), tick = () => setLeft(lobby.left === undefined ? undefined : Math.max(0, Math.ceil(lobby.left - (performance.now() - from) / 1000))); tick(); if (lobby.left === undefined) return; const t = setInterval(tick, 250); return () => clearInterval(t); }, [lobby]);
  return left;
}
export function Muster({ lobby, me, host, over }: { lobby: LobbyView; me: number; host: boolean; over: boolean }) {
  const app = useApp(), left = useLeft(lobby), mine = lobby.people.find((p) => p.id === me), ask = (what: Promise<unknown>) => void what.catch(fail);
  if (!mine) return null;
  const ready = mine.state === 'ready', away = mine.state === 'away', soon = left !== undefined && left <= 30 && !ready && !away;
  const others = lobby.people.filter((p) => p.id !== me), alone = others.every((p) => p.state === 'away');
  const words = lobby.playing ? away ? 'The matches are being played. The assistant looks after your team.' : 'The matches are being played.' : over ? 'The season is over' : ready && app.unsaved ? 'You are ready, but your latest changes are not saved. Save your team to play with them.' : soon ? `Not ready in time? Then you play with the team you last saved${app.unsaved ? ', without your latest changes' : ''}.` : lobby.said ?? '';
  return <section className="muster" aria-label="Who is ready" data-soon={soon || undefined}>
    <ul>{lobby.people.map((p) => <li key={p.id} data-state={p.state}><Face who={{ id: p.id, look: p.look, age: 40, g: p.g }} size={30} clothes="suit" colours={p.club ? clubOf(p.club)?.colours : undefined} /><span><b>{p.name}</b><span className="state">{stateOf(p)}</span></span></li>)}</ul>
    {left !== undefined && !lobby.playing && <b className="clock num" role="timer" title="The matchday starts then, whoever is ready">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b>}
    <p role="status">{words}</p>
    {lobby.playing && !away && <button className="bt end" title="The assistant takes over your team" onClick={() => ask(call('away', { on: true }))}>I’m away</button>}
    {!over && !lobby.playing && <span className="row end">
      {host && left !== undefined && <button className="bt" onClick={() => ask(call('host.more'))}>One more minute</button>}
      {host && <label className="row small">Time to get ready<select value={lobby.timer} onChange={(e) => ask(call('host.timer', { seconds: Number(e.target.value) }))}>{LIMITS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>}
      {host && !alone && <button className="bt" title="Whoever is not ready plays with the team he last saved" onClick={() => ask(call('host.go'))}>Start now</button>}
      <button className="bt" onClick={() => ask(call('away', { on: !away }))} title={away ? undefined : 'The assistant picks your team until you are back'}>{away ? 'I’m back' : 'I’m away'}</button>
      <button className={ready ? 'bt' : 'go'} title={ready ? 'Until the matchday starts' : undefined} onClick={() => (ready ? ask(call('ready', { on: false })) : void getReady())}>{ready ? 'Not ready after all' : alone ? `Play without ${others.map((p) => p.name).join(' and ')}` : 'Ready'}</button>
    </span>}
  </section>;
}
