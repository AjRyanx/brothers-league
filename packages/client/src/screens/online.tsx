/** Playing together: hosting, the door, and the lobby where everybody meets */
import { type FormEvent, useEffect, useState } from 'react';
import { badgeSvg, type Look, makeLook } from '@bl/art';
import type { ClubView, LobbyPerson, LobbyView, Place, SaveInfo } from '@bl/server/protocol';
import { Badge, date, Face, Ovr } from '../bits.tsx';
import { bring, call } from '../net.ts';
import { stateOf } from '../muster.tsx';
import { arrive, enter, fail, get, go, paint, set, signedIn, useApp } from '../state.ts';
import { GiveFile } from './evening.tsx';
import { DressingRoom, type Scene } from './dressing-room.tsx';
import { FIRST, Myself, NewGame, PickClub, PinField, SUIT } from './new-game.tsx';

type Show = (s: Scene | undefined) => void;
/** Only inside the app (`tools/desktop`): it can look for a brother's game on the home network and go there */
interface Desktop { find(): Promise<{ address: string; computer: string }[]>; join(address: string): Promise<{ problem?: string }>; leave(): Promise<void> }
const desktop = (): Desktop | undefined => (window as unknown as { desktop?: Desktop }).desktop;
/** The Online part of the main menu, on the host's computer */
export function Online({ leagues, reload, onLook }: { leagues: SaveInfo[]; reload: () => void; onLook: Show }) {
  const app = useApp(), [fresh, setFresh] = useState(false), [joining, setJoining] = useState(false), hosting = !!app.place?.lobby;
  useEffect(() => { if (hosting) setFresh(false); }, [hosting]);
  if (app.place?.lobby) return <Lobby lobby={app.place.lobby} me={app.place.me!} host onLook={onLook} />;
  if (fresh) return <><button type="button" className="link" onClick={() => setFresh(false)}>Back</button><NewGame online onLook={onLook} /></>;
  const inApp = desktop();
  if (joining && inApp) return <><button type="button" className="link" onClick={() => setJoining(false)}>Back</button><Join app={inApp} /></>;
  const open = (s: SaveInfo) => { set({ working: true }); call('host.open', { file: s.file }).then((place) => { set({ home: undefined, live: undefined }); arrive(place); }).catch(fail).finally(() => set({ working: false })); };
  const doing = (what: Promise<unknown>) => { set({ working: true, problem: undefined }); void what.then(() => { if (get().home?.handed) set({ home: undefined, live: undefined }); reload(); }).catch(fail).finally(() => set({ working: false })); };
  const mine = leagues.filter((s) => !s.handed), away = leagues.filter((s) => s.handed);
  return <>
    <h2>Online</h2>
    <p>One of you hosts on his computer. The others open Brothers League on their own, on the same home network, and choose your game.</p>
    <h3 className="lh">Host</h3>
    <ul className="saves">
      {mine.map((s) => <li key={s.file}><button disabled={app.working} onClick={() => open(s)}><span className="art" dangerouslySetInnerHTML={{ __html: badgeSvg(s.badge, 46, s.club) }} /><span><b>{s.name}</b><span>{s.managers}</span><span className="soft small">{s.round} of 38 matches played, {date(s.date, true)}</span></span><span className="soft small end">Open</span></button></li>)}
      <li><button disabled={app.working} onClick={() => setFresh(true)}><span><b>New league</b><span className="soft small">You pick a club, then your brothers join and pick theirs</span></span></button></li>
      <li><label className="file"><b>Open a league file</b><span className="soft small">A brother handed the league to you. You host from now on</span><input type="file" accept=".league" disabled={app.working} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) doing(bring(f)); }} /></label></li>
    </ul>
    {away.length > 0 && <><h3 className="lh">Handed over</h3><ul className="gone">{away.map((s) => <Handed key={s.file} s={s} doing={doing} />)}</ul></>}
    <h3 className="lh">Join</h3>
    {inApp ? <ul className="saves"><li><button onClick={() => setJoining(true)}><span><b>Join a brother’s game</b><span className="soft small">Somebody else is hosting</span></span></button></li></ul>
      : <p>The host’s screen shows an address and a code. Type the address into your browser’s address bar.</p>}
  </>;
}

/** The games found on the home network. Asked again every few seconds while this is open. */
function Join({ app: inApp }: { app: Desktop }) {
  const [games, setGames] = useState<{ address: string; computer: string }[]>(), [address, setAddress] = useState('');
  useEffect(() => {
    let on = true, next: ReturnType<typeof setTimeout>;
    const look = () => { void inApp.find().then((found) => { if (!on) return; setGames(found); next = setTimeout(look, 4000); }).catch(fail); };
    look();
    return () => { on = false; clearTimeout(next); };
  }, [inApp]);
  const join = (to: string) => { set({ problem: undefined }); void inApp.join(to).then((x) => { if (x.problem) set({ problem: x.problem }); }).catch(fail); };
  return <>
    <h2>Join a brother</h2>
    <p role="status">{!games ? 'Looking for games on your network…' : games.length ? 'Choose the game. The host’s screen shows the code.' : 'No game found yet. The host opens a league under Online.'}</p>
    <ul className="saves">{games?.map((g) => <li key={g.address}><button onClick={() => join(g.address)}><span><b>Game on {g.computer}</b><span className="soft small">{g.address}</span></span></button></li>)}</ul>
    <form className="new" onSubmit={(e) => { e.preventDefault(); join(address); }}>
      <div className="fields"><label>Not in the list? Type the address on the host’s screen<input value={address} required placeholder="192.168.1.20:4320" autoComplete="off" spellCheck={false} onChange={(e) => setAddress(e.target.value)} /></label></div>
      <button className="bt">Join</button>
    </form>
  </>;
}

/** A league that goes on at a brother's computer */
function Handed({ s, doing }: { s: SaveInfo; doing: (what: Promise<unknown>) => void }) {
  const app = useApp(), to = s.handed!.to, [more, setMore] = useState<'file' | 'back'>();
  return <li><div className="row wrap"><span className="art" dangerouslySetInnerHTML={{ __html: badgeSvg(s.badge, 40, s.club) }} /><span><b>{s.name}</b><br /><span className="soft small">{to} hosts it now. {s.round} of 38 matches played when you handed it over</span></span>
    <span className="row end"><button className="bt" disabled={app.working} onClick={() => { set({ working: true }); call('open', { file: s.file }).then(enter).catch(fail).finally(() => set({ working: false })); }}>Look</button>{s.handed!.file && <button className="bt" aria-expanded={more === 'file'} onClick={() => setMore(more === 'file' ? undefined : 'file')}>The file</button>}<button className="bt" aria-expanded={more === 'back'} onClick={() => setMore(more === 'back' ? undefined : 'back')}>Take it back…</button></span></div>
    {more === 'file' && <GiveFile file={s.handed!.file!} to={to} />}
    {more === 'back' && <div className="drawn"><p>Only do this if the file got lost and nobody has played on. Anything played at {to}’s computer would not be in your copy, and the old file stops working here.</p><p className="row"><button className="bt" disabled={app.working} onClick={() => doing(call('host.back', { file: s.file }))}>Nobody has played on: take it back</button><button className="bt" onClick={() => setMore(undefined)}>Leave it</button></p></div>}
  </li>;
}
const status = (p: LobbyPerson, started: boolean): string => (p.kept ? 'Has not joined yet' : started ? stateOf(p) : p.here ? 'Here' : 'Not here');
function Lobby({ lobby, me, host, onLook }: { lobby: LobbyView; me: number; host: boolean; onLook: Show }) {
  const app = useApp(), [clubs, setClubs] = useState<ClubView[]>([]), [guest, setGuest] = useState(''), [sure, setSure] = useState(false), [giving, setGiving] = useState(false), [heir, setHeir] = useState<LobbyPerson>();
  useEffect(() => { let on = true; (lobby.started ? call('world') : call('lobby.clubs')).then((c) => { if (on) setClubs(c); }).catch(fail); return () => { on = false; }; }, [lobby.started, lobby.title]);
  const mine = lobby.people.find((p) => p.id === me), club = clubs.find((c) => c.id === mine?.club), taken = new Set(lobby.people.map((p) => p.club)), free = clubs.find((c) => !taken.has(c.id));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (mine && club) onLook({ badge: club.badge, kit: club.kits.home, colours: club.colours, look: mine.look, g: mine.g, shirts: [] }); }, [club, mine?.id]);
  const doing = (what: Promise<unknown>) => { set({ working: true }); return what.catch(fail).finally(() => set({ working: false })); };
  const out = () => { set({ home: undefined, live: undefined }); onLook(undefined); return call('hello', {}).then(arrive); };
  const inside = () => (app.home ? go({ at: 'club' }) : void doing(call('home').then(enter)));
  return <div className="lobby">
    <h2>{lobby.title}</h2>
    {host && <div className="door"><div><span>Address</span>{lobby.addresses?.map((a) => <b key={a}>{a}</b>)}</div><div><span>Code</span><b className="code">{lobby.code}</b></div><p className="soft small">Your brothers open Brothers League on the same network, choose Online, then Join, and pick this game. If this computer asks whether to allow incoming connections, choose Allow.</p></div>}
    {lobby.note && <p className="drawn" role="status">{lobby.note}</p>}
    <ul className="people">{lobby.people.map((p) => { const c = clubs.find((x) => x.id === p.club); return <li key={p.id} data-here={p.here}>
      <Face who={{ id: p.id, look: p.look, age: 40, g: p.g }} size={52} clothes="suit" colours={c?.colours} />
      <span><b>{p.name}</b>{p.id === me ? ' (you)' : ''}<span className="small state">{status(p, lobby.started)}{p.id === lobby.host ? ', host' : ''}</span></span>
      <span className="row end">{c ? <><span className="who2"><b>{c.name}</b>{p.clash && <span className="small warnc">Wanted twice: a draw decides</span>}</span><Ovr v={c.ovr} title="The team" /><Badge club={c} size={34} /></> : clubs.length > 0 && <span className="warnc">Choosing a club</span>}</span>
      {host && !lobby.started && p.id !== me && <button className="bt" disabled={app.working} onClick={() => void doing(call('host.drop', { id: p.id }))}>Take out</button>}
    </li>; })}</ul>
    <div className="row sp foot">
      {lobby.started ? <button className="go big" disabled={app.working} onClick={inside}>Go to your club</button> : host ? <button className="go big" disabled={app.working || lobby.people.length < 2} title={lobby.people.length < 2 ? 'Wait for a brother, or keep a club for him' : undefined} onClick={() => void doing(call('host.start'))}>{app.working ? 'One moment…' : 'Start the league'}</button> : <p className="soft">The league starts when {lobby.people[0]?.name} says so.</p>}
      {!host && lobby.started && desktop() && <button className="bt" onClick={() => void desktop()!.leave()}>Leave this game</button>}
      {host && (sure ? <span className="row"><span className="small">{lobby.playing ? 'This matchday stops. It starts again from kick-off next time.' : lobby.started ? 'Everybody is sent out. The league is saved.' : 'This lobby is lost.'}</span><button className="bt" onClick={() => void doing(call('host.stop').then(out))}>Stop hosting</button><button className="bt" onClick={() => setSure(false)}>Keep going</button></span> : <span className="row">{lobby.started && !lobby.playing && <button className="bt" aria-expanded={giving} onClick={() => { setGiving(!giving); setHeir(undefined); }}>Hand over…</button>}<button className="bt" onClick={() => setSure(true)}>Stop hosting…</button></span>)}
    </div>
    {host && giving && lobby.started && !lobby.playing && <div className="drawn give">{heir ? <><p>The league is saved as one file for {heir.name}, and hosting stops here. After that your own copy is only to look at. You join like the others, with your PIN.</p><p className="row"><button className="go" disabled={app.working} onClick={() => void doing(call('host.hand', { to: heir.id }).then(({ file }) => { set({ gave: file }); return out(); }))}>Hand it to {heir.name}</button><button className="bt" onClick={() => setHeir(undefined)}>Somebody else</button></p></> : <><p><b>Who hosts from now on?</b> The full game must be on that computer.</p><p className="row wrap">{lobby.people.filter((p) => p.id !== me).map((p) => <button key={p.id} className="bt" onClick={() => setHeir(p)}>{p.name}</button>)}</p></>}</div>}
    {host && !lobby.started && lobby.people.length < 3 && free && <form className="keepone row" onSubmit={(e: FormEvent) => { e.preventDefault(); void doing(call('host.keep', { name: guest, club: free.id }).then(() => setGuest(''))); }}><label>Somebody can’t come tonight?<input value={guest} maxLength={30} required placeholder="His name" onChange={(e) => setGuest(e.target.value)} /></label><button className="bt" disabled={app.working}>Keep {free.name} for him</button></form>}
    {!lobby.started && mine && <><h3 className="lh">Your club</h3><PickClub clubs={clubs} value={mine.club} onPick={(id) => void call('lobby.club', { club: id }).catch(fail)} /></>}
  </div>;
}

/** What a brother sees until he is in the league */
export function Guest({ place }: { place: Place }) {
  const app = useApp(), [scene, setScene] = useState<Scene>(), lobby = place.lobby, show = scene ?? FIRST;
  useEffect(() => paint(show.colours), [show]);
  return <div className="menu guest">
    <DressingRoom scene={show} />
    <div className="menu-list"><h1>Brothers<br />League</h1></div>
    <section className="sheet">
      {desktop() && <button type="button" className="link" onClick={() => void desktop()!.leave()}>Leave this game</button>}
      {!app.linked && <p className="drawn" role="status">The host’s computer is not answering. Trying again…</p>}
      {app.old && lobby ? <><h2>This copy is too old</h2><p>You have already played on a newer copy of {lobby.title}. Playing on here would lose those matches.</p><p>Find out together who has the newest copy. That brother hosts.</p></> : place.stage === 'code' || !lobby ? <Code /> : place.stage === 'name' ? <Who lobby={lobby} onLook={setScene} /> : <Lobby lobby={lobby} me={place.me!} host={false} onLook={setScene} />}
    </section>
  </div>;
}
function Code() {
  const app = useApp(), [code, setCode] = useState('');
  return <form className="new" onSubmit={(e) => { e.preventDefault(); set({ problem: undefined, working: true }); call('join.code', { code }).then(arrive).catch(fail).finally(() => set({ working: false })); }}>
    <h2>Join your brothers</h2>
    <div className="fields"><label>The code on the host’s screen<input className="code" value={code} maxLength={7} required autoFocus autoComplete="off" spellCheck={false} placeholder="ABCDE" onChange={(e) => setCode(e.target.value.toUpperCase())} /></label></div>
    <button className="go big" disabled={app.working}>Come in</button>
  </form>;
}
function Who({ lobby, onLook }: { lobby: LobbyView; onLook: Show }) {
  const app = useApp(), others = lobby.people.filter((p) => p.id !== lobby.host), room = !lobby.started && lobby.people.length < 3, [as, setAs] = useState<LobbyPerson>(), [fresh, setFresh] = useState(!others.length), [pin, setPin] = useState('');
  const now = as && others.find((p) => p.id === as.id);
  if (fresh && room) return <Newcomer onLook={onLook} title={lobby.title} back={others.length ? () => setFresh(false) : undefined} />;
  if (now) return <form className="new" onSubmit={(e) => { e.preventDefault(); set({ problem: undefined, working: true }); call('join.sign', { id: now.id, pin }).then(signedIn).catch((x) => { setPin(''); fail(x); }).finally(() => set({ working: false })); }}>
    <h2>Welcome, {now.name}</h2>
    <div className="fields"><PinField key={now.id} value={pin} onChange={setPin} label={now.kept ? 'Choose a PIN: four numbers' : 'Your PIN'} /></div>
    <div className="row"><button className="go big" disabled={app.working}>Sign in</button><button type="button" className="bt" onClick={() => { setAs(undefined); setPin(''); }}>That’s not me</button></div>
  </form>;
  return <>
    <h2>{lobby.title}</h2><p>Who are you?</p>
    <ul className="saves">{others.map((p) => <li key={p.id}><button onClick={() => setAs(p)}><Face who={{ id: p.id, look: p.look, age: 40, g: p.g }} size={46} clothes="suit" /><span><b>{p.name}</b><span className="soft small">{status(p, lobby.started)}</span></span></button></li>)}
      {room && <li><button onClick={() => setFresh(true)}><span><b>I’m new here</b><span className="soft small">Pick a name, a face and a club</span></span></button></li>}</ul>
    {!room && !others.length && <p>There is no place left in this league.</p>}
  </>;
}
const NOBODY: Look = makeLook('menu/guest', 'ENG', 40, 'm');
function Newcomer({ onLook, title, back }: { onLook: Show; title: string; back?: () => void }) {
  const app = useApp(), [name, setName] = useState(''), [pin, setPin] = useState(''), [g, setG] = useState<'m' | 'f'>('m'), [face, setFace] = useState(() => 1 + Math.floor(Math.random() * 900)), [wear, setWear] = useState(SUIT), [look, setLook] = useState(NOBODY), [clubs, setClubs] = useState<ClubView[]>([]), [picked, setClub] = useState<number>();
  const taken = new Set(app.place?.lobby?.people.map((p) => p.club)), club = picked ?? clubs.find((c) => !taken.has(c.id))?.id, mine = clubs.find((c) => c.id === club);
  useEffect(() => { void call('lobby.clubs').then(setClubs).catch(fail); }, []);
  useEffect(() => { let on = true; void call('lobby.face', { g, face, wear }).then((l) => { if (on) setLook(l); }).catch(fail); return () => { on = false; }; }, [g, face, wear]);
  useEffect(() => { if (mine) onLook({ badge: mine.badge, kit: mine.kits.home, colours: mine.colours, look, g, shirts: [] }); }, [mine, look, g, onLook]);
  return <form className="new" onSubmit={(e) => { e.preventDefault(); if (!club) return; set({ problem: undefined, working: true }); call('join.new', { name, g, face, wear, pin, club }).then(signedIn).catch(fail).finally(() => set({ working: false })); }}>
    {back && <button type="button" className="link" onClick={back}>Back</button>}
    <h2>Join {title}</h2>
    <div className="fields">
      <label>Your name<input value={name} maxLength={30} required autoFocus placeholder="Manager" onChange={(e) => setName(e.target.value)} /></label>
      <PinField value={pin} onChange={setPin} />
      <Myself look={look} g={g} wear={wear} onWear={setWear} colours={mine?.colours} onG={setG} onFace={() => setFace(face + 1)} />
    </div>
    <h3>Clubs close in strength</h3>
    <PickClub clubs={clubs} value={club} onPick={setClub} />
    <button className="go big" disabled={app.working || !club}>{mine ? `Join with ${mine.name}` : 'Loading clubs…'}</button>
  </form>;
}
