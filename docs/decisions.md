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
| 2026-12-22 | User: Home fits on one screen, without scrolling, from 1280 by 620 up. The match card takes the height that is left, and small extras go first | Minimal and informative |
| 2026-12-22 | Four places in the header: Home, Team, Squad, Season. Table, fixtures, calendar and top scorers are tabs of Season | Each fact has one place |
| 2026-12-22 | The screens follow `design/ui-prototype-v2.html`, except that with a bench player chosen a click on the pitch still only selects. Dragging or the lists beside it change the eleven | Keeps the earlier decision that a click never swaps |
| 2026-12-22 | `team.tries` works out up to 40 teams in one question and saves nothing. Home and Team use it to say who would do better | Every "+5" shown is what the server would really give |
| 2026-12-22 | In a match a substitution or a swap is chosen first and made with a second button | It can't be taken back, and the lists beside it say what it brings |
| 2026-12-21 | Gegenpress preset added as a 6th style: max mentality, max press, high line, three attacking ideas | Gives the user a dominant all-out tactic; AI clubs with high reputation can also adopt it |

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

### Weather you can see (Calendar and Weather v1, step 4)
- `underfoot` (`engine/src/world/weather.ts`) works out from the days before how wet, muddy and snowy the ground is. Nothing is saved. Step 5 should use the same numbers, so that what is seen and what is played agree.
- `LiveStart.weather` carries it to the screens. Without it a match is sunny and dry, exactly as before.
- `climate.ts` holds the sums (light, fog, coats, breath), `turf.ts` paints water, mud and snow on the pitch, `falling.ts` draws rain, snow, spray and breath. Both ways to draw the players have the same weather.
- The pitch is cleared when it stops snowing, so an orange ball and white grass are only there on days with snow. Roofs and fields stay white.
- Fog is measured from the ball, not from the camera, so every camera sees the ball.
- A slow computer gets less rain and snow before it gets a smaller crowd.
- Measured on an M1 Pro with the frame limit off: 390 to 420 pictures a second in rain, storm, snow and mud, 390 to 450 in sunshine. Not measured on the brothers' computers.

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

### Matchday graphics (M2c, step 1)
- One scoreboard (user, 22 December 2026). The first version hid the score bar on a goal and showed a dark board of its own, C2. The user wants the old bar kept, and the goal adapted to it: the bar itself opens (`Scoreboard` in `graphics.tsx`). Do not add a second place that shows the score during play.
- Planned in Matchday Experience (v1), approved by the user on 22 December 2026 with the designs in `design/matchday-concepts`: A3 for the small cards, C2 made smaller for goals.
- What a graphic says is noted at the moment it happens (`#explain` in `live.ts`), because men change places and numbers of the season move on. It travels with the event, so nothing arrives before the clock has reached it.
- The man with a chance is named when he strikes the ball, not when the key moment begins: before that it would give away who shoots.
- Season numbers in `LivePlayer` are from before the match. The screen adds today's.
- Order: goal, red card, injury, substitution, yellow card, goals elsewhere. A goal never waits, others leave each graphic at least 2.5 seconds, and what waits longer than 10 is dropped. The rules are in `client/src/match/queue.ts`, without a clock or drawing, so they can be tested.
- A difference from the plan: the open bar stays for its 4.5 seconds when the replay begins. The replay starts less than a second after a goal, so a board that shrank then could not be read. It covers the stand and not the goal mouth.
- "A 1 in 12 chance" is said from 1 in 12 upwards. At 1 in 10, about 30% of all goals had it. Of 74 goals, 22% are at or below 1 in 12.

### Celebrations (M2c, step 2)
- The engine does not know about them. `server/src/celebration.ts` picks one from the facts of the goal (`cheerFor`, first reason counts) and moves the scorer and his team in the 13 steps the engine leaves after a goal. Of 60 matches, all events and scores are the same as before.
- Extra pictures (up to 20 steps, 3 seconds) are made in advance and sent once, when the half has room. They come between two frames, so frame numbers stay the engine's steps. Then the replay, then a cut to the kick-off: the 7 steps in which everybody walked back and was then put in his place are no longer shown.
- How often a goal is shown again is decided before the celebration gets longer, and kept. Deciding it again afterwards lost the replay of late goals.
- The football left in a half is an estimate, so a longer celebration and a second replay need 10% to spare (`LIVE.margin`). Without that, 1 of 120 halves took 124.3 seconds. Now 0 of 300 are over 124, and the longest is 123.5. About two thirds of the goals get the longer celebration. In 60 matches with 156 goals, 118 were shown again (117 before), 101 of them from two sides (107 before).
- At the kick-off after a goal the engine pushes whoever is still upfield onto the halfway line: all 10 outfield men of the team that scored, in a row. The cut from the celebration made that plain to see. Now they are seen in their places (`#lineUp` in `live.ts`) and run from there to where the engine has them, sooner if the ball comes near. Only the picture differs: 60 matches give the same results.
- Playing together, the replay stays in its corner and the celebration comes off that match's own half. Nobody can skip it there.
- "Against a brother" means that both teams have a manager of their own. "From distance" is 25 metres, like the graphic. After "third goal" a fourth one is a goal like any other.
- The plan's "point" is drawn as a hand on the badge. Both new gestures are worked out in `motion.ts`, not recorded, so `men.bin` did not change.
- The place in front of the scorer stays open and opponents keep 3.6 metres away, or he could not be seen.
- `/celebrations.html` shows one real goal of each kind. The game never opens it. `npm run celebrations` makes the goals again, which is needed after a change to the celebrations or to the frames.

### Line-ups and walk-out (M2c, step 3)
- The match knows nothing of it. `walk-out` is a phase of the live match before the first step, so results are the same with and without it (tested). It lasts 38 seconds and one more at the start, because the screens need that second to build the ground (`LIVE.walkOut`, `LIVE.lead`). `Game.walk = 0` leaves it out in tests that are about something else.
- What a card may say is `LineCard` in `protocol.ts`: the formation for the kick-off, the captain, place, last results, and name and face of a brother. A test checks that nothing else is in it. The other two formations are part of the plan and are not told.
- The line-up cards follow a video the user sent (23 December 2026): concept J of the design page. `match/cards.ts` says who is on which card, how he stands and when each card comes. `CARDS` and `LENGTH` in `walkout.ts` must fit `LIVE.walkOut` on the server (tested).
- The players on the cards are photos (`photo` in `portrait.ts`), taken one after the other in the studio of the menus while the teams walk out. That takes about 3 seconds for both teams, and the walk-out stays smooth. The ground is not drawn while the cards cover it. Where 3D is not wanted or not possible, the drawn players stand there.
- With five in midfield and one striker, the two outside stand with the striker, so that no card has more than six men. A shape without a striker puts whoever plays furthest forward on that card.
- A card has the colour people know the club by (`mainOf`), not the darker one for white words (`deepOf`): orange turned brown. Number colours are chosen by contrast.
- Nobody can change anything until the clock starts. Otherwise whoever sees the other line-up could answer it before the kick-off.
- Skipping is the same command as at half-time (`live.resume`). On one clock it ends when every brother who is there and may touch the clock has pressed it.
- Presentation (Full, Short, Off) is kept by each browser. Short and Off press skip by themselves.
- `client/src/match/walkout.ts` works out pictures like the match's own from the seconds since the start, so every screen shows the same, and 3D and drawn players need no second way of moving. The last two seconds end exactly at the first picture of the match, so nobody jumps.
- The handshake is a new pose at the end of `POSES`, so the numbers of the older ones stay.
- At a kick-off the other team is seen outside the centre circle until the ball is kicked (`#lineUp` in `live.ts`). The engine puts its striker one metre from the ball. Only the picture changes: events and scores are the same. Still open: after a goal, a man who is far from his place and meets the ball at once is seen running too fast (96 of 53,724 steps in 20 matches, the same as before this change).
- The tunnel is a hole in the main stand (`Hole` in `stands.ts`), not a box pushed into it: whatever is lower than its roof is left out there, seats too. A test looks for anything left inside, at every size of stand.

### Full time (M2c, step 4)
- The ending belongs to the screen, not to the match. The server finishes and saves the matchday first and only then sends `over` or `ended` with `end` (player of the match), so closing the page during it loses nothing (tested by reading the file again). A page loaded again during the ending goes on without it.
- Each brother skips his own: Space or a click leads to the card, once more to the report. Alone the card stays until he goes on. Playing together it goes by itself after 20 seconds, and after 8 when his next match is called.
- Win and defeat share one ending: 3.4 seconds of the winners, 2 of the losers, then both teams thank the fans. After a draw they shake hands. *Short* shows only the card, *Off* goes to the report, a quick result has none. A computer that cannot draw 3D gets the card.
- Player of the match: the highest rating of both teams among men who started or were on for the last 25 minutes or more. Equal ratings: more goals. It is worked out for the card and not saved.
- "Chance quality" is on the card in place of "Expected goals", as everywhere else in the game.
- The award is our own shape, an upright plaque with a gold edge, a star and "Player of the match" on it. It was a golden ball on a stand first, and the user found that it looked like a trophy a team wins. He holds it with the movement of a man who carries the ball, and looks at the camera.

### Together (M2c, step 5)
- `presentationSetting` has two keys, `bl-presentation` and `bl-presentation-together`. Both begin with Full. For one evening (24 December 2026) together began with Short, to save time. The user's brothers then never saw the whole of it, and he wants them to. The same setting decides about the ending.
- The walk-out holds at its first second until every screen that is there has said `live.drawn` (`Stage.seen`, once its picture is shown), at most `DAY.hold` (10 seconds). A screen five times slower needs about 4 seconds. `walkClock` waits with the server while the time is below zero.
- `Day` counts how long somebody who was here has been gone. For `DAY.grace` (8 seconds) the kick-off and the second half still wait for his answer. Votes do not wait for him. Somebody who was never here, or who is away, is not waited for at all.
- `MatchNow.soon` marks the matches whose teams are coming out. The match's own clock already says 1 then.
- Tested in three browsers (`online.test.ts`): Leo's match first, then Dan on Short against Sam on Full with Leo in the stands, a page loaded again in the middle, and somebody who goes away.

### Real proportions
- Everything on the pitch has its real size, in every camera: ball 22 cm across, goal 7.32 by 2.44 metres inside its 12 cm posts, spots as big as the ball, lines 12 cm. The ball was 30 cm, and in the Tactical camera men and ball were one and a half times as big. Beside realistic men the user found that wrong. Never enlarge one of them to make it easier to see: bring the camera nearer.
- So the automatic camera has a picture of its own between the big moments: nearer than Tactical, and it follows the ball. Since the four-minute halves it stands beside the pitch and moves faster the nearer the ball gets to the edge of the picture. Replayed over three matches the ball is out of the picture less than 0.1% of the time (4% with one fixed speed), and in highlights 0.1% to 0.2% (1.3% to 3.3%). Check it again after a change to the clock or to how the ball travels. Tactical still shows the whole pitch.
- The sizes are the same for the drawn players.

### Shirts and shorts move (3D players)
- It is for the eye only, in `match/cloth.ts`. Five loose places (the shirt's hem, two sleeves, two legs of the shorts) hang on springs behind the body. The graphics card bends the cloth there, lets the wind of his own run fill it and draws folds where he bends, turns or lifts an arm.
- Not a full cloth simulation: 22 men in two pictures at once have to run on an ordinary computer. A place never goes further than 6.5 (sleeves) to 12 centimetres (hem), and hardly into the body.
- The 32 numbers for a man travel behind his bones in the same picture (`Man.loose`), so men can go on sharing materials. A place on the clothes is known by where it is on the base man (`home`), so folds sit alike on every build.
- Shadows use the same movement (`Wardrobe.shades`), or the cloth would lie in its own shadow.
- Men under 60 points high on the screen get none. Folds fade out when they get finer than the picture can show.
- The live match and a replay beside it each have their own `Cloth`, like their own `Mover`. A cut or a jump starts it at rest.

### People: faces, hair and builds (3D Players v1, step 3)
- There is one base man and 96 changes to his shape (`men.json`), and `recipe` in `people.ts` mixes them for each player. The three finished men are gone. His bones move with his shape, so all movements still fit.
- Everything comes from the saved look and his number, so nothing new is saved and no message changed. The words of the drawn face (nose, mouth, eyes, jaw) and its sliders steer the 3D one, and his number adds the rest. The two are related, not copies.
- Height is 1.815 metres times the height in his look, between 1.66 and 2.00. A keeper gets 5.5 centimetres more. This is only for the eye: the engine doesn't know it.
- Short hair and beards grow out of the skin in layers (20, 7 and 3 on the head, by level of detail). MakeHuman hair is used for three cuts only. Locs, bun and the back of a mullet are made for the game. All 15 hairstyles of the drawn players have their own.
- Edges of hair and beards cover part of a pixel (`alphaToCoverage` in `furred`). All or nothing looked grainy.
- On `/players.html` the men get no second collection of movements, or some lean on their knees and their face is out of the picture.
- Differences between faces are kept moderate. With stronger ones many men looked grim or carved.
- Twenty painted skins (six at first) are tinted to the eleven skin colours of the drawn players. `complexion` in `people.ts` picks one by colour, age, stubble and freckles; his number decides between those that fit. A scar is rare. Skins with make-up, or with a full beard painted on, were left out.
- The face shapes got only a little stronger (0.36 to 0.40). At 0.52 many men looked like caricatures.
- `/players.html` shows two whole squads. The game never opens it.
- Measured: foot and ball still meet within 6 centimetres for the shortest and thinnest, the tallest and heaviest, and an average man. 120 pictures a second at 1920 by 1080 on the M1 Pro, as before, and the same with twenty skins.

### 3D people in the menus
- Wherever a whole person was drawn (both men on Home, the player card, the manager behind the main menu) he is 3D now. Faces in lists and messages stay drawn: they are 34 to 96 pixels.
- `match/portrait.ts` is one studio with one graphics context for all of them. It photographs each man and copies the picture to a canvas on the page, 30 times a second. It keeps six men, and clears itself after a minute without any.
- He stands still on a slow computer (more than 16 milliseconds a picture) or if the system asks for less movement.
- "Players: Drawn", no 3D, or a missing file: he is drawn as before (`figure.tsx`).
- Hair is partly see-through at its edges, so the studio first keeps where nobody is and turns that round at the end. Otherwise the page showed through his head.
- Managers come from `boss.json` and `boss.bin` (`bosses.mjs`), 5 MB, loaded only for the main menu: a suit, women's hair and one change that makes a woman of the base man. The face shapes were made for men, so a woman gets 30 percent of them.
- What a manager wears is `Look.wear`, chosen when he is made (`Myself`) and kept inside his look in the save. So every screen and every brother sees it without a new message or migration, and an old save keeps the suit. `wearOf` checks what comes in. `clothes: 'suit'` means "what this manager chose".
- `match/outfits.ts` paints the 3D outfits. Jumper and tracksuit are one piece from `boss.json`, the tracksuit with a collar on top.

### More movements for the 3D players
- 37 more movements, all chosen on the screen in `motion.ts` (`fits`, `#idea`, the legs in `step`). The engine did not change, and results stay the same.
- What a man does depends on what really happens: how far and how high a kick goes, how high the ball comes, how far he is from goal, who stands near him. Where nothing decides, the player does: everybody keeps his own walk, jog and run.
- The server tells two more numbers in every frame (`FRAME.touch`): how far a kick goes, and how high a keeper on his feet meets a ball and whether he holds it.
- For the eye only, `ballpath.ts` now sends headers at four heights (jumping in a duel, standing, normal, and a diving one for some that do not go in). A keeper throws or punts a ball he holds, where it used to drop to his feet first. About one free clearance in two from a high ball is a volley, which comes to one in five matches; the engine never has a shot from the air that is not a header, so there are no volleyed shots.
- A man who dives at a ball stays where he lands for seven steps and then catches up. Without it he was pulled along the grass.
- A first touch, a trick past an opponent, shielding the ball and a call for it are the screen's own idea. They never move a man, lose a ball or say that anything happened. A first touch is left out when the ball ends up on his other side, because it would roll through his legs.
- A man who is fouled goes down, a booked one argues, and the nearest defender claps after a big save.
- A scorer's own favourite is one of seven now, by his number in the world (`OWN` in `celebration.ts`).
- Seven new poses have no drawings. The drawn players do what comes nearest (`LIKE` in `characters.ts`).
- Kicks have no slow start in the match: only the last half second before the touch is ever used.
- Tipping and punching a ball are rare, about one in ten matches each: most saves are dives.
- Measured on two recorded matches: a standing foot does not slide, foot and ball meet within 6 centimetres, 120 pictures a second at 1920 by 1080 on the M1 Pro. The movements file grew from 4.3 to 5.5 MB.

### 3D players (3D Players v1, step 2)
- Server, engine and messages did not change. Both kinds of players get the same places, poses, strikes and dives from `stage.ts` (`Drawn` in `figures.ts`). `flat.ts` is the old drawing, moved: 13 pictures of two recorded matches, replays included, are the same to the last pixel.
- A man stands where the match says, except around a strike: then he is moved by up to 0.65 metres for about half a second, so that his own movement meets the ball. A real kicker's hips are further from the ball than those of a drawn one.
- The ball is moved on the screen only in two cases: ahead of a man who runs with it, or his feet would go through it, and into the hands of whoever holds it.
- Movements run 1.7 times faster than they were recorded, like the match itself at its slowest.
- A foot that stands is locked in place and leaves the grass early when the leg cannot reach it any more. That was the difference between 14 centimetres of sliding and none.
- The program picks the level of detail by how high a man is on the screen: over 260 points, over 74, and below. In fast forward from far away hands and feet are not corrected.
- One light throws the shadows, the sun or the floodlights. The four faint shadows of the drawn players at night became one.
- On a slow computer first the picture gets smaller, then there are fewer fans, then the men are simpler and replays lose their blur.
- Until the men are loaded, and if they cannot be loaded, the drawn players play.
- Shirts are 1024 by 512. A bigger one for close-ups was planned and left out: the closest replay does not show the difference.
- Speed on the M1 Pro at 1920 by 1080: 115 to 120 pictures a second in every camera and replay. The brothers' computers are not measured yet.
- Everything a replay needs is prepared with the first picture of the match (`#warm`). Without it, the first change between play and replay stopped the picture for an eighth of a second.
- Tests run five files at a time. With nine, the short server tests ran out of time on a busy computer. The season test may take seven minutes, it needs about four and a half beside the others.

### Taking on a defender (22 December 2026)
- Before: "dribble" only meant carrying the ball. Nobody ever tried to beat a man; only defenders acted, with tackles.
- Now a player on the ball can take on the man in front of him (`takeOn`, `contest` in `match.ts`), one of three ways: a feint (technique), a push past him (pace) or a cut inside from the wing. He leans one way for half a second, then he is past, loses it, or is fouled.
- Whoever gets past really is past: the defender is a step slow, and the attacker runs around him into the space. After three quarters of a second he was goal side of his man in 493 of 508 cases.
- The chance comes from technique and pace against defending and pace, tiredness, the next defender's cover, how many stand behind, and the distance to goal. The last man in front of the keeper holds off (`takeOnLast`).
- Defenders learn to watch a man who keeps running at them near goal, by the same rule as for shooters (`tries`).
- A player and his team wait a while before the next one (`takeOnRest`). Without it a side facing another style tried 60 to 100 a match, while mirrored teams, which `calibrate` uses, showed only 20. Check such things against every preset.
- Who does it: the best dribblers of a team (`takeOnFlair`), wingers, "likes to dribble", "run". Those told to play simple hardly do.
- Measured: 13 to 27 a side in a match, about half won. A 92-technique winger tried seven times as many as a 45-technique one.
- In the record: action `dribble` with `past`, `lost`, `fouled` or `held` (the referee waved play on), the defender in `second`, and `factors.move` 0 feint, 1 push, 2 cut. A lost one is also a won tackle. `kept` is still a plain carry.
- Moved with it: `openness` 1.56, `foulRate` 0.022, `seesOffside` 0.24, `boxCaution` 0.68. All `takeOn…` settings are 0 for `HARROW_BAY`.
- Touches and ratings by position moved by less than 5%, so `USUAL` was left as it is.
- Ball drawing (`ballpath.ts`): a close shot over the bar no longer climbs for ever, a goal settles deeper in the net, and a keeper no longer covers more ground than he could from a point-blank shot.
- 50 seasons (25 a division): 2.54 and 2.33 goals a match (2.67 and 2.43 before, wanted 2.4 to 3). The best squad wins the title 24% and 32% (46% and 24% before, wanted 35 to 50): together 28% against 35%, which this many seasons cannot tell apart. Open: goals in Division 2 are a little low.

### More recorded movements for the 3D players (22 December 2026)
- The user asked for the relevant ones of the 4,389 `animx` clips in the game, knowing that they belong to Konami (see `public/men/SOURCES.md`). They are in two files of their own, so they can be taken out without touching anything else.
- The match still decides everything. The rules in `motion.ts` choose the kind of movement as before. `Library.pick` then takes the recording of that kind that fits best: the least turn before the ball goes off, his speed, the height of the ball, and some luck.
- Left out: crowds, bench, menus, short jostles for the ball, and clips that jerk, slide or miss the ball on our men.
- A man who falls waits on the ground until the match lets him go, and then gets up.
- If the bones in `men.json` change, run `node game.mjs` in `animx/preview-source` again. Until then the game plays only the old movements.

### Movements that fit what happens, and a referee (22 December 2026)
- The user asked for more of the recordings, a choice of movement that looks natural, and a referee. 1,040 movements are in now (before: 667). The match results do not change: all of this is only drawn.
- Before, a player played a receiving movement for 2 of about 110 passes in the matches measured. Now for about nine in ten, on the run, standing, or with chest and thigh.
- New kinds: turns, starts, stops, turning on the spot, swerves with the ball, shoulder to shoulder, jumping over a tackle, stumbling after losing the ball. Turning, starting and stopping movements play only in close views. Whoever is near the opponent with the ball, and a keeper, goes sideways and backwards with his eyes on it.
- `Drawn.next` says where a man is going a moment later, so that a turn begins with the turn and not after it. A recording that has just been played costs more in `Library.pick`, so the same one does not come twice in a row.
- The referee is place 22 in `men.ts` (`REFEREE`) and moves by himself in `referee.ts`. He is not in the engine: no pass hits him and he decides nothing. He follows the ball from about 15 m, whistles, points for fouls and goal kicks, points after a goal, and holds up the card. His kit is black, or another colour when a team wears black. There are no assistants, because the user asked for a referee.
- A red card comes before everything else the referee has to show. Whoever is sent off stays where he is until it has been up (`Referee.books`), then walks to the side by himself (`#leaves` in `stage.ts`). For a second yellow (`LiveEvent.again`) the referee shows the yellow card first and then the red one. While somebody is sent off (`Referee.sends`) the camera keeps the referee and the ball in the picture, because on fast-forward the ball is far away before the red card is up.
- The second half counts as a jump of the clock (`LiveMatch.cuts`), like the kick-off after a goal.
- When one movement ended and another began at once, a man's turn was lost for a moment and he flipped (`#snap`). Fixed.
- Left out: recordings that turn or land too abruptly on our men, and the wilder stumbles.

### Dribbling movements for the 3D players (22 December 2026)
- The user asked for them from the `animx` clips. 75 are for getting past an opponent: 18 feints, 21 pushes past him, 14 cuts, and 22 shows of skill (roulettes, elasticos, rabonas). Five more are steps with the ball at his feet, which go round and round for as long as he runs with it.
- They play only when the match says so. `FRAME.trick` (four numbers, so a frame is 82 long) carries who, which of `TRICKS`, how far he turns and how many steps it is until it is decided. The engine did not change. The guess "an opponent is near, so a trick" is gone.
- The server is a few seconds ahead of the screens, so a trick begins up to a second before he is past or loses the ball, and its key moment comes together with that (`key` in `moves.json`, `begun` in `motion.ts`).
- The recording is taken that turns about as far as he really does. What it turns by itself is taken off the way he looks (`course`), so he is not turned twice.
- A show of skill is for men with more than 59 technique at that moment, tired legs counted: about one in fourteen take-ons. The best in a match have 60 to 65.
- The ball is at his foot whenever the recorded man touched it (`#rolling`). A foot that swings by pushes it aside instead of going through it, and it does not hop from one movement to the next.
- Left out: turns back, flicks, lifts, and clips in which a joint jumps on our men.
- They also play between the key moments, as long as the match runs at 24 steps a second or less. Faster than that a trick is over before anybody sees it, so he just runs. With the pace of 22 December about one take-on in twenty is slow enough (18 of 382 in six matches).
- The match does not slow down for a good take-on. The user was asked and chose to keep the pace (22 December 2026). Since 23 December 2026 the whole match is slower, because the user found it too fast to follow: see "Slower matches, a real ball, two feet". A take-on still gets no slowdown of its own.

### Matches that look like football (22 December 2026)
- Players said that keepers stand wrong at set pieces, matches are not coherent, misses are absurd, decisions baffling, and that a match looks like ready-made cutscenes in which their tactic cannot be seen. `calibrate` had never shown it, because it only counts totals. `npm run flow` now checks how a match looks. Run it after every change to the engine.
- Crowding: during every pass along the ground the nearest opponent ran to the spot where it would arrive, from anywhere (`reads`), and the chaser stood 0.7 m from the man on the ball (`jockey`). 93% of passes were made with an opponent within 2.5 m, and the ball changed sides about 620 times a match. Now about 330, and 37% of passes are made with nobody within 3 m. A side sits in its shape until the ball reaches the zone its pressing says.
- Decisions: 40% less luck (`muddle`). That alone changed nothing about the flow.
- Keepers (`keeperSpot`): on the line from the ball to the goal, always between the posts, near the middle for corners and crosses. How well he stands now counts in a shot, and goals go in on the side he leaves open.
- Free kicks near goal have a wall (`wall`). Whoever takes a set piece is chosen at the whistle and walks to the ball (`walkUp`). Before, he was put there.
- Misses fit the distance (`nearMiss`). Before, every miss was 0.8 to 5.8 metres wide, from any distance.
- Tactics: `lineStep`, `directness`, `haste`, `breakPush`, `breakBonus`, `breakDrive` further apart. High pressing against sitting off: about 80 pressures high up the pitch against 8 (78 and 70 before).
- Every new setting is off for `HARROW_BAY`: the 48 recorded matches are unchanged.
- The clock (changes the plan, Match Engine Model 6): the user wants "an actual match, just fast-forwarded, and I get to see specific highlights". A half lasts four real minutes instead of two. 2x is a two-minute half. The speed changes smoothly and follows the play: attacks slower, goal kicks faster (`#fast`, `LIVE.near`, `LIVE.out`). A key moment starts where the side won the ball, at most 16 match seconds before the shot, first at 4.5 times normal speed and then at 1.7. The engine works 19 match seconds ahead for this.
- A change could wait up to 9 seconds because of that, when a key moment was already worked out. The user wants it quicker. Now the clock runs through a key moment faster while a change is on its way, so that it arrives within about 5 seconds of play (`LIVE.word`, `#hurry`). Working less far ahead was not chosen: a chance would then be seen coming too late to slow down for its move. A goal, its celebration and its replay still come first.
- One camera for the whole match in Auto: it stays beside the pitch, further back while the match is fast. Up to 18 times normal speed (`SEEN`) every real pass is shown. Above that `relay.ts` still picks some.
- `USUAL` measured again over 4 worlds, 8 seasons: 10% to 25% fewer touches for most. `smallPraise` 0.42, so that ratings are where they were. A through ball that is cut out no longer counts for whoever wears the interceptor's number.
- Open: passes completed are 84% (target 80%, the best real leagues are at about 84). The best squad wins the title less often than wanted, as before.
- The second man at a short corner now walks over too (`Dead.sh`). He used to appear there. `test/football.test.ts` guards all of this.
- A keeper beaten by a goal is planned with the ball's curl and real height: in 2 of 152 goals the ball went through his gloves.

### Weather that plays (22 December 2026)
- Calendar and Weather, step 5. `match/elements.ts` turns the day's weather into the few numbers a match needs (`pitchOf`, `forces`). `readyMatches` works out the weather itself (`Ready.weather`), so live matches, matches in other threads and `npm run seasons` all get the same. Nothing is saved.
- Nothing is a bonus: every effect moves the ball or a man. Wet: passes along the grass run faster, first touches fail more, a defender who turns at speed can fall (`slip`), a keeper cannot hold a wet ball (`spill`). Heavy: a pass dies on its way and an opponent has time to step in (`steal`), everybody is slower and tires faster. Snow: heavy, and players misjudge high balls (`blur`). Heat above 24°: tiring.
- The wind has a direction (`blows`). It turns at half-time, because the teams change ends, and rain and snow on the screen follow it. A high ball drifts bit by bit, so nobody knows at the kick where it comes down. Shots are not moved: the plan speaks of passes, crosses and goal kicks. An ordinary breeze (up to 7 m/s) does nothing.
- The first version of mud made passing easier: a slower ball gave the receiver more time. So the ball is hit as hard as ever and stops short.
- About 57% of matchdays have no effect at all. On those a match is exactly the match it was before, also in its random numbers. With `HARROW_BAY` settings no weather does anything.
- `npm run weather` measures it. Home shows what the pitch will do, by the forecast, and the line at kick-off what it does.
- AI managers do not change their tactics for the weather. The plan does not ask for it.
- Measured again after open-play crosses were added the same day. The weather settings did not need to change.
- The kick-off line leaves out the attendance when it says something about the pitch, so that it never grows into the buttons above it.

### Full test of the calendar (22 December 2026)
- Calendar and Weather, step 6. `npm run evenings` now also checks: every match has the same date, time and weather on every screen, in the fixtures and in the calendar; kick-offs come in order; no result is known before its kick-off, and none is missing long after it; a marked match is really shown; and nothing that was once told changes later, not after a power cut and not on another computer.
- It also cuts the power between two kick-offs of one weekend. What was played stays played.
- Three full seasons (seeds `evenings`, `family`, `brothers`) and three of ten matchdays (`rain`, `snow`, `wind`): nothing wrong. No change to the game was needed.
- The script had two faults of its own. It could stop after a power cut when only the managers' matches were left to mark. And twice, on an overloaded computer, it said that a manager gone for over a minute was still "lost". Measured apart, six times around half-time, the assistant takes over after 60 seconds each time. The script now waits for fresh news before it judges; the exact cause was not caught in the act.
- The server's memory goes up and down between about 350 MB and 1.1 GB in a season and does not keep growing.

### What comes of a dribble, and crosses in open play (22 December 2026)
- The user asked what dribbles lead to. In 800 matches: 5% into the box, no cross at all, 10% a shot, 1.2% a goal. Nobody crossed in open play: a man out wide had about 90 chances a match to do it, and always counted it as worse than nothing (`crossCare`). In 59% of them nobody was in the box.
- A cross now has a value of its own (`crossing`, `crossTo`): who is in the box, how free he is and how near the goal, how well the man crosses and how closely he is pressed. It is meant for one man, and bad crossers miss him by more.
- When the ball is out wide near the end of the pitch, strikers go to the near and far post, the winger on the other side comes in, and midfielders follow (`boxRuns`).
- For four seconds after he got past his man (`beat`) he makes for the goal (`freshFrom`, `freshPace`, `freshRun`) and a cross is worth more to him (`freshCross`). Near the box he tries it more often (`takeOnCare`, `takeOnBox`).
- How often a man gets past depends on him and on the defender (`takeOnGift`, `gift`). Before, ability only changed how often he tried. A winger with 90 dribbling and pace: 13 tries a match, 63% past, against 47% for one with 65. Against elite defenders 36%, against poor ones 73%.
- Moved with it: `openness` 1.6, `skillSpread` 0.36, `takeOnScale` 60, `saveCorner` 0.7, `crossCorner` 0.08, `booking` 0.13, and `headCorner` 0.15, which was a fixed 0.3. All new settings are off for `HARROW_BAY`.
- After it, in 400 matches between mixed teams: 11% of successful dribbles reach the box, 11% end in a cross, 14% bring a shot and 2.6% a goal. 18 crosses a match, a third of them reach a team-mate.
- 24 seasons: 2 of the season targets missed, 5 before. 2.81 and 2.50 goals a match. `calibrate`, 500 a row: 6 missed, 9 before. A side better by 20 wins 83% (wanted 76).
- `USUAL` measured again over 4 seasons with and without this: strikers 7% and attacking midfielders 5% more touches, full-backs 7% fewer. Ratings moved by 0.07 at most.
- The top scorer of Division 1 got about 38 goals a season from this (33 before, wanted at most 32): 12 headed goals from crosses, 4 before. Watching a dangerous man did not count in the air. Now it does, for crosses only (`crampHead` 9), and the man who crosses looks for somebody else more (`watched` counts twice in `crossTo`). `openness` 1.6 to 1.68 makes up for the lost goals.
- 40 seasons each, before crosses / with crosses / now: top scorer Division 1 33.0 / 37.7 / 32.1, Division 2 30.6 / 30.9 / 29.3. Best squad wins the title 30% / 45% / 30% (wanted 35 to 50; accurate to about 7 points). Goals 2.66 / 2.78 / 2.77 and 2.40 / 2.49 / 2.54.
- Tried and dropped: `crampHead` 16 to 20. Top scorer 30, but the best squad won only 20 to 25% of titles, and applied to every high ball it also cost long balls 4 points.
- Open: the best squad wins the title a little too rarely, and a side better by 20 wins 81% of single matches (wanted 76).
- The row with "Back to your match" sits higher now: the two lines about the weather covered it until something happened in the match.

## A full match watched on screen (23 December 2026)
- A shot off the post looked like a catch: the keeper had the rebound a quarter of a second later. Now nobody can take it for half a second (`postFree`, 0 in `HARROW_BAY`). A shot that goes out off the post is seen to go behind.
- The engine lets two men stand on one spot. On screen the one who does not play the ball is seen beside the other, at least 0.55 m middle to middle (`#spread` in `ballpath.ts`). For show only: no match changes by it. In 12 matches 1,021 overlaps of 1.5 seconds or longer became none. It must stay quick, because "Skip to the end" runs it for the rest of the match while every screen waits.
- The text under the match always shows the newest news. It used to go back to the last big event when a key moment ended.
- Balance after it: `calibrate` 500 a row, 7 missed. 24 seasons, 2 missed (top scorer Division 1 33.3, best squad wins the title in Division 2 25%).

## Spilled shots, balls that go out, and waits (23 December 2026)
- A shot the keeper cannot hold drops loose where he is, and he is down for a second (`parry`, 0 in `HARROW_BAY`). The shooter needs 0.8 of that. Without this the shooter took most rebounds himself and top scorers got too many goals. 75 matches: attackers get 30% of the loose balls (7% before), 16% lead to another shot (3% before).
- The text of a save is written once it is known what became of the ball: "turns it behind", "cannot hold it!", and "gathers" only when he has it.
- `saveCorner` 0.7 to 0.78 and `openness` 1.75 to 1.65 pay for the goals from rebounds.
- For show only (`ballpath.ts`, `live.ts`): a ball that went out comes back to its spot in time for the restart. A corner or a free kick near goal is seen until it is taken when the half has time for it (`LIVE.taken`). Otherwise the passage ends 8 steps after the ball is out (`LIVE.out`).
- Balance: `calibrate` 400 a row, 6 missed (7 before). `weather` 600, 0 missed. `flow` 1 missed, the same one as before (the ball changes sides 339 times a match, wanted at most 330).
- 24 seasons before / now: top scorer Division 1 33.0 / 34.2 (wanted at most 32), Division 2 28.8 / 31.3. Best squad wins the title 33% / 25% and 17% / 8% (wanted 35 to 50; 12 seasons a division, so accurate to about 13 points). Open: both.
- Test limits changed: one half may take `PACE.half` + 80 s (75 before), and 12% of halves may run over by 15 s (10% before). Those are halves with many goals; the average half is as long as before (303.9 s, 303.7 s before).

## Slower matches, a real ball, two feet (23 December 2026)
- The user: matches are hard to follow even at 1x, animations look off, the ball does not move by itself, it turns in the keeper's hands, it enters the net and is then in his grasp, corners and fouls come from strange places, and players need a stronger foot.
- The clock (changes the plan, Match Engine Model 6): a half lasts five real minutes instead of four (`PACE.half`), and play is never seen faster than 1.35 times life (`PACE.build`). Fast forward is gone. The match is shown as passages of real play, with a jump of the clock between them. Chances and what follows are at the speed of life. `relay.ts` is gone, because every pass on screen is now a real one. A goal at the whistle may make a half up to about a minute longer.
- A change of tactics is seen after about 6 to 8 seconds, because a passage that is on is finished first. It was about 5.
- Runners have weight (`push`, `brake`): a man cannot start, stop or turn at once. Turning and starting movements now last as long as they need: cut off early 53 times in the same stretch before, 9 after.
- The ball has its own spin (`client/src/match/spin.ts`): given by the kick, turned into rolling by the grass, and stopped by hands. It turns with the man who holds it. Passes slow down on their way (`glide`), shots and crosses bend by the foot that struck them.
- Corners come from a ball that really crosses the line (`realBall`, `comesOff`). Before, 6 of 10 were given straight after a tackle, about 11 m from the line. A deflected ball is not kicked by anybody (`Flight.off`).
- Only a goal goes between the posts. About once in two matches a bad pass ran through the goal mouth without counting, and 36 of 619 wide shots were seen in the net. Now such a pass goes out beside the post (`besideGoal`), and from outside the net is a wall. In 80 matches 5 are left, nearly all with the ball already out of play.
- Feet (`feet`, `SquadPlayer.foot`): a man takes his good foot when he can. Under pressure or with the ball on the wrong side he cannot, and is then less exact and shoots worse. Good technique makes up for much of it. He looks for passes and turns inside to suit it. The other foot is up to 32% worse for a shot. The size is Claude's own estimate.
- Fouls (`foulPlace`, `foulCare`): 15 of 25 were in front of the fouling side's own goal. Now about 6, 13 and 3 by thirds. A man who has fouled takes care, so one man makes at most 3 to 5.
- Moved with it: `openness` 1.75, `passError` 1.48, `interception` 0.055, `boxCaution` 0.71, `booking` 0.15, `tackleCorner` 0.21. All new settings are off for `HARROW_BAY`, and its 48 matches are unchanged.
- Balance after it: `flow` 1 missed (the ball changes sides 339 times, wanted at most 330, as before). `effects`: all kept. `weather` (wind, rain) and `evenings` (8 matchdays): nothing missed. `conditions`: 2 narrow misses in the usual world, none in two others.
- 40 seasons: top scorer 33.0 and 28.3 (wanted at most 32), 20% of goals from set pieces, 2.88 and 2.48 goals a match. The best squad wins the title 45% in Division 1 but 15% in Division 2 (wanted 35 to 50; 27% over all 44 seasons of Division 2 measured with small steps between them). Open, as before.
- `USUAL` measured over 8 seasons with and without this: within 3% for nearly every position, strikers 7% more touches. Left as it was.

### A ball that belongs to nobody (23 December 2026)
- The user: "the ball feels rubberbanded and not its own entity". While a man had it, the ball had no movement of its own: the server put it at his place plus a wobble, `motion.ts` put it at his place plus a wave in time with his steps, and `stage.ts` bent it along with him.
- Now a touch sends it off, and until the next touch it rolls in a straight line, first faster than he runs and then slower (`rolled`, `GRASS`). It does not turn when he turns: he has to touch it again (`#touches`). It lies still beside a man who stands. The next touch is known only when it happens, so the steps nobody has seen yet are written then (`push` in `ballpath.ts`, `#meet` in `live.ts`).
- The screen does not move the ball any more, except in hands and in recorded tricks. `FRAME.push` says when it is touched. The man hurries or slows his steps a little so that a foot is in front then, the foot goes to the ball, and a foot that swings by goes round it.
- For the eye only: the engine and all results are unchanged.
- The user, 24 December: a ball over the top "suddenly drops for the attacker", and it "just sticks" to a man who runs with it. Two causes. The flight ended where the match ends it, at 18 m/s in the air, and in the next sixteenth of a second the ball was walked to his feet. And a dribbler's ball was never more than about 35 cm further ahead than his foot.
- Now the whole way from one touch to the next is worked out once the next one is known (`Way`, `#leg`, `freely`, `lands` in `ballpath.ts`): flight, bounce and roll, with one strength of kick that brings it there in time. A man who runs the same way as a high ball gets it after it has bounced in front of him. One who comes towards it takes it on his chest, and it falls from there. A loose ball runs on instead of stopping, also over the line. Ball and man arrive together, at the end of a step.
- He touches it less often when he has room (`#touches`), up to every 1.5 seconds, and it runs up to about 1.5 m ahead. With an opponent near he keeps it close.
- The man on the ball turns and speeds up a little more evenly (`ONBALL` in `playback.ts`), by half as much as the others, so that his foot still finds it.

## Next season (Transfers and Seasons v2, step 1, 23 December 2026)
- The plan is approved: the whole system in two parts. Step 1 is the season change.
- Everything of a summer happens on 1 July (`turnYear`), not on 1 and 30 June. Budgets, contracts and loans get their own days when they are built.
- Brothers only lose men who stop, and get a youngster of 17 to 19 for each. AI clubs also let men go who are far too good or too weak for them, and bring others in from abroad. Without that, clubs would drift apart, because nobody can trade yet. A club that has just come up may change up to 11 men, so that it stands a chance.
- Measured with `npm run years -- 4 20 101`, all matches played: average starters move by 0.9 and 1.0 (wanted under 2), 39% of 228 promoted clubs go straight back down (wanted 35 to 65), ages and squad sizes hold, and the same league gives the same years.
- The first version let one club win 11 titles in 20 years. Now the board of an AI club has good and bad years (`drift` 2.5): the most titles for one club were 4, 5, 10 and 6 of 20.
- Strength and jumping fell with the legs at first, and a man who came young never became a leader. Now the body loses more slowly than the legs, chance leaves it alone, and leadership grows with the years.
- Open: Division 1 has 3.01 goals a match over 20 years, 2.84 in the first and about 3.1 in the last ones (wanted at most 3). Division 2 has 2.59. Clubs that come up are weaker than the ones a new league begins with, and teams know each other a little less.
- Of a finished season the save keeps results, final tables and each player's numbers. Match reports and calendars of it are not shown any more.

## Kits (23 December 2026)
- The user wants the visiting team in its away kit (`awayChoice`). Where that clashes with the home kit it wears the third, and its own home kit only if both clash. Over 39,000 fixtures in 25 worlds: away 83%, third 17%, home 21 times.

## One against one, played out (23 December 2026)
The user: keepers do not come off their line, and strikers decide and finish badly. `npm run ones` (new) showed both. It counts a man as clean through when nobody is between him and the goal, nobody can get across, and he starts 16 metres out or more.

| | before | now |
|---|---|---|
| clean through, a match | 9.9 | 2.2 |
| of these, a shot | 24% | 70% |
| keeper off his line at the shot, typical | 1.7 m | 8.2 m |
| of the shots: goal, save, off target | 31, 38, 25% | 32, 42, 26% |

- Causes. The keeper stood at a tenth of the ball's distance, so he went back as the striker came nearer. The striker jogged and dribbled round men behind him, and was caught. Defenders aimed 0.35 seconds ahead of a runner but take 0.7 to get anywhere, so they trailed by two metres at any speed (`tracks`). An ordinary pass led a runner by seven metres, a through ball that nobody had to spot (`slips`). Nobody covered (`covers`).
- Bad finishing had hidden the number of breaks: with strikers who finish and nothing else changed there were 12 goals a match.
- The chance is geometry (`chanceFrom`): what the keeper can reach on the ball's way, seen from the ball, and how far a finish strays. The old bonus `alone` is only used with `rush` at 0.
- Going round the keeper is its own record, `round`, not a `dribble`. `Match.smother` tells the picture that he is going down, `Flight.how` how it was struck.
- Rebalanced with it: `openness`, `headerFactor`, `crossing`, `longShotReluctance`, `foulRate`, `boxCaution`, `headCorner`, `tackleCorner`.
- Whole seasons showed what single matches hid: top scorers reached 45 goals, because these chances skipped the attention that known scorers get. Now keepers read a man who scores every week (`studied`, from `known`) and reach further. It counts his season and not tonight's shots: that version made placed finishes too poor (15% scored). `slips` is also less likely for a man who is watched.
- `seasons` 20, new against old: top scorer 34.0 and 29.3 against 34.9 and 30.4, goals 2.82 and 2.46 against 2.82 and 2.49. Goals from set pieces fell to 18% from 21%, wanted 20 to 30. That is still open.
- `calibrate` 600 `only=main`: 4 of 22 missed (offsides 2.7 and three win or draw shares), the version before 7. `effects` 75: every setting does what it promises, presets average 1.22 to 1.61 points. `flow` 300 and `weather` 300: nothing missed.
- The test for a ball that comes back through the goal allows one that is carried: a man who is still behind fetches it from the net.
- Cost: getting past a man leads into the box less often, 7% in place of 15%, because somebody covers now.

### The captain's band (23 December 2026)
- `LiveNow.captains` says who wears it, from the same facts as the score, so a screen never knows of a red card early. `#captain` in `live.ts`: he keeps it until he is off, then it goes to the best leader on the pitch. It is only for the eye, the engine knows nothing of it.
- 3D: the band is painted in the shader of the shirt (`banded` in `cloth.ts`), measured along the upper arm of the base man, so it fits every build and changes men without new clothes. Drawn: `band` of an outfit in `harrow.js`, which does nothing when unused.
- `bandOf` in `kits.ts` picks the colour: yellow, unless white, dark or red is clearly easier to see on that shirt.

## A match without stutter (23 December 2026)
- The user said that ball, players and referee stutter and asked for 60 to 120 pictures a second. Drawing was never the problem: an M1 Pro draws about 250 a second at 2520 by 1880. The pictures came evenly, but what was in them did not: the clock of the match went up to 13% faster or slower from one picture to the next. `npm run smooth` measures both.
- `playback.now(time)` takes the time of the picture that the browser gives (`requestAnimationFrame`), never the moment at which the work on it happens to begin. Everything in one picture asks for the same time.
- A message says when the server moved the clock (`Playing.moved`), not when it was sent. The work in between, sometimes the engine working ahead, used to show as a change of pace.
- The way of a message is learnt little by little, and the pace goes over smoothly from one message to the next.
- `ballAt` puts one curve through the points of the ball's way. A bend that is too sharp for a flying ball (`BEND`, `TURN`) is a touch, a bounce or a post, and keeps its corner.
- Whoever has been on the ground goes back to his place in half a second or more (`Pose` in `stage.ts`). It is only for the eye.
- The walk-out clock (`Clock` in `walkout.ts`) catches up by running 15% faster. It used to jump four times a second. The stage stays dark until it knows whether the teams still come out, the men are loaded and the first slow pictures are over (`#opens`), three seconds at most.
- The picture gets smaller when one in four comes later than 20.5 ms. Before, more than half of them had to be later than 24 ms.

## A referee who knows the Laws (23 December 2026)
The user asked for a realistic referee who calls fouls accurately, by the Premier League's rules of 2026. Until now a foul was a chance, and its card a second chance of 15% whatever had happened.

- Sources: IFAB Laws 5 and 12, edition 2026/27, and the Premier League's list of changes for 2026/27. The league's own handbook could not be read (the file is too large for the page reader), so nothing here is taken from it.
- Two parts. `contact` works out what happened: speed between the two, from behind or not, how late, whether he went for the ball or held his man, and what he stopped (`stops`: who could still get in the way, and who could help). `judge` in `referee.ts` says what that is. The same facts always give the same decision, and both are in the record.
- Cards: reckless is yellow, excessive force red. A clear chance is red, but yellow when there is a penalty for it and he went for the ball. A promising attack is yellow, but nothing when there is a penalty for it and he went for the ball. The fourth foul since the last card is yellow: the Laws give no number, four is ours.
- Advantage: up to three seconds, never in the box and never for a dangerous tackle. For a second yellow only with a clear chance. If the ball is lost or goes out for the others, he goes back to the foul. The card waits until the ball is dead, also for a man who is about to be taken off. New in 2026/27: no card for a clear chance when the goal is scored all the same.
- New kinds of foul: in the air, also by attackers and on the keeper, and holding at a corner. Before, only the side without the ball ever fouled.
- `call` in the record: contact that was fair (`play on`), and `brought back`.
- He makes no mistakes, because the user asked for accurate calls. So there is nothing for a video referee to correct, and there is none. Also not in: handball, dissent, time-wasting and its countdowns, and the minute an injured man has to stay off. The match has nothing yet that these would be about.
- On the pitch he no longer guesses from falling men. `FRAME.call` says what he decided in the very step it happened. He runs on with his arms out for an advantage (a recording that was not in use), points at the spot for a penalty and waits beside it. He leaves his black kit also when a team wears dark green or dark blue.
- `fouls` 1200: 24.1 fouls, 3.5 yellow cards, 0.13 sent off, 0.29 penalties, 3.2 advantages a match (0.8 brought back), no decision that does not follow from its facts. `calibrate` 800 `only=main`: 3 of 21 missed (offsides, two draw shares), 4 before. `flow` 400: only shots and shots on target missed, against the Premier League range that came later the same day (21.8 and 7.9, before the referee 22.2 and 8.0). Harrow Bay's 48 matches are the same.
- Open: whole seasons have 29.6 / 28.2 fouls a match (Premier League 20.2 to 22.1). The engine before had 28.4 / 27.3 (6 seasons), so it is older than the referee. To be settled with the new kinds of attack, which bring fewer tackles.
- Open: `day.test.ts` fails, one match reaches half-time 14.3 s before another (limit 12). Over 24 matchdays 2 are above the limit, with the referee and without him, so it depends on the seed. Those who wait do wait, up to 25 s.

## Who attacks and who defends (23 December 2026)
- The user showed a picture in which body language did not say who attacked and who defended, and some had their backs to the ball. Only opponents within 9 m of the man on the ball watched it. Everybody else looked the way he ran as soon as he was faster than 2.2 m/s.
- How fast a man may go and still keep his chest to the ball is now `#faces` in `motion.ts`: 4.2 m/s for a defender (the side and back steps were recorded at about that), 3.2 for one whose team has it, within 32 m of the ball. A defender backs off. An attacker who goes away from the ball goes side-on, so that the two do not look alike. Above that they run, with shoulders and head turned to the ball, and glance over the shoulder when it is behind them.
- He stays with one of these ways to move for 0.45 seconds at least, and does not begin one when he is about to sprint (`next`), or he would flicker between them.
- `Say.guards`: the other team has the ball or had it last. Without it both teams would relax during every pass.
- `npm run looks`, 6 halves, within 25 m of the ball: back to the ball for 0.7 s or longer 121 times a half for defenders and 110 for attackers before, 36 and 46 now. Most of what is left are real sprints. Men do not turn more than before (82 degrees a second against 81).
- Tried and dropped, in the engine: the chaser on the line from the ball to the goal, and a man on the wrong side chosen less often. The nearest opponent stood goal-side 85% in place of 82%, near goal 67% in place of 64%, for 0.2 more goals a match. The rest are attackers who have got past their man. The engine is unchanged.

### The Premier League is the baseline (23 December 2026)
- The user: every statistics target is a Premier League number, the only league they watch. Five full seasons, 2021/22 to 2025/26, with sources in `packages/tools/src/premier.ts`. `calibrate` aims at the average, `flow`, `fouls`, `seasons` and `years` want a value between the lowest and the highest season. Both divisions are held to it.
- `seasons` now also checks shots, passes, corners, offsides, fouls, cards and penalties. Before, nothing measured those in whole seasons.
- Not Premier League numbers, because none was found or none exists: the win rates of better teams, how often the best squad wins the title, goals by strikers, crosses, and all checks of how play looks. Offsides miss 2021/22.
- No engine setting changed. `seasons` 20, Division 1 / Division 2, against the wanted range: fouls 29.6 / 28.2 (20.2 to 22.1), goals from set pieces 16 / 16% (26.8 to 34.9), passes 831 / 834 (872 to 939), completed 79.2 / 78.8% (80.9 to 83.9), champions 79 / 79 points (84 to 93), shots 24.5 / 22.0 (25 to 27.6), goals 2.85 / 2.45 (2.75 to 3.28). All open.
- Players and clean sheets, added on 24 December, same run: top scorer 34.9 / 29.8 (23 to 36), men with 10 goals 35.9 / 31.3 (21 to 30, too many), most assists 13.5 / 12.7 (13 to 21), men with 10 assists 6.1 / 3.5 (3 to 11), goals with an assist 63.6 / 66.0% (65.9 to 72.1), clean sheets a match 0.53 / 0.64 (0.41 to 0.56), most by one club 17.2 / 19.5 (14 to 21).
- Fouls are 24 a match between equal sides with ordinary tactics and 29 in a season: a single match hides it.

## New football, Tactical Control step 1 (24 December 2026)
- The user approved the plan on 23 December: "Approve, start step 1". This step has no new controls. Attacks have to look different from each other first, or a control over them would show nothing.
- New in `match.ts`, each with a setting that is off for `HARROW_BAY`: low crosses (`lowCross`) and cut-backs (`cutBack`), met first time (`firstTime`, `Flight.met`), runs to the goal line (`byline`), one-twos (`oneTwo`), balls between defenders (`thread`), a look for the free man on the far side (`switchPlay`), care with long balls (`longCare`), and letting the ball go when closed down (`release`). A low cross or cut-back is a `cross` in the record, with `factors.low` or `factors.cut`.
- `npm run attacks` counts what kind of attack each open-play shot came from. Before, two or three kinds made 5% or more. Now four do: high crosses 13%, beating a man 10%, one-twos 7%, low crosses 6%. Cut-backs are just below at 4.7%.
- `switchPlay` made no difference that can be seen: long balls across the pitch did not become more common.
- `release` is a chance for each quarter second. As a distance it gave 1,500 passes a match and more. A man who has just beaten somebody keeps the ball, or dribbles led nowhere.
- Balanced by whole seasons, on top of the referee. `seasons`, 16 before and 20 after: 24 and 19 checks missed. Division 1: fouls 29.6 to 22.6, passes 827 to about 897, top scorer 34.9 to 36.5 (limit 36, and five seasons can differ by 3 either way).
- Still missed: goals from set pieces (15%, wanted 27 or more, and a little less than the 16% before; see "Goals from set pieces" below), champions' points (79, wanted 84 or more), offsides (4.2, wanted 3.84 at most), shots in Division 1 (29, wanted 27.6 at most). Pass completion is 1 point low.
- Even teams on a neutral pitch (`flow`, `fouls`) foul less and pass more than a league does, so those two now miss on fouls, cards and passes. Seasons decide.
- Tried and dropped: more goals from headers (`headerFactor` 1.1 to 1.3). It did not raise the share of set pieces, and top scorers reached 41 to 45.
- The second look (plan 7.4), a trial, `secondLook`, off: the choice is made again without the manager's instructions, with the same luck, to know whether an instruction made the difference. It changed none of 60 matches and credited nothing where there were no instructions. It costs 2 to 8% of processor time. Step 3 needs it.
- A keeper on the ground, and the ball goes past him into the empty net: `#beaten` in `ballpath.ts` puts his arms beside its way. Before, it could go through them.
- What is normal for a player (`USUAL` in `world/memory.ts`) was measured again over six seasons: central midfielders, full-backs and wide midfielders touch the ball 12 to 14% more, strikers get 27% fewer balls in behind, wingers half as many again.
- Four server tests assumed something about one particular match and were corrected: an injured man replaced by the assistant before half-time, a man already off the pitch, a header that rolls in along the goal line, and a ball behind it.

## Fouls you can see (24 December 2026)
The user saw the referee's calls on `/referee.html`, but not the fouls. Measured over 14 matches: when it was called the two men were mostly 1.4 m apart, he began his slide only at the whistle, and the other fell in the same moment.

- The engine and the decisions did not change. The server knows a foul up to 42 steps before it is shown, so `#clash` in `live.ts` moves the fouler to his man over the steps nobody has seen yet, and back afterwards. `FRAME.foul` says who, whom, how (`FOULS`: slide, trip, hold, shove) and when. `FRAME.size` is 91.
- The clips come from `animx`: ten new sets for the fouler, the fall and the stumble. The other man falls by the side he is hit from. One who runs only gets falls recorded at a run: a standing man whose legs are taken falls back, which looked wrong at speed.
- With advantage he stumbles and stays on his feet.
- Only fouls in a passage slow enough to follow are seen in a match, 22 of 110 in six matches. The clock jumps over the others.
- The page has its own close camera (`near`, `slow` and `halt` in `stage.ts`). Matches do not use it.

## No leg goes through the ball (24 December 2026)
- The user: "players can glitch through the ball". Measured in the 3D scene over 15 ordinary passages of 9 seconds: the ball was more than 3 cm inside a man in 341 of 6,199 pictures, up to 14 cm deep, nearly always a foot or a shin. Only the man who had the ball kept his toes out of it.
- Now `#clears` in `motion.ts` does it for every man near the ball, with foot and shin. He sees it coming 0.16 seconds before and moves his foot beside its way, at most 20 cm and no faster than 6 m/s. A higher limit left fewer overlaps, but legs jumped. The ball never gives way: see "A ball that belongs to nobody".
- A ball at chest height that is not his to play makes him sway (`#yields`).
- After: 46 of 6,192 pictures, mostly one or two in a row.

## A foul really touches (24 December 2026)
- The user: most tackles in the close-ups of `referee.html` do not connect. Measured skin to skin at the moment the picture stands still: 7 of the 12 fouls on a leg missed, by 6 to 35 cm. The old test allowed 30 cm.
- `Mover.strikes` in `motion.ts` now runs after both men have their pose. It brings the fouler, and the foot his recording tackles with, to the skin of the nearest leg. A shove brings the bodies together. After that he goes back to his own way little by little. Holds already had the hand on the shirt.
- It begins when his tackle begins: before that, nobody knows which foot it will be, and a guess took the standing foot.
- After: all 12 touch. The test in `moves.test.ts` asks for less than 2 cm, also when he starts 35 cm too far away.

## Dribbling, step by step (24 December 2026)
- The user: "animations and realistic ball movement when dribbling". Measured before: a touch every half second whatever he did, the ball leaving at 1.5 times his speed and braked to about 0.6 of it, and in one touch of ten the foot was 34 cm or more from the middle of the ball (now 25; its own radius is 11).
- `#dribble` in `ballpath.ts` now thinks in his steps (`steps`: 1.4 a second plus his speed, at most 3.4, and `motion.ts` moves his legs by the same number). `#lets` decides after how many steps he plays it again: every step or two with a man on him, two to six with room, and rather with his better foot. He touches it earlier when it would otherwise no longer be in front of him: more than 0.4 m to his side, or behind his feet (`BESIDE`, `#ahead`).
- A touched ball slides first and then rolls (`GRASS`). It is played just hard enough to be there when his foot is.
- `FRAME.push` says at which of the four points of the step he touches it, and with which foot (minus is left). The screen looks six steps ahead, so his legs have time to come round (`#hurries`), and the right foot goes to the ball (`#taps`).
- The runs with the ball are cut from `animx` to exactly two steps each (`ROUND` in `game.mjs`). The old ones held one and a third, which looked like a limp.
- `npm run dribbles` measures it on the real 3D men. Nothing in the match engine changed, so results are the same.
- The user, on the first film of it: "ball had a mind of its own", "ghost touches", the player "rubberbanded with the ball". Right: in 312 seconds with the ball it changed its way 244 times with no foot near it. Two causes. A roll was aimed at where he would be at the next touch, also when he ran a curve before it, so the ball left at an odd angle and he bent round to it. And in the recorded bends, stops and starts (`swerve`, `settle`, `setoff`) the shown ball followed the recording and not the match.
- Those three sets are gone. Only a trick leads the ball, up to its last touch; from there it rolls straight to where he touches it next (`#sent` in `motion.ts`, `touches` from `playback.ts`). Now 21 times in the same 312 seconds, mostly just after he got the ball, when his legs are not in time yet. Open. `npm run dribbles -- 3 show` lists each one.

## Whoever touches the ball is at the ball (24 December 2026)
- The user: "ghost ball touches that cause a corner and during matches". Measured over 24 matches in the pictures the screen gets: about 50 touches a match by a man who never came within 0.8 m of the ball, and about 5 of 12.5 corners came from one.
- Causes. A man may tackle from 1.7 m (2.3 in a duel). Who won the ball was moved in to it, who only knocked it away was not. A blocked shot stopped a quarter of the way to goal, whoever was there. A blocked cross or shot counted for the nearest opponent, however far away.
- `Match.knock` says who has just touched the ball without taking it. `#reaches` in `ballpath.ts` moves him to it, for the eye only, on a side where nobody stands. The first version put him on top of the other man, and they stayed inside each other for up to 2.25 seconds. `live.ts` starts his leg two steps before.
- A shot is blocked only by a man who can reach its way (`blocker`, `REACH` in `match.ts`), and the ball stops where he is (`Flight.on`). A cross is blocked only from within 2 m.
- That made blocks rarer, so a man who is in the way blocks more often (`REACH.often` 1.6), and more blocked shots go behind (`blockCorner` 0.4, was 0.27).
- After, 16 matches: no such touch in tackles, blocked shots or blocked crosses. The keeper's gloves reach further, and that is right.
- Test: "whoever touches the ball is at the ball" in `live.test.ts`.
- Still open: about two thirds of all corners come off a tackle.

## Goals from set pieces (24 December 2026)
- Asked for by the user ("Yes, set pieces"). Goals from set pieces were 15% of all goals, wanted 26.8 to 34.9. A corner led to a goal one time in 50. In the Premier League it is about one in 24 (4.1%), and about 38% of corners have a shot. Sources: [corners](https://theanalyst.com/articles/premier-league-corner-stats-inswingers-vs-outswingers-short-vs-crossed-kai-havertzs-defending), [2025/26](https://www.premierleague.com/en/news/4426039/opta-analyst-on-long-balls-long-throws-key-tactical-trends-spotted-in-2025-26-season).
- Causes. AI managers played 74% of corners short or to the edge, because the cut-offs in `setPieces` took a normal team for a small one. The men who came up ran home as soon as the ball was kicked. Free kicks from 33 to 47 m out were ordinary passes. No throw went into the box.
- New, each off for `HARROW_BAY`: `stayFor` (they stay for the second ball until it is cleared or lost), `boxKick` (a free kick from further out into the box, `Dead.box`), `longThrow`, `headClear` (defenders win more in the air at set pieces), `runUp` (a header after a run-up is worth more). No bonus for a goal: a header still depends on who gets to the ball and how.
- A second man takes the corners from the left (`Tactics.takerLeft`). With one taker, too many players had ten assists.
- In the first version men who stayed up too long gave the other team clean breaks, 2.2 to 2.9 a match. Now they go back when the ball leaves the area.
- `openness`, `shotReluctance`, `passError`, `studied`, `headCorner`, `tackleCorner`, `boxCaution`, `grip`, `lowCross` and `foulRate` were set again over whole seasons, on top of "Whoever touches the ball is at the ball".
- `seasons` 20, before and after, Division 1 / Division 2: 19 and 17 checks missed. Goals from set pieces 15.0 / 14.3% to 26.3 / 26.4%, so half a point short. Over nine matchdays a corner leads to a goal one time in 27, and 34% of corners have a shot.
- Worse than before: goals in Division 1 3.31 (was 3.03, limit 3.28), and players with ten assists 17.1 / 11.4 (were 11.6 / 7.8, wanted at most 11), because corner takers collect them. Shots in Division 1 28.0 (were 28.9, limit 27.6).
- Still missed as before: champions' points (78 and 79, wanted 84), offsides (4.3, wanted 3.84 at most), pass completion (80%, wanted 80.9).
- `USUAL` in `world/memory.ts` was measured again over six seasons: attacking midfielders and strikers touch the ball 8% more, full-backs and wide midfielders about 5% less.
- `effects` 75 said that attacking no longer concedes more. That was chance: over 1,000 matches 1.72 against 1.94 goals, before this change 1.67 against 1.92.
- "Whoever touches the ball is at the ball" now looks at six matches instead of three, because three may have no blocked cross, and allows 0.7 m instead of 0.6. With six, one touch at 0.66 m was found with and without this change.
- A man sent off just before half-time was still walking off when the second half began. `second()` puts him off the pitch, not for `HARROW_BAY`.

## Money and contracts (Transfers and Seasons v2, step 2, 24 December 2026)
- Prices and wages are Harrow Bay's, with softer steps by age. `npm run money` compares them with the plan: all of them fit. The squad of a middle club is worth 127m in Division 1 and 7.9m in Division 2.
- A price follows the whole season, not only the last weeks: the matches of this season, and his level before them counted as six more.
- What a young man could become makes him dearer, but only as far as everybody can guess it from "Could reach". Otherwise a price would give away his hidden limit.
- A club asks a quarter more for its three best men and for its only man in a position, and a tenth less for one it hardly needs. Your own men and your brothers' show what they are worth, because there a person decides.
- Nobody sees what another club's men earn, or anybody else's budget. You see what a man would want.
- A club that comes up gets 12m on 1 June, like the last safe place in Division 1. The plan did not say.
- The wage budget goes half the way each summer to what clubs at the same place pay, and always leaves 5% room, because contracts still go on by themselves.
- Until renewals are built (step 4), a brother's contract that runs out goes on for a year at the wage the man asks. AI clubs keep everybody they did not let go, for one to four years.
- Release clauses, asked for in the plan at the start of a league, come with step 4.

## How a chance came about (24 December 2026)
- `analysis/chances.ts` reads it from the event record after the fact. The match itself did not change, so there was nothing to balance.
- The line says only what the record holds. "Overlap", an example in the plan, is left out until overlapping runs are recorded (steps 3 and 4). "On his own" means no pass from a teammate in the last 6 seconds.
- `chances.test.ts` checks every line of 30 matches against the record with rules of its own: every man named acted in that attack, every cross, dribble, corner and header really happened, and the arrows lead from man to man to the shot.
- It is sent to both managers and to whoever watches, and holds nothing about instructions. Whether an idea of the manager's worked is step 6.
- With arrows, the first look of a replay is from above the near side, as far away as the last 40 metres of the move and the goal need. From behind the net the arrows lay too flat to be read. Without arrows the replay is as before.
- Reports from before this day have no `chances`, and show no map.

## Buying (Transfers and Seasons v2, step 3, 24 December 2026)
- It works for one manager alone. In a league with brothers every offer is refused until step 6, because secret bids and shared days belong together. Such a league therefore still starts in August. One for a single manager starts on 1 July.
- Offers are answered next morning, whatever way the day goes by. Continue always stops for an answer. It also stops when the window opens, on Mondays and on the last day, unless "Stop for the transfer window" is off. Quick result and Play never stop, but nothing is lost.
- A club takes up to 8% less than it asks. How much is drawn once per player and year, so asking again or loading a save changes nothing.
- The form shows the least wage he comes for, and says at once when he would never come and why. Guessing would only cost days.
- He thinks about his place first, then about the size of the club. Missing points cost up to 40% more wage. Beyond that he says no.
- The range "In your team, probably" comes from the same sum as the team screen, with him in your saved eleven, moved by up to 3 points and 9 wide, so his hidden limit can't be read from it.
- 30 men without a club each season, up to about OVR 74, and those an AI club found too weak in summer.
- The AI club gets a man from abroad the same morning, usually a little weaker. What is left of the fee stays in its budget until 1 June.
- His numbers of this season come with him, also between the divisions, so the list of scorers can show goals from the other one. Past seasons are kept club by club.
- Squads and the men without a club are kept in the order of their ids. Otherwise a match could go differently after loading.
- Left for later: rounds on deadline day, selling, renewals and clauses (step 4), players in exchange (step 5), the News tab (when others deal too). How cheap good men without a club are belongs to the big balance at the end.

## Selling and keeping (Transfers and Seasons v2, step 4, 24 December 2026)
- Like buying, all of it is for the one manager of a league (`buyer(s)`). With several managers contracts still go on by themselves for a year, until step 6.
- A man on the list is asked for with 30% a day, others with 10% and never twice within four days, and never when "Stop for the transfer window" is off. An offer stands three days. What a club pays is 0.82 to 1.02 of his worth, without knowing the manager's budget. A man who came less than a year ago brings at most 1.25 times what he cost, and who was sold can't be bought back for a year.
- `rolls` decides who could be asked for on a day from the seed and the contracts only, not from what was played. So matches of days without any can still be played together.
- He names a price: the club pays up to 3 to 15% more than it offered, or walks away.
- Talks are answered at once, not next morning: he sits in the next room. He signs for up to 6% less than he asks. Three refusals close talks until the next window opens. A bigger club (more than 2 points of overall) turned down makes his next contract 8% dearer, twice at most, for a year.
- Whoever has a clause paid, or is asked for the summer, gets one day: a new contract at what he then asks always keeps him. He knows the other offer, so it is dearer.
- 30% of men up to 30 years ask for a clause. Without it they want 10% more. Anybody else takes 5% less for one. Its price is set when he signs: 1.5 to 3 times what he is worth with three years left.
- On 1 January other clubs renew the men they need, all but 12%. The rest, and those they can do without, can be talked to for free in summer, by the manager too. Leagues from before this get clauses and January's renewals when they are opened (`#clauses`).
- A manager's contracts end on 30 June (`nextContracts(…, true)`), and the man becomes a free player. The youth team fills the squad up to 20 men and two keepers, so there is always a team. Selling and letting go stop at 18 men and two keepers.
- Deadline day: Continue plays the rounds at 19:00 to 23:00, one each press, with answers to both sides. Matches that kick off before a round are played first. His own match may take the place of a round. Clubs that can do without a man ask 4% less after every hour. The one minute a round is for several managers and comes with step 6.
- With the days not stopping there are no rounds: offers of the last day are answered next morning, as before.
- Nobody can be sold or let go while a match is played. Team sheets are repaired when somebody leaves.
- The balance (how often clubs ask, how much they pay) is a first setting and belongs to the big balance at the end.

## Making chances (Tactical Control, step 3, 24 December 2026)
- `match/attack.ts` is the one answer to "who goes how far": the match, the pitch, the table and the season all ask `whoDoes`. Order: the manager's own word (a spot, or a place in the table), an idea, the style, the role. If fewer than two would stay, the deepest do, first those the manager said nothing about.
- Who stays back stands on `lastRow`, which only the defensive line and the ball decide. Others who stay stand 9 m in front of it. The plan's heights (18/27/36 m at the own third) are kept, but the step between deep and high is smaller while the ball is in the own box.
- `duty` stays in the data. It says what a role normally does, and the season still reads it. `whoDoes` turns it into a place in the table.
- Old saves: "forward" and "hold" become one step up or down in the table (`wholeSheet`). The new settings are optional, so nothing else had to change and no migration was needed.
- An idea never makes a pass or a shot more likely to succeed. It sends a man on a run and makes the ball to him more attractive. A team tries an idea only when the moment is there, 90% of the time for "often", 30% for "now and then", then leaves it for 9 to 24 seconds.
- Each start is in the record (`action: 'idea'`). The line about a chance can therefore now say "overlap by" and "arriving late".
- "Cut-back" holds Crosses from (goal line) and Kind of cross (pulled back), but only when it is tried often.
- A style's own idea is left out where nobody in the formation can do it, so no ready-made style starts with a warning. An idea the manager chose stays, with a warning.
- All of it hangs on `TUNED.jobs` and on settings a Harrow Bay team does not have, so the 48 recorded matches are the same.
- `npm run effects -- 100 "overlap|patience"` plays only the settings with these words in their name. Whole seasons were not balanced: that is step 8.
- `live.test.ts` allowed two waits of more than 4.5 s at a dead ball in three matches. Over 18 matches a wait that long comes about once a match with or without this step, never longer than 5.5 s, so the limit is now 5.5 s.
- Open, and older than this step: when a keeper claims a high cross, the ball now and then waits for him for a fifth of a second (once in 18 half-hours of play, with and without this step). `live.test.ts` allows one such catch, and still none for anybody else.
- Five styles against each other, 60 matches a pair: 1.18 to 1.58 points a match. Not a season, only a look for something badly broken.

## Defending (24 December 2026)
- `SquadPlayer.own` (made by `ownSkills` in `players/ratings.ts`) holds what a man does without the ball: `tackle`, `read`, `air`, `bite`, `work`. The first three are differences from his defending or strength, so a team without them plays as before.
- Nine settings: `timing` (when he goes in), `moment`, `slides`, `brave`, `astray` (bad positioning), `behind` (the covering man), `pickUp` (marking), `getBack`, `flat` (level back line). All are 0 in `HARROW_BAY`, so the 48 recorded matches are the same.
- Whoever goes in (`goesIn`) needs a reason: a loose first touch, a ball ahead of the dribbler, a teammate close by, cover behind him, or danger. How often he looks up (`looks`) comes from how well he reads the game: every quarter of a second to nearly every second.
- In midfield the man at the ball stands off (0.7 and 1.15 of `jockey`). A first version went in tight as soon as somebody covered him: only 13% of passes were then made with nobody within 3 m. Now 27% (at least 25% wanted).
- While a man breaks past his defender nobody covers (`beat.left`): whoever is next has to go to him. Otherwise a successful dribble led nowhere.
- A slide begins from up to 2.6 m. Nobody wins a ball he has not reached: `sliding` moves him there, and he does not run at the same time. On the screen he goes down three steps before it, or he would do so when the ball is already gone.
- Measured before and after (a side, a match): tackles 185 and 72, men free at a cross 43% and 32%, no defender goal side of them 43% and 27%, close shots with nobody near 21% and 12%, a second man covering on the wing 21% and 46%, men running back at a counter 52% and 74%. The second numbers have Tactical Control step 3 in.
- The back four's attributes, 20 points down and 20 up, in expected goals against (100 to 200 matches each, before the last change to standing off): Defending as a whole 2.21 and 1.48, reading 2.12 and 1.48, pace 2.10 and 1.43. Tackling alone changes the share won (52% and 57%), hardly the goals.
- Rebalanced for it: `skillSpread`, `foulRate`, `boxCaution`, `reckless`, `tackleCorner`, `seesOffside`, `takeOnBox`, `takeOnPacked`, `takeOnCare`, and `crossing` (34 crosses a match with step 3 and this together, now 28). Open, and left for the big balance (step 8): the better team still wins too often when it is 20 better, and red cards are a little high (0.15, target 0.12).
- With full-backs going forward (step 3) the back line is less level: more than 8 m apart in 41% of moments in midfield, 19% without it, 50% without this work.
- `live.test.ts`: the half-time jump was a lunge from the last steps of the first half that still counted (`#path.moved`). Old, found now.
- The engine pulls a man who wins a loose ball or a header 60% of the way to it in one step, about five times a match (`q.x += (ball.x - q.x) * 0.6`, from Harrow Bay). The recorded matches need that, so `live.ts` spreads it over the steps before.
- After a kick-off a man who kept sprinting was never caught up with by his picture at 1.7 m a step. It may now do 2.3 after a while.
- `setpieces.test.ts` waited for ever when a half ended with a set piece in the air: the test, not the match.
- Interceptions still have no movement of their own.

**Defending: what whole seasons showed (2026-12-24)**
- `calibrate` and `fouls` play teams of one level who all press normally. League teams do not: Division 1 had 33.8 fouls and 6.6 yellow cards a match after the rebuild (23.4 and 3.9 before it). Check `seasons` after any change to defending.
- Aggression (`own.bite`) was read as it is, but good players have more of everything: 17 fouls a match at level 60, 29 at 80. It is now measured against his own level (`ownSkills`), because it is temperament and not quality. Now 19.6 to 20.7.
- Two sides on a high press made 50 fouls (38 before the rebuild). A pressing man arrives far more often and faster, so he goes in less often each time and checks his run first (`goesIn`). Now about 27.
- `seasons` 8, before and after: Division 1 fouls 23.4 and 23.4, Division 2 22.0 and 22.3. Cards as before.
- Open, for the big balance: shots 33 a match in Division 1 and 32 in Division 2 (29.5 and 27.6 before, wanted 25 to 27.6), corners 14 and 13 (11.9 and 10.9), mostly when both sides attack (`ment` 1). The better team wins too often at a big gap.
- The drawn ball: a goal along the goal line ends up inside the net; a man on the goal line keeps the ball in play; a new half starts with the ball on the spot, where before it could go on rolling from the last one.

## Starting an attack and moving up (Tactical Control, step 4, 24 December 2026)
- `match/build.ts` says where a man stands while the attack starts, and how a team gathers on one side. The match and the pitch both ask it. Everything left on normal plays exactly as before, and the 48 recorded matches are the same.
- The extra man stands in the back row until the ball is 42 m up the pitch, and is back in his usual place at 52 m. Without a man picked by the manager it is the deepest midfielder, or the full-back who goes forward least.
- Short from the keeper: he waits up to 3.5 s for the centre-backs to split, then plays it even if they are marked. That is the price. Long: he waits as long for his team to move up, and aims at whoever is strongest up there.
- A team that always goes one way is learned: the other side moves over bit by bit, the more the ball is there, by 8 m at the very most. It starts the next match fresh.
- Who leads the break (only with "Break fast") sets off at once, and passes to him are worth more for the first seconds. It never makes a pass more likely to arrive.
- "Target man" holds "Go over it" and "Free the winger" holds "Changing sides: often", when they are tried often.
- The two roles that come inside keep to the table even when nobody told them anything (`Task.firm`), or the match would send a wide playmaker to the far post like any winger. An inverted full-back who stays back stands in front of the row, not in it.
- The assistant and AI managers use the new roles only in a short-passing team, one of them at most, and only when somebody else is on that side of the pitch.
- Styles: possession starts short with a midfielder dropping in and plays through a press, counter-attack goes over it and takes men on, low block goes long and over it.
- After half-time both teams now stand in their places. Before, the engine left everybody where the first half ended, and somebody far away could jump into place at the kick-off.
- Watching: a chance just before the whistle is now part of the last passage of the half, which begins as early as there is time for. Before, such a half could be over up to 17 s too soon (2 of 80 halves, now none).
- A keeper lying on the grass is now beaten by 70 cm instead of 50, or a goal could pass 25 cm from his glove (1 of 60).
- `live.test.ts` plays six matches for the fouls and allows one slide that begins further away than 1.05 m: it was seen once in 231 fouls, from 1.87 m.
- Measured with `npm run effects`: before the defending rebuild all 76 rows were right. With it, 73 of 76 (50 matches each). For step 8, right way but too small: mentality and goals conceded (1.82 to 1.84), short from the keeper and balls lost near your goal (30.3 to 30.8), changing sides and pass accuracy (0.7 points). Styles against each other, before the rebuild, 80 matches a pair: 1.13 to 1.62 points a match, and possession took only 0.56 from a high press. Seasons were not balanced.

## Wing play, step 1: past his man, and then? (24 December 2026)
Plan: Wing Play and Playstyles (v1), one folder up. Off with Harrow Bay settings.
- `inward` in `match.ts` holds who is on his way inside and since when. He starts by a cut past his man or by carrying it in (seat 72), and goes on for `insideFor` seconds, 4.5 at most. From there shots (`curler`), crosses (`inswing`) and passes between defenders (`slipIn`) are worth more, with his good foot only. `insideRest` keeps him from doing it again at once.
- `wrongCross`: crossing and shooting with the other foot is worth less, more so for a man with a poor one.
- `apart`: `Own` carries `dribble`, `touch`, `shot`, `finish` and `quick` as points above or below the blended skill, so nobody gets better overall.
- A shot is curled (`Flight.curl`) from 11 to 29 m, at an angle, not beside the goal line, with the good foot. `bend` takes away part of what the men in the way and the angle cost. `FRAME.foot` is then 2 or -2, the drawing takes a movement from the `curl` set, and `ballpath.ts` bends the ball further.
- Measured, both inside forwards on the opposite side, 130 matches: inside 7.7 times a match, then 44% pass, 19% cross, 15% shot, 2% of crosses with the weaker foot (wanted: each at least 15%, under 25%). Opposite-foot wingers: 65% cross, 18% weaker foot.
- Eight seasons with and without it, before Tactical Control step 4 went in: goals the same, shots 33.2 to 31.8 and 32.1 to 31.7, fouls 23.4 to 24.3 and 22.3 to 22.4, penalties 0.26 to 0.29 and 0.27 to 0.30.
- Open, for the big balance: long shots (over 19 m) score 0.3 to 0.8%, the Premier League about 3 to 4%; curled ones about 2%, and about 60% go wide. Penalties are just above the range. The price of changing sides often is smaller (pass accuracy down 0.6 points, 1.1 before). A striker sometimes walks the ball over the goal line and it does not count (4 in 80 matches before this work, 7 with it). Now and then a man jumps 2.6 m at a kick-off, also without this work.

## Wing play, step 2: one against one (24 December 2026)
Off with Harrow Bay settings. The user moved on from step 1 after its film.
- `hold` in `match.ts` holds who keeps the ball where it is, and how: he stands his man up (seat 73), puts his body in between when two are on him (74), or turns back (75). When the time is over he decides afresh, knowing what he has just done. Written down as a `dribble` that is `kept`, with `stand`, `shield` or `back`; a duel from standing has `stood`.
- From standing, quickness counts instead of a run-up (`stoodGo`). Strength decides how often a shield holds (`shieldHold`). After a shield the men who are free are worth more (`leftFree`). Full-backs do all this less.
- `wideCare`, `sobered` and `varies` keep ordinary, tired, beaten or busy men from trying all the time.
- The defender: `closes` shows him to his worse side and learns within the match which way he goes (`shows`); `faced` is how well he reads it; after three times past his man a second one comes (`helps`) and leaves somebody free.
- Pictures: `TRICKS` has `still` (47 feints from standing) and `turnback` (6 turns), and `carryguard` (2 steps) is how he runs slowly with a man close by. Left out: every turn of 180 degrees and four others, because the ball jumped 24 to 41 cm in one picture, and one roulette that spun too fast.
- Measured in league matches, all wide men together, per match: 5.6 duels a man, 33% won (wanted 33 to 41); stands his man up 7, shields 6, turns back 2. With three kinds of wide men in even teams: ordinary 4.7 tries, much better than the rest 9.7 (45% won), much worse 1.9. Same blended rating, better dribbler: 37% against 33%.
- Ghost touches: one in 27 s with the ball, 23 s before. Four seasons with and without: goals 3.41 and 3.37, shots 30.5 and 31.5, fouls 23.7 and 23.3; 27 and 28 targets missed.
- Fixed on the way, an old one: in the last seconds of a half the assistant could change a man although the manager was there.
- Three tests were tied to what happens in a few matches, and those are other matches now. Measured over many: a corner set up and then skipped 2 in 628 (2 in 643 before), two matches about 16 s apart at the end in 1 league of 12 (the same before), three goals in the last five minutes make a half 84 s longer. Their limits say so.

## Loans and swaps (Transfers and Seasons v2, step 5, 24 December 2026)
- For one manager. Loans and exchanges between brothers come in step 6.
- A loan costs about 8% of what the man is worth for a whole season, less in January, and more when his club goes on paying a part of his wage. You choose all, three quarters or half.
- Only men whose contract runs past this 30 June can go on loan. At most three in and three out. A borrowed man can't be sold, listed, released or lent on.
- A club asks for your man only if he would start there. It pays all of his wage if it can, else a part. You say yes or no; there is no haggling.
- In January you can call your man back at any time while the window is open. A club may call its own man back on 1 January, if he would start there now.
- Everybody goes home on the morning of 1 July, before the season turns, so his seasons stay with the club where he played.
- "Hardly plays": fewer than 35% of the matches, after at least five. The letter comes on the first of a month.
- In an exchange a club counts your man a little below what it would pay for him, and only takes men it needs who want to come. The same limit against quick profits holds as for a sale. The fee can be negative: then the club pays you.
- An exchange is one offer with one answer. The second man of theirs gets the wage he wants and the same contract length.

## Transfers with brothers (Transfers and Seasons v2, step 6, 24 December 2026)
- Time stops for everybody when one of them has news. Nobody is told whose news it is.
- A package is the fee, the value of men in exchange and twelve months of wages. Within 5% of each other he takes the club where he would play more, then the bigger one.
- A bid for a man of an ordinary club is secret until he has decided. The losers and the third brother then read every bid. The third brother is told only if a brother signed him.
- A brother gets an offer on the next morning, not at once, so both can plan the same day. His answer counts at once. His yes is refused, with the reason, if one side could not keep to the rules by then.
- When several brothers ask for one man, his owner chooses, whoever paid more. The others are told whom he chose.
- "One-sided" compares what each side gives by worth, not by the price asked: at least 60%, in both directions. Loans use the usual price of the loan. Paying a clause is never one-sided.
- A paid clause or a free summer move settles on the next morning. While the owner is away it waits.
- No computer club asks a brother for a man on another manager's behalf, and scouts don't name brothers' men. Their price is what they are worth.
- Offers still open at 23:00 on deadline day are gone. Not for summer moves.
- The two switches (stop for the window, no one-sided deals) belong to the host.
- No News tab yet. "Done deals of all of you" under My deals holds what brothers need; the tab belongs to the step where computer clubs deal too.
- Checked with three scripted managers who trade at random for two to three months: no money is lost between brothers, nobody is in two squads, and loading gives the same.
## Moving freely (Tactical Control, step 4b, 24 December 2026)
- `match/free.ts` holds the pairs (`Tactics.swaps`, slot by slot, in the plan) and the way a man comes short. The match and the pitch on the Team page both ask it. Without pairs and new instructions nothing changes, and the 48 recorded matches are the same.
- Changing places means taking the other's whole place: his spot, how far he goes near their goal, his height and his width. So the number of men who stay back is always the same. His personal instructions, his ideas and his attributes stay his own. It ends when the ball is lost, or at a corner, goal kick or kick-off.
- It starts when one man is out of his place and nearer to the other's, or now and then by itself (`swapOften`). Not while one of them has an idea to carry out or a duel. The same pair waits 40 seconds. One `change` event in the record.
- There is no hidden penalty for losing the ball during a change. Both really are out of place. The 10% more clean breaks promised in 5.7 have not been measured yet. That belongs to step 8.
- Roaming: every 3 seconds he compares his place with 16 spots around it: room, team-mates, distance to the ball, and whether the man on the ball can find him.
- AI managers: one pair up front (two for a coach who takes risks) when both are at home in each other's place and the team doesn't defend first. The striker runs behind or comes short, whichever suits him. The assistant gives a person's team the instructions too, but never the pairs.
- Measured, 75 matches each: about 40 changes a match for one pair, the hole filled after about 4 s. Run behind: balls behind the defence 4.1 to about 8, offsides 1.8 to 2.4. Come short (24 matches): 57 to 80 times on the ball, 5 m further back, 2.9 shots instead of 3.9. Roam free, a striker: 40 to 61 passes.

## Defending choices (Tactical Control, step 5, 24 December 2026)
- `match/defend.ts` holds the choices and where a man stands without the ball. The match and the Team page both ask it. Off for `HARROW_BAY` (`guards`).
- Only the defensive line moves the men at the back. Mentality moves the men in front of them, distances are about the width alone. The hidden low block (tight and deep) is gone: "Your half" does it.
- A team saved before starts where its pressing did: stand off is your half, normal is halfway, high is their box.
- Man marking first doubled the big chances against. Centre-backs now follow only a few metres up the pitch, and near the own goal whoever is best placed takes the man.
- Measured, 30 to 50 matches each: men at the ball 2.2 standing off, about 2.5 normal, 3.3 hunting; attacks down the side 48% to 58%; offsides with the trap 2.1 to 6.4; his touches 60 usual, 47 marked closely, 36 with two on him, 82 left alone; crosses 9.5 usual, 7.3 stopped.
- Short of the plan: 9 of 10 men within 8 metres of their place near either goal (about 4 in 10, 1 to 3 in 10 without), a press starting on a pass to the wing (24% to 28%, wanted 60%), marking the same man (34% to 39%, wanted double). For step 8.
- The high press lets in most goals of the five styles (2.3 a match against the others). For step 8.
- Tests changed: one-on-ones and crosses with the other foot use more matches; a foul by slide may twice begin from up to 2 metres; men running home at a kick-off after a goal may be 0.35% of steps, was 0.25% (measured 0.27%, 0.13% before, 20 matches).
## Strikers (24 December 2026)
- `match/strikers.ts` holds the runs (line, channel, short, spin, near, far, spot) and the ways to finish (`STRIKES`). Every way has a price (`STRUCK`): what it gains in one situation it loses in another. All new settings are 0 in `HARROW_BAY`.
- A striker starts his run when the man on the ball can play it, not before. A clever one (positioning, composure, vision) picks better moments, better shots, and passes to a man who stands better.
- The way he shoots goes to the screen in `FRAME.foot`: the sign is the foot, the size is the place in `STRIKES` plus 1. The movements are the sets chip, poke, stretch, outfoot and overhead in the pack.
- Sliding shots only within 11 m. After one he is down for 1.5 s, after an overhead kick 2.2 s.
- Traits and playstyles change what a man tries, never how good he is. A man has one playstyle at most, or none. Database version 13: `players.style`, NULL means not asked yet. Strikers of older saves get theirs once, from their id and attributes.
- A small shooting habit (under 0.003, such as a poacher's) no longer lets a striker shoot from poor positions. Only men who like distance do.
- Measured, 50 matches each: every trait raises its own number by more than 25%. A fox in the box takes 43% of his shots first time and 11% from afar, a sharpshooter 33% from afar, a false nine holds the ball up 15 times against 3.4. Overhead kicks are rare: 24 in 220 matches for two men with the trait, 2 without.
- Not measured: whole seasons, top scorers and `npm run calibrate`. That belongs to the big balance at the end.
## Finishing by attributes (24 December 2026)
- `skillAt` in `match/strikers.ts` adds points to a man's finishing for the kind of strike. Curled and outside: dribbling and first touch. Placed, chipped and one against one: composure. Driven: shooting and strength. First time: touch. Sliding: touch and jumping. Overhead: jumping and touch. Headers: heading and jumping, where only finishing counted before. Laces and toe pokes stay with finishing and shooting.
- Everything is compared with an ordinary striker, whose touch, leap and strength are a little below his finishing. He gets nothing on top, so the balance hardly moves. `ownFinish` is the weight: 2, and 0 in `HARROW_BAY`.
- `speedOf`: from 15% slower to 13% faster than the usual speed, by shooting, strength and energy. The speed itself does not decide whether it goes in; a driven shot already gets its points from the same attributes.
- Measured, 80 matches each with one pair of attributes 18 points up or down: a poor header of the ball loses about 9% of each chance and a good one gains about 3%, poor touch costs about a quarter of a curled shot's chance.
- The animations are still the same for good and poor strikers.
- A man who likes to round the keeper now carries the ball on towards him when nobody is right behind. 220 matches: 85 times without the trait, 195 with it. Before, 88 and 111.

## Decisive in the box (24 December 2026)
- Off with Harrow Bay settings (`decisive`, `dwell`). It holds for everybody, not only strikers.
- Why they dawdled: a pass or another touch was worth the place on the pitch, a shot only the real chance; and a man who got the ball unmarked waited 2 to 4.7 seconds before he decided.
- Now everything near goal is measured by the shot that comes of it (`sight`, `later`). Whoever has only the keeper between him and the posts (`opening`, up to 15 m) wants to shoot. He decides within about half a second, and each second on the ball makes another touch less attractive. Everybody may hit it first time, but not from a poor spot.
- Measured with `npm run box`, 150 to 200 matches: a man who sees the goal shoots 77% (27% before), passes 14% (39%), loses it 9% (34%); 0.44 s until the shot (0.86). Of his passes 44% lead to a shot (17%).
- Open, for the big balance: shots 30 a match (26 before, Premier League 25 to 27.6), passes 1,009 (872 to 939). Goals 3.3 to 3.5 in these matches (3.2).
- Open: with this, `wings.test.ts` had 40 of 120 kicks with the other foot (limit 32%), and `scenarios.test.ts` missed 'more tackles won'. Both passed without it. Not found out whether that is chance. The 'second look' test in `attacks.test.ts` failed before this work too.

## Is it working? (Tactical Control step 6, 24 December 2026)
- The second look (`secondLook`) is on. It never changes a match (test) and costs about 2% of match time. A ball, a shot or a take-on he would not have chosen without the instructions carries `factors.yours`.
- `analysis/plan.ts` reads only the event record. Rows count facts: an idea is tried once somebody plays the ball it is for, not when a man sets off. A setting counts every time it applies. "Your idea" under a chance is stricter: the run was started by the idea and that man shot or gave the last ball, or the choice was marked `yours`.
- The verdict compares his last five matches with that idea with what an ordinary try brings between two equal teams (`USUAL_TRY`, from `npm run plans`, 210 to 300 matches each). It needs two matches, 20 tries, and a gap luck alone gives less than one time in five. Measured on matches it was not taken from: 17%. The spread is the measured one: taken from his own few tries it gave 33%, or hid the good runs. Measure again after the big balance (step 8).
- Nothing about a plan goes into an event anybody else gets: `mine` is added in `LiveMatch.now` for his side only, and `live.working` answers only for the asker's own match. `server/test/working.test.ts` checks it.
- Numbers beside the match stay 5 match seconds behind the picture, so that no goal is counted before it is seen.
- Rows are kept in the match report. No migration was needed. Reports from before have none.
- Open: ideas seldom cost anything in the rows (a counter-attack counts for 12 seconds after the ball is lost). A full-back is named only when the record shows him upfield just before.

## Full test of transfers (Transfers and Seasons v2, step 7, 24 December 2026)
- Three scripted managers after the same players, three leagues of 1,000 days without the autumns: nobody sold twice, every manager's money explained by his own deals, nothing below zero, no budget or open offer sent to another one, the same league after loading.
- Two full seasons over real connections (`npm run evenings -- 38 brothers 2`): nothing wrong in 76 matchdays, with a power cut in a window, dropped lines, two handovers, and Sam away for all of January. An earlier run of the same said once that Sam was sent a number of Leo's. It did not come back, and its cause is not known. The script now prints where it stood.
- Buying to sell again (men without a club, talents, cheap men): at most 9% a year more than a manager who does nothing. Only shopping: at most 3.4 OVR better a year. The scripts make up the results of the autumn, because they don't matter here.
- 3 leagues of 20 years: strength, champions and promoted clubs as planned. Division 2 has 3.46 goals a match (wanted at most 3.28): for the big balance at the end.
- New rules from it: a man whom a manager let go can't join a brother for a year, and nobody goes back between two brothers within a year. Both end with the host's switch. Men out on loan count among the 30. A club that has spent its money withdraws its offer.

## Clubs trade (Transfers and Seasons v2, step 8, 24 December 2026)
- `server/src/clubs.ts`. A club looks for the position it is weakest in, and buys a man who would start there, is at least one point better, wants to come, and whom it can pay. It pays the price a manager would be asked. How many deals a day has comes from the date and the seed alone (`busy`), so quiet nights can still be told from others before the matches.
- The weakest man in that position goes the other way if he wants to and the money allows. Otherwise the seller finds somebody abroad and the weakest man has no club.
- Managers' men are not touched. For them clubs bid openly, as before.
- A rival for a man a manager wants (`rivalFor`): 15% of the time early in a window, 45% in its last week and the rounds of deadline day, 5% for a man without a club outside a window. The first try with 25% and 8% lost a manager 5 of 194 offers, now 15. Whether there is one, and what it bids, is decided without looking at the managers' offers. The same contest rules hold: best package, and within 5% the club where he plays more, then the bigger one. Everybody sees the bids afterwards.
- No rival for loans, for men who come in summer, or for a brother's man.
- Measured in one league over 1,000 days: 45 to 50 moves between clubs in August, 11 to 16 in January. Compared with the same league without these trades, Division 1 ends 0.6 OVR lower and Division 2 1.8 higher. Clubs without a swap find a man abroad, which adds strength. For the big balance.
- The alarms "was sent what another one has" in `npm run deals` were false: a player's number and the size of a ground happened to be the same as a fee. The scripts now leave out what is known to all. That may explain the one alarm of step 7, but it was not proven.

## One question, one owner (Every Position step 1, 24 December 2026)
- `Habits` is `Place` (push, hold, drop, wide, late, across) and `Way` (the rest). Only `ROLES` may use `Place`; a playstyle or trait that moves a man does not compile. `habitsOf` takes the strongest wish of each kind and no longer adds them up; of two opposite ones he gets both.
- `repeats(style, trait)`: a trait that only says again what the playstyle says is never given. The five extra points for traits that match the style are gone.
- Playstyles still exist only for strikers. Those of another position come in with the step that builds what they do, so that no label promises something that does not happen. `makeManner` is ready for all positions. The three striker traits for wide men (curls it, hits it hard, peels off) come with Wing Play step 3.
- Migration 14 renames and cleans the traits in a save. Playstyles stay with the same men.
- Found on the way: since the strikers were rebuilt, a waiting striker always stood on the last man, whatever his role said. `rolePlace` (0 in `HARROW_BAY`) puts a deep-lying forward back where he belongs.
- `keeperOwn` (0 in `HARROW_BAY`): reflexes for shots, reach for high balls, hands for what he holds, each as a difference from `kee`, so an even keeper plays as before.
- `execute.ts`: clean, ordinary, poor only names what already happened. It costs no luck and changes no match. `FRAME.clean` takes it to the screen, for kicks, headers, crosses, shots and first touches. Tackles and saves follow with the positions they belong to.
- The screen measures in each recording how far from his body a man meets the ball, ranks a set by it, and prefers a close one for clean and a stretched one for poor (`NEAT`). Names of recordings are not used. This is one wish among others: direction, foot and pace still count more.
- Attributes do not yet weigh more. That is step 2 and later (`handSpread`).
- Compared over 360 matches with the version before: goals 3.48 and 3.54, shots 31.4 and 31.3, passes 1,039 and 1,038; a team ten points better won 64% and 61%. All within chance.

### Tactical Control, step 7: during the match (24 December 2026)
- `tactics/calls.ts` in the engine holds the calls, the plans and the rules as plain functions on a sheet. The server plays by them and the screens show previews with them, so the two cannot disagree. The match itself knows nothing of calls: it gets settings, as from any change. `HARROW_BAY` is not touched.
- `called(sheet, call, off)` lays a call over a plan. `off` is what his own hand has taken back (`takenBack`). The plan is never written to, so switching off gives it back with everything changed in the meantime.
- `Forward!` goes from the full-backs to the front, one level a man. The centre-backs, an anchor and any other man who guards stay, and a step that would empty a wing is not taken. `Get it wide` sends the nearest man out where nobody is wide.
- Changing plan: men who have a place in the new plan take it, the others get the places left by who suits them. Substitutions made stay made. A call ends with it.
- Rules look at the score the screens have reached (`LIVE.ahead` steps back), so no change of plan gives a goal away before it is seen. A rule works once. A change of plan by hand stops them; a call or a new instruction does not.
- Kept in the table `sheets` under the name `(plans)`. No migration: a name given by a manager can never begin with a bracket. The plan that starts is still `(current)`.
- What he changes in a plan during a match counts for that match only, as before.
- Plans, calls and rules reach only his own screens (`LiveNow.plans`). `server/test/plans.test.ts` checks the other brother and the stands.
- Not balanced. That is step 8. How much each call gains and costs over many matches has not been measured.
- Seen on the way: `live.test.ts` "no man is seen inside another for long" fails with 3.5 s (2 s allowed), also without this step.
- `rolePlace` measured: a waiting deep-lying forward stands at 71 m, a poacher at 76. Before, 75 and 76.
- Open: `live.test.ts` 'no man is seen inside another' fails on its five matches (3.5 s); before this step it passed on them. Measured on the screen over 210 matches: men inside each other for more than 2 s in 7 matches before and 9 after, nearly always a centre-back and a midfielder of one team, at the same few spots in front of their own goal. So the fault is older and no clear increase is measured. It needs its own fix.
- Open: `scenarios.test.ts` 'a strong team usually wins' gave 85% (limit below 85). Over 400 matches (80 against 65): 82.5% before, 83.3% after. `wings.test.ts` had 183 of 557 kicks with the other foot (limit 32%); over four times as many, 640 of 2,224 before and 678 of 2,263 after. Both within chance, both for the big balance.

### "My plan" tied to the men (24 December 2026)
- The user could not see what the rings were for: they lay on empty grass and belonged to nobody. Now everything in `overlay.ts` starts at a man. What is read from it is who is out of place, and how far.
- No way back for the keeper, for whoever has the ball or is within 9 m of it, for less than 6 m, or when more than five men are away at once (a corner, or the ball has just changed hands).

### Every Position, step 2: the full-back and his winger (24 December 2026)
- `pairs.ts` holds the rules, `match.ts` asks them. Only a man told to join in goes (far 2 or more), one at a time in a team, never while an idea is on. New settings are 0 in `HARROW_BAY`; the 48 recorded matches are identical.
- Measured over 28 matches of one right-back at 70, told to join in: past his winger with the ball beyond 60 m 5% without a playstyle, Runner 13%, Creator 6%, Crosser 3%, Stopper 2%. Told to support: 0 to 0.1%. Crosses a match: Crosser 6.7, the others 1.9 to 3.4. Tackles: Stopper 16.8, the others about 10.
- One attribute 15 up against 15 down: pace 18 against 13 dribbles, stamina 21 against 11 runs, tackling 77% against 49% of tackles that came off clean, strength 82% against 44% of shoulder duels won (few of them), crossing 22% against 16% of crosses met (28 matches, so rough).
- The hole behind two Runners: the nearest man is 13.4 m from it instead of 14.5 m. Their goals and expected goals went down a little, within chance.
- A team 10 points better won 65.2% against 65.4% before, 800 matches each. The first 400 had said 67.0% against 60.5%: chance. These teams have no full-back told to join in, so this says nothing about the runs themselves.
- The test "a keeper with good hands lets fewer shots slip" from step 1 had passed by luck: hands decide between catching and pushing it round the post, not how often it drops in front of him. The test now measures catching. Dropped balls belong to step 5.
- Not done: tackles, crosses and passes of a full-back were not compared with Premier League numbers. About ten tackles a match for one man looks like far too many. For the big balance.
- At the user's request only what this step touched was tested at the end. In the full run before that, two browser and server tests failed or did not finish on a computer under heavy load ("three browsers…" ran into its time limit, "the window stops the days…"), and were not run again.

## Wing play, step 3: traits and the weaker foot (24 December 2026)
Plan: Wing Play and Playstyles (v1), section 6, with the ten traits left by Every Position (v1), section 7.
- A trait adds to what he tries (`Way` in `roles.ts`), never to how well it goes. `likes` in `takeOn` picks the way past a man; the chance of success is worked out without it. *Crosses early* shares `early` with the playstyle crosser. `oneTwo` and `back` are apart on purpose: `back` is only for a full-back who is told to join in.
- `npm run traits -- [matches]` plays league matches with and without each trait. All 16 with a number of their own do at least 25% more of it (24 matches each): from 26% (likes to dribble) to 236% (killer pass). Nobody got past his man more often because of one.
- Four old traits did nothing: a role already wished for more, and the strongest wish counts. *Likes to dribble*, *shoots from distance*, *plays short passes* and *plays long balls* are stronger now, the last two groups with keys of their own (`afar`, `long`). A sharpshooter has `afar` too.
- *Peels off to the far post* stays with strikers: every wide man already goes there when the cross comes from the other side, so the trait moved its number by only 8%.
- Weaker foot: `Player.weak`, 1 to 5, drawn once from touch and dribbling. It sets what the other foot costs him (`WEAK` in `match.ts`; three dots cost what technique used to) and how willingly he uses it: a winger on the opposite side takes 25% of his kicks with it at one dot and 46% at five.
- Who avoids it uses the outside of his good foot, which is less exact. So the habit has a price.
- New wide men: about 40% are on the opposite side, 10% before. Men in a running league keep their stronger foot, as the user decided, so there it changes only as new players come in.
- Migration 16 adds the column. `loadState` then asks `feetOf` once for every man, from a random stream of his own, so playstyles and older traits come out as before. Tried on copies of the five real saves: ratings, attributes and stronger foot unchanged, nobody with more than three traits.
- Before and after in league matches (40 each): shots 38 to 39, goals 4.2 to 4.3, crosses 35 to 36. No real change.
- Not done: teaching traits is step 6 of the plan. Everybody can see every man's traits, because there is no scouting yet that could find them out.
- At the user's request only what this step touched was tested at the end. In an earlier full run of the engine tests, before the merge, three tests outside this step failed. The keeper test is fixed since. "The second look changes no match" expects `secondLook` to be off in `TUNED` and fails without this step too. "Getting past a man leads somewhere" sits on its 6% limit: 5.8% without this step, 5.9% with it.

### The back line keeps its height (24 December 2026)
- Complaint: with a high line the defenders drop too deep and everything sinks with them. On average the line stood where the plan said, but after they had pushed it back and then played the ball back, a high line was 9.5 m too deep (more than 6 m in 72% of these moments). Cause: any opponent within 50 m of goal (`goalSide`) drew his marker goal side of him, strikers went along to the new last man, and nothing brought the line up again.
- `holds` (0 in `HARROW_BAY`): the back men agree on one height (`heightOf` in `defend.ts`). The chosen line comes first. Up when the ball goes back or the man on it is pressed, up to 3 m down when he has time, back at once for a ball over the top, nothing of it near the own goal. The height moves at 4.5 m/s up and 6 m/s down, so nobody jumps.
- A back man may step out to a man in front of the line (a full-back further, to his winger) and gives a runner 2.5 m. After that the runner is offside or the ball is on its way. Man marking gives more of both.
- Midfielders guard an area: 6 m from their place, more when they read the game badly, with "Near the ball" and close to the own goal. Not when told to mark.
- `LINE_STEP` 6 to 8 m, so that deep, normal and high can be told apart. The Team page draws the same.
- Attackers hold their run when the line steps up, the clever ones sooner, and a passer sees a man who is clearly off. Without this they ran offside 8 to 10 times against a high line.
- Measured (`npm run line`): settled, a high line is within 1 m of the plan (was 3 m under), after a ball back 3 to 4 m under (was 9.5), the four men 3 to 4 m apart (was 6 to 7), more than 8 m apart with the ball 28 to 48 m from goal in 5% (was 21 to 35%). In 120 matches: goals 3.40 (3.23 before), shots 27.8 (30.1), offsides 3.7 (3.7), fouls 21.1 (20.0).
- Left for step 8: a deep line is still ragged when a full-back goes out to a winger. Fouls went up by one.

## Wing play, step 4: playstyles for wide men (24 December 2026)
Plan: Wing Play and Playstyles (v1), one folder up.
- `STYLES_OF` in `roles.ts` holds one entry for each line of the pitch, so a Runner on the wing is not a Runner at full-back. A playstyle changes what a man tries, never how good he is or where he stands, and a wish counts once.
- Wide playstyles: Speedster, Trickster, Crosser (role that suits them: winger), Cutter, Runner (inside forward), Creator (wide playmaker), Worker (any). About two thirds of the wide men have one. The Cutter needs his stronger foot inside.
- `assignRoles` gives a suitable role a small bonus. Traits that go against a playstyle (`never`) are not handed out with it.
- Save version 17 clears the playstyle of wide men, and loading asks for it once. Tried on copies of five real saves: ratings, feet and all other players the same as without it.
- Measured with `npm run people -- 32 RM` and `RW`: every pair can be told apart from match numbers, the closest (Worker and Runner as wide playmaker) at 7.5 and 8.2 times the noise, and none is simply better. The tool exaggerates: there a Cutter as inside forward has 11 shots, in ordinary matches 4.1 (as winger 2.3).
- Merged on top of "The back line keeps its height". The film `wing-play-4.mp4` was made just before that, so its matches have the older back line.
- Only what this step touched was tested. `transfers.test.ts` stops at "Send the offer" (button stays disabled); it does so without this step too. Not looked into.

## Wing play, step 5: without the ball (24 December 2026)
Plan: Wing Play and Playstyles (v1), one folder up. The full-back's own runs were already built in Every Position, step 2.
- `engine/src/match/wide.ts` holds the choices: wait wide, to feet, between the lines, behind them, far post, edge of the box. Habits (role, traits, playstyle) decide how often. Three tunables, 0 for Harrow Bay: `offers`, `makesRoom`, `goesBack`.
- Going back is one number, `goesBack()`: work rate, legs left, the settings "stay up" and "track back", duty and pressing. The jobs count for more than the man. Who does not go is not counted on to mark anybody.
- "Tracks his man" is not a trait: it is the setting "track back". "Arrives at the far post" is the existing trait "peels off to the far post", now open to wide men. Save version 18 gives it to a few of them (6 to 14 of about 165 in five real saves); nothing else changes.
- Measured with `npm run offball` (24 matches for each kind of man), before and now, for a winger: at the far post when a cross comes from the other side 34% and 64%; runs in a match 220 and 86; metres he moves inside for his full-back 1.3 and 6.8. Beside their full-back with work rate 40 and 90: 65% and 60% before, 73% and 92% now. Goes after a ball he lost (80 matches): 35% and 37% before, 26% and 44% now.
- Not better: his shots at the far post are as rare as before (about 0.2 a match), although he is there more often. For the big balance.
- Whole matches (150): shots 28.7 and 28.5, xG 3.32 and 3.30, goals 3.09 and 3.23, offsides 3.6 and 4.3.
- `npm run people -- 32 RM` and `RW` are still ok. Only what this step touched was tested, no whole seasons.

## Wing play, step 6: AI managers and learning (24 December 2026)
- `WIDE_KINDS` in `tactics/manager.ts`: which wide playstyles each way of playing asks for. It counts in `madeFor` (buying) and in `edgeIn` (picking the team, at most 1.5 points). Wide men only.
- `adapt` answers a wide man by his playstyle: a one-footed Cutter is shown to his weaker foot, a Speedster or Trickster gets two men, others are marked closely.
- `world/learning.ts` holds the rules of teaching, `server/src/teaching.ts` runs it, save version 21 adds the table `lessons`. What he is good at, his age and the coach's `teaches` for his unit decide weeks and chance; the seed decides the outcome. Checked in the morning routine by date, so skipped days don't matter.
- Not done: coaches of other clubs do not teach their men yet; a habit can't be unlearned.

## Head coaches of the other clubs (24 December 2026)
- `engine/src/world/coach.ts`. Name, country and birthday come from the seed, so running leagues have them too and no migration was needed. The character is the `Profile` that was always there.
- It shapes the market: age and style of the men they buy, the share of their money they spend (thrift), up to a tenth more or less asked for men they need (loyalty), and how high they bid as a rival (risk).
- Shown on Home, on the club's Squad page, on the line-up card, and in letters about offers.
- Not built: careers (sacking, hiring, retiring). They grow older for ever until then.
- The managers' 3D photos had failed since the new cloth code (`Wardrobe` in `man.ts` looked for a football shirt). Fixed.

### The match balances itself overnight (24 December 2026)
- `npm run balance` (`balance.ts`, the sums in `balance-sums.ts`, one season in `one-season.ts`, which `seasons.ts` uses too). It is step 8's tool: build first, then let it run.
- It plays a copy of the code made at the start (`balance/run/code`), so work on the game during the night does not get in. Another engine starts a new run; the old one is put aside.
- One round: 72 leagues played twice with all 45 numbers moved up or down at random, and then the other way round. From that it learns what each number does to each goal, works out small changes together, and tries them whole and half in other leagues. It keeps a change only if the gain is larger than luck.
- Limits: it may only move how often things happen (`knobs`), never how men stand, run, mark or hold the line, never the ball, the referee or what a tactic, trait or playstyle does. Before a change is kept, `effects.ts` runs with the old and the new numbers: no tactic may lose more than half of what it does, and the five styles may not drift apart. Crosses, duels, tackles and how far out they shoot should stay as they are.
- The proof is old against new in leagues it never used. Without a gain of twice the luck the report says so.
- It never changes the game. `-- use` writes the numbers into `TUNED`, and refuses when one has been changed in the meantime.
- Seen while building it: in league matches there are about 44 shots and 4.4 goals a match (first four rounds, 40 to 80 matches), much more than between two equal made-up teams (28 and 3.4). No single recent switch explains it (`holds`, `scan`, `receive`, `mids`, `turns`, `duels`).
## Income (Transfers and Seasons v2, step 9, 24 December 2026)
- `monthOf` and `prizeOf` in `engine/src/world/money.ts`, `#months` in `game.ts`, table `ledger` (migration 20), tab Books. Only managers' clubs have books. The others still get one sum each June.
- A quarter of what a middle club got each June now comes month by month, and the rest is prize money on 1 June, so a club that keeps to its wage budget has about as much as before. Sponsors fill the gap between the wage budget and the other income. Whoever pays less in wages keeps the difference.
- Measured over nine months: 6.2m and 7.3m left, for 5m planned.
- There is no debt yet (step 10): money never goes below zero, the owner pays the rest.

### Every Position, step 3: midfield (24 December 2026)
Plan: Every Position (v1), sections 5, 6, 8, 9 and 10. Settings `scan`, `receive`, `mids`, `turns` in `tunables.ts`, all 0 for Harrow Bay.
- **Looking around** (`match/sight.ts`): a man knows who is in front of him within his reach, who is near, and whom he saw in the last 3.5 seconds. Vision sets how often he looks over his shoulder and how far he sees. Passes, through balls and threads only go to men he knows. Where vision used to count in the choice itself it is now fixed at 66, so it counts once. The head turns on the screen (`FRAME.glance`, `FRAME.size` 95).
- **Receiving** (`firstTouch` in `execute.ts`): metres off and seconds until ready follow from first touch and from pressure. The worst touches run loose from his foot one step after he took the ball, so the ball never moves without a man at it.
- **Composure** (`nerves`) counts only with an opponent on him.
- **Playstyles** in `STYLES_OF`: Runner, Carrier, Passer, Metronome, Hunter for CM and DM, one entry each because other things are usual there. They change manner only, never place. Team-mates look for a Metronome who is free and for a Runner who is on his way: a wish, not a better pass.
- **Taking turns** (`turnOf`, `leaves`): two midfielders with the same job do not go forward together.
- `skillSpread` 0.25 -> 0.215. The new attribute effects, on top of the new wing play, made a side that is 10 better win 68.6% instead of 62.9% (900 matches each). With 0.215: 64.6% against 63.0% (800 fresh matches each), within chance.
- Measured with a man 15 up against 15 down: long passes 7.3 against 4.6 (vision), poor first touches 8% against 48%, poor passes 10% against 17% (passing) and 10% against 18% (composure). Forward passes: Passer 43%, Hunter 33%.
- Test sides hid two weak spots that real club sheets showed: a Metronome got only 6% more of the ball and a Runner was no more in the box than anybody. Both fixed. Check new playstyles with club sheets too.
- Open for the big balance: runs of more than 30 m with the ball went from about 2.0 to 2.9 a match for both sides together. In a pair of holding midfielders a Runner still seldom gets the ball.
- Saves: version 19 asks midfielders once. 43 recordings went into the sets `heavy`, `controlback`, `controlbounce`, `guardrun`. Left out: two heavy touches that jump, "slows down and turns" (takes the ball off its way), and the look-over-shoulder clips (the head does it).
- Not built: the midfield traits of section 7 (stays on his feet, steps into passes, changes sides, turns with a man behind him, plays it first time, puts his foot on the ball, stops the counter).

## In play: labels stay with the shape (25 December 2026)
- Bug: on the Team page and the match tactics board, In play without the ball showed men far from their real places. `apart` (`client/src/spread.ts`) pushed each overlapping pair only along the pitch for 40 passes. Without the ball a line is tight: men stand about 9 to 10 m apart across the pitch, under the 11 m label gap, so every neighbouring pair was pushed up or down the pitch by 14 m, and the pushes cascaded and created new overlaps. On the saved sheet at halfway, without the ball, men moved up to 20.6 m; over the presets, up to 64 m.
- Fix: each overlapping pair is nudged along whichever axis needs less room (in practice sideways for a level line, up or down only for a real collision), and nobody moves more than 5 m along either axis from his true place (7 m at the pitch bounds). The shape passed in is not changed, and the Team pitch and match board share the same rule.
- Tests: `client/test/spread.test.ts` holds every preset, ball and phase within the 5 m reach and the pitch bounds, and checks that a level back line is split sideways and not up the pitch. Measured over presets and phases: max displacement 64 -> 7.1 m, mean 7.0 -> 1.8 m; label overlap area fell from 205 to 34.
