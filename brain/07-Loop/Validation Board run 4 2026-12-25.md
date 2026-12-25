---
tags: [loop, validation]
updated: 2026-12-25
---
# Validation Board run 4 2026-12-25

H-1880 to H-1893 · `loop/board-2026-12-25-run4` at 944dfea9 (code and tests as at 0507c244), base dev 92c972e5 · **IN PROGRESS.** First pass, by reading only: H-1887 fails, H-1892 has one approval to clear up, the other twelve show no fault and wait for the runs.

Nothing was run here except the pre-check: no tests, build, types, lint, servers or browsers.

## Checks
- **Pre-check:** PASS, 0 fail, 0 warn. CHECK lines (consumer specs) looked at; no contradiction found in the live specs searched.
- **Author's results, relayed, output not opened here:** rules 153 passed, functions 225 passed and 1 skipped at 2ce40d51 (nothing in rules, functions or shared code changed since); unit 4826 of 4828 at a514f96e, both faults since fixed; the changed unit files 1269 of 1270 at 189e55e4, the last fixed in a2b635e7; types and lint 0 errors at 189e55e4.
- **L-007:** every new MUST ID has a test title naming it. Without one: FRND-060, TRADE-002, 035, 067, 096, 097; none is new in this run.
- **L-011:** failed for the privacy lines (H-1896).
- **L-014:** the replaced phone navigation words are left only in history, in struck text and in two old notes (see Notes).
- **V-010 to V-012:** no Firebase import added outside the adapters, no API key in the diff.

## Items (by reading)
| Item | So far | What is missing |
|---|---|---|
| H-1880, H-1881 | no fault found | runs, pictures |
| H-1882 | no fault found | runs, above all the emulator files with the real listeners |
| H-1883, H-1884 | no fault found | runs, pictures at 390 and 1440 |
| H-1885, H-1886 | no fault found | sizes in a browser; the own Deck page must look unchanged |
| **H-1887** | **FAIL** (H-1895) | the fix, then the runs |
| H-1888 | no fault found | `friends-two-user.emu.ts` test 3b measures it |
| H-1889, H-1890, H-1891 | no fault found | runs |
| H-1892 | code, rules and server sound; **approval of the privacy lines unclear** (H-1896) | runs, that answer |
| H-1893 | no fault found | widths, 200 % text, both themes, signed in and out |

## H-1892, looked at hardest
- **Hidden, no longer owned or never owned:** can't come out. The server keeps a pick only if that card and that printing are in the collection the friend may already see (`shared/friend-view.ts`, `buildFriendView`), so a crafted document gains nothing. Only `cardKey` and `printingId` are copied out.
- **Non-friend:** the friend edge is checked before any of the friend's data is read. Nobody but the owner can read the document.
- **At most 3:** in the rules and again on the server.
- **Deletion:** `deleteSocial` deletes the document; the tests cover it, a second delete too.
- **Privacy text:** the three changes match SYNC-174 (f) word for word and match what is shared.

## Shared parts, other screens
- Card search shell, collection tile and card search: the new inputs default to the old behaviour. The Collection and Wishlist pages have no changes.
- The own Decks and Deck pages now use shared parts taken out of them. The markup matches the old one and `deck-detail.spec.ts` is unchanged; that nothing looks different needs the runs and pictures.

## Failures
1. **H-1887 · spec-drift · FRND-074 (a), FRND AC 39 · H-1895 (builder).** Expected: a friend's empty Collection, Decks and Wishlist show the framed block "with a heading". Actual: the text is passed as `[message]`, so there is no `h2` and the block has no name: `friend-collection.ts:104`, `friend-decks.ts:65`, `friend-wishlist.ts:97`. No test asserts the heading there.
2. **H-1892 · provenance (L-011) · H-1896 (spec-writer, needs RJ's answer).** Expected: an approval that RJ's quoted words support. Actual: the H-1894 row says RJ approved the three privacy lines with "the friends stuff looks good"; SYNC-174 (f) and changelog 0.47 say they still need his approval, and SPEC-018 has those words as being on the design. The words don't mention privacy.

## Open until the runs are in
Main browser set, emulator files, speed tests, full unit suite and build at 0507c244; pictures of the real app at 390 and 1440, both themes.

**Not measured by a browser test, also after the runs (L-037):** SYNC AC 140 and 141 for the signed-out bar, the dark theme, and 200 % text at 390 and 360 (the tests use 320); the own Deck page before and after. Pictures or a hand check can cover these.

## Notes (cosmetic, no rows)
- RJ's H-1893 words are quoted in two ways: "i like in those screenshots" (board) and "also i do like in those screenshots" (specs).
- SYNC-192 (h) lets the web build go at any time; H-1894 wants it last because of the privacy page.
- [[Friends Page Build H-832]] and [[Brief H-830 Friends and Trades]] still describe Friends in the phone account menu, with no pointer to H-1893. [[API Contracts]] still says "the tab bar's fourth `li.tab-account`".
- Picker test "⋮ is missing only when the server refuses; a failed read keeps it" asserts only the refusal; the next test covers the rest.
- `trade-line-details.ts` names H-1884 for TRADE-021; it is H-1883.
- `friends-page.html` keeps its own tab links; the brief asked for one shared component.
- Two sentences are in no spec: "No cards with a printing" and "Your collection couldn't be read. Nothing was changed.".
- After the 20 s write limit the picker says it couldn't save, while the write may still land.

## Proposed ledger line
`Board run 4 (H-1880 to H-1893) | in progress | by reading: 1 FAIL (H-1887 spec-drift, H-1895), 1 provenance (H-1892, H-1896), 12 open for the runs`

## Proposed lesson
When a spec lists several states for one shared component ("with a heading"), grep every use of the component and check which input each passes; a block without its heading looks nearly right and has no accessible name.
