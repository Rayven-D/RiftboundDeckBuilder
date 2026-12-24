---
archived: true
archived_on: 2026-12-24
reason: older UI sweep
tags: [loop, ui-sweep]
date: 2026-12-11
commit: 5d0a635
---
# UI Sweep 2026-12-11 (scanner)

## Run
- Branch `loop/H-1102-scan-spike` at `5d0a635` (RJ asked for a sweep of the newly built scanner), served from `.claude/worktrees/ui-sweep` (detached at that sha).
- Area: Camera Card Scan (part of Collection): the Add menu's Scan cards, the scan screen, picker, search step, list and tray, torch and chime mute, errors, Done into the import review. Spec [[Camera Card Scan]] 0.2.7, [[Brief H-1229 Camera Scan]].
- Sizes 1440x900 and 390x844; both themes; reduced motion. Model: Opus. Camera: the e2e fake camera (`web/e2e/fake-camera.ts`).
- Servers: `ui-sweep-emulators` (Auth 9099, Firestore 8080, Functions 5001), `ui-sweep-web` on 4330.
- Accounts: A `a-px0pk@example.test` / `SweepApx0pk` / uid `cK352ozoVXLdIP3Blxt03ecnPEFM`; C `c-px0pk@example.test` / no username / uid `J7bjKsSttsdc3sH1tnRXJbOdQMdA`; signed out.

## Result
| Area | P1 | P2 | P3 | Note |
|---|---|---|---|---|
| Camera Card Scan | 2 | 5 | 16 | [[2026-12-11/Camera Card Scan]] |

## P1 findings
- Scan screen, 1440 and 390: a card left in the box is re-added every ~4 s (SCAN-028, AC 10): H-1249
- Scan screen, 390: the open tray overflows with long names; Chime, Add and Remove cut off: H-1250

## Patterns
- none across areas (one area swept)

## Could not test
- Sign-out from the scan screen (the account menu is not reachable there); the picker's "name didn't match" case, card data failure, failed write on review, offline after load, hidden page, ties, turned Battlefields, Show more; real sound, vibration and torch; swipe-down; forced colours; animation visuals (about 4 fps in the test browser).

## Board rows filed
- H-1249 to H-1255 (2 P1, 4 P2, 1 P3 polish row for #8 to #23)
