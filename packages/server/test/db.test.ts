import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { backupSave, LATEST, migrate, openSave, schemaVersion, transaction } from '../src/index.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-db-')), at = (f: string) => join(dir, f);
after(() => rmSync(dir, { recursive: true, force: true }));

test('a new save is at the latest version, and opening it again changes nothing', () => {
  openSave(at('a.sqlite')).close();
  const db = openSave(at('a.sqlite'));
  assert.equal(schemaVersion(db), LATEST);
  db.close();
});
test('a failed transaction leaves nothing behind', () => {
  const db = openSave(at('b.sqlite'));
  assert.throws(() => transaction(db, () => { db.exec("INSERT INTO stadiums VALUES (1, 'A')"); throw new Error('stop'); }), /stop/);
  assert.equal((db.prepare('SELECT count(*) n FROM stadiums').get() as { n: number }).n, 0);
  db.close();
});
test('the database refuses links to things that do not exist', () => {
  const db = openSave(at('c.sqlite'));
  assert.throws(() => db.exec("INSERT INTO clubs (id, name, short_name, colour_1, colour_2, reputation, stadium_id) VALUES (1,'X','X','#000','#fff',50,99)"), /FOREIGN KEY/);
  db.close();
});
test('a failed migration keeps the old version and data', () => {
  const db = new DatabaseSync(':memory:'), one = { version: 1, name: 'one', sql: 'CREATE TABLE t (x INTEGER); INSERT INTO t VALUES (5);' };
  migrate(db, [one]);
  assert.throws(() => migrate(db, [one, { version: 2, name: 'bad', sql: 'DELETE FROM t; CREATE TABLE t (x);' }]));
  assert.equal(schemaVersion(db), 1);
  assert.equal((db.prepare('SELECT x FROM t').get() as { x: number }).x, 5);
  db.close();
});
test('saves from a newer game and damaged files are refused', () => {
  const db = openSave(at('d.sqlite')); db.exec('PRAGMA user_version = 999'); db.close();
  assert.throws(() => openSave(at('d.sqlite')), /newer version/);
  writeFileSync(at('e.sqlite'), 'this is not a database, just some text that is long enough to be checked');
  assert.throws(() => openSave(at('e.sqlite')));
});
test('a backup is complete and never overwrites', () => {
  const db = openSave(at('f.sqlite')); db.exec("INSERT INTO stadiums VALUES (1, 'Quay Lane')");
  backupSave(db, at('f-backup.sqlite'));
  assert.throws(() => backupSave(db, at('f-backup.sqlite')));
  db.close();
  const copy = openSave(at('f-backup.sqlite'));
  assert.equal((copy.prepare('SELECT name FROM stadiums').get() as { name: string }).name, 'Quay Lane');
  copy.close();
});
