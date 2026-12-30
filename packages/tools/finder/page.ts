import { CLUBS, placesOf, READY_MADE, shapeName, slotsOf } from '@bl/engine';
import { createRng } from '@bl/shared';
import { type ImportedTeam, parseTeamExport } from '../src/finder-export.ts';
import { type Job, mapTacticToTeam, type One, ours, STYLES } from '../src/finder-match.ts';
import { check, type Clock, find, type Hand } from '../src/finder-run.ts';
import { type Found, fileOf, lineOf, SAYS, type Sum, type Winner } from '../src/finder-search.ts';
import { instructionsOf, numbers, plainly, share, signed } from '../src/finder-words.ts';
import {
  addRun, emptyDB, type FinderDB, getBridge, loadDatabase, newId, saveDatabase,
  type StoredRun, type StoredTeam, type StoredTactic, upsertTactic, upsertTeam,
} from './store.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const button = (cls: string, text: string, onclick: () => void): HTMLButtonElement => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = cls; b.textContent = text; b.onclick = onclick;
  return b;
};
const option = (value: string, text: string): HTMLOptionElement => {
  const o = document.createElement('option');
  o.value = value; o.textContent = text;
  return o;
};
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const styleLabel = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const dayDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
const foundDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'tactic';
const tacticFilename = (name: string) => `${slug(name)}.tactic.json`;
const prettyShape = (s: string): string => { if (!s || s === '?') return s || '?'; try { return shapeName(s); } catch { return s; } };
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 3).map((w) => w[0]!.toUpperCase()).join('') || '?';

const code = URL.createObjectURL(new Blob([$('worker').textContent!], { type: 'text/javascript' }));
const bridge = getBridge();

/* ---- Colours: copy the game's rules so the finder wears the club's shirt ---- */
type RGB = [number, number, number];
const rgb = (hex: string): RGB => { const v = parseInt(hex.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
const hexOf = (c: RGB): string => '#' + c.map((q) => Math.max(0, Math.min(255, Math.round(q))).toString(16).padStart(2, '0')).join('');
const linear = (v: number) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lightness = (c: string): number => { const [r, g, b] = rgb(c).map(linear) as RGB; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string): number => { const x = lightness(a), y = lightness(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mainOf = ([a, b]: readonly [string, string]): string => (lightness(a) > 0.75 && contrast(b, '#fffdf8') > 1.6 ? b : a);
function deepOf(colours: readonly [string, string]): string {
  let c = mainOf(colours);
  for (let i = 0; i < 20 && contrast(c, '#ffffff') < 4.8; i++) c = hexOf(rgb(c).map((v) => v * 0.9) as RGB);
  return c;
}
const textOn = (c: string): string => (contrast(c, '#ffffff') >= 4.5 ? '#ffffff' : '#1b1922');
const dim = (c: string, k: number): string => hexOf(rgb(c).map((v) => v * k) as RGB);
const DEFAULT_CLUB = ['#1e5b3c', '#143f29'] as const;
const clubOf = (name: string | undefined) => (name ? CLUBS.find((c) => c.name.toLowerCase() === name.trim().toLowerCase()) : undefined);
function paint(name: string | undefined) {
  const c = clubOf(name), root = document.documentElement.style;
  const main = c ? deepOf(c.colours) : DEFAULT_CLUB[0];
  root.setProperty('--club', main);
  root.setProperty('--club-deep', c ? dim(main, 0.74) : DEFAULT_CLUB[1]);
}

/* ---- State ---- */
const LAST_TEAM_KEY = 'bl-tactic-finder-last-team';
let db: FinderDB = emptyDB();
let currentView = 'home';
let selectedTacticId: string | undefined;
let clock: Clock | undefined;
let busy = false;
let currentTeam: ImportedTeam | undefined;
let currentStoredTeamId: string | undefined;
let testTeamId = '';
let lastUsedClub: string | undefined;
let toastTimer: number | undefined;

const lockShapeSel = $<HTMLSelectElement>('lockShape');
const lockStyleSel = $<HTMLSelectElement>('lockStyle');
const teamGapSel = $<HTMLSelectElement>('teamGap');
const testTeamSel = $<HTMLSelectElement>('testTeamSel');

for (const s of READY_MADE) lockShapeSel.append(option(s, `Lock ${s}`));
for (const s of STYLES) lockStyleSel.append(option(s, `Lock ${styleLabel(s)}`));

function toast(text: string) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { t.hidden = true; }, 2600);
}
const clearWrong = () => { $('wrong').hidden = true; };
const wrong = (text: string) => { $('wrong').textContent = text; $('wrong').hidden = false; };

/* ---- Saved teams and the backdrop ---- */
function parseTeam(st: StoredTeam | undefined): ImportedTeam | undefined {
  if (!st) return undefined;
  try { return parseTeamExport(st.rawExport); } catch { return undefined; }
}
function backdropTeam(): StoredTeam | undefined {
  return (lastUsedClub && db.teams.find((t) => t.club.toLowerCase() === lastUsedClub!.toLowerCase())) || db.teams[0];
}
function paintBackdrop() {
  const t = backdropTeam();
  paint(t?.club);
  const mark = t ? clubOf(t.club) : undefined;
  if (mark) document.documentElement.style.setProperty('--club-mark', mainOf(mark.colours));
}
function rememberTeam(club: string) {
  lastUsedClub = club;
  try { localStorage.setItem(LAST_TEAM_KEY, club); } catch { /* ignore */ }
  paintBackdrop();
}

/* ---- Workers ---- */
const cores = Math.max(1, (navigator.hardwareConcurrency || 4) - 1);
function crew(): { hands: Hand[]; stop: () => void } {
  const men = Array.from({ length: cores }, () => new Worker(code));
  return {
    stop: () => men.forEach((w) => w.terminate()),
    hands: men.map((w): Hand => (job: Job) => new Promise((yes, no) => {
      w.onmessage = ({ data }: { data: { ok?: One[]; wrong?: string } }) => (data.wrong ? no(new Error(data.wrong)) : yes(data.ok));
      w.onerror = (e) => no(new Error(e.message));
      w.postMessage(job);
    })),
  };
}

function setBusy(on: boolean) {
  busy = on;
  $('runView').hidden = !on;
  document.body.style.overflow = on ? 'hidden' : '';
  for (const id of ['startTeamBtn', 'startGenBtn', 'pickTactic', 'pickExport', 'parseBtn', 'testPlanA', 'addTeamBtn', 'addFirstTeamBtn', 'exportDbBtn', 'importDbBtn', 'importTacticBtn', 'removeTeamBtn', 'clearHistoryBtn']) {
    const b = document.getElementById(id) as HTMLButtonElement | null;
    if (b) b.disabled = on;
  }
  if (!on) {
    $<HTMLButtonElement>('startTeamBtn').disabled = !currentTeam;
    $<HTMLButtonElement>('testPlanA').disabled = !currentTeam?.planA;
  }
}
const bar = (part: number) => {
  const pct = Math.round(Math.max(0, Math.min(1, part)) * 100);
  $('bar').style.width = `${pct}%`;
  $('progress').setAttribute('aria-valuenow', String(pct));
};

/* ---- Persistence ---- */
async function persistDB(next: FinderDB) {
  db = next;
  await saveDatabase(db);
  paintBackdrop();
  renderMenu();
  renderTestTeams();
}

async function saveJson(filename: string, text: string) {
  if (bridge.saveFile) {
    if (await bridge.saveFile(filename, text)) toast(`Saved ${filename}.`);
    return;
  }
  const a = el('a') as HTMLAnchorElement;
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(`Saved ${filename}.`);
}

async function copyText(text: string, ok = 'Copied tactic.') {
  try {
    await navigator.clipboard.writeText(text);
    toast(ok);
    return;
  } catch { /* fall through to the old trick for file:// pages */ }
  const ta = el('textarea') as HTMLTextAreaElement;
  ta.value = text;
  ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.append(ta);
  ta.select();
  try { document.execCommand('copy'); toast(ok); }
  catch { toast('Could not copy. Use Save file instead.'); }
  ta.remove();
}

/* ---- Main menu ---- */
function runWhat(r: StoredRun) {
  return r.mode === 'team' ? `Team${r.club ? ` · ${r.club}` : ''}` : r.mode === 'test' ? 'Test' : 'Search';
}
function renderMenu() {
  const bits: string[] = [];
  if (db.teams.length) bits.push(plural(db.teams.length, 'team', 'teams'));
  if (db.tactics.length) bits.push(plural(db.tactics.length, 'tactic', 'tactics'));
  if (db.runs.length) bits.push(plural(db.runs.length, 'run', 'runs'));
  $('menuStatus').textContent = bits.length ? bits.join(' · ') : 'No saved teams or tactics yet.';
  const recent = db.runs.slice(0, 3);
  $('menuRecent').hidden = recent.length === 0;
  const list = $('recentList');
  list.replaceChildren();
  for (const r of recent) {
    const li = el('li');
    li.append(
      el('span', 'r-date', dayDate(r.createdAt)),
      el('span', 'r-what', runWhat(r)),
      el('span', 'r-best', r.bestName),
      el('span', 'r-pts', `${r.bestPoints.toFixed(2)} pts`),
    );
    list.append(li);
  }
}

/* ---- Navigation ---- */
function navigate(view: string) {
  currentView = view;
  const isHome = view === 'home';
  $('menuView').hidden = !isHome;
  $('appView').hidden = isHome;
  clearWrong();
  if (isHome) { renderMenu(); return; }
  for (const v of document.querySelectorAll<HTMLElement>('.view')) v.hidden = v.dataset.view !== view;
  $('hdrTeam').textContent = currentTeam?.club ?? '';
  if (view === 'team') showTeamList();
  if (view === 'test') renderTestTeams();
  if (view === 'library') renderLibrary();
  if (view === 'history') renderHistory();
}

for (const b of document.querySelectorAll<HTMLButtonElement>('[data-goto]')) b.onclick = () => navigate(b.dataset.goto!);
$('backToMenu').onclick = () => navigate('home');
$('allRunsBtn').onclick = () => navigate('history');
$('resultsMenuBtn').onclick = () => navigate('home');
$('resultsLibraryBtn').onclick = () => { selectedTacticId = undefined; navigate('library'); };

addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !busy && currentView !== 'home') { navigate('home'); return; }
  if (currentView !== 'home' || busy) return;
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const btns = Array.from(document.querySelectorAll<HTMLButtonElement>('#menuView nav button'));
  const at = btns.indexOf(document.activeElement as HTMLButtonElement);
  e.preventDefault();
  btns[at < 0 ? 0 : (at + (e.key === 'ArrowDown' ? 1 : btns.length - 1)) % btns.length]?.focus();
});

bridge.onNavigate?.((v) => { if (!busy) navigate(v); });
bridge.onAction?.((a) => {
  if (busy) return;
  if (a === 'import-team') { navigate('team'); openAddPanel(); $('exportFile').click(); }
  if (a === 'test-tactic') { navigate('test'); $('tacticFile').click(); }
  if (a === 'export-db') void exportBackup();
});

/* ---- My Team ---- */
function openAddPanel() {
  clearWrong();
  $('teamAddPanel').hidden = false;
  $('teamsList').hidden = true;
  $('teamsEmpty').hidden = true;
  $('exportHint').textContent = 'Nothing loaded yet';
  $<HTMLTextAreaElement>('exportText').value = '';
  $<HTMLTextAreaElement>('exportText').focus();
}
function closeAddPanel() {
  $('teamAddPanel').hidden = true;
  clearWrong();
  renderTeamList();
}
function renderTeamList() {
  const list = $('teamsList');
  list.replaceChildren();
  const has = db.teams.length > 0;
  list.hidden = !has;
  $('teamsEmpty').hidden = has;
  for (const st of db.teams) {
    const b = el('button', 'team-row') as HTMLButtonElement;
    b.type = 'button';
    const mark = el('span', 'team-mark');
    const c = clubOf(st.club), cc = c ? mainOf(c.colours) : DEFAULT_CLUB[0];
    mark.style.setProperty('--cc', cc);
    mark.style.color = textOn(cc);
    mark.textContent = c?.short ?? initials(st.club);
    const mid = el('span');
    mid.append(el('b', '', st.club), el('small', '', `${st.levelLabel} · ${plural(st.playerCount, 'player', 'players')}`));
    b.append(mark, mid, el('span', 'team-go', 'Open →'));
    b.onclick = () => showTeamView(st);
    list.append(b);
  }
}
function showTeamList() {
  $('teamDetailView').hidden = true;
  $('teamListView').hidden = false;
  $('teamAddPanel').hidden = true;
  clearWrong();
  renderTeamList();
}
function syncLockShape(t: ImportedTeam) {
  lockShapeSel.value = '';
  const cur = lockShapeSel.querySelector<HTMLOptionElement>('option[value="__current__"]');
  if (!cur) return;
  const candidate = t.planAShape && (READY_MADE as readonly string[]).includes(t.planAShape) ? t.planAShape : undefined;
  if (candidate) {
    cur.hidden = false;
    cur.textContent = `Lock current (${candidate})`;
    cur.dataset.shape = candidate;
  } else {
    cur.hidden = true;
    delete cur.dataset.shape;
  }
}
function renderSquad(t: ImportedTeam) {
  $('squadCount').textContent = plural(t.players.length, 'player', 'players');
  const body = $('squadBody');
  body.replaceChildren();
  const sorted = t.players.slice().sort((a, b) => b.player.ability - a.player.ability);
  for (const p of sorted) {
    const tr = el('tr');
    const name = el('td');
    name.append(p.player.name);
    if (p.estimated) name.append(el('span', 'soft', ' · est.'));
    const also = Object.keys(p.player.learned).filter((k) => k !== p.player.position).join(', ') || '—';
    tr.append(
      el('td', 'soft', String(p.player.number)),
      name,
      el('td', '', p.player.position),
      el('td', 'soft', also),
      el('td', 'soft', p.levelLabel),
      el('td', '', p.player.ability.toFixed(1)),
      el('td', 'soft', p.player.style ? styleLabel(p.player.style) : '—'),
    );
    body.append(tr);
  }
}
function showTeamView(st: StoredTeam, parsed?: ImportedTeam) {
  const t = parsed ?? parseTeam(st);
  if (!t) { wrong(`Could not read the saved export for ${st.club}.`); return; }
  clearWrong();
  currentTeam = t;
  currentStoredTeamId = st.id;
  testTeamId = st.id;
  rememberTeam(st.club);
  $('teamListView').hidden = true;
  $('teamDetailView').hidden = false;
  $('hdrTeam').textContent = t.club;
  $('clubName').textContent = t.club;
  $('clubMeta').textContent = `Avg XI ${t.strength.toFixed(1)} · ${plural(t.players.length, 'player', 'players')}`;
  $('factLevel').textContent = t.levelLabel;
  $('factShape').textContent = t.planAShape ?? t.shapeText;
  $('factStyle').textContent = styleLabel(t.style);
  $('factSquad').textContent = plural(t.players.length, 'player', 'players') + (t.estimatedCount ? ` (${t.estimatedCount} estimated)` : '');
  syncLockShape(t);
  lockStyleSel.value = '';
  teamGapSel.value = '0';
  $('testPlanA').hidden = !t.planA;
  $<HTMLButtonElement>('startTeamBtn').disabled = busy || !currentTeam;
  renderSquad(t);
  renderTestTeams();
}

async function loadExportText(raw: string) {
  clearWrong();
  if (!raw.trim()) { wrong('Paste a team export first.'); return; }
  try {
    const parsed = parseTeamExport(raw);
    const existing = db.teams.find((t) => t.club.toLowerCase() === parsed.club.toLowerCase());
    const stored: StoredTeam = {
      id: existing?.id ?? newId('team'),
      club: parsed.club,
      levelLabel: parsed.levelLabel,
      strength: parsed.strength,
      playerCount: parsed.players.length,
      updatedAt: new Date().toISOString(),
      rawExport: raw,
    };
    await persistDB(upsertTeam(db, stored));
    $<HTMLTextAreaElement>('exportText').value = '';
    $('exportHint').textContent = `Loaded ${parsed.club} (${plural(parsed.players.length, 'player', 'players')})`;
    showTeamView(stored, parsed);
    toast(`Saved ${parsed.club}.`);
  } catch (e) {
    wrong(`Could not read team export: ${(e as Error).message}`);
  }
}

async function removeTeam(st: StoredTeam) {
  if (!confirm(`Remove ${st.club} from your saved teams?`)) return;
  if (currentStoredTeamId === st.id) {
    currentStoredTeamId = undefined;
    currentTeam = undefined;
    $('hdrTeam').textContent = '';
  }
  if (testTeamId === st.id) testTeamId = '';
  if (lastUsedClub && lastUsedClub.toLowerCase() === st.club.toLowerCase()) {
    lastUsedClub = undefined;
    try { localStorage.removeItem(LAST_TEAM_KEY); } catch { /* ignore */ }
  }
  await persistDB({ ...db, teams: db.teams.filter((t) => t.id !== st.id) });
  showTeamList();
  toast(`${st.club} removed.`);
}

$('addTeamBtn').onclick = openAddPanel;
$('addFirstTeamBtn').onclick = openAddPanel;
$('cancelAddBtn').onclick = closeAddPanel;
$('parseBtn').onclick = () => void loadExportText($<HTMLTextAreaElement>('exportText').value);
$('pickExport').onclick = () => $('exportFile').click();
$<HTMLInputElement>('exportFile').onchange = async (e) => {
  const input = e.target as HTMLInputElement, f = input.files?.[0];
  input.value = '';
  if (!f) return;
  const text = await f.text();
  $<HTMLTextAreaElement>('exportText').value = text;
  await loadExportText(text);
};
$('backToTeams').onclick = showTeamList;
$('removeTeamBtn').onclick = () => {
  const st = db.teams.find((t) => t.id === currentStoredTeamId);
  if (st) void removeTeam(st);
};
$('startTeamBtn').onclick = () => {
  if (!currentTeam) return;
  const gap = Number(teamGapSel.value || 0);
  const rawShape = lockShapeSel.value;
  const lockShape = rawShape === '__current__'
    ? lockShapeSel.querySelector<HTMLOptionElement>('option[value="__current__"]')?.dataset.shape
    : (rawShape || undefined);
  const lockStyle = lockStyleSel.value || undefined;
  void runSearch(Number($<HTMLSelectElement>('teamMinutes').value), currentTeam, gap, lockShape, lockStyle);
};
$('testPlanA').onclick = () => { if (currentTeam?.planA) void runTest(`${currentTeam.club} Plan A`, currentTeam.planA); };

const drop = $('exportDrop');
drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
drop.ondragleave = () => drop.classList.remove('over');
drop.ondrop = async (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  const f = e.dataTransfer?.files?.[0];
  if (!f) return;
  const text = await f.text();
  if (f.name.toLowerCase().endsWith('.json')) { navigate('test'); void runTest(f.name, text); return; }
  $<HTMLTextAreaElement>('exportText').value = text;
  await loadExportText(text);
};

/* ---- General Search & Test a tactic ---- */
$('startGenBtn').onclick = () => void runSearch(Number($<HTMLSelectElement>('genMinutes').value), undefined, Number($<HTMLSelectElement>('gap').value || 0));
$('pickTactic').onclick = () => $('tacticFile').click();
$<HTMLInputElement>('tacticFile').onchange = async (e) => {
  const input = e.target as HTMLInputElement, f = input.files?.[0];
  input.value = '';
  if (f) void runTest(f.name, await f.text());
};
function updateTestContext() {
  const st = db.teams.find((t) => t.id === testTeamId);
  const t = parseTeam(st);
  $('testUsing').textContent = t
    ? `Will play with ${t.club} (strength ${t.strength.toFixed(1)}) against managers of equal strength.`
    : 'Will play with an average team. Save a team under Team to use yours.';
}
function renderTestTeams() {
  if (!db.teams.some((t) => t.id === testTeamId)) testTeamId = '';
  testTeamSel.replaceChildren(option('', 'Average team'));
  for (const st of db.teams) testTeamSel.append(option(st.id, st.club));
  testTeamSel.value = testTeamId;
  updateTestContext();
}
testTeamSel.onchange = () => { testTeamId = testTeamSel.value; updateTestContext(); };

/* ---- Result building blocks ---- */
function figureTiles(rows: readonly (readonly [string, string, string])[]): HTMLElement {
  const d = el('dl', 'figures');
  for (const [k, v, m] of rows) {
    const b = el('div');
    b.append(el('dt', '', k));
    const dd = el('dd', '', v);
    if (m) dd.append(' ', el('small', '', m));
    b.append(dd);
    d.append(b);
  }
  return d;
}
function figures(s: Sum): HTMLElement {
  const x = numbers(s);
  return figureTiles([
    ['Points a match', x.points.toFixed(2), `±${(1.96 * x.pointsSe).toFixed(2)}`],
    ['Over 38 matches', String(x.season), 'pts'],
    ['Won / Drew / Lost', `${share(s, 'w')} ${share(s, 'd')} ${share(s, 'l')}`, ''],
    ['Goals', `${x.scored.toFixed(2)} : ${x.conceded.toFixed(2)}`, ''],
    ['Chances (xG)', `${x.made.toFixed(2)} : ${x.allowed.toFixed(2)}`, ''],
    ['Energy left', x.energy.toFixed(0), 'of 100'],
  ]);
}
function storedFigures(t: StoredTactic): HTMLElement {
  return figureTiles([
    ['Points a match', t.points.toFixed(2), `±${(1.96 * t.pointsSe).toFixed(2)}`],
    ['Over 38 matches', String(t.season), 'pts'],
    ['Won / Drew / Lost', `${t.wPct}% ${t.dPct}% ${t.lPct}%`, ''],
    ['Goals', `${t.gf.toFixed(2)} : ${t.ga.toFixed(2)}`, ''],
    ['Chances (xG)', `${t.xf.toFixed(2)} : ${t.xa.toFixed(2)}`, ''],
    ['Energy left', t.energy.toFixed(0), 'of 100'],
  ]);
}
function bars(rows: { name: string; v: number; se?: number }[]): HTMLElement {
  const most = Math.max(0.3, ...rows.map((r) => Math.abs(r.v))), t = el('table', 'bars');
  for (const r of rows) {
    const tr = el('tr'), cell = el('td', 'track'), b = el('i', r.v < 0 ? 'minus' : 'plus');
    b.style.width = `${(50 * Math.abs(r.v)) / most}%`;
    cell.append(b);
    tr.append(el('th', '', r.name), cell, el('td', 'n', signed(r.v)), el('td', 'n soft', r.se === undefined ? '' : `±${(1.96 * r.se).toFixed(2)}`));
    t.append(tr);
  }
  return t;
}
const stylesFromSum = (s: Sum) => STYLES.map((k, i) => ({ name: styleLabel(k), v: s.by[i]![1] / Math.max(1, s.by[i]![0]) }));
const badge = (v: string) => {
  const b = el('span', 'badge', v);
  b.dataset.v = v.split(',')[0]!;
  return b;
};
const worthText = (worth: number, se: number) => `${worth < 0 ? 'Like having players' : 'Worth as much as players'} ${Math.abs(worth).toFixed(1)} rating points ${worth < 0 ? 'worse' : 'better'} (±${(1.96 * se).toFixed(1)})`;
function xiList(slots: NonNullable<StoredTactic['mappedXI']>): HTMLElement {
  const ol = el('ol', 'xi');
  for (const m of slots) {
    const li = el('li');
    const nm = el('b');
    nm.append(m.name);
    if (m.estimated) nm.append(el('span', 'soft', ' · est.'));
    li.append(nm, el('span', '', `${m.posIn} ${m.roleIn}`), el('span', '', `→ ${m.posOut} ${m.roleOut}`));
    ol.append(li);
  }
  return ol;
}
function slotList(players: Winner['file']['players']): HTMLElement {
  const ol = el('ol', 'xi plain');
  for (const p of players) {
    const li = el('li');
    li.append(el('span', '', lineOf(p)));
    ol.append(li);
  }
  return ol;
}
/* ---- the pitch: the shape and the men in it, as on the game's tactics board ---- */
type PitchPhase = 'base' | 'with' | 'without';
interface TacticRole { position?: string; role?: string; duty?: number }
interface TacticPlayerLike { slot: number; withBall?: TacticRole; withoutBall?: TacticRole }
interface TacticLook { shape: Record<PitchPhase, string>; players: TacticPlayerLike[] }
interface PitchMark {
  left: number; top: number; dot: string; label: string; generic: boolean;
  title: string; est: boolean; inLine: string; outLine: string; aria: string;
}
type MappedSlot = NonNullable<StoredTactic['mappedXI']>[number];
const PHASE_ORDER: PitchPhase[] = ['base', 'with', 'without'];

function tacticLook(json: string): TacticLook | undefined {
  let f: unknown;
  try { f = JSON.parse(json); } catch { return undefined; }
  if (!f || typeof f !== 'object') return undefined;
  const src = f as { shape?: unknown; players?: unknown };
  const sh = src.shape && typeof src.shape === 'object' ? src.shape as Record<string, unknown> : {};
  const ok = (s: unknown): s is string => { if (typeof s !== 'string' || !s) return false; try { placesOf(s); return true; } catch { return false; } };
  const withBall = ok(sh.withBall) ? sh.withBall : undefined, withoutBall = ok(sh.withoutBall) ? sh.withoutBall : undefined;
  const base = ok(sh.base) ? sh.base : withBall ?? withoutBall;
  if (!base) return undefined;
  const players = (Array.isArray(src.players) ? src.players : []).filter((p): p is TacticPlayerLike => !!p && typeof p === 'object' && typeof (p as TacticPlayerLike).slot === 'number');
  return { shape: { base, with: withBall ?? base, without: withoutBall ?? base }, players };
}

function shortNames(names: string[]): (name: string) => string {
  const seen = new Map<string, number>(), last = (n: string) => n.trim().split(/\s+/).slice(1).join(' ') || n.trim();
  for (const n of names) seen.set(last(n), (seen.get(last(n)) ?? 0) + 1);
  return (n) => { const l = last(n); return (seen.get(l) ?? 0) > 1 ? `${n.trim()[0] ?? ''}. ${l}` : l; };
}

function pitchCard(json: string, mapped?: StoredTactic['mappedXI']): HTMLElement | undefined {
  const look = tacticLook(json);
  if (!look) return undefined;
  const fileAt = new Map<number, TacticPlayerLike>();
  for (const p of look.players) fileAt.set(p.slot, p);
  const mineAt = new Map<number, MappedSlot>();
  for (const m of mapped ?? []) mineAt.set(m.slot, m);
  const short = shortNames((mapped ?? []).map((m) => m.name));
  const shapes = look.shape;
  const layouts: Record<PitchPhase, { places: ReturnType<typeof placesOf>; slots: ReturnType<typeof slotsOf> }> = {
    base: { places: placesOf(shapes.base), slots: slotsOf(shapes.base) },
    with: { places: placesOf(shapes.with), slots: slotsOf(shapes.with) },
    without: { places: placesOf(shapes.without), slots: slotsOf(shapes.without) },
  };
  const roleLine = (pos: string, role: string, duty?: number) => [pos, role].filter(Boolean).join(' · ') + (duty ? (duty > 0 ? ' · attack' : ' · defend') : '');
  const marksFor = (phase: PitchPhase): PitchMark[] => {
    const lay = layouts[phase], out: PitchMark[] = [];
    for (let slot = 0; slot <= 10; slot++) {
      const place = lay.places[slot];
      if (!place) continue;
      const m = mineAt.get(slot), fp = fileAt.get(slot);
      const posBase = layouts.base.slots[slot] ?? '', wb = fp?.withBall, wo = fp?.withoutBall;
      const posIn = wb?.position || layouts.with.slots[slot] || posBase, roleIn = wb?.role || m?.roleIn || '';
      const posOut = wo?.position || layouts.without.slots[slot] || posBase, roleOut = wo?.role || m?.roleOut || '';
      const inLine = roleLine(posIn, roleIn, wb?.duty) || posIn, outLine = roleLine(posOut, roleOut, wo?.duty) || posOut;
      const curPos = phase === 'without' ? posOut : phase === 'with' ? posIn : posBase;
      const curRole = phase === 'without' ? roleOut : roleIn;
      const title = m ? m.name : ([curPos, curRole].filter(Boolean).join(' · ') || 'Player');
      out.push({
        left: Math.round((6 + place[2] * 88) * 100) / 100,
        top: Math.round((6 + (1 - place[1]) * 86) * 100) / 100,
        dot: m ? String(m.number) : (curPos || '–'),
        label: m ? short(m.name) : curRole,
        generic: !m, title, est: !!m?.estimated, inLine, outLine,
        aria: `${title}. With the ball: ${inLine || '—'}. Without the ball: ${outLine || '—'}.`,
      });
    }
    return out;
  };
  const tables: Record<PitchPhase, PitchMark[]> = { base: marksFor('base'), with: marksFor('with'), without: marksFor('without') };
  const rows = tables.base.map((_, i) => ({ base: tables.base[i]!, with: tables.with[i]!, without: tables.without[i]! }));

  const wrap = el('div', 'pitch-card');
  const head = el('div', 'pitch-head'), titleBox = el('div'), shapeEl = el('p', 'pitch-shape', prettyShape(shapes.base));
  titleBox.append(el('h3', '', 'Shape'), shapeEl);
  const tabs = el('div', 'pitch-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Moment');
  head.append(titleBox, tabs);
  wrap.append(head);

  const pitch = el('div', 'pitch'), turf = el('div', 'turf');
  turf.innerHTML = '<svg viewBox="0 0 68 100" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="1.5"><path vector-effect="non-scaling-stroke" d="M2 2H66V98H2ZM2 50H66M14 2V16H54V2M14 98V84H54V98M25 2V7.5H43V2M25 98V92.5H43V98"/><ellipse vector-effect="non-scaling-stroke" cx="34" cy="50" rx="9.5" ry="9"/></g><g fill="#fff" fill-opacity=".5"><circle cx="34" cy="12" r=".7"/><circle cx="34" cy="88" r=".7"/></g></svg>';
  const pop = el('div', 'pm-pop');
  pop.hidden = true;
  pop.setAttribute('role', 'tooltip');
  pitch.append(turf);

  let phase: PitchPhase = 'base', shown: number | undefined, pinned: number | undefined, outside: ((e: Event) => void) | undefined;
  const buttons: HTMLButtonElement[] = [];
  const clearOutside = () => { if (outside) { document.removeEventListener('pointerdown', outside, true); outside = undefined; } };
  function hide() {
    pinned = undefined; shown = undefined; clearOutside();
    pop.hidden = true;
    for (const b of buttons) b.classList.remove('on');
  }
  function show(i: number, pin: boolean) {
    if (shown !== undefined && shown !== i) buttons[shown]?.classList.remove('on');
    shown = i;
    const b = buttons[i]!, d = rows[i]![phase];
    b.classList.add('on');
    pop.replaceChildren();
    const ph = el('div', 'pm-pop-head');
    ph.append(el('b', '', d.title));
    if (d.est) ph.append(el('span', 'pm-est', 'estimated'));
    pop.append(ph);
    const row = (k: string, v: string) => { const r = el('div', 'pm-pop-row'); r.append(el('i', '', k), el('span', '', v || '—')); pop.append(r); };
    row('With ball', d.inLine);
    row('Without ball', d.outLine);
    pop.hidden = false;
    const W = pitch.clientWidth, H = pitch.clientHeight, pw = pop.offsetWidth, ph2 = pop.offsetHeight;
    const cx = (d.left / 100) * W, cy = (d.top / 100) * H, bh = b.offsetHeight || 44;
    let top = cy - bh / 2 - ph2 - 8;
    if (top < 4) top = cy + bh / 2 + 8;
    top = Math.max(4, Math.min(H - ph2 - 4, top));
    const left = Math.max(4, Math.min(W - pw - 4, cx - pw / 2));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
    if (pin) {
      pinned = i;
      clearOutside();
      outside = (e: Event) => { if (!pitch.contains(e.target as Node)) hide(); };
      document.addEventListener('pointerdown', outside, true);
    }
  }
  const paint = (i: number) => {
    const m = rows[i]![phase], b = buttons[i]!;
    b.style.left = `${m.left}%`;
    b.style.top = `${m.top}%`;
    b.classList.toggle('gen', m.generic);
    const dot = b.firstElementChild as HTMLElement, nm = b.lastElementChild as HTMLElement;
    dot.textContent = m.dot;
    nm.textContent = m.label;
    nm.hidden = !m.label;
    b.setAttribute('aria-label', m.aria);
  };
  rows.forEach((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pm';
    b.append(el('span', 'pm-dot'), el('span', 'pm-nm'));
    b.addEventListener('mouseenter', () => { if (pinned === undefined) show(i, false); });
    b.addEventListener('mouseleave', () => { if (pinned === undefined) hide(); });
    b.addEventListener('focus', () => { if (pinned === undefined) show(i, false); });
    b.addEventListener('blur', () => { if (pinned === undefined) hide(); });
    b.addEventListener('click', (e) => { e.stopPropagation(); if (pinned === i) hide(); else show(i, true); });
    buttons.push(b);
    pitch.append(b);
  });
  pitch.append(pop);
  pitch.addEventListener('keydown', (e) => { if (e.key === 'Escape' && shown !== undefined) { e.stopPropagation(); hide(); } });

  const tabButtons: HTMLButtonElement[] = [];
  const setPhase = (next: PitchPhase) => {
    phase = next;
    hide();
    tabButtons.forEach((tb, k) => { const on = PHASE_ORDER[k] === next; tb.setAttribute('aria-selected', String(on)); tb.tabIndex = on ? 0 : -1; });
    shapeEl.textContent = prettyShape(shapes[next]);
    rows.forEach((_, i) => paint(i));
  };
  for (const [ph, label] of [['base', 'Base'], ['with', 'With ball'], ['without', 'Without ball']] as const) {
    const tb = document.createElement('button');
    tb.type = 'button';
    tb.textContent = label;
    tb.setAttribute('role', 'tab');
    tb.setAttribute('aria-selected', 'false');
    tb.tabIndex = -1;
    tb.addEventListener('click', () => setPhase(ph));
    tabButtons.push(tb);
    tabs.append(tb);
  }
  tabs.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const at = PHASE_ORDER.indexOf(phase), next = PHASE_ORDER[(at + (e.key === 'ArrowRight' ? 1 : PHASE_ORDER.length - 1)) % PHASE_ORDER.length]!;
    setPhase(next);
    tabButtons[PHASE_ORDER.indexOf(next)]?.focus();
  });
  wrap.append(pitch, el('p', 'pitch-hint', 'Hover or tap a player to see the role.'));
  setPhase('base');
  return wrap;
}

function chipsOf(items: string[]): HTMLElement {
  const c = el('div', 'chips');
  for (const s of items) c.append(el('span', 'chip', s));
  return c;
}

function buildStored(name: string, jsonText: string, sum: Sum, worth: number, worthSe: number, verdict: string, source: StoredTactic['source'], team?: ImportedTeam, instructions: string[] = []): StoredTactic {
  const x = numbers(sum);
  let shapeWith = '?', shapeWithout = '?', style = '?';
  try {
    const p = JSON.parse(jsonText) as { shape?: { withBall?: string; withoutBall?: string }; style?: string };
    shapeWith = prettyShape(p.shape?.withBall ?? '?');
    shapeWithout = prettyShape(p.shape?.withoutBall ?? '?');
    style = p.style ?? '?';
  } catch { /* ignore */ }
  let mappedXI: StoredTactic['mappedXI'];
  if (team) { try { mappedXI = mapTacticToTeam(jsonText, team); } catch { /* ignore */ } }
  return {
    id: newId('tac'),
    name,
    ...(team ? { club: team.club } : {}),
    createdAt: new Date().toISOString(),
    source, verdict, worth, worthSe,
    points: x.points, pointsSe: x.pointsSe, season: x.season,
    wPct: Math.round((100 * sum.w) / Math.max(1, sum.n)),
    dPct: Math.round((100 * sum.d) / Math.max(1, sum.n)),
    lPct: Math.round((100 * sum.l) / Math.max(1, sum.n)),
    gf: x.scored, ga: x.conceded, xf: x.made, xa: x.allowed, energy: x.energy, matches: sum.n,
    shapeWith, shapeWithout, style, instructions,
    byStyle: STYLES.map((k, i) => ({ style: k, diff: sum.by[i]![1] / Math.max(1, sum.by[i]![0]) })),
    ...(mappedXI ? { mappedXI } : {}),
    json: jsonText,
  };
}

/* ---- Runs: one calm screen while the computer works ---- */
function showRun(kicker: string, title: string, canFinish: boolean) {
  clearWrong();
  setBusy(true);
  $('runKicker').textContent = kicker;
  $('runTitle').textContent = title;
  $('phase').textContent = '';
  $('count').textContent = '';
  $('best').textContent = '';
  $('finish').hidden = !canFinish;
  bar(0);
}
$('finish').onclick = () => {
  if (clock) clock.finish = true;
  $('finish').hidden = true;
};

function testTeam(): ImportedTeam | undefined {
  return parseTeam(db.teams.find((t) => t.id === testTeamId));
}

async function runSearch(minutes: number, team?: ImportedTeam, gapOverride?: number, lockShape?: string, lockStyle?: string) {
  if (busy) return;
  const gap = gapOverride ?? Number($<HTMLSelectElement>('gap').value || 0);
  const lock = lockShape || lockStyle
    ? { ...(lockShape ? { shape: lockShape } : {}), ...(lockStyle ? { style: lockStyle } : {}) }
    : undefined;
  clock = { finish: false };
  showRun('Brothers League · Tactic Finder', team ? `Finding tactics for ${team.club}` : 'Finding tactics', true);
  $('phase').textContent = SAYS.look;
  const men = crew();
  let failure: string | undefined;
  try {
    const found = await find(men.hands, {
      seconds: minutes * 60, gap, seed: 0, rng: createRng(String(Date.now())),
      ...(team ? { team } : {}), ...(lock ? { lock } : {}),
    }, clock, (s, done, gone) => {
      bar(done);
      $('phase').textContent = SAYS[s.phase];
      const left = done > 0.001 ? Math.max(0, (gone / done) * (1 - done)) : minutes * 60;
      $('count').textContent = `${s.matches.toLocaleString('en-GB')} matches · ${s.tactics.toLocaleString('en-GB')} tactics · ${done < 1 ? `${time(left)} left` : 'finishing…'}`;
      const lead = s.leaders(1)[0];
      if (lead) $('best').textContent = `Best so far: ${signed(lead.v)} goals a match`;
      if (done > 0.62) $('finish').hidden = true;
    });
    bar(1);
    $('phase').textContent = SAYS.done;
    await showSearchResults(found, team, lockShape, lockStyle);
  } catch (e) {
    failure = `Something went wrong: ${(e as Error).message}`;
  }
  men.stop();
  clock = undefined;
  setBusy(false);
  if (failure) wrong(failure);
}

interface PickView {
  name: string;
  json: string;
  sum: Sum;
  worth: number;
  worthSe: number;
  verdict: string;
  instructions: string[];
  mapped?: StoredTactic['mappedXI'];
}

function playersOf(json: string): Winner['file']['players'] | undefined {
  try {
    const f = JSON.parse(json) as Winner['file'];
    return Array.isArray(f.players) && f.players.length ? f.players : undefined;
  } catch { return undefined; }
}

function pickHero(p: PickView, kicker: string): HTMLElement {
  const card = el('section', 'hero-result');
  const top = el('div', 'hero-top');
  const left = el('div');
  left.append(el('p', 'kick', kicker), el('h2', '', p.name));
  const marks = el('div', 'hero-badges');
  marks.append(badge(p.verdict));
  left.append(marks);
  const actions = el('div', 'hero-actions');
  actions.append(
    button('go', 'Copy tactic', () => void copyText(p.json)),
    button('bt', 'Save file', () => void saveJson(tacticFilename(p.name), p.json)),
    button('bt', 'Test again', () => { navigate('test'); void runTest(p.name, p.json); }),
  );
  top.append(left, actions);
  card.append(top, el('p', 'worth', `${worthText(p.worth, p.worthSe)} · ${plural(p.sum.n, 'match', 'matches')}`));
  card.append(figures(p.sum));
  const two = el('div', 'two');
  const l = el('div');
  l.append(el('h3', '', 'Goals a match against each style'), bars(stylesFromSum(p.sum)));
  const r = el('div');
  const pitch = pitchCard(p.json, p.mapped);
  if (pitch) r.append(pitch);
  else if (p.mapped?.length) r.append(el('h3', '', 'Starting XI'), xiList(p.mapped));
  else {
    const players = playersOf(p.json);
    if (players) r.append(el('h3', '', 'Players'), slotList(players));
  }
  two.append(l, r);
  card.append(two);
  if (p.instructions.length) {
    const d = el('div', 'detail-block');
    d.append(el('h3', '', 'What suits it'), chipsOf(p.instructions));
    card.append(d);
  }
  return card;
}

function renderSearchResults(f: Found, picks: PickView[], team?: ImportedTeam) {
  $('resultsTitle').textContent = team ? `Tactics for ${team.club}` : 'Search results';
  const metaBits = [`${f.matches.toLocaleString('en-GB')} matches`, `${f.tactics.toLocaleString('en-GB')} tactics`, time(f.seconds)];
  if (picks.length) metaBits.push('Saved to Library');
  $('resultsMeta').textContent = metaBits.join(' · ');
  const body = $('resultsBody');
  body.replaceChildren();
  if (!picks.length || !picks[0]) {
    const card = el('div', 'card');
    card.append(el('p', '', 'No tactic stood out this time. Try a longer run or different choices.'));
    body.append(card);
    return;
  }
  const heroHost = el('div');
  const pickHost = el('div');
  let at = 0;
  const rows: HTMLButtonElement[] = [];
  const drawHero = () => {
    const p = picks[at]!;
    heroHost.replaceChildren(pickHero(p, at === 0 ? 'Top pick' : `Pick ${at + 1}`));
    updateRows();
  };
  const updateRows = () => {
    rows.forEach((b, k) => {
      const i = k + 1, shown = i === at;
      b.textContent = shown ? 'Shown' : 'View';
      b.disabled = shown;
    });
  };
  body.append(heroHost);
  if (picks.length > 1) {
    const also = el('section', 'card');
    also.append(el('h2', 'sub-head', 'Other strong picks'));
    const list = el('div');
    picks.forEach((p, i) => {
      if (i === 0) return;
      const row = el('div', 'also-row');
      const mid = el('div');
      mid.append(el('b', '', p.name), el('small', '', `${p.verdict} · ${plural(p.sum.n, 'match', 'matches')}`));
      const right = el('div', 'also-right');
      right.append(badge(p.verdict), el('span', 'also-pts', `${numbers(p.sum).points.toFixed(2)} pts`));
      const view = button('bt', 'View', () => { at = i; drawHero(); });
      rows.push(view);
      row.append(el('span', 'rank', String(i + 1)), mid, right, view);
      list.append(row);
    });
    also.append(list);
    pickHost.append(also);
    body.append(pickHost);
  }
  drawHero();
  if (f.parts.length) {
    const card = el('section', 'card');
    card.append(
      el('h2', 'sub-head', 'What makes the best one strong'),
      el('p', 'soft small', 'Each line puts one setting back to normal on the same matches. Bars to the right show how much it adds, in goals a match.'),
      bars(f.parts.map((p) => ({ name: plainly(p.what), v: p.loss, se: p.se }))),
    );
    body.append(card);
  }
  if (f.rewards.length) {
    const card = el('section', 'card');
    card.append(
      el('h2', 'sub-head', 'What wins matches and what loses them'),
      el('p', 'soft small', 'Across every tactic tried, compared with normal, in goals a match.'),
      bars(f.rewards.map((r) => ({ name: plainly(r.name), v: r.v, se: r.se }))),
    );
    body.append(card);
  }
}

async function showSearchResults(f: Found, team: ImportedTeam | undefined, lockShape?: string, lockStyle?: string) {
  const picks: PickView[] = [];
  const storedList: StoredTactic[] = [];
  let next = db;
  for (const w of f.winners) {
    const name = (team ? `${team.club} ${w.name}` : w.name).slice(0, 30).trim();
    const notes = `Tactic finder: ${w.verdict}, ${numbers(w.proof).points.toFixed(2)} points a match in ${w.proof.n} matches.`;
    const json = JSON.stringify(JSON.parse(fileOf(w.file, name, notes, lockStyle)), null, 2);
    const instructions = instructionsOf(w.file);
    const stored = buildStored(name, json, w.proof, w.worth, w.worthSe, w.verdict, team ? 'team-search' : 'general-search', team, instructions);
    storedList.push(stored);
    next = upsertTactic(next, stored);
    picks.push({ name, json, sum: w.proof, worth: w.worth, worthSe: w.worthSe, verdict: w.verdict, instructions, mapped: stored.mappedXI });
  }
  const top = f.winners[0], best = storedList[0];
  if (top && best) {
    const run: StoredRun = {
      id: newId('run'), createdAt: new Date().toISOString(), mode: team ? 'team' : 'general',
      ...(team ? { club: team.club } : {}),
      seconds: f.seconds, matches: f.matches, tacticsTested: f.tactics,
      bestName: best.name, bestVerdict: top.verdict, bestPoints: best.points, bestWorth: top.worth,
      ...(lockShape ? { lockShape } : {}), ...(lockStyle ? { lockStyle } : {}),
      tacticIds: storedList.map((s) => s.id),
    };
    next = addRun(next, run);
  }
  await persistDB(next);
  navigate('results');
  renderSearchResults(f, picks, team);
  if (storedList.length) toast(`Saved ${plural(storedList.length, 'tactic', 'tactics')} to Library.`);
}

async function runTest(name: string, text: string, teamOverride?: ImportedTeam) {
  if (busy) return;
  const team = teamOverride ?? testTeam();
  let parsed: { name?: string; shape?: { withBall?: string; withoutBall?: string }; style?: string };
  try {
    ours(createRng('look'), text, team?.level ?? 70, team);
    parsed = JSON.parse(text) as typeof parsed;
  } catch (e) {
    clearWrong();
    wrong(`The game does not accept ${name}: ${(e as Error).message}`);
    return;
  }
  const title = parsed.name || name.replace(/\.tactic\.json$|\.json$/i, '');
  const matches = Number($<HTMLSelectElement>('testCount').value || 600);
  clock = undefined;
  const started = Date.now();
  showRun('Tactic test', `Testing ${title}`, false);
  $('phase').textContent = `Playing ${matches.toLocaleString('en-GB')} matches ${team ? `with ${team.club}` : 'with an average team'}`;
  $('count').textContent = `${matches.toLocaleString('en-GB')} matches`;
  const men = crew();
  let failure: string | undefined;
  try {
    const res = await check(men.hands, text, matches, 0, (part) => {
      bar(part);
      $('count').textContent = `${matches.toLocaleString('en-GB')} matches · ${Math.round(part * 100)}%`;
    }, team);
    if (!res) throw new Error('The game did not accept the tactic.');
    let instructions: string[] = [];
    try { instructions = instructionsOf(parsed as Winner['file']); } catch { /* keep empty */ }
    const stored = buildStored(title, text, res.sum, res.worth, res.worthSe, res.verdict, 'test', team, instructions);
    const run: StoredRun = {
      id: newId('run'), createdAt: new Date().toISOString(), mode: 'test',
      ...(team ? { club: team.club } : {}),
      seconds: (Date.now() - started) / 1000, matches: res.sum.n, tacticsTested: 1,
      bestName: title, bestVerdict: res.verdict, bestPoints: stored.points, bestWorth: res.worth,
      tacticIds: [stored.id],
    };
    await persistDB(addRun(upsertTactic(db, stored), run));
    bar(1);
    navigate('results');
    renderTestResult(stored, res.sum, team, instructions);
    toast(`Saved ${title} to Library.`);
  } catch (e) {
    failure = `Something went wrong: ${(e as Error).message}`;
  }
  men.stop();
  setBusy(false);
  if (failure) wrong(failure);
}

function renderTestResult(stored: StoredTactic, sum: Sum, team: ImportedTeam | undefined, instructions: string[]) {
  $('resultsTitle').textContent = stored.name;
  $('resultsMeta').textContent = `${plural(sum.n, 'match', 'matches')} with ${team ? team.club : 'an average team'} · Saved to Library`;
  const body = $('resultsBody');
  body.replaceChildren();
  body.append(pickHero({
    name: stored.name, json: stored.json, sum, worth: stored.worth, worthSe: stored.worthSe,
    verdict: stored.verdict, instructions, mapped: stored.mappedXI,
  }, 'Test result'));
}

/* ---- Library ---- */
function sourceLabel(t: StoredTactic) {
  if (t.club) return t.club;
  return t.source === 'general-search' ? 'Any team' : t.source === 'imported' ? 'Imported' : 'Tested';
}
function shapeLabel(t: StoredTactic) {
  const a = prettyShape(t.shapeWith), b = prettyShape(t.shapeWithout);
  if (a === b) return a === '?' ? 'Shape unknown' : a;
  return `${a} / ${b}`;
}
function styleText(t: StoredTactic) {
  return t.style && t.style !== '?' ? ` · ${styleLabel(t.style)}` : '';
}
function renderLibrary() {
  const query = $<HTMLInputElement>('libSearch').value.trim().toLowerCase();
  const sort = $<HTMLSelectElement>('libSort').value;
  let list = db.tactics.slice();
  if (query) list = list.filter((t) => `${t.name} ${t.club ?? ''} ${t.shapeWith} ${t.shapeWithout} ${t.style} ${t.verdict}`.toLowerCase().includes(query));
  list.sort((a, b) => sort === 'worth' ? b.worth - a.worth : sort === 'date' ? b.createdAt.localeCompare(a.createdAt) : b.points - a.points);
  if (!list.some((t) => t.id === selectedTacticId)) selectedTacticId = list[0]?.id;
  const all = db.tactics.length;
  $('libLede').textContent = all ? `${plural(all, 'tactic', 'tactics')} saved.` : 'Saved tactics appear here.';
  const empty = $('libEmpty');
  empty.hidden = list.length > 0;
  empty.textContent = all ? 'No tactics match your search.' : 'No saved tactics yet. Find one with Team or Search, or import a tactic file.';
  const host = $('libList');
  const scroll = host.scrollTop;
  host.replaceChildren();
  for (const t of list) {
    const b = el('button', `lib-row${t.id === selectedTacticId ? ' sel' : ''}`) as HTMLButtonElement;
    b.type = 'button';
    const left = el('div');
    left.append(el('b', '', t.name), el('small', '', `${sourceLabel(t)} · ${shapeLabel(t)}${styleText(t)}`));
    const r = el('div', 'r');
    r.append(badge(t.verdict));
    const pts = el('span', 'pts', t.matches ? `${t.points.toFixed(2)} ` : 'Not tested');
    if (t.matches) pts.append(el('small', '', 'pts a match'));
    r.append(pts);
    b.append(left, r);
    b.onclick = () => { selectedTacticId = t.id; renderLibrary(); };
    host.append(b);
  }
  host.scrollTop = scroll;
  renderLibraryDetail();
}

async function deleteTactic(t: StoredTactic) {
  if (!confirm(`Delete "${t.name}" from your Library?`)) return;
  if (selectedTacticId === t.id) selectedTacticId = undefined;
  await persistDB({ ...db, tactics: db.tactics.filter((x) => x.id !== t.id) });
  renderLibrary();
  toast('Tactic deleted.');
}

function renderLibraryDetail() {
  const host = $('libDetail');
  host.replaceChildren();
  const t = db.tactics.find((x) => x.id === selectedTacticId);
  if (!t) return;
  const card = el('section', 'card detail-card');
  const head = el('div', 'detail-head');
  const left = el('div');
  left.append(el('h2', '', t.name));
  const marks = el('div', 'detail-badges');
  marks.append(badge(t.verdict));
  left.append(marks);
  left.append(el('p', 'detail-meta', `${sourceLabel(t)} · ${shapeLabel(t)}${styleText(t)}${t.matches ? ` · ${plural(t.matches, 'match', 'matches')}` : ''}`));
  left.append(el('p', 'detail-meta', `Found ${foundDate(t.createdAt)}`));
  head.append(left);
  card.append(head);
  card.append(t.matches > 0
    ? el('p', 'worth', worthText(t.worth, t.worthSe))
    : el('p', 'worth soft', 'Imported tactic. Re-test it to see how strong it is.'));
  const actions = el('div', 'detail-actions');
  actions.append(
    button('go', 'Copy tactic', () => void copyText(t.json)),
    button('bt', 'Save file', () => void saveJson(tacticFilename(t.name), t.json)),
    button('bt', 'Re-test', () => {
      const match = t.club ? db.teams.find((st) => st.club.toLowerCase() === t.club!.toLowerCase()) : undefined;
      if (match) testTeamId = match.id;
      navigate('test');
      void runTest(t.name, t.json);
    }),
    button('bt-del', 'Delete', () => void deleteTactic(t)),
  );
  card.append(actions);
  if (t.matches > 0) card.append(storedFigures(t));
  const two = el('div', 'two');
  const l = el('div');
  if (t.byStyle.length) l.append(el('h3', '', 'Goals a match against each style'), bars(t.byStyle.map((s) => ({ name: styleLabel(s.style), v: s.diff }))));
  const r = el('div');
  const pitch = pitchCard(t.json, t.mappedXI);
  if (pitch) r.append(pitch);
  else if (t.mappedXI?.length) r.append(el('h3', '', 'Starting XI'), xiList(t.mappedXI));
  else r.append(el('h3', '', 'Shape & style'), el('p', 'soft small', `With the ball: ${prettyShape(t.shapeWith)} · Without it: ${prettyShape(t.shapeWithout)} · Style: ${styleLabel(t.style) || '?'}`));
  two.append(l, r);
  card.append(two);
  if (t.instructions.length) {
    const d = el('div', 'detail-block');
    d.append(el('h3', '', 'What suits it'), chipsOf(t.instructions));
    card.append(d);
  }
  host.append(card);
}

$<HTMLInputElement>('libSearch').addEventListener('input', renderLibrary);
$<HTMLSelectElement>('libSort').addEventListener('change', renderLibrary);
$('importTacticBtn').onclick = () => $('importTacticFile').click();
$<HTMLInputElement>('importTacticFile').onchange = async (e) => {
  const input = e.target as HTMLInputElement, file = input.files?.[0];
  input.value = '';
  if (!file) return;
  clearWrong();
  try {
    const text = await file.text();
    ours(createRng('look'), text, currentTeam?.level ?? 70, currentTeam);
    const parsed = JSON.parse(text) as { name?: string; shape?: { withBall?: string; withoutBall?: string }; style?: string };
    let instructions: string[] = [];
    try { instructions = instructionsOf(parsed as Winner['file']); } catch { /* keep empty */ }
    const name = parsed.name || file.name.replace(/\.tactic\.json$|\.json$/i, '') || 'Imported tactic';
    const stored: StoredTactic = {
      id: newId('tac'), name, createdAt: new Date().toISOString(), source: 'imported', verdict: 'Imported',
      worth: 0, worthSe: 0, points: 0, pointsSe: 0, season: 0, wPct: 0, dPct: 0, lPct: 0,
      gf: 0, ga: 0, xf: 0, xa: 0, energy: 0, matches: 0,
      shapeWith: parsed.shape?.withBall ?? '?', shapeWithout: parsed.shape?.withoutBall ?? '?', style: parsed.style ?? '?',
      instructions, byStyle: [], json: text,
    };
    selectedTacticId = stored.id;
    await persistDB(upsertTactic(db, stored));
    renderLibrary();
    toast(`Imported ${name}.`);
  } catch (err) {
    wrong(`Could not import tactic: ${(err as Error).message}`);
  }
};

/* ---- Backup ---- */
async function exportBackup() {
  const stamp = new Date().toISOString().slice(0, 10);
  await saveJson(`tactic-finder-backup-${stamp}.json`, JSON.stringify(db, null, 2));
}
$('exportDbBtn').onclick = () => void exportBackup();
$('importDbBtn').onclick = () => $('importDbFile').click();
$<HTMLInputElement>('importDbFile').onchange = async (e) => {
  const input = e.target as HTMLInputElement, file = input.files?.[0];
  input.value = '';
  if (!file) return;
  clearWrong();
  try {
    const raw = JSON.parse(await file.text()) as Partial<FinderDB>;
    if (!raw || !Array.isArray(raw.tactics)) throw new Error('That file is not a Tactic Finder backup.');
    const oldTactics = new Set(db.tactics.map((t) => t.id));
    const oldRuns = new Set(db.runs.map((r) => r.id));
    const addedTactics = raw.tactics.filter((t) => t && !oldTactics.has(t.id));
    const addedRuns = (Array.isArray(raw.runs) ? raw.runs : []).filter((r) => r && !oldRuns.has(r.id));
    const teams = db.teams.length ? db.teams : (Array.isArray(raw.teams) ? raw.teams : []);
    const next: FinderDB = {
      version: 1,
      tactics: [...db.tactics, ...addedTactics].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
      runs: [...db.runs, ...addedRuns].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 200),
      teams,
    };
    await persistDB(next);
    if (currentView === 'library') renderLibrary();
    if (currentView === 'history') renderHistory();
    const bits: string[] = [];
    if (addedTactics.length) bits.push(plural(addedTactics.length, 'tactic', 'tactics'));
    if (addedRuns.length) bits.push(plural(addedRuns.length, 'run', 'runs'));
    toast(bits.length ? `Added ${bits.join(' and ')}.` : 'Nothing new to add.');
  } catch (err) {
    wrong(`Could not import backup: ${(err as Error).message}`);
  }
};
$('openFolderBtn').onclick = () => { void bridge.openDataFolder?.(); };

/* ---- Run History ---- */
function renderHistory() {
  const runs = db.runs;
  $('histLede').textContent = runs.length ? `${plural(runs.length, 'run', 'runs')} saved.` : 'Every search and test you run is listed here.';
  $<HTMLButtonElement>('clearHistoryBtn').disabled = runs.length === 0;
  const list = $('historyList');
  list.replaceChildren();
  $('historyEmpty').hidden = runs.length > 0;
  for (const r of runs) {
    const row = el('div', 'hist-row');
    const what = el('div', 'hist-what');
    const whatName = r.mode === 'team' ? 'Team search' : r.mode === 'test' ? 'Tactic test' : 'General search';
    what.append(el('b', '', whatName), el('small', '', `${time(r.seconds)} · ${plural(r.matches, 'match', 'matches')}`));
    const best = el('div', 'hist-best');
    const who = r.mode === 'test' ? (r.club ?? 'Average team') : r.mode === 'general' ? 'Average team' : (r.club ?? 'Team');
    best.append(el('b', '', r.bestName), el('small', '', r.mode === 'test' ? who : `${who} · ${plural(r.tacticsTested, 'tactic', 'tactics')} tried`));
    const pts = el('div', 'hist-pts');
    pts.append(badge(r.bestVerdict), el('strong', '', `${r.bestPoints.toFixed(2)} pts`));
    row.append(el('span', 'hist-date', shortDate(r.createdAt)), what, best, pts);
    list.append(row);
  }
}
$('clearHistoryBtn').onclick = async () => {
  if (!db.runs.length || !confirm('Clear all run history? Saved tactics stay in your Library.')) return;
  await persistDB({ ...db, runs: [] });
  renderHistory();
  toast('Run history cleared.');
};

/* ---- Boot ---- */
addEventListener('beforeunload', (e) => { if (busy) e.preventDefault(); });

async function boot() {
  db = await loadDatabase();
  try { lastUsedClub = localStorage.getItem(LAST_TEAM_KEY) ?? undefined; } catch { /* ignore */ }
  const first = backdropTeam();
  if (first) {
    currentStoredTeamId = first.id;
    currentTeam = parseTeam(first);
  }
  if (bridge.isElectron && bridge.openDataFolder) $('openFolderBtn').hidden = false;
  paintBackdrop();
  renderTestTeams();
  renderMenu();
  navigate('home');
}
void boot();
