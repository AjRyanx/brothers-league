/** Writes one season as pages to read: docs/sample-season.md and docs/sample-squads.md. npm run report -- [seed] */
import { writeFileSync } from 'node:fs';
import { ageAt, explain, LEAGUE, lastRound, MENTALITY, makeWorld, ovrOf, usualScores, pickLineup, type Played, playRound, ratingAt, rateTeam, SHIFT, showingAt, slotsOf, startSeason, tableOf } from '@bl/engine';
import { createRng, type Player, UNIT_OF } from '@bl/shared';

const seed = process.argv[2] ?? 'first-season', s = startSeason(makeWorld(createRng(seed), seed), 1), games: Played[] = [];
while (s.round < lastRound(s)) games.push(...playRound(s));
const year = s.world.year, table = tableOf(s), clubs = [...s.clubs.values()], club = (id: number) => s.clubs.get(id)!, name = (id: number) => club(id).name, r0 = Math.round;
const strength = new Map(clubs.map((c) => [c.id, rateTeam(pickLineup(c.squad, c.system)!)])), ovr = (id: number) => strength.get(id)!.overall;
const expected = clubs.toSorted((a, b) => ovr(b.id) - ovr(a.id)).map((c) => c.id), rank = (id: number) => expected.indexOf(id) + 1, finish = (id: number) => table.findIndex((r) => r.club === id) + 1;
const stats = (p: Player) => s.players.get(p.id)!, all = clubs.flatMap((c) => c.squad.map((p) => ({ p, c, x: stats(p) })));
const ends = (p: Player) => r0(ovrOf(p, stats(p).memory)), change = (p: Player) => (r0(p.ability) === ends(p) ? `**${ends(p)}**` : `${r0(p.ability)} to **${ends(p)}**`);
const average = (p: Player) => (stats(p).apps ? (stats(p).ratings / stats(p).apps).toFixed(2) : '-');
const place = (n: number) => (n === 0 ? 'as expected' : `${Math.abs(n)} ${n > 0 ? 'better' : 'worse'}`), th = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

const out: string[] = ['# A simulated Division 1 season', '', `Made with \`npm run report -- ${seed}\`. Clubs and players are invented. Every squad is in [sample-squads.md](sample-squads.md).`, '',
  '**How to read the numbers.** Overall (OVR) runs from 1 to 100. A player\'s is for his natural position. A team\'s is the average of its strongest eleven, each in the position he plays. A player\'s OVR is what he has been showing lately, so "74 to **79**" means he started the season at 74 and ended it at 79. Expected place ranks the clubs by team OVR before the season. As a guide, a team 5 better than its opponent wins about 48% of matches at a neutral ground, 10 better 59%, and 20 better 77%.', ''];
out.push('## Final table', '', '| | Club | OVR | Expected | Finish v expected | W | D | L | Goals | Points | Top scorer |', '|---|---|---|---|---|---|---|---|---|---|---|');
table.forEach((r, i) => { const top = club(r.club).squad.toSorted((a, b) => stats(b).goals - stats(a).goals)[0]!; out.push(`| ${i + 1} | ${name(r.club)} | **${ovr(r.club).toFixed(1)}** | ${th(rank(r.club))} | ${place(rank(r.club) - i - 1)} | ${r.won} | ${r.drawn} | ${r.lost} | ${r.scored}-${r.conceded} | **${r.points}** | ${top.name} (${r0(top.ability)}), ${stats(top).goals} |`); });
out.push('', 'The bottom three go down.');
const gaps = table.map((r, i) => ({ id: r.club, gap: rank(r.club) - i - 1 })).sort((a, b) => b.gap - a.gap), up = gaps[0]!, down = gaps.at(-1)!;
const story = (id: number, word: string) => `- **${word}:** ${name(id)}, ${th(rank(id))} strongest squad (${ovr(id).toFixed(1)}), finished ${th(finish(id))}.`;
out.push('', '## The season in short', '', story(table[0]!.club, 'Champions'), story(up.id, 'Did best for their strength'), story(down.id, 'Did worst for their strength'), `- **Strength range:** ${ovr(expected[0]!).toFixed(1)} down to ${ovr(expected.at(-1)!).toFixed(1)}. The league average is ${(expected.reduce((a, id) => a + ovr(id), 0) / 20).toFixed(1)}.`);
out.push('', '## The clubs', '', 'Strength by unit, in order of team OVR.', '', '| | Club | OVR | Keeper | Defence | Midfield | Attack | Manager\'s style | Shape | Reputation | Stadium | Average age | Best player |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
expected.forEach((id, i) => { const c = club(id), u = strength.get(id)!.units, best = c.squad.toSorted((a, b) => b.ability - a.ability)[0]!; out.push(`| ${i + 1} | ${c.name} | **${ovr(id).toFixed(1)}** | ${r0(u.Keeper)} | ${r0(u.Defence)} | ${r0(u.Midfield)} | ${r0(u.Attack)} | ${c.system.preset} | ${c.form} | ${c.reputation} | ${c.capacity.toLocaleString('en-GB')} | ${(c.squad.reduce((a, p) => a + ageAt(p, year), 0) / c.squad.length).toFixed(1)} | ${best.name}, ${best.position} (${r0(best.ability)}) |`); });

// five players whose conditions made the difference
const played = all.filter((r) => r.x.memory.history.length >= 20), off = (r: (typeof all)[number]) => ovrOf(r.p, r.x.memory) - r.p.ability, chosen: typeof all = [], pick = (title: string, rows: typeof all) => { const r = rows.find((x) => !chosen.includes(x) && !chosen.some((y) => y.c === x.c)); if (r) { chosen.push(r); tell(title, r); } };
out.push('', '## Five player stories', '', 'What conditions did to a player\'s season. Points are against an ordinary day.');
function tell(title: string, { p, c, x }: (typeof all)[number]) {
  const why = explain(s, p, usualScores(x.memory)), up = why.filter((w) => w.pull > 0.25).reverse().slice(0, 2), down = why.filter((w) => w.pull < -0.25).slice(0, 2), line = (w: (typeof why)[number]) => `${w.text} (${w.pull > 0 ? '+' : ''}${w.pull.toFixed(1)})`, spell = x.memory.history;
  const third = (a: number, b: number) => { const part = spell.slice(Math.floor(spell.length * a), Math.floor(spell.length * b)); return r0(showingAt(p, SHIFT.ordinary + part.reduce((q, h) => q + h.over, 0) / part.length)); };
  out.push('', `### ${title}: ${p.name}, ${p.position}, ${ageAt(p, year)}, ${c.name}`, '', `Started at ${r0(p.ability)} and ended at **${ends(p)}**. Best level ${r0(showingAt(p, SHIFT.ordinary + x.memory.best))}, worst ${r0(showingAt(p, SHIFT.ordinary + x.memory.worst))}. ${x.apps} games, ${x.goals} goal${x.goals === 1 ? '' : 's'}, ${x.assists} assist${x.assists === 1 ? '' : 's'}, average rating ${average(p)}.`, '', `- **What he needs:** ${p.needs.main} most of all, then ${p.needs.second}.`, `- **Helped him:** ${up.length ? up.map(line).join('; ') : 'nothing much'}.`, `- **Held him back:** ${down.length ? down.map(line).join('; ') : 'nothing much'}.`, `- **Through the season:** ${third(0, 1 / 3)} early on, ${third(1 / 3, 2 / 3)} in the middle, ${third(2 / 3, 1)} at the end.`);
}
pick('Brought to life', played.toSorted((a, b) => off(b) - off(a))); pick('Lost his way', played.toSorted((a, b) => off(a) - off(b)));
pick('Up and down', played.toSorted((a, b) => b.x.memory.best - b.x.memory.worst - (a.x.memory.best - a.x.memory.worst))); pick('The striker who fits', played.filter((r) => r.p.position === 'ST').toSorted((a, b) => off(b) - off(a))); pick('The star who did not shine', played.filter((r) => r.p.ability >= 78).toSorted((a, b) => off(a) - off(b)));
const rise = played.toSorted((a, b) => off(b) - off(a)), moves = (rows: typeof all) => rows.map((r) => `${r.p.name} (${r.p.position}, ${r.c.name}) ${r0(r.p.ability)} to ${ends(r.p)}`).join('; ');
out.push('', `**Rose most:** ${moves(rise.slice(0, 5))}.`, '', `**Fell most:** ${moves(rise.slice(-5).reverse())}.`);

const count = new Map<string, number>(), switches = s.decisions.filter((d) => d.why !== 'next opponent');
for (const d of s.decisions) if (d.why === 'next opponent') count.set(d.what, (count.get(d.what) ?? 0) + 1);
out.push('', '## What the managers changed', '', `**New systems during the season:** ${switches.length || 'none'}.`, '', ...switches.map((d) => `- Round ${d.round}: ${name(d.club)} (OVR ${ovr(d.club).toFixed(1)}, expected ${th(rank(d.club))}, finished ${th(finish(d.club))}) went from ${d.what}, after ${d.why}.`), '', '**Adjustments for one opponent**, over 760 team sheets:', '', '| Adjustment | Times |', '|---|---|', ...[...count].sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k[0]!.toUpperCase()}${k.slice(1)} | ${v} |`));

const list = (title: string, rows: typeof all, extra: string[], values: (r: (typeof all)[number]) => (string | number)[], note = '') => {
  out.push('', `## ${title}`, '', ...(note ? [note, ''] : []), `| | Player | OVR | Position | Age | Club (OVR) | ${extra.join(' | ')} |`, `|${'---|'.repeat(6 + extra.length)}`);
  rows.forEach((r, i) => out.push(`| ${i + 1} | ${r.p.name} | ${change(r.p)} | ${r.p.position} | ${ageAt(r.p, year)} | ${r.c.name} (${r0(ovr(r.c.id))}) | ${values(r).join(' | ')} |`));
};
const by = (f: (r: (typeof all)[number]) => number, n: number, from = all) => from.toSorted((a, b) => f(b) - f(a)).slice(0, n);
list('Top scorers', by((r) => r.x.goals, 10), ['Goals', 'Games', 'Average rating'], (r) => [r.x.goals, r.x.apps, average(r.p)]);
list('Most assists', by((r) => r.x.assists, 10), ['Assists', 'Games', 'Average rating'], (r) => [r.x.assists, r.x.apps, average(r.p)]);
list('Best average rating', by((r) => r.x.ratings / r.x.apps, 10, all.filter((r) => r.x.apps >= 20)), ['Average rating', 'Games', 'Goals', 'Assists'], (r) => [average(r.p), r.x.apps, r.x.goals, r.x.assists], 'At least 20 games.');
list('Best players in the league', by((r) => r.p.ability, 10), ['Goals', 'Assists', 'Average rating'], (r) => [r.x.goals, r.x.assists, average(r.p)], 'By OVR, however their season went.');
list('Brightest prospects', by((r) => r.p.potential, 10, all.filter((r) => ageAt(r.p, year) <= 21)), ['Potential', 'Games', 'Average rating'], (r) => [r0(r.p.potential), r.x.apps, average(r.p)], 'Aged 21 or under. Potential will be hidden in the game: scouts will only give a range.');

list('Strongest players who hardly played', by((r) => r.p.ability, 5, all.filter((r) => r.x.apps < 10)), ['Games', 'Club\'s style'], (r) => [r.x.apps, `${r.c.system.preset}, ${r.c.form}`], 'Fewer than ten games. Transfers will let them move once clubs can trade.');

const top = new Set(table.slice(0, 4).map((r) => r.club)), diff = (g: Played) => { const o = g.lineups.map((l) => rateTeam(l).overall) as [number, number]; return g.score[0] > g.score[1] ? o[1] - o[0] : g.score[1] > g.score[0] ? o[0] - o[1] : -99; };
const closest = games.filter((g) => top.has(g.home) && top.has(g.away)).sort((a, b) => Math.abs(a.score[0] - a.score[1]) - Math.abs(b.score[0] - b.score[1]) || b.score[0] - a.score[0])[0]!;
const shock = games.toSorted((a, b) => diff(b) - diff(a))[0]!, last = games.find((g) => g.round === LEAGUE.rounds && g !== closest && g !== shock)!;
for (const [title, g] of [['A top-four meeting', closest], ['The biggest upset, by strength', shock], ['A last-day match', last]] as const) {
  const m = g.match, [a, b] = m.st, h = r0((100 * a.pos) / (a.pos + b.pos)), sides = g.lineups.map((l) => rateTeam(l)), o = (f: (x: (typeof sides)[0]) => number) => sides.map((x) => f(x).toFixed(1)).join(' | ');
  out.push('', `## ${title}: ${name(g.home)} ${g.score[0]}-${g.score[1]} ${name(g.away)}`, '', `Round ${g.round}. ${name(g.home)} finished ${th(finish(g.home))} and ${name(g.away)} ${th(finish(g.away))}.`, '', `| | ${name(g.home)} | ${name(g.away)} |`, '|---|---|---|',
    `| **Team OVR on the day** | **${sides[0]!.overall.toFixed(1)}** | **${sides[1]!.overall.toFixed(1)}** |`, `| Defence | ${o((x) => x.units.Defence)} |`, `| Midfield | ${o((x) => x.units.Midfield)} |`, `| Attack | ${o((x) => x.units.Attack)} |`, `| Shape | ${g.lineups.map((l) => l.form).join(' | ')} |`, `| Mentality at the start | ${g.tactics.map((x) => Object.entries(MENTALITY).find(([, v]) => v === x.ment)![0]).join(' | ')} |`, `| On winning the ball | ${g.tactics.map((x) => (x.win === 'counter' ? 'counter-attack' : 'keep it')).join(' | ')} |`, `| Defensive line | ${g.tactics.map((x) => ['deep', 'standard', 'high'][x.line]).join(' | ')} |`, `| Corners | ${g.tactics.map((x) => ({ near: 'near post', far: 'far post', mid: 'middle', short: 'short', keeper: 'crowd the keeper', edge: 'edge of the box' })[x.cor ?? 'mid']).join(' | ')} |`,
    `| Possession | ${h}% | ${100 - h}% |`, `| Shots (on target) | ${a.sh} (${a.on}) | ${b.sh} (${b.on}) |`, `| Expected goals | ${a.xg.toFixed(1)} | ${b.xg.toFixed(1)} |`, `| Passes completed | ${r0((100 * a.ok) / a.pas)}% | ${r0((100 * b.ok) / b.pas)}% |`, `| Corners | ${a.cor} | ${b.cor} |`, `| Fouls | ${a.foul} | ${b.foul} |`, '',
    `OVR here is for the position played that day, before conditions. After it is what conditions added or took away that day. The last number is the match rating.`, '', `| ${name(g.home)} | OVR | Rating | ${name(g.away)} | OVR | Rating |`, '|---|---|---|---|---|---|');
  const actors = [...m.P, ...m.gone], cells = g.lineups.map((l, t) => {
    const cell = (p: Player, pos: string, level: number, day?: number) => { const x = actors.find((y) => y.q.id === p.id)!; return `${pos} ${p.name}${x.g ? `, ${x.g} goal${x.g > 1 ? 's' : ''}` : ''} | ${r0(level)}${day === undefined ? '' : ` ${day >= 0 ? '+' : '-'}${Math.abs(day).toFixed(0)}`} | ${x.rt.toFixed(1)}`; };
    const subs = l.bench.filter((p) => actors.some((x) => x.t === t && x.q.id === p.id));
    return [...l.xi.map((p, i) => cell(p, slotsOf(l.form)[i]!, ratingAt(p, slotsOf(l.form)[i]!), g.shown[t]![i]!)), ...subs.map((p) => cell(p, `Sub (${p.position})`, p.ability))];
  });
  for (let i = 0; i < Math.max(cells[0]!.length, cells[1]!.length); i++) out.push(`| ${cells[0]![i] ?? ' | | '} | ${cells[1]![i] ?? ' | | '} |`);
  out.push('');
  for (const e of m.ev) out.push(`- **${e.m}'** ${e.x}${e.k === 'goal' ? ` **${e.s[0]}-${e.s[1]}**` : ''}`);
}
const squads: string[] = ['# Every squad in the sample season', '', 'Clubs in order of finish. Players marked * start in the strongest eleven. Fits shows other positions a player can fill, from 0 to 1.', ''];
const unitOrder = ['Keeper', 'Defence', 'Midfield', 'Attack'];
for (const r of table) {
  const c = club(r.club), xi = pickLineup(c.squad, c.system)!.xi, u = strength.get(c.id)!.units;
  squads.push(`## ${c.name}: ${th(finish(c.id))}, OVR ${ovr(c.id).toFixed(1)}`, '', `Keeper ${r0(u.Keeper)}, defence ${r0(u.Defence)}, midfield ${r0(u.Midfield)}, attack ${r0(u.Attack)}. Plays ${c.form} at ${c.ground}.`, '', '| Shirt | Player | Position | OVR | Potential | Age | Nation | Fits | Games | Goals | Assists | Rating |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const p of c.squad.toSorted((a, b) => unitOrder.indexOf(UNIT_OF[a.position]) - unitOrder.indexOf(UNIT_OF[b.position]) || b.ability - a.ability)) {
    const x = stats(p), other = Object.entries(p.learned).filter(([k]) => k !== p.position).map(([k, v]) => `${k} ${v}`).join(', ');
    squads.push(`| ${p.number} | ${p.name}${xi.includes(p) ? ' *' : ''} | ${p.position} | ${change(p)} | ${r0(p.potential)} | ${ageAt(p, year)} | ${p.nationality} | ${other} | ${x.apps} | ${x.goals} | ${x.assists} | ${average(p)} |`);
  }
  squads.push('');
}
for (const [file, lines] of [['sample-season.md', out], ['sample-squads.md', squads]] as const) writeFileSync(new URL(`../../../docs/${file}`, import.meta.url), `${lines.join('\n')}\n`);
console.log('Written to docs/sample-season.md and docs/sample-squads.md');
