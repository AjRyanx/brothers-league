/** Persistent storage for tactics, run history, and saved teams.
 *  Uses Electron IPC file storage (userData/tactic-finder-db.json) when running in the desktop app,
 *  and falls back cleanly to browser localStorage when opened as a standalone HTML file. */

export interface StoredStyleStat {
  style: string;
  diff: number;
}

export interface StoredMappedSlot {
  slot: number;
  name: string;
  number: number;
  natural: string;
  posIn: string;
  roleIn: string;
  posOut: string;
  roleOut: string;
  estimated: boolean;
}

export interface StoredTactic {
  id: string;
  name: string;
  club?: string;
  createdAt: string;
  source: 'team-search' | 'general-search' | 'test' | 'imported';
  verdict: string;
  worth: number;
  worthSe: number;
  points: number;
  pointsSe: number;
  season: number;
  wPct: number;
  dPct: number;
  lPct: number;
  gf: number;
  ga: number;
  xf: number;
  xa: number;
  energy: number;
  matches: number;
  shapeWith: string;
  shapeWithout: string;
  style: string;
  instructions: string[];
  byStyle: StoredStyleStat[];
  mappedXI?: StoredMappedSlot[];
  json: string;
  notes?: string;
}

export interface StoredRun {
  id: string;
  createdAt: string;
  mode: 'team' | 'general' | 'test';
  club?: string;
  seconds: number;
  matches: number;
  tacticsTested: number;
  bestName: string;
  bestVerdict: string;
  bestPoints: number;
  bestWorth: number;
  lockShape?: string;
  lockStyle?: string;
  tacticIds: string[];
}

export interface StoredTeam {
  id: string;
  club: string;
  levelLabel: string;
  strength: number;
  playerCount: number;
  updatedAt: string;
  rawExport: string;
}

export interface FinderDB {
  version: 1;
  tactics: StoredTactic[];
  runs: StoredRun[];
  teams: StoredTeam[];
}

const LS_KEY = 'bl-tactic-finder-db-v1';

export const emptyDB = (): FinderDB => ({ version: 1, tactics: [], runs: [], teams: [] });

export const newId = (prefix: string): string =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export interface ElectronBridge {
  saveFile?: (filename: string, content: string) => Promise<boolean>;
  loadDB?: () => Promise<FinderDB | null>;
  saveDB?: (db: FinderDB) => Promise<boolean>;
  getDBPath?: () => Promise<string>;
  openDataFolder?: () => Promise<boolean>;
  quitApp?: () => Promise<void>;
  onNavigate?: (cb: (view: string) => void) => void;
  onAction?: (cb: (action: string) => void) => void;
  isElectron?: boolean;
}

export function getBridge(): ElectronBridge {
  return (window as unknown as { blFinder?: ElectronBridge }).blFinder ?? {};
}

function sanitizeDB(raw: unknown): FinderDB {
  if (!raw || typeof raw !== 'object') return emptyDB();
  const r = raw as Partial<FinderDB>;
  return {
    version: 1,
    tactics: Array.isArray(r.tactics) ? r.tactics : [],
    runs: Array.isArray(r.runs) ? r.runs : [],
    teams: Array.isArray(r.teams) ? r.teams : [],
  };
}

export async function loadDatabase(): Promise<FinderDB> {
  const bridge = getBridge();
  if (bridge.loadDB) {
    try {
      const data = await bridge.loadDB();
      if (data) return sanitizeDB(data);
    } catch { /* fallback below */ }
  }
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return sanitizeDB(JSON.parse(raw));
  } catch { /* ignore */ }
  return emptyDB();
}

export async function saveDatabase(db: FinderDB): Promise<boolean> {
  const bridge = getBridge();
  let ok = false;
  if (bridge.saveDB) {
    try { ok = await bridge.saveDB(db); } catch { ok = false; }
  }
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(db));
    ok = true;
  } catch { /* quota exceeded or disabled */ }
  return ok;
}

export function upsertTactic(db: FinderDB, tactic: StoredTactic): FinderDB {
  const idx = db.tactics.findIndex((t) => t.id === tactic.id);
  const tactics = idx >= 0
    ? db.tactics.map((t, i) => (i === idx ? tactic : t))
    : [tactic, ...db.tactics];
  return { ...db, tactics };
}

export function addRun(db: FinderDB, run: StoredRun): FinderDB {
  return { ...db, runs: [run, ...db.runs].slice(0, 200) };
}

export function upsertTeam(db: FinderDB, team: StoredTeam): FinderDB {
  const filtered = db.teams.filter((t) => t.club.toLowerCase() !== team.club.toLowerCase());
  return { ...db, teams: [team, ...filtered].slice(0, 20) };
}
