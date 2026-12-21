# Changelog

## Unreleased
- Project set up: shared types, seeded random numbers, logging, database with migrations and backups.
- Match engine ported from Harrow Bay. 48 recorded matches play out identically.
- Fixed: low-block players stood offside, about 30 times a match. Now about 2.
- Match engine rebalanced. 20 of the 21 targets in the plan are met (see decisions.md).
- The engine now reads our 23 attributes and 14 positions, and was rebalanced for them.
- Full event record: every pass, dribble, tackle, shot, foul, card, restart and change, with its chance and reasons.
- World generator: 40 clubs and 1,000 players from a seed.
- Fixtures, league table with tiebreakers, lineup picker, injuries, suspensions and a season runner.
- `npm run seasons` checks 100 seasons, and `npm run report` writes one to read.
- Team ratings, overall and by unit. The season report shows OVR everywhere, expected against actual finish, match ratings and every squad.
- `npm run calibrate` measures the balance.
- Tactics: six shapes, 20 roles with duties, nine team instructions, five presets, five-step mentality.
- Set pieces: five corner routines, three ways to defend them, wide and direct free kicks, ordered penalty takers.
- Personal instructions, up to two a player: shoot more or less, simple or risky passes, wide or inside, forward or hold, hard or safe tackles, mark a named opponent.
- Changes during a match settle over 6 match minutes, or 10 for a new shape.
- AI managers: a style and habits for each, system choice, adjustments for the next opponent, decisions during the match, rotation.
- New football: balls into the space behind the defence, breakaways, midfielders arriving in attack, shots from distance, and defenders who watch a man who keeps getting chances.
- Shared match clock: every half lasts two real minutes.
- `npm run effects` measures every setting and plays the presets against each other. The season report shows managers' styles and changes.
- Emergent player quality: every player has hidden limits, his own needs and up to two on-pitch traits. What he shows depends on his role, the style, his coach, the people around him and his confidence.
- OVR is now a player's recent level, so it moves with his situation.
- Players who know each other combine better. Goals, missed chances and losing a partner change confidence during a match.
- A player at his best gets more of his team's chances, and opponents prepare for known scorers. Top scorers came down from about 36 goals to about 30.
- AI managers pick the eleven that shows most together. The season report tells five player stories with reasons.
- `npm run conditions` moves the same players between clubs and measures the difference.
- M2, the single-player game. `npm start` opens it in the browser.
- Badges for 40 clubs, home, away, third and goalkeeper kits that never clash, and a face and body for every player and staff member, drawn with Harrow Bay's code.
- Screens: saves and new career, club, team, squad with player cards, fixtures, table with scorers, match report. OVR is next to every club and player.
- Team screen: shapes, styles, all instructions, roles, duties, personal instructions, set pieces, saved tactics, and what each change does tonight, player by player.
- Live match in a 3D ground with four cameras: key moments slowed down, substitutions, tactical changes, two timeouts, half-time, other scores as they happen, three speeds, skip to the end, or a quick result.
- Player cards: now, best so far, a rough limit that narrows as he is watched, reasons, and needs once they are known.
- Messages from staff about injuries, bans, tired players and what has been learned.
- Saves after every matchday, with three backups. If a matchday cannot be saved, the game goes back to before kick-off.
- Fixed: reasons claimed that a player had been left out or had a settled job when neither had happened.
- New main menu: your club's dressing room, with its badge, your players' shirts and your manager in a club tie. Continue, New game, Load game and Online. Online says that it is not ready until M3. A Menu button leads back from inside a save.
- Custom formations. The team has three, for the same eleven men: a base one, one with the ball and one without it. The base one is how you line up for every kick-off, and what the eleven is picked for. Put players on 25 grid spots, or start from 11 ready-made shapes. Arrows show who runs where when the ball changes hands, and he really runs it.
- Every player has a role and duty with the ball and a job and height without it. Ten new jobs: hold shape, press, lead the press, screen, cover, step out, track back, stay up, tuck in, guard the wing.
- A man with two positions shows both numbers, and his OVR blends them. "Settled" counts each formation by itself.
- On the team screen a click only selects a player. Dragging one onto another swaps them.
- The board warns about gaps in each phase. Either formation can be changed during a match, on a new Shape tab.
- AI managers choose a second formation that suits their style and players. `npm run pairs` measures the pairs and looks for shapes that beat everything.
- Older saves open as before, with the formation they had in all three.
- M2b, part one. Goal nets hang from their knots, bulge where the ball hits and ripple. The ball flies, dips, curls, bounces, spins, comes back off posts and drops in the net. New movements with drawings in between: passes and shots look different, high and low dives, six ways to react to a goal or a miss.
- Real sizes: men are 1.88 m, the goal 2.44 m, the ball 30 cm across so that it can be followed (22 in life). All are drawn half as big again only in the view from far away.
- Keepers dive along their goal line to where the ball goes, with gloves. They fall, lie and get up. A goal beats them: out of reach, too late or the wrong way.
- In key moments the camera comes round to face the goal, as on television.
- Players now really touch the ball. Kicks leave from the foot, headers from the head and throws from both hands, and the leg swings in time with the strike. First touches land on the foot, dribblers push the ball along in front of them, a man who wins the ball steps in to it, and free kicks and corners have a short run-up. In fast forward the ball goes from one man's kick to the next man's feet; not every pass is shown there, because there are too many a second to see.
- Goals are shown again in slow motion, from behind the net and from behind the scorer. The clock waits, but the time comes off the two minutes of the half, so a match is as long as before. In a very full half a goal gets one side or none. Skip ends a replay.
- Matches can be played in the evening, not only by day or night.
- New stadiums. Every stand shows its real level: grass bank, terrace, covered stand, two tiers, or three tiers with glass boxes. Corners join when both stands beside them have at least two tiers. Club and ground names are on the boards and the roof, and small clubs have houses and trees behind them where big ones have a city.
- Day, evening and night have their own sky, light and shadows. Floodlights give every player four shadows.
- The crowd sits, gets up when its team comes near the goal, and jumps with its arms in the air after a goal, while the other fans sink into their seats. Away fans have their own section behind one goal, with stewards beside them.
- Behind the net a diving keeper is now seen from behind, and nobody blocks the view behind the scorer.

## M3, step 1: seats
- A league can have one to three managers. Each has his own team, saved tactics, inbox, reports and staff. Single player is a league of one and plays exactly as before.
- Every connection belongs to one manager. News, frames and answers go only to him.
- Only the host opens, closes and starts leagues, and starts a matchday.
- Several managers can play matchdays by result. Two who meet share one match and get a report each.
- Save version 3. Older saves are brought up to date when they are opened. Nothing is removed from them.
- One-on-ones: fewer of them, more saves, fewer wild misses. Not fully tested yet, see `decisions.md`.

## M3, step 2: joining
- Online in the main menu: host a new league or one from before, with an address and a five-character code for the others.
- Brothers join from a browser on the same home network: code, then name, face, club and a four-number PIN. Their browser is remembered, another one asks for the PIN.
- Lobby: who is here, their clubs with overall, a draw when two want the same club, a club kept for somebody who comes later, and taking somebody out before the start.
- The clubs offered are the six mid-table ones closest in strength: 1.8 points apart on average, 2.9 at most in 25 worlds.
- Leagues to play together have their own list and never mix with the ones played alone. Save version 4.
- The host starts each matchday and it is played by result. Ready, the timer and live matches together are the next steps.

## M3, step 3: ready
- A bar on every screen when playing together: who is choosing, ready, reconnecting or away, and the time left.
- The matchday starts when everybody present is ready. The clock runs from the first Ready, 3 minutes unless the host chooses 90 seconds, 5 minutes or no limit. Everybody then sees his own report.
- Ready saves the team on the screen first. Whoever is late plays with the team he last saved, and is warned in the last 30 seconds.
- Away: the assistant picks fit men and keeps the manager's formations, style and instructions. The saved team is not changed.
- A lost connection is waited for one minute, then counts as away. Coming back after that ends it.
- The host can add a minute, change the limit and start at once. Everybody sees what he did.

## One-on-ones: balance measured
- 100 seasons and all match checks run at the final settings. 3.3 one-on-ones a match in place of 6.3, half of them saved by the keeper. No settings changed.

## M3, step 4: one clock
- Matchdays together are live. Up to three matches start, break and end together, and each manager sees his own with his brothers' scores beside it.
- A timeout stops all the matches and says whose it is. The break ends when everybody there is ready, or after 45 seconds.
- 2x, 4x and skipping to the end need a yes from everybody there within 15 seconds. Going slower needs nobody.
- Goals are shown again in a corner window while the match goes on. It can be closed. Goals in the other matches are a short message.
- A lost connection does not stop anything: after a minute the assistant makes the substitutions, until he is back. "I'm away" hands over at once.
- The host can stop in the middle of a matchday. That matchday starts again from kick-off next time.
- The match can be followed on a phone.
- Fixed: while a match ran, the club screen counted that matchday as played.

## M3, step 5: brother against brother
- Two brothers who meet play one match on two screens, each with his own team, substitutions, tactics and two timeouts.
- What a manager plans, changes or has left is never sent to his opponent. How tired the other team is stays unknown too.
- Watch: look at a brother's match from the stands while your own goes on. Changes you had not sent yet wait for you.

## M3, step 6: evenings
- Whoever missed matchdays first sees what happened: his results, his place, the table, who can't play and what is waiting for him.
- When the host stops, everybody sees a recap: results, places won and lost, points, and the games between brothers.
- Hand over: the host gives the league to a brother as one file. He opens it under Online and hosts from then on. PINs stay. The old copy can be looked at but not played, and can be taken back if the file got lost.
- Fixed: after the host reloaded his page, the others saw him as reconnecting.

## M3, step 7: full test
- `npm run evenings`: three scripted managers play a whole season together, with dropped lines, two power cuts, one of them away for eight matchdays, and the league handed to another computer and back.
- Fixed: team overalls could stay as they were before a matchday, on every screen, until the next one or a restart. It happened when somebody looked at a club while the matches were played.

## Watching
- Playing together, a bar shows the matches that are being played, with score and minute. Whoever isn't playing can watch any of them from the stands, or carry on with his own work.
- A match between two other clubs is then played live too. Whoever comes later sees it from the minute it has reached.
- "Watch" marks in the calendar: open a day, mark a match, and time stops there to show it. Also alone. Marks are kept in the save (format 7).
- Only those who play decide about speed, skipping and timeouts. When nobody plays, those who watch decide about speed and skipping.
- The calendar shows how many matches there are each day.
- Fixed: a match between AI clubs could end differently when it was played live than when it was played at once.

## One kick-off after another
- A matchday weekend is played in kick-off order. The time of day shows in the header, and results come in as the hours pass ("Latest results").
- Continue stops at your kick-off. Play match and Quick result appear then.
- New "This weekend" card on the club screen: every match of your division by kick-off, filling with results.
- "Skip" shows the results that are still to come at once.
- Playing together, the brothers play at their own kick-off times, one after another, after one Ready. The others can change their team in the meantime.
- Save format 6: the hour of the day.

## The calendar
- The game has a date: the header shows the day, its weather and the temperature.
- Continue (or the space bar) moves on to your next match. The days go by on screen. Play match and Quick result appear on matchday.
- New Calendar screen: one month at a time, with every day's weather, your matches with their kick-off, and your results. Go straight to any day before your next match.
- The club screen shows the week ahead with the forecast.
- Trees and fields around the ground change with the month.

## Kick-off times and daylight
- Every match has its own day and kick-off time, from Friday evening to Sunday afternoon. Fixtures, the club screen, reports and the match show it. Brothers each have their own.
- The match screen shows the time at the ground. Other scores follow it: earlier matches are finished, later ones have not begun.
- The light follows the date and the clock while you play: the sun moves, shadows grow, the sky changes colour and the floodlights come on.
