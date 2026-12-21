# Decision log

The 22 product decisions are in section 15 of the plan. This file records the technical ones.

| Date | Decision | Why |
|---|---|---|
| 2026-12-21 | `node:sqlite` instead of better-sqlite3 | Built into Node, so there is nothing to compile on Windows and Mac |
| 2026-12-21 | `node:test` instead of Vitest | Built into Node and runs TypeScript directly |
| 2026-12-21 | Strict type check only, no ESLint yet | One less tool. Add it if style problems appear |
| 2026-12-21 | Zod waits for the network protocol | Nothing needs it before then |
| 2026-12-21 | Keep Harrow Bay's original settings beside the tuned ones | The parity test can always prove that the port is exact |
| 2026-12-21 | Players without the ball line up with the last defender, and hurry back when offside | Fixes the low-block bug, and offsides from attacking teams |
| 2026-12-21 | Skill and pace gaps count for much less than in Harrow Bay | A side better by 20 won 97% of matches. The target is 76% |
| 2026-12-21 | Balance is measured with generated players at overall 70, in the mix of shapes clubs choose | 4-4-2 against itself scores more than the league does, and defenders with real attributes intercept more than Harrow Bay's sample teams did |
| 2026-12-21 | Starters' overall is 61.5 + 0.245 x reputation in Division 1, and 41 + 0.53 x reputation in Division 2 | Puts champions and relegated clubs near the plan's points targets |
| 2026-12-21 | Pace and stamina vary half as much as skill between levels of football | Keeps scoring similar in both divisions |
| 2026-12-21 | Bans: 1 match for a second yellow or every fifth booking, 3 for a straight red | The plan asked for fixed lengths without naming them |
| 2026-12-21 | Injuries last 1, 3, 8 or 24 matches | Fixed until the full injury system in M5 |
| 2026-12-21 | A loose ball counts as a completed pass only when it came from a pass | Statistics rebuilt from the event record must match the engine |
| 2026-12-21 | User: show player and team OVR, with context, wherever clubs or players appear | A league table means little without the clubs' strengths. Team OVR is the average of the strongest eleven in their positions, and is also given by unit. Potential stays hidden behind scouting |
| 2026-12-21 | New tactics are optional settings on top of Harrow Bay's | The 48 recorded matches still play out exactly |
| 2026-12-21 | Shots are judged by the defenders actually in the way, not by a fixed bonus for each style | The fixed bonuses are why the low block and high press were too strong |
| 2026-12-21 | Balls into the space behind the defence, and breakaways | Without them a high line had no risk |
| 2026-12-21 | Cautious and deep teams send a second man to the ball further from goal, attacking ones only close to it | Attacking had no price before |
| 2026-12-21 | Defenders watch a man who keeps getting chances: fewer passes reach him and he has less room | Lone strikers were scoring 50 to 70 goals a season part-way through this work |
| 2026-12-21 | A Defend duty does not move a centre-back | It pulled him behind the others and played strikers onside |
| 2026-12-21 | AI managers weigh form, a run of starts and (for some) youth when picking a team | Gives rotation: 17 to 18 players used at least 5 times a season |
| 2026-12-21 | A manager who changes style picks one that suits the club's strength | A random pick sent the third strongest squad into a low block |
| 2026-12-21 | Season ranges for top scorer (18 to 32), striker share, set-piece share and players used are Claude's own estimates | The plan does not name them, except 20% to 30% for set pieces |
| 2026-12-21 | User: player quality is emergent. Eight decisions are in Emergent Player Quality v2, section 2 | Quality has to be brought out by the coach, teammates and style |
| 2026-12-21 | Service from teammates is never a bonus | The engine already does it: midfielders and wide players 10 points worse cost an unchanged striker about 2 goals a season |
| 2026-12-21 | Conditions are judged against the player himself or what is normal for his position | Fixed thresholds followed club strength (correlation 0.87 to 0.90). Now 0.24 |
| 2026-12-21 | `attributes` hold what a player shows on an ordinary day. What he has built is 4 points higher (`builtOf`) | Existing worlds and team strengths stay the same |
| 2026-12-21 | Sharpness is measured against a player's own team when chances are shared out | Otherwise a team in good conditions became far too strong |
| 2026-12-21 | Opponents watch known scorers from kickoff, above 0.45 goals a match | Brought the top scorer in Division 1 from about 36 goals to about 30 |
| 2026-12-21 | AI managers are better teachers for some units than others, before staff arrive | Clubs were too alike for the same player to look different in them |
| 2026-12-21 | AI managers make up to two swaps when the whole eleven would show more | They see what the lineup screen will show everybody |
| 2026-12-21 | No Zustand, TanStack Table, dnd-kit or React plugin for Vite, although the plan names some | One small state file, plain tables and the browser's own drag and drop do the job. Fewer things to update |
| 2026-12-21 | The browser test uses an installed Brave, Chrome or Edge | No extra browser download |
| 2026-12-21 | A match plays forward about 8 match seconds ahead of the screen, and screens only get what the clock has reached | Key moments can be slowed down from their start, and nobody can look ahead. A change takes effect after those seconds |
| 2026-12-21 | A person who changes shape or style loses half of what the team had settled | Same rule as AI managers |
| 2026-12-21 | If the game is closed during a match, that matchday is played again from kick-off | Only finished matchdays are saved |
| 2026-12-21 | Your team sheet is kept between matches. The assistant replaces only men who cannot play, and says so | The user decides everything else |
| 2026-12-21 | The match picture lowers its own sharpness on a slow computer | A stutter is worse than softer edges |
| 2026-12-21 | After matchday 38 the save can be looked at but not continued | A new season comes with M3b |
| 2026-12-21 | The server listens on the same computer only | Joining over the network, with its checks, is M3 |
| 2026-12-21 | User: the first screen shows single-player saves directly, with one added button for multiplayer. Multiplayer leagues get their own saves | The brothers play together from M3 |
| 2026-12-21 | User: main menu modelled on Football Manager's, with multiplayer called Online. Layout only: the art is our own | Replaces the plain list of saves |
| 2026-12-21 | User: custom formations. A preset is only a starting point. In possession and out of possession are two separate formations, linked by the same eleven players. Players go on fixed grid spots (about 30). Each player has a role for each phase. One OVR blends both positions, with each shown on opening him. AI clubs use tested pairs | One formation that only stretches is too limited. Built the same day |
| 2026-12-21 | The grid has 25 spots: five rows and five lanes. The spots of a ready-made shape use exactly its old places | Every ready-made shape fits, labels do not overlap, and old matches play out the same |
| 2026-12-21 | Jobs without the ball are their own list of ten | Most of the 20 old roles do nothing without the ball, and every setting must do something |
| 2026-12-21 | User: three formations, not two. A base one for kick-off, used to pick the players, then in possession and out of possession | Replaces the two-formation version above |
| 2026-12-21 | A phase that is still the same as the base follows it when the base changes. One the user has changed stays as it is | A base is a starting point, and must not undo his work |
| 2026-12-21 | A ready-made shape is filled from the base: each man goes to the nearest place that suits his position | The formations are linked, so nobody should run without a reason |
| 2026-12-21 | In the base formation, one man dropped on another swaps with him everywhere. In the other two, a drag moves him in that one only | The base is where men are picked. Other places belong to one phase |
| 2026-12-21 | User: clicking one player and then another on the formation screen must not swap them. A click selects, a drag swaps | Looking at players must never change the team |
| 2026-12-21 | OVR still blends the places with and without the ball. The board shows what a man is worth in the formation on screen | The base only counts at kick-off, so it should not change how strong a team is |
| 2026-12-21 | AI managers line up in their shape without the ball, and pick for both phases | They have no base of their own yet. Their choices are measured this way |
| 2026-12-21 | No hidden penalty for a long way between two places. He has to run it, and leaves a gap until he is there | What can happen on the pitch happens on the pitch |
| 2026-12-21 | Changing a formation never changes the eleven. The assistant picks again only when asked, or when the style changes | The user has placed his men himself |

## Balance after custom formations
- Match targets, 2,000 matches a row: all 21 met. `effects`: every setting does what it promises, presets average 1.25 to 1.64 points. `conditions`: all met.
- Pairs, 450 matches each: 1.33 to 1.57 points against the same team with one formation (even is about 1.37). Three pairs that lost were found with 600 to 700 matches: two were replaced, and a balanced 4-4-2 keeps its shape.
- No odd shape beats a plain 4-4-2. Nobody back, no defenders or nine defenders all lose badly.
- 60 seasons: repeatable, no crashes or illegal teams. 2.84 and 2.58 goals a match. Best squad wins the title 40% (Division 1) and 33% (Division 2).

## Balance after M1c
- Match targets, 1,500 matches a row: all 21 met.
- Conditions check (`npm run conditions`): all met. The same striker scores about 11, 16 or 20 goals a season in poor, ordinary and good conditions.
- 60 seasons: repeatable, no crashes or illegal teams. Best squad wins the title 37% (Division 1) and 33% (Division 2).
- Presets against each other (75 matches a pair): averages from 1.25 to 1.64 points a match. None dominates.

## M2b: the match only looks different
- The user chose M2b before M3. Nets, ball and movements first, then they look, then stadium, light, crowd and replays.
- The engine did not change. `packages/server/src/ballpath.ts` fills in where the ball is between the engine's four steps a second, from the kick the engine has already decided. A test plays the same match with and without it and compares every event.
- A frame now has 72 numbers: three more ball points for each step, and three for a keeper's dive. Server and screens must be the same version, so restart the game after an update.
- Around a shot the keeper is moved for show only (`ballpath.ts`), never faster than a man can go. A saved shot is seen to end at his gloves, which can be up to a few metres from where the engine aimed it. The result is always the engine's.
- `packages/art/src/dive.ts` holds the sizes and the movement of a dive, for the server and the screen. A dive is drawn upright and turned on screen to point where a real body would. Seen along the goal line that cannot be read, so the camera faces the goal.
- At full match speed the ball stays on the grass, because flights last a few hundredths of a second there. It flies when the match slows down.
- The net runs on the screen only, and rests when nothing touches it.
- The player sheet is about twice as big as before in memory. Men who stand take one place in it, men who lie down or spread their arms take two.

## Still open
- The best squad in Division 2 wins the title 33% of the time. Wanted 35% to 50%, and 30 seasons cannot tell the two apart.
- Averaged over a season, the same player differs by about 4 points between his worst and best of ten similar clubs. Single matches differ by about 8.
- AI managers do not think about needs when they choose a system, only when they pick the team.
- Defending corners man to man, by zones or mixed makes no measurable difference yet.
- Man-marking a striker cuts his time on the ball by about 11%, but not his shots. Measured before M1c.
- Familiarity with the system stays fixed at 60 until training arrives in M5.
- Every season in the check is a fresh world. Following seasons, with promotion, ageing and youth, come later.
- Not run on Windows yet.
- M2: 60 frames a second on the user's M1 Pro. Not tried on the brothers' computers.
- AI managers have no base formation of their own: they line up in their shape without the ball.
- M2b: 60 frames a second on the M1 Pro. The nets and new drawings are not tried on a slower computer.
- M2: whether four minutes is the right length, and whether it is fun, is for the user to judge.

### M2b: touching the ball
- The engine keeps the ball 63 cm to one side of the man who has it, and tackles win it from up to 2.2 m away. The engine stays as it is. The server moves the shown ball, and sometimes the man, so that they meet (`ballpath.ts`), and `art/src/touch.ts` says where on his body.
- A screen is a few seconds behind the engine. Steps nobody has seen yet are changed once it is known who touches the ball, so a swing and a run-up begin before the strike.
- Fast forward shows only as many passes as the eye can follow (`client/src/match/relay.ts`). Each goes between men who really had the ball, in that order, but some in between are left out.

### M2b part two: stadium, light, crowd, replays
- Done: goal replays (`#repeats` and `#again` in `live.ts`, `Again` in `playback.ts`, cameras in `stage.ts`), and `time` (day, evening, night) in `LiveStart` in place of `night`. Chances that are not goals give way when a half is running out of time, so a slowed chance late in a crowded half is a little more likely to be a goal.
- Stands (`stands.ts`) follow the plan's levels 0 to 4. The number of seats drawn is about a quarter of the real capacity in a big ground: the share that is taken is right, the count is not.
- The camera of the live match sits where the south stand would be, so that stand is a low terrace until a replay, and then the whole of it is shown (`south` in `ground.ts`).
- The crowd (`crowd.ts`) moves on the graphics card. A computer that stays slow first gets a smaller picture, then fewer fans.
- Shadows are each man's own picture laid on the grass, pointing away from the light (`sky.ts`).

### PC only
- The game is for computers, 1280 by 720 and up (the user, 22 December 2026). Older styles for narrow screens stay, but nothing new is made or tested for phones.

### Watching (Calendar and Weather v1, step 3)
- What a screen shows is an `Eye` (`game.ts`), apart from the manager's `View` of his own match. `live.watch` takes the home club of any match of this kick-off, `live.leave` goes back to work.
- An AI match goes on the clock (`Playing.lives`) when somebody first looks at it. `LiveMatch.beside` catches up with the matches that kicked off with it, `enter` with the hour for one that kicked off earlier. That one takes its own break (`Day.early`).
- A live AI match gives exactly the result of the one played at once: managers look up at the same steps and work on their own copy of the notes (`watch.test.ts`). The scores others saw before stay true.
- Marks are for matches without managers, and not at the time of your own match. `#stops` is where time stops for somebody: his own match or a marked one.
- Nobody plays in a marked match, so whoever watches decides about speed and skipping. When all of them have gone, the rest is played at once and time moves on.
- Alone, you watch a marked match only. During your own match you can't turn to another one, because then the clock also waits for replays.

### One kick-off after another (Calendar and Weather v1, step 2)
- A matchday weekend is played one kick-off time after another. Each kick-off time readies its matches with the teams as they are at that moment, plays them, and closes them. The engine's `beginRound`, `readyMatches` and `closeRound` allow this. A whole round in one go gives exactly the results it gave before.
- The time of day is kept in the save (`save_meta.game_clock`, migration 6). Older leagues start at 9 in the morning.
- Single player: Continue stops at your own kick-off. Results from earlier kick-offs come in on the screen as the hours pass, and the rest of the weekend comes in with the next Continue. "Skip" shows them all at once.
- Playing together: one Ready plays the whole weekend in kick-off order. Each brother's match is live at its own time, and brothers who start together share one clock. The others can keep working on their own team meanwhile. We chose this over a Ready before every kick-off because the plan lets them carry on while a brother plays, and it keeps an evening to one Ready per matchday.
- A match without a manager that kicked off earlier and is still going at your kick-off is played beside yours, so its score moves with the clock. Everything that ends before your kick-off is played at once, in parallel.
- Matches decided at once are saved together, before the next live match and at the end of Continue.
- An evening takes longer: six scripted matchdays take 112 seconds instead of 37.

### The calendar (Calendar and Weather v1, approved 21 December 2026)
- The game has a real date, kept in the save (`save_meta.game_date`). Continue moves it to your next match, or to a day you pick on the Calendar screen. It never passes a match. Playing a match also moves the date to that day.
- In single player only for now. Playing together, the date moves with each matchday (step 2 brings Continue to multiplayer).
- Weather is Harrow Bay's: its chances for each season and its temperatures by month, worked out from the league's seed and the date (`engine/src/world/weather.ts`). It is never saved, so old leagues get it too. No migration was needed for this step.
- The forecast is right for the next three days. Further ahead it is now and then wrong, a little more each day.
- Trees and the fields around the ground follow the month, with Harrow Bay's colours: green in summer, red and gold in autumn, bare in winter, fresh in spring. They show mainly above the stands.
- Weather does not show in the ground yet, and does not change how a match plays. Those are steps 4 and 5.

### Kick-off times and daylight
- `engine/src/world/kickoffs.ts` works the times out from the seed, so old saves have them too and no migration was needed. The column `fixtures.date` still holds the Saturday of the matchday and is not read.
- Brothers do not share a kick-off (the user, 21 December 2026). Their matches still run at the same moment on the shared clock, each with its own time of day. So a brother who plays on Sunday sees the live score of a match that was "yesterday". That is the price of not playing one after another.
- AI matches are compared with the clock of the match that is on the screen (`others` in `#nowFor`).
- `client/src/match/sun.ts`: the sun's real position at 51.5 degrees north, with summer time. Sunset is within 4 minutes of London's on six dates. The drawn light never comes from lower than 16 degrees, or the grass would go black before the floodlights are up.
- After a matchday it is Monday (`todayOf`), when all results are in.
- 60 pictures a second on the M1 Pro while the light moves three times as fast as in a match.

### One-on-ones (tested)
- Before: 6.3 one-on-ones a match, 16% scored, 53% off target. Cause: markers did not stay between their man and the goal. New settings `goalSide`, `goalGap`, `alone`, `aloneTarget`, `crossCare`, all off for `HARROW_BAY`. The keeper's quality counts for more when he is alone with the striker (`clear` in `match.ts`).
- 140 matches at the settings just before the last change: 2.8 a match, 26% scored, 51% saved, 16% off target. All presets between 1.15 and 1.71 points.
- Two match view tests had to change with it, and the pictures did not. The replay test plays twelve matches in place of six (70% of goals get a replay over 30 matches, 74% before). The glove test now measures the real distance: it used to ignore how far in front of him the ball was.
- Final settings (`openness` 1.6, `skillSpread` 0.36), 140 matches: 3.3 a match, 27% scored, 50% saved, 16% off target.
- 100 seasons: repeatable, no crashes or illegal teams. 2.67 (Division 1) and 2.43 (Division 2) goals a match. Best squad wins the title 46% and 24%, wanted 35 to 50. Top scorer 32 and 29 goals.
- `calibrate` 1000: 7 missed. Between equal teams 1.51 goals a team (target 1.35, 1.49 allowed). Better by 10 wins 62% (58), better by 20 wins 81% (76). Kept: less strength in a match would make the title in Division 2 rarer still, and fewer goals would put Division 2 below its range.
- `effects` 200: every setting does what it promises, presets average 1.22 to 1.70 points (wanted 1.00 to 1.80).
- Player normals: 16 seasons, all within measuring error of `USUAL` and unchanged.
- Open: Division 2's best squad wins too rarely. Balanced clubs finish 2 places above their squad strength in every sample, the other styles 0 to 1.5 below.

### Multiplayer
- Planned in the Multiplayer (v1) document, one folder up. Same network only, replays never stop the shared clock, 3-minute ready timer, handover by file. Approved by the user on 21 December 2026.
- Step 1, seats (`Seat` in `store.ts`): what belongs to one person lives in his seat, everything else in `State`. Game functions take `me`. The seat comes from the connection (`seatOf` in `http.ts`), never from the message.
- Checked against the version before: six matchdays give the same fingerprint, and a version 2 save opens and plays on.
- Reports moved from `fixtures.report_json` to the table `reports`, because two brothers who meet need one each. The old column is no longer read.
- Live matches with several managers are refused until step 4. `LiveMatch` still has one `side` and one `sheet`: for two brothers in one match (step 5) it needs both, and `LiveNow.sheet` must be the reader's own.
- Step 2, joining (`room.ts`, `http.ts`): every message passes `Room.run` before the game sees it. The door on 127.0.0.1 is the host's own and always open. While somebody hosts, a second door opens at each home network address (private IPv4 only, no VPN or virtual machines), and closes again after.
- Being the host means sitting at that computer (`Link.local`). A guest can never take seat 1, not even with the host's PIN.
- Host names are checked as well as origins, so another website cannot reach the game under a borrowed name.
- PINs are stored scrambled (scrypt), browser keys only as fingerprints. Five wrong tries from one computer mean a minute's wait.
- A page from an older version reloads itself (`hello` with the page's own file name).
- The lobby before the start lives in memory only: if the game stops, it is opened again.
- The locked limit of 1 point between starting clubs is not reached with six clubs to choose from (1.8 on average).
- Step 3, ready (`waiting.ts`): pure rules that get the time from outside. `room.ts` keeps one alarm for the next moment something can change. Who is ready lives in memory only, the time limit is kept in the save.
- Nothing starts while nobody is ready, not even when all are away. A ready manager whose connection drops stays ready.
- In a league played together an illegal saved team is repaired before kick-off, since nobody can be asked. Playing alone still refuses it.
- `kickoff` and `quick` are refused while hosting. A matchday together goes through `Game.matchday`.
- Step 4, one clock (`day.ts`): every `LiveMatch` keeps its own pace within the half and `Day` only stops and starts them. Halves differ by less than 5 seconds, and whoever is first waits. `Game.together` runs it, `Game.matchday` (by result) is only used by tests now.
- `LiveMatch.shared` turns off everything that would stop one match alone. Single player behaves as before.
- Whoever is away or disconnected is not asked in a vote and not waited for at the break.
- The replay window is a second camera in the same scene (`#beside` in `stage.ts`), not a second ground: 61 pictures a second with and without it on the M1 Pro at 1440 x 810. The program itself used 39% of one core in the first seconds of a matchday, AI matches included. The brothers' computers are not measured yet.
- Step 5, brother against brother: `LiveMatch` keeps `sheets`, `timeouts`, `changes` and the change on its way for each side. `now(seen, side)` is the only thing that is sent about a match, and `null` is a spectator. Energy is 0 for men who are not yours, also against AI clubs, because no screen used it.
- Watching belongs to the manager, not to the browser: all his screens turn to the other match (`live.watch`, then the news `kickoff` makes them ask for it). Nothing is sent in between (`hold`), so pictures of two matches never mix.
- A watcher can still call his own timeout, vote and change his own team. Only the screen hides that last part.
- Step 6, evenings: migration 5. `save_meta` knows the host's seat, the league's own id, the number of this copy, whom it was handed to, and whether it is a file on its way (`sealed`). `humans.seen` is the last matchday somebody was there for at the end, or has caught up with.
- Copies: handing over gives the file number n + 1, taking back gives the old copy n + 2, so the file is then too old. The file is finished before the old copy is closed, and gets its name last, so there are never two that can be played.
- A file is refused if it was not handed over, is damaged, is from a newer version, is meant for a brother and opened on the giver's own computer, or is not newer than the copy that is there. An older copy it replaces goes to `backups`.
- A browser keeps its memory for each address apart, so "this browser has played on a newer copy" only works at an address it has used before. It cannot notice an old copy at another brother's computer. What protects there: a handed copy cannot be hosted, and each computer compares the copies it has.
- The league file travels over HTTP at `/league`, only on the host's own door (localhost), and only for a page that came from there.
- Step 7, full test: three whole seasons (seeds `evenings`, `rain`, `snow`) without anything wrong. After every matchday it checks that all see the same table, that reports agree with the results, that no pictures are missing, and that nobody is sent another one's team sheet or energy. At the end it counts both tables again from the results and compares the save after a power cut. The game ran 40 times faster than real time, on one Mac. The server settles at 500 to 850 MB.
- One browser through live matches in a row: 61 pictures a second in each, and the old 3D views are cleaned up. Measure this without `waitForSelector`: its handles keep old pages alive and look like a leak.
- Still to be tried by the user: three real computers on the home network.
