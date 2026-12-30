# Tactic files

How to write a tactic for Brothers League that the game accepts. This document is complete on its own: give it to any AI together with what you want, and it has what it needs.

## For the person

- **Load:** Team page → **Plan** button → **Load a file**. The tactic goes onto the board. Nothing is saved until you press **Use this team** (or **Save plan B**).
- **Save:** Team page → **Plan** → **Save as a file**. It lands in your downloads as `name.tactic.json`. Type a name in the box above first if you like.
- **Keep for later:** the box in the same menu keeps up to twelve tactics inside your save.
- **Three plans:** open plan B, load a file, save. The rule "if we are losing after 65 minutes, use B" is set on the page **Instructions → Change plan**. A file holds one plan, not the rules.
- **Errors:** if the game refuses a file, it says what is wrong. Give that text back to whoever wrote the file.
- **How strong is it?** Open `Tactic Finder.html` and choose **Test a tactic file**, or `npm run finder -- test=path/to/file.tactic.json`.
- **On the computer with the code:** `npm run tactic -- path/to/file.tactic.json` checks a file without opening the game.
- Ready examples are in the folder `tactics/`.

## For the AI

### How to work

1. Ask which real tactic or idea is wanted, and what the squad is good at: the positions, and pace, passing, crossing, heading, finishing, stamina. A tactic for players he does not have is a bad tactic.
2. Choose three shapes (section 3).
3. Give all eleven slots a role with the ball and a job without it (section 4).
4. Set the instructions, ideas, personal instructions and set pieces (sections 5 to 8).
5. Run through the checklist (section 10). Answer with the JSON file in one code block, and then a short list of what kind of player each place needs.

Use only the keys and values in this document. Any other key is an error. JSON has no comments and no trailing commas.

A tactic is not tied to players. It talks about **slots** 0 to 10. When it is loaded, the manager's current eleven is moved into the slots where each man suits best. He can then swap them, or use **Assistant's pick** to choose an eleven for the new shape.

### 1. A complete file

```json
{
  "format": "brothers-league-tactic",
  "version": 1,
  "name": "High 4-3-3",
  "notes": "Press high, wingers wide, a midfielder arrives late.",
  "style": "high press",
  "shape": { "base": "4-3-3", "withBall": "4-3-3", "withoutBall": "4-3-3" },
  "players": [
    { "slot": 0,  "withBall": { "position": "GK", "role": "sweeper keeper" }, "withoutBall": { "position": "GK", "role": "sweeper keeper" } },
    { "slot": 1,  "withBall": { "position": "LB", "role": "full-back", "duty": 0 }, "withoutBall": { "position": "LB", "role": "hold shape" } },
    { "slot": 2,  "withBall": { "position": "CB", "role": "central defender", "duty": -1 }, "withoutBall": { "position": "CB", "role": "cover" } },
    { "slot": 3,  "withBall": { "position": "CB", "role": "ball-playing defender", "duty": 0 }, "withoutBall": { "position": "CB", "role": "step out" } },
    { "slot": 4,  "withBall": { "position": "RB", "role": "wing-back", "duty": 1 }, "withoutBall": { "position": "RB", "role": "press" } },
    { "slot": 5,  "withBall": { "position": "DM", "role": "anchor", "duty": -1 }, "withoutBall": { "position": "DM", "role": "screen" }, "instructions": ["simple"] },
    { "slot": 6,  "withBall": { "position": "CM", "role": "deep playmaker", "duty": 0 }, "withoutBall": { "position": "CM", "role": "press" }, "goes": 1 },
    { "slot": 7,  "withBall": { "position": "CM", "role": "box-to-box", "duty": 0 }, "withoutBall": { "position": "CM", "role": "press" } },
    { "slot": 8,  "withBall": { "position": "LW", "role": "inside forward", "duty": 1 }, "withoutBall": { "position": "LW", "role": "lead the press" }, "instructions": ["behind"] },
    { "slot": 9,  "withBall": { "position": "RW", "role": "winger", "duty": 1 }, "withoutBall": { "position": "RW", "role": "press" } },
    { "slot": 10, "withBall": { "position": "ST", "role": "complete forward", "duty": 0 }, "withoutBall": { "position": "ST", "role": "lead the press" } }
  ],
  "instructions": {
    "ment": 0.5, "width": 1, "tempo": 2, "pass": 1, "press": 2, "line": 2, "compact": 2,
    "win": "counter", "lose": "press",
    "start": "high", "push": "out", "trigger": "always",
    "keeperBall": "mixed", "extra": "none", "pressed": "mixed", "way": "flanks"
  },
  "ideas": [
    { "id": "late runners", "often": true, "who": 7 },
    { "id": "through ball", "often": true, "who": 8 },
    { "id": "overlap", "often": false, "who": 4 }
  ],
  "setPieces": { "cor": "near", "wideFree": "far", "directFree": "shoot", "defCorner": "mixed", "hold": 2, "stayUp": 1 }
}
```

### 2. The top level

| Key | Needed | What |
|---|---|---|
| `format` | yes | exactly `"brothers-league-tactic"` |
| `version` | yes | `1` |
| `name` | yes | up to 30 letters |
| `notes` | no | free text for people; the game ignores it |
| `style` | yes | `possession`, `counter-attack`, `high press`, `balanced`, `low block` or `gegenpress`. It names the way of playing the team learns. It changes no other key in the file. |
| `shape` | yes | section 3 |
| `players` | yes | exactly eleven, slots 0 to 10, section 4 |
| `instructions` | yes | section 5 |
| `ideas` | no | section 6 |
| `setPieces` | no | section 8 |

### 3. Shapes

`shape` has three formations for the same eleven: `base` (kick-off, and what the men are picked for), `withBall` and `withoutBall`. **Slot 3 is the same man in all three**, so check that nobody has to run across the pitch when the ball changes hands.

A formation is a ready-made name, or ten spots.

**Ready-made names, with the position of each slot and the spot it stands on** (slots 1 to 10):

| Name | Slots | Spots of slots 1 to 10 |
|---|---|---|
| `4-4-2` | 0 GK, 1 LB, 2 CB, 3 CB, 4 RB, 5 LM, 6 CM, 7 CM, 8 RM, 9 ST, 10 ST | 11 12 14 15 31 32 34 35 52 54 |
| `4-3-3` | 0 GK, 1 LB, 2 CB, 3 CB, 4 RB, 5 DM, 6 CM, 7 CM, 8 LW, 9 RW, 10 ST | 11 12 14 15 23 32 34 51 55 53 |
| `4-2-3-1` | 0 GK, 1 LB, 2 CB, 3 CB, 4 RB, 5 DM, 6 CM, 7 LW, 8 AM, 9 RW, 10 ST | 11 12 14 15 22 34 41 43 45 53 |
| `3-5-2` | 0 GK, 1 CB, 2 CB, 3 CB, 4 LWB, 5 CM, 6 DM, 7 CM, 8 RWB, 9 ST, 10 ST | 12 13 14 21 32 23 34 25 52 54 |
| `5-3-2` | 0 GK, 1 LWB, 2 CB, 3 CB, 4 CB, 5 RWB, 6 CM, 7 DM, 8 CM, 9 ST, 10 ST | 11 12 13 14 15 32 23 34 52 54 |
| `4-1-4-1` | 0 GK, 1 LB, 2 CB, 3 CB, 4 RB, 5 DM, 6 LM, 7 CM, 8 CM, 9 RM, 10 ST | 11 12 14 15 23 31 32 34 35 53 |
| `3-2-5` | 0 GK, 1 CB, 2 CB, 3 CB, 4 DM, 5 DM, 6 LW, 7 AM, 8 AM, 9 RW, 10 ST | 12 13 14 22 24 51 42 44 55 53 |
| `2-3-5` | 0 GK, 1 LWB, 2 CB, 3 CB, 4 RWB, 5 DM, 6 AM, 7 AM, 8 LW, 9 RW, 10 ST | 21 12 14 25 23 42 44 51 55 53 |
| `4-2-4` | 0 GK, 1 LB, 2 CB, 3 CB, 4 RB, 5 DM, 6 DM, 7 LW, 8 RW, 9 ST, 10 ST | 11 12 14 15 22 24 51 55 52 54 |
| `3-4-3` | 0 GK, 1 CB, 2 CB, 3 CB, 4 LM, 5 CM, 6 CM, 7 RM, 8 LW, 9 RW, 10 ST | 12 13 14 31 32 34 35 51 55 53 |
| `4-2-2-2` | 0 GK, 1 LB, 2 CB, 3 CB, 4 RB, 5 DM, 6 DM, 7 AM, 8 AM, 9 ST, 10 ST | 11 12 14 15 22 24 42 44 52 54 |

**Custom shapes:** ten spots as text, one space apart, in slot order (slot 1 first). A spot is row then lane. Rows 1 (defence) to 5 (up front). Lanes 1 (left) to 5 (right). All ten must differ. The keeper is not listed.

| Row | Lane 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| 5 | LW | ST | ST | ST | RW |
| 4 | LW | AM | AM | AM | RW |
| 3 | LM | CM | CM | CM | RM |
| 2 | LWB | DM | DM | DM | RWB |
| 1 | LB | CB | CB | CB | RB |

One exception: if spots 12, 13 and 14 are all taken, 11 is LWB and 15 is RWB.

Example, a diamond: `"11 12 14 15 23 32 34 43 52 54"` is slots 1 LB, 2 CB, 3 CB, 4 RB, 5 DM, 6 CM, 7 CM, 8 AM, 9 ST, 10 ST.

### 4. Players

Each of the eleven:

| Key | Needed | What |
|---|---|---|
| `slot` | yes | 0 (keeper) to 10, each once |
| `withBall` | yes | `role`, and if you like `duty` and `position` |
| `withoutBall` | yes | the same, with a job without the ball |
| `goes` | no | how far he goes near their goal: `0` stays back, `1` supports behind the ball, `2` joins in at their box, `3` into the box. Not for the keeper. |
| `spot` | no | his own place at the end of an attack, a number from 11 to 55 (row, lane, over their half). No two the same. |
| `instructions` | no | section 7 |

`position` is only a check. If you write it, it must be what that formation puts in that slot. Writing it catches mistakes.

`duty`: `-1` defend (deeper), `0` support, `1` attack (higher). Only the duties listed for the role. Left out: 0, or the role's first.

#### Roles with the ball

| Role | Positions | Duties | What he does | What he needs |
|---|---|---|---|---|
| `goalkeeper` | GK | -1 0 | Stays near his goal | reflexes, handling, aerial |
| `sweeper keeper` | GK | 0 | Comes out behind the defence | reflexes, acceleration, distribution, composure |
| `central defender` | CB | -1 | Defends first, plays it simple | tackling, heading, positioning, strength |
| `ball-playing defender` | CB | -1 0 | Looks for the forward pass | passing, composure, vision, tackling |
| `full-back` | RB LB RWB LWB | -1 0 1 | Supports the winger in front | tackling, stamina, pace, crossing |
| `wing-back` | RWB LWB RB LB | 0 1 | High and wide, crosses | stamina, pace, crossing, work rate |
| `inverted full-back` | RB LB RWB LWB | -1 0 | Comes into midfield | passing, positioning, first touch, tackling |
| `anchor` | DM | -1 | Sits in front of the defence | positioning, tackling, composure |
| `ball-winner` | DM CM | -1 0 | Wins it, plays it simple | tackling, aggression, work rate, stamina |
| `deep playmaker` | DM CM | -1 0 | Drops for it, looks forward | passing, vision, composure, first touch |
| `box-to-box` | CM | 0 | Runs, arrives late in the box | stamina, work rate, passing, finishing |
| `central midfielder` | CM DM | -1 0 1 | A bit of everything | passing, positioning, stamina |
| `advanced playmaker` | CM AM | 0 1 | High up, the last pass | vision, passing, dribbling, first touch |
| `winger` | RM LM RW LW | 0 1 | Wide, takes men on, crosses | pace, dribbling, crossing, acceleration |
| `inside forward` | RM LM RW LW | 0 1 | Comes inside to shoot | dribbling, finishing, pace, composure |
| `wide playmaker` | RM LM RW LW | 0 | Comes inside to pass | vision, passing, first touch, dribbling |
| `attacking midfielder` | AM | 0 1 | Runs beyond the striker and shoots | passing, vision, dribbling, finishing |
| `target forward` | ST | 0 1 | Holds it up, lays it off | strength, heading, first touch |
| `poacher` | ST | 1 | Waits for chances | finishing, positioning, composure |
| `complete forward` | ST | 0 1 | Drops, dribbles, finishes | finishing, pace, passing, dribbling |
| `pressing forward` | ST | -1 0 1 | On the shoulder of the defence, keeps moving | work rate, stamina, aggression, pace |
| `deep-lying forward` | ST | 0 | Drops off and links play | passing, vision, first touch, composure |

#### Jobs without the ball

All take duty -1, 0 or 1. The keeper keeps `goalkeeper` or `sweeper keeper` here too.

| Job | Positions | What he does |
|---|---|---|
| `hold shape` | every outfield position | Keeps his place |
| `press` | RB LB RWB LWB DM CM AM RM LM RW LW | Goes to the ball earlier |
| `lead the press` | ST AM RM LM RW LW | Higher, first to the ball |
| `screen` | DM CM | Drops in, guards the middle |
| `cover` | CB | A step behind the others |
| `step out` | CB | Steps up to meet his man |
| `track back` | RM LM RW LW AM ST | Drops well back to help |
| `stay up` | ST AM RM LM RW LW | Waits high for the ball |
| `tuck in` | RB LB RWB LWB RM LM RW LW | Closes the gap inside him |
| `guard the wing` | RB LB RWB LWB RM LM RW LW | Stays out by the line |

Note: a CB can only be `hold shape`, `cover` or `step out`. A ST cannot `press`; use `lead the press`.

#### Who goes up when `goes` is left out

Keeper, centre-backs and anchor stay (0). Full-backs: duty -1 stays, 0 supports, 1 joins in. Strikers go into the box (deep-lying forward joins in). Wide men join in; inside forward goes into the box; wide playmaker or duty -1 supports. Midfielders: duty -1 stays (DM) or supports; box-to-box and attacking midfielder go into the box; others join in or support, by how high they stand.

**At least two men always stay back.** Keep three or four behind the ball unless the plan is to chase a game.

### 5. Instructions

The first nine are **required**. The rest are normal when left out.

| Key | Values | Meaning |
|---|---|---|
| `ment` | -1, -0.5, 0, 0.5, 1 | Defensive, cautious, balanced, positive, attacking |
| `width` | 0, 1, 2 | Narrow, normal, wide |
| `tempo` | 0, 1, 2 | Slow, normal, fast |
| `pass` | 0, 1, 2 | Short, mixed, direct |
| `press` | 0, 1, 2 | One man goes, two go, four hunt (costs much energy) |
| `line` | 0, 1, 2 | Deep, normal, high defensive line |
| `compact` | 0, 1, 2 | Side to side: loose, normal, tight |
| `win` | `"counter"`, `"keep"` | Break fast, or settle on the ball |
| `lose` | `"press"`, `"regroup"` | Swarm the ball, or get back |

| Key | Values (first is not the default; default in bold) | Meaning |
|---|---|---|
| `start` | `high`, **`mid`**, `low` (if left out it follows `press`) | Where the first man goes to the ball |
| `push` | `left`, `in`, **`any`**, `out`, `right` | Which way opponents are forced |
| `trigger` | **`always`**, `slip`, `wide`, `middle` | What starts the press: always, a mistake, a wide pass, a central pass |
| `marking` | **`space`**, `near`, `men` | Areas, men near the ball, man for man |
| `theirs` | `stop`, **`any`**, `box` | Full-backs go out to stop crosses, or guard the box |
| `trap` | `true`, **`false`** | Offside trap |
| `keeperBall` | `short`, **`mixed`**, `long` | From the keeper |
| `extra` | **`none`**, `mid`, `back`, `two` | Who helps the centre-backs start: nobody, a midfielder, a full-back, two men |
| `pressed` | `through`, **`mixed`**, `over` | Short through a press, or a ball over it |
| `way` | `left`, `flanks`, **`any`**, `middle`, `right` | Where the team gathers and attacks |
| `switches` | 0, **1**, 2 | Long balls to the other side: rarely, sometimes, often |
| `takeOn` | 0, **1**, 2 | Taking men on: seldom, normal, often |
| `patience` | 0, **1**, 2 | Shoot and cross early, normal, work it in |
| `crossFrom` | `early`, **`any`**, `line` | Where crosses come from |
| `crossKind` | `high`, `low`, `cut`, **`any`** | High, low, pulled back, what fits |
| `crossAim` | `near`, `far`, **`any`** | Near post, far post, best man |
| `longShots` | 0, **1**, 2 | Seldom, normal, often |
| `backsStay` | `true`, **`false`** | Keeps both full-backs at home |

More keys, all optional:

| Key | What |
|---|---|
| `extraWho`, `extraWho2` | slot of the extra man (and the second, with `two`). With `mid` it must be a midfielder (CM, DM, AM), with `back` a full-back, with `two` either. |
| `leads` | slot (1 to 10) who leads the break |
| `swaps` | pairs who change places while attacking, such as `[[9, 10]]` |
| `high` | another formation without the ball, while the ball is near their goal |
| `deep` | another formation without the ball, while the ball is near your goal |

### 6. Ideas (how chances are made)

`{ "id": ..., "often": true or false, "who": slot, "any" or left out }`. `true` means often, `false` now and then. Two or three "often" is plenty; more means less of each. The same idea may appear for two different men. Without `who` the game picks.

The position that counts is the one **with the ball**.

| `id` | Who can | `"any"` allowed | What | Good against | Price |
|---|---|---|---|---|---|
| `overlap` | RB LB RWB LWB RM LM | no | Runs outside the wide man | narrow teams | space behind him |
| `underlap` | RB LB RWB LWB CM AM DM | no | Runs inside into the half-space | full-backs who go out to the winger | space behind him |
| `cut-back` | RM LM RW LW RB LB RWB LWB | yes | Goes to the line and pulls it back | deep defences | midfielders far forward |
| `through ball` | ST RM LM RW LW AM CM | yes | Runs behind the defence, played early | high defences | offsides, lost balls |
| `one-two` | AM CM DM ST RM LM RW LW RB LB RWB LWB | yes | Plays it and runs for the return | gaps between their lines | balls lost in the middle |
| `free the winger` | RM LM RW LW RWB LWB | yes | Play one side, switch to him alone | teams that shift across | long passes go astray |
| `target man` | ST AM | no | Early ball up, others close in | a high press, small centre-backs | ball given away more |
| `late runners` | CM AM DM RWB LWB RM LM | no | Waits outside the box, arrives for the cross | defences watching the strikers | nobody in midfield |

Some ideas, when `often`, hold a setting whatever the file says: `cut-back` holds `crossFrom: line` and `crossKind: cut`; `free the winger` holds `switches: 2`; `target man` holds `pressed: over`.

### 7. Personal instructions

A list on an outfield player.

| Value | Meaning | Cannot go with |
|---|---|---|
| `shoot more` | Shoots where he would have passed | `shoot less` |
| `shoot less` | Looks for a pass first | `shoot more` |
| `simple` | Takes the safe pass | `risk` |
| `risk` | Looks for the hard pass forward | `simple` |
| `wide` | Keeps to the touchline | `inside`, `roam` |
| `inside` | Moves in from the wing | `wide` |
| `behind` | Runs behind their defence | `short` |
| `short` | Comes short for a pass to feet | `behind` |
| `roam` | Goes where there is room, leaves his place | `wide` |
| `hard` | Tackles hard, more fouls | `feet` |
| `feet` | Stays on his feet, fewer fouls | `hard` |

### 8. Set pieces

All optional. Left out, the manager's present choice stays.

| Key | Values |
|---|---|
| `captain`, `corners`, `penalties` | slot 0 to 10 |
| `aim` | slot of the main target |
| `cor` | `near`, `mid`, `far`, `keeper`, `edge`, `short` |
| `wideFree` | `near`, `far`, `short` |
| `directFree` | `shoot`, `layoff` |
| `defCorner` | `man`, `zonal`, `mixed` |
| `hold` | 0, 1, 2, 3: men held back at your corners (2 if left out) |
| `holdWho` | up to three slots; 0 lets the game pick |
| `stayUp` | 0, 1, 2: men left upfield at theirs |

### 9. What makes a tactic good here

- The match plays what is written. There are no hidden bonuses for copying a famous side.
- Make the choices agree: a high `line` needs fast centre-backs and `press` 1 or 2; a `target man` needs a strong striker; `crossKind: high` needs headers; `through ball` needs pace; `patience: 2` and `tempo: 2` work against each other.
- `press: 2` tires the team. Old or unfit squads should not use it all match.
- A new shape or style is not settled at once: the team needs about 14 matches to know it fully.
- Do not copy a side's shape if the squad has no men for it. Say so to the person and suggest what fits.

**Playstyles** (a player has one or none; a tactic cannot give it, but roles let it show): Fox in the box, Powerhouse, Speedster, Link player, Sharpshooter, Worker (strikers); Speedster, Worker, Trickster, Cutter, Crosser, Creator, Runner (wide); Runner, Crosser, Creator, Stopper (full-backs); Metronome, Passer, Hunter, Carrier, Runner (midfield); Creator, Carrier, Runner, Sharpshooter (attacking midfield); Stopper, Reader, Carrier, Passer (centre-backs); Shot-stopper, Commander, Passer (keeper).

### 10. Checklist before you answer

1. `format` and `version` are right, `name` and `style` are there.
2. All three shapes are ready-made names or ten different spots.
3. Eleven players, slots 0 to 10, each with `withBall` and `withoutBall`.
4. Every role is allowed for the position that shape gives that slot, **with** the ball from `withBall`, **without** it from `withoutBall`.
5. Every duty is allowed for its role.
6. The nine required instructions are there.
7. Every idea's `who` is a slot whose position with the ball can do it.
8. No personal instructions on the keeper, and no two that cancel.
9. At least three men stay back, unless chasing a game.
