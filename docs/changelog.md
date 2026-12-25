# Changelog

## Unreleased
- New preset: Gegenpress -- maximum mentality, maximum pressing, high line, overlapping full-backs, through balls and late runners. The most attacking style in the game.
- Team and match tactics board, In play: labels now nudge aside only a little and along the shorter way, so without the ball the men stay in their real shape instead of being scattered across the pitch.
- Teach him a habit: on the page of your own player, your coach can teach him one trait over 5 to 14 weeks, and it can fail. Three men at a time, three habits for each man.
- Coaches of other clubs buy and pick wide men who suit their football, and answer your best wide man by his playstyle.
- Midfielders: they look over their shoulder and only pass to men they have seen, so vision decides how far and how often. A poor first touch costs time, and the worst ones run away from the foot. Composure counts when somebody is on them. Five playstyles: Metronome, Passer, Hunter, Carrier and Runner; about six in ten have one, also in existing saves. Two midfielders with the same job take turns going forward.
- Wide men without the ball: they come in to the far post when the ball is on the other wing, choose when to run behind instead of running all the time, and move inside when their full-back goes past them. Whether they go back with the other full-back, or go after a ball they lost, now depends on work rate, tiredness and your settings. A few wide men in existing saves get the trait "peels off to the far post".
- Faces: shading and colour in the skin, fuller eyebrows, dark lashes, beards with hairs and soft edges, and leaner faces. Head shapes are no longer pushed to extremes (squashed noses, crumpled ears, slit eyes), and the eyes have depth and a point of light.
- Boots: fourteen designs of our own instead of one blue shoe. A player always wears the same pair; the referee wears black. The shoe is now shaped as a football boot: flat plate, lower sharper toe, studs.
- Set pieces: the set piece page now says how many stay back at your corners and balls into the box (none to three, two unless you change it), and you can name them. Otherwise the game keeps back those weakest in the air, never the taker, and centre-backs go up. The open-play "Stays back" setting no longer counts here.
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
- Players keep their body to the ball: defenders back off and shuffle in front of it, attackers run on with open shoulders and look round. `npm run looks` measures it.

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

## Weather you can see
- Matches are played in the weather the calendar shows for that day. The line under the picture says it at kick-off.
- Rain and storm: falling rain (at a slant in the wind), dark shiny grass, rings on the pitch, spray from the ball, hoods, coats and umbrellas. In a storm the flags and nets blow about and the floodlights come on by day.
- Snow: falling snow, a white pitch with swept lines, an orange ball. Roofs, trees and fields stay white for days after, until it thaws.
- Fog: the far end fades away, and the ball can always be seen.
- Cold: breath in the air and coats in the crowd.
- Mud: after several wet days the goalmouths and the middle turn brown.
- `/weather.html`: a page to try the same attack in every kind of weather. It only draws and is not part of the game.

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

## New look for the screens
- Four places in the header: Home, Team, Squad and Season. The button on the right says what comes next.
- Home fits on one screen: the week, the next match with both clubs unit by unit, what needs doing, the table around you and the last five results. A better man for a place goes in with one click, with Undo.
- Team: base, with the ball and without the ball side by side with small pictures. Free places appear when you choose a man, arrows show who moves, and In play shows the shape with the ball anywhere.
- Team: choose a man for his job, or to see who could replace him and by how much. Your changes are listed with their effect, and can be undone one by one.
- Squad: one table to sort, with a card beside it that explains what a player shows and why.
- Season: your season on the left. Table, fixtures, calendar and top scorers on the right.
- Match report: what decided it, your players and the numbers on one page, and the matches before and after.
- Fixed: a reason could say "0% less of the ball than usual".

## Match day in the new look
- The bench shows each man's position, level, energy and average rating this season, and how many changes you have left.
- Choose a man on the pitch to see what every substitute would show in his place. Choose a substitute to see whom he could replace. Nothing happens until you press Make the change.
- The list of your men has their level today beside energy and match rating.
- Shape: faces with levels, and what a new formation would do to each man before you send it.
- Half-time and timeouts show the score, the numbers and which of your men are hurt, tired, booked or playing badly.
- Stats lists the moments of the match and the ratings of the other team. From the stands you see both line-ups.
- New score, scorers, commentary and other scores in the club colours.

## M2c, step 1: graphics during a match
- One scoreboard. After a goal the score bar opens downwards, in the same width and style: the scorer's face, number and name, the minute, his goals this season, who set it up, and the most interesting thing about the goal if there is one.
- Cards for substitutions, bookings, sendings-off and injuries, with faces. Two of a kind from one team are shown together.
- In a key moment, the man who shoots is named, with one fact about him.
- Goals in other matches of your division, in one line. A brother's match keeps its own line.
- A new score bar edged in both clubs' colours. The scorers are listed at half-time.
- 3D players (3D Players v1, step 2): men with real bodies, recorded movements and shadows in every camera and replay, with the background of a replay out of focus. The drawn players are still there: `Players: 3D or Drawn` under the match, kept on each computer. The match itself is unchanged.

## More movements for the 3D players
- 37 new movements. Players choose the one that fits: short, long and crossed passes, finishes and shots from distance, volleys, four kinds of headers, blocks and two slide tackles.
- Everybody has his own walk, jog and run. Fast men sprint. Slow ones walk sideways or backwards with their eyes on the ball.
- With the ball: a first touch, shielding it, and three ways past an opponent.
- Keepers jump for high balls, pick up low ones, punch, tip, throw and punt.
- Seven favourite celebrations instead of three. Fouled men go down, booked ones argue, a defender claps after a big save.
- `/celebrations.html` shows all seven favourites.

## M2c, step 2: celebrations
- After a goal the whole team runs to the scorer and reaches him, and the camera goes with him.
- The celebration fits the goal: three fingers for a third goal, a knee slide and a pile-on for a late lead or equaliser, a hand on the badge against a brother, an aeroplane from distance, his own favourite otherwise. Still two behind, he fetches the ball and runs back.
- It lasts up to three seconds longer when the half has time for it. Then the goal is shown again, and the picture cuts to the kick-off, with the team that scored lined up in its own half.
- Skip, Space or a click on the picture ends a celebration or a replay when you play alone.
- `/celebrations.html`: one real goal of each kind, to try out.

## Real proportions
- Ball, players, goal and pitch markings have their real sizes in every camera.
- The automatic camera comes nearer in ordinary play and follows the ball.

## 3D players: every man his own
- Every player has his own face, skin, eyes, hair, beard, height and build in the match, made from his saved look. He always looks the same.
- 15 hairstyles, from shaved to afro, locs, braids, a bun and a mullet. Stubble, moustaches, goatees and full beards. Freckles, and older faces for older players.
- `/players.html`: two whole squads side by side. Click a man to see him up close, next to his drawn face.

## After a match
- Continue on the match report takes you to Home, and the days go by there.
- The match report no longer lists the moments. They are under Stats during the match.
- Players take on defenders: a feint, a push past him or a cut inside. Good dribblers, wingers and fast men try it more, about half of them get past, and defenders learn to watch a man who keeps doing it.
- The 3D players have about 600 more recorded movements (`moves.json`, `moves.bin`, 8.8 MB): passes, shots, crosses, headers, first touches, tricks, tackles, falls, injuries, saves, throws, goal kicks, celebrations, gestures and ways to walk, run and stand. A new test plays each of them.
- Fixed: a keeper who dived could jump up to 80 cm from one picture to the next as he reached for the ball, and his hands followed a ball he had already pushed away.
- 3D players take on defenders with recorded movements that fit what the match decides: step-overs, body feints, pushes past, cuts inside, and roulettes and elasticos for gifted men. They also run with other steps when the ball is at their feet.

## Goalkeepers' gloves
- 3D goalkeepers wear gloves in every camera. Before, the gloves were left out when a man was small on the screen, which is most of a match.
- The gloves are padded, have a dark strap round the wrist, and take the colour that is furthest from the keeper's shirt: white, yellow or blue.

## Matches that look like football
- A match is now one match on fast-forward. It slows down for attacks, and a highlight begins where the move began. A half lasts four minutes, or two at 2x.
- Defenders keep their shape and hold off the man on the ball, so teams string passes together. Your pressing, line, passing and counter-attack settings make a clear difference on the pitch.
- Keepers stand between their posts at set pieces. Free kicks near goal have a wall, and takers walk to the ball.
- Misses are close ones, unless the shot was from far out.
- New check: `npm run flow`.
- Shirts and shorts of the 3D players move like cloth: they swing with each step, fill with wind at speed, and fold where the body bends.

## Changes during a match
- A change of tactics or a substitution reaches your players within about 5 seconds again, also during a key moment. It could take 9.
- Weather plays: wet, heavy, snowy, windy and hot pitches change the match, for every match in the league. Home and the kick-off line say what tonight's pitch does. `npm run weather` checks that it is fair.
- Goal kicks have a run-up: the keeper waits behind the ball, runs in and strikes it, and the match slows down a little for it.
- Fixed: a keeper who had saved a shot froze halfway through his roll, kicked the ball from the ground and then dived a second time. He lands, comes to rest, gets up with the ball in his hands, and throws or punts it.
- Players cross in open play again, and team-mates run into the box for it. Whoever gets past his man makes for the goal, crosses or shoots. How often he gets past depends on his dribbling and pace, and on the defender.
- One striker no longer heads in nearly every cross: defenders mark a dangerous man in the air too, and team-mates find somebody else
- Players move more like players: they control a pass on the run or with the chest, turn, stop and set off with movements of their own, go shoulder to shoulder, and watch the ball while they back off. 373 more recorded movements.
- There is a referee on the pitch. He follows play, whistles, points, and holds up yellow and red cards.
- A player who is sent off waits for the red card and walks off the pitch. He used to vanish before it was shown.
- For a second yellow the referee now shows the yellow card first and then the red one, and the camera keeps him in the picture until then.
- The second half starts with everybody in place for the kick-off. They used to race there.
- Fixed: a player could flip round for a moment when one movement followed another at once.
- Fixed: early in a match the weather text covered "Back to your match".
- Fixed: a shot against the post looked like a catch. The ball now bounces away first
- Fixed: players no longer stand inside each other
- Fixed: the text line under the match went back to old news

## M3b, step 6: full test
- `npm run evenings` checks the calendar and the weather over a whole shared season, and cuts the power between two kick-offs of a weekend. Three full seasons passed.

## Slower matches, a real ball, two feet
- Matches are slower and easier to follow. A half lasts five minutes at 1x, you see real play at close to normal speed, and the clock jumps between passages.
- Players have weight: they set off, stop and turn like people. Turning movements are no longer cut off.
- The ball moves by itself: it spins when kicked, rolls on the grass, slows down, bends in the air, and is still in the keeper's hands.
- Players have a good and a weaker foot, and it matters for passes, crosses, shots and which way they turn.
- Corners come from a ball that went over the line. Fouls happen where they do in real football, mostly in midfield.
- Fixed: a ball could run through the goal without a goal, or enter the net from the side.
- Fixed: the picture of a match could freeze after a long skip.
- 20 painted skins for the 3D players instead of 6, chosen by skin colour, age, stubble and freckles.
- Home, the player card and the main menu show whole people in 3D. Managers wear a 3D suit with a tie in club colours, and there are 3D women managers with their own hairstyles.
- A new manager chooses what to wear: suit, suit without a tie, tracksuit in club colours, shirt or jumper, most in several colours. He sees himself in 3D while he chooses.

## Transfers and Seasons, step 1: next season
- A season no longer ends the game. After the last match the summer goes by, with Continue or with Ready when you play together, and the next season begins.
- Three clubs go up and three go down, brothers included. Brothers can be in different divisions and still play every weekend together.
- Everybody gets a year older. Young men grow towards their limit, faster when they play. From 30 on the legs go first, goalkeepers last three years longer, and nobody plays on after 39.
- A youngster of 17 to 19 comes for every man who stops.
- After the summer Home shows who got better or worse, who stopped, who came, and who went up and down.
- Final tables of all seasons under Season, Past seasons. Every player card shows his seasons before.
- Saves hold many seasons. An older save is copied first (`backups/….before-v8.sqlite`) and goes on where it was.
- Messages show their date.

## M2c, step 3: line-ups and walk-out
- Before the kick-off the teams come out of a new tunnel, captains first. Each team is introduced on cards like on television (see below), then the captains shake hands and everybody runs to his place. Space skips it. Presentation beside the camera setting: Full, Short (only the line-ups) or Off.
- On one clock the match starts when every brother who is there has pressed skip, or after 38 seconds.
- Line-up cards: the club with its manager (or captain), then goalkeeper, defenders, midfielders and forwards as tall cards in the club's colour. The 3D players stand on them in eight different ways, with big numbers and names. At the end the whole team on a pitch, with the substitutes. 14 seconds a team. Short shows only the last card, 4 seconds a team. They replace the card with the small drawn faces.
- Nobody can change his team until the clock starts, because the cards show both line-ups.
- New: a tunnel in the main stand between the dugouts, and a handshake for 3D and drawn players.
- Fixed: at a kick-off an opponent stood next to the ball. Now the other team waits outside the centre circle until it is kicked.

## M2c, step 4: full time
- After the final whistle the winners celebrate, the losers drop to the grass, and both teams thank the fans. After a draw they shake hands. It takes 8 seconds.
- Then a card with the result, the scorers, five numbers of the match and the player of the match. He smiles and holds the award, with his rating and what he did for it. Then comes the report.
- Space or a click skips it. Playing together, each of you skips his own.
- Presentation: Full shows all of it, Short only the card, Off goes straight to the report.
- The result is saved before any of it starts.

## M2c, step 5: together
- Presentation is kept twice: once for playing alone and once for playing together. Both are Full until you choose something else. Whoever chooses Short waits until the others have seen theirs or skipped.
- Fixed: your brothers never saw the whole presentation, because playing together began with Short.
- Fixed: on a slower computer the teams were already on their way before the picture was there. Now they wait in the tunnel until every screen is ready, 10 seconds at most.
- Fixed: whoever loaded his page again while the teams came out missed the kick-off, because the match began without him. Now the others wait up to 8 seconds for somebody whose connection is lost, at half-time too. I'm away still counts at once.
- "Waiting for ..." also names a brother who is just coming back.
- The bar and the list of your brothers' matches say Not started while the teams come out, not 1'.
- After the line-ups the camera is on the pitch at once.
- Fixed: the stand ran through the players' tunnel, so seats and a wall showed inside it. Now there is a real way through under the stand, with lights, the club's colours and its name above.

## Fixes
- One against one is played out. The keeper runs out to a man who comes at him alone, stands still a few metres in front of him and makes himself big, or goes down at his feet. He also comes for a ball in his box that he reaches first.
- The man with the ball runs at the goal as fast as he can, and then places it, chips the keeper, goes round him or gives it to a teammate with an open goal, depending on where the keeper stands.
- Keepers know the season's top scorers and read their finishing better.
- Defenders keep up with a man who runs at their goal, and when nobody is in the way the nearest one leaves his own man and cuts him off. Before, they always ended up two metres behind him, however fast they were.
- Fixed: a player standing on the goal line beside the goal could score.
- Fixed: a shot the keeper could not hold floated back to him. Now it lies loose, and attackers can get the rebound.
- Fixed: the text said the keeper "gathers" a shot that went out for a corner.
- Fixed: the ball jumped to its spot for goal kicks, corners and throw-ins. Now it rolls or is thrown back.
- Fixed: a corner was set up and then not shown. Now you see it taken when there is time, and there is less waiting when the ball is out.
- Fixed: the players were invisible on the Team screen and on the small board during a match. You could click them but not see them.
- The visiting team wears its away kit. Where that clashes it wears the third kit.
- Fixed: the scoreboard and the other graphics of a match used the colours of the clubs. Now they use the shirts on the pitch: two colours for a shirt that has two, and a white shirt with its trim beside it. The line-up cards too, on silver when the shirts are white.
- The ball is its own object while a man runs with it: a touch sends it off, it rolls straight and slows down on the grass, and he has to run on to it. It no longer hangs on him, and his feet go to the ball instead of the ball to his feet.
- A high ball flies, bounces and runs on by itself until somebody touches it. It no longer drops dead at the feet of the man who gets it, and a loose ball or a missed pass rolls on instead of stopping. A man with room pushes the ball further ahead of him.
- Fixed: a player sank into the grass for a moment when he got the ball, lost it or came into the picture. He went over into his next movement from an empty pose, with his hips on the ground.
- The captain wears a band on his left sleeve: in the match, the walk-out, the line-up photos and with the award, for 3D and drawn players. When he goes off, the best leader still on the pitch takes it. The C on the small board in a match stays with the captain too: before, it went to whoever took his place.
- Fixed: ball, players and referee stuttered in matches, even on a fast computer. Everything on the pitch now runs on one even clock in step with the screen, at whatever rate the screen has.
- The ball flies and rolls in one curve. It used to go in short straight pieces.
- Fixed: a player who got up from the grass jumped to his place, up to half a metre in one picture. Now he runs there.
- The camera has weight: it no longer starts, stops or zooms with a jerk.
- Fixed: the match stood still for a blink when the clock had jumped to the next passage.
- A slower computer gets a smaller picture sooner, so that the match stays at 60 pictures a second.
- The referee decides by the Laws of the Game 2026/27: careless, reckless and dangerous fouls, promising attacks and clear chances, persistent fouling, holding at set pieces and fouls in the air. He plays advantage, goes back to the foul when nothing comes of it, and shows the card when the ball is out of play. The graphic says what a card was for. `/referee.html` shows one decision of each kind, `npm run fouls` checks them.
- The balance checks compare the game with real Premier League numbers from the last five seasons, and whole seasons are checked for shots, passes, corners, offsides, fouls, cards, penalties, scorers, assists and clean sheets too.
- Fixed: at the start of the walk-out the referee stood alone on the pitch for a moment, then jerked forward several times. Now the picture opens when everybody is in the tunnel, and he walks out evenly.
- New football: wide men run to the goal line and drive the ball low across goal or pull it back, two men play one-twos, and balls are slipped between defenders near the box. A man who is closed down lets the ball go sooner, so moves are longer. The commentary names low crosses and cut-backs.
- The match engine was balanced again with the new referee and the new football. Fewer fouls over a season, more passes and shots.
- Fixed: a ball rolled into an empty net through the arms of a keeper who lay on the ground.
- Fouls can be seen: he goes in before the whistle, his foot meets the leg or his hand the shirt, and the other man falls away from it or stumbles on. `/referee.html` shows each foul again from close by, slow, stopping at the contact, with the reason beside it.
- Fixed: players' feet and legs went through the ball. Everybody near it now makes room for it in time, and a foot that plays it stops at its skin.
- Fixed: many fouls did not touch the other player. Now the tackling foot is on his leg when the foul happens, in matches and on the referee page.
- Dribbling: a man with the ball plays it with the foot the match says, lets it run ahead of him where there is room and keeps it close when there is not. The ball slides, rolls and slows down like one on grass. New movements for running with it. It stays in front of him, and after a trick it rolls on by itself. `npm run dribbles` measures it.
- Fixed: the ball flew off, often for a corner, although nobody had touched it. A man who knocks the ball away now gets his foot to it, and only a man who is in the way blocks a shot or a cross.
- Set pieces lead to more goals. Corners mostly go into the box, free kicks from further out are played in with the tall men up, and a strong thrower throws long. The tall men stay up for the second ball, and a second man takes the corners from the left. The commentary says which set piece a goal came from.
- `npm run sets` measures what set pieces lead to.
- Fixed: a man sent off just before half-time was still walking off, through the centre circle, when the second half began.

## Transfers and Seasons, step 2: money and contracts
- New screen Transfers, between Squad and Season (key 4, Season is now 5). It lists every player of both divisions with his price, the wage he would want and the end of his contract. Search by name, club, position, division, age, OVR, price, wage and contract.
- My contracts: what each of your men earns, would want and is worth, and whose contract runs out.
- The player card says what he costs and what makes him dear or cheap.
- Budgets for transfers and wages. A new league starts with 20m. New money comes on 1 June by where you finished, and what you did not spend stays yours. The summer page shows it, with the contracts that went on.
- Save format 9. An older league gets contracts and budgets when it is opened, after a copy was made.
- Nothing can be bought or sold yet: that is step 3.
- How chances are made (Tactical Control, step 2): after every shot a line under the match says how it came about, and everybody who watches sees the same one. The Stats tab and the match report have a map of all chances of both teams, with the move behind each one and a table by kind of attack. When a goal is shown again, its passes, runs and shot are drawn on the grass, first seen from above and then from behind the scorer. The arrows can be switched off in Stats.

## Transfers and Seasons, step 3: buying
- Transfer windows: 1 June to 15 August, and 1 to 22 January. A new league for one manager starts on 1 July, with the window open.
- Make an offer from any player card: fee, wage and years, what you have left, how he would probably do in your team and what could go wrong. The answer comes next morning, with its reason.
- My deals: open offers, answers, and your scouts. They bring three names every Monday in a window.
- Players without a club can sign at any time, without a fee.
- A bought player keeps this season's numbers, and his club gets somebody new for him.
- Save format 10 (11 with step 4). Older leagues keep going after a copy was made.
- Not yet with several managers in a league.
- Selling and keeping (transfers, step 4), for one manager. "Contract and sale" on the card of your own men: a new contract, the transfer list, or let him go for half of the wages left.
- Other clubs make offers for men on your list, and now and then for others. Say yes, no, or name a price, under My deals.
- Contracts no longer go on by themselves. In his last half-year a man may agree with another club for free, and you have a day to keep him. You can do the same with theirs.
- Release clauses, in contracts and on every card. Whoever pays one can't be refused.
- Deadline day has five rounds, 19:00 to 23:00, one for each press of Continue.
- The summer page shows who left for nothing and who is new.
- Fixed: the header covered the top of the offer form.
- Tactical Control, step 3: making chances. "Who does what near their goal" is one table for the whole team (stays back, supports, joins in, into the box), and any man can get any of them. Eight attacking ideas, as many as you like, often or now and then, each with the man you choose. Patience, where crosses come from, their kind, their target, and long shots. "Near their goal" on the pitch gives a man a spot of his own for the end of an attack. Choices that work against each other are pointed out with a one-click way out. Duty, "Get forward" and "Hold back" are gone from the screen: the table does their work. A player can have more than two personal instructions. AI managers use all of it.
- Defending rebuilt. One man goes to the ball, another covers behind him, the rest pick up runners goal side and run back with them. The man at the ball stands off in midfield and goes in at the right moment: a bad first touch, a ball that runs ahead, a teammate beside him, or danger near his own goal.
- Slide tackles are real: he goes to ground, has to reach the ball, and is out of the game for a moment when he misses. Shots are blocked with movements made for it.
- Tackling, Marking, Positioning, Heading, Strength, Bravery, Aggression and Work rate now each do their own job without the ball. Better readers of the game look up more often, stand better and cut out more. Aggressive men tackle and foul more.
- Fixed: a man who lunged for the ball just before half-time could jump a few metres at the second kick-off.
- Fixed: teams that press high, and teams of very good players, fouled far too often in league matches.
- Fixed: a ball still rolling at half-time could go on rolling when the second half began.
- Tactical Control, step 4: starting an attack and moving up. From the keeper short, mixed or long. An extra man at the back, a midfielder or a full-back, and you pick who. Play through a press or go over it. Which way you go, how often you change sides, how often men take somebody on, and who leads the break. Two new roles: inverted full-back and wide playmaker. The Instructions tab now has five cards in the order in which football happens, and each says in one sentence what is chosen while it is closed. AI managers use the new settings through their styles. Also fixed: a player could jump into place at the kick-off after half-time, and now and then a half was over too soon.
- Wing play, step 1: a wide man on the side of his other foot comes inside and then decides. A curled shot to the far post, an inswinging cross, a pass to a runner, a one-two, on past the next man, or back. His stronger foot counts in every choice, and crosses with the weaker foot are rarer.
- Wing play, step 2: a wide man slows down and stands his man up, shields the ball when two are on him, or turns back. The defender shows him to his worse side, learns his way, and gets help. 55 new movements.
- Dribbling, First touch, Shooting, Finishing and Acceleration now each count by themselves with the ball. Curled shots and crosses have their own movements, and the ball bends more.
- Loans (transfers, step 5), for one manager. Borrow a man until 30 June for all, three quarters or half of his wage. Put your own on the loan list, and clubs where he would start ask for him. My deals shows how he does there, and in January you can call him back.
- Exchanges: one or two of your men for one or two of theirs, with money either way.
- A man on loan doesn't play against his own club. You hear about it when a man you lent hardly plays.
- Transfers with brothers (transfers, step 6). A league played together now begins on 1 July with the window open. Bids for the same man are secret until they are opened. The best package wins, and then all of you see every bid.
- Brothers buy, borrow and exchange men with each other. The owner says yes or no, or names a price. Nobody else hears of it until it is done. One-sided deals are refused, and two brothers have one loan at a time; the host can turn that off.
- Release clauses and free summer moves work between brothers, with a day for the owner to sign his man again. Nobody can use them while the owner is away, and his contracts that would end go on for a year.
- Deadline day together: five rounds of a minute, or less when everybody is ready.
- My deals lists the done deals of all of you.
- Tactical Control, step 4b: moving freely. Click a man, His job: pick with whom he changes places, one or several, and white arrows on the pitch show the pairs. Three new personal instructions: Run behind them, Come short and Roam free. What each does stands below it. Two warnings, each with a way out. AI managers use all of it, a few each.
- Fixed: the team rating at the top of the Team page was cut off on a small screen.
- Tactical Control, step 5: how the team defends. New on the Team page and during a match: where you start pressing, which way you push them, what starts the press, marking, their crosses, an offside trap, other places for everybody while they start at the back and while they are near your goal, and instructions against up to three of their men. The defensive line no longer moves with mentality or pressing. The computer's teams use all of it.
- Strikers: seven kinds of runs, timed to the pass; ten ways to finish with their own movements, from a chip to an overhead kick; hold-up play, first-time shots and unselfish passes; 11 new traits and six playstyles, shown on the player card. `npm run strikers` measures them.
- Each kind of finish asks for its own attributes: touch for curled shots, a leap and touch for overhead kicks, composure for placed shots and chips, heading for headers. Shooting and strength decide how fast a shot goes.
- Full test of transfers (transfers, step 7): `npm run deals`, and `npm run evenings` now trades too and can play several seasons.
- Fixed: a brother could let a man go so that another signs him for nothing, and two brothers could move money by selling a man to and fro.
- Fixed: a squad could have more than 30 men when those on loan came home. They count now.
- Fixed: a computer club could pay for your man with money it had already spent. It now withdraws.
- Fixed: a day could fail to be saved when a man who had just come from abroad was let go and another came.
- Tactical Control, step 6: "Is it working?". A Plan tab beside the match, first at half-time and in the report: one row for each idea and setting, how often it was tried, what came of it, each try as an arrow, and what your latest matches say. One suggestion at most.
- Tactical Control, step 7: five quick calls beside the pitch (Forward!, Calm it down, Win it back, Get it wide, See it out). Each shows what it changes, its price and what it works against before the click, lies on top of the plan, and leaves the plan untouched.
- Tactical Control, step 7: plans A, B and C, with names. One starts the match, one click changes to another. Up to two rules change the plan by themselves, also for a manager who is away.
- Tactical Control, step 7: Season, "Your ideas" shows what each idea and setting has brought this season. "Is it working?" lists each plan apart when more than one was used.
- "My plan" on the grass belongs to the players now: a ring runs with each of your men, a line leads whoever is out of place back to it, the back men are joined to each other, and the arrow of an idea starts at the man who should run.
- The back line holds the height you chose. It comes up again when they play the ball back, stands level, and no longer sinks with every striker who runs. Midfielders guard their area and no longer follow a man anywhere. A high line is higher and a deep one deeper.
- During a match, a click on a man opens his role and instructions first, with "Replace or move him" beside it. It remembers which of the two you used last. The Shape tab has a button to the same place. "His job" is now called "His role", also on the Team page.
- Under a chance: "Your idea: cut-back", or the price you chose, like "They got in behind Owusu, who was forward". It can be switched off.
- Tactics view, key V: your own plan on the grass of the match, in 3D and drawn.
- Transfers, step 8: the other clubs trade with each other, mostly near deadline day, and sometimes bid in secret against the managers. A News tab on the Transfers screen shows every move in the league.
- Every Position, step 1: a playstyle or a trait no longer moves a man from his place, only his role does. The same wish counts once. Target man, false nine and hard worker are now Powerhouse, Link player and Worker; "drops deep" is "comes short", and "holds position" is gone. A waiting striker stands where his role says. Keepers have their own reflexes, hands and reach. Passes, shots and first touches are clean, ordinary or poor, and the movement is picked to match. `npm run people` checks every playstyle in every role.
- Every Position, step 2: full-backs have four playstyles (Runner, Crosser, Creator, Stopper; about half of them have one). A full-back who joins in goes past his winger, round him or inside him, and the winger waits behind for the ball lost. A midfielder fills the hole. Stamina says how often he goes, crossing where a cross lands, tackling whether he keeps the ball, strength who wins shoulder to shoulder. A tackle is clean, ordinary or poor, and looks like it. Saves become version 15: full-backs get their playstyle once.
- Wing play, step 3: ten new traits with the ball (cuts inside, goes outside, knocks it past his man, stops his man first, takes him on again, tries tricks, crosses early, looks for the killer pass, plays one-twos, avoids his weaker foot), and four old ones that did nothing now do something. Everybody has a weaker foot from one to five dots. His page shows both, and for a wide man where he goes. In new leagues about four in ten wide men play on the side of their other foot. Players in older saves get theirs once, after a backup.
- Wing play, step 4: seven playstyles for wide men (Speedster, Trickster, Crosser, Cutter, Creator, Runner, Worker). Shown on the player's page with the role that suits him, on the Team page, in the transfer list with a search for it, and on the line-up cards. The assistant and the computer managers prefer the role that suits him, and the opponent report names their best wide man's playstyle. Older saves get them once; ratings and feet do not change.
- Transfers, step 9: income. Tickets, TV money, sponsors and prize money come in, wages, staff and the ground go out, and the Books tab shows every month.
- The other clubs have head coaches with a name, a face and a character that shapes what they buy and sell.
- `npm run balance` balances the match by itself, overnight: it plays whole seasons, learns which number does what and reports what it would change. `npm run balance -- until=07:30`, later `-- report` and `-- use`.
