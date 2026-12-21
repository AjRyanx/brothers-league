/** Handing a league to a brother as one file, so that only one copy is ever played. Plan: Multiplayer (v1), section 7. */
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { backupSave, type Db, openSave } from './db.ts';

/** Which league a save is, and which copy of it. The highest number is the one that is played. */
export interface Copy { file: string; league: string; copy: number; host: number; /** the seat it was handed to: this copy may only be looked at */ handed?: number; /** a file on its way to a brother */ sealed: boolean; online: boolean }
export function copyOf(db: Db, file = ''): Copy {
  const r = db.prepare('SELECT league, copy, host, handed, sealed, online FROM save_meta').get() as { league: string; copy: number; host: number; handed: number | null; sealed: number; online: number } | undefined;
  if (!r) throw new Error('This save is empty');
  return { file, league: r.league, copy: r.copy, host: r.host, handed: r.handed ?? undefined, sealed: r.sealed === 1, online: r.online === 1 };
}
/** The copies on this computer. A file that cannot be read is not one. */
export function copiesIn(folder: string, open?: { file: string; db: Db }): Copy[] {
  return readdirSync(folder).filter((f) => f.endsWith('.sqlite')).flatMap((f) => {
    try { if (f === open?.file) return [copyOf(open.db, f)]; const db = openSave(join(folder, f)); try { return [copyOf(db, f)]; } finally { db.close(); } } catch { return []; }
  });
}
export const outFolder = (folder: string): string => join(folder, 'handover');
/** Always the same name for the same save and brother, so it can be found again */
export const outName = (save: string, to: string): string => `${basename(save, '.sqlite')}-for-${to.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'brother'}.league`;

/** The file is finished first, then this copy stops being the one that is played, and only then the file gets its name. Whatever goes wrong, there are never two. */
export function writeOut(db: Db, folder: string, name: string, to: number): void {
  const dir = outFolder(folder), part = join(dir, `${name}.part`);
  mkdirSync(dir, { recursive: true });
  rmSync(part, { force: true });
  try {
    backupSave(db, part);
    const out = openSave(part);
    // one file, with nothing left beside it
    try { out.prepare('UPDATE save_meta SET host = ?, copy = copy + 1, sealed = 1').run(to); out.exec('PRAGMA journal_mode = DELETE'); } finally { out.close(); }
    db.prepare('UPDATE save_meta SET handed = ?').run(to);
  } catch (e) { rmSync(part, { force: true }); throw e; }
  renameSync(part, join(dir, name));
}
/** The number goes past the one in the file, so the file is the older copy from now on */
export function takeBack(db: Db): void { db.prepare('UPDATE save_meta SET handed = NULL, copy = copy + 2').run(); }
/** Why a file cannot be played here, or nothing */
export function wrongWith(file: Copy, here: readonly Copy[]): string | undefined {
  if (!file.online || !file.sealed) return 'That is not a league that was handed over.';
  const mine = here.filter((c) => c.league === file.league);
  if (mine.some((c) => c.handed === file.host && c.copy + 1 === file.copy)) return 'This file is for your brother: he opens it on his computer. To go on hosting yourself, take the league back.';
  if (mine.some((c) => c.copy >= file.copy)) return 'The copy of this league on this computer is as new as that file, or newer.';
  return undefined;
}
/** Puts a finished file in the place of an older copy, or beside the others */
export function settle(part: string, path: string): void { for (const x of ['-wal', '-shm']) if (existsSync(path + x)) rmSync(path + x); renameSync(part, path); }
