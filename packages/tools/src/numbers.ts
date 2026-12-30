/** What did everybody do? `npm run numbers -- [save=file] [club=name] [pos=ST] [who=name] [year=2026]` reads a save and never writes to it (the last one played, if none is named). `play=3` plays the first matchdays of a new league instead. Per 90 minutes. Moneyball (v1), step 1. */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { COUNTED, type Counted, makeWorld, playRound, startSeason } from '@bl/engine';
import { createRng, POSITIONS } from '@bl/shared';

type Man = Record<Counted, number> & { name: string; club: string; position: string; matches: number };
const ask = new Map(process.argv.slice(2).map((a) => a.split('=') as [string, string])), stop = (text: string): never => { console.log(text); process.exit(1); };
function fromSave(): Man[] {
  const folder = process.env.BL_SAVES ?? fileURLToPath(new URL('../../../saves', import.meta.url)), files = existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith('.sqlite')).map((f) => join(folder, f)) : [], path = ask.get('save') ?? files.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] ?? stop('There is no save yet. Try `npm run numbers -- play=3`.');
  const db = new DatabaseSync(path, { readOnly: true });
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'match_numbers'").get()) stop(`${path}\nThis league has not been opened since numbers are kept. Open it in the game and play a match, or try \`npm run numbers -- play=3\`.`);
  const year = Number(ask.get('year') ?? (db.prepare('SELECT max(year) y FROM seasons').get() as { y: number }).y), sums = COUNTED.map((k) => `sum(n.${k}) ${k}`).join(', ');
  // matches of the last two seasons, sums of those before
  const single = db.prepare('SELECT 1 FROM match_numbers n JOIN seasons s ON s.id = n.season_id WHERE s.year = ? LIMIT 1').get(year), [table, count] = single ? ['match_numbers', 'count(*)'] : ['season_numbers', 'sum(n.matches)'];
  console.log(`${path}, season ${year}`);
  const men = db.prepare(`SELECT p.name name, c.short_name || ' ' || c.name club, n.position position, ${count} matches, ${sums} FROM ${table} n JOIN seasons s ON s.id = n.season_id JOIN players p ON p.id = n.player_id JOIN clubs c ON c.id = n.club_id WHERE s.year = ? GROUP BY n.player_id, n.club_id, n.position`).all(year) as unknown as Man[];
  db.close(); return men;
}
function fromPlay(days: number): Man[] {
  const s = startSeason(makeWorld(createRng('numbers'), 'numbers'), 1), names = new Map([...s.clubs.values()].flatMap((c) => c.squad.map((p) => [p.id, p.name] as const))), men = new Map<string, Man>();
  for (let i = 0; i < days; i++) for (const g of playRound(s)) for (const n of g.numbers) { const club = s.clubs.get(n.side ? g.away : g.home)!, key = `${n.id}/${n.position}`, m = men.get(key) ?? ({ name: names.get(n.id)!, club: `${club.short} ${club.name}`, position: n.position, matches: 0, ...Object.fromEntries(COUNTED.map((k) => [k, 0])) } as unknown as Man); m.matches++; for (const k of COUNTED) m[k] += n[k]; men.set(key, m); }
  console.log(`A new league after ${days} matchdays`); return [...men.values()];
}
const like = (text: string, part: string | undefined) => !part || text.toLowerCase().includes(part.toLowerCase());
const men = (ask.has('play') ? fromPlay(Number(ask.get('play')) || 3) : fromSave()).filter((m) => like(m.club, ask.get('club')) && like(m.name, ask.get('who')) && (!ask.get('pos') || m.position === ask.get('pos')!.toUpperCase()));
if (!men.length) stop('Nobody fits, or no match has been played since numbers are kept.');
type Column = [head: string, of: (m: Man) => string];
const per = (head: string, k: Counted, d = 1): Column => [head, (m) => ((m[k] / m.minutes) * 90).toFixed(d)], share = (head: string, a: (m: Man) => number, b: (m: Man) => number): Column => [head, (m) => (b(m) ? `${Math.round((100 * a(m)) / b(m))}%` : '-')], signed = (v: number) => `${v < 0 ? '' : '+'}${v.toFixed(1)}`;
const usual: Column[] = [per('pass', 'passes', 0), share('ok', (m) => m.passes_ok, (m) => m.passes), ['than usual', (m) => (m.rated ? `${signed((100 * (m.rated_ok - m.expected)) / m.rated)}%` : '-')], per('fwd', 'forward'), per('in box', 'into_box'), per('chances', 'chances'), per('xA', 'xa', 2), per('past', 'past'), per('lost', 'lost'), per('shots', 'shots'), per('xG', 'xg', 2), ['goals-xG', (m) => signed(m.goals - m.xg)], per('tackles', 'tackles_won'), share('won', (m) => m.tackles_won, (m) => m.tackles), per('cut out', 'cut_out'), per('high', 'won_high'), per('clear', 'clears'), ['moved on', (m) => signed(((m.gain - m.cost) / m.minutes) * 90)]];
const goal: Column[] = [per('faced', 'faced'), per('saves', 'saves'), share('saved', (m) => m.saves, (m) => m.faced), ['goals kept out', (m) => signed(m.faced_xg - (m.faced - m.saves))], per('claims', 'claims'), per('dropped', 'claims_bad', 2), per('sweeps', 'sweeps'), per('pass', 'passes', 0), share('ok', (m) => m.passes_ok, (m) => m.passes)];
const least = ask.has('who') || ask.has('club') ? 1 : Math.max(...men.map((m) => m.minutes)) * 0.5, show = ask.has('club') || ask.has('pos') || ask.has('who') ? 40 : 6;
for (const pos of POSITIONS) {
  const all = men.filter((m) => m.position === pos && m.minutes >= least), by = (m: Man) => (pos === 'GK' ? m.faced_xg - (m.faced - m.saves) : m.gain - m.cost) / m.minutes, columns = pos === 'GK' ? goal : usual;
  if (!all.length) continue;
  const rows = all.sort((a, b) => by(b) - by(a)).slice(0, show).map((m) => [m.name, m.club.slice(0, 3), String(m.matches), String(m.minutes), `${m.goals}+${m.assists}`, ...columns.map(([, of]) => of(m))]), head = ['', 'club', 'games', 'min', 'g+a', ...columns.map(([h]) => h)], wide = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  console.log(`\n${pos}, ${all.length} men, the best ${Math.min(show, all.length)} ${pos === 'GK' ? 'by goals kept out' : 'by how much they moved their team on'}`);
  for (const r of [head, ...rows]) console.log(r.map((v, i) => (i ? v.padStart(wide[i]!) : v.padEnd(wide[i]!))).join('  '));
}
