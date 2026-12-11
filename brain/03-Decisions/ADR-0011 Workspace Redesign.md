---
tags: [adr, ui, design]
status: accepted
date: 2026-12-04
supersedes_part_of: "[[Design Direction]] (Direction A's header tabs, account control top right, 4 / 6 / 8 px corners, accent left-edge bars); [[ADR-0006 Two Imports - Collection and Decks]] (account control in the header, desktop only)"
board: H-820, H-827
---
# ADR-0011: Workspace Redesign (Redesign B)

## Context
RJ (2026-12-04, chat): "let's do another UI refactor, to look like a professional enterprise application with smooth
animations, ease out transitions, and overall a better experience for the user. Run 3 different UI builders and give me
their thoughts and redesign outcomes and I'll choose one and we'll keep going from there until we come up with a design
that works."

Three directions were built on separate branches the same day: A "Crisp product tool"
(`claude/redesign-a-crisp-9df92e`), B "Enterprise workspace" (`claude/redesign-b-workspace-e9224f`) and C "Premium
polished" (`claude/redesign-c-premium-a542fa`). Each has a note in `brain/04-UI/` on its own branch; only B's note
lands on `dev`.

## Options
- **A, Crisp product tool:** graphite, hairlines, ink primary buttons, teal for state only, quiet 120 / 180 ms motion.
- **B, Enterprise workspace:** left sidebar for navigation, breadcrumb top bar, ruled page header bands, side panels.
- **C, Premium polished:** frosted glass, soft depth, pill shapes, Instrument Sans, choreographed motion.
- Mixes of the above (what RJ chose).

## Decision
RJ's words (2026-12-04, chat, in order):
1. "on desktop, i like the side panel for navigation and the breadcrumbs. but i like the "roundness" of the 3rd. I'm
   not the biggest fan of the left big boarder, keep it uniform like 1/3"
2. "let's make it not so fully round, but between what's already on the search/dropdown and the signin buttons"
3. "it looks good. let's move the sign in on the desktop to the bottom of the left nav drawer, as well as the toggle
   for light/dark mode"
4. "just keep the Collapse to a simple icon button. switch the rows for signin and the collapse/theme toggle."
5. "run the UI-builder and validator to check for any mishaps and improve movement" and "let's also run an audit
   through mobile as well"
6. "do all 4 of those before i merge the pr" (validate again, record the design in the brain and specs, file the
   open items on the board).

So: **Redesign B**, with option C's rounder shapes held to one middle control corner, uniform 1 px borders (no thick
left-edge accent bars), and on desktop the Sign in / account control and the theme toggle at the foot of the sidebar,
Sign in above a row of icon buttons (theme, Collapse). Phones keep the bottom tab bar and its function.

The values the builder and ui-engineer chose are *default, proposed* and recorded in
[[Redesign Option B 2026-12-04]] and [[Design Direction]] "Workspace redesign": the 10 px control radius (7 px nested,
14 px panels, 20 px dialogs), the graphite surface tokens, headline weight 700, the auto-rail below 1280 px, the opaque
desktop top bar, the Wishlist tile minimum at 1440, and the round-6 motion rules.

## Consequences
- The specs that placed the account menu "top right" in the header now say the foot of the sidebar on desktop
  (spec-writer pass, H-821).
- The 2026-11-23 corner sizes and the accent left-edge bars in [[Design Direction]] are superseded.
- Four audit findings need RJ or spec-writer first and are on the board: RP-05 phone notice over the header (conflicts
  with H-671), RB-14 filled active nav icons (RJ 2026-12-06, "Those 3 open are good on those": all nav icons outlined, WISH-002 0.1.15), RP-04 "Search cards" wording on phones (same answer: "Search cards" at 40rem and below, SEARCH-010 0.4.8), RP-08 the 10 px gutter strip in
  narrow desktop windows.
- Not yet seen: the signed-in account menu in the sidebar, Safari, Firefox and a real phone keyboard (board rows).
- **Accepted by RJ (2026-12-06):** "All defaults good", confirmed by selecting "Accept ADR-0011" (H-827). The build is on
  `dev` (merged 2026-12-04, PR #172).
