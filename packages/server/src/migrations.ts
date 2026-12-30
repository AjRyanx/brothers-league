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
  {
    // One season after another (Transfers and Seasons v2, step 1). A season's number is (year - 2026) x 2 + its division, so the first two keep theirs. Of a finished season the results, tables and numbers stay.
    version: 8, name: 'next season', sql: `
CREATE TABLE reports_by_year (human_id INTEGER NOT NULL REFERENCES humans(id) ON DELETE CASCADE, year INTEGER NOT NULL, round INTEGER NOT NULL, report_json TEXT NOT NULL CHECK (json_valid(report_json)), PRIMARY KEY (human_id, year, round)) STRICT, WITHOUT ROWID;
INSERT INTO reports_by_year SELECT human_id, (SELECT min(year) FROM seasons), round, report_json FROM reports;
DROP TABLE reports;
ALTER TABLE reports_by_year RENAME TO reports;
CREATE TABLE final_tables (season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE, place INTEGER NOT NULL, club_id INTEGER NOT NULL REFERENCES clubs(id), row_json TEXT NOT NULL CHECK (json_valid(row_json)), PRIMARY KEY (season_id, place)) STRICT, WITHOUT ROWID;
CREATE TABLE careers (player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, year INTEGER NOT NULL, club_id INTEGER NOT NULL REFERENCES clubs(id), division INTEGER NOT NULL, ovr REAL NOT NULL, apps INTEGER NOT NULL, goals INTEGER NOT NULL, assists INTEGER NOT NULL, yellows INTEGER NOT NULL, reds INTEGER NOT NULL, rating REAL NOT NULL, PRIMARY KEY (player_id, year, club_id)) STRICT, WITHOUT ROWID;
CREATE TABLE summers (human_id INTEGER NOT NULL REFERENCES humans(id) ON DELETE CASCADE, year INTEGER NOT NULL, summer_json TEXT NOT NULL CHECK (json_valid(summer_json)), seen INTEGER NOT NULL DEFAULT 0 CHECK (seen IN (0,1)), PRIMARY KEY (human_id, year)) STRICT, WITHOUT ROWID;
ALTER TABLE inbox ADD COLUMN date TEXT;
`,
  },
  {
    // What every club may spend (Transfers and Seasons v2, step 2). Contracts have been there since version 1, without a wage. An older league gets real ones, and its budgets, when it is opened: `#money` in game.ts.
    version: 9, name: 'money', sql: `
CREATE TABLE budgets (club_id INTEGER PRIMARY KEY REFERENCES clubs(id), money INTEGER NOT NULL CHECK (money >= 0), wages INTEGER NOT NULL CHECK (wages >= 0), year INTEGER NOT NULL) STRICT;
`,
  },
  {
    // Buying (Transfers and Seasons v2, step 3). A man without a club has no contract, and what is known of his season is in free_agents. `free_year`: the season whose free men are in the save, 0 for none yet.
    version: 10, name: 'buying', sql: `
CREATE TABLE offers (id INTEGER PRIMARY KEY, human_id INTEGER NOT NULL REFERENCES humans(id) ON DELETE CASCADE, player_id INTEGER NOT NULL REFERENCES players(id), club_id INTEGER REFERENCES clubs(id), made TEXT NOT NULL, fee INTEGER NOT NULL CHECK (fee >= 0), wage INTEGER NOT NULL CHECK (wage >= 0), ends TEXT NOT NULL, state TEXT NOT NULL, offer_json TEXT NOT NULL CHECK (json_valid(offer_json))) STRICT;
CREATE TABLE transfers (id INTEGER PRIMARY KEY, date TEXT NOT NULL, player_id INTEGER NOT NULL REFERENCES players(id), from_id INTEGER REFERENCES clubs(id), to_id INTEGER NOT NULL REFERENCES clubs(id), fee INTEGER NOT NULL, wage INTEGER NOT NULL, ends TEXT NOT NULL) STRICT;
CREATE TABLE free_agents (player_id INTEGER PRIMARY KEY REFERENCES players(id), state_json TEXT NOT NULL CHECK (json_valid(state_json))) STRICT;
CREATE TABLE tips (human_id INTEGER NOT NULL REFERENCES humans(id) ON DELETE CASCADE, date TEXT NOT NULL, player_id INTEGER NOT NULL REFERENCES players(id), why TEXT NOT NULL, PRIMARY KEY (human_id, date, player_id)) STRICT, WITHOUT ROWID;
ALTER TABLE save_meta ADD COLUMN free_year INTEGER NOT NULL DEFAULT 0;
`,
  },
  {
    // Selling and keeping (Transfers and Seasons v2, step 4). Clauses of other clubs' men come when a league is opened: `#keep` in game.ts.
    version: 11, name: 'keeping', sql: `
ALTER TABLE contracts ADD COLUMN clause INTEGER;
ALTER TABLE contracts ADD COLUMN next_json TEXT;
CREATE TABLE bids (id INTEGER PRIMARY KEY, human_id INTEGER NOT NULL REFERENCES humans(id) ON DELETE CASCADE, player_id INTEGER NOT NULL REFERENCES players(id), club_id INTEGER NOT NULL REFERENCES clubs(id), made TEXT NOT NULL, kind TEXT NOT NULL, fee INTEGER NOT NULL CHECK (fee >= 0), wage INTEGER NOT NULL CHECK (wage >= 0), state TEXT NOT NULL, bid_json TEXT NOT NULL CHECK (json_valid(bid_json))) STRICT;
CREATE TABLE listings (human_id INTEGER NOT NULL REFERENCES humans(id) ON DELETE CASCADE, player_id INTEGER NOT NULL REFERENCES players(id), price INTEGER NOT NULL CHECK (price > 0), PRIMARY KEY (human_id, player_id)) STRICT, WITHOUT ROWID;
CREATE TABLE talks (id INTEGER PRIMARY KEY, human_id INTEGER NOT NULL REFERENCES humans(id) ON DELETE CASCADE, player_id INTEGER NOT NULL REFERENCES players(id), date TEXT NOT NULL, wage INTEGER NOT NULL, signed INTEGER NOT NULL CHECK (signed IN (0,1))) STRICT;
`,
  },
  {
    // Loans (Transfers and Seasons v2, step 5). contracts.club_id is where he plays, loan_json whose he is. Swaps are in offers.offer_json.
    version: 12, name: 'loans', sql: `
ALTER TABLE contracts ADD COLUMN loan_json TEXT;
CREATE TABLE loan_list (human_id INTEGER NOT NULL REFERENCES humans(id) ON DELETE CASCADE, player_id INTEGER NOT NULL REFERENCES players(id), PRIMARY KEY (human_id, player_id)) STRICT, WITHOUT ROWID;
`,
  },
  {
    // Strikers: a playstyle. NULL: nobody has asked yet, and he gets one (and his habits in front of goal) when the save is opened: `loadState`. Empty: he has none.
    version: 13, name: 'playstyles', sql: `ALTER TABLE players ADD COLUMN style TEXT;`,
  },
  {
    // Every Position, step 1: new names, no trait that moves a man, and none that only says again what his playstyle says. Whoever has a playstyle keeps it.
    version: 14, name: 'one name, one meaning', sql: `
UPDATE players SET style = CASE style WHEN 'target man' THEN 'powerhouse' WHEN 'false nine' THEN 'link player' WHEN 'hard worker' THEN 'worker' ELSE style END;
UPDATE players SET traits_json = (SELECT json_group_array(CASE value WHEN 'drops deep' THEN 'comes short' ELSE value END) FROM json_each(players.traits_json) WHERE value <> 'holds position'
  AND NOT (value = 'holds the ball up' AND coalesce(players.style, '') IN ('powerhouse', 'link player')) AND NOT (value = 'runs in behind' AND coalesce(players.style, '') = 'speedster')
  AND NOT (value = 'shoots from distance' AND coalesce(players.style, '') = 'sharpshooter') AND NOT (value = 'gets stuck in' AND coalesce(players.style, '') = 'worker'));
`,
  },
  {
    // Every Position, step 2: full-backs can have a playstyle now. Nobody has asked them yet: `loadState` does, once.
    version: 15, name: 'full-backs', sql: `UPDATE players SET style = NULL WHERE position IN ('RB', 'LB', 'RWB', 'LWB');`,
  },
  {
    // Wing Play, step 3: how good he is with his other foot, 1 to 5. NULL: nobody has asked yet, and he gets it (and what he likes to do with the ball) when the save is opened: `loadState`.
    version: 16, name: 'weaker foot', sql: `ALTER TABLE players ADD COLUMN weak INTEGER CHECK (weak BETWEEN 1 AND 5);`,
  },
  {
    // Wing Play, step 4: wide men can have a playstyle now. Nobody has asked them yet: `loadState` does, once.
    version: 17, name: 'wide men', sql: `UPDATE players SET style = NULL WHERE position IN ('RM', 'LM', 'RW', 'LW');`,
  },
  {
    // Wing Play, step 5: a wide man can like the far post now. Of those who have room for another trait, the ones who are best at it get it.
    version: 18, name: 'far post', sql: `
UPDATE players SET traits_json = json_insert(traits_json, '$[#]', 'peels off to the far post') WHERE position IN ('RM', 'LM', 'RW', 'LW') AND json_array_length(traits_json) < 3 AND coalesce(style, '') NOT IN ('crosser', 'creator')
  AND (json_extract(attributes_json, '$.positioning') + json_extract(attributes_json, '$.heading')) / 2.0 - ability > -2;
`,
  },
  {
    // Every Position, step 3: midfielders can have a playstyle now. They are asked once, like the full-backs in version 15.
    version: 19, name: 'midfielders', sql: `UPDATE players SET style = NULL WHERE position IN ('DM', 'CM');`,
  },
  {
    // What came in and went out at a manager's club, month by month (Transfers and Seasons v2, step 9). Fees are in `transfers`.
    version: 20, name: 'income', sql: `CREATE TABLE ledger (club_id INTEGER NOT NULL REFERENCES clubs(id), month TEXT NOT NULL, tickets INTEGER NOT NULL, tv INTEGER NOT NULL, sponsors INTEGER NOT NULL, prize INTEGER NOT NULL, wages INTEGER NOT NULL, staff INTEGER NOT NULL, ground INTEGER NOT NULL, PRIMARY KEY (club_id, month)) STRICT, WITHOUT ROWID;`,
  },
  {
    // What a manager's coach is teaching one of his men (Wing Play, step 6)
    version: 21, name: 'lessons', sql: `CREATE TABLE lessons (player_id INTEGER PRIMARY KEY, human_id INTEGER NOT NULL, trait TEXT NOT NULL, began TEXT NOT NULL, ends TEXT NOT NULL);`,
  },
  {
    // Every Position, step 4: attacking midfielders can have a playstyle now, like the other midfielders in version 19
    version: 22, name: 'attacking midfielders', sql: `UPDATE players SET style = NULL WHERE position = 'AM';`,
  },
  {
    // Every Position, step 5: and goalkeepers
    version: 23, name: 'goalkeepers', sql: `UPDATE players SET style = NULL WHERE position = 'GK';`,
  },
  {
    // Every Position, step 6: and centre-backs
    version: 24, name: 'centre-backs', sql: `UPDATE players SET style = NULL WHERE position = 'CB';`,
  },
  {
    // Moneyball, step 1: what every man did, match by match, one column for each of `COUNTED` in the engine. A match goes into `season_numbers` for ever when its season is over, and its own rows are dropped a year later: `saveNumbers` and `foldNumbers` in store.ts.
    version: 25, name: 'numbers', sql: `
CREATE TABLE match_numbers (season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE, round INTEGER NOT NULL, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, club_id INTEGER NOT NULL REFERENCES clubs(id), against_id INTEGER NOT NULL REFERENCES clubs(id), home INTEGER NOT NULL CHECK (home IN (0,1)), position TEXT NOT NULL, role TEXT, started INTEGER NOT NULL CHECK (started IN (0,1)), rating REAL NOT NULL, minutes INTEGER NOT NULL, goals INTEGER NOT NULL, assists INTEGER NOT NULL, yellows INTEGER NOT NULL, reds INTEGER NOT NULL, metres INTEGER NOT NULL, passes INTEGER NOT NULL, passes_ok INTEGER NOT NULL, rated INTEGER NOT NULL, rated_ok INTEGER NOT NULL, expected REAL NOT NULL, forward INTEGER NOT NULL, into_box INTEGER NOT NULL, crosses INTEGER NOT NULL, crosses_ok INTEGER NOT NULL, chances INTEGER NOT NULL, xa REAL NOT NULL, duels INTEGER NOT NULL, past INTEGER NOT NULL, lost INTEGER NOT NULL, shots INTEGER NOT NULL, on_target INTEGER NOT NULL, xg REAL NOT NULL, penalties INTEGER NOT NULL, penalty_goals INTEGER NOT NULL, moves_xg REAL NOT NULL, tackles INTEGER NOT NULL, tackles_won INTEGER NOT NULL, won_high INTEGER NOT NULL, cut_out INTEGER NOT NULL, clears INTEGER NOT NULL, headed INTEGER NOT NULL, fouls INTEGER NOT NULL, fouled INTEGER NOT NULL, passed_by INTEGER NOT NULL, gain REAL NOT NULL, cost REAL NOT NULL, faced INTEGER NOT NULL, saves INTEGER NOT NULL, faced_xg REAL NOT NULL, claims INTEGER NOT NULL, claims_bad INTEGER NOT NULL, sweeps INTEGER NOT NULL, on_ball TEXT NOT NULL CHECK (json_valid(on_ball)), won_at TEXT NOT NULL CHECK (json_valid(won_at)), shot_list TEXT NOT NULL CHECK (json_valid(shot_list)), PRIMARY KEY (player_id, season_id, round, club_id)) STRICT, WITHOUT ROWID;
CREATE INDEX match_numbers_by_club ON match_numbers (season_id, club_id, round);
CREATE TABLE season_numbers (season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, club_id INTEGER NOT NULL REFERENCES clubs(id), position TEXT NOT NULL, matches INTEGER NOT NULL, starts INTEGER NOT NULL, ratings REAL NOT NULL, minutes INTEGER NOT NULL, goals INTEGER NOT NULL, assists INTEGER NOT NULL, yellows INTEGER NOT NULL, reds INTEGER NOT NULL, metres INTEGER NOT NULL, passes INTEGER NOT NULL, passes_ok INTEGER NOT NULL, rated INTEGER NOT NULL, rated_ok INTEGER NOT NULL, expected REAL NOT NULL, forward INTEGER NOT NULL, into_box INTEGER NOT NULL, crosses INTEGER NOT NULL, crosses_ok INTEGER NOT NULL, chances INTEGER NOT NULL, xa REAL NOT NULL, duels INTEGER NOT NULL, past INTEGER NOT NULL, lost INTEGER NOT NULL, shots INTEGER NOT NULL, on_target INTEGER NOT NULL, xg REAL NOT NULL, penalties INTEGER NOT NULL, penalty_goals INTEGER NOT NULL, moves_xg REAL NOT NULL, tackles INTEGER NOT NULL, tackles_won INTEGER NOT NULL, won_high INTEGER NOT NULL, cut_out INTEGER NOT NULL, clears INTEGER NOT NULL, headed INTEGER NOT NULL, fouls INTEGER NOT NULL, fouled INTEGER NOT NULL, passed_by INTEGER NOT NULL, gain REAL NOT NULL, cost REAL NOT NULL, faced INTEGER NOT NULL, saves INTEGER NOT NULL, faced_xg REAL NOT NULL, claims INTEGER NOT NULL, claims_bad INTEGER NOT NULL, sweeps INTEGER NOT NULL, PRIMARY KEY (player_id, season_id, club_id, position)) STRICT, WITHOUT ROWID;
`,
  },
  {
    // The Crown, step 5: the ties of the Open Cup, both divisions in one. `extra`: it went to extra time, which the score includes. `pens_home` and `pens_away`: the shoot-out.
    version: 26, name: 'open cup', sql: `CREATE TABLE cup_ties (year INTEGER NOT NULL, round INTEGER NOT NULL, home_id INTEGER NOT NULL REFERENCES clubs(id), away_id INTEGER NOT NULL REFERENCES clubs(id), seed INTEGER, home_goals INTEGER, away_goals INTEGER, extra INTEGER NOT NULL DEFAULT 0 CHECK (extra IN (0,1)), pens_home INTEGER, pens_away INTEGER, PRIMARY KEY (year, round, home_id), CHECK (home_id <> away_id), CHECK ((home_goals IS NULL) = (away_goals IS NULL)), CHECK ((pens_home IS NULL) = (pens_away IS NULL))) STRICT, WITHOUT ROWID;`,
  },
  {
    // The Crown, step 6: the six Giants. Their `division` counts for nothing. The ties of the Continental Cup stand with those of the Open Cup, from round 201 on. A league without Giants gets them when it is opened: `joinGiants` in store.ts.
    version: 27, name: 'giants', sql: `ALTER TABLE clubs ADD COLUMN abroad INTEGER NOT NULL DEFAULT 0 CHECK (abroad IN (0,1));`,
  },
  {
    // Debt (Transfers and Seasons v2, step 10): a budget may be below zero, and the interest is in the books. SQLite can't drop a check, so the table is written again.
    version: 28, name: 'debt', sql: `
CREATE TABLE budgets_new (club_id INTEGER PRIMARY KEY REFERENCES clubs(id), money INTEGER NOT NULL, wages INTEGER NOT NULL CHECK (wages >= 0), year INTEGER NOT NULL) STRICT;
INSERT INTO budgets_new SELECT club_id, money, wages, year FROM budgets;
DROP TABLE budgets;
ALTER TABLE budgets_new RENAME TO budgets;
ALTER TABLE ledger ADD COLUMN interest INTEGER NOT NULL DEFAULT 0;
`,
  },
  {
    // The academy and the ground (main plan): what they cost, in the books. What was built is in the settings, by seat.
    version: 29, name: 'works', sql: `ALTER TABLE ledger ADD COLUMN academy INTEGER NOT NULL DEFAULT 0; ALTER TABLE ledger ADD COLUMN building INTEGER NOT NULL DEFAULT 0;`,
  },
  {
    // Awards and Ceremonies (v1), step 1. Cup matches are summed apart, so that a man's numbers and what he is worth stay about the league.
    version: 30, name: 'awards', sql: `
CREATE TABLE cup_numbers (year INTEGER NOT NULL, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, club_id INTEGER NOT NULL REFERENCES clubs(id), matches INTEGER NOT NULL, minutes INTEGER NOT NULL, ratings REAL NOT NULL, goals INTEGER NOT NULL, assists INTEGER NOT NULL, chances INTEGER NOT NULL, faced INTEGER NOT NULL, saves INTEGER NOT NULL, faced_xg REAL NOT NULL, clean INTEGER NOT NULL, PRIMARY KEY (year, player_id, club_id)) STRICT, WITHOUT ROWID;
CREATE TABLE awards (year INTEGER NOT NULL, award TEXT NOT NULL, place INTEGER NOT NULL, player_id INTEGER REFERENCES players(id) ON DELETE CASCADE, club_id INTEGER NOT NULL REFERENCES clubs(id), line_json TEXT NOT NULL CHECK (json_valid(line_json)), PRIMARY KEY (year, award, place)) STRICT, WITHOUT ROWID;`,
  },
  {
    // Club Finances (v1), step 1: the line of the balance. Older months have none.
    version: 31, name: 'balance', sql: `ALTER TABLE ledger ADD COLUMN balance INTEGER;`,
  },
  {
    // Awards and Ceremonies (v1), step 2: the photo of the team with the cup it won, as a picture.
    version: 32, name: 'cup photos', sql: `CREATE TABLE cup_photos (year INTEGER NOT NULL, round INTEGER NOT NULL, image TEXT NOT NULL, PRIMARY KEY (year, round)) STRICT;`,
  },
  {
    // Club Finances (v1), step 3: TV in three parts, and shirts sold
    version: 33, name: 'matchday money', sql: `ALTER TABLE ledger ADD COLUMN tv_place INTEGER NOT NULL DEFAULT 0; ALTER TABLE ledger ADD COLUMN tv_live INTEGER NOT NULL DEFAULT 0; ALTER TABLE ledger ADD COLUMN shirts INTEGER NOT NULL DEFAULT 0;`,
  },
];
export const LATEST = MIGRATIONS.at(-1)!.version;
