# A simulated Division 1 season

Made with `npm run report -- first-season`. Clubs and players are invented. Every squad is in [sample-squads.md](sample-squads.md).

**How to read the numbers.** Overall (OVR) runs from 1 to 100. A player's is for his natural position. A team's is the average of its strongest eleven, each in the position he plays. A player's OVR is what he has been showing lately, so "74 to **79**" means he started the season at 74 and ended it at 79. Expected place ranks the clubs by team OVR before the season. As a guide, a team 5 better than its opponent wins about 48% of matches at a neutral ground, 10 better 59%, and 20 better 77%.

## Final table

| | Club | OVR | Expected | Finish v expected | W | D | L | Goals | Points | Top scorer |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Thornbury Vale | **84.5** | 1st | as expected | 25 | 7 | 6 | 76-38 | **82** | Marcus Norris (84), 34 |
| 2 | Brackenford United | **77.4** | 4th | 2 better | 20 | 8 | 10 | 65-42 | **68** | Max Bramley (80), 19 |
| 3 | Kingsholt | **75.5** | 8th | 5 better | 18 | 10 | 10 | 57-37 | **64** | Alfie Hibbert (79), 20 |
| 4 | Dunmore County | **80.9** | 3rd | 1 worse | 18 | 9 | 11 | 72-51 | **63** | Oliver Sutcliffe (82), 40 |
| 5 | Ferndown Rovers | **77.2** | 5th | as expected | 17 | 12 | 9 | 45-35 | **63** | Declan Eastwood (75), 20 |
| 6 | Millbridge Wanderers | **73.2** | 12th | 6 better | 16 | 14 | 8 | 60-42 | **62** | Marcus Underhill (78), 16 |
| 7 | Amberley Wanderers | **71.9** | 14th | 7 better | 17 | 8 | 13 | 50-61 | **59** | Jesse Zijlstra (69), 27 |
| 8 | Wexcombe | **74.2** | 11th | 3 better | 16 | 9 | 13 | 50-44 | **57** | Mateo Olmedo (73), 15 |
| 9 | Lynton Orient | **81.1** | 2nd | 7 worse | 15 | 10 | 13 | 60-46 | **55** | Ronan Mulcahy (82), 13 |
| 10 | Stonebeck Rangers | **77.2** | 6th | 4 worse | 16 | 7 | 15 | 55-49 | **55** | Dylan Llewellyn (76), 27 |
| 11 | Greywater Athletic | **74.3** | 10th | 1 worse | 14 | 12 | 12 | 45-38 | **54** | Koen Hendriks (77), 21 |
| 12 | Drayford Athletic | **73.1** | 13th | 1 better | 14 | 9 | 15 | 47-60 | **51** | Darragh Hanrahan (71), 21 |
| 13 | Silverdale United | **71.0** | 15th | 2 better | 13 | 8 | 17 | 64-63 | **47** | Koen Post (68), 25 |
| 14 | Eastleigh Harbour | **68.2** | 18th | 4 better | 12 | 6 | 20 | 36-58 | **42** | Tim Seidel (68), 13 |
| 15 | Tidewell City | **70.7** | 16th | 1 better | 11 | 8 | 19 | 30-47 | **41** | Max Mercer (67), 11 |
| 16 | Penhallow | **76.2** | 7th | 9 worse | 10 | 10 | 18 | 34-47 | **40** | Blair Strachan (76), 10 |
| 17 | Hollins Green | **67.1** | 20th | 3 better | 8 | 13 | 17 | 33-50 | **37** | Jordan Cartwright (69), 18 |
| 18 | Pennard Town | **69.2** | 17th | 1 worse | 8 | 13 | 17 | 32-55 | **37** | Thijs Post (73), 12 |
| 19 | Highmoor Athletic | **68.1** | 19th | as expected | 9 | 9 | 20 | 24-44 | **36** | Femi Balogun (64), 11 |
| 20 | Upton Moor | **74.6** | 9th | 11 worse | 7 | 10 | 21 | 29-57 | **31** | Nathan Underhill (75), 14 |

The bottom three go down.

## The season in short

- **Champions:** Thornbury Vale, 1st strongest squad (84.5), finished 1st.
- **Did best for their strength:** Amberley Wanderers, 14th strongest squad (71.9), finished 7th.
- **Did worst for their strength:** Upton Moor, 9th strongest squad (74.6), finished 20th.
- **Strength range:** 84.5 down to 67.1. The league average is 74.3.

## The clubs

Strength by unit, in order of team OVR.

| | Club | OVR | Keeper | Defence | Midfield | Attack | Manager's style | Shape | Reputation | Stadium | Average age | Best player |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Thornbury Vale | **84.5** | 86 | 83 | 86 | 84 | high press | 4-1-4-1 | 84 | 55,600 | 26.2 | Declan Underhill, CM (89) |
| 2 | Lynton Orient | **81.1** | 88 | 82 | 80 | 78 | balanced | 4-2-3-1 | 90 | 65,200 | 27.2 | Aled Prosser, GK (88) |
| 3 | Dunmore County | **80.9** | 80 | 81 | 81 | 82 | high press | 4-1-4-1 | 79 | 48,700 | 23.8 | Kwesi Asare, DM (84) |
| 4 | Brackenford United | **77.4** | 76 | 77 | 79 | 76 | possession | 4-2-3-1 | 70 | 38,400 | 25.6 | Theo Fontaine, LB (81) |
| 5 | Ferndown Rovers | **77.2** | 77 | 77 | 78 | 78 | balanced | 4-2-3-1 | 63 | 31,900 | 26.2 | Leon Marsden, RW (79) |
| 6 | Stonebeck Rangers | **77.2** | 73 | 77 | 79 | 77 | counter-attack | 4-2-3-1 | 56 | 26,500 | 24.8 | Theo Kenyon, CM (81) |
| 7 | Penhallow | **76.2** | 77 | 80 | 73 | 76 | high press | 4-1-4-1 | 66 | 34,500 | 25.8 | Chidi Okoro, LB (84) |
| 8 | Kingsholt | **75.5** | 76 | 76 | 80 | 70 | possession | 4-2-3-1 | 74 | 42,600 | 25.3 | Reece Gaskell, AM (82) |
| 9 | Upton Moor | **74.6** | 70 | 75 | 75 | 74 | balanced | 4-4-2 | 55 | 25,800 | 26.8 | Aaron Kershaw, CM (79) |
| 10 | Greywater Athletic | **74.3** | 76 | 72 | 77 | 75 | balanced | 3-5-2 | 60 | 29,400 | 25.3 | Owen Lockwood, DM (78) |
| 11 | Wexcombe | **74.2** | 75 | 73 | 76 | 74 | counter-attack | 4-2-3-1 | 55 | 25,800 | 26.9 | Ebo Agyeman, AM (79) |
| 12 | Millbridge Wanderers | **73.2** | 77 | 75 | 71 | 73 | balanced | 4-4-2 | 51 | 23,200 | 26.7 | Marcus Underhill, ST (78) |
| 13 | Drayford Athletic | **73.1** | 71 | 74 | 74 | 71 | counter-attack | 4-4-2 | 54 | 25,100 | 26.8 | Charlie Hartley, LM (75) |
| 14 | Amberley Wanderers | **71.9** | 71 | 71 | 73 | 69 | high press | 4-1-4-1 | 44 | 19,300 | 25.8 | Moritz Kessler, LM (77) |
| 15 | Silverdale United | **71.0** | 72 | 74 | 72 | 67 | high press | 4-3-3 | 42 | 18,300 | 26.9 | Blair Tulloch, LB (77) |
| 16 | Tidewell City | **70.7** | 72 | 70 | 72 | 67 | low block | 4-1-4-1 | 46 | 20,300 | 25.5 | Hector Escudero, RW (77) |
| 17 | Pennard Town | **69.2** | 71 | 68 | 71 | 69 | low block | 5-3-2 | 48 | 21,400 | 26.2 | Finley Stanton, LW (76) |
| 18 | Eastleigh Harbour | **68.2** | 74 | 71 | 72 | 60 | possession | 4-2-3-1 | 39 | 16,900 | 26.1 | Callum Barlow, AM (76) |
| 19 | Highmoor Athletic | **68.1** | 74 | 67 | 68 | 67 | low block | 5-3-2 | 37 | 16,000 | 24.9 | Lewis Moncur, GK (74) |
| 20 | Hollins Green | **67.1** | 69 | 66 | 68 | 68 | low block | 5-3-2 | 35 | 15,200 | 25.1 | Sergio Cordero, CM (75) |

## Five player stories

What conditions did to a player's season. Points are against an ordinary day.

### Brought to life: Jack Pemberton, CM, 24, Brackenford United

Started at 81 and ended at **85**. Best level 85, worst 81. 33 games, 4 goals, 14 assists, average rating 7.20.

- **What he needs:** a leader most of all, then teaching.
- **Helped him:** a strong leader beside him (+2.6); a coach who is good with the midfield (+1.8).
- **Held him back:** 2 different jobs in his last 6 starts (-0.4).
- **Through the season:** 85 early on, 85 in the middle, 85 at the end.

### Lost his way: Goncalo Barreto, CM, 24, Drayford Athletic

Started at 71 and ended at **67**. Best level 71, worst 68. 22 games, 0 goals, 0 assists, average rating 6.54.

- **What he needs:** backing most of all, then the ball.
- **Helped him:** a settled job: deep playmaker every week (+0.5).
- **Held him back:** he is left out after poor matches (-1.3); 27% less of the ball than usual for his position (-1.2).
- **Through the season:** 69 early on, 69 in the middle, 68 at the end.

### Up and down: Dylan Llewellyn, ST, 30, Stonebeck Rangers

Started at 76 and ended at **79**. Best level 79, worst 76. 38 games, 27 goals, 1 assist, average rating 7.17.

- **What he needs:** freedom most of all, then space.
- **Helped him:** his duties let him go forward (+1.9); teammates play him into space often (+1.3).
- **Held him back:** nothing much.
- **Through the season:** 77 early on, 79 in the middle, 79 at the end.

### The striker who fits: Marcus Norris, ST, 24, Thornbury Vale

Started at 84 and ended at **87**. Best level 87, worst 84. 36 games, 34 goals, 2 assists, average rating 7.52.

- **What he needs:** freedom most of all, then a trusted partner.
- **Helped him:** his duties let him go forward (+2.7); he and Declan Underhill know each other's game (89 of 100) (+1.4).
- **Held him back:** nothing much.
- **Through the season:** 87 early on, 87 in the middle, 87 at the end.

### The star who did not shine: Kwesi Asare, DM, 21, Dunmore County

Started at 84 and ended at **82**. Best level 84, worst 82. 37 games, 0 goals, 0 assists, average rating 6.58.

- **What he needs:** a leader most of all, then teaching.
- **Helped him:** nothing much.
- **Held him back:** the job he is given does not suit his strengths (-0.8); the club's style (high press) asks for things he is not strong at (-0.8).
- **Through the season:** 82 early on, 82 in the middle, 82 at the end.

**Rose most:** Jack Pemberton (CM, Brackenford United) 81 to 85; Elliot Farrow (GK, Silverdale United) 72 to 76; Jake Hartley (LB, Lynton Orient) 78 to 82; Carwyn Vaughan (CB, Silverdale United) 68 to 72; Finley Lockwood (DM, Pennard Town) 72 to 76.

**Fell most:** Goncalo Barreto (CM, Drayford Athletic) 71 to 67; Joe Farrow (RW, Wexcombe) 76 to 72; Nana Osei (CB, Pennard Town) 69 to 66; Alfie Mercer (CM, Upton Moor) 76 to 73; Nathan Burgess (LM, Eastleigh Harbour) 65 to 63.

## What the managers changed

**New systems during the season:** 9.

- Round 9: Highmoor Athletic (OVR 68.1, expected 19th, finished 19th) went from low block, 5-3-2 to balanced, 3-5-2, after 1 points from 8 matches.
- Round 12: Penhallow (OVR 76.2, expected 7th, finished 16th) went from high press, 4-1-4-1 to low block, 5-3-2, after 12 points from 11 matches.
- Round 12: Greywater Athletic (OVR 74.3, expected 10th, finished 11th) went from balanced, 3-5-2 to possession, 4-2-3-1, after 12 points from 11 matches.
- Round 13: Lynton Orient (OVR 81.1, expected 2nd, finished 9th) went from balanced, 4-2-3-1 to high press, 4-1-4-1, after 18 points from 12 matches.
- Round 13: Upton Moor (OVR 74.6, expected 9th, finished 20th) went from balanced, 4-4-2 to low block, 5-3-2, after 13 points from 12 matches.
- Round 14: Stonebeck Rangers (OVR 77.2, expected 6th, finished 10th) went from counter-attack, 4-2-3-1 to possession, 4-2-3-1, after 16 points from 13 matches.
- Round 14: Eastleigh Harbour (OVR 68.2, expected 18th, finished 14th) went from possession, 4-2-3-1 to balanced, 4-4-2, after 9 points from 13 matches.
- Round 22: Pennard Town (OVR 69.2, expected 17th, finished 18th) went from low block, 5-3-2 to counter-attack, 4-2-3-1, after 16 points from 21 matches.
- Round 27: Tidewell City (OVR 70.7, expected 16th, finished 15th) went from low block, 4-1-4-1 to balanced, 4-2-3-1, after 22 points from 26 matches.

**Adjustments for one opponent**, over 760 team sheets:

| Adjustment | Times |
|---|---|
| Full-back stays home | 195 |
| Careful against a stronger team | 96 |
| Counter behind the high line | 66 |
| Wide against the block | 50 |
| Bolder against a weaker team | 36 |
| Direct against the press | 25 |

## Top scorers

| | Player | OVR | Position | Age | Club (OVR) | Goals | Games | Average rating |
|---|---|---|---|---|---|---|---|---|
| 1 | Oliver Sutcliffe | 82 to **85** | ST | 23 | Dunmore County (81) | 40 | 37 | 7.56 |
| 2 | Marcus Norris | 84 to **87** | ST | 24 | Thornbury Vale (85) | 34 | 36 | 7.52 |
| 3 | Dylan Llewellyn | 76 to **79** | ST | 30 | Stonebeck Rangers (77) | 27 | 38 | 7.17 |
| 4 | Jesse Zijlstra | 69 to **73** | ST | 32 | Amberley Wanderers (72) | 27 | 36 | 7.20 |
| 5 | Koen Post | 68 to **70** | ST | 18 | Silverdale United (71) | 25 | 33 | 7.21 |
| 6 | Koen Hendriks | **77** | ST | 25 | Greywater Athletic (74) | 21 | 33 | 7.29 |
| 7 | Darragh Hanrahan | 71 to **74** | ST | 24 | Drayford Athletic (73) | 21 | 38 | 7.05 |
| 8 | Alfie Hibbert | **79** | ST | 26 | Kingsholt (75) | 20 | 29 | 7.18 |
| 9 | Declan Eastwood | 75 to **76** | ST | 22 | Ferndown Rovers (77) | 20 | 32 | 7.16 |
| 10 | Max Bramley | **80** | RW | 24 | Brackenford United (77) | 19 | 35 | 7.25 |

## Most assists

| | Player | OVR | Position | Age | Club (OVR) | Assists | Games | Average rating |
|---|---|---|---|---|---|---|---|---|
| 1 | Isaac Fairclough | 69 to **71** | RM | 28 | Silverdale United (71) | 20 | 35 | 7.11 |
| 2 | Igor Camargo | 72 to **73** | LW | 24 | Wexcombe (74) | 19 | 38 | 7.04 |
| 3 | Femi Chukwu | **83** | LM | 25 | Dunmore County (81) | 18 | 35 | 6.89 |
| 4 | Jack Openshaw | 87 to **88** | RM | 28 | Thornbury Vale (85) | 15 | 36 | 7.05 |
| 5 | Harry Goddard | 74 to **75** | LM | 29 | Silverdale United (71) | 15 | 37 | 6.86 |
| 6 | Jack Pemberton | 81 to **85** | CM | 24 | Brackenford United (77) | 14 | 33 | 7.20 |
| 7 | Jack Burgess | 75 to **77** | RM | 28 | Drayford Athletic (73) | 13 | 32 | 6.85 |
| 8 | Hector Navarro | 84 to **86** | LM | 27 | Lynton Orient (81) | 12 | 36 | 6.98 |
| 9 | Goncalo Leitao | 76 to **78** | LM | 27 | Greywater Athletic (74) | 12 | 35 | 6.85 |
| 10 | Marcus Rawson | 76 to **77** | RB | 32 | Millbridge Wanderers (73) | 12 | 37 | 6.83 |

## Best average rating

At least 20 games.

| | Player | OVR | Position | Age | Club (OVR) | Average rating | Games | Goals | Assists |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Oliver Sutcliffe | 82 to **85** | ST | 23 | Dunmore County (81) | 7.56 | 37 | 40 | 0 |
| 2 | Marcus Norris | 84 to **87** | ST | 24 | Thornbury Vale (85) | 7.52 | 36 | 34 | 2 |
| 3 | Reece Gaskell | 82 to **83** | AM | 24 | Kingsholt (75) | 7.47 | 28 | 15 | 4 |
| 4 | Declan Underhill | 89 to **92** | CM | 29 | Thornbury Vale (85) | 7.47 | 34 | 17 | 2 |
| 5 | Koen Hendriks | **77** | ST | 25 | Greywater Athletic (74) | 7.29 | 33 | 21 | 1 |
| 6 | Max Bramley | **80** | RW | 24 | Brackenford United (77) | 7.25 | 35 | 19 | 5 |
| 7 | Jake Whitmore | 67 to **70** | ST | 21 | Millbridge Wanderers (73) | 7.24 | 35 | 13 | 3 |
| 8 | Marcus Underhill | 78 to **77** | ST | 25 | Millbridge Wanderers (73) | 7.21 | 31 | 16 | 4 |
| 9 | Koen Post | 68 to **70** | ST | 18 | Silverdale United (71) | 7.21 | 33 | 25 | 2 |
| 10 | Jack Pemberton | 81 to **85** | CM | 24 | Brackenford United (77) | 7.20 | 33 | 4 | 14 |

## Best players in the league

By OVR, however their season went.

| | Player | OVR | Position | Age | Club (OVR) | Goals | Assists | Average rating |
|---|---|---|---|---|---|---|---|---|
| 1 | Declan Underhill | 89 to **92** | CM | 29 | Thornbury Vale (85) | 17 | 2 | 7.47 |
| 2 | Aled Prosser | 88 to **90** | GK | 33 | Lynton Orient (81) | 0 | 0 | 6.34 |
| 3 | Jack Openshaw | 87 to **88** | RM | 28 | Thornbury Vale (85) | 9 | 15 | 7.05 |
| 4 | Ryan Copeland | **86** | CM | 26 | Lynton Orient (81) | 1 | 1 | 6.67 |
| 5 | Alfie Colley | 86 to **89** | GK | 24 | Thornbury Vale (85) | 0 | 0 | 6.52 |
| 6 | Luan Camargo | **86** | AM | 24 | Lynton Orient (81) | 7 | 2 | 7.04 |
| 7 | Ben Copeland | **86** | CM | 22 | Thornbury Vale (85) | 5 | 7 | 7.14 |
| 8 | Moritz Dietrich | 86 to **84** | AM | 26 | Thornbury Vale (85) | 1 | 0 | 6.35 |
| 9 | Curtis Hallam | 85 to **88** | RB | 27 | Lynton Orient (81) | 0 | 6 | 6.71 |
| 10 | Remi Marchand | **85** | DM | 27 | Thornbury Vale (85) | 0 | 1 | 6.64 |

## Brightest prospects

Aged 21 or under. Potential will be hidden in the game: scouts will only give a range.

| | Player | OVR | Position | Age | Club (OVR) | Potential | Games | Average rating |
|---|---|---|---|---|---|---|---|---|
| 1 | Jake Hartley | 78 to **82** | LB | 19 | Lynton Orient (81) | 97 | 34 | 6.60 |
| 2 | Yanis Garnier | 76 to **74** | CB | 20 | Dunmore County (81) | 92 | 9 | 6.33 |
| 3 | Dominic Lister | **78** | CM | 17 | Kingsholt (75) | 90 | 33 | 6.67 |
| 4 | Leon Hallam | 78 to **79** | CB | 17 | Dunmore County (81) | 88 | 34 | 6.42 |
| 5 | Declan Bramley | 80 to **81** | GK | 20 | Dunmore County (81) | 87 | 38 | 6.47 |
| 6 | Marcus Eastwood | 78 to **80** | RW | 20 | Stonebeck Rangers (77) | 87 | 29 | 6.94 |
| 7 | Uche Lawal | **67** | CB | 18 | Hollins Green (67) | 87 | 35 | 6.31 |
| 8 | Kwesi Asare | 84 to **82** | DM | 21 | Dunmore County (81) | 86 | 37 | 6.58 |
| 9 | Tiago Esteves | **76** | CB | 20 | Kingsholt (75) | 86 | 9 | 6.45 |
| 10 | Lewis Greaves | 77 to **79** | CB | 20 | Kingsholt (75) | 86 | 33 | 6.59 |

## Strongest players who hardly played

Fewer than ten games. Transfers will let them move once clubs can trade.

| | Player | OVR | Position | Age | Club (OVR) | Games | Club's style |
|---|---|---|---|---|---|---|---|
| 1 | Thijs Willems | 82 to **80** | CB | 24 | Thornbury Vale (85) | 5 | high press, 4-1-4-1 |
| 2 | Harry Kenyon | 80 to **78** | ST | 22 | Thornbury Vale (85) | 7 | high press, 4-1-4-1 |
| 3 | Tyler Holroyd | **79** | CB | 22 | Lynton Orient (81) | 0 | balanced, 4-2-3-1 |
| 4 | Joe Underhill | 79 to **75** | GK | 37 | Lynton Orient (81) | 0 | balanced, 4-2-3-1 |
| 5 | Leon Rawson | 79 to **80** | DM | 34 | Lynton Orient (81) | 4 | balanced, 4-2-3-1 |

## A top-four meeting: Dunmore County 2-2 Thornbury Vale

Round 38. Dunmore County finished 4th and Thornbury Vale 1st.

| | Dunmore County | Thornbury Vale |
|---|---|---|
| **Team OVR on the day** | **79.8** | **84.5** |
| Defence | 80.6 | 82.5 |
| Midfield | 78.8 | 85.9 |
| Attack | 82.0 | 83.7 |
| Shape | 4-1-4-1 | 4-1-4-1 |
| Mentality at the start | positive | positive |
| On winning the ball | counter-attack | counter-attack |
| Defensive line | high | high |
| Corners | edge of the box | edge of the box |
| Possession | 49% | 51% |
| Shots (on target) | 19 (8) | 15 (2) |
| Expected goals | 1.7 | 1.4 |
| Passes completed | 74% | 77% |
| Corners | 8 | 5 |
| Fouls | 16 | 9 |

OVR here is for the position played that day, before conditions. After it is what conditions added or took away that day. The last number is the match rating.

| Dunmore County | OVR | Rating | Thornbury Vale | OVR | Rating |
|---|---|---|---|---|---|
| GK Declan Bramley | 80 +2 | 5.9 | GK Alfie Colley | 86 +3 | 6.5 |
| LB Chidi Okoro | 79 +1 | 6.6 | LB Callum Dawson | 83 +4 | 6.9 |
| CB Caio Batista | 83 +1 | 6.0 | CB Nathan Kershaw | 83 +3 | 6.4 |
| CB Leon Hallam | 78 +1 | 6.5 | CB Fionn Devane | 83 +1 | 6.3 |
| RB Wale Ibekwe | 82 -3 | 7.1 | RB Rhys Gethin | 81 +3 | 6.2 |
| DM Kwesi Asare | 84 -2 | 6.8 | DM Remi Marchand | 85 +1 | 6.3 |
| LM Femi Chukwu | 83 -1 | 6.0 | LM Lukas Dietrich, 2 goals | 84 +4 | 9.0 |
| CM Reece Fenwick | 78 +3 | 6.8 | CM Declan Underhill | 89 +6 | 6.8 |
| CM Thiago Peixoto | 75 -4 | 6.6 | CM Ben Copeland | 86 -0 | 6.9 |
| RM Reece Whitmore | 74 +0 | 6.3 | RM Jack Openshaw | 87 +1 | 7.3 |
| ST Oliver Sutcliffe, 2 goals | 82 +5 | 8.9 | ST Marcus Norris | 84 +5 | 6.5 |
| Sub (LM) Lucas Vasseur | 80 | 6.4 | Sub (AM) Moritz Dietrich | 86 | 6.2 |
| Sub (RB) Kyle Haworth | 78 | 7.0 | Sub (RM) George Fenwick | 80 | 6.1 |
| Sub (CB) Yanis Garnier | 76 | 6.5 |  | |  |

- **2'** How has Femi Chukwu missed that?
- **3'** Marcus Norris shoots wide.
- **5'** Jack Openshaw shoots wide.
- **9'** Reece Whitmore shoots wide.
- **11'** Reece Whitmore tries his luck. Over the bar.
- **14'** Declan Underhill tries his luck. Over the bar.
- **17'** Remi Marchand is booked for a late tackle on Reece Fenwick.
- **17'** Alfie Colley gathers Reece Fenwick’s shot.
- **19'** Reece Whitmore’s shot is blocked.
- **20'** Thiago Peixoto shoots wide.
- **23'** Declan Underhill tries his luck. Over the bar.
- **26'** Goal! Lukas Dietrich slots it past Declan Bramley. **0-1**
- **29'** Oliver Sutcliffe shoots wide.
- **29'** Goal! Jack Openshaw finds Lukas Dietrich, and he scores. **0-2**
- **32'** Femi Chukwu is booked for a late tackle on Ben Copeland.
- **33'** Marcus Norris tries his luck. Over the bar.
- **34'** Reece Fenwick tries his luck. Over the bar.
- **36'** Jack Openshaw hits the post!
- **37'** Ben Copeland tries his luck. Over the bar.
- **38'** Alfie Colley gathers Oliver Sutcliffe’s shot.
- **44'** Lukas Dietrich shoots wide.
- **45'** Goal! Oliver Sutcliffe heads it in from Wale Ibekwe’s cross. **1-2**
- **45'** Reece Fenwick tries his luck. Over the bar.
- **45'** Half-time.
- **47'** Femi Chukwu’s shot is blocked.
- **47'** Alfie Colley gathers Thiago Peixoto’s shot.
- **55'** Ben Copeland’s shot is blocked.
- **55'** Declan Underhill’s shot is blocked.
- **56'** Caio Batista is down, and he’s holding his calf.
- **57'** Dunmore County change: Yanis Garnier on, Caio Batista off.
- **63'** Alfie Colley gathers Femi Chukwu’s shot.
- **66'** Oliver Sutcliffe shoots wide.
- **75'** Femi Chukwu shoots. Alfie Colley saves.
- **76'** Dunmore County change: Lucas Vasseur on, Reece Whitmore off.
- **76'** Thornbury Vale change: Moritz Dietrich on, Lukas Dietrich off.
- **79'** Oliver Sutcliffe tries his luck. Over the bar.
- **80'** Thiago Peixoto shoots. Alfie Colley saves.
- **83'** Ben Copeland tries his luck. Over the bar.
- **85'** Ben Copeland’s shot is blocked.
- **86'** Dunmore County change: Kyle Haworth on, Wale Ibekwe off.
- **86'** Thornbury Vale change: George Fenwick on, Jack Openshaw off.
- **87'** Goal! Oliver Sutcliffe finishes after a pass from Kyle Haworth. **2-2**
- **89'** Marcus Norris’s shot is blocked.
- **90'** Rhys Gethin is booked for a cynical tackle on Femi Chukwu.
- **90'** Full time.

## The biggest upset, by strength: Hollins Green 1-0 Lynton Orient

Round 37. Hollins Green finished 17th and Lynton Orient 9th.

| | Hollins Green | Lynton Orient |
|---|---|---|
| **Team OVR on the day** | **67.1** | **82.9** |
| Defence | 66.0 | 82.5 |
| Midfield | 67.8 | 82.9 |
| Attack | 68.0 | 79.4 |
| Shape | 5-3-2 | 4-1-4-1 |
| Mentality at the start | defensive | positive |
| On winning the ball | counter-attack | counter-attack |
| Defensive line | deep | high |
| Corners | edge of the box | short |
| Possession | 40% | 60% |
| Shots (on target) | 4 (2) | 22 (5) |
| Expected goals | 0.5 | 1.9 |
| Passes completed | 78% | 86% |
| Corners | 0 | 8 |
| Fouls | 13 | 20 |

OVR here is for the position played that day, before conditions. After it is what conditions added or took away that day. The last number is the match rating.

| Hollins Green | OVR | Rating | Lynton Orient | OVR | Rating |
|---|---|---|---|---|---|
| GK Oisin Fogarty | 69 +3 | 7.0 | GK Aled Prosser | 88 +2 | 6.0 |
| LWB Oisin Quirke | 67 -1 | 6.7 | LB Jake Hartley | 78 +6 | 6.3 |
| CB Uche Lawal | 67 -0 | 7.2 | CB Unai Escudero | 83 +2 | 6.4 |
| CB Owen Lockwood | 67 -1 | 6.4 | CB Owen Copeland | 84 +3 | 6.3 |
| CB Nana Tetteh | 61 -1 | 6.5 | RB Curtis Hallam | 85 +5 | 6.3 |
| RWB Facundo Cabrera | 69 -0 | 6.8 | DM Ryan Copeland | 84 -0 | 6.1 |
| CM Sergio Cordero | 75 +2 | 7.1 | LM Hector Navarro | 84 +3 | 6.4 |
| DM Harry Holroyd | 64 +0 | 6.6 | CM Ieuan Gethin | 80 -0 | 6.9 |
| CM Luke Goddard | 64 -1 | 6.8 | CM Luan Camargo | 83 +1 | 6.7 |
| ST Jordan Cartwright, 1 goal | 69 +1 | 7.3 | RM Jack Langley | 83 +3 | 6.5 |
| ST Lautaro Benitez | 68 -3 | 6.8 | ST Lewis Moncur | 79 -0 | 6.2 |
| Sub (AM) Ryan Pickering | 69 | 6.3 |  | |  |

- **3'** Hector Navarro should have scored. It goes wide.
- **4'** Lewis Moncur’s shot is blocked.
- **5'** Jordan Cartwright tries his luck. Over the bar.
- **7'** Ryan Copeland is booked for a clumsy tackle on Lautaro Benitez.
- **10'** Luan Camargo shoots wide.
- **10'** Lewis Moncur tries his luck. Over the bar.
- **12'** Goal! Jordan Cartwright finishes after a pass from Uche Lawal. **1-0**
- **13'** Ieuan Gethin shoots. Oisin Fogarty saves.
- **13'** How has Lewis Moncur missed that?
- **14'** Hector Navarro shoots. Oisin Fogarty saves.
- **21'** Luan Camargo tries his luck. Over the bar.
- **21'** Oisin Fogarty gathers Jack Langley’s shot.
- **22'** Jack Langley shoots wide.
- **23'** Jordan Cartwright shoots. Aled Prosser saves.
- **24'** Hector Navarro tries his luck. Over the bar.
- **28'** Jack Langley tries his luck. Over the bar.
- **33'** Lautaro Benitez’s shot is blocked.
- **37'** Ieuan Gethin tries his luck. Over the bar.
- **40'** Ieuan Gethin tries his luck. Over the bar.
- **45'** Half-time.
- **54'** Jack Langley shoots wide.
- **58'** Luan Camargo shoots. Oisin Fogarty saves.
- **61'** Jordan Cartwright is booked for a late tackle on Owen Copeland.
- **66'** Lewis Moncur must score, and Oisin Fogarty says no!
- **67'** Ieuan Gethin tries his luck. Over the bar.
- **68'** Lewis Moncur shoots wide.
- **75'** Hollins Green change: Ryan Pickering on, Jordan Cartwright off.
- **75'** Lewis Moncur tries his luck. Over the bar.
- **77'** Luan Camargo tries his luck. Over the bar.
- **84'** Luan Camargo shoots wide.
- **90'** Full time.

## A last-day match: Greywater Athletic 1-1 Brackenford United

Round 38. Greywater Athletic finished 11th and Brackenford United 2nd.

| | Greywater Athletic | Brackenford United |
|---|---|---|
| **Team OVR on the day** | **73.7** | **75.6** |
| Defence | 74.4 | 76.8 |
| Midfield | 77.3 | 78.7 |
| Attack | 68.2 | 70.8 |
| Shape | 4-2-3-1 | 4-2-3-1 |
| Mentality at the start | positive | positive |
| On winning the ball | keep it | keep it |
| Defensive line | standard | standard |
| Corners | near post | edge of the box |
| Possession | 53% | 47% |
| Shots (on target) | 10 (3) | 10 (3) |
| Expected goals | 1.1 | 1.2 |
| Passes completed | 84% | 82% |
| Corners | 7 | 5 |
| Fouls | 12 | 12 |

OVR here is for the position played that day, before conditions. After it is what conditions added or took away that day. The last number is the match rating.

| Greywater Athletic | OVR | Rating | Brackenford United | OVR | Rating |
|---|---|---|---|---|---|
| GK Ikenna Okoro | 76 +3 | 6.5 | GK Wale Adeyemi | 76 +4 | 6.5 |
| LB Lewis Blackburn | 74 +5 | 6.5 | LB Theo Fontaine | 81 +1 | 6.8 |
| CB Lewis Denham | 76 +3 | 6.6 | CB Joris Willems | 77 +3 | 6.6 |
| CB Aled Bevan | 77 +1 | 6.3 | CB Ebo Osei | 74 -1 | 6.6 |
| RB Daan Verhoeven | 70 -3 | 6.6 | RB Kelechi Okoro | 75 -1 | 7.4 |
| DM Owen Lockwood | 78 +0 | 7.0 | DM Mathis Perrin | 77 +3 | 6.7 |
| CM Joaquin Ledesma | 78 +0 | 6.8 | CM Jack Pemberton | 81 +6 | 6.4 |
| LW Goncalo Leitao, 1 goal | 66 +2 | 7.7 | LW Max Bramley | 69 +4 | 6.7 |
| AM Connor Nuttall | 76 -2 | 7.1 | AM Theo Whitmore | 78 -0 | 6.8 |
| RW Jordan Burgess | 62 -1 | 7.2 | RW Ruben Hendriks | 74 +2 | 6.6 |
| ST Koen Hendriks | 77 +1 | 6.7 | ST Iker Lozano, 1 goal | 69 +3 | 7.7 |

- **2'** Goncalo Leitao tries his luck. Over the bar.
- **4'** Connor Nuttall tries his luck. Over the bar.
- **12'** The flag goes up against Koen Hendriks.
- **14'** Goal! Goncalo Leitao slots it past Wale Adeyemi. **1-0**
- **18'** Jack Pemberton is booked for a cynical tackle on Owen Lockwood.
- **19'** Koen Hendriks hits the post!
- **20'** Connor Nuttall tries his luck. Over the bar.
- **23'** Theo Whitmore shoots wide.
- **29'** Max Bramley shoots wide.
- **31'** Connor Nuttall tries his luck. Over the bar.
- **39'** Jack Pemberton tries his luck. Over the bar.
- **45'** Goal! Iker Lozano slots it past Ikenna Okoro. **1-1**
- **45'** Ruben Hendriks shoots wide.
- **45'** Half-time.
- **52'** Ruben Hendriks hits the post!
- **56'** Aled Bevan is booked for a cynical tackle on Iker Lozano.
- **57'** Jack Pemberton shoots. Ikenna Okoro saves.
- **59'** Ruben Hendriks shoots wide.
- **66'** What a save! Ikenna Okoro denies Theo Whitmore.
- **69'** What a save! Wale Adeyemi denies Koen Hendriks.
- **79'** Max Bramley tries his luck. Over the bar.
- **83'** Lewis Denham hits the post!
- **90'** Koen Hendriks shoots. Wale Adeyemi saves.
- **90'** Lewis Denham shoots wide.
- **90'** Full time.
