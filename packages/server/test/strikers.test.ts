/** Playstyles in a save: they come back as they were, and players of a save from before get theirs once. */
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { BALL_TRAITS, DEFENDER_TRAITS, KEEPER_TRAITS, STRIKER_TRAITS } from '@bl/shared';
import { Game, loadState, openSave } from '../src/index.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-strikers-')); after(() => rmSync(dir, { recursive: true, force: true }));
type Row = { id: number; position: string; style: string | null; traits_json: string; weak: number | null };
/** what he had before a trait was given to him with his weaker foot (version 16) */
const without = (r: Row, ...lists: readonly (readonly string[])[]) => (JSON.parse(r.traits_json) as string[]).filter((t) => !lists.flat().includes(t));
const rows = (db: ReturnType<typeof openSave>) => db.prepare('SELECT id, position, style, traits_json, weak FROM players ORDER BY id').all() as unknown as Row[];
test('strikers, full-backs, wide men and midfielders keep their playstyle in a save, and those of an older save get theirs once', () => {
  const crew = { close: async () => {} } as never, g = new Game(dir, crew); g.create('Old', 'old', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
  const name = readdirSync(dir).find((f) => f.endsWith('.sqlite'))!, file = join(dir, name); void g.run('close', undefined);
  let db = openSave(file); const made = rows(db); const backs = ['RB', 'LB', 'RWB', 'LWB']; assert.ok(made.filter((r) => r.style && r.position === 'ST').length > 40); assert.ok(made.filter((r) => r.style && backs.includes(r.position)).length > 40); const wide = ['RM', 'LM', 'RW', 'LW'], rest = (l: Row[]) => l.filter((r) => !wide.includes(r.position)).map((r) => ({ ...r, traits_json: JSON.stringify((JSON.parse(r.traits_json) as string[]).sort()) })); assert.ok(made.filter((r) => r.style && wide.includes(r.position)).length > 80); const middle = ['DM', 'CM', 'AM', 'GK', 'CB']; assert.ok(made.filter((r) => r.style && middle.includes(r.position)).length > 40); assert.ok(made.every((r) => middle.includes(r.position) || r.position === 'ST' || backs.includes(r.position) || wide.includes(r.position) || !r.style));
  // as it was before there were playstyles: no column, and only the old habits
  const before = db.prepare('SELECT id, name, foot, attributes_json, ability FROM players ORDER BY id').all(), put = db.prepare('UPDATE players SET traits_json = ? WHERE id = ?');
  for (const r of made) put.run(JSON.stringify(without(r, STRIKER_TRAITS, BALL_TRAITS, KEEPER_TRAITS, DEFENDER_TRAITS)), r.id);
  db.exec('DROP TABLE cup_ties; ALTER TABLE clubs DROP COLUMN abroad; ALTER TABLE players DROP COLUMN style; ALTER TABLE players DROP COLUMN weak; DROP TABLE IF EXISTS match_numbers; DROP TABLE IF EXISTS season_numbers; DROP TABLE IF EXISTS ledger; DROP TABLE IF EXISTS lessons; PRAGMA user_version = 12'); db.close();
  db = openSave(file); db.exec('UPDATE clubs SET abroad = 1 WHERE id > 32'); assert.ok(rows(db).every((r) => r.style === null && r.weak === null)); loadState(db); assert.deepEqual(rest(rows(db)), rest(made)); assert.ok(rows(db).filter((r) => r.style && wide.includes(r.position)).length > 80);
  assert.deepEqual(db.prepare('SELECT id, name, foot, attributes_json, ability FROM players ORDER BY id').all(), before);
  // from before the names changed (version 13): whoever has a playstyle keeps it under its new name, and nothing else about him is touched
  const was = { powerhouse: 'target man', 'link player': 'false nine', worker: 'hard worker' } as Record<string, string>, old = db.prepare('UPDATE players SET style = ?, traits_json = ? WHERE id = ?');
  for (const r of made) old.run(was[r.style!] ?? r.style, JSON.stringify([...without(r, BALL_TRAITS, KEEPER_TRAITS, DEFENDER_TRAITS, r.position === 'ST' ? [] : STRIKER_TRAITS).map((t) => (t === 'comes short' ? 'drops deep' : t)), ...(r.position === 'CB' ? ['holds position'] : r.style === 'powerhouse' ? ['holds the ball up'] : [])]), r.id);
  db.exec('DROP TABLE cup_ties; ALTER TABLE clubs DROP COLUMN abroad; ALTER TABLE players DROP COLUMN weak; DROP TABLE IF EXISTS match_numbers; DROP TABLE IF EXISTS season_numbers; DROP TABLE IF EXISTS ledger; DROP TABLE IF EXISTS lessons; PRAGMA user_version = 13'); db.close(); db = openSave(file); db.exec('UPDATE clubs SET abroad = 1 WHERE id > 32'); 
  // full-backs have playstyles since version 15 and midfielders since 19: they are asked once, and nothing else about them is touched
  assert.ok(rows(db).every((r) => !(backs.includes(r.position) || wide.includes(r.position) || middle.includes(r.position)) || r.style === null)); loadState(db); assert.deepEqual(rest(rows(db)), rest(made));
  // the second time nobody is asked again
  const now = rows(db); loadState(db); assert.deepEqual(rows(db), now);
  // from before wide men had them (version 16): only they and the midfielders (version 19) are asked, once. Weaker foot and everybody else stay, and nobody gets a trait he did not have.
  for (const r of made) db.prepare('UPDATE players SET style = ?, traits_json = ?, weak = ? WHERE id = ?').run(wide.includes(r.position) || middle.includes(r.position) ? '' : r.style, JSON.stringify(without(r, KEEPER_TRAITS, DEFENDER_TRAITS)), r.weak, r.id);
  db.exec('DROP TABLE cup_ties; ALTER TABLE clubs DROP COLUMN abroad; DROP TABLE IF EXISTS match_numbers; DROP TABLE IF EXISTS season_numbers; DROP TABLE IF EXISTS ledger; DROP TABLE IF EXISTS lessons; PRAGMA user_version = 16'); db.close(); db = openSave(file); db.exec('UPDATE clubs SET abroad = 1 WHERE id > 32'); assert.ok(rows(db).every((r) => (r.style === null) === (wide.includes(r.position) || middle.includes(r.position)))); loadState(db); const last = rows(db);
  assert.deepEqual(rest(last), rest(made)); assert.ok(last.filter((r) => r.style && wide.includes(r.position)).length > 80); last.forEach((r, i) => { assert.equal(r.weak, made[i]!.weak); for (const t of JSON.parse(r.traits_json) as string[]) assert.ok((JSON.parse(made[i]!.traits_json) as string[]).includes(t)); });
  assert.deepEqual(db.prepare('SELECT id, name, foot, attributes_json, ability FROM players ORDER BY id').all(), before); db.close(); assert.ok(readdirSync(join(dir, 'backups')).some((f) => f.includes('before-v')));
});
