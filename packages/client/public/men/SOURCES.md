# Where these files come from

| Files | Source | Licence |
|---|---|---|
| `muscle.png` | The arm and thigh relief maps of "Realistic Accesories Body Mod FL27", a fan mod of a Konami football game, turned into height and laid out like our skins by `design/body-mod-concept/muscle.mjs`, two folders up from the game | **A mod of a Konami game. No licence to share it was seen.** Without the file the players are as before, but the loader expects it: replace it with a plain grey picture |
| The body and its shape changes in `men.bin`, `skin-*`, `short*`, `brows*`, `lashes`, `eyes-*`, `boots`, `folds`, `shade` | MakeHuman, its shape files and its system assets, makehumancommunity.org | CC0, free for any use |
| 14 more `skin-*`: bronze, freckled, ginger, lined, scar, rough, darkMid, calm, brown, olive; asianOld, darkSoft, darkWarm and darkDeep are these and the older ones, or two mixed | MakeHuman community, asset packs `skins01` and `skins02` (72 and 99 MB, static.makehumancommunity.org/assets/assetpacks). By MargaretToigo, OnlyTheGhosts, ken1138, jartur69, Mindfront, callharvey3d and CutOff3D. Made smaller by `skins.mjs`, see below: nothing under the kit is kept | CC0 |
| Runs, walks, kicks, volley, sidestep, block and the other movements in `men.bin` | CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu, in Bruce Hahn's BVH version. The numbers of the recordings are in `design/player-3d-concept/README.md`. The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. | Free for commercial use |
| Slide tackles, dives and everything a keeper does with his hands, throw-in, standing, jumping and diving headers, first touch, shielding, step-over, keeper's stance, celebrations and gestures, despair, injured, tripped | Made for this game | Own work |
| All of `moves.json` and `moves.bin`: about 1,040 more kicks, shots, headers, receptions, saves, tackles, tricks with the ball, turns, falls, gestures, runs and referee signs | The animation archive of a football game (`dt13`, from a Football Life gameplay mod), fitted to our men by `animx/preview-source/game.mjs`, one folder up | **Belongs to Konami. No licence to share it.** Without these two files' movements (`driven` in `moves.json` set to something else) the game plays only the ones above |
| `prematch.json`, `prematch.bin`: the warm-ups and waiting of the two players on Home | "GP Prematch Animations 2026", a fan mod of a Konami football game, read and fitted to our men by `animx/preview-source/prematch.mjs`, one folder up | **A mod of a Konami game. No licence to share it was seen.** Without the files the two players are drawn instead of 3D |
| `boss.json`, `boss.bin`, `boss-*`: the managers' suit, shirt, jumper and tracksuit, women's bodies and four women's hairstyles | MakeHuman, its shape files and system assets. Made by `bosses.mjs` | CC0, free for any use |
| `crowd.webp`, `crowd-map.webp` | Photos of our own 3D men, taken by `npm run crowd`. They wear the skins and hair listed here | As those files |
| Locs, bun, the back of a mullet, all short hair and beards, `mask` | Made for this game | Own work |

Made by `people.mjs`, `pack2.mjs` and then `skins.mjs` in `design/player-3d-concept/source/make`: three levels of detail for each man (about 33,000, 7,100 and 1,900 triangles).

`boots.jpg` was changed: the maker's mark on it is painted over with the knit beside it. The boot designs are painted on in `src/match/boots.ts`.
