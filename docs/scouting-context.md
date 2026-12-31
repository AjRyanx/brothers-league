# In-game scouting context

This is the current behavior map for scouting and adjacent systems in Brothers League. It is based on the implementation in `packages/` and the existing Recruitment Clarity and Scouting Clarity plans. It is an inventory for the scouting-center redesign, not a redesign spec.

## What scouting currently means

There are four connected but distinct systems:

1. **The chief scout** judges outside players, watches a small number directly, contributes a verdict and player-fit assessment, and can produce recruitment names.
2. **The analyst** ranks players from match numbers and supplies a second opinion. He does not replace the scout’s direct knowledge.
3. **Personal watches and shortlist** are manager tools. Personal watches request a time-limited report; shortlist stars are persistent bookmarks with alerts.
4. **Academy scouting** is youth intake/recruitment managed through academy facilities and the Head of Youth. It is not the senior scout’s player-discovery pool.

## Current player discovery and knowledge

- The market/player search can show the broad population, including players outside the manager’s club. The full player search does not require the scout to have watched a player.
- A new league seeds some scout knowledge focused on weak team positions. This is preparation in the simulation, not a visible scouting assignment workflow.
- Outside transfer windows, recruitment brief calculations create broad candidate lists across the base formation’s positions. During windows, the three recruitment briefs supply the candidate lists.
- A list candidate has effectively had a look recorded. Scout observation also accumulates through manual scout follows, automatic brief watches, and personal watch history. The persistent `watched` counters and derived `weeksOn`/`habits`/`viewOn` logic determine what the manager knows.
- The Scouted transfer tab filters to players with direct scout exposure. Its description says it includes direct looks from matches and scouting lists.
- Players can be “heard of” without enough exposure to be recommended. Recruitment separates these names from the recommended five and explains empty briefs.

## Recruitment briefs

- The Recruitment tab has three briefs. Each can target a base-formation position, one of the three weakest positions, or any position in the base formation. Each can limit price, wage, age, and location (anywhere, not abroad, abroad).
- Brief positions come from the base formation. The default is the three weakest positions; incomplete briefs are filled from weak positions.
- A candidate must fit the requested position (or have sufficient learned position ability), satisfy age/location/affordability limits, and meet the scout’s system-fit check. Fit considers the role in the manager’s base formation, play style, and partnership with nearby players, with uncertainty from scout “System sense.”
- Recommendation eligibility is tied to knowledge stage, with a special later-potential exception for abroad briefs. The scout chooses up to five varied options, not just the top five by one score. A separate “heard of” list can contain up to ten less-observed candidates.
- Cards show staff verdict, price, wage, age, club/location, fit, one reason, one risk, and whether the player is known, being watched, followed, personally watched, or shortlisted.
- Brief results refresh after seven days unless the brief is unchanged and fresh. Asking for a brief also updates scouting automation; this is not a read-only query.
- Monday staff tips draw from the brief results and avoid recently tipped players and active offers. The morning flow also produces scouting reports and shortlist alerts.

## Scout follow list and automatic work

- Capacity is **three** combined slots for manual follows and automatic brief watches. Personal watches do not consume these slots.
- Manual “Let the scout follow him” actions and automatic picks share the same follow list. A player can be removed from either list. A player on the manager’s personal watch list is excluded from scout follow selection.
- Automatic selection rotates through the brief candidate lists, then broad position lists outside windows, and fills available capacity. Players that have already accumulated enough observation are skipped.
- Manual follow reports arrive when the scout has followed a player for the scout-specific sure interval: roughly 7 days for a strong scout, 10 for ordinary, 14 for weak. The follow is then removed by weekly automation after it has been reported.
- Automatic watch exposure is accumulated and persisted, and known players remain part of the scouting pool. The code’s automatic “known enough” threshold is based on three observation weeks; this differs from the manual follow report interval.
- Scout job quality is modeled through attributes including speed and system sense, and the staff screen shows staff attributes and track record.

## Personal watch and shortlist

- Personal watch: up to five players, from player cards or the brief. It can include unaffordable or unavailable players. At ten elapsed days, the slot is freed and a Scout message reports completion. This timer is fixed in current code.
- Shortlist: unlimited, private per manager, and independent of scouting slots. The star action is available on player cards and brief rows. The Transfers screen has a sortable Shortlist tab.
- Morning shortlist alerts cover price/wage changes, contracts ending within 30 days, and offers from another human manager. Current code checks offers held by other manager seats; computer-club bids are not integrated. Alerts are one-shot/stateful for contract expiry and rival offer presence.

## Staff, money, and academy connections

- Scout and analyst are separate staff posts with separate attributes, judgments, and track records. Hiring/replacing either is done through Staff and staff market flows.
- Scouting has a protected annual allocation inside the club staff budget. Scout and analyst wages are counted as committed scouting spending.
- Staff responsibilities can be handed between the manager and staff. The weekly Monday flow can ask for approval to follow suggested names or let the staff do it, depending on the configured handover.
- The academy has a separate Head of Youth, youth staff, academy facilities, region/area choices, youth intake, and youth movement. Its region setting is surfaced from the Recruitment helper as “Academy scouting region.” Don’t conflate this with senior-player scouting location filters.

## Where to find the implementation

| Area | Main files | What they own |
|---|---|---|
| Brief results and automatic scout selection | `packages/server/src/brief.ts` | Brief normalization, candidate filtering/ranking, rationale, brief-driven and broad automatic watches, fit/advice |
| Follows, personal watches, shortlist state | `packages/server/src/recruit.ts` | Three-slot follow actions, five personal watches, report timing, stars |
| Knowledge and staff judgment | `packages/server/src/staff.ts` | Scout/analyst estimates, confidence, exposure, verdicts, attributes |
| Persisted state | `packages/server/src/store.ts` | `briefs`, `watching`, `watched`, `looked`, `follows`, `userWatched`, `shortlisted`, alert snapshots, staff budgets |
| Time progression and alerts | `packages/server/src/jobs.ts`, `packages/server/src/game.ts` | Monday scout workflow, morning reports/alerts, brief calls, commands and persistence |
| Recruitment UI | `packages/client/src/screens/brief.tsx`, `recruit.tsx`, `transfers.tsx` | Brief controls, heard-of list, scout follow list, Scouted and Shortlist tabs |
| Staff / academy UI | `packages/client/src/screens/staff.tsx`, `packages/client/src/screens/new-game.tsx` | Staff posts and academy adjacency |
| Protocol | `packages/server/src/protocol.ts` | Brief, player-card, follow, market and command payloads |

## Current user-facing entry points

- **Transfers → Recruitment**: three configurable briefs and the scout follow list in its side panel.
- **Transfers → Scouted**: broad list of directly scouted players.
- **Transfers → Shortlist**: persistent starred players and sorting.
- **Player card**: follow scout, personal watch, and shortlist actions, plus scout/analyst judgment.
- **Staff → Scout / Analyst**: staff profile, attributes, and track record; staff market can replace them.
- **Club → Finances**: scouting allocation and committed cost.
- **Club → Academy**: youth-focused academy settings and activity.

## Important plan/code mismatches and open design questions

- The Scouting Clarity plan says three scout follow slots, while the older Recruitment Clarity v2 plan describes up to five watched at once. Implementation and current UI use three combined manual/automatic slots.
- The personal-watch plan describes about three days to “Watched” and around ten to “Known,” influenced by scout speed. Current personal-watch completion is a fixed ten elapsed days; the main scout exposure model uses separate observation counters and thresholds.
- Brief requests mutate scouting state and persist settings because they invoke automatic watch selection. A future center needs to distinguish commands that assign work from views that only inspect state.
- “Briefs always total three positions” is current behavior, even though the older plan’s table discusses four or five set briefs. Current brief UI and protocol constrain it to three.
- Rival-bid alerts currently cover other human managers’ offers, not computer clubs. The Scouting Clarity plan lists this as unfinished.
- Automatic discovery, manual scout follows, personal watches, and bookmarks overlap in player-card language but have different ownership, capacity, duration, and outcomes. A center should make those distinctions explicit.
- The code has no dedicated scouting-center concept or general assignment record. Current state is distributed across brief configuration, follow arrays, personal watch arrays/timestamps, exposure counters, and shortlist snapshots.

## Existing design references

- `LAN Football Manager Full Project Plan – Scouting Clarity and Shortlist (v1).md` — personal watch, automatic follow, broad discovery, briefs, shortlist, and known remaining work.
- `LAN Football Manager Full Project Plan – Recruitment Clarity (v2).md` — analyst/scout division of labor, fit, confidence, three-stage observation, and candidate recommendations.
- `docs/decisions.md` and `docs/changelog.md` — implementation decisions and milestone notes.

