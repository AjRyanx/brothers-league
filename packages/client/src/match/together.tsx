/** What a match screen shows besides the match when brothers play together: their scores, votes, pauses and who is there */
import type { LiveNow, LiveStart, SharedNow } from '@bl/server/protocol';
import { Ovr, StatBars, when } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, fail, lookAt } from '../state.ts';

const ask = (what: Promise<unknown>) => void what.catch(fail);
export const names = (list: readonly { name: string }[]): string => list.map((p) => p.name).join(' and ');
const STATE = { here: '', lost: 'reconnecting', assistant: 'assistant in charge' } as const, WANT = { 2: '2× speed', 4: '4× speed', skip: 'to skip to the end' } as const;

/** The brothers' other matches, with goals and questions above them */
export function Brothers({ shared, me, watching, live }: { shared: SharedNow; me: number; watching?: boolean; live: LiveStart }) {
  const kick = (home: number) => { const f = home === live.home ? live : live.others.find((o) => o.home === home); return f && when(f, true); };
  const { vote } = shared, by = vote && shared.people.find((p) => p.id === vote.by), left = vote ? shared.people.filter((p) => p.state === 'here' && !vote.yes.includes(p.id)) : [], mate = shared.people.filter((p) => p.id !== me && !shared.matches.some((m) => m.managers.includes(p.id))), plays = live.may === 'all';
  return <>
    <div className="news" role="status">
      {vote && by && <div className="vote">{vote.yes.includes(me) ? <span>Waiting for {names(left)} to agree to {vote.what === 'skip' ? 'skip to the end' : WANT[vote.what]}</span> : <><span>{by.name} wants {WANT[vote.what]}</span><button className="go" onClick={() => ask(call('live.vote', { yes: true }))}>Yes</button><button className="bt" onClick={() => ask(call('live.vote', { yes: false }))}>No</button></>}<b className="num">{vote.left}</b></div>}
      {shared.flash && <div className="flash">{shared.flash}</div>}
      {shared.said && <div>{shared.said}</div>}
    </div>
    <ul className="brothers" aria-label="Your brothers">
      {shared.matches.map((m) => <li key={m.home}><b>{m.managers.includes(me) ? 'You' : names(m.managers.map((id) => shared.people.find((p) => p.id === id)!))}</b><span className="row">{clubOf(m.home).short} <Ovr v={clubOf(m.home).ovr} title="Team overall" /><b className="num">{m.score.join(' – ')}</b><Ovr v={clubOf(m.away).ovr} title="Team overall" /> {clubOf(m.away).short}</span><span className="num soft" title="Kick-off">{kick(m.home)}</span><span className="num">{m.phase === 'half-time' ? 'Half-time' : m.phase === 'full time' ? 'Full time' : `${m.minute}’`}</span>{m.managers.map((id) => { const s = STATE[shared.people.find((p) => p.id === id)!.state]; return s && <i key={id}>{s}</i>; })}{m.managers.includes(me) ? <button className="go" onClick={() => void lookAt(m.home)}>Back to your match</button> : <button className="bt" title={plays ? 'Your own match goes on' : undefined} onClick={() => void lookAt(m.home)}>Watch</button>}</li>)}
      {mate.map((p) => <li key={p.id}><b>{p.name}</b><span>{!shared.here.includes(p.id) ? 'is watching too' : watching ? 'plays in this match' : 'plays against you'}</span>{STATE[p.state] && <i>{STATE[p.state]}</i>}</li>)}
    </ul>
  </>;
}
/** Everybody's clock stands still */
export function Pause({ now, shared, me, side, watching, may }: { now: LiveNow; shared: SharedNow; me: number; side: 0 | 1; watching?: boolean; may: LiveStart['may'] }) {
  const caller = shared.people.find((p) => p.id === shared.caller), mine = shared.caller === me, ready = shared.people.find((p) => p.id === me)?.ready, others = shared.people.filter((p) => p.state === 'here' && !p.ready), talks = may === 'all', half = now.phase === 'half-time';
  if (now.phase === 'play' || (now.phase === 'full time' && !shared.waiting)) return null;
  return <div className="pause">
    <h2>{now.phase === 'full time' ? 'Full time' : half ? 'Half-time' : mine ? 'Your timeout' : `${caller?.name ?? 'Somebody'} has a timeout`}</h2>
    <p>{shared.waiting ? 'The other matches are still being played.' : half ? talks ? 'Change what you like. The second half starts when everybody is ready.' : 'The second half starts in a moment.' : mine ? 'All the matches stand still while you talk to the team.' : `All the matches stand still.${!talks ? '' : watching ? ' Go back to your own match to make changes.' : ' You can make changes too.'}`}</p>
    {(half || now.phase === 'full time') && <StatBars stats={now.stats} side={side} />}
    {half && !shared.waiting && (ready || may === 'nothing' ? <p className="wait">Waiting for {names(others)} <span className="num">({now.left})</span></p> : <button className="go" onClick={() => ask(call('live.resume'))}>Ready for the second half <span className="num">({now.left})</span></button>)}
    {now.phase === 'timeout' && (mine ? <button className="go" onClick={() => ask(call('live.resume'))}>Play on <span className="num">({now.left})</span></button> : <p className="wait num">{now.left}</p>)}
  </div>;
}
