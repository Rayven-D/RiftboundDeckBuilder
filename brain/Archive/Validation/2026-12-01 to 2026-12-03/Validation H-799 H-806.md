---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-799 H-806

2026-12-03 · H-799, H-806 · PASS · lint (clean); build (ok); unit 146 files / 2162 tests, 0 NG0 codes; e2e H-711 desktop 10 of 10 (--repeat-each=10, no console filter added); e2e deck-editor + motion 25 of 25; H-806 test fails 2 of 2 (1440, 375) with the `.deck-bar` argument removed, restored exactly afterwards · failures: none

- NOTE: the cause of H-799 is found only in part (the Chromium stall after the DOM update; why this page stalls is unknown, as the session log says). The fix waits in the test and skips a transition not ready after 1 s, so the real freeze is 1 s, not 4 s.
- NOTE: the "before H-801?" question on H-806 is still unchecked.
- NOTE: scratch files `G:\Projects\scratch_unit.txt` and `G:\Projects\dd.bak` (outside the repo) could not be removed by the validator.
