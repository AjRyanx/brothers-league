# Changelog

## 0.1.3

- League menus now keep the current page visible while opening the next one. Menu data, fonts and portraits are prepared ahead of navigation.

## 0.1.2

- Fixed update popups not appearing when GitHub's hourly check limit for the home network ran out or when a release was still uploading.
- The app now checks for updates every 30 minutes as well as on startup, and still checks on demand under Game → Check for updates….
- Clicking Update now starts downloading straight away and shows progress in the Dock or taskbar.
- Installing a newer Mac or Windows installer over an older copy now updates the game files properly.

## 0.1.1

- Added dedicated Scouting and Finances destinations, with clearer access to scout, analyst, and academy scouting information.
- Kept your five-player Watch list separate from the scout’s own tracking, and added a persistent shortlist in Transfers.
- Improved transfer, loan, contract, and finance decisions, with clearer brief assessments and follow-up alerts.

## Unreleased

- Added `userWatched` field to `Settings` interface in `packages/server/src/store.ts` — tracks user's 5 personal watch slots independently from scout follows
- Added `watchPlayer` function in `packages/server/src/recruit.ts` — manages adding/removing players from user's 5-watch-slot list via `settings.userWatched`
- Updated `packages/client/src/screens/brief.tsx` — "Watch him" button now calls `call('watchPlayer', { player: m.id, on: true })` instead of `follow(m.id)`
- Added `'watchPlayer'` to `WRITES` set and added handler in `packages/server/src/game.ts`
- Created `LAN Football Manager Full Project Plan – Scouting Clarity and Shortlist (v1).md` — full plan document with milestones, goals, and per-milestone checks/tests
- Created `docs/decisions.md` — decision record following project conventions
- Created `docs/changelog.md` — changelog following project conventions

## Milestone A: User 5 Watch Slots vs Scout 3-Slot Engine
- userWatched field added to Settings, independent of follows/watching
- watchPlayer function manages user's 5-slot watch list
- "Watch him" button calls watchPlayer command
- followsOf filters out userWatched from scout follows
- No overlap between user slots and scout work

## Milestone B: Outside-Window Broad Discovery
- Scout's watched pool persists across saves/windows/seasons
- Scout roams all positions outside transfer windows, growing known-player pool
- Pool counts Watched + Known combined, no cap
- Retired/left players drop off automatically
- Scouted tab filter works (p.scouted based on habits = his || watched > 0)
- Day-one: new game starts with scout knowing small pool focused on weak positions

## Milestone C: Window Focus Logic
- Brief positions always total 3, even when some are unset
- Unset briefs filled by next weakest positions
- During windows: only Watched/Known men recommended
- "heard of" men shown separately from "not watched yet" with rationale
- Rationale provided when no names qualify for a brief position

## Milestone D: Shortlist (core implemented)
- `shortlisted` is saved per seat in Settings.
- `star` and `unstar` are handled by the server command and save immediately.
- Brief cards show the current star state and let the player toggle it.
- The Transfers screen has a sortable Shortlist tab with price, wage, club, assessment, and remove controls.
- Scout follow capacity is three. Automatic brief picks and manual scout follows share those three slots, and both can be cancelled from the scout list. Personal Watch remains a separate five-slot list.
- Morning alerts now cover price/wage changes, contracts ending within 30 days, and rival offers from other human managers. Computer-club bid alerts and focused alert tests remain.

## Milestone E: Remaining
- Computer-club bid alerts
- Focused alert/persistence tests, module rework + full project typecheck cleanup + final docs review
