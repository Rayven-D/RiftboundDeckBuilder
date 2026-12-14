---
tags: [validation]
as_of: 2026-11-29
archived: true
archived_on: 2026-12-13
---
# Validation H-735 and H-690 (spec text only)

2026-11-29 · H-735 · PASS · spec text compared with the code and tests in `web/src/app`; no code changed
2026-11-29 · H-690 · PASS · KW-017, KW-038, KW-056 compared with `core/cards/keywords.ts` and `keywords.spec.ts`; no code changed

H-735 checks:
- OWN-113 (a) phone sheet at `max-width: 40rem`, step bar with "Previous" / "Next", aria-labels "Previous card" / "Next card", disabled at ends: `shared/deck-detail/deck-card-dialog.ts` and `.scss` (head steps hidden, `.step-bar` shown). PASS.
- OWN-113 (c) swipe thresholds 120 px, 25%, 0.5 px/ms: `SWIPE_CLOSE_PX`, `SWIPE_CLOSE_SHARE`, `SWIPE_CLOSE_VELOCITY` in `shared/card-sheet/card-sheet.ts`; body drag only at `scrollTop` 0 (`bodyDragMove`). PASS.
- OWN-113 (d), (e) Back closes and stays; link keeps the entry, Back reopens, Forward closes: `shared/dialog-history.ts` header and logic; reopen via `takeDialogReopen` in `deck-detail.ts` `afterBack` (desktop selects the card in the panel instead). PASS.
- OWN-084 / COLL-093 (e) top item kept: `shared/list-scroll.ts` anchor (first item at top, distance), 30 frames (`RESTORE_FRAMES`), wheel / touch / key stop it, used once and only on popstate. Keys: `data-entry` (Collection), `a.deck-tile` href (Decks), `data-card` (Deck detail). PASS.
- COLL-093 (e) "Collection dialog links nowhere today": no `routerLink` under `shared/collection` or `pages/collection`; reopen record is registered anyway (`card-dialog.ts:204`). PASS.
- [[Collection Components]] §6 (no Previous / Next on phones in the Collection dialog) and [[Decks Components]] §12 (step bar, 44 x 96 minimum): match `.step-bar` buttons (`min-width: 96px; min-height: 44px`, bar 56 px). PASS.
- Versions and pins: SPEC-005 0.25, SPEC-007 0.21 (`board` and `as_of` updated), Spec Index rows, SPEC-015 pins 0.25 and 0.21. Changelogs present. CRLF: all 7 files fully CRLF. PASS.
- RJ attribution: the RJ 2026-11-28 quotes ("card dialogs are part of the history stack", swipe, Back) are cited as RJ's; the layout details are cited as "as built". PASS.

H-690 checks (all five behaviours):
- Bad `keywordId` or non-ISO `asOf` is `incomplete`: `isComplete` and `indexGlossary`; `incomplete` wins over `unverified`; no usable `displayName` is dropped. Spec KW-017 matches; spec test 83 covers it. PASS.
- Duplicate counting: `keywordReport` seeds a row per duplicate id (count 0), adds once per card, `continue` skips no-definition and mismatch, `keyword-mixed-value` still runs. KW-038 (a) matches; test at `keywords.spec.ts:99-102`. PASS.
- `keyword-value-mismatch` on an `unverified` entry (`shown ?? hidden?.entry`; incomplete has `entry: null`). KW-038 (b) matches the code. The spec itself says no test covers it yet. PASS (see follow-up).
- Sort order: code, then `keywordId`, plain `<` comparison. KW-038 (c) matches. PASS.
- Invalid glossary is empty: `!Array.isArray(entries)` returns empty; non-object entries skipped. KW-056 matches; test at `keywords.spec.ts:107` covers `undefined`, `null`, `'oops'`, `{}`, `{ entries: 'x' }`, `{ entries: [null, 3, {}] }`. PASS.
- No over-claim: KW-017, KW-038, KW-056 and the changelog all say "as built (builder default), not RJ's decision". Version 0.2.3, `as_of`, Spec Index row and My Collection pin (0.2.3) agree. Summary block unchanged and valid. V-009: wikilinks used resolve.

Notes (no blocker):
- No test covers KW-038 (b) (mismatch on an `unverified` entry), and none pins the sort order; the spec says so for (b). Builder could add both.
- `core/cards/keywords.ts:2` header still says "SPEC-011 (0.2.2)".
- [[Wishlist]] line 33 still pins SPEC-005 v0.24 and SPEC-007 v0.20 (pin-only, text-only bumps; SPEC-015 was updated, Wishlist was not).
