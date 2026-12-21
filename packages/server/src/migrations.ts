/** Save-file versions. Never edit a released migration: add a new one. */
export interface Migration { version: number; name: string; sql: string }
export const MIGRATIONS: Migration[] = [
  {
    version: 1, name: 'first schema', sql: `
CREATE TABLE save_meta (id INTEGER PRIMARY KEY CHECK (id = 1), name TEXT NOT NULL, seed TEXT NOT NULL, game_date TEXT NOT NULL, settings_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(settings_json))) STRICT;
CREATE TABLE stadiums (id INTEGER PRIMARY KEY, name TEXT NOT NULL) STRICT;
CREATE TABLE stands (stadium_id INTEGER NOT NULL REFERENCES stadiums(id) ON DELETE CASCADE, side TEXT NOT NULL CHECK (side IN ('N','E','S','W')), level INTEGER NOT NULL CHECK (level BETWEEN 0 AND 4), PRIMARY KEY (stadium_id, side)) STRICT;
CREATE TABLE clubs (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, short_name TEXT NOT NULL, colour_1 TEXT NOT NULL, colour_2 TEXT NOT NULL, reputation INTEGER NOT NULL CHECK (reputation BETWEEN 1 AND 100), stadium_id INTEGER NOT NULL UNIQUE REFERENCES stadiums(id)) STRICT;
CREATE TABLE humans (id INTEGER PRIMARY KEY, display_name TEXT NOT NULL, club_id INTEGER UNIQUE REFERENCES clubs(id), status TEXT NOT NULL DEFAULT 'not_ready' CHECK (status IN ('not_ready','ready','away'))) STRICT;
CREATE TABLE competitions (id INTEGER PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL CHECK (type IN ('league','cup')), tier INTEGER) STRICT;
CREATE TABLE seasons (id INTEGER PRIMARY KEY, competition_id INTEGER NOT NULL REFERENCES competitions(id), year INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'active', UNIQUE (competition_id, year)) STRICT;
CREATE TABLE fixtures (id INTEGER PRIMARY KEY, season_id INTEGER NOT NULL REFERENCES seasons(id), round INTEGER NOT NULL, date TEXT NOT NULL, home_id INTEGER NOT NULL REFERENCES clubs(id), away_id INTEGER NOT NULL REFERENCES clubs(id), seed INTEGER NOT NULL, home_goals INTEGER, away_goals INTEGER, CHECK (home_id <> away_id), CHECK ((home_goals IS NULL) = (away_goals IS NULL))) STRICT;
CREATE TABLE players (id INTEGER PRIMARY KEY, name TEXT NOT NULL, born TEXT NOT NULL, nationality TEXT NOT NULL, foot TEXT NOT NULL CHECK (foot IN ('left','right','both')), attributes_json TEXT NOT NULL CHECK (json_valid(attributes_json)), ability REAL NOT NULL, potential REAL NOT NULL, look_json TEXT CHECK (look_json IS NULL OR json_valid(look_json)), CHECK (potential >= ability)) STRICT;
CREATE TABLE player_positions (player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, position TEXT NOT NULL, fit REAL NOT NULL CHECK (fit > 0 AND fit <= 1), PRIMARY KEY (player_id, position)) STRICT;
CREATE TABLE contracts (player_id INTEGER PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE, club_id INTEGER NOT NULL REFERENCES clubs(id), wage INTEGER NOT NULL CHECK (wage >= 0), ends TEXT NOT NULL) STRICT;
CREATE TABLE match_events (fixture_id INTEGER NOT NULL REFERENCES fixtures(id) ON DELETE CASCADE, seq INTEGER NOT NULL, clock_s REAL NOT NULL, type TEXT NOT NULL, data_json TEXT NOT NULL CHECK (json_valid(data_json)), PRIMARY KEY (fixture_id, seq)) STRICT;
CREATE INDEX contracts_by_club ON contracts(club_id);
CREATE INDEX fixtures_by_season ON fixtures(season_id, round);
`,
  },
  {
    version: 2, name: 'a season in progress', sql: `
ALTER TABLE clubs ADD COLUMN division INTEGER NOT NULL DEFAULT 1 CHECK (division IN (1,2));
ALTER TABLE clubs ADD COLUMN capacity INTEGER NOT NULL DEFAULT 0;
ALTER TABLE clubs ADD COLUMN form TEXT NOT NULL DEFAULT '4-4-2';
ALTER TABLE clubs ADD COLUMN system_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(system_json));
ALTER TABLE clubs ADD COLUMN manager_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(manager_json));
ALTER TABLE clubs ADD COLUMN badge_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(badge_json));
ALTER TABLE clubs ADD COLUMN kits_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(kits_json));
ALTER TABLE players ADD COLUMN number INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN limits_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(limits_json));
ALTER TABLE players ADD COLUMN needs_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(needs_json));
ALTER TABLE players ADD COLUMN traits_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(traits_json));
ALTER TABLE players ADD COLUMN position TEXT NOT NULL DEFAULT 'CM';
ALTER TABLE humans ADD COLUMN look_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(look_json));
ALTER TABLE fixtures ADD COLUMN report_json TEXT CHECK (report_json IS NULL OR json_valid(report_json));
CREATE TABLE season_state (season_id INTEGER PRIMARY KEY REFERENCES seasons(id) ON DELETE CASCADE, round INTEGER NOT NULL, injuries INTEGER NOT NULL, suspensions INTEGER NOT NULL) STRICT;
CREATE TABLE player_seasons (season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, state_json TEXT NOT NULL CHECK (json_valid(state_json)), PRIMARY KEY (season_id, player_id)) STRICT, WITHOUT ROWID;
CREATE TABLE club_seasons (season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE, club_id INTEGER NOT NULL REFERENCES clubs(id), state_json TEXT NOT NULL CHECK (json_valid(state_json)), PRIMARY KEY (season_id, club_id)) STRICT, WITHOUT ROWID;
CREATE TABLE pairs (player_a INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, player_b INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, value REAL NOT NULL, PRIMARY KEY (player_a, player_b), CHECK (player_a < player_b)) STRICT, WITHOUT ROWID;
CREATE TABLE decisions (season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE, seq INTEGER NOT NULL, round INTEGER NOT NULL, club_id INTEGER NOT NULL REFERENCES clubs(id), what TEXT NOT NULL, why TEXT NOT NULL, PRIMARY KEY (season_id, seq)) STRICT, WITHOUT ROWID;
CREATE TABLE sheets (club_id INTEGER NOT NULL REFERENCES clubs(id), name TEXT NOT NULL, sheet_json TEXT NOT NULL CHECK (json_valid(sheet_json)), PRIMARY KEY (club_id, name)) STRICT, WITHOUT ROWID;
CREATE TABLE inbox (id INTEGER PRIMARY KEY, club_id INTEGER NOT NULL REFERENCES clubs(id), round INTEGER NOT NULL, sender TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, link TEXT, read INTEGER NOT NULL DEFAULT 0) STRICT;
`,
  },
  {
    // A report is written from one manager's side, so two brothers who met need one each. The old column stays as it was and is no longer read.
    version: 3, name: 'several managers', sql: `
CREATE TABLE reports (human_id INTEGER NOT NULL REFERENCES humans(id) ON DELETE CASCADE, round INTEGER NOT NULL, report_json TEXT NOT NULL CHECK (json_valid(report_json)), PRIMARY KEY (human_id, round)) STRICT, WITHOUT ROWID;
INSERT INTO reports SELECT h.id, f.round, f.report_json FROM fixtures f JOIN humans h ON h.club_id IN (f.home_id, f.away_id) WHERE f.report_json IS NOT NULL;
`,
  },
  {
    // A PIN is never kept as it was typed. A device is a browser that signed in before, known by the fingerprint of a long random key.
    version: 4, name: 'playing together', sql: `
ALTER TABLE save_meta ADD COLUMN online INTEGER NOT NULL DEFAULT 0 CHECK (online IN (0,1));
ALTER TABLE humans ADD COLUMN pin TEXT;
CREATE TABLE devices (key TEXT PRIMARY KEY, human_id INTEGER NOT NULL REFERENCES humans(id) ON DELETE CASCADE) STRICT, WITHOUT ROWID;
`,
  },
  {
    // The host is remembered, so that the league can move to a brother's computer. `league` and `copy` say which copy is the one that is played.
    version: 5, name: 'evenings', sql: `
ALTER TABLE save_meta ADD COLUMN host INTEGER NOT NULL DEFAULT 1;
ALTER TABLE save_meta ADD COLUMN league TEXT NOT NULL DEFAULT '';
ALTER TABLE save_meta ADD COLUMN copy INTEGER NOT NULL DEFAULT 1;
ALTER TABLE save_meta ADD COLUMN handed INTEGER;
ALTER TABLE save_meta ADD COLUMN sealed INTEGER NOT NULL DEFAULT 0 CHECK (sealed IN (0,1));
UPDATE save_meta SET league = lower(hex(randomblob(8)));
ALTER TABLE humans ADD COLUMN seen INTEGER NOT NULL DEFAULT 0;
UPDATE humans SET seen = (SELECT coalesce(max(round), 0) FROM season_state);
`,
  },
  {
    // The hour of the day, in minutes: a matchday is played one kick-off time after another (Calendar and Weather v1). Older leagues are at 9 in the morning.
    version: 6, name: 'clock', sql: `
ALTER TABLE save_meta ADD COLUMN game_clock INTEGER NOT NULL DEFAULT 540;
`,
  },
  {
    // Matches a manager wants to watch when their time comes (Calendar and Weather v1, step 3)
    version: 7, name: 'marks', sql: `
CREATE TABLE marks (human_id INTEGER NOT NULL REFERENCES humans(id), round INTEGER NOT NULL, home_id INTEGER NOT NULL REFERENCES clubs(id), PRIMARY KEY (human_id, round, home_id)) STRICT;
`,
  },
];
export const LATEST = MIGRATIONS.at(-1)!.version;
