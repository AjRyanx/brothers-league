/** M0 exit check: make a save, write a club and a player, close it, open it and read them back. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openSave, schemaVersion, transaction } from '@bl/server';
import { ATTRIBUTES, createRng } from '@bl/shared';

const dir = mkdtempSync(join(tmpdir(), 'bl-m0-'));
try {
  const file = join(dir, 'check.sqlite'), rng = createRng('m0');
  const attributes = Object.fromEntries(ATTRIBUTES.map((a) => [a, rng.int(30, 80)]));
  let db = openSave(file);
  transaction(db, () => {
    db.prepare('INSERT INTO stadiums VALUES (1, ?)').run('Westgate Road');
    db.prepare('INSERT INTO clubs (id, name, short_name, colour_1, colour_2, reputation, stadium_id) VALUES (1, ?, ?, ?, ?, 55, 1)').run('Ashmere Rovers', 'ASH', '#b3202c', '#ffffff');
    db.prepare('INSERT INTO players (id, name, born, nationality, foot, attributes_json, ability, potential) VALUES (1, ?, ?, ?, ?, ?, 62, 74)').run('T. Okoro', '2006-03-14', 'NGA', 'right', JSON.stringify(attributes));
    db.prepare('INSERT INTO contracts VALUES (1, 1, 900000, ?)').run('2029-06-30');
  });
  db.close();
  db = openSave(file);
  const row = db.prepare('SELECT p.name, p.attributes_json a, c.name club FROM players p JOIN contracts k ON k.player_id = p.id JOIN clubs c ON c.id = k.club_id').get() as { name: string; a: string; club: string };
  if (row.name !== 'T. Okoro' || row.club !== 'Ashmere Rovers' || row.a !== JSON.stringify(attributes)) throw new Error('What was read back is not what was written');
  console.log(`M0 check passed: ${row.name} of ${row.club}, save version ${schemaVersion(db)}`);
  db.close();
} finally { rmSync(dir, { recursive: true, force: true }); }
