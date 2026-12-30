/**
 * What the game is measured against: the Premier League, its last five full seasons. Every check takes its targets from here.
 * A new season: add a row, drop the oldest. Per match and for both teams together, unless it says otherwise.
 * Sources: football-data.co.uk (goals, shots, fouls, corners, cards, results, points, clean sheets), StatMuse (passes, offsides, assists), Opta (set pieces),
 * myfootballfacts.com (penalties), Wikipedia (top scorers), the Fantasy Premier League's player lists (men with 10 goals). Read on 23 and 24 December 2026.
 */
const SEASONS = {
  //             2021/22 2022/23 2023/24 2024/25 2025/26
  goals:        [2.82,   2.85,   3.28,   2.93,   2.75],
  shots:        [25.6,   25.3,   27.6,   25.9,   25.0],
  onTarget:     [8.82,   8.80,   9.87,   9.10,   8.37],
  fouls:        [20.2,   21.5,   22.1,   22.1,   21.6],
  corners:      [10.42,  10.11,  10.84,  10.30,  10.00],
  /** without the first yellow of a man who then got a second */
  yellows:      [3.40,   3.59,   4.17,   4.05,   3.75],
  /** second yellows too */
  reds:         [0.113,  0.074,  0.150,  0.137,  0.103],
  penalties:    [0.271,  0.258,  0.279,  0.218,  0.245],
  /** no figure found for 2021/22 */
  offsides:     [3.42,   3.84,   3.38,   3.10],
  passes:       [901.2,  903.6,  938.9,  892.4,  871.6],
  completed:    [80.9,   81.5,   83.0,   83.9,   82.7],
  homeWins:     [42.9,   48.4,   46.1,   40.8,   42.6],
  draws:        [23.2,   22.9,   21.6,   24.5,   27.4],
  awayWins:     [33.9,   28.7,   32.4,   34.7,   30.0],
  /** % of all goals, penalties included: Opta's share without them, and the penalties scored */
  setGoals:     [29.7,   28.0,   27.4,   26.8,   34.9],
  champion:     [93,     89,     91,     84,     85],
  eighteenth:   [35,     34,     26,     25,     39],
  topScorer:    [23,     36,     27,     29,     27],
  /** men with 10 goals or more */
  tenGoals:     [25,     23,     30,     25,     21],
  topAssists:   [13,     16,     13,     18,     21],
  /** men with 10 assists or more */
  tenAssists:   [6,      6,      11,     8,      3],
  /** % of all goals that somebody set up */
  assisted:     [69.6,   67.0,   68.9,   72.1,   65.9],
  /** both teams together: a goalless draw is two */
  cleanSheets:  [0.558,  0.545,  0.413,  0.468,  0.511],
  /** the club with the most of them */
  bestDefence:  [21,     17,     18,     14,     19],
};
export type Measure = keyof typeof SEASONS;
/** the average of the seasons */
export const usual = (k: Measure): number => SEASONS[k].reduce((a, b) => a + b, 0) / SEASONS[k].length;
/** the lowest and the highest season */
export const between = (k: Measure): [number, number] => [Math.min(...SEASONS[k]), Math.max(...SEASONS[k])];
/** 16 of the 30 clubs that came up from 2016/17 to 2025/26 went straight back down. Three clubs a year are too few for five seasons. */
export const STRAIGHT_DOWN = 16 / 30;
