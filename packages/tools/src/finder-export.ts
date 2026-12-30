/** Parses a Brothers League markdown/CSV team export into real engine Player objects. Pure: runs in Node and browsers. */
import { makePlayer, rate } from '@bl/engine';
import { type Attributes, BALL_TRAITS, DEFENDER_TRAITS, type Foot, KEEPER_TRAITS, type Player, PLAYSTYLES, type Playstyle, type Position, STRIKER_TRAITS, type Trait, TRAIT_NAMES, createRng } from '@bl/shared';

export interface ImportedPlayer {
  player: Player;
  /** true when attributes were hidden in the export (< 5 matches) and estimated from bar level + position */
  estimated: boolean;
  /** bar label from the export, e.g. "Title (5 of 5)" */
  levelLabel: string;
  energy: number;
  status: string;
}

export interface ImportedTeam {
  club: string;
  levelLabel: string;
  level: number;
  style: string;
  shapeText: string;
  planA?: string;
  planAShape?: string;
  players: ImportedPlayer[];
  /** true average ability of the best 11 */
  strength: number;
  estimatedCount: number;
}

const VALID_POSITIONS = new Set<Position>(['GK', 'LB', 'CB', 'RB', 'LWB', 'RWB', 'DM', 'LM', 'CM', 'RM', 'AM', 'LW', 'RW', 'ST']);
const VALID_TRAITS = new Set<string>([...TRAIT_NAMES, ...STRIKER_TRAITS, ...BALL_TRAITS, ...KEEPER_TRAITS, ...DEFENDER_TRAITS]);
const VALID_STYLES = new Set<string>(PLAYSTYLES as readonly string[]);

const ATTR_KEYS: (keyof Attributes)[] = [
  'passing', 'shooting', 'dribbling', 'firstTouch', 'tackling', 'heading',
  'finishing', 'crossing', 'vision', 'composure', 'positioning', 'workRate',
  'aggression', 'leadership', 'pace', 'acceleration', 'strength', 'stamina',
  'jumping', 'reflexes', 'handling', 'distribution', 'aerial',
];

/** Converts a bar label like "Title (4.5 of 5)" to an engine overall rating (~40..88). */
export function barToOverall(label: string): number {
  const m = /\(([\d.]+)\s+of\s+5\)/i.exec(label);
  const bars = m ? Number(m[1]) : 3;
  // Division 2 (0.5-1) ~ 46-52, Lower (1.5-2) ~ 56-62, Mid (2.5-3) ~ 66-71, Top six (3.5-4) ~ 74-78, Title (4.5-5) ~ 82-86
  return Math.round(Math.max(40, Math.min(89, 44 + bars * 8.4)));
}

/** RFC-4180 style CSV line parser handling quoted commas and escaped quotes. */
function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cur += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ',') { out.push(cur); cur = ''; }
      else cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function asPos(s: string): Position | undefined {
  const u = s.trim().toUpperCase() as Position;
  return VALID_POSITIONS.has(u) ? u : undefined;
}

function asFoot(s: string): Foot {
  const l = s.trim().toLowerCase();
  return l === 'left' || l === 'both' ? l : 'right';
}

function asWeakFoot(s: string): 1 | 2 | 3 | 4 | 5 | undefined {
  const n = Math.round(Number(s));
  return n >= 1 && n <= 5 ? (n as 1 | 2 | 3 | 4 | 5) : undefined;
}

function clampAttr(v: number, fallback: number): number {
  return Number.isFinite(v) && v >= 1 ? Math.max(1, Math.min(100, Math.round(v))) : fallback;
}

/**
 * Parses the markdown/CSV text exported from Brothers League ("Export for AI").
 * Throws a clear Error if the squad table is missing or empty.
 */
export function parseTeamExport(raw: string): ImportedTeam {
  const text = raw.replace(/\r\n/g, '\n');

  // Club header: "# Brothers League: Oakhampton, 2026-08-09" or "## My club: Oakhampton"
  const clubMatch = /^##\s*My club:\s*(.+)$/m.exec(text) ?? /^#\s*Brothers League:\s*([^,\n]+)/m.exec(text);
  const club = clubMatch ? clubMatch[1]!.trim() : 'My Club';

  const levelMatch = /Level of the team:\s*([^.\n]+)/i.exec(text);
  const levelLabel = levelMatch ? levelMatch[1]!.trim() : 'Mid-table (3 of 5)';
  const styleMatch = /Usual style:\s*([^.\n]+)/i.exec(text);
  const style = styleMatch ? styleMatch[1]!.trim().toLowerCase() : 'balanced';
  const shapeMatch = /Shape:\s*([^.\n]+)/i.exec(text);
  const shapeText = shapeMatch ? shapeMatch[1]!.trim() : '4-4-2';

  // Extract Plan A JSON if present
  let planA: string | undefined;
  let planAShape: string | undefined;
  const planSection = /###\s*Plan A[\s\S]*?```json\s*([\s\S]*?)```/i.exec(text);
  if (planSection) {
    try {
      const parsed = JSON.parse(planSection[1]!.trim()) as { format?: string; shape?: { base?: string } };
      if (parsed?.format === 'brothers-league-tactic') {
        planA = JSON.stringify(parsed);
        planAShape = parsed.shape?.base;
      }
    } catch { /* ignore malformed plan A */ }
  }

  // Extract Squad CSV block
  const squadSection = /###\s*Squad[\s\S]*?```(?:csv)?\s*\n([\s\S]*?)```/i.exec(text);
  if (!squadSection) throw new Error('Could not find the "### Squad" CSV block in this export.');

  const lines = squadSection[1]!.trim().split('\n').filter((l) => l.trim().length > 0);
  if (lines.length < 2) throw new Error('The squad table in this export is empty.');

  const headers = parseCsvLine(lines[0]!).map((h) => h.trim());
  const idx = (name: string) => headers.indexOf(name);
  const col = (row: string[], name: string) => {
    const i = idx(name);
    return i >= 0 ? (row[i] ?? '').trim() : '';
  };

  if (idx('name') < 0 || idx('position') < 0) {
    throw new Error('The squad CSV is missing required "name" or "position" columns.');
  }

  const players: ImportedPlayer[] = [];
  let estimatedCount = 0;

  for (let r = 1; r < lines.length; r++) {
    const row = parseCsvLine(lines[r]!);
    const name = col(row, 'name');
    const pos = asPos(col(row, 'position'));
    if (!name || !pos) continue;

    const age = Math.max(16, Math.min(45, Math.round(Number(col(row, 'age')) || 24)));
    const pLevelLabel = col(row, 'level in the league') || levelLabel;
    const estOverall = barToOverall(pLevelLabel);
    const foot = asFoot(col(row, 'foot'));
    const weak = asWeakFoot(col(row, 'weak foot 1-5'));
    const number = Math.max(1, Math.round(Number(col(row, 'number')) || r));
    const nationality = col(row, 'nationality') || 'ENG';
    const energy = Math.max(0, Math.min(100, Number(col(row, 'energy')) || 100));
    const status = col(row, 'status') || 'fit';

    // Always start from a valid engine-generated player for defaults (limits, needs, hidden-attr fallback)
    const base = makePlayer(createRng(`export/${club}/${name}/${r}`), r, pos, estOverall, 2026, { age, potential: Math.min(95, estOverall + 4) });

    // Detect if real attributes are present
    const hasAttrs = ATTR_KEYS.some((k) => {
      const v = Number(col(row, k));
      return Number.isFinite(v) && v >= 1;
    });

    const attributes: Attributes = { ...base.attributes };
    let estimated = true;
    if (hasAttrs) {
      estimated = false;
      for (const k of ATTR_KEYS) {
        const rawVal = col(row, k);
        if (rawVal !== '') attributes[k] = clampAttr(Number(rawVal), base.attributes[k]);
      }
    } else {
      estimatedCount++;
    }

    // Learned positions: natural = 1, also plays = 0.85
    const learned: Player['learned'] = { [pos]: 1 };
    const alsoRaw = col(row, 'also plays');
    if (alsoRaw) {
      for (const part of alsoRaw.split(';')) {
        const ap = asPos(part);
        if (ap && ap !== pos) learned[ap] = 0.85;
      }
    }

    // Traits
    const traits: Trait[] = [];
    const traitsRaw = col(row, 'traits');
    if (traitsRaw) {
      for (const t of traitsRaw.split(';')) {
        const clean = t.trim().toLowerCase();
        if (VALID_TRAITS.has(clean)) traits.push(clean as Trait);
      }
    }

    // Playstyle
    const styleRaw = col(row, 'playstyle').trim().toLowerCase();
    const playstyle: Playstyle | undefined = VALID_STYLES.has(styleRaw) ? (styleRaw as Playstyle) : undefined;

    const ability = Math.round(rate(attributes, pos) * 10) / 10;

    players.push({
      player: {
        ...base,
        id: r,
        name,
        born: `${2026 - age}-01-01`,
        nationality,
        foot,
        number,
        position: pos,
        learned,
        attributes,
        limits: { ...attributes },
        traits,
        ...(playstyle ? { style: playstyle } : {}),
        ...(weak ? { weak } : {}),
        ability,
        potential: Math.max(ability, base.potential),
      },
      estimated,
      levelLabel: pLevelLabel,
      energy,
      status,
    });
  }

  if (players.length < 11) {
    throw new Error(`Need at least 11 valid players in the squad export (found ${players.length}).`);
  }

  // Average strength of top 11 players (excluding out/injured if possible)
  const fit = players.filter((p) => !p.status || p.status === 'fit' || p.status === 'tired');
  const pool = (fit.length >= 11 ? fit : players).slice().sort((a, b) => b.player.ability - a.player.ability);
  const strength = Math.round((pool.slice(0, 11).reduce((s, p) => s + p.player.ability, 0) / 11) * 10) / 10;

  return {
    club,
    levelLabel,
    level: Math.round(strength),
    style,
    shapeText,
    ...(planA ? { planA } : {}),
    ...(planAShape ? { planAShape } : {}),
    players,
    strength,
    estimatedCount,
  };
}
