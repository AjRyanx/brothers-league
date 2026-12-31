# Club navigation and Scouting Center

Status: **phase 1 Finances route implemented; Scouting phase planned** (31 December 2026).

This plan captures the problem the UI work is meant to solve, the current locations of relevant features, and a proposed information architecture. The manager confirmed: show scout/analyst profiles in Scouting and keep their hiring, offers, and replacement in Staff; include academy scouting there while keeping the Academy under Club; put the full finance feature set under Finances; and consider additional main tabs where they improve access.

## 1. Problem to solve

Important club management features are grouped under broad screens and then hidden in local tabs or side panels. Managers must remember where a feature lives and click through Transfers, Club, and Staff to find related work. Scouting is split across recruitment briefs, a scouted-player list, a shortlist, player cards, staff profiles, personal watch controls, and academy-adjacent links. Finances is under Club even though it is a distinct management task.

The goal is to make major management areas directly reachable from the game header, with a clear home for each feature and less navigation between screens. This is an information architecture change first; it should preserve existing actions and saved data unless a separate gameplay change is explicitly chosen.

## 2. Current navigation

The header in `packages/client/src/main.tsx` currently contains: **Home, Team, Squad, Transfers, Season, Staff, Club**. Search (Cmd/Ctrl+K) can also route directly to pages and sub-tabs.

| Current header destination | Nested destinations / features |
|---|---|
| Transfers | Recruitment briefs, The numbers, All players, Scouted, Shortlist, Looking back, My deals, My contracts, News |
| Club | Club overview, Finances, Sponsors, Ground, Academy, club identity/kits |
| Staff | My people, Jobs, Training, Market; scout and analyst profiles live here |

The UI route type is in `packages/client/src/state.ts`; header entries and page routing are in `packages/client/src/main.tsx`; search aliases are in `packages/client/src/find.tsx`.

## 3. Feature location inventory

| Feature | Current location | Why it may move / relationship |
|---|---|---|
| Recruitment briefs | Transfers → Recruitment | Core scouting work; likely center of the Scouting screen |
| Scouted player pool | Transfers → Scouted | Scout knowledge/discovery, separate from the whole market |
| Shortlist | Transfers → Shortlist | Scouting follow-up and alerts, though the star is a general player action |
| Personal watch slots | Player cards and brief rows | Scouting action; currently separate from scout follow capacity |
| Scout automatic/manual follow list | Recruitment side panel / player cards | Assignment management is hard to find; three shared scout slots |
| Scout/analyst attributes and track record | Staff → My people | Surface the same profile components in Scouting; staff actions remain in Staff |
| Academy scouting region and youth intake | Club → Academy | Youth discovery is distinct from senior recruitment; destination boundary needs manager input |
| Scouting budget | Club → Finances allocation panel | Directly relevant resource for scouting, but financially owned |
| Overall finances, books, debt, allocations | Club → Finances | Candidate for a direct header destination |
| Sponsors and ticket price | Club → Finances / Sponsors | Existing finance plan treats sponsors and ticket price as finance views/deals |
| Ground and academy projects | Club subviews | Club assets and development; keep under Club unless desired otherwise |
| Transfer offers, loans, contracts, news | Transfers | Transaction workflow; likely stays in Transfers even if discovery moves to Scouting |

## 4. Scouting context and constraints

The detailed implementation inventory is in `docs/scouting-context.md`. The key constraints for navigation work are:

- Scout follow capacity is three combined manual and automatic slots; manager personal watch is five separate slots; shortlist is unlimited.
- Brief queries currently update automatic scouting state, so the new Scouting screen needs clear distinction between viewing, changing a brief, and assigning/following a player.
- The analyst’s match-number work and the scout’s direct observation are complementary. Scout/analyst staff identity, attributes, and track record are currently surfaced through Staff.
- Academy/youth discovery is a separate system from senior-player scouting. The new navigation should not accidentally merge their models just because both use the word “scouting.”
- Scouting allocation is already separate from the rest of annual staff allocation, but the allocation controls currently live with finances.
- Player-card star/watch actions are shared entry points and can remain available even if their management views move.
- Existing routes and notification links point to nested Transfers/Club destinations; moving a page requires updating direct links, search results, mail links, shortcuts, and back/forward behavior.

## 5. Proposed top-level navigation

Current header has seven destinations, but Transfers has nine subviews and Club bundles overview, finances, sponsors, stadium, academy, and identity. Staff adds another set of four subviews. The screens most suitable for promotion are those with distinct workflows and enough related features to support a section of their own.

**Decided: Home · Team · Squad · Scouting · Transfers · Season · Club · Finances · Staff.**

This promotes **Scouting** and **Finances** without removing familiar destinations. It keeps the existing seven and adds two. That is a deliberate trade: more visible destinations, fewer nested clicks. Header fit and narrow-window behavior must be checked before committing to nine.

### Proposed ownership

| Main tab | Features housed there |
|---|---|
| Home | Current home and match context |
| Team | Team sheet and tactics |
| Squad | Players at the club |
| Scouting | Briefs, The numbers, Scouted, Shortlist, personal watches, scout follow assignments, scout and analyst profiles, attributes and track records using existing profile components; link to Staff for hiring/offers/replacement; academy scouting status plus link to Club → Academy |
| Transfers | All-player market, offers, bids, loans, contracts, and transfer news. Recruitment and Looking back move out with their screens and redirects. |
| Season | Calendar, tables, results, reports, and season history |
| Club | Club overview, stadium/ground projects, full Academy operations, and club identity/kits |
| Finances | Current balance, books, look-ahead, debt, transfer/wage/staff/scouting allocations, academy reserve, sponsors, ticket price, and related financial deals |
| Staff | General staff, jobs, training, staff market, and all hiring, offers, and replacement for every staff post, including scout and analyst |

Academy scouting appears in Scouting only as status plus a link to Club → Academy. Youth squad and academy operations remain under Club. No duplicate academy controls.

Finances gets the full finance plan scope, including sponsors and ticket price, while ground and academy project screens remain in Club. Their costs/reserves are visible and managed through finance allocations where appropriate.

### Why these two additions

- **Scouting** currently requires Transfers → Recruitment, then a separate Scouted or Shortlist subview, while the scout list is in a side panel and staff quality/hiring is in Staff. These are a coherent workflow with enough related tools to justify a home.
- **Finances** is already a full section with Now/Books/Deals, budgets, debt, allocation controls, sponsors, and ticket price. It is a strong standalone destination rather than a small Club subview.
- **Transfers** remains a substantial destination after discovery moves: market, deals, contracts, news, and signings. It does not need to be split further at this stage.
- **Staff** remains the single place for staff hiring, offers, and replacement, including scout and analyst. Scouting shows their profiles, attributes, and track records using existing profile components, then links to Staff for those actions.
- **Academy** stays in Club by manager direction; youth scouting can be surfaced in Scouting without moving the full academy.

This is not a committed screen design. It identifies the smallest likely structural change while retaining current feature boundaries.

## 6. Read-only viewing and explicit assignment

### What the current brief query changes

The client calls `call('brief', undefined)` when the Recruitment brief mounts. The server handler in `packages/server/src/game.ts` calls `briefFor(...)` and then `saveSettings(...)`. `briefFor` in `packages/server/src/brief.ts` currently:

- derives brief results and may refresh each saved brief’s `made`, `men`, and `long` fields;
- appends recommended player ids to `settings.looked`;
- calls `watch(...)`, which updates `settings.watching` and accumulates elapsed automatic-watch exposure into `settings.watched` for watches that end;
- may therefore alter what the scout is watching and what knowledge is used in later judgments, even though the caller only asked to view the page.

The same `briefFor` function is also called from new-league setup and Mondays/names generation. Those simulation callers have intentional preparation/weekly work semantics and must be reviewed separately from a screen read.

### Proposed separation

- Make the screen-facing brief read calculate and return the current view without writing `briefs`, `looked`, `watching`, or `watched`, and do not call `saveSettings` for that read.
- Keep brief edits (position, price, wage, age, location) as an explicit **Save brief** action. Saving changes the search criteria but does not silently assign new players.
- Add a clear **Assign scout** / **Start scouting these briefs** action. This explicit command runs the current automatic-selection logic for the saved briefs and persists assignment/exposure changes. Show which players are assigned and the three-slot capacity before/after the action.
- Define automatic reassignment policy for time progression separately: simulation can advance already active assignments on its normal clock. Opening a screen must not assign, cancel, rotate, or advance them.
- Preserve the current create-game seeding and Monday workflow only if confirmed as deliberate simulation behavior; refactor them to call explicit internal simulation operations instead of the screen-read function.

### Gameplay and simulation side effects to flag

This is a behavior change if the new read-only view stops the current implicit `watch(...)` call. Automatic discovery/assignment would no longer start merely because Recruitment is opened. It may change which players gain exposure, when they become known, which names appear in later briefs and Monday tips, and when follow reports arrive. Existing assignments should continue to accrue according to simulation time. New explicit assignments must preserve capacity rules and avoid personally watched players. No timing changes are proposed.

The displayed view should be calculated from existing saved state plus current market data. Saving brief filters is a deliberate manager action and may update only the brief criteria. Assigning is the deliberate action that changes scout workload.


## 7. Brief read, refresh, assignments, and Monday behavior

The client brief screen calls `brief` on mount. The server handler calls `briefFor` then `saveSettings`. `briefFor` updates saved brief result fields, appends recommended player ids to `settings.looked`, and calls `watch(...)`, which can update `settings.watching` and `settings.watched`. Results are fresh for seven days when criteria match (`FRESH = 7`); changed/stale briefs are recomputed. `looked` is a per-manager list of ids surfaced by briefs, used for player visibility/lookup, not an assignment or timestamped history. A read-only view must not mutate these fields.

Target flow: **Save brief** persists criteria only. **Assign scout** explicitly applies the saved criteria and changes assignments; disable it whenever edits are unsaved. Screen viewing never assigns, cancels, rotates, or advances scouting.

Monday may change scout assignments only when scouting is handed to staff, and the screen must say this. Current code differs: `jobs.ts` can follow Monday tips when follow work is handed to staff, but `game.ts` also calls `briefFor` on Mondays, whose `watch(...)` can change automatic assignments even when scouting is not handed to staff. Do not change this in phase 1. Making screen reads read-only may change exposure, later knowledge, recommendations, Monday names, and report timing; preserve current timing.

| Work | Existing timing | Label |
|---|---|---|
| Personal watch | 10 elapsed days, fixed; then report and slot release | **Personal watch · Watching** / **Personal watch complete** |
| Manual scout follow | `floor(14 - 7 × scout speed)`: about 7/10/14 days for great/ordinary/poor scout; report at interval | **Manual scout follow · Following (N days)** / **Scout report ready** |
| Automatic brief watch | Existing `looksIn` accumulation; auto slot considers `weeksOn >= 3` known/complete | **Automatic scout assignment · Watching** / **Known** |

## 8. Rival-offer alert scope

Shortlist rival-offer alerts cover human managers only: code checks other seats’ open/asked offers, not computer-club bids.

## 9. Scouting timing and exact labels

| Mechanism | Current timing/rule (unchanged) | Screen label to use |
|---|---|---|
| Personal watch | Slot completes after 10 elapsed days from `userWatchSince`; a Scout message arrives and the personal slot frees. Fixed timing, not scout-quality dependent. | **Personal watch · Watching** while active; **Personal watch complete** in the message. Do not label this as scout follow or Known. |
| Manual scout follow | `sureAfter` is `floor(14 - 7 × scout speed)`: approximately 7 days for a great scout, 10 ordinary, 14 poor. A Scout report is emitted at that interval. Weekly automation removes a follow after more than three weeks if still active. | **Scout follow · Following (N days)** while active; **Scout report ready** for the report. |
| Automatic brief watch | Uses the same scout observation accumulation helper, which starts accruing partial looks after `fairAfter(sureAfter)` and adds 3 then weekly increments once the sure interval is reached. `brief.ts` treats an automatic target as known/complete for slot selection at `weeksOn >= 3`; this is not the personal-watch timer. | **Automatic scout assignment · Watching** while present in `settings.watching`; **Scout known** when the player meets the knowledge stage. Keep assignment state distinct from knowledge stage. |

Other exact current UI labels to preserve or replace consistently: **Known**, **Scout watching**, **Watch him** (personal watch action), **Followed** (manual/automatic scout list marker), **Heard of, not watched enough to recommend**, and **Shortlist**. Recommended redesign labels should avoid using “Watching” alone for both personal and automatic watches.

## 8. Rival-offer alert scope

Shortlist rival-offer alerts cover **human managers only**. `#shortlistAlerts` checks other manager seats’ offers in `open` or `asked` state. It does not check computer-club bids. The UI and plan must not imply all-club bid coverage until computer-club integration is implemented.

## 9. Route and deep-link migration table

Target routes below use proposed top-level `scouting` and `finances` route families. Exact route type names are implementation details; preserve the selected view/player/offer context when converting routes.

| Existing route / entry point | New destination |
|---|---|
| Header `club` | Header **Home** (existing `club` route can remain the route id) |
| Header `team` | Header **Team** |
| Header `squad` | Header **Squad** |
| Header `transfers` default / `players` | **Transfers → All players** |
| `transfers?tab=recruit` | **Scouting → Briefs**; remove Recruitment subview, redirect legacy route |
| `transfers?tab=numbers` | **Scouting → The numbers** |
| `transfers?tab=scouted` | **Scouting → Scouted players** |
| `transfers?tab=shortlist` | **Scouting → Shortlist** |
| `transfers?tab=record` (Looking back) | **Scouting → Looking back / Recruitment record**. This view is `LookBack`/`Signings`: evaluates past signings and scout/analyst recommendations against later outcomes. It belongs with scouting quality/track record, not live transfer transactions. |
| `transfers?tab=deals` | **Transfers → My deals** |
| `transfers?tab=contracts` | **Transfers → My contracts** |
| `transfers?tab=news` | **Transfers → News** |
| `transfers?offer=<player>` | **Transfers → My deals**, retain and open offer for player |
| `transfers?keep=<player>` | **Transfers → My deals**, retain deal/contract context |
| `transfers?like=<player>` | **Scouting → The numbers / similar-player search**, retain reference player |
| Player card `transfers?tab=players&player=<id>` | **Transfers → All players**, retain player card |
| Player card `transfers?tab=scouted&player=<id>` | **Scouting → Scouted players**, retain player card |
| Existing Staff Scout/Analyst profile routes | Stay **Staff → My people**, unchanged |
| Scout/Analyst profile entry from Scouting | **Scouting → selected Scout/Analyst profile**, reuse existing profile components |
| Staff Scout/Analyst market routes and offer links | **Staff → Market / offer**, retain selected role/person/offer context |
| Scout report links `follow` / `follow/<id>` | **Scouting → Scout assignments**, optionally open named player/report |
| Personal-watch completion link `transfers` | **Scouting → Personal watches** |
| `mine?tab=money` | **Finances → Now** |
| `mine?tab=money` with Books view | **Finances → Books** |
| `mine?tab=sponsors` | **Finances → Deals / Sponsors**, redirect legacy route |
| In-page Club → Sponsors control | Remove as a separate Club destination; redirect to **Finances → Deals / Sponsors** |
| `mine?tab=stadium` | **Club → Stadium** |
| `mine?tab=academy` and mail link `academy` | **Club → Academy** |
| Club overview `mine` / `club` routes | **Club → Overview** |
| Staff `market` Scout/Analyst job routes | **Staff → Market**, retain selected role and offer context |
| Staff `market` for all other jobs | **Staff → Market** |
| Search: Recruitment | **Scouting → Briefs** |
| Search: The numbers / profiles | **Scouting → The numbers** |
| Search: Looking back / signings record | **Scouting → Looking back** |
| Search: Transfers, My deals, My contracts, Transfer news | Corresponding **Transfers** views |
| Search: Finances / Sponsors | **Finances → Now** / **Finances → Deals** |
| Search: Youth academy | **Club → Academy** |
| Search: Staff market, Scout, or Analyst | **Staff → Market / selected profile**, retain the chosen role; hiring and replacement remain here |
| Existing cross-links to `mine?tab=money` from Staff/Club/other pages | **Finances → Now** |

All existing route ids that can be saved in browser history, notifications, mail, links, and search must be accepted and translated to these destinations during migration; old links must not land on an unrelated default tab.

## 10. Work order

1. **Finances first (phase 1).** Add the Finances header route and reuse Now, Books, Deals/Sponsors, debt, and allocation components. Redirect `mine?tab=money` and `mine?tab=sponsors`; remove Finances/Sponsors from Club. Preserve calculations and saved data.
2. **Scouting second.** Create the Scouting header route and bring together briefs, The numbers, Scouted, Shortlist, personal watches, assignments, scout/analyst profiles and track records, and Recruitment record. Link staff actions to Staff; leave hiring and replacement there. Add academy scouting status plus a single link to Club → Academy.
3. **Remove Recruitment and Looking back from Transfers with their screen moves.** Translate legacy routes to Scouting → Briefs and Scouting → Recruitment record.
4. **Update every navigation surface.** Header tabs/order, keyboard shortcuts, search, staff cross-links, mail/notification links, player-card entry points, and route history mapping.
5. **Separate view from work.** Refactor brief read as described above; add explicit Save brief and Assign scout actions; retain simulation-time progression only for active work.
6. **Check width and links.** Verify responsive header and route migration acceptance criteria below before closing the work.
7. **Update docs.** Keep `docs/scouting-context.md`, this plan, decisions, and changelog aligned with final behavior.

## 11. Acceptance criteria

- Header order is exactly **Home, Team, Squad, Scouting, Transfers, Season, Club, Finances, Staff**.
- All nine tabs fit at **1366×768** without overlap, clipping, or hiding a tab; narrower widths have a deliberate responsive treatment that keeps every destination reachable.
- Every route and deep link in the migration table opens the correct new destination and retains its player, brief, role, offer, or selected subview context where applicable.
- No broken internal links remain in search, mail, notifications, player cards, staff pages, Club/Finances cross-links, or browser back/forward history.
- Opening/viewing Scouting, Finances, a brief, The numbers, Looking back, or academy scouting status causes **no saved-data change** and does not assign/cancel/rotate/advance scouting.
- Saving brief criteria changes only the criteria. **Assign scout** is the explicit action that changes automatic assignments. Active assignments advance only through the existing simulation clock.
- Personal watch remains 10 elapsed days; manual follow remains scout-speed-based at 7/10/14 approximate days; automatic watch keeps current exposure/knowledge rules. Labels distinguish all three.
- Rival-offer alert copy accurately says human manager offers only; computer-club bid alerts are not claimed.
- Scout/analyst profiles, attributes, and track records appear in Scouting using existing profile components. Hiring, offers, and replacement remain in Staff; Scouting links there. Existing Staff routes and search results for Scout/Analyst remain in Staff.
- Academy scouting status in Scouting has no duplicate academy controls and links to Club → Academy.
- Existing save data and settings are preserved; route migration and read-only viewing do not rewrite scouting data or require a save migration.

## 12. Remaining decisions

1. For brief edits, should **Save brief** only store criteria and leave assignments untouched until **Assign scout**, or should the Assign action also save unsaved criteria in one step? Proposed default: Save brief first, with Assign scout clearly previewing/using the saved criteria.
2. Looking back is decided as **Recruitment record** in Scouting.
3. Automatic-watch knowledge label is decided as **Known**; assignment status is separately labeled **Automatic scout assignment · Watching**.

## 13. Existing references

- `docs/scouting-context.md` — in-game scouting behavior, state, source files, and implementation mismatches.
- `LAN Football Manager Full Project Plan – User Interface (v1).md` — current UI principles, search, back behavior, and one-screen target.
- `LAN Football Manager Full Project Plan – Club Finances (v1).md` — finance sections and allocation scope.
- `LAN Football Manager Full Project Plan – Scouting Clarity and Shortlist (v1).md` — scouting and shortlist behavior.
- `LAN Football Manager Full Project Plan – Youth Academy (v1).md` — academy boundaries and current academy structure.

