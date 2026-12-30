/** One manager's view of the league as a text file, to give to an AI. It is made only from the views his screens get, so it can never say more than the game shows him. */
import { giantOf, roundName, RUNG_NAME, RUNGS, tacticFile, tierName, tierOf, type Sheet, type TeamStats } from '@bl/engine';
import { ATTRIBUTES } from '@bl/shared';
import type { ClubView, FixtureView, MatchReport, MoneyView, OpponentReport, PlayerCard, Scorer, TableLine } from './protocol.ts';
const tierText = (t: number): string => `${tierName(t)} (${t} of 5)`, bars = (v: number): string => tierText(tierOf(v));

export const SCOPES = ['team', 'opponent', 'league'] as const;
export type Scope = (typeof SCOPES)[number];

export interface Exported {
  scope: Scope; date: string; manager: string; mine: number;
  clubs: ClubView[]; tables: [TableLine[], TableLine[]]; scorers: [Scorer[], Scorer[]]; fixtures: FixtureView[];
  /** the players of every club that goes into the file */
  squads: Map<number, PlayerCard[]>;
  money: MoneyView;
  plans: { key: string; name: string; starts: boolean; sheet: Sheet }[];
  reports: MatchReport[];
  next?: { match: FixtureView; report?: OpponentReport };
  /** how to write a tactic file */
  guide: string;
}

const cell = (v: unknown): string => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (head: readonly string[], rows: readonly (readonly unknown[])[]): string => ['```csv', head.join(','), ...rows.map((r) => r.map(cell).join(',')), '```'].join('\n');
/** A team's numbers in words: the engine's short names would be misread */
/** how a cup tie ended */
const ending = (f: { extra?: true; pens?: [number, number] }): string => (f.pens ? `, ${f.pens[0]}-${f.pens[1]} on penalties` : f.extra ? ' after extra time' : '');
const numbers = (a: TeamStats, b: TeamStats): string => `possession ${Math.round((a.pos / (a.pos + b.pos || 1)) * 100)}%, shots ${a.sh}, on target ${a.on}, chance quality ${a.xg.toFixed(2)} expected goals, passes ${a.pas} of which completed ${a.ok}, corners ${a.cor}, fouls ${a.foul}, yellow cards ${a.yel}, red cards ${a.red}, offsides ${a.off}, tackles ${a.tack}`;

function squad(x: Exported, club: number): string {
  const own = club === x.mine, men = [...(x.squads.get(club) ?? [])].sort((a, b) => RUNGS.indexOf(a.view.step) - RUNGS.indexOf(b.view.step) || (b.ovr ?? 0) - (a.ovr ?? 0) || b.money.price - a.money.price), wages = new Map(x.money.men.map((m) => [m.id, m]));
  const head = ['name', 'number', 'position', 'also plays', 'age', 'nationality', 'foot', 'weak foot 1-5', 'level in the league', 'for your team', 'how sure', 'could become', 'your analyst says', 'your scout says', ...(own ? ['trend', 'could reach'] : []), 'energy', 'status', 'out for matches', 'apps', 'goals', 'assists', 'yellows', 'reds', 'average rating', 'playstyle', 'traits', own ? 'worth' : 'price', 'contract ends', 'release clause', ...(own ? ['wage a month', 'helping him', 'holding him back', 'partner', ...ATTRIBUTES] : [])];
  return csv(head, men.map((p) => [p.name, p.number, p.position, p.others.join(';'), p.age, p.nationality, p.foot, p.weak, p.ovr === undefined ? tierText(p.view.tier) : bars(p.ovr), RUNG_NAME[p.view.step], ['not sure', 'fairly sure', 'sure'][p.view.sure], p.view.could && RUNG_NAME[p.view.could], p.staff?.analyst && `${RUNG_NAME[p.staff.analyst.step]}. ${p.staff.analyst.says}`, p.staff && `${RUNG_NAME[p.staff.scout.step]}. ${p.staff.scout.says}`, ...(own ? [p.trend, p.limit && `${bars(p.limit[0])} to ${bars(p.limit[1])}`] : []), p.energy, p.status, p.out ? `${p.out.matches} (${p.out.why})` : '', p.apps, p.goals, p.assists, p.yellows, p.reds, p.rating || '', p.style, p.traits.join(';'), p.money.price, p.money.ends, p.money.clause,
    ...(own ? [wages.get(p.id)?.wage, p.helps?.text, p.hurts?.text, p.partner?.name, ...ATTRIBUTES.map((a) => p.attributes?.[a])] : [])]));
}

export function exportText(x: Exported): string {
  const club = (id: number) => x.clubs.find((c) => c.id === id)!, name = (id: number) => club(id).name, mine = club(x.mine), out: string[] = [];
  const line = (id: number) => { const c = club(id); if (c.division === 3) return `A club abroad, in no league here. It is met only in the Continental Cup. Known for this: ${giantOf(id)?.problem ?? ''}.`; const t = x.tables[club(id).division - 1]!.find((r) => r.club === id); return t ? `${t.place}. in Division ${club(id).division}: played ${t.played}, won ${t.won}, drawn ${t.drawn}, lost ${t.lost}, goals ${t.scored}-${t.conceded}, ${t.points} points${t.wears ? ', wears the Crown' : ''}, last results ${t.form.join('') || 'none yet'}` : ''; };
  const about = (c: ClubView) => [`Level of the team: ${bars(c.ovr)}. Usual style: ${c.style}. Shape: ${c.shape}. Ground: ${c.ground} (${c.capacity}).`, c.coach ? `Head coach: ${c.coach.name}, believes in ${c.coach.idea}. ${c.coach.known.join('. ')}` : 'Run by a person, not by the computer.', line(c.id)].join('\n');
  const result = (f: FixtureView) => `${f.date} ${f.time}, ${roundName(f.round)}${f.crown === undefined ? '' : ` (${name(f.crown)} wearing the Crown)`}: ${name(f.home)} ${f.score ? `${f.score[0]}-${f.score[1]}` : 'v'} ${name(f.away)}${ending(f)}`;

  out.push(`# Brothers League: ${mine.name}, ${x.date}`, `Exported by ${x.manager}.`,
    `## For the AI\nYou are helping the manager of ${mine.name} in Brothers League, a football management game with its own players and clubs. Everything below is what the manager can see in the game. Use only these facts about the players: the names are not real footballers. How good a club or a man is, is said as the part of the league where he belongs, with 0.5 to 5 bars: Division 2 (up to 1), Lower table (up to 2), Mid-table (up to 3), Top six (up to 4), Title (up to 5). Attributes run from 1 to 100, and the manager sees them only for his own men, a new one after five matches. For everybody else his analyst and his chief scout say what a man would be in his team: Star, Starter, Squad man, Backup or Not for us. They can be wrong. Prices follow what the market believes, which can be wrong too. "could reach" is a rough guess at a young man's limit. Money is in the game's currency. Nobody sees hidden limits, the true level of other clubs' players, other managers' plans or other clubs' wages, so they are not here.\nIf you are asked for a tactic, answer with a tactic file as described in the last part.`);

  out.push(`## My club: ${mine.name}`, about(mine), `Money for transfers ${x.money.money}. Wages: ${x.money.bill} of ${x.money.wages} a month.`, '### Squad', squad(x, x.mine));
  for (const p of x.plans) {
    const men = x.squads.get(x.mine) ?? [], who = (id: number) => men.find((m) => m.id === id)?.name ?? '?';
    out.push(`### Plan ${p.key}${p.name === `Plan ${p.key}` ? '' : `: ${p.name}`}${p.starts ? ' (starts the match)' : ''}`, `Who is in which slot: ${p.sheet.xi.map((id, i) => `${i} ${who(id)}`).join(', ')}.\nBench: ${p.sheet.bench.map(who).join(', ')}.`, '```json', JSON.stringify(tacticFile(p.sheet, p.name.slice(0, 30))), '```');
  }

  out.push(`## My matches this season`);
  if (!x.reports.length) out.push('None played yet.');
  for (const r of x.reports) {
    const side = r.home === x.mine ? 0 : 1;
    out.push(`### ${roundName(r.round)}, ${r.date}: ${name(r.home)} ${r.score[0]}-${r.score[1]} ${name(r.away)}${ending(r)}`,
      `Us: ${numbers(r.stats[side], r.stats[side ? 0 : 1])}.\nThem: ${numbers(r.stats[side ? 0 : 1], r.stats[side])}.`,
      `Goals: ${r.goals.map((g) => `${g.minute}' ${g.side === side ? 'us' : 'them'} ${g.text}`).join('; ') || 'none'}`,
      csv(['player', 'slot', 'rating', 'goals', 'assists', 'minutes', 'energy left'], r.players.map((p) => [p.name, p.slot, p.rating, p.goals, p.assists, p.minutes, p.energy])));
    if (r.chances?.length) out.push('Chances:', csv(['minute', 'team', 'shooter', 'result', 'chance quality 0-1', 'how it came about'], r.chances.map((c) => [c.minute, c.side === side ? 'us' : 'them', c.name, c.result, Math.round(c.move.q * 100) / 100, c.move.how])));
    if (r.working?.rows.length) out.push('How my plan did:', csv(['idea or setting', 'tried', 'came off', 'shots', 'goals', 'goals against', 'verdict'], r.working.rows.map((w) => [w.name, w.tries, w.came, w.shots, w.goals, w.conceded, w.verdict])));
    if (r.notes.length) out.push(`Notes: ${r.notes.join(' ')}`);
  }

  if (x.next) {
    const them = x.next.match.home === x.mine ? x.next.match.away : x.next.match.home, s = x.next.report;
    out.push('## Next match', result(x.next.match));
    if (s) out.push(`Scout on ${name(them)}: ${s.notes.join(' ')}${s.danger ? ` Watch ${s.danger.name} (${s.danger.goals} goals in ${s.danger.apps} matches).` : ''}`);
    if (x.scope === 'opponent') out.push(`### ${name(them)}`, about(club(them)), squad(x, them));
  }

  out.push('## The league');
  for (const d of [0, 1] as const) out.push(`### Division ${d + 1} table`, csv(['place', 'club', 'played', 'won', 'drawn', 'lost', 'scored', 'conceded', 'points', 'points at the start of the run-in', 'wins worth 4 points', 'wears the Crown', 'level of the team', 'form'], x.tables[d].map((t) => [t.place, name(t.club), t.played, t.won, t.drawn, t.lost, t.scored, t.conceded, t.points, t.start ?? '', t.crowns ?? '', t.wears ? 'yes' : '', bars(t.ovr), t.form.join('')])),
    `Top scorers: ${x.scorers[d].map((s) => `${s.name} (${name(s.club)}) ${s.goals}`).join(', ') || 'none yet'}`);
  const played = x.fixtures.filter((f) => f.score && (x.scope === 'league' || f.home === x.mine || f.away === x.mine)), ahead = x.fixtures.filter((f) => !f.score && (f.home === x.mine || f.away === x.mine));
  out.push(`### Results${x.scope === 'league' ? '' : ' of my club'}`, played.map(result).join('\n') || 'None yet.', '### My matches to come', ahead.map(result).join('\n') || 'None.');

  if (x.scope === 'league') {
    out.push('## The other clubs');
    for (const c of x.clubs.filter((c) => c.id !== x.mine).sort((a, b) => a.division - b.division || a.name.localeCompare(b.name))) out.push(`### ${c.name}`, about(c), squad(x, c.id));
  }
  if (x.guide) out.push('## How to write a tactic file', x.guide);
  return `${out.join('\n\n')}\n`;
}
