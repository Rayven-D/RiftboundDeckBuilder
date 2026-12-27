---
archived: true
archived_on: 2026-12-24
reason: older UI sweep
tags: [loop, ui-sweep]
area: Camera Card Scan
date: 2026-12-12
commit: a068b11
---
# UI Sweep 2026-12-12: Camera Card Scan

**Release view:** findings 1 and 2 should block the release (the list counts cards the player did not add). Nothing else here should.

## Covered
- Routes: `/collection` (Add menu, Scan cards, camera menu, picker, search step, Change printing, list, discard question, import review), `/changelog`, `/privacy`. Signed in as A; C was not used. A's collection now holds 2 copies (one commit, left in place).
- Sizes and themes: 1440x900 and 390x844 light and dark; 320x640 (Add another, camera menu); 390 reduced motion; 390 forced colours; 844x390 landscape (one look).
- Camera: the switches of `web/e2e/fake-camera.ts`, rebuilt as an init script. Where a finding is about counting, the card was **fixed in the video stream** (it does not follow the guide box, as on a real phone) and the **reader was the unmodified one**, unless the row says otherwise.
- About 45 elements, about 170 scenarios. The browser painted at full speed this time (about 240 frames a second).
- Screenshots: `.claude/screenshots/ui-sweep-2026-12-12/ccs-*.jpg`.

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | **P1, blocks** | broken | /collection scan · 390 mostly, also 1440 | Same-card rule | Open Scan cards, open the list tray, show `OGN • 247/298` (Daughter of the Void), leave the card still for 15 to 18 s | One copy; a card left in view is not counted again (SCAN-028, AC 10) | The card is counted again with a new chime, up to x5, and sometimes a **wrong card** is added. Still-card runs that went wrong: list open 7 of 8; tray showing "Your earlier scan list" 5 of 11; list closed 2 of 17; 1440 1 of 5. Wrong cards added: OGN-147, OGN-161 (twice), OGN-205. The reader's text was logged in three runs: almost every read was right ("OGN 247/298", confidence 93 to 94), but a few were garbage with confidence 0 ("DGNIR47/20", "DGNIP61/298"). `scan-decider.ts` `handle()` treats one such read as "another code", which ends the same-card rule, so the next good read counts the card again; repeated garbage locked OGN-161. The e2e check only holds the card with the list closed | 390-list-open-held-15s |
| 2 | **P1, blocks** | broken | /collection scan · 390 | Remove, Undo, Start over with the list open | Scan a card and leave it in view; open the list; press Remove on its row | The row goes and stays gone; the card in view is not counted again (SCAN-028, SCAN-060, SCAN-061) | The card comes back by itself with chime and buzz: 6 of 6, four of them within 0.2 to 0.4 s, the other two (removed during the countdown, already at x2) as soon as the countdown ended. With every read graded at confidence 90, the same happens when the player removes **another** row (the card in view goes up by one, 3 of 3), on Undo (2 of 5) and on Start over (2 of 3). The open tray changes height, so the guide box changes size; the 1.5 s hold for that is only set by the tray toggle (`toggleList()`), not by these actions. 1440 is fine: the side panel does not move the guide | 390-start-over-readded, 390-removed-notice |
| 3 | P2 | a11y | /collection scan · 390 and 1440 | Focus after the camera restarts | (a) Focus Torch, hide the page, show it. (b) On a camera or reader error press Try again | Focus stays on the control or moves to a sensible place inside the view (SCAN-092; SCAN-028 does this for Add another) | Focus falls to the page body, because the focused button is removed during the warm-up. Tab and Escape still work from there | none |
| 4 | P3 | ux | /collection scan · 390 | Status after Skip, "The name didn't match" picker | Code of one card with the name of another, read unsurely; press Skip; leave the card | A status that fits: nothing was added | The list is empty but the pill says "Already added. Show the next card." (there is rightly no Add another). Spec gap: SCAN-053 gives no text for this | none |
| 5 | P3 | ux | /collection scan · 390 | Picker after Skip, name-only card | Show a card with a name and no code; Skip; leave the card in view | UX judgement: a skipped card is not asked about again while it stays | The sheet opens again with its sound about every 5.7 s (6 times in 30 s). The case in #4 does stay quiet, so the two kinds of Skip behave differently | 390-after-skip |
| 6 | P3 | ux | /collection scan · 390 | Open tray, empty list | Open the tray with no cards | One empty message (SCAN-060; earlier #13, fixed on desktop) | "No cards yet. Hold a card in the box." shows twice, in the tray head and under it | 390-removed-notice |
| 7 | P3 | layout | /collection scan · 320 | 99-copies message; rows | Reach 99 with the card in view, at 320 wide | The message covers no control; the printing can be told from the row | The three-line pill overlaps the bottom 5 px of Close; the row shows "Jinx, D..." and "OGN-03...", so the code is unreadable. At 390 long variants are cut too ("OGN-301*/298 Over...") | 320-add-another-99, 390-dark-scan |
| 8 | P3 | a11y | /collection scan · 390 and 1440 | Undo after Remove | Remove a row, press Undo | UX judgement: the result is announced, as Remove is | The row comes back but the status region keeps the earlier message | none |
| 9 | P3 | a11y | /collection scan · 390 and 1440 | Error message focus | Open Scan cards with the camera already blocked, with no camera, or with the reader files blocked | Focus is on the error message (the e2e check for SCAN-073 expects it; it works for slower errors) | When the error comes at once, focus ends on the title "Scan cards". The error is still announced | 390-error-NotAllowedError |
| 10 | P3 | style | /collection scan · 390 | "Back" and "Back to printings" | Picker or Change printing, None of these | Arrow and text on one line | The arrow sits a few px above the text | 390-change-search |
| 11 | P3 | ux | /collection scan · 844x390 | Guide box, phone held sideways | Turn the phone | UX judgement (portrait is the intended use, RJ Q3) | The guide is 87x121 px, too small to aim with, and nothing suggests turning the phone back | 844-landscape |

## The 23 findings of 2026-12-11
| # | Fixed? | What was seen |
|---|---|---|
| 1 | **No, only in part** | Fixed for most positions with the list closed; still happens with the list open (new #1) |
| 2 | Yes | 390: no sideways scroll, long names end in "...", Chime, Add and Remove on screen |
| 3 | Yes | Fresh account A: "Added 2 copies of 2 cards." with Undo first; the COPY-094 line came after it went |
| 4 | Yes | Pill and hint are white over the dimmed area |
| 5 | Yes | "Back to printings" and "Back" |
| 6 | Yes | 44 px tall |
| 7 | Yes | Name-only, Skip, empty table, then `SFD • 203`: the partial-code reason showed (1 run) |
| 8 | Yes | The view fills the full width |
| 9 | Yes | Names and codes wrap in the panel |
| 10 | Yes | 420 px wide, two lines |
| 11 | Yes | "1 result" |
| 12 | Yes | "No cards yet. Hold a card in the box. Show list." |
| 13 | Yes at 1440 | The phone has the same repeat (new #6) |
| 14 | Yes | "Other printings" |
| 15 | Yes | 20 px icon, own Clear search, same height when the body swaps; the dialog still grows when results load |
| 16 | Yes | Undo notice, 10 s. But see new #2 |
| 17 | Yes | One still arc, no extra tick |
| 18 | Yes | The waiting line is announced |
| 19 | Yes | The reason is in a status region |
| 20 | Yes | Ends "0.1 s", then "Looking for a card" |
| 21 | Yes | "No cards yet" under an error |
| 22 | Yes | No console warnings while scanning |
| 23 | Yes | Sign-out in a second tab closed the scan view, stopped the camera and cleared the list |

## Inventory additions
- Scan screen · top bar · Choose camera: absent with one rear camera; menu of radio items, check mark, Arrow and End keys, Escape, press outside; names ("Camera 0", iPhone labels as given, "Camera 1" to "Camera 3" without labels); remembered, gone, broken and denied; failed switch message (6 s); no reads while open
- Scan screen · start: labels known (one camera opened), no autofocus (one silent switch), Triple label, ultra-wide; 25 cm hint against the Tap to focus hint
- Scan screen · Add another: press, double tap, Enter and Space, 99, after Remove, after Change printing, after Skip, 2 s stay, focus to the title when it goes; 320 wide
- Scan screen · card held still for 15 s or more: list closed, list open (1, 2 and 4 rows), earlier-list line showing, 1440
- Scan screen · card in view while the open tray changes height: Remove, Remove another row, Undo, Start over
- Scan screen · page hidden and shown, `pagehide` and `pageshow`: scanning, camera menu, picker, search step, Change printing, discard question, import review, after Close, during the permission prompt
- Torch · works, ignored, stuck, not reported; with tap to focus; off after a restart
- Notice over the scanner · Removed ... Undo; a notice already open when the scanner opens

## Could not test
- Real phones: real print, glare, hand movement, a real torch, sound and vibration. How often the reader returns garbage on real cards is unknown, so #1 may be rarer or more common there.
- Card data failure (SCAN-074): no separate card data request was seen to block. A failed write on the review step: an offline commit succeeds locally.
- Real tab switching and the back/forward cache: the events were sent by script.
- Change printing sheet swipe-down, long-press tooltips, a screen reader. iPhone behaviour was only checked through its camera names.
- Restarting the camera with a card in view (hide and show, review and Back, another camera): no double count in 12 runs with the card fixed in the stream (every read graded at confidence 90). Earlier single double counts happened only when the fake card followed the guide box, so they are not filed.

## Good
- Hiding the page stops the camera every time and brings back the same one with the list, picker, typed search and menu kept, with no sound or error; nothing opens during the review or after Close.
- Choose camera is clear and quiet: one restart, the list kept, one plain sentence when a camera does not open, and never two cameras on at once.
- Add another does what it says: one copy a press, two on a double tap, no pause, nothing added by itself in the plain layout, and focus is looked after.
- Undo brings back only its own row with its count, and notices sit below the status row and off the desktop list.
- `/changelog` (0.0.5, December 12, 2026, all five lines as in LOG-057) and `/privacy` (Last updated 2026-12-12, "Your camera", and the chime and camera sentences) are right at both sizes and in both themes.
