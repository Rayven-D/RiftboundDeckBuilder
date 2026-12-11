---
tags: [loop, validation]
---
# Validation H-1205 / H-1206

2026-12-11 · H-1205 · FAIL · lint, unit (212 files, 3318 tests, no NG0, no unhandled), L-001 pin scan, L-019 paren scan, L-003, L-011, real browser at 1440 and 390 · failures: L-011 rarity-own-line labelled RJ but not in his words (H-1208)
2026-12-11 · H-1206 · FAIL (test-gap only; behaviour correct) · same runs · failures: no test names AC 88 and none renders the rarity line (H-1207)

## Checks
- Lint: pass. Unit suite: pass, scanned for NG0 and "unhandled": none.
- Real browser (dev server, fixture sample from /styleguide over the bundled snapshot, signed-in cache seeded as the e2e does; Firebase blocked): at 1440 and 390 a base printing with rarity shows "OGN-001/298 · 1 copy" / "Origins (OGN) 001/298" / "Common"; no-printing entry shows no details lines; at 1440 a variant printing shows "OGN-030a/298 Alt Art · 1 copy" / "Origins (OGN) 030a/298" / "Showcase" (rarity). No `#`, no `·` in the details lines. The only console errors are `ERR_FAILED` from the blocked Google/Firebase hosts. Server stopped.
- L-001: Depends-on/pins of all live specs now cite SPEC-001 0.6.9 and SPEC-007 0.39.2 (Spec Index too). Leftovers are history, not pins (Shared Cards and Lock-in is superseded; blocked rows H-640, H-1031, H-1032 cite old SPEC-007 versions as "added in"). 
- L-019: no unbalanced Depends-on or pins line.
- Spec: COLL-004, COLL-103 (c), AC 32/34/88, Card Data Model AC 20 agree with the build. RJ's words are verbatim; the superseded asks (variant on its own line, copies on its own line) appear only in H-1205's Request as history, not in specs.
- L-011 failure: see H-1208. Note: Brief H-698 wireframe and Critique H-685 still show the old "· #007a" string (history).
- L-003 failure: see H-1207.
