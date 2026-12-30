/** Before the clock starts: where we are, a card for each team, and both names. It says nothing that the pitch doesn't show a moment later. */
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { fullBody, type Kit } from '@bl/art';
import { giantOf, isCup, placesOf, roundName, shapeName } from '@bl/engine';
import type { LiveNow, LiveStart } from '@bl/server/protocol';
import { Badge, type Face, Form, SKY, when } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf } from '../state.ts';
import { cap as upper } from '../words.ts';
import { cardsFrom, downOf, linesOf, type Part, partAt, PARTS, sitters, WORDS } from './cards.ts';
import { playersSetting } from './men-files.ts';
import { photo } from './portrait.ts';
import { ordinal } from './queue.ts';
import { type Presentation, type Scene, sceneAt, walkClock } from './walkout.ts';
import { cardOf, worn } from './worn.ts';

/** What is to be seen now. None once the clock runs. Whoever wants less says by himself that he is ready. */
export function useWalk(live: LiveStart, now: LiveNow | undefined, how: Presentation): Scene | undefined {
  const on = now?.phase === 'walk-out', [scene, setScene] = useState<Scene>();
  useEffect(() => { walkClock.heard(on ? now.walk : undefined); }, [on, now]);
  useEffect(() => () => walkClock.heard(undefined), [live]);
  useEffect(() => {
    if (!on) { setScene(undefined); return; }
    let said = false;
    const look = () => {
      const s = sceneAt(walkClock.t(), how); setScene(s);
      if (s === 'wait' && !said && live.may !== 'nothing') { said = true; call('live.resume').catch(() => { /* it has just begun */ }); }
    };
    look(); const timer = setInterval(look, 100);
    return () => clearInterval(timer);
  }, [on, how, live]);
  return on ? scene ?? sceneAt(now.walk ?? 0, how) : undefined;
}
const people = (n: number) => n.toLocaleString('en-GB');

/** Where and when, while the teams come out */
function Where({ live }: { live: LiveStart }) {
  const home = clubOf(live.home), away = clubOf(live.away), w = live.weather;
  return <div className="where7">
    <div className="teams7"><span style={worn(live, 0)}><Badge club={home} size={44} /><b>{home.name}</b></span><span style={worn(live, 1)}><b>{away.name}</b><Badge club={away} size={44} /></span></div>
    <p><b>{clubOf(live.ground ?? live.home).ground}</b><span>{when(live)}</span></p>
    <p><span>{isCup(live.round) ? roundName(live.round) : `Division ${live.cards?.[0].division ?? home.division}, matchday ${live.round}`}</span>{w && <span>{SKY[w.sky]}, {w.deg}°{w.wind >= 10 ? ', windy' : ''}</span>}<span>{people(live.attendance)} in the ground</span></p>
  </div>;
}
const Names = ({ live }: { live: LiveStart }) => { const home = clubOf(live.home), away = clubOf(live.away); return <div className="names7"><span style={worn(live, 0)}><Badge club={home} size={52} /><b>{home.name}</b></span><span style={worn(live, 1)}><b>{away.name}</b><Badge club={away} size={52} /></span></div>; };

/** Photos of everybody who is introduced, taken one after the other while the teams come out. `''`: he cannot be shown in 3D and is drawn. */
function usePhotos(live: LiveStart, how: Presentation, scene: Scene): ReadonlyMap<string, string> {
  const [all, set] = useState<ReadonlyMap<string, string>>(new Map()), now = useRef(scene); now.current = scene;
  useEffect(() => {
    if (how === 'off' || playersSetting.get() !== '3d') { set(new Map(([0, 1] as const).flatMap((t) => sitters(live, t, 'full', ['', '']).map((x) => [x.key, ''])))); return; }
    let gone = false; const urls: string[] = [], left = [0, 1].map((t) => sitters(live, t as 0 | 1, how, clubOf(t ? live.away : live.home).colours)), high = Math.min(1440, Math.max(720, Math.round(Math.min(innerWidth / 1280, innerHeight / 720) * devicePixelRatio * (how === 'short' ? 480 : 960))));
    const done = (key: string, url: string) => { if (!gone) set((m) => new Map(m).set(key, url)); };
    void (async () => {
      for (let failed = 0; !gone;) {
        // whoever is on the screen now comes first
        const next = (now.current === 'away' ? left[1]!.shift() ?? left[0]!.shift() : left[0]!.shift() ?? left[1]!.shift()); if (!next) return;
        if (failed > 1) { done(next.key, ''); continue; }
        try { const url = URL.createObjectURL(await photo(next.who, high)); if (gone) { URL.revokeObjectURL(url); return; } urls.push(url); done(next.key, next.who.still?.wide ? `${url}#wide` : url); } catch { failed++; done(next.key, ''); }
        // the teams walk on in between
        await new Promise((r) => setTimeout(r, 40));
      }
    })();
    return () => { gone = true; for (const u of urls) URL.revokeObjectURL(u); };
  }, [live, how]);
  return all;
}
/** the size of a word, so that it fits this width */
const fit = (word: string, most: number, wide: number): string => `calc(var(--u) * ${Math.min(most, wide / Math.max(1, word.length * 0.6)).toFixed(1)})`;
const split = (name: string): [string, string] => { const [first, ...rest] = name.split(' '); return rest.length ? [first!, rest.join(' ')] : ['', name]; };
interface Shown { photo: string | undefined; who: Parameters<typeof Face>[0]['who']; clothes: Kit | undefined; number?: number; captain?: boolean; tie: readonly [string, string] }
/** One man from the hips up. Until his photo is there, nobody is. */
function Him({ of: { photo, who, clothes, number, captain, tie } }: { of: Shown }) {
  const html = useMemo(() => (photo === '' ? fullBody({ id: who.id, look: who.look, age: who.age, g: who.g, number, captain, ...(clothes ? { clothes } : { clothes: 'suit', colours: tie, mood: 'smile' }) }, 640) : ''), [photo, who, clothes, captain]);
  return photo ? <img className="him7" data-wide={photo.endsWith('#wide') || undefined} src={photo} alt="" /> : photo === '' ? <span className="him7 art7" dangerouslySetInnerHTML={{ __html: html }} /> : null;
}
const SIZE: Record<number, [man: number, top: number, name: number]> = { 1: [1.12, 80, 60], 2: [1.06, 104, 50], 3: [1, 128, 42], 4: [0.86, 136, 36], 5: [0.74, 146, 30], 6: [0.64, 160, 26] };
const sized = (man: number, top: number) => ({ '--s': man, '--top': top }) as CSSProperties;
/** One team: the club, then line after line, then everybody where he plays */
export function LineUp({ live, side, how, photos, children }: { live: LiveStart; side: 0 | 1; how: Presentation; photos: ReadonlyMap<string, string>; children?: ReactNode }) {
  const club = clubOf(side ? live.away : live.home), card = live.cards?.[side], [part, setPart] = useState<Part>(() => partAt(walkClock.t() - cardsFrom(side, how), how));
  useEffect(() => { const look = () => setPart(partAt(walkClock.t() - cardsFrom(side, how), how)); look(); const timer = setInterval(look, 50); return () => clearInterval(timer); }, [side, how]);
  if (!card) return null;
  const xi = live.players[side], lines = linesOf(card.base), k = PARTS.indexOf(part), tie = club.colours;
  const man = (i: number): Shown => { const p = xi[i]!; return { photo: photos.get(`${side}/${p.id}`), who: p, number: p.number, captain: i === cap, clothes: i ? live.kits[side] : live.keepers[side], tie }; };
  const cap = Math.max(0, xi.findIndex((p) => p.id === card.captain)), boss = card.manager, first: Shown = boss ? { photo: photos.get(`${side}/boss`), who: { ...boss, age: boss.coach ?? 40 }, clothes: undefined, tie } : man(cap), code = club.short.replace(/[^\p{L}]/gu, '').slice(0, 3).toUpperCase();
  const lead = boss?.name ?? xi[cap]!.name, wide = part === 'club' || part === 'team';
  return <section className="lineup7" style={cardOf(live.kits[side]) as CSSProperties} data-part={part} aria-label={`${club.name}: line-up`}>
    {/* the card before stays until the next one lies on it */}
    {k <= 1 && <div className="lead7 paint7" key="club"><div className="rise7" style={sized(1.02, 104)}><Him of={first} /></div><i className="dark7" /><div className="name7"><span>{boss ? (boss.coach ? 'Head coach' : 'Manager') : 'Captain'}</span><strong style={{ fontSize: fit(lead, 48, 420) }}>{lead}</strong></div></div>}
    {PARTS.map((q, n) => (q === 'club' || q === 'team' || (n !== k && n !== k - 1) ? null : <ol className="line7" key={q}>{lines[q].map((i, at, all) => {
      const p = xi[i]!, [size, top, big] = SIZE[Math.min(6, all.length)]!, [a, b] = split(p.name), room = 1160 / all.length - 52 - (i === cap ? big + 8 : 0);
      return <li key={p.id} className="paint7" style={{ '--w': `${at * 0.09}s`, ...sized(size, top) } as CSSProperties}><b className="num" style={{ fontSize: `calc(var(--u) * ${all.length === 1 ? 150 : all.length > 4 ? 72 : 86})` }}>{p.number}</b>{photos.get(`${side}/${p.id}`) !== undefined && <div className="rise7"><Him of={man(i)} /></div>}<i className="dark7" />
        <div className="name7"><span>{a}</span><strong style={{ fontSize: fit(b, big, room) }}>{b}{i === cap && <em title="Captain">C</em>}</strong>{p.style && <small>{upper(p.style)}</small>}</div></li>; })}</ol>))}
    {part === 'team' && <div className="subs7 paint7"><h3>Substitutes</h3><ul>{live.bench[side].map((p, i) => { const [a, b] = split(p.name); return <li key={p.id} style={{ '--w': `${0.25 + i * 0.07}s` } as CSSProperties}><b className="num">{p.number}</b><span>{a} <strong>{b}</strong></span></li>; })}</ul></div>}
    <div className="pale7" data-wide={wide}>
      {k <= 1 && <div className="club7" data-out={k > 0 || undefined}><div className="code7" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <span key={i}>{code}</span>)}</div>
        <div className="words7"><h2 style={{ fontSize: fit(club.name, 84, 640) }}>{club.name}</h2><p>{shapeName(card.base)}, {giantOf(club.id)?.problem.replace(/^./, (x) => x.toLowerCase()) ?? `${ordinal(card.place)} in Division ${card.division}`}</p>{card.form.length > 0 && <Form of={card.form} />}
          {live.met?.map((m) => <p key={m.round} className="met7">{roundName(m.round)}: {clubOf(m.home).short} <b className="num">{m.score.join(' – ')}</b> {clubOf(m.home === live.home ? live.away : live.home).short}</p>)}</div></div>}
      {WORDS[part] && <h2 className="side7" key={part}><span>{WORDS[part]}</span></h2>}
      {part === 'team' && <><svg viewBox="0 0 800 720" preserveAspectRatio="none" aria-hidden="true"><path d="M22 -10V700H778V-10M190 700V560H610V700M300 700V636H500V700M330 560A84 84 0 0 1 470 560M22 40H778M290 40A110 110 0 0 0 510 40" /></svg>
        <ol className="xi7">{xi.map((p, i) => { const b = split(p.name)[1]; return <li key={p.id} style={{ left: `${5 + placesOf(card.base)[i]![2] * 90}%`, top: `${downOf(card.base, i)}%`, '--w': `${0.3 + i * 0.06}s` } as CSSProperties}><div className="paint7" style={sized(0.36, 12)}><Him of={man(i)} /><b className="num">{p.number}</b></div><strong data-long={b.length > 11 || undefined}>{b}{i === cap && <em title="Captain">C</em>}</strong></li>; })}</ol></>}
      <span className="arms7"><Badge club={club} size={50} /></span>
    </div>
    <div className="skip7">{children}</div>
  </section>;
}
/** Everything over the picture before the kick-off. `skip` is the button, or what everybody waits for. */
export function Before({ scene, live, how, skip, onSkip }: { scene: Scene; live: LiveStart; how: Presentation; skip: ReactNode; onSkip: () => void }) {
  const photos = usePhotos(live, how, scene);
  if (scene === 'out') return <Where live={live} />;
  if (scene === 'places') return <Names live={live} />;
  if (scene !== 'home' && scene !== 'away') return null;
  return <div className="full7" onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) onSkip(); }}><LineUp key={scene} live={live} side={scene === 'home' ? 0 : 1} how={how} photos={photos}>{skip}</LineUp></div>;
}
