---
archived: true
archived_on: 2026-12-13
---
# Validation H-724

2026-12-01 · H-724 · PASS · checks run: `npx ng lint` (clean); `npm run build` (OK); `npx ng test --watch=false` (128 files, 1941 tests pass); SPEC-003 AC 51 / SPEC-015 ACs 10, 11 mapped to named tests in `web/src/app/core/import/collection-import-places.spec.ts` (step lines and prefill, unlock line, atomic write, Cancel writes nothing, Card Inbox covers it so the step is skipped, Add lands in Card Inbox, COPY-063 re-key keeps the deck locked, Undo restores places, Undo asks in its own dialog without Back); strings checked in `removal-step.ts` (title, "more to remove", "(unlocks this deck)", "These decks will be unlocked", Use suggested, Replace collection / Undo import) and no "Not in a folder" left in the import files · failures: none.

Not checked in a browser (unit and dialog-level tests only). Builder choices (second dialog step, Undo without Back, test decks left out of the plan on Replace) noted, not failed.
