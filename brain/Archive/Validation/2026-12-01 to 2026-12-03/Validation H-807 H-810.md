---
tags: [loop, validation]
updated: 2026-12-03
archived: true
archived_on: 2026-12-13
---
# Validation H-807 H-810

2026-12-03 · H-807, H-810 · PASS · L-001, L-004, L-008 applied; diff vs Validation Checks V-009; CRLF check on 9 changed files (0 LF-only lines); code read of stalled-transition.ts and scoped-transition.ts · failures: none

- Versions: SPEC-005 0.32.4 to 0.32.5, SPEC-013 0.3.7, SPEC-015 0.2.4, SPEC-016 0.1.6; Spec Index, Current State, Home Page pins agree (L-001).
- Pins checked against current text (L-004); differences listed (Import deck button inside Add deck, Missing disclosure placement).
- Recorded behaviour matches code: STALLED_AFTER_MS = 1000, skipIfStalled after updateCallbackDone succeeds if not ready; section-bar click ends transition and redispatches click; elsewhere ignored. Cause of stall and headed Chrome/phones marked not established; H-811 holds RJ questions; no RJ decision claimed (L-008: 3 to 180 ms and about 4 s trace to code comment and session log).
- NOTE: Brief rule 9 says InvalidStateError/AbortError can still log "in dev builds"; the session log does not say dev builds only (minor).
