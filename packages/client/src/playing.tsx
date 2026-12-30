/** The bar with the matches that are being played now, for whoever is not in one: their score and minute, and a way into the ground */
import { useState } from 'react';
import type { MatchNow } from '@bl/server/protocol';
import { Badge, Ovr } from './bits.tsx';
import { clubOf, lookAt, useApp } from './state.ts';

export function PlayingBar({ matches }: { matches: readonly MatchNow[] }) {
  const app = useApp(), [all, setAll] = useState(false), name = (id: number) => app.place?.lobby?.people.find((p) => p.id === id)?.name ?? '';
  // the brothers' matches, and those one of them is watching. The rest is a click away.
  const main = matches.filter((m) => m.managers.length || m.watching.length), rest = matches.filter((m) => !main.includes(m) && !m.over);
  const line = (m: MatchNow) => <li key={m.home}>
    {m.managers.length > 0 && <b>{m.managers.map(name).join(' and ')}</b>}
    <span className="row"><Badge club={clubOf(m.home)} size={18} />{clubOf(m.home).short} <Ovr v={clubOf(m.home).ovr} title="The team" /><b className="num score2">{m.score.join(' – ')}</b><Ovr v={clubOf(m.away).ovr} title="The team" /> {clubOf(m.away).short}<Badge club={clubOf(m.away)} size={18} /></span>
    <span className="num soft">{m.over ? 'Full time' : m.soon ? 'Not started' : `${m.minute}’`}</span>
    {m.watching.length > 0 && <span className="soft small">{m.watching.map(name).join(' and ')} {m.watching.length > 1 ? 'are' : 'is'} watching</span>}
    {!m.over && <button className="bt" title="From the stands. You can go back to your work at any time." onClick={() => void lookAt(m.home)}>Watch</button>}
  </li>;
  return <section className="playing" aria-label="Matches being played">
    <ul>{main.map(line)}</ul>
    {rest.length > 0 && <button className="link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Hide the others' : `${rest.length} other ${rest.length === 1 ? 'match' : 'matches'}`}</button>}
    {all && rest.length > 0 && <ul className="rest">{rest.map(line)}</ul>}
  </section>;
}
