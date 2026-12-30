import { existsSync, mkdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { LATEST, MIGRATIONS } from './migrations.ts';

export type Db = DatabaseSync;
export const schemaVersion = (db: Db) => (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;

/** Runs everything or nothing. All writes go through here. */
export function transaction<T>(db: Db, work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function migrate(db: Db, migrations = MIGRATIONS): void {
  const latest = migrations.at(-1)?.version ?? 0;
  if (schemaVersion(db) > latest) throw new Error('This save was made by a newer version of the game. Update the game to open it.');
  for (const m of migrations) {
    if (m.version <= schemaVersion(db)) continue;
    transaction(db, () => { db.exec(m.sql); db.exec(`PRAGMA user_version = ${m.version}`); });
  }
}

export function openSave(file: string): Db {
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');
    const check = db.prepare('PRAGMA quick_check').get() as { quick_check: string };
    if (check.quick_check !== 'ok') throw new Error(`This save file is damaged: ${check.quick_check}`);
    // a save from an older version is copied before it is changed
    const was = schemaVersion(db);
    if (was > 0 && was < LATEST && file.endsWith('.sqlite')) { const dir = join(dirname(file), 'backups'), copy = join(dir, `${basename(file, '.sqlite')}.before-v${LATEST}.sqlite`); mkdirSync(dir, { recursive: true }); if (!existsSync(copy)) backupSave(db, copy); }
    migrate(db);
    return db;
  } catch (error) { db.close(); throw error; }
}
/** A complete copy, safe to make while the save is open. Refuses to overwrite. */
export function backupSave(db: Db, file: string): void { db.prepare('VACUUM INTO ?').run(file); }
export { LATEST };
