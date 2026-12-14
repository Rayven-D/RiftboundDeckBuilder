---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-762 H-763 H-764 H-765

2026-12-01 · H-762 H-763 H-764 H-765 · PASS (one Accept clause not observable, see below) · checks run: `npm test` (137 files, 2087 tests pass, 0 NG0 / unhandled errors, L-002), `ng lint` clean, real-browser Playwright run (Chromium, signed-in look: Large test set seeded, collection `catalogVersion` blanked and `rift.dev.sample=large` so the import is not blocked as test data, Firebase blocked; throwaway spec, deleted afterwards) at 1440 and 390 · failures: none

Measured (px):
- H-762: Add / Replace radio rows 44 at 1440 (one-line hints) and 60 / 44 at 390 (hint wraps, still above 44). Back, Cancel, primary 44 in both modes at both widths. Replace confirmation Cancel and Replace 44 at 1440 and 390. Content `scrollHeight == clientHeight` (237 at 1440, 273 at 390): no new scrollbar.
- H-763: radios have `aria-label` "Add to your collection" / "Replace your collection" and `aria-describedby` pointing at the hint ids; the accessibility snapshot names the radios by the label only and the group stays "How to add them". Unit test names H-763.
- H-764: with the Replace confirmation open (2 dialogs), the primary behind it reads "Replace collection", `disabled=false`, no `aria-disabled`. After Replace the dialog closes and the snack bar shows. Unit tests cover Replace (no busy until confirmed) and cancelled Replace.
- H-765: 1440 review step with one left-out line: no content scrollbar. 390: toggling Add / Replace leaves Back, Cancel and the primary on the same rows (y 548 / 592 in both modes); the primary is full width on its own row.

NOT run / not observable: the "reads Saving… until the snack bar shows" clause of H-764 in the browser. The local write after Replace finishes before a frame paints (a MutationObserver saw only "Replace collection" and then the snack bar, even with the write slowed by a 1.5 s busy loop), so "Saving…" never reached the DOM. The state change is covered by the unit test only. Not a failure; a real Firestore push is not part of this path.

Other: the real signed-in Firebase session was not used (blocked); the dark and light themes and the 1024 / 768 widths were not measured (Accept names 1440 and 390 only).
