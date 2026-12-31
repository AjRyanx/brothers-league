/** His club itself: what it wears, the ground, the academy and what it has done */
import { startTransition, type CSSProperties, useEffect, useState } from 'react';
import { isShape, slotsOf, spotsOf, type Formation } from '@bl/engine';
import type { ClubView, FixtureView, MoneyView, PastSeason, PlayerRow, RecordView, TableLine, TeamView, WorksView } from '@bl/server/protocol';
import { Badge, Card, cash, Face, inLeague, KitPic, lv, Ovr, Pick, seasonName, STYLE_NAME } from '../bits.tsx';
import { KitEditor } from '../kit-editor.tsx';
import { onPitch, shortNames } from '../tactics.tsx';
import { useOpening } from '../opening.tsx';
import { call } from '../net.ts';
import { clubOf, deepOf, fail, go, refresh, stay, useApp } from '../state.ts';
import { Now } from './ahead.tsx';
import { Sponsors } from './sponsors.tsx';
import { Books, longDay } from './deals.tsx';
import { Purse } from './transfers.tsx';
import { ord } from './club.tsx';
import { Academy } from './academy.tsx';
import { Ground3D, Plan, Size, Stadium } from './stadium.tsx';

const WEARS = [['home', 'Home'], ['away', 'Away'], ['third', 'Third'], ['keeper', 'Keeper']] as const;
const SIDES = ['N', 'E', 'S', 'W'] as const;
const IDEA: Record<string, string> = { possession: 'Wants the ball and patience.', 'counter-attack': 'Waits, then strikes fast.', 'high press': 'Wants the ball back at once.', balanced: 'Has no favourite style.', 'low block': 'Builds on a safe defence.', gegenpress: 'Presses everywhere and attacks at once.' };
type What = WorksView['now'][number]['what'];
const seats = (v: number) => v.toLocaleString('en-GB');
const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
/** who won a final, penalties first */
const winner = (t: NonNullable<PastSeason['cup']>) => { const [h, a] = t.pens ?? t.score; return h > a ? t.home : t.away; };

/** Simple top-down stadium plan for another club when 3D cannot draw */
function FlatPlan({ club }: { club: ClubView }) {
  return <svg className="plan9" viewBox="0 0 240 170" role="img" aria-label={`${club.ground} from above`}>
    <rect x="62" y="48" width="116" height="74" rx="2" className="grass9" /><path d="M120 48v74M62 66h14v38H62M178 66h-14v38h14" className="line9" /><circle cx="120" cy="85" r="12" className="line9" />
    {SIDES.map((side, i) => { const level = club.stands[i] ?? 0, deep = 8 + level * 8, building = club.site === i, at = { N: [62, 44 - deep, 116, deep], S: [62, 126, 116, deep], W: [58 - deep, 48, deep, 74], E: [182, 48, deep, 74] }[side] as [number, number, number, number];
      return <rect key={side} x={at[0]} y={at[1]} width={at[2]} height={at[3]} rx="3" className="stand9" data-building={building || undefined} />; })}
  </svg>;
}

/** Pick a likely XI for another club from public/veiled squad data */
function pickLikelyXi(form: Formation, roster: PlayerRow[]): number[] {
  const slots: string[] = slotsOf(form);
  const used = new Set<number>();
  const rank = (p: PlayerRow) => p.apps * 100 + lv(p);
  const score = (p: PlayerRow, want: string) => (p.position === want ? 10000 : p.others.includes(want as PlayerRow['position']) ? 5000 : want === 'GK' && p.position !== 'GK' ? -10000 : 0) + rank(p);
  return slots.map((want) => {
    const pick = roster.filter((p) => !used.has(p.id)).toSorted((a, b) => score(b, want) - score(a, want))[0];
    if (pick) used.add(pick.id);
    return pick?.id;
  }).filter((id): id is number => id !== undefined);
}

/** His eleven where they stand, in one of the formations */
function Eleven({ name, form, xi, men, captain, club, own = true }: { name: string; form: Formation; xi: number[]; men: Map<number, PlayerRow>; captain: number; club: ReturnType<typeof clubOf>; own?: boolean }) {
  const spots = spotsOf(form), short = shortNames(xi.map((id) => men.get(id)?.name ?? ''));
  return <figure className="pitch9"><figcaption>{name}</figcaption><div className="turf9">{xi.map((id, i) => { const p = men.get(id); return p && <button key={id} className="plain man9" style={onPitch(spots[i - 1])} title={p.name} onClick={() => go(own ? { at: 'squad', player: id } : { at: 'squad', club: club.id, player: id })}><Face who={p} size={32} clothes={i ? club.kits.home : club.kits.keeper} /><span>{short(p.name)}{i === captain && <i title="Captain">C</i>}</span>{p.apps > 0 && <b>{p.rating.toFixed(2)}</b>}</button>; })}</div></figure>;
}

export function Mine({ tab, club: clubId, financeView }: { tab?: 'stadium' | 'money' | 'sponsors' | 'academy'; club?: number; financeView?: 'now' | 'books' | 'deals' }) {
  const { home } = useApp();
  if (clubId !== undefined && clubId !== home!.manager.club) return <OtherClub clubId={clubId} />;
  return <OwnClub tab={tab} financeView={financeView} />;
}

function OtherClub({ clubId }: { clubId: number }) {
  const { home } = useApp(), club = clubOf(clubId);
  const [roster, setRoster] = useState<PlayerRow[]>([]), [fixtures, setFixtures] = useState<FixtureView[]>([]), [past, setPast] = useState<PastSeason[]>([]), [league, setLeague] = useState<TableLine[]>([]), [side, setSide] = useState<'table' | 'honours'>(club.division === 1 || club.division === 2 ? 'table' : 'honours');
  useEffect(() => {
    let on = true;
    const tasks: Promise<unknown>[] = [call('squad', { club: club.id }), call('fixtures', { club: club.id }), call('history')];
    if (club.division === 1 || club.division === 2) tasks.push(call('table', { division: club.division }));
    Promise.all(tasks).then(([people, games, h, t]) => {
      if (!on) return;
      setRoster(people as PlayerRow[]);
      setFixtures(games as FixtureView[]);
      setPast(h as PastSeason[]);
      setLeague((t as { table: TableLine[] } | undefined)?.table ?? []);
    }).catch(fail);
    return () => { on = false; };
  }, [home, club.id, club.division]);
  useEffect(() => { stay({ at: 'mine', club: club.id }); }, [club.id]);
  const line = league.find((x) => x.club === club.id), table = [...league].sort((x, y) => x.place - y.place);
  const recent = fixtures.filter((f) => f.score).slice(-5).reverse(), next = fixtures.filter((f) => !f.score).slice(0, 3);
  const played9 = roster.filter((p) => p.apps), bestRated = played9.toSorted((x, y) => y.rating - x.rating || y.apps - x.apps)[0], scorer = played9.toSorted((x, y) => y.goals - x.goals || y.rating - x.rating)[0], creator = played9.toSorted((x, y) => y.assists - x.assists || y.rating - x.rating)[0];
  const men = new Map(roster.map((p) => [p.id, p])), diff = line ? line.scored - line.conceded : 0;
  const key = roster.toSorted((x, y) => lv(y) - lv(x))[0], prospect = roster.filter((p) => p.age <= 21 && p.id !== key?.id).toSorted((x, y) => lv(y) - lv(x))[0];
  const seasons = [...past].sort((x, y) => y.year - x.year).flatMap((s) => { const i = s.tables.findIndex((t) => t.some((r) => r.club === club.id)); return i < 0 ? [] : [{ year: s.year, division: i + 1, place: s.tables[i]!.findIndex((r) => r.club === club.id) + 1, champions: s.tables[0][0]!.club }]; }).slice(0, 5);
  const titles = past.filter((s) => s.tables[0][0]?.club === club.id).length, cups = past.filter((s) => s.cup && winner(s.cup) === club.id).length, euros = past.filter((s) => s.euro && winner(s.euro) === club.id).length;
  const face = (p: PlayerRow, size: number) => <Face who={p} size={size} clothes={p.position === 'GK' ? club.kits.keeper : club.kits.home} />;
  const baseName = club.shape.split(',')[0]!.trim(), form = isShape(baseName) ? baseName : undefined, xi = form && roster.length ? pickLikelyXi(form, roster) : [];
  const style = { '--club-deep': deepOf(club.colours) } as CSSProperties;
  return <div className="g mine9" style={style}>
    <div className="full row sp">
      <span className="row"><Badge club={club} size={22} /><b>{club.name}</b><span className="soft small">{inLeague(club.division)}</span></span>
      <span className="row"><button className="bt" onClick={() => go({ at: 'squad', club: club.id })}>See squad</button><button className="link" onClick={() => go({ at: 'mine' })}>Your club</button></span>
    </div>
    <div className="col9">
      <section className="club-hero9">
        <div className="club-hero-top9"><Badge club={club} size={54} /><div><span className="club-eyebrow9">{inLeague(club.division)}</span><h2>{club.name}</h2><span className="club-hero-sub9">{line ? `${ord(line.place)} place · ${line.points} points` : STYLE_NAME[club.style]}</span></div>{!!line?.form.length && <span className="form9" aria-label={`Last results: ${line.form.join(' ')}`}>{line.form.slice(-5).map((r, i) => <i key={i} data-res={r}>{r}</i>)}</span>}</div>
        <div className="club-record9"><div><b>{line?.played ?? 0}</b><span>Played</span></div><div><b>{line?.won ?? 0}–{line?.drawn ?? 0}–{line?.lost ?? 0}</b><span>W · D · L</span></div><div><b>{line?.scored ?? 0}–{line?.conceded ?? 0}</b><span>Goals</span></div><div><b>{diff > 0 ? `+${diff}` : diff}</b><span>Difference</span></div></div>
        <div className="club-record9">
          <div><b>{seats(club.capacity)}</b><span>Seats</span></div>
          <div><b>{STYLE_NAME[club.style]}</b><span>Style</span></div>
          <div><b>{baseName}</b><span>Shape</span></div>
          <div><b><Ovr v={line?.ovr ?? club.ovr} title="The team" /></b><span>Strength</span></div>
        </div>
      </section>
      <Card title="Results and fixtures">
        {recent.length ? <div className="tiles9">{recent.toReversed().map((f) => { const at = f.home === club.id, them = clubOf(at ? f.away : f.home), [us, they] = at ? f.score! : [f.score![1], f.score![0]]; return <button key={`${f.round}/${f.home}`} className="plain" data-res={us > they ? 'W' : us < they ? 'L' : 'D'} title={`${them.name}, ${day(f.date)}${f.reported ? '. Open match report' : ''}`} disabled={!f.reported} onClick={() => go({ at: 'report', round: f.round })}><Badge club={them} size={22} /><b>{us}–{they}</b><span>{at ? 'Home' : 'Away'}</span></button>; })}</div> : <p className="soft small">Results will appear here after their first match.</p>}
        <ul className="next9">{next.map((f) => { const at = f.home === club.id, them = clubOf(at ? f.away : f.home); return <li key={`${f.round}/${f.home}`}><Badge club={them} size={17} /><b>{them.name}</b><span>{at ? 'Home' : 'Away'}</span><span>{day(f.date)}</span></li>; })}</ul>
      </Card>
      <Card className="faces9" title="Faces of the club"><div>{([['Top scorer', scorer], ['Key player', key], ['Hot prospect', prospect]] as const).map(([label, p]) => p && <button key={label} className="plain" onClick={() => go({ at: 'squad', club: club.id, player: p.id })}>{face(p, 42)}<span className="club-eyebrow9">{label}</span><b>{p.name}</b><small>{p.position} · {p.age} years old</small><small className="does9">{p.apps ? `${p.apps} ${p.apps === 1 ? 'game' : 'games'} · ${p.goals} ${p.goals === 1 ? 'goal' : 'goals'} · ${p.assists} ${p.assists === 1 ? 'assist' : 'assists'}` : 'Yet to play'}</small></button>)}</div></Card>
    </div>
    <div className="col9">
      <Card className="club-first-card9" title="First team" side={<button className="link" onClick={() => go({ at: 'squad', club: club.id })}>Full squad</button>}>
        <div className="club-spotlights9">{([[bestRated, 'Best rating', (p: PlayerRow) => p.rating.toFixed(2)], [scorer, 'Top scorer', (p: PlayerRow) => `${p.goals} goals`], [creator, 'Most assists', (p: PlayerRow) => `${p.assists} ${p.assists === 1 ? 'assist' : 'assists'}`]] as const).map(([p, label, stat]) => p ? <button className="plain club-spot9" key={label} onClick={() => go({ at: 'squad', club: club.id, player: p.id })}>{face(p, 36)}<span><span className="club-eyebrow9">{label}</span><span className="name">{p.name}</span></span><b className="club-spot-stat9">{stat(p)}</b></button> : <div className="club-spot9" key={label}><span><span className="club-eyebrow9">{label}</span><small className="soft">After the first match</small></span></div>)}</div>
        {club.coach && <div className="coach row"><Face who={club.coach} size={42} clothes="suit" colours={club.colours} /><div><small className="soft">Head coach, {club.coach.age} years, {club.coach.nationality}</small><b>{club.coach.name}</b><span className="small">{IDEA[club.coach.idea]}{club.coach.known.map((k) => ` ${k}.`).join('')}</span></div></div>}
        {form && xi.length === 11 && <Eleven name={club.shape} form={form} xi={xi} men={men} captain={-1} club={club} own={false} />}
      </Card>
    </div>
    <div className="col9">
      <Card className="club-kits-card9" title="Club kits"><div className="kits9">{WEARS.slice(0, 3).map(([w, name]) => <figure key={w}><KitPic kit={club.kits[w]} size={56} label={`${name} kit`} /><figcaption className="small">{name}</figcaption></figure>)}</div></Card>
      <Card className="club-stadium-card9" title={club.ground} side={<span className="soft small num">{seats(club.capacity)} seats</span>}><div className="peek9"><Ground3D club={club} date={home!.date} spin flat={<FlatPlan club={club} />} /></div></Card>
      <Card className="side-tabs9">
        <Pick label="More about the club" value={side} options={[...(table.length ? [['table', 'Table'] as const] : []), ['honours', 'Honours']]} onChange={setSide} />
        <div className="scroll">
          {side === 'table' && <table className="players club-table9"><thead><tr><th>#</th><th>Club</th><th className="r">P</th><th className="r">GD</th><th className="r">Pts</th></tr></thead><tbody>{table.map((r) => { const c = clubOf(r.club); return <tr key={r.club} className={r.club === club.id ? 'me' : undefined} ref={r.club === club.id ? (e) => { const box = e?.closest('.scroll'); if (e && box) box.scrollTop = e.offsetTop - box.clientHeight / 2; } : undefined}><td className="num">{r.place}</td><td><button className="plain row" onClick={() => go({ at: 'mine', club: r.club })}><Badge club={c} size={17} />{c.name}</button></td><td className="r num">{r.played}</td><td className="r num">{r.scored - r.conceded}</td><td className="r num"><b>{r.points}</b></td></tr>; })}</tbody></table>}
          {side === 'honours' && <><div className="cups9">{([['League titles', titles], ['Open Cups', cups], ['Continental Cups', euros]] as const).map(([name, n]) => <div key={name}><b>{n}</b><span>{name}</span></div>)}</div>{seasons.length ? <table className="players club-past9"><tbody>{seasons.map((s) => <tr key={s.year}><td className="num">{seasonName(s.year)}</td><td>{ord(s.place)} in Division {s.division}</td><td className="r soft small">Champions: {clubOf(s.champions).short}</td></tr>)}</tbody></table> : <p className="soft small">Finished seasons will be listed here.</p>}</>}
        </div>
      </Card>
    </div>
  </div>;
}

function OwnClub({ tab, financeView }: { tab?: 'stadium' | 'money' | 'sponsors' | 'academy'; financeView?: 'now' | 'books' | 'deals' }) {
  const finance = financeView !== undefined;
  const { home } = useApp(), club = clubOf(home!.manager.club);
  const [works, history, people, games, lineup, record, funds] = useOpening(() => [
    call('works'), call('history'), call('squad', { club: club.id }), call('fixtures', { club: club.id }), call('team', {}), call('record'), call('money'),
  ]);
  const [at, setAt] = useState<'club' | 'stadium' | 'academy' | 'money'>(finance || tab === 'money' || tab === 'sponsors' ? 'money' : tab === 'academy' || tab === 'stadium' ? tab : 'club'), [money, setMoney] = useState<MoneyView>(funds), [view, setView] = useState<'now' | 'books' | 'deals'>(financeView ?? (tab === 'sponsors' ? 'deals' : 'now'));
  const [d, setD] = useState<WorksView>(works), [roster, setRoster] = useState<PlayerRow[]>(people), [fixtures, setFixtures] = useState<FixtureView[]>(games), [ask, setAsk] = useState<What>(), [busy, setBusy] = useState(false), [drawing, setDrawing] = useState(false), [past, setPast] = useState<PastSeason[]>(history), [team, setTeam] = useState<TeamView>(lineup), [signed, setSigned] = useState<RecordView['signings']>(record.signings), [side, setSide] = useState<'table' | 'signings' | 'honours' | 'academy'>('table');
  useEffect(() => { let on = true; Promise.all([call('works'), call('history'), call('squad', { club: club.id }), call('fixtures', { club: club.id }), call('team', {}), call('record'), call('money')]).then(([w, h, people, games, t, r, m]) => { if (on) { setD(w); setPast(h); setRoster(people); setFixtures(games); setTeam(t); setSigned(r.signings); setMoney(m); } }).catch(fail); return () => { on = false; }; }, [home, club.id]);
  useEffect(() => { if (finance) stay({ at: 'finances', tab: view }); else stay({ at: 'mine', ...(at !== 'club' && { tab: at }) }); if (at !== 'money') return; let on = true; call('money').then((r) => { if (on) setMoney(r); }).catch(fail); return () => { on = false; }; }, [at, home, finance, view]);
  const pick = <Pick label="What to see" value={at} options={[['club', 'Your club'], ['stadium', 'Stadium'], ['academy', 'Academy']]} onChange={(tab) => startTransition(() => setAt(tab))} />;
  const off = busy || !!home!.handed, on = (what: string) => d?.now.find((n) => n.what === what);
  const build = async (what: What) => { setBusy(true); try { setD(await call('build', { what })); setAsk(undefined); await refresh(); } catch (e) { fail(e); } finally { setBusy(false); } };
  const order = (what: What, cost: number, closed: string | undefined, name: string) => (on(what) ? <span className="soft small">Ready on {longDay(on(what)!.ends)}</span> : closed ? <span className="soft small">{closed}</span> : ask === what ? <span className="row"><button className="go" autoFocus disabled={off} onClick={() => void build(what)}>Pay {cash(cost)}</button><button className="bt" disabled={busy} onClick={() => setAsk(undefined)}>Not now</button></span> : <button className="bt" disabled={off} aria-label={`${name} for ${cash(cost)}`} onClick={() => setAsk(what)}>Build for {cash(cost)}</button>);
  const a = d?.academy;
  const seasons = [...past].sort((x, y) => y.year - x.year).flatMap((s) => { const i = s.tables.findIndex((t) => t.some((r) => r.club === club.id)); return i < 0 ? [] : [{ year: s.year, division: i + 1, place: s.tables[i]!.findIndex((r) => r.club === club.id) + 1, champions: s.tables[0][0]!.club }]; }).slice(0, 5);
  const recent = fixtures.filter((f) => f.score).slice(-5).reverse();
  if (at === 'stadium') return d ? <Stadium d={d} club={club} date={home!.date} off={off} busy={busy} onBuild={build} pick={pick} /> : <div className="g"><div className="full">{pick}</div></div>;
  if (at === 'academy') return <Academy side={pick} />;
  if (at === 'money') return <div className="g">
    <Card><div className="row sp head"><div className="row">{!finance && pick}<Pick label="Which view" value={view} options={[['now', 'Now'], ['books', 'Books'], ['deals', 'Deals']]} onChange={setView} /></div>{money && <Purse m={money} handed={!!home!.handed} onSaved={setMoney} />}</div>{money && (view === 'now' ? <Now money={money} /> : view === 'books' ? <Books /> : <Sponsors />)}</Card>
  </div>;
  const line = home!.table.find((x) => x.club === club.id), table = [...home!.table].sort((x, y) => x.place - y.place), played9 = roster.filter((p) => p.apps), bestRated = played9.toSorted((x, y) => y.rating - x.rating || y.apps - x.apps)[0], scorer = played9.toSorted((x, y) => y.goals - x.goals || y.rating - x.rating)[0], creator = played9.toSorted((x, y) => y.assists - x.assists || y.rating - x.rating)[0];
  const men = new Map(roster.map((p) => [p.id, p])), next = fixtures.filter((f) => !f.score).slice(0, 3), diff = line ? line.scored - line.conceded : 0;
  const key = roster.toSorted((x, y) => (y.ovr ?? 0) - (x.ovr ?? 0))[0], captain = team && men.get(team.sheet.xi[team.sheet.captain] ?? 0), prospect = roster.filter((p) => p.age <= 21 && p.id !== key?.id).toSorted((x, y) => (y.limit?.[1] ?? y.ovr ?? 0) - (x.limit?.[1] ?? x.ovr ?? 0))[0];
  const titles = past.filter((s) => s.tables[0][0]?.club === club.id).length, cups = past.filter((s) => s.cup && winner(s.cup) === club.id).length, euros = past.filter((s) => s.euro && winner(s.euro) === club.id).length;
  const face = (p: PlayerRow, size: number) => <Face who={p} size={size} clothes={p.position === 'GK' ? club.kits.keeper : club.kits.home} />;
  return <div className="g mine9">
    <div className="full">{pick}</div>
    <div className="col9">
      <section className="club-hero9">
        <div className="club-hero-top9"><Badge club={club} size={54} /><div><span className="club-eyebrow9">Division {club.division}</span><h2>{club.name}</h2><span className="club-hero-sub9">{line ? `${ord(line.place)} place · ${line.points} points` : 'Season underway'}</span></div>{!!line?.form.length && <span className="form9" aria-label={`Last results: ${line.form.join(' ')}`}>{line.form.slice(-5).map((r, i) => <i key={i} data-res={r}>{r}</i>)}</span>}</div>
        <div className="club-record9"><div><b>{line?.played ?? 0}</b><span>Played</span></div><div><b>{line?.won ?? 0}–{line?.drawn ?? 0}–{line?.lost ?? 0}</b><span>W · D · L</span></div><div><b>{line?.scored ?? 0}–{line?.conceded ?? 0}</b><span>Goals</span></div><div><b>{diff > 0 ? `+${diff}` : diff}</b><span>Difference</span></div></div>
        <div className="club-record9">
          <button className="plain" onClick={() => go({ at: 'finances', tab: 'now' })}><b>{money ? cash(money.money) : '—'}</b><span>Transfers</span></button>
          <button className="plain" onClick={() => go({ at: 'finances', tab: 'now' })}><b>{money ? cash(money.bill) : '—'}</b><span>Wages a month</span></button>
          <button className="plain" onClick={() => setAt('stadium')}><b>{d ? seats(d.capacity) : '—'}</b><span>Seats</span></button>
          <button className="plain" onClick={() => setSide('academy')}>{a ? <b><Size v={a.level} of={a.top} /></b> : <b>—</b>}<span>Academy</span></button>
        </div>
      </section>
      <Card title="Results and fixtures" side={<button className="link" onClick={() => go({ at: 'season' })}>Season</button>}>
        {recent.length ? <div className="tiles9">{recent.toReversed().map((f) => { const at = f.home === club.id, them = clubOf(at ? f.away : f.home), [us, they] = at ? f.score! : [f.score![1], f.score![0]]; return <button key={`${f.round}/${f.home}`} className="plain" data-res={us > they ? 'W' : us < they ? 'L' : 'D'} title={`${them.name}, ${day(f.date)}. Open match report`} onClick={() => go({ at: 'report', round: f.round })}><Badge club={them} size={22} /><b>{us}–{they}</b><span>{at ? 'Home' : 'Away'}</span></button>; })}</div> : <p className="soft small">Your results will appear here after the first match.</p>}
        <ul className="next9">{next.map((f) => { const at = f.home === club.id, them = clubOf(at ? f.away : f.home); return <li key={`${f.round}/${f.home}`}><Badge club={them} size={17} /><b>{them.name}</b><span>{at ? 'Home' : 'Away'}</span><span>{day(f.date)}</span></li>; })}</ul>
      </Card>
      <Card className="faces9" title="Faces of the club"><div>{([['Captain', captain], ['Key player', key], ['Hot prospect', prospect]] as const).map(([label, p]) => p && <button key={label} className="plain" onClick={() => go({ at: 'squad', player: p.id })}>{face(p, 42)}<span className="club-eyebrow9">{label}</span><b>{p.name}</b><small>{p.position} · {p.age} years old</small><small className="does9">{p.apps ? `${p.apps} ${p.apps === 1 ? 'game' : 'games'} · ${p.goals} ${p.goals === 1 ? 'goal' : 'goals'} · ${p.assists} ${p.assists === 1 ? 'assist' : 'assists'}` : 'Yet to play'}</small></button>)}</div></Card>
    </div>
    <div className="col9">
      <Card className="club-first-card9" title="First team" side={<button className="link" onClick={() => go({ at: 'squad' })}>Full squad</button>}>
        <div className="club-spotlights9">{([[bestRated, 'Best rating', (p: PlayerRow) => p.rating.toFixed(2)], [scorer, 'Top scorer', (p: PlayerRow) => `${p.goals} goals`], [creator, 'Most assists', (p: PlayerRow) => `${p.assists} ${p.assists === 1 ? 'assist' : 'assists'}`]] as const).map(([p, label, stat]) => p ? <button className="plain club-spot9" key={label} onClick={() => go({ at: 'squad', player: p.id })}>{face(p, 36)}<span><span className="club-eyebrow9">{label}</span><span className="name">{p.name}</span></span><b className="club-spot-stat9">{stat(p)}</b></button> : <div className="club-spot9" key={label}><span><span className="club-eyebrow9">{label}</span><small className="soft">After the first match</small></span></div>)}</div>
        {team && <Eleven name="Base formation" form={team.sheet.base} xi={team.sheet.xi} men={men} captain={team.sheet.captain} club={club} />}
      </Card>
    </div>
    <div className="col9">
      <Card className="club-kits-card9" title="Club kits" side={<button className="bt" onClick={() => setDrawing(true)}>Edit kits</button>}><div className="kits9">{WEARS.slice(0, 3).map(([w, name]) => <figure key={w}><KitPic kit={club.kits[w]} size={56} label={`${name} kit`} /><figcaption className="small">{name}</figcaption></figure>)}</div></Card>
      <Card className="club-stadium-card9" title={d?.ground ?? 'Stadium'} side={<button className="link" onClick={() => setAt('stadium')}>Open stadium</button>}>{d && <div className="peek9"><Ground3D club={club} date={home!.date} spin flat={<Plan d={d} />} /></div>}</Card>
      <Card className="side-tabs9">
        <Pick label="More about the club" value={side} options={[['table', 'Table'], ['signings', 'Signings'], ['honours', 'Honours'], ['academy', 'Academy']]} onChange={setSide} />
        <div className="scroll">
          {side === 'table' && <table className="players club-table9"><thead><tr><th>#</th><th>Club</th><th className="r">P</th><th className="r">GD</th><th className="r">Pts</th></tr></thead><tbody>{table.map((r) => { const c = clubOf(r.club); return <tr key={r.club} className={r.club === club.id ? 'me' : undefined} ref={r.club === club.id ? (e) => { const box = e?.closest('.scroll'); if (e && box) box.scrollTop = e.offsetTop - box.clientHeight / 2; } : undefined}><td className="num">{r.place}</td><td><button className="plain row" onClick={() => go({ at: 'mine', club: r.club })}><Badge club={c} size={17} />{c.name}</button></td><td className="r num">{r.played}</td><td className="r num">{r.scored - r.conceded}</td><td className="r num"><b>{r.points}</b></td></tr>; })}</tbody></table>}
          {side === 'signings' && (signed.length ? <table className="players club-past9"><tbody>{signed.toSorted((x, y) => y.date.localeCompare(x.date)).map((s) => <tr key={`${s.id}/${s.date}`}><td><b>{s.name}</b><br /><span className="soft small">{s.from ? `from ${clubOf(s.from).name}, ` : ''}{day(s.date)} {s.date.slice(0, 4)}{!s.here && ', since left'}</span></td><td className="r num">{s.loan ? 'Loan' : s.fee ? cash(s.fee) : 'Free'}</td></tr>)}</tbody></table> : <p className="soft small">Nobody has joined since you took charge.</p>)}
          {side === 'honours' && <><div className="cups9">{([['League titles', titles], ['Open Cups', cups], ['Continental Cups', euros]] as const).map(([name, n]) => <div key={name}><b>{n}</b><span>{name}</span></div>)}</div>{seasons.length ? <table className="players club-past9"><tbody>{seasons.map((s) => <tr key={s.year}><td className="num">{seasonName(s.year)}</td><td>{ord(s.place)} in Division {s.division}</td><td className="r soft small">Champions: {clubOf(s.champions).short}</td></tr>)}</tbody></table> : <p className="soft small">Your finished seasons will be listed here.</p>}</>}
          {side === 'academy' && d && a && <div className="build9"><div className="row sp"><span>Level {a.level} of {a.top}</span><Size v={a.level} of={a.top} /></div><p className="small soft">{a.level < a.top ? `Next level: better youngsters, now and then a rare talent, but no more of them. ${d.months[1]} months to build, then ${cash(a.next)} a year.` : `It costs ${cash(a.upkeep)} a year.`}</p>{order('academy', a.cost, a.closed, 'A better academy')}<p className="soft small">Your youngsters have a squad of their own. <button className="link" onClick={() => setAt('academy')}>See the academy</button></p></div>}
        </div>
      </Card>
    </div>
    {drawing && <KitEditor shut={() => setDrawing(false)} />}
  </div>;
}
