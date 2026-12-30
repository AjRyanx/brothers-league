/** The home screen after a summer, until he has seen it: where it leaves the club, who stopped, who came, and who changed */
import type { Home, SummerMan, SummerView } from '@bl/server/protocol';
import { useState } from 'react';
import { KitEditor } from '../kit-editor.tsx';
import { Badge, KitPic, Card, cash, Face, plural, Ovr, seasonName } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, set, toTop } from '../state.ts';
import { ord } from './club.tsx';

const count = (n: number, one: string, many: string) => (n === 1 ? one : many);
export function Summer({ home, summer: s }: { home: Home; summer: SummerView }) {
  const [drawing, setDrawing] = useState(false), kit = clubOf(home.manager.club).kits, on = () => { call('summer.seen').then((h) => { set({ home: h }); toTop(); }).catch(fail); };
  const Men = ({ of, none }: { of: SummerMan[]; none: string }) => (of.length ? <ul className="went">{of.map((p) => <li key={p.id}><Face who={p} size={34} clothes={p.position === 'GK' ? kit.keeper : kit.home} /><span className="who"><button className="link" data-man={p.id} onClick={() => go({ at: 'squad', player: p.id })}>{p.name}</button><span className="soft small">{p.position}, {p.age} years</span></span><span className="end row num">{p.was !== undefined && <><span className="soft">{Math.round(p.was)}</span><span className={p.ovr > p.was ? 'up' : 'down'}>{p.ovr > p.was ? '▲' : '▼'}</span></>}<Ovr v={p.ovr} guess={p.guess} /></span></li>)}</ul> : <p className="soft">{none}</p>);
  const Gone = ({ of }: { of: SummerMan[] }) => (of.length ? <ul className="went">{of.map((p) => <li key={p.id}><Face who={p} size={34} clothes={p.position === 'GK' ? kit.keeper : kit.home} /><span className="who"><b>{p.name}</b><span className="soft small">{p.position}, {p.age} years</span></span><span className="end"><Ovr v={p.ovr} title="At the end of last season" /></span></li>)}</ul> : <p className="soft">Nobody stopped this summer.</p>);
  const league: [number, string][] = [[s.champions[0], 'champions'], ...(s.rest === undefined ? [] : [[s.rest, 'best of the rest'] as [number, string]]), ...s.up.map((id): [number, string] => [id, id === s.champions[1] ? 'up, as champions' : 'up']), ...s.down.map((id): [number, string] => [id, 'down'])];
  const fate = s.now < s.division ? 'You are up in Division 1.' : s.now > s.division ? 'You are down in Division 2.' : `You stay in Division ${s.now}.`;
  return <div className="g summer">
    <Card className="full" title={`The season ${seasonName(s.year)} is about to begin`} side={<button className="go" onClick={on}>Go to your club</button>}><p className="big">You finished {ord(s.place)} in Division {s.division}. {fate} {s.cut ? `The bottom two cost you ${cash(s.cut)} of your budget${s.sold ? `, and ${s.sold.name} went to ${clubOf(s.sold.club).name} for ${cash(s.sold.fee)}` : ''}. ` : ''}{s.left.length ? `${s.left.length} ${count(s.left.length, 'man', 'men')} stopped playing. ` : ''}{s.went?.length ? `${plural(s.went.length, 'contract')} ran out. ` : ''}{s.came.length ? `${s.came.length} ${count(s.came.length, 'youngster', 'youngsters')} came from your youth team.` : ''}</p></Card>
    <div className="col"><Card title="Better than last season"><Men of={s.better} none="Nobody took a step forward." /></Card>
      {!!s.went?.length && <Card title="Left for nothing"><ul className="went">{s.went.map((p) => <li key={p.id}><Face who={p} size={34} clothes={p.position === 'GK' ? kit.keeper : kit.home} /><span className="who"><b>{p.name}</b><span className="soft small">{p.position}, {p.club === undefined ? 'has no club now' : `now at ${clubOf(p.club).name}`}</span></span><span className="end"><Ovr v={p.ovr} guess={p.guess} /></span></li>)}</ul></Card>}</div>
    <div className="col"><Card title="Not what they were"><Men of={s.worse} none="Nobody lost anything." /></Card>
      {!!s.joined?.length && <Card title="New in your team"><Men of={s.joined} none="" /></Card>}</div>
    <div className="col"><Card title="Stopped playing"><Gone of={s.left} /></Card>
      <Card title="From your youth team"><Men of={s.came} none="No new youngsters this summer." /></Card>
      {s.money && <Card title="Money"><p className="sum">{cash(s.money.got)} prize money. You have <b>{cash(s.money.has)}</b> for transfers. Your men earn {cash(s.money.bill)} a month and may earn {cash(s.money.wages)}.</p>{!!s.renewed?.length && <><p className="soft small">{plural(s.renewed.length, 'contract')} ran out and {s.renewed.length === 1 ? 'goes' : 'go'} on for a year:</p><ul className="went">{s.renewed.slice(0, 4).map((p) => <li key={p.id}><b>{p.name}</b><span className="end small num">{cash(p.wage[0])} → {cash(p.wage[1])}</span></li>)}</ul></>}</Card>}</div>
    <div className="col"><Card title="The league"><ul className="went league">{league.map(([id, what]) => <li key={id}><Badge club={clubOf(id)} size={26} /><b>{clubOf(id).name}</b><span className="end soft small">{what}</span></li>)}</ul></Card>
      {drawing && <KitEditor shut={() => setDrawing(false)} />}<Card title="This season's kits" side={<button className="bt" onClick={() => setDrawing(true)}>Change them</button>}><div className="row">{(['home', 'away', 'third', 'keeper'] as const).map((w) => <KitPic key={w} kit={kit[w]} size={54} label={`${w} kit`} />)}</div></Card></div>
  </div>;
}
