---
title: Note H-977 - Wishlist Add cards overlay (Add 1 / Remove 1)
status: ready (RJ's words below are decided; everything else is *default, proposed*)
board: H-977, H-976
source: "RJ 2026-12-09 (chat, via the orchestrator, H-970). [[Wishlist]] SPEC-016 WISH-021…028; [[My Collection]] COLL-016; [[Brief H-708 Wishlist]] §3.5; [[Design Direction]]"
date: 2026-12-09
tags: [ui, note, rj-requested, wishlist, accessibility]
---

# Note H-977: Wishlist Add cards overlay

**Scope:** the result grid of Add cards (`web/src/app/shared/wishlist/wishlist-add-dialog.ts` / `.scss`) and a minimum-count input on `app-count-badge` (`shared/collection/count-badge.ts`). Before: `screenshots/H-970/before-1440-wishlist-add.png`, `before-390-wishlist-add.png` (outlined Add under every card).

## RJ decided (verbatim, 2026-12-09)
"on wishlist adding, no need for a button under eaech card -> use an overlay with "Add 1" to your wishlist  We will allow the user to select multiple cards and multiple copies of the same card here too. There will be a count on the top right like collections to show how many of the cards the users wants to add. If there are no cards currently selected of that card name, show "Add 1" on the full card overlay. If there is at least one currently selected, half the overlay where the top is add 1 and bottom is remove 1". On saving: "Save on every tap".

## Gaps (all *default, proposed*)
1. **When it shows** (WISH-025). Touch / no hover (`(hover: none)`, every phone): ~~always visible~~; since SPEC-016 0.2.4 (RJ 2026-12-09: "Stay hidden until a card is tapped and just how I describe") hidden until the card is tapped, gone when it loses focus (details WISH-025). Desktop (`(hover: hover)`): on hover and on `:focus-within` of the result; hidden with `opacity: 0`, never `display: none` or `visibility: hidden`, so the buttons stay in the tab order and focus reveals them. The ×N badge is always visible, from ×1 (WISH-024), above the overlay (`z-index`, `pointer-events: none`). The card name stays under the art; the old "Want n" text badge and the Add button go.
2. **Look.** Scrim `--lock-scrim` (black 72 %) over the art, white label 600 weight with a 20 px `add` / `remove` icon. Split: a 1 px white-at-40 % divider at 50 %. Hover on a half: the scrim of that half goes to about 82 %. **Label placement:** in the single state put "Add 1" centred in the **top half** (about 25 % down), not mid-card, so the next tap after the split still lands on Add 1 and never on the divider. The whole card stays the hit area.
3. **Buttons and focus.** Two real `<button type="button">`s, DOM and Tab order: Add 1, then Remove 1, card by card in grid order. Names: "Add 1 `<card name>` to wishlist", "Remove 1 `<card name>` from wishlist" (contain the visible words, WCAG 2.5.3). No `aria-pressed`. Enter and Space are native. **Split (0 → 1):** the Add 1 element is the same node (not re-created, track by `cardKey`); only its height changes, so focus stays on it. **Merge (1 → 0):** Remove 1 leaves the DOM; move focus to that card's Add 1 at once (`focus()` before the next frame), never to the dialog or `body`. `touch-action: manipulation` on both, so fast repeat taps are taps, not zoom.
4. **Announcements** (WISH-027 wording, one existing polite `role="status"`): "`<name>`: `<n>` on your wishlist." / "`<name>` removed from your wishlist."; cleared then set, so equal taps re-announce. Rapid taps: only the latest count is spoken (coalesce about 300 ms). No toast, no Undo.
5. **Size and contrast.** Each half ≥ 44 px tall and as wide as the card. At 390 (two columns, card ≈ 167 × 233) a half is ≈ 116 px; the narrowest tile (9rem) still gives ≈ 100 px. White on the 72 % scrim over pure white art ≈ 9.3:1 (worst case), the same in light and dark because the scrim sits on the art, not the theme. Focus ring on a half: 3 px white outline inset 3 px (≈ 9:1 on the scrim), not the theme accent (light-theme `#0f766e` drops to ≈ 1.7:1 on the scrim over light art, under the 3:1 non-text minimum). Forced colours: `ButtonText` on `ButtonFace`, divider `CanvasText`.
6. **Limits and unreadable** (WISH-026, WISH-083). At 99 or a full wishlist the Add 1 half is `aria-disabled` (kept focusable), label at 60 % opacity, plus an `info` icon; the reason shows as a small help line on a **strip on the card's bottom edge** (`aria-describedby` from the half; hidden while the overlay shows; RJ confirmed this placement 2026-12-09, chat: "YEAH THOSE DEFAULTS LOK GOOD"; H-1056 (17); it was "under the card name" before), and a press announces it in the status. Remove 1 is never disabled by a limit. If the wishlist turns unreadable while the dialog is open, both halves go `aria-disabled` and one line at the top of the dialog reads "Your wishlist couldn't be read, so cards can't be added right now." (not repeated per card).
7. **Card details.** Not needed here: Add cards never opened details (before shots), the name is printed under the card, and details live on the Wishlist page. No long-press, no info button.
8. **Motion.** Desktop reveal: opacity over `--dur-fast` / `--ease-out`. Split and merge: instant layout, the new label fades in over `--dur-fast`; no height animation (the target must not move under the finger). Badge number changes with no bump. Reduced motion: all of it instant.

## Acceptance (builder tests; screenshots at 1440 and 390, light and dark)
1. No Add button under any result; each card has an overlay; the card name is still under the art.
2. 390: ~~"Add 1" visible on every card without touch~~ hidden until the card is tapped (SPEC-016 0.2.4 AC 31); 1440: hidden at rest, shown on hover and when Tab reaches the card.
3. Tap Add 1 on a 0 card: ×1 badge top right (middle right since SPEC-016 0.2.3, RJ 2026-12-09: "Put it on the middle right"), overlay splits Add 1 (top) / Remove 1 (bottom), focus still on Add 1, status "`<name>`: 1 on your wishlist.".
4. Tap Add 1 at the card centre twice: the second tap still adds (×2).
5. Remove 1 at ×1: badge gone, single Add 1, focus on that Add 1, status "`<name>` removed from your wishlist.".
6. Tab order: Add 1 then Remove 1 per card; Enter and Space each work; names match §3 exactly.
7. Each half ≥ 44 px tall at 390 (measured); label contrast ≥ 4.5:1 over a white card image in both themes; focus ring visible on both halves.
8. At 99: Add 1 `aria-disabled`, help line "You can want up to 99 copies." on the strip on the card's bottom edge (hidden while the overlay shows; RJ 2026-12-09, H-1056 (17)), press announces it; Remove 1 works.
9. Reduced motion: no fade or transition on reveal, split or merge.
10. Console clean; the badge never covers a button's label.
