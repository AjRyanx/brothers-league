# Brothers League

LAN football management game for three brothers. The full plan is one folder up: `LAN Football Manager Full Project Plan.md`. Its section 15 lists the locked decisions.

**Current milestone:** M3b, Calendar and Weather (v1, one folder up, approved). Steps 1 (Days), 2 (one kick-off after another) and 3 (Watching) are built and wait for the user to try them. Then steps 4 to 6, then transfers (Transfers and Seasons v1). Before that: M2b, match look and feel. Part one (nets, ball, movements) is approved. Part two (stadiums, light, crowd, goal replays) is built and waits for the user to look at it. M2, the single-player slice with custom formations, is built and waits for the user's own season of play. After both: M3, LAN multiplayer, whose plan (Multiplayer v1, one folder up) is approved: steps 1 (seats), 2 (joining), 3 (ready, timer, away), 4 (shared clock), 5 (brother against brother) and 6 (evenings: catch-up, recap, handing over) are built. Step 7 (full test): the scripted season passes, and three real computers are still to be tried by the user. The one-on-one balance change is measured: see "One-on-ones" in `docs/decisions.md`. The plan for player quality is one folder up, in the Emergent Player Quality (v2) document. Open balance points are at the end of `docs/decisions.md`.

## Commands
- `npm start`: builds the screens and starts the game at http://localhost:4310. `PORT`, `BL_SAVES` and `BL_LOGS` change the port and folders.
- `npm run check`: type check and all tests, about two minutes. Must pass before any work is called done. One test plays a full season in Brave, Chrome or Edge (`BL_BROWSER` sets the path) and is skipped if there is none.
- `npm run check:m0`: creates a save and reads back a club and player.
- `npm run calibrate`: compares the match engine with the plan's targets, 2,000 matches a row, about 2.5 minutes. It uses generated players. Add `400`, `only=main`, `only=styles`, `original`, or `setting=value` to try something quickly.
- `npm run effects -- [matches]`: does every setting do what it promises, and does any preset dominate? 75 matches take about 90 seconds.
- `npm run conditions`: does the same player look different in different clubs? About 100 seconds.
- `npm run seasons`: 100 separate seasons with AI managers, about 9 minutes. `npm run seasons -- 20` for a quick look.
- `npm run pairs -- [matches]`: is a second formation worth having, and does any shape beat everything? 90 matches, and 450 for each pair AI managers use, take about 100 seconds.
- `npm run evenings -- [matchdays] [seed]`: three scripted managers play a season together over real connections, with dropped lines, a power cut, an absence and two handovers. All 38 take about three minutes.
- `npm run report -- [seed]`: writes a readable season to `docs/sample-season.md`, with every squad in `docs/sample-squads.md`.

## Rules
1. Game logic is pure functions of (state, inputs, seed). No input or output inside `packages/engine`.
2. The server is the only writer to the database.
3. Every user action is a typed command with validation and an unambiguous result.
4. Any database change is a new migration. Never edit one that has shipped.
5. Every match stores its seed.
6. Engine modules (tactics, players, training, match, analysis) stay separate. The match module produces only the event record, and analysis reads only that. The engine never calls the wider game.

## Where things are in `packages/engine/src`
- `match`: the match itself and its event record. `players`: ratings and position fits. `tactics`: lineup picker, presets and AI managers (`manager.ts`). `analysis`: statistics from the record.
- `players/conditions.ts`: needs, limits and the shift. `world/memory.ts`: what a season remembers and the five conditions. `world/explain.ts`: reasons in plain words.
- `world`: the wider game (names, world generator, fixtures, table, season). It may use the four above, never the reverse.

- A formation is text: a ready-made name, or ten grid spots in slot order (row x 10 + lane). `form` is without the ball, `formIn` with it, `base` for kick-offs and picking. `match/formations.ts` reads them (`slotsOf`, `placesOf`, `shapeName`), `tactics/pairs.ts` links two. Never compare `form` with a name: use `shapeName`.

## The other packages
- `packages/art`: badges, kits, faces and match poses. `src/harrow.js` is Harrow Bay's drawing code, checked against the originals: change it only with an addition that does nothing when unused.
- A league has seats (`Seat` in `store.ts`), single player has one. Anything that belongs to one person goes in his seat and is only ever sent to him: `tell(news, seat)`.
- `packages/server/src/room.ts` decides who may do what before the game sees a message: hosting, codes, PINs, the lobby. A new command for guests needs a look there. `waiting.ts` holds the pure rules for when a matchday starts, `day.ts` the ones for several live matches on one clock.
- `packages/server`: `game.ts` holds the save and answers every command, `live.ts` runs a match on the real clock, `crew.ts` plays AI matches in other threads, `store.ts` reads and writes saves, `protocol.ts` is every message.
- `packages/client`: React screens in `src/screens`, the match in `src/match` (`stage.ts` draws, `playback.ts` keeps time). It never imports server code, only the types in `protocol.ts`.
- The host is `Game.host`, kept in the save, and not always seat 1. `handover.ts` moves a league to another computer: the copy with the highest number is the one that is played, and a handed one can only be looked at (`WRITES` in `game.ts`: add any new command that changes something).
- The date is `State.today`, saved in `save_meta.game_date`. Weather comes from `engine/src/world/weather.ts` and is never saved. `continue` and `calendar` in `game.ts` move and show days. A matchday weekend is played one kick-off time (`Moment`) after another: `#advance` plays what comes first, `#prepare`/`#finish` one kick-off, `#passQuiet` kick-offs without managers in parallel. The hour is `State.clock`.
- Whoever looks at a match has an `Eye` in `Playing.eyes`, a manager in his own match also a `View`. Any match of the kick-off can be watched (`#look`). Marked matches are in `Seat.marks`. `Day` decides who may touch the clock (`decides`).
- Kick-off times come from `engine/src/world/kickoffs.ts` and are never saved. The light in the ground follows them: `match/sun.ts` works it out, `match/sky.ts` and `Ground.light` show it.
- Limits, exact needs and future match events never leave the server. In a match, a manager's sheet, changes, timeouts and his men's energy go only to him (`LiveMatch.now(seen, side)`).
- `engine/src/world/choice.ts`: a person's team sheet, its checks and what it would bring tonight. `engine/src/tactics/shape.ts`: where the tactics board puts players, tested against real matches.
- A reason shown to the user must describe something that happened.

## Match engine
- Balance numbers live in `packages/engine/src/match/tunables.ts`. Change `TUNED`, then run `npm run calibrate`.
- Never change `HARROW_BAY` or the recorded matches in the parity test. They prove that the port is exact. Any new behaviour needs a setting that turns it off for `HARROW_BAY`.
- Harrow Bay itself is the user's own separate game. Read or copy from it, never edit it.

- The normals in `USUAL` and `CENTRE` (`world/memory.ts`) are measured. Measure them again after a change to how often players touch the ball or how they are rated.
- What can happen on the pitch happens on the pitch. Never add a bonus for something the match already does.
- Judge a balance change by whole seasons too. Single matches hid strikers scoring 60 goals.

## Working agreement
- It is a PC game, not a phone or mobile game. Screens are made and tested for 1280 by 720 and up.
- Claude writes the code. The user directs, playtests and approves each milestone.
- Node runs the TypeScript directly: use `.ts` in import paths, and no enums or parameter properties.
- Record decisions in `docs/decisions.md` and changes in `docs/changelog.md`.
