# Changelog

## Your club page redrawn (2026-12-30)

- Three columns on one screen, from 1366x640 up: club header with record, money, seats and academy, last five results and next fixtures, captain, key player and hot prospect; the eleven on one pitch in the base formation; kits, the 3D ground and a box with Table, Signings, Honours and Academy.

## Transfer values follow the market (2026-12-30)

- Player values now include a 3.5% annual market index, calibrated to the nine-season simulation drift. Ability, potential, age, contract length, recent performance, club strength and market fashion still shape each player's curve; club need still changes asking prices.
- Added a smooth prime-age premium centered on 27, so established players in their peak years are not underpriced against younger prospects whose potential is uncertain. The potential premium now tapers through age 28 instead of disappearing between ages 25 and 26.
- The market index is applied consistently to home and foreign player quotes, free-agent replacement estimates and release clauses.

## Youth academy, through-game measurement (2026-12-30)

- Added `npm run academy -- game [level] [careful|neglected] [classes] [seed] [followYears]`. It advances an isolated game, reads academy books and transfer records, and prints first-team outcomes per July class. Replacement value stays separate from cash receipts.
- One level 1 careful validation cohort (8 boys, followed four seasons in one seed) had no first-team graduates or transfer receipts. Academy books netted 4.5m; the Head share was 1.1m. This is a single class, not the five-class balance test. Step 5 remains open.

## Three-dimensional signing shirt (30 December 2026)

- The signing cutscene now uses the game's skinned 3D kit mesh, printed with the new player's name and number on the back. His hands meet the shoulder seams as he lifts and turns it.

## Shared holiday with a return date (30 December 2026)

- In a shared league, a manager can go Away until a chosen date with the saved-team and transfer choices from the holiday window. Starting Away does not move the league clock; brothers continue when they are ready.
- The assistant covers the absent manager, and the manager returns when the shared date reaches the chosen date. The lobby shows the return date, and the return page is available when they come back.
- Transfer offers from brothers stay unanswered while the manager is Away.
- Checked with a two-client server integration test: the shared date holds at start, the present brother advances it, and the Away manager returns on the chosen date.

## Awards night announcements (30 December 2026)

- The presenter now calls out each individual award winner by name before the winner walks onto the stage. Team of the Season is introduced as a group. Uses the browser's built-in English speech.

## Pages fill sooner (2026-12-30)

- Each 3D man and each ground is kept as a picture on this computer (`client/src/match/snapshots.ts`) and shown at once while the real one is made. The last ground stays built for five minutes. The app now uses port 4320, so what it keeps survives a restart.

## Installers and an app of its own (2026-12-29)

- `npm run installers` builds `Brothers League Setup.exe` and a disk image each for Apple-chip and Intel Macs into `../installers`, with Node, the game and the menu songs inside; no leagues.
- The app (`packages/tools/desktop`, Electron) has its own window and opens on the main menu. Online, then Join a brother's game, finds hosts on the home network (`/who`) or takes an address. No browser.
- How to play together: `docs/how-to-play.txt`, also inside the installers.

## Youth academy, steps 4 and 5 measurement (2026-12-29)

- Bigger computer clubs can approach unsigned boys; brothers can approach from their own screen. The boy decides after 14 days, promises can improve his chances, and age and time at the academy set compensation. Payments and receipts use the existing academy ledger line. Good released boys can join a computer club, and the Head of Youth can handle pending approaches.
- The Academy page shows incoming offers and other brother academies with only the approaching manager's own opinion bars. Added `npm run academy` for paired, seeded engine estimates over five classes.
- The estimate does not meet the step 5 targets: level 3 careful and neglected academies both break even in 90% of runs, so neglect is not reliably costly and care has no measurable edge. It values graduates and saved wages without playing full seasons, transfers or actual compensation. No balance constants were changed; full-game measurement remains open.

## Money at real Premier League size (29 December 2026)
- New leagues: transfer values, wages, TV, tickets, shirts, sponsors, prize money, staff, academy and stands are at real size. A top player costs 100m or more.
- A club starts with what its name is worth: 200m for the biggest of Division 1 down to 30m, and 30m to 6m in Division 2. The same online. The club picker shows it.
- Leagues from before keep their old money, so their books still add up. The figures are in `engine/src/world/*` under `priced(...)`.

## Back from holiday (2026-12-29)
- When a holiday ends, Home shows one page: results and the table then and now, money, who came and went, injuries, unread messages and what your staff did in your name. "Done" closes it. It stays in the save until then.
- A signing or farewell scene waits until the page is closed, and none interrupts a simulation.

## Go on holiday (2026-12-29)
- Season, Calendar: "Go on holiday". Back on a day you choose, when the next window opens, at the end of the season or after the summer. The same two choices as for simulating.
- You come back early for a big offer for a key man (one of your saved eleven, at his value or more: nobody answers it for you), a long injury to a starter (four matches or more) or a cup final. Each can be switched off.
- "Come back now" ends it. The page that sums up what happened is step 4.

## Awards and Ceremonies, step 5: smaller moments (29 December 2026)

- A new signing: when a man joins a brother's club for good, everybody sees him hold up the shirt with his name and number. Loans and youth players do not count.
- A farewell: a man who stops playing in the summer is carried off on two shoulders while the others clap. Not for a man who joined within the last three seasons.
- Losing a cup final: the beaten men sit on the grass while the winners lift the cup, and their medals are silver. They are never in a picture of the winners; only the manager who lost gets a shot of them, during the cup's round of hands.
- All three can be closed or skipped with one click. No sound.
- The cup and the league trophy are lifted by the captain named at kick-off, also if he was substituted, sent off or never came on. The bus parade has the team sheet's captain at the front (it had the man with most matches).

## Youth academy, step 3: where to look, paths and loans (2026-12-29)

- Where to look (own area, whole country, abroad) and what kind (ball players, athletes, one line of the team). Looking further costs money each year and brings more gems, more misses and some who don't settle. It counts for a July class if set by 1 January.
- Click a boy: what he works on, a new position, a first-team man of 28 or more to look after him.
- A boy of 17 with a contract can be lent for the season (July, August, January). He grows faster if he gets games there, slower if he sits.
- Two more jobs under Staff, Jobs: where to look and what kind (yours at the start), and academy loans (he asks, once in each loan window, for all of them together).

## Simulating stops for news (2026-12-29)
- Under the calendar, "Stop for" lists seven things: an offer, an answer, a staff question, an injured regular, the window or deadline day, a cup final, and every match of yours (the only one unticked at first).
- When it stops, one line says why, with "See it".

## Youth academy, step 2: the Head of Youth (2026-12-29)

- A ninth person on the staff. Hired, let go and taken like the others; a save from before gets an ordinary one, and the staff budget is 220k higher.
- Two opinions on every boy, the Head of Youth's and the youth coach's. Each can be wrong in their own way.
- Three jobs under Staff, Jobs, each "I do it", "Prepare it" or "They do it": who stays from a new class, call-ups, academy contracts and releases. All begin at "Prepare it".
- Lending out youngsters is now the Head of Youth's job.

## Simulate to any day (2026-12-29)
- Season, Calendar: click a day to come, then "Simulate to …". The days tick over, results land on them, and Stop ends it after the day that is running. Matches on the chosen day wait for you. It replaces "Go to this day".
- Two choices, both optional: "Use my saved team" (else the assistant picks) and "My own transfer rules" (listed players, other offers, buying; else the staff buy and sell within your limits). Contracts are renewed by the assistant in both cases.
- Playing alone only.

## Faces come quicker (2026-12-29)
- Head photos already kept on the computer show at once; new ones are taken four at a time instead of one. A face no longer stays blank if you leave a page and come back while it is being taken.
- The faces of your own squad and staff are now taken in the background, one at a time, once the game is open (not during a match).

## Stadium page

- Club has a new Stadium tab: your own ground in 3D, as it is in a match. Drag to turn it, scroll to come closer, click a stand. Whole ground, from above or from the pitch, by day or under the floodlights, with the crowd or empty.
- Each stand can be seen "as it would be" one size up before paying, with price, extra seats, income, years until paid for and what you would have left. A stand being built has its crane and a progress bar.
- The outside of the ground now has walls, windows, the club's colours, ways in and its name (only on this page, matches are unchanged).
- Your club shows the ground slowly turning, with "Open the stadium". Building stands moved from there to the new tab.

## Awards and Ceremonies, step 4: awards night

- After the last final, Home has "Awards night": a dark hall with a stage and a spotlight. For each award the three names, a pause, then the winner walks up in a suit and is handed the trophy by a presenter, with the numbers that won it. The guests stay in their seats and clap. Golden Boot, Playmaker, Golden Glove, Golden Ball, Manager of the Year, the Team of the Season standing together, and the Ballon d'Or last, lifted over his head. About a minute and three quarters; Next or Space skips to the next award, Close or Escape leaves.
- Played together, it opens on every manager's screen when any one of them presses the button.
- Men in suits now have feet, with black shoes: also the manager in the champions' scenes and on the bus.

## Awards and Ceremonies, step 3: champions

- After the champions' last league match, watched in full with 3D players: the other team stands a guard of honour, the whole club and the manager take medals onto the stage, the captain lifts the league trophy (silver, with a gold crown), it goes from hand to hand, a photo, and a lap of the ground. The photo is kept in Season, Awards.
- When the title is settled before the last matchday, the champions have a short party with confetti that day. The trophy waits for the last match.
- After the season, Home has "Watch the bus parade" when a manager of the league is champion: an open-top bus with the squad and the trophy through a street full of their supporters. Close or Escape ends it.

## Youth academy, step 1: your own youth squad (2026-12-29)

- Club, Academy: the boys of 15 to 19, what the youth coach thinks each can become, and Sign, Move up and Release.
- A class of 6 to 10 arrives each July. A report comes on 1 January, decision day on 1 May.
- A manager's club no longer gets a free youngster for every man it loses. Its own boys fill what it can't do without (18 men, 2 keepers in the turn of the year, 20 after the summer).
- Saves from before get a squad of 14 when they are opened.

## Staff, My people (2026-12-29)

- A card also shows which men somebody is busy with now: extra training, injured or tired, followed, last spoken about, and for the assistant the best rated men outside your eleven. Coaches have a line for how many of their men gained, stayed the same or fell back.
- The panel on the right shows the same men with a link to where you decide about it, and on taller screens the jobs this person has.

## Awards and Ceremonies, step 2: the cup lift

- After a final of the Open Cup or the Continental Cup that is watched in full with 3D players: the losers walk past and take their medals, the winners' whole squad and their manager climb onto a stage, the captain lifts the cup, confetti and fireworks, the cup goes from hand to hand, and everybody stands for a photo. A click or Space skips it.
- The photo is kept and shown in Season, Awards. A click makes it large.
- With Short or Off, or drawn players, there is no ceremony and no photo.

## Club Finances, step 3: matchday and shirts

- **Ticket price** under Club, Finances, Deals: cheap, normal or dear, set before the first match and kept for the season. Cheap keeps the ground nearly full and sells more shirts. Dear empties seats when you lose or stand low.
- The crowd follows the price, your form, your place, the visitors and cup ties. The match shows as many as came.
- **Shirts sold**: a new income line, more for winning and for known players. A player's page says what his name sells.
- **TV in three parts**: an equal share, money for your place, and money for each match shown live. Your next match says "Live on TV" on Home.
- Fixed: "On 1 June you will have" left out the second half of the league until it was drawn.

## Club Finances, step 2: sponsors

- Club, Finances, **Deals**: a shirt sponsor, a kit maker and a name for your ground. Each runs one to four years. When one runs out, on 1 June, three firms make an offer: safe, bonus (more for the top half and a cup final) or long (money today). A new league can choose its shirt before the first match.
- The shirt carries the name you signed and your maker's sign. The kit editor no longer picks the sponsor. A new ground name shows on the stand and elsewhere, and fewer come for one season.
- 3m a year moved from TV money into the deals. Together it is what it was.
- Sponsors no longer follow your wage budget.

## Club Finances, step 1: see it

- Club, Finances has two views. **Now**: what you will have on 1 June, from a bad finish to a good one, your money month by month, wages against income (the Premier League pays 65%), what is still to come and who earns the most. It counts only what is signed. **Books**: a month as before, or the season so far.
- The offer for a player says what you would have on 1 June.
- The line's solid part starts with months that end from now on. Older months were not kept.

## 2026-12-29: who the question is about, and a promise of a place
- A question about one of your players now shows his card: face, position, age, level, wage, contract and this season.
- A man who fears he would not play can be promised a place on the offer form. He then judges your club as if he were first choice. He has to start 6 of your next 10 matches (a hurt man is waited for), or he goes on the list and no promise is believed again that season. `server/src/pledges.ts`.

## 29 December 2026: Youth academy card
- The youngest men stand in one column, so names no longer spill past the card.

## 29 December 2026: Awards (Awards and Ceremonies v1, step 1)
- After the season's last final: Ballon d'Or, Golden Ball (21 or under), Golden Glove, Golden Boot, Playmaker, Manager of the Year and Team of the Season, from league and cup numbers.
- Season page, "Awards" tab. The player card lists his awards and medals. The end-of-season screen leads to them, and the owner writes a letter with the winners.
- Cup and Continental matches are now counted, apart from the league (`cup_numbers`, migration 30). Cup matches played before this are not counted.

## 29 December 2026: Staff tracksuits
- Coaches and managers in a tracksuit were drawn without their jacket, hidden along with the players' anthem jackets. Only a jacket over a football shirt comes off now.

## 29 December 2026: Club page
- Finances (the former Transfers, Books) are a second view on the Club page. Transfers keeps the transfer money and wage line for shopping.
- New "Club" tab: badge and kits, the stadium (with a plan of the stands), the youth academy and your youngest men, and past seasons. Building moved here from Transfers, Books, and the "Badge and kits" button from Squad.

## 29 December 2026: Badge and kits
- Squad page, "Badge and kits": draw your club's badge (8 shapes, 10 patterns, 30 symbols, 2 colours) and its four kits (12 patterns, 7 colours, sponsor), seen on a 3D man.
- Every summer every club brings out new kits in its own colours. A brother can keep his for another season, and finds the old ones in the museum.
- The club's own badge is now on the shirt, shorts and jacket in 3D.

- 2026-12-29: a new league has a past. The first half of the season before is played in the background (`server/src/past.ts`, about a minute or two) and kept as numbers only, so the numbers page, the analyst and the verdicts have something to go by in the first summer. Off in tests (`Game.past`).
- 2026-12-29: one list of names. The scout’s Monday names are the best new man on each brief; the old “your scouts look for” boxes are gone (they no longer follow a saved profile).
- 2026-12-29: `npm run bot`, a blind player that clicks through the game in a window and reports what breaks (`packages/tools/src/bot.ts`, report in `bot-report/`).
## Unreleased

- For checking: `npm run fifty` plays long leagues and shows prices, money, strength and champions; `npm run wide` counts goals, assists and crosses by position.
- Your ground: under Transfers, Books, in the box Building, you can make stands bigger, one at a time. It takes ten months, half the stand is closed until then, and a crane stands behind it in the match. New seats bring more tickets, and more of them are sold the higher you stand. A bigger ground costs more to keep.
- Youth academy: five levels, in the same box. Each one takes eleven months and costs money every year. The youngsters who come in July can become better, and now and then one is a rare talent. No more of them come, and your youth coach still counts.
- Head coaches have careers. From 62 on they may stop. One who was sacked waits up to three years and can turn up at another club, with his face and habits. The July letter says who came from where, and so does the report on your next opponent.
- Debt: you can spend more than you have. The offer for a player says what you would owe and what that means. Transfers, Books shows four steps: interest; buying only with money from sales; no buying and 3 points off; 9 points off and your dearest man sold. Points go only after a warning letter and a month to put it right. The table marks lost points with a star. You are never sacked for it.
- The Crown, step 8: balance. 9 more ready men abroad in attacking midfield and on the wings (209 men in all), so there is more to choose between 8m and 20m.
- Moneyball, step 7: players abroad. A brief on the Recruitment tab can say Where: Abroad. Then your scout also brings talents up to 21 who are not good enough yet but could become starters for you. Nobody has numbers on them, so you only have his word, and the page says so. Men abroad now show their country in the lists, where it said "No club" before. A talent who could become a starter is "Watch him first" or "Risky", no longer "Leave him", as long as his wage fits.
- The Crown, step 7: the world market. 200 men play abroad, at clubs that are no part of the game: 75 talents up to 21, 90 ready players and 35 old stars. You find them under Transfers with Where: Abroad, and they cost a fee like everybody else. Your staff know them less, so buying one is a risk until the scout has followed him. The scouts can look everywhere, not abroad, or only abroad. On 1 January and 1 July many of them are gone and new ones are there; whoever you follow or have an offer for stays. The other clubs buy there too, and a club that sells a man now buys another one who exists, abroad, without a club or from Division 2. Before, a new man was made up for it. Leagues from before get the market when they are opened.
- Moneyball, step 6: the market learns. In January and July the clubs look at all signings since: what did the good ones have in common? They pay a bit more for that from then on, and men without it get a bit cheaper. What nobody buys any more goes out of fashion. A manager's signings are watched more closely than a computer club's, so your brothers can spoil your bargain by copying you. A letter tells you what has become dear and who taught it, News under Transfers shows it, and the price of a man says when it touches him. Four computer clubs buy by numbers: they see men more clearly and go for the same ones as a good profile. News names them.
- Moneyball, step 5: Looking back, a new tab under Transfers. When somebody joins, the game writes down what your analyst and your scout expected of him and what his numbers were. After 12 matches a letter tells you how he turned out and why: too few matches, Division 2, lucky goals, a bigger club, or numbers that held. Each of your profiles is tested too: whether its best five are still good 12 matches later, beside how many men of that kind are. Your analyst and your scout are now also judged on men you did not buy, two of them from every opponent, and from 10 men on you hear what they always get wrong, if it is no chance. The names your scout brings on Mondays are counted apart. All of it is seen by you only.
- A half with many goals keeps its length better: a goal is still shown again, but less often from two sides. After a goal no man sprints faster than a man can to reach the ball from the kick-off.
- Staff, step 6, ambition and poaching: under Staff, Market, "At a club" you see who works for the other clubs and your brothers, and in the two transfer windows you can take them. Their club is paid from your staff budget and has three days to offer more. A computer club can come for one of yours too. Your people sometimes ask for a better contract, doubt your football, or feel ignored, and whoever is unhappy is easier to take. When the physio wants to rest a man who is much better than the next one, a coach says so. Each July two or three computer clubs that did badly for their size get a new head coach, and that can be your assistant.
- Staff, step 5, money jobs: under Staff, Jobs, Money you can let your assistant renew contracts and answer offers, your youth coach lend out youngsters and your scout buy. Each has limits you set, such as the highest wage, the lowest price, men who are never sold, and the most for one man and in one window. All four are off at the start. The scout only buys a man if your analyst agrees that he helps. They go on while you are away, and never deal with a brother.
- Staff, step 4, football jobs: a new tab "Jobs" on Staff. Nine jobs, each done by you, prepared by your staff for your yes or no, or done by them alone: the eleven, resting tired men, shape and style, the next opponent, substitutions, set pieces, what the coaches work on, habits, and whom the scout follows. "Look after everything" hands over all of them. What they did alone is one line on Home that leads to the list. They work on the morning of your match and on Mondays, and you can still change everything. How good they are counts: a poor assistant leaves a better man on the bench now and then, also when he picks the team because you are away. New at the start: each coach now works on what fits your football, until you choose something else.
- Staff, step 3, training: a new tab on Staff. Each coach works on one thing until you change it: finishing, creating, pressing, heading, reflexes and so on. It moves what a man learns, it doesn't make him better all round. Three men for each coach get extra training or learn a habit; until you choose, he picks the youngest who play. Better coaches make men grow more in July and keep the old going longer. Everybody up to 21 belongs to the youth coach, who also decides how good each July's youngsters are. In January every coach says who is getting better and who is losing ground, and in July you see whether he was right. A good physio shortens injuries by about a quarter, a poor one makes them longer, and his record shows what is usual. When a good man could be back one match early, the physio asks you, and he can be wrong.
- Staff, step 2, the market: about 20 people without a club, the same for all of you, on Staff under Market. You offer a wage and one to three years, and the answer comes the next morning. He asks for less if you play his football, stand high or employ somebody he knows. If brothers want the same one, the better offer against what he asks of each wins. Your old man in that post leaves with what is left of his contract, at most a year's wage, and goes on the market. A post can be empty: then the assistant covers it, clearly worse. In the last year of a contract you can offer a new one. Whoever has not signed by 30 June leaves; while you are away contracts go on for a year. Staff have a budget of their own, 2m a year and more after a good season. It never becomes transfer money, and half a year of it can be kept. Books show what your staff really cost. The scout and the analyst have a record: what they said about men who joined you, and what the men turned out to be. A new coach's work tells in full after four matches.
- Staff, step 1: eight people work for you: assistant, attacking, defending and goalkeeping coach, head physio, chief scout, analyst and youth coach. Each has a name, a past, a reputation and a contract, on a new page, Staff (key 6). The attacking and the defending coach share the midfielders. Your own coaches now count in your matches and when you teach a habit; before, it was the hidden computer manager your club was made with, so brothers had better or worse coaching without knowing it. All of you begin with ordinary people who cost the same. A coach teaches better when you play the football he believes in. Nobody tells you how good somebody is, but his record begins: who gained on the rest of the league with him, how the assistant's teams did, how long men were hurt. Leagues you have get their people when they are opened. Hiring, sacking, the staff budget and training come in the next steps, and until then Books shows the same staff cost as before.
- Fewer ghost touches: when a defender gets to a pass before the man it was for, he is now seen at the ball, and he can only do that from within 3 metres of it. After a late goal, when there is no time to celebrate, two men no longer wait inside each other for the kick-off.
- The pitch no longer stays grey for somebody who opens the match just as it kicks off.
- Moneyball, step 4: Recruitment, a new tab under Transfers. It names your three weakest places and what your tactic asks for there. A profile is three to six numbers, each counting some, much or very much; your analyst has a draft for every role, and a poor analyst has poor ones. Everybody in both divisions gets a score for it, with filters for division, matches, age, price, wage and contract. The chart shows score against price, with what you can pay. Profiles can be kept, and the scouts can bring you men by one on Mondays. On a man's Numbers page you can compare him with one of yours and find men who play like him. Your scout follows up to five men, sees each once a week, is sure after three weeks and writes to you.
- The six Giants (The Crown, step 6). Falkenhain, Valdoro, Castelferro, Monteluz, Oosterdam and Clairval are clubs abroad, each a different problem: one presses high, one keeps the ball, one defends deep, one breaks fast, one attacks down the wings, one plays everything to a great striker. They play no league, but they have squads, coaches, grounds and money, age like everybody, and buy and sell in the same market. An older league gets them when it is opened. Your men and clubs stay as they are.
- The Continental Cup. The champions and the Open Cup winners go there next season, or the runners-up if one club wins both. They meet the six Giants in a quarter-final in February, a semi-final in March and a final after the Open Cup final, one match each, with extra time and penalties. Home clubs play at home against a Giant and cannot meet in the quarter-finals; the final is on a neutral ground. 10m in prizes for the winner. There is none in a first season: Europe is earned.
- Season has a page for the Continental Cup, which shows the Giants from the first day, their stars, and who would qualify now. Transfers can show only men from abroad.
- The report of a match with extra time no longer shows those words as large as the score.
- The Open Cup (The Crown, step 5). All 32 clubs of both divisions, five rounds, one match each time: last 32, last 16 and quarter-finals before January, the semi-finals in April and the final on 1 May, after the league. Rounds have weekends of their own. The first draw comes after matchday 4, and brothers can meet at once. The weaker club plays at home; the final is on a neutral ground. The winner of a tie gets prize money at once, from 300k to 2.7m, 6m in all, and whoever lifts the cup is forgiven a place in the bottom two. A new league is needed, or your next season: one that is past matchday 6 has no cup.
- Extra time and penalties. A cup match that is level after 90 minutes goes on for two short halves, with a sixth change, and then to penalties by the real rules: five each, then one each until somebody misses, and nobody shoots twice before everybody has. You choose who takes them and in which order, in Team under Set pieces or in the break before the first one. The scoreboard shows every penalty as it is taken. Away, your assistant keeps to your order.
- Season has a page for the Open Cup with every round and result. Cup matches are in your season, the calendar, the reports, the newspaper and Past seasons. They do not count for the table, the top scorers or a man's league numbers, but they do for energy, injuries, form and bans. His page says what he did in the cup.
- The newspaper no longer fails after a match against a club of the other division.
- In a break the text line no longer covers the button that starts the next part on a small screen.
- No more overall numbers. How good a club, a part of your team or a man is, is now said in one way on every screen: where in the league he belongs. Five bars, which can be half full: Division 2, Lower table, Mid-table, Top six, Title. A question mark means your staff are not sure, lighter bars show how far a man could still get. An arrow says better or worse than usual or than before, two arrows clearly so. Star, Starter, Squad man, Backup and Not for us stay as a second word for other clubs' men: what he would be in your team. Attributes of your own men stay exact. The newspaper and "Export for AI" use the same words.
- Moneyball, step 3. You no longer see how good men of other clubs are, and your brothers don't see yours. OVR, attributes, limits and form are exact for your own men only. For everybody else your analyst (from his numbers) and your scout (from watching him) say what he would be in your team: Star, Starter, Squad man, Backup or Not for us, how sure they are, and why. They can be wrong, always in the same way, and more matches help. Traits and the weaker foot show once your scout has seen him. A man you sign is a guess ("74?") until he has played five matches for you. Prices and wages follow what the market believes: goals, the name of his club, his last matches, his age. Computer clubs buy by opinion too. The search has "For you" in place of OVR.
- What a place is worth (The Crown, step 4). Prize money on 1 June goes from 30m for the champions down to 14m for 16th, and 9th, the best of the lower group, gets as much as 6th. The table shows the prize for each place. In the bottom two, computer clubs go down. One of you stays up and pays for it: a quarter of the transfer budget goes, and one of his three most valuable men has to be sold. The owner asks him which one, behind the Continue button. If he says nothing, the least valuable of the three goes. The fee is his to spend.
- The end of a season: the champions' captain stands on Home with the new trophy, beside your place, your prize, the best of the rest and the top scorer. Past seasons show the champions, the best of the rest, the top scorer and how many titles each club has. The summer page fits on one screen, with the league in one card.
- The Crown (step 3 of the plan). The leader of Division 1 wears the Crown from matchday 6, and until then last season's champions do. In a new league nobody has it before matchday 6. Whoever beats the wearer gets 4 points; a draw is 1 point each. Another club takes it only by going above the wearer on points: level is not enough. After the cut it stays in the title group, and Division 2 has none. You see a small crown beside the club in the table, your season, the fixtures, on Home, in the dressing room and on the scoreboard, and a column in the table counts the extra points. You get a letter when you win it or lose it. Computer managers send their strongest men against the wearer, without resting anybody, and may change three things in their plan instead of two. A league begun after the two halves came in opens as before, and its points are counted again by this rule.
- Season: your own match in the list of fixtures is on one line again.
- Commentary: two commentators in every match. One calls the play: the men on the ball, crosses, shots, saves, cards and goals, louder as it gets more important. The other, a former player, says why, when there is time. They know the score, comebacks, late winners, second goals and hat-tricks, who has wasted his chances and who has all the ball. They stop in the middle of a word when something bigger happens, leave the crowd alone after a goal, and do not repeat themselves from match to match. A slider beside Sound turns them down or off, on each computer.
- Faces: every man has his own hairline, high or low, back at the temples with the years, some with a peak. Hair has strands and shine, and barbers fade the sides. Beards and moustaches grow round the mouth in one piece with thin edges. Faces are calm at rest instead of frowning, eyebrows begin softly, and cheeks and pale skin have a more natural colour.
- The season has two halves (The Crown, step 2). Until December everybody plays everybody once. After matchday 15 the table is cut: the first eight play for the title, the others for their place, everybody in his own group twice, 29 matches in all. The title group begins again with a head start of 8 points for the first down to 1 for the eighth; level on points at the end, the better first half counts. The lower group keeps its points. The matches of the run-in are drawn at the cut and begin in January. The table shows a line where the cut will be, and both groups after it. Division Two has the same. A new league is needed.
- A club's overall is right from 1 July when men came or left in the summer. Before, the old number could stay until the first matchday.
- Calendar: "Go to this day" stops on that day also when your own match is the next one to be finished. Before, it went on to the match.
- Export for AI: a button on the Squad page saves what you can see as one text file (my team; my team and the next opponent; the whole league). It has the squads with every attribute, your plans as tactic files, your matches with their numbers and chances, tables, results and fixtures, and how to write a tactic file.
- Team: tactics as files, under Plan. "Save as a file" and "Load a file" carry a tactic to another league or to a brother. `docs/tactic-files.md` explains the format so anybody, or an AI, can write one; `npm run tactic -- file` checks it. Three examples in `tactics/`.
- Matches: what a manager asks of a man counts in full. A man's own dribbling decides more when he takes an opponent on. Fewer hopeful crosses, and more after an overlap. On a wet pitch passes go astray more often. A corner waits until the men who stay back are back. A ball over the line is out at once. Every offside is in the match record. After a goal nobody runs back faster than a man can. A goal no longer goes through the keeper's gloves on screen, a foul is seen man to man, and "I'm away" is no longer covered by the panel.
- Matchday, on the game's own pages. When Continue reaches your match you are on Home, at the hour of the match. The line of days becomes the line of the matchday: its matches in the order they are played, with the results that are in, yours marked, and your brothers' names beside their clubs. Below the match, your assistant and your physio say what to look at, you see what a win, a draw or a defeat means in the table, and your eleven with who is above or below his usual level. A click on a man leads to his job. The menu stays, and "Submit team" on Home or Team starts the match; what you changed goes in without saving it first. The separate dressing room with three steps is gone.
- Team: the team sheet stands beside the pitch every day, with energy, last ratings and what each man shows today. New beside it: Opponent, with who coaches them, how they play, their strongest men and who is out.
- With brothers, time stops at each kick-off that one of you plays in. The bar shows whose team is in, and the match begins when all of them are, when the time to get ready is up, or when the host presses "Start now". Then the team that was last saved plays. Whoever is away is not waited for, and you can take your team back until the match begins.
- Matches run faster and look the same: each player throws his shadow in one piece, and far away he is drawn in fewer. That is a third fewer pieces a picture. The 3D picture is there about 30% sooner after you open a match, with a shorter freeze. A finished match leaves the graphics card at once, so a long evening stays quick.
- The 3D players reach a brother's computer much sooner: about 41 MB instead of 118 the first time, and nothing the next time. The picture test waits for them before it measures.
- Sky and surroundings: clouds that fit the weather and drift with the wind, a sun that goes down, stars, and hills far away. Around the ground is a real town with streets, houses, round trees, street lamps and a full car park. Big clubs play among city blocks, some small ones beside a park. Windows are lit in the evening.
- Managers, photographers, ball boys and everybody in the crowd wear shoes.
- Stands and the side of the pitch: rails, stairs, exits and steel under the roof. Advertising all around the pitch that rolls on now and then (painted boards in a village ground). Substitutes and managers at the dugouts who feel with their team, photographers beside the goals, ball boys, and stewards who watch the crowd. The big screen, where a ground has one, shows the score, the minute and who scored.
- Grass and lines: the lines are white and sharp from every camera, a little uneven like real paint. The mown stripes are strong along their length and faint across it, and light and dark change places from the other side. Close to the camera the blades stand up. In front of the goals, on the spots and where the assistant referees run, the grass wears down from August to March.
- Light in matches: stands, roofs and floodlight masts throw a shadow on the pitch that moves with the sun. It is darker under the roof, under the tier above and between the rows. In the evening the floodlights glow, the grass is bright, and the stands get darker towards the back; the crowd can be seen better than before. With drawn players there are no stadium shadows. It changes nothing in the match.
- Tackles: the defender's foot goes to the ball. The ball no longer moves to his leg because he is going to win it, and it goes off past him, not through him.
- The crowd looks like people: men and women of all ages in shirts, coats, scarves, hats and hoods, photographed from the game's own 3D people. They sit, watch, clap, get up at an attack, jump at a goal, hold their heads after a miss and go home early when it is lost. Scarves go up before the kick-off. Flags wave on poles, banners hang on the walls behind the goals, stewards stand beside the away fans, and umbrellas go up in the rain. Real seats, closer together. It changes nothing in the match.
- "Picture" under the pitch: 3D auto, high, medium or low, or drawn players. Auto lowers the picture on a slow computer, never in the middle of an attack, and remembers it on that computer. `/picture.html` at the game's address tests a computer in about a minute.
- Matches: feet stand on the grass and no longer slide over it, whichever way a man runs, and small men far from the camera do it too. The ball turns without a foot at it less often.
- Players: each man has his own way of wearing the kit (high or rolled-down socks, grip socks, wrist tape, undershirt, rolled sleeves, shirt tucked in, short or baggy shorts), the same in every match and picture. Arms and legs show muscles and veins close up. The referee wears a watch and a camera by his ear.
- Team: a chosen man's pages fit on one screen of 1366 by 768 again. On a low screen, who could play instead of him takes one line each, with the whole sentence when the mouse rests on it. The distance between his two places stands under Height.
- No empty places in a new game. Home shows your first five matches until you have played. Squad shows playstyles until there are reasons, and on Form what a man would show if the match were today. Transfers: your three weakest places, with how many better men you could pay, one press from the search; Books shows how you stand before the first month; My deals gives the day of the scouts' names. Season: the strongest attackers until somebody scores, and the ideas in your plan until one was tried. Columns for matches, goals and rating wait for the first match. The welcome no longer says "Saturday".
- Home: for two days after a match, a card with a headline and two sentences, a line from your supporters and one from the other manager, all read from the match, the results and the table. It takes the place of "Last five", which is back on the next matchday. When a brother runs the other club, no words are put in his mouth. It changes nothing in the match.
- Home: the points in the small table are no longer cut off when four cards are shown.
- Home: "What came of it" shows up to three things you changed before your last match, each with what was counted in it and in the match before: settings, ideas, corners, men in and out, a new place, role or instruction. Numbers only, no verdict. A click opens the match report. "Looking back" replaces "Earlier news": all your matches of the season with your changes, and the old messages between them. Matches played before this have no list.
- The pitch has its four corner arcs.
- "Go forward" and "stay back" count again. Since 27 December full-backs told to join in hardly ever ran past their winger. A Crosser at full-back crosses clearly more than a Runner again, and a winger who shields the ball plays it to the full-back running for him.
- Jobs without the ball (screen, cover, track back, tuck in, guard the wing) can be seen in the match again.
- The assistant gives the cut-back to somebody whose role takes him far enough forward.
- Team: changes you have not saved are still there when you come back to the page, until your next match. The yellow dot on Team shows it on every page.
- Fixed: the Team page of a club that plays Gegenpress did not open. Saved games are repaired by themselves.
- Centre-backs: the gap one leaves when he goes with a striker is now used with a short pass into it. A Reader covers it and gets goal side of the runner early; two Stoppers leave it open.
- Playstyles count everywhere, not only in the match. One sentence says what a man does in the role you give him: on his card, on the Team page, and for everybody who could play instead of him. It also says with whom he goes well, or does not. Transfers: search for men who go with one of yours ("Goes with"), and the playstyle list only shows what the chosen position can have. The scout says when somebody goes well with one of your men. The opponent report describes up to two of their men in any position. The assistant and the other managers choose man, role and the one beside him together, and clubs buy for pairs too.
- Menu music: the menus play the songs in the `music` folder, shuffled, with next song, on/off and volume. They stop during a match. With an empty folder the game's own track plays.
- Sound in matches: the home crowd (hum, rising as a goal comes near, roars, "ooh", applause, boos, chants and drums, walk-out and full time), the referee's whistle, the post and bar, and the net. Kicks are silent. "Sound" slider under the pitch, kept on each computer. Real recordings, free to use: `packages/client/public/sound/CREDITS.md`.
- Match sound, after the first try: a new referee's whistle, and the crowd reacts at once. The server now tells the screens the moment the picture reaches a save, miss, goal or card, and the slow starts of the recordings are cut off.
- Centre-backs play like themselves. With nobody near him he carries the ball out (composure, dribbling), or looks past their midfield (passing, vision). When a striker comes short he goes with him or leaves him to a midfielder, and his partner covers the hole: positioning decides how well. Four playstyles (Stopper, Reader, Carrier, Passer) and three traits (stays on his feet, steps into passes, changes sides). The Team page warns when both centre-backs go to the ball. New headers: with a man against him, and going back.
- Goalkeepers play like themselves, and every attribute shows. Aerial and positioning: he comes for crosses and catches, punches, drops or misses them. Handling: he holds a shot, pushes it wide or drops it in front of a striker. Positioning, composure and pace: he comes out for balls behind the defence, also outside his box, with his feet only. Distribution: kicks reach their man or slide off his foot. Vision: he sees the quick throw. Three playstyles (Shot-stopper, Commander, Passer) and three habits (Throws it quickly, Punches it, Stays standing), also in existing saves. New movements: punches, throws, a claim that comes too late, making himself big.
- Search: Ctrl+K (Cmd+K on a Mac) or the magnifying glass finds any player, club or page, also without accents.
- Back: the arrow in the bar, the browser and the mouse go to the page before, with the same tab and the same player open. It no longer leaves the game.
- Rest the mouse on a player or a club, and a small card says who that is.
- The main button says what it is doing while the server works (Continue, Quick result, Play match), with a moving line. `busy` in `state.ts`.
- Results carry W, D or L beside the score. Two clubs in nearly the same colour get different halves on Home. "Suspended" no longer runs into the energy bar, and the coach's text on Home is no longer cut on low screens.
- Main buttons are dark enough to read for clubs with a light colour.
- Plan for the rest: "LAN Football Manager Full Project Plan – User Interface (v1).md".
- Matches: strikers differ. A cool, clever one shoots at the right moment and picks the right finish; a poor one takes a touch too many, chooses badly or scores less of the same chances. Finishing, composure and long shots count for much more.
- Matches: goals from outside the box happen now, about one in four or five matches, mostly from men who are good at it.
- Matches: defenders hold their line when somebody runs behind them, also without the offside trap. With the trap they catch more, and risk more.
- Matches: one against one, he finishes in more ways and goes round the keeper less often. A beaten keeper is up again sooner. In front of goal one defender goes to the ball and the others pick up free men.
- Matches: goalkeepers matter. A top keeper concedes about 11 fewer goals a season than a modest one in the same team; before it was about 3.
- Legs no longer knot in turns, a ball knocked off a man does not wait behind him, dribblers reach further for the ball, and men whose ways cross go round each other. `npm run glitches` measures it.
- Attacking midfielders: they look for the gap between the opponents' midfield and defence, where a pass can reach them. With a man at his back he turns past him, lets the ball run past them both, holds him off or gives it back at once: first touch and acceleration decide how it goes. Four playstyles: Creator, Carrier, Runner and Sharpshooter; about four in ten have one, also in existing saves. When the striker comes short, he goes behind. Strikers and wingers who come inside use the same gap.
- Matches: good tacklers win the ball clearly more often, and are much harder to get past. Poor ones are easier to beat.
- Matches: a clear chance is worth what it looks like. A free man close to goal scores far more often, an empty goal is nearly always a goal, and hardly anybody plays the ball back when he can shoot. In return defenders get between the ball and their goal and cut out more passes in the box, so there are fewer clear chances, and more corners. `npm run clear` measures it.
- Matches: players no longer walk straight through each other as often. They see each other coming and step aside; the man on the ball holds his line. Some overlap remains in crowds and tight duels.
- Main menu: the manager stands in one of seven ways (folded arms, hands clasped, hands on his hips, thinking, clapping now and then, one hand on his hip, one hand on his sleeve), breathes and looks round. Every time you come back he stands in another way. Works for men and women in every outfit.
- Home and the player card: the players have five ways to stand of their own, and another one every time you see them.
- Fists look like fists: the thumb lies over the fingers instead of sticking out, on the cards, in the menus and in matches.
- Line-up cards: twelve more poses, among them a hand over the face, pointing at the badge, showing the badge with both hands, the ball thrown up, and a thumb at himself with the ball in the other hand. A man alone on his card can also spread his arms.
- Line-up cards: twenty different poses (salute, finger to the lips, hand to the ear, the ball on his hand, hands behind his head and more). In one match no two outfield players stand alike, and the next match mixes them anew. Keepers and managers have their own. Hands and arms rest on the clothes and on each other instead of going through them.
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

## Realistic style matchups
- The defensive line now follows `lineStep` when the new defensive settings are on; Harrow Bay keeps its old fixed 8 m step.
- Gegenpressing and high pressing are less extreme: about half as many offsides, fewer goals conceded and better passing under fast tempo. Counter-attacking and low blocks no longer concede about 26 shots a match.
- Corners and penalties are back near the Premier League averages.

### Balance pass
- Narrower skill spread and slightly more decision noise make matches between stronger and weaker teams less decisive; draws and upsets return to the target bands.
- Possession sides are a little less selective in front of goal, so no preset sits above the style-balance ceiling.
- The referee sends off fewer players for a dangerous tackle (`excess` 1.2 -> 1.35), bringing red cards back to the Premier League average.
- The effects tool's style round-robin table is now read with the right stride, so every preset row and average reflects all six opponents.
- The line-step tests check against the tuned step rather than a fixed 8 m.

## Home: the two players warm up (2026-12-28)
- The players either side of your next match move by the 12 pre-match movements and the idle of "GP Prematch Animations 2026": your next match's home side by the home set, the other by the away set, a few seconds of standing between two. Each visit begins with the next movement.

The two faults seen in the first film are put right, for the Home players only: with his arms overhead the chest of his shirt now stays with his spine (the hoops stay level), and the shadow of his sun is lighter, so a lifted knee is no longer covered in a grey patch.

## Skin: no more scratched thighs (2026-12-28)

The muscle detail no longer raises the skin, only tones it: the raising drew scratches and a stitched-looking edge on the thighs. It was in every view of a man.

## Tactic Finder (2026-12-29)
- A tool that searches the real match engine for overpowered tactics, shows how strong they are and which settings do it, and saves them as files the game loads. One HTML file that runs in any browser with nothing to install (`Tactic Finder.html`), or `npm run finder`.

## Every player's numbers are kept (2026-12-29)
- Moneyball, step 1. After every match the save keeps what each man did: passes, chances made, duels, shots, tackles, saves and more, 43 counts, and where on the pitch. Nothing new is on the screens yet. `npm run numbers` shows them.
- Leagues with 16 clubs in a division start counting at their next match.

## Corners: "Crowd the keeper" is no longer a cheat (2026-12-29)
- A keeper with men around him stays on his line instead of coming out and missing the ball, and a header in that crowd is a contested one. These corners now lead to about as many goals as the others.

## Numbers on every player's page (2026-12-29)
- Moneyball, step 2. A new page "Numbers" on every player's card, in Squad and Transfers: six numbers for his position per 90 minutes, with his place among men who do the same work in his division. "Too early" and "First signs" say when not to believe one yet.
- "All his numbers" opens up to 30 of them, maps of where he has the ball, wins it and shoots, and every match. Last season stays complete, older ones as sums.


## Club finances: manager allocations

- The transfer screen and Club → Finances now have an **Allocate** control for the player wage budget, annual staff budget, a separate scouting allocation within it, and an academy project reserve.
- Transfer offers, stadium projects and wage budget changes respect the protected academy reserve. Academy improvements spend from the reserve.
- Staff allocation persists across seasons and cannot be lowered below existing staff contract commitments. Scout and analyst pay is restricted to the scouting allocation inside the staff budget.
- Existing saves default to no academy reserve and keep their current staff budget.

## Tactic Finder: the shape on a pitch (2026-12-30)
- The results screen and the Library detail now show the tactic on a green pitch, with the men in their places: number in the dot and surname below for a saved team, or position and role for any team. A tab switches between Base, With ball and Without ball. Hover, focus or tap a player for his role in both moments. The old Starting XI and Players lists are gone. The page and the desktop app are packed again.
