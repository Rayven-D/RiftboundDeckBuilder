---
tags: [loop, ui-sweep]
area: editor
date: 2026-12-13
commit: 97fa560
---
# UI Sweep 2026-12-13: editor

## Covered
- `/decks/new`, `/decks/:id/edit` (stored deck), `/decks/<bad id>/edit`, Import deck (Add deck menu at 1440, Add deck sheet and `?import=1` at 390), unsaved-changes guard.
- 1440×900 light; 390×844 light; 390 dark (edit page, Problems open; Add deck sheet) with reduced motion; signed out at 390 (`/decks/new`, `/decks/x/edit`) in a fresh context.
- About 45 elements, about 70 scenarios: add from results, row menu, card details (in deck and not), Problems toggle, rename (80-char name), Save new deck, guard from Back link / nav link / Discard (Keep editing, Escape, Discard changes), import paste → live summary → Continue → review (remove line, Legend and Chosen Champion questions, Save deck → snackbar), Continue on empty text, Escape to close, phone Add cards sheet (Add, Done).
- Probe: no horizontal overflow, no unnamed controls, no broken images, no console errors or warnings in the whole run.
- Test decks made during the run ("Sweep editor test deck…", "Ember Gambit 35") were deleted afterwards; A is back to its 3 decks.

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P2 | strings | `/decks/new` · 390 | Add cards sheet tray, total | Open Add cards, add 1 card | "1 card" (DECK-112 tray "52 cards", plural rule) | "1 cards" (`deck-editor.ts:354` builds `` `${total} cards` `` without a singular) | editor-new-390-add-sheet-added.jpg |
| 2 | P2 | a11y | `/decks/new`, `/decks/:id/edit` · 390 | Header Save button | Probe | ≥ 44 px tall on phone (checks.md, WCAG 2.5.5 house rule) | 62×40 px | editor-new-390-one-card.jpg |
| 3 | P3 | ux | `/decks/new` · 1440, 390 | Verdict line | Open a new, empty deck | UX judgement: a blank deck shouldn't greet the user with a red error | "Not legal in Standard today" in red + "5 problems" chip before any card is added (DECK-117 is silent on the empty draft) | editor-new-1440-default.jpg |
| 4 | P3 | layout | `/decks/new` · 1440 | Header / search column | Add the first card | No layout jump | "Add at least one card to save." disappears and the whole search column and deck panel move up ~25 px | editor-new-1440-one-card.jpg |
| 5 | P3 | ux | `/decks/:id/edit` · 1440, 390 | Problems list | Open Problems with 5+ items | One scroll per page | The list is its own scroll box (~192 px, `ul.problems`, no tabindex) inside the scrolling deck panel/page; last items are hidden behind a second scrollbar | editor-edit-390-dark.jpg, editor-new-1440-one-card.jpg |
| 6 | P3 | layout | `/decks/:id/edit` · 390 | Title h1 | 80-char deck name | Coverage: phone ellipsis (DECK-124 / H-788) | h1 wraps to 4 lines (~160 px) above the fold; the back link does ellipsize | editor-edit-390-dark.jpg |
| 7 | P3 | ux | Import · 1440, 390 | Review step | Paste a list with a line without a number (line 4), Continue | UX judgement: every dropped line is named on the review, where the user decides to save | Line 4 is only flagged on the paste step; the review lists only line 5 ("1 line is left out of the deck: line 5 …"), so line 4 silently vanishes | editor-import-1440-review-ready.jpg |
| 8 | P3 | style | Import review · 1440 | Rule check "Not checked" list | Scroll to Rule check | Same list style as "Rules not met" | Wider indent and larger gaps between items (the "Show cards" buttons push the rows apart) | editor-import-1440-review-bottom.jpg |
| 9 | P3 | ux | `/decks` · 1440 | Deck tile source line | Build a deck in the editor, Save, open Decks | UX judgement: a deck built by hand isn't "Imported" | Tile says "Imported" (`sourceLineParts` fallback for `kind: 'user'`, OWN-003) | editor-import-1440-after-save.jpg |

## Copy
| # | Where (route, element, viewport) | Current text (exact) | Proposed (shorter wording or Remove) | Audit ref |
|---|---|---|---|---|
| I1 | `/decks/new` header under Save (1440, right-aligned, 1 line) and under the title (390) | "Add at least one card to save." | Remove (Save is disabled; pressing it already moves focus to search / opens Add cards) | I1 confirmed |
| I2 | Editor header after a change · 1440 | "Unsaved changes" (390 already shows "Unsaved") | "Unsaved" | I2 confirmed |
| EDIT-C1 | Editor deck panel, every empty zone · 1440 and 390 | "No cards yet" (6× on a new deck, once per zone) | Remove; the zone's "0" / "0 / 40" chip already says it | I3 (part) |
| EDIT-C2 | `/decks/new` · 390 only: empty-state card (258 px tall) shown at the same time as I1 and the six "No cards yet" | "Start with a Legend or any card." | Remove (three empty messages on one screen); if one stays, keep this one and drop EDIT-C1 on phone | I3 (part) |
| I3 | Leave dialog title · both | "Discard your changes to New deck?" (title only, no body; fine) | "Discard changes?" | I3 confirmed |
| I6 | Import dialog lede · 1440 1 line, 390 2 lines | "Paste a deck list, or upload a file. Section labels like "Main Deck:" are kept." | "Paste a deck list or upload a file." | I6 confirmed |
| EDIT-C3 | Import "Card list" hint under the box · 1440 2 lines, 390 3 lines | "One card per line with its number: "3x Lightning Rush", "Lightning Rush x3". A set code is optional: "3 Lightning Rush VEN 156/166"." | Remove (the placeholder already shows the format), or "One card per line: 3x Card name" | new |
| EDIT-C4 | Import Upload file hint · both | "CSV, Excel (.xlsx) or text. Rows use the same rule." | "CSV, .xlsx or text." | new |
| EDIT-C5 | Import format line (after paste) · 390 2 lines + "Change" on its own line | "Read as Section list: found section label Main Deck on line 1." | "Read as Section list." (the reason can sit in the Change menu) | I6 said keep; corrected: keep the line, cut the reason |
| EDIT-C6 | Import, Continue pressed with empty box · both | "Add at least one line with a number and a card name first." | "Add a card line first." | new |
| I10 | Import live summary, line error · both | "Line 4: Start the line with a number, like "1 Card name" or "1x Card name". Ashen Hauler 21" (repeats EDIT-C3) | "Line 4: needs a number. Ashen Hauler 21" | I10 confirmed |
| I7 | Import review · both | "Remove a line here, or go Back and fix it in the list." / "This list has no Legend. Pick one, or leave it empty." / "Pick the deck's Chosen Champion." / "1 line is left out of the deck: line 5 (4 Totally Fake Card). It will be listed on the deck's page." / "Where the list comes from, e.g. a player or a site." / "An http or https address. It opens only when you click it." | as the audit: Remove / "No Legend. Pick one." / "Pick the Chosen Champion." / "1 line left out: line 5 (Totally Fake Card)." / Remove / Remove. Review is 1,016 px tall at 1440 and 1,288 px at 390 (1.9 screens) for a 6-line list | I7 confirmed |
| EDIT-C7 | Import review, "Rule check" block · 1440 ~350 px, 390 ~500 px | Verdict + "1 unresolved card not checked" + "Rules not met" (5 bullets) + "Not checked" (3 bullets) always open | Show the verdict and a closed "Problems" toggle, as the editor does | new |
| EDIT-C8 | Editor Problems list and import "Rules not met" · both | "A deck needs exactly 1 Legend; this deck has 0." / "The main deck must have exactly 40 cards including the Chosen Champion; it has 1 (-39)." / "A deck needs exactly 1 Chosen Champion; this deck has 0." / "The rune deck must have exactly 12 runes; it has 0." / "A deck needs exactly 3 battlefields; this deck has 0." | "Legend: 0 of 1" / "Main Deck: 1 of 40" / "Chosen Champion: 0 of 1" / "Runes: 0 of 12" / "Battlefields: 0 of 3" (the zone chips already show the same counts). Wording is SPEC-002 LEGAL-003 etc., so a spec change | new |
| EDIT-C9 | Editor Problems and import "Not checked" · both | "There is no Legend with domain data, so the deck's domains can't be checked." / "Missing Signature data for 2 cards" / "Set status unknown for 3 cards" | "Domains not checked: no Legend." / "Signature not checked (2 cards)" / "Set not checked (3 cards)" | new (pattern 7) |
| EDIT-C10 | Editor result tile · 1440 | "Own 6" + chip "0 in deck" on every result; an added card shows "×1" badge + "In deck" ribbon + chip "1 in deck" | Hide the "in deck" chip at 0; consider dropping it entirely (badge and ribbon already say it). DECK-125 wording | new |
| EDIT-C11 | `/decks/:id/edit` top · 1440 | Deck name 3 times: breadcrumb "Edit Sweep editor test deck…", back link "Sweep editor test deck…", h1 | Breadcrumb last crumb "Edit"; or back link "Deck" | new (pattern 8) |
| EDIT-C12 | Save snackbar (editor and import) · 1440 | "Deck saved. 8 copies moved in from Card Inbox." + View deck + Undo | "Deck saved." + Undo (COPY-035 wording, spec change) | pattern 6 / C21 |
| I11 | Card details from a result not in the deck · 1440 | Heading "In this deck" then "Not in this deck yet." | Remove the sentence (the Add to … buttons follow) | I11 confirmed |
| S4 | `/decks/new` and `/decks/x/edit` signed out · 390 | "Sign in or create an account to start keeping track of your collections and decks" (no full stop) | "Sign in to track your collection and decks." | S4 confirmed |
| E8 | `/decks/<bad id>/edit` · 390 | "This deck isn't in your decks" + "It may have been deleted on another device." | "Deck not found." and remove the second line | E8 confirmed |
| D8 | `/decks` Add deck sheet · 390 | "Build it card by card" / "Paste or upload a deck list" | Remove | D8 confirmed |

## Inventory additions
- Editor · Problems list · also lists "not checked" reasons in muted text after the rules; is a nested scroll box (~192 px) · long list, keyboard scroll, phone.
- Import dialog · Continue with empty text · stays enabled and shows "Add at least one line with a number and a card name first." (Coverage says "disabled with empty text": correct it).
- Import review · answering the Legend question can raise a new "Pick the deck's Chosen Champion." question (select with "Leave empty") · status count stays "1 question to answer".
- Import review · Legend / Chosen Champion select options end with "Leave empty".
- Save notices · "Deck saved. <n> copies moved in from Card Inbox." with Undo (editor) and with View deck + Undo (import) · COPY-035.
- Signed-out gate · `/decks/:id/edit` h1 "Edit cards"; not-found page title "Edit cards | Rift Builder".
- Phone Add cards sheet · Filters and Sort as icon buttons beside the search.
- Deck tile · source line "Imported" also on decks built in the editor.

## Could not test
- Save errors (200-deck limit, too large, storage full, sign in again), conflict dialog (two tabs), locked deck `/edit`, deleted-elsewhere: need special data or a second tab session; kept proportionate for the copy focus.
- Offline / card data missing banner, loading skeleton, file upload (.csv/.xlsx), tablet tabs (not in this run's sizes).
- Read-only newer-schema deck: no such deck in the test data.

## Good
- Leave guard: opens on Back link, nav link and Discard; focus lands on "Keep editing"; Escape keeps editing and returns focus to the back link; no question after Save.
- Import review moves focus to the "Check the deck" heading; Escape closes the dialog at once and focus returns to Add deck.
- Live summary on paste is immediate and counts per section are clear.
- No console errors or warnings across the whole run; no horizontal scroll at 390.
- Phone layout: sticky Add cards / Discard bar and the 3-across Add sheet with ≥ 44 px Add buttons work well.
