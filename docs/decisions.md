# Decisions

All clarifications gathered; agreed spec presented and user approved plan-then-build.

- Scout auto capacity = 3 simultaneous (not 5, not shared pool).
- Shortlist: "Star + tab, no notes", alerts on (price/wage change, contract running out, rival bid).
- Plan doc to mirror `LAN Football Manager Full Project Plan – Recruitment Clarity (v2).md`: `# <Title>`, `Status: **…** (date), not judged yet.`, `As built: …` paragraph, numbered sections with tables, `## 1. In one line`, `## 2. The brief` (table Brief | What the scout looks for), `## 8. Building it` (Step | What | You can try), `## 9. Checks` bullets, `## 10. Still to settle` (Question | Proposal).
- Milestone A: five personal watch slots and three scout follow slots are separate; player cards and briefs can add/remove personal watches, which release with a Scout message after ten days.
- Milestone B: new saves seed weak-position scout knowledge; outside-window discovery rotates across formation positions, and personal-watch players are excluded from scout auto-picks.
- Milestone C: briefs always contain three positions, recommend only observed players (with the planned abroad-talent exception), and label unobserved names separately with empty-result rationale.
- Milestone D: star/unstar works on player cards and briefs; shortlist persists and has a sortable Transfers tab. Morning price/wage, 30-day contract, and rival human-offer alerts are implemented. Computer-club bid alerts remain.
- Milestone E: add focused alert/persistence tests and finish full-project check cleanup.
