---
title: Brief H-1229 - Scan cards (camera scan screen)
status: ready (RJ's words below are decided; everything else is *default, proposed*)
board: H-1229
source: "[[Camera Card Scan]] SPEC-020 0.6.0; [[Collection Import]] IMP-084; [[My Collection]] COLL-131 to COLL-134; [[Card Search and Filters]] SEARCH-065; [[Design Direction]]; [[Dialog Conventions]]; spike `spikes/card-scan/public/` (looked at, 390 x 844, 2026-12-11)"
date: 2026-12-11
tags: [ui, brief, rj-requested, mobile, camera]
---

# Brief H-1229: Scan cards

**Build from this brief and SPEC-020 together. The spec wins on behaviour; this brief decides how it looks and reads.** The spike is a test page: keep its behaviour, not its look (no orange crop boxes, no stacked page sections, no text buttons for torch).

## RJ decided (verbatim, 2026-12-11)
- "still allow the user to see the card it canned, select a possibility, keep the scan vibration, but also make a small chime once scanned"
- "No need for any settings or any of the testing settings"
- "For the small controls, limit it to an icon that makes sense like a flash symbol for light and a sound symbol for the chime"
- "Also add a loading screen for the scanner or just a circle spinner from the material library were using ... While the OCR, camera and everything is warming up, show a loading screen for it"

Everything else below is *default, proposed* (ui-engineer).

## 0. Principles
1. **The camera is the screen.** Chrome sits at the edges, on scrims, and never inside the guide box.
2. **Camera chrome is always dark** (white on black scrims) in both themes, like a camera app; the **tray, the picker and dialogs follow the app theme** (normal surface tokens). This keeps on-video contrast predictable over any table.
3. **One glance per card.** After a lock the eye goes from the card in the box to a strip right under it: name first, biggest.
4. **Nothing new where the app has a part:** dialog, sheet, confirm, card art, meta chip, list maths and strings are reused (section 10).

## 1. Layout

### 1.1 Phone, 390 x 844 (primary; portrait, rear camera, one hand). Also every width below 64rem, and any portrait window.
Values for a notched phone (safe top 47, bottom 34). In a desktop browser at 390 the safe areas are 0.

```
 y   0 ┌──────────────────────────────┐  video fills the view (object-fit: cover, never mirrored)
       │░░░░░░ status bar (safe) ░░░░░│  top scrim: gradient --scan-scrim -> transparent
 y  47 │ (×)  Scan cards     (Tor)(Chi) │  top bar 56: Close left, title, Torch + Chime right
 y 103 │      ( Looking for a card )  │  status pill, centred, 8 below the bar
       │┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐ │
       │  ╭────────────────────────╮  │  guide box 5:7, centred in the free band,
       │  │                        │  │  464 x 331 (55 % of 844); outside dimmed --scan-dim
       │  │        (live video)    │  │
       │  │                        │  │
       │  ╰────────────────────────╯  │
       │  Hold one card upright in the│  bottom slot (64): the hint, or the lock strip (§3)
       │  box, about 20 to 30 cm ...  │
 y 746 ├──────────────────────────────┤  tray, collapsed: 64 + safe bottom, top corners 20
       │ ˄ 3 copies of 2 cards [Add 3 copies]│
 y 844 └──────────────────────────────┘
```

- **Top bar** (56 tall, starts at `env(safe-area-inset-top)`, side insets `max(12px, env(safe-area-inset-left/right))`): **Close** (×, 48 x 48 round), then the visible title **Scan cards** (`h2`, 17 px, weight 600, white, `--font-sans`; it names the view); at the right **Torch** (only when the track has `torch`) then **Chime**, 48 x 48 each, 8 apart. Torch is the outer-left of the pair so Chime never moves when Torch is absent.
- **Status pill:** centred, top = bar bottom + `--space-2`; min-height 32, padding 6 / 14, `--radius-pill`, background `--scan-scrim`, 14 px weight 600 white, `font-variant-numeric: tabular-nums` so "Next card in 3.2 s" does not jitter. One line; ellipsis never needed with the spec's strings at 320.
- **Guide box:** 5 : 7, 3 px white stroke, corner radius 4.5 % of its width (card corners), a 2 px `--scan-halo` ring outside the stroke (`box-shadow: 0 0 0 2px`), and everything outside it dimmed by `--scan-dim`. **Size rule:** height = min(55 % of the view height, the free band minus 2 x `--space-3`), where the free band runs from the status pill's bottom to the bottom slot's top. Centred in that band. At 390 x 844 the rule gives the full 55 % (464 x 331, top about 175, bottom about 639), within 16 px of the view centre, so AC 21 holds. The recognition crops must be computed from this box mapped into the stream's pixels (object-fit: cover crops the stream; account for it).
- **Bottom slot** (64 tall; **about 80 since SPEC-020 0.4.0, RJ Q33, see §13**; `--space-3` above the tray): holds the **hint** (14 px / 1.35, white, centred, `max-width: 34ch`, on a `--scan-scrim` panel with `--radius-lg`), replaced by the **lock strip** during a pause (§3). Hidden in the expanded tray state.
- **Tray, collapsed** (64 + `env(safe-area-inset-bottom)`): full width, `--color-surface`, top corners `--radius-xl`, 1 px top edge `--color-border-dialog`, `--shadow-lift`. One row, padding `--space-2` `--space-4`: the **list toggle** (flex 1, 48 tall: `expand_more` icon rotated 180° then the totals text, 15 px weight 600, ellipsis) and the **Add `<n>` copies** filled button (48 tall) at the right, in reach of the right thumb.
- **Tray, expanded:** the toggle's chevron flips; the rows appear **under** the toggle row (DOM order = visual order: toggle, Add, rows). Height = min(content, **40 % of the view height** incl. the safe area) = up to 338 at 844, which shows 3.5 rows (the cut row says "scroll"). The rows scroll inside; the toggle row stays. **(SPEC-020 0.4.1, RJ Q45 "Treat the card list as an overlay, not affecting the scan box": this shrink rule is superseded, see §13; on a phone the open list overlays the camera view and the guide does not move.)** **The guide never goes under the tray:** the free band shrinks and the guide follows the size rule (about 339 tall at 844, 40 % of the view), the hint hides, the status pill stays, and scanning carries on. The lock strip is replaced by the new row's highlight (§3).
- **The kept-list line** (SCAN-063), when present: a row at the top of the tray, above the toggle row: the line in 14 px text colour, **Start over** as a text button at the right (wraps to two lines at 390, 56 tall). The size rule absorbs the extra height.
- **Tablet portrait (768 x 1024):** same as phone; the tray's inner content is `max-width: 40rem`, centred.

### 1.2 Desktop, 1440 x 900 (secondary; webcam). From 64rem wide **and** landscape.
```
┌──────────────────────────── stage 1056 ─────────────────────────┬──── panel 384 ─────┐
│ (×) Scan cards                                       (Tor)(Chi)  │ Your list           │
│                     ( Looking for a card )                     │ 3 copies of 2 cards │
│                       ╭──────────────╮                         │ ┌ row ────────────┐ │
│                       │   guide box  │  495 x 354              │ ┌ row ────────────┐ │
│                       │   55 % of 900│                         │                     │
│                       ╰──────────────╯                         │                     │
│                    [ hint / lock strip, 420 wide ]             │ [  Add 3 copies   ] │
└────────────────────────────────────────────────────────────────┴─────────────────────┘
```
- **Stage** = view minus a **384 px (24rem) side panel** on the right. Top bar, status pill, guide, bottom slot as on phone but inside the stage; the guide is centred in the stage (x about 351 to 705 of the stage). Torch and Chime sit at the stage's right edge, never over the panel.
- **Panel** (the tray, always expanded, no toggle): `--color-surface`, 1 px left edge `--color-border-dialog`. Head: **Your list** (`h2`, the dialog-title style: Archivo 20 px, 700) with the totals under it, muted 14 px. Rows scroll. Footer pinned on a ruled strip: **Add `<n>` copies**, filled, full width, 48 tall. Kept-list line under the head.
- Webcam preview is **not mirrored** (a mirrored card code reads backwards to the player).
- 1024 x 768 landscape: the same, stage 640 wide, guide 422 x 302.

## 2. Warm-up (SCAN-018)
- Opens at once with the top bar, the tray (collapsed; usable if a kept list exists) and, over the stage, a full-stage overlay: black until the stream plays, then the live preview under `--lock-scrim` (72 % black, existing token).
- Centred column (`max-width: 22rem`): `mat-progress-spinner`, **indeterminate, diameter 48, stroke 4, white** (`--mat-progress-spinner-active-indicator-color: var(--scan-on-video)`), accessible name "Loading"; `--space-4` below it the status in 16 px weight 600 white; the SCAN-072 waiting line (after 10 s) under it in 14 px white, `text-wrap: balance`. The overlay region is `aria-busy="true"`.
- No guide, no status pill, no hint, no countdown, no lock strip while it shows. Chime shows from the start (it is a stored preference); Torch appears once the track reports `torch`.
- **Ready:** the overlay fades out on `--dur-fast`; the guide fades and scales in (0.98 to 1) on `--dur-med` `--ease-enter`; the pill reads "Looking for a card"; the live region says "Ready".
- **Reduced motion:** the global block in `styles.scss` would stop the MDC spinner on an arbitrary frame. Instead set `animation-play-state: paused` on the spinner's internals under `prefers-reduced-motion: reduce` (a still ring segment; keep `mode="indeterminate"` so no false percentage is announced), and check by screenshot that it reads as a ring. The text carries the state. Overlay and guide appear and go without motion.
- This is the app's first spinner: put it on `/styleguide` (both motion modes).

## 3. The lock moment (SCAN-040 to SCAN-043)
**At the lock (t = 0), all together:** buzz (80 ms) and chime (unless muted); the guide stroke turns `--scan-locked` and 4 px (`--dur-fast`); the pill reads "Next card in 3.0 s"; the lock strip enters the bottom slot; the totals update; the live region says "Added `<name>`, `<code>`. Now `<n>`.".

**Lock strip** (bottom slot, 64 tall; about 80 since 0.4.0, §13, full slot width on phone, 420 on desktop): background `--scan-strip-bg`, 1 px border `rgb(255 255 255 / 12%)`, `--radius-lg`, padding `--space-1` `--space-3`.
```
┌───────────────────────────────────────────────┐
│ [art]  Jinx, Demolitionist      (Not right?)  │   (0.4.0: was "✓ Added"; badge ×n top left, see §13)
│ 40x56  OGN-030a/298  [AA]                     │
│▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ 2px drain  │
└───────────────────────────────────────────────┘
```
- `app-card-art` 40 x 56 (`state="full"`, `[landscape]` for Battlefields, then 56 x 40), eager load, decorative (the text names it). Name 16 px weight 600 white, one line, ellipsis. Under it the code, 13 px `--font-mono`, plain white (no muted grey on the strip), plus the variant as the card-art ribbon chip when not base (the same AA / ON / SIG / SP / ULT chips, COLL-135). **(0.4.0: the "Added" chip is replaced by the "Not right?" button, §13.)**
- A 2 px accent bar along the strip's bottom drains (`scaleX` 1 to 0, linear, 3 s; RJ Q27). It is decoration; the pill's text is the countdown.
- **Enter:** opacity 0 to 1 and `translateY(var(--move-enter))` to 0 on `--dur-med` `--ease-enter`. **At the end of the pause (0.4.0):** the strip does **not** leave (§13); the bar is empty; guide back to white; pill "Looking for a card"; live region "Next card".
- The strip never covers the guide box. **0.4.0: only its "Not right?" button and, since 0.5.0, its price link chip take taps (the rest of the strip none); the list is still edited in the tray.**
- **Expanded tray / desktop panel:** the new row is inserted at the top with `playEnter` (`shared/motion.ts`) and carries the same "Added" chip and an accent tint (`color-mix(in srgb, var(--color-accent) 14%, transparent)`) for the pause, then the tint fades on `--dur-med`. On desktop the strip shows as well (there is room).
- **Same card left in view** after the pause: **the strip stays (0.4.0)**; the pill reads **"Card already scanned."** and carries the button **"Scan anyway"** (SPEC-020 0.4.0, SCAN-132, RJ Q31: "Instead of "add another" it should just say "scan anyway". The full dialog will now say "Card already scanned.""; it replaces RJ Q18's "Add another"; at least 44 px tall; the visible text is its name). A press adds nothing itself: it forces a scan that ignores the last card, then goes on as a normal scan (the same card read again gets the strip, bar, badge bump and 3 s countdown); one press allows one scan (RJ Q32); it also shows after "Skipped. Show the next card." and "Removed. Show the next card." (RJ Q32), not during the countdown or while paused; focus goes to the title if it had focus when the button goes. No "Added, now ×n" and no fixed-width pill rule any more.
- **Reduced motion:** strip and chip appear and go instantly, no drain bar (hidden), colour change instant, no row enter. The text countdown is unchanged.
- A picker choice that adds a card shows the strip for the chosen card when the sheet closes (one buzz, one chime, SCAN-043).

## 4. "Is this the right card?" (SCAN-050 to SCAN-055)
**Container:** a dialog through `AppDialog` (so Back, Escape and focus trapping come with it). Phones (40rem and below): the handled bottom sheet, content height up to `--sheet-height`; a swipe down is **Skip** (as Escape). Desktop: `dialogConfig('large')` (40rem), centred over the stage; the dialog scrim dims the camera. The scan is waiting, so covering the guide is fine here.

```
┌ handle ──────────────────────────────┐
│ Is this the right card?              │  title (dialog-title style)
│ Read by name only (the code wasn't   │  reason, 14 px, text colour
│ readable). Tap the right printing.   │
│ ┌──────────────────────────────────┐ │
│ │ [ art 112 wide ]  Jinx,          │ │  best guess: ONE button, accent 2px ring,
│ │                   Demolitionist  │ │  art left, caption right,
│ │                   OGN-030a/298 AA│ │  meta chip "Best guess"
│ │                   [Best guess]   │ │
│ └──────────────────────────────────┘ │
│ Other possibilities                  │  12 px weight 600 muted label
│ [art][art][art]                      │  3 across (phones), 4 (desktop), 8 px gap
│ name  name  name                     │  name 13 px 2-line clamp, code 12 px muted
│ code  code  code                     │
├──────────────────────────────────────┤  ruled footer, pinned
│                  Skip   [None of these]│  text, then outlined; 48 tall
└──────────────────────────────────────┘
```
- Every option is a `button` containing `app-card-art` (`state="full"`, decorative) and its caption; name per SCAN-055 ("`<name>`, `<code>`", plus ", best guess"). Battlefield options span 2 columns with `[landscape]`. The caption is always visible (never image-only).
- Focus lands on the best guess; Arrow keys move across the option grid (roving, left/right/up/down in grid order), Tab moves through options then Skip and None of these. The dialog's `aria-describedby` is the reason line, so it is read on open.
- **None of these → search (SCAN-054):** the body swaps in place (no new dialog, same height): a header row with **Back** (text button with `arrow_back`) and the search field (the `card-search-bar` look: 48 tall, search icon, clear button), focused; before typing, a muted line with the example; results as the same option tiles, one per printing, 60 then **Show more cards** (as SEARCH-065); no match = `app-empty-state` with the existing "No cards match “`<q>`”." Footer: Skip stays.
- **Change printing (SCAN-061):** the same sheet; title "Change printing", the card name under it as the reason line; every printing as tiles; the current one has the accent ring and an `app-meta-chip` "On your list"; footer **Back** (text) then **None of these** (outlined).
- Motion: the AppDialog sheet / dialog motion (`DIALOG_MOTION`); none under reduced motion.

## 5. The tray and its rows (SCAN-060 to SCAN-064)
**Row** (64 tall, `--space-4` sides, 1 px divider `--color-border`):
```
[ art 40x56 | Jinx, Demolitionist       ] [−] 2 [+] [Del]
[           | OGN-030a/298 Alt Art      ]
```
- **Change-printing button:** one button wrapping the thumbnail and the two text lines (flex 1, min 44 tall), name "Change printing of `<name>`". Name 15 px weight 600, ellipsis; second line `printingLabel()` (code and variant) 13 px `--color-text-muted`.
- **− / count / +:** 44 x 44 icon buttons (`remove`, `add`), count 28 wide, centred, tabular. − is `aria-disabled` at 1 (stays focusable, 38 % opacity). + at 99 is `aria-disabled`, carries the 99 text as `title` and `aria-describedby`, and a press announces it (as the Search list does).
- **Remove:** a 44 x 44 icon button (`delete`), name "Remove `<name>`". Icon rather than the word, so a row fits 320 (open item 3). After a remove, focus goes to the next row's change button, else the previous, else the list toggle (desktop: the Add button); live region "Removed `<name>`.".
- **Totals:** `listTotalsText()` wording ("3 copies of 2 cards", "1 copy of 1 card"). **Empty:** the toggle reads "No cards yet. Hold a card in the box." (2 lines allowed at 390, 13 px); expanded / desktop shows the same line centred plus the SCAN-090 text button (§9).
- **Add `<n>` copies:** filled; disabled while empty (`disabledInteractive`, as the Search list). Pressing it opens the existing Add to your collection dialog on its review step (IMP-084). While that dialog is up, the stage shows black (camera stopped, no frozen frame) and the tray is hidden behind the dialog's scrim. Back returns here with the list and runs §2 again.
- **Close with a list:** the shared `ConfirmDialog` with the `ADD_LIST_TEXT` discard strings (title, body, Keep adding focused, Discard danger).

## 6. Errors (SCAN-070 to SCAN-075)
Shown in the warm-up overlay's place (same `--lock-scrim` layer, live preview behind only for SCAN-073). Centred column, `max-width: 22rem`: a 40 px icon (`no_photography` for camera errors, `error` for reader and card data), the message 16 px white `text-wrap: balance`, then the actions: **Search for a card** (outlined) then **Try again** (filled), side by side from 40rem, stacked full width below (same order). On appear: focus to the message (`tabindex="-1"`), announced politely.

| Case | Message | Actions |
|---|---|---|
| Denied (SCAN-070) | Camera access was denied. Allow the camera for this site in your browser settings, then try again. | Search for a card, Try again |
| No usable camera (SCAN-071) | No usable camera was found, or another app is using it. | Search for a card, Try again |
| Other start error (SCAN-071) | The camera couldn't start. | Search for a card, Try again |
| Camera ended mid-scan (SCAN-072) | No usable camera was found, or another app is using it. | Try again (spec gives only this) |
| Reader failed / offline before load (SCAN-073) | The card reader couldn't load. Check your connection and try again. | Search for a card, Try again |
| Card data (SCAN-074) | Card data couldn't load, so the cards can't be matched yet. Try again in a moment. | Try again only (Search needs card data too) |

Offline after load (SCAN-075): no message; scanning works. A card image that fails shows `app-card-art`'s placeholder; the name and code still read.

## 7. The fourth pill (SCAN-001)
`ADD_MENU_ITEMS` gains `{ action: 'scan', label: 'Scan cards', icon: 'photo_camera' }`, **last** (nearest the button); same pill, sizes, motion (one stagger step more) and keyboard as the other three. Absent (not disabled) without the camera API (SCAN-002). It is the only new menu content.

## 8. Accessibility
- **Open:** focus to the title `h2` (`tabindex="-1"`), so the view is named, then the live region speaks the loading line. Close returns focus to the opener (COLL-134 (g)).
- **Focus order (phone):** Close, Torch, Chime, [kept-list Start over], list toggle, Add, rows (change, −, +, Remove per row). Desktop: Close, Torch, Chime, Start over, Add, rows. Inside error states: the message, then its buttons. Focus is trapped in the view (and in the picker or the confirm while open); Escape closes the top layer only.
- **Two status channels:** the visible pill is **not** live (it ticks every 0.1 s). A visually hidden `role="status"` region carries only SCAN-091's messages: loading lines, "Ready", each "Added …", "Next card", "Removed …", errors.
- **Icon buttons** (pattern: `theme-toggle.ts`): native buttons with a fixed name ("Torch", "Chime") and `aria-pressed`, `matTooltip` = the name with `matTooltipShowDelay` 300 (the app's icon buttons have one, so SCAN-019 (c) applies; Material shows it on long press on touch). Visual: 48 x 48 circle, `--scan-scrim` fill, 24 px white icon; **on** state = white fill with the icon in `#101316`, plus the icon swap (Torch `flash_off` / `flash_on`; Chime `volume_off` / `volume_up`). State is never colour only.
- **Targets:** every control 44 x 44 or more (the round buttons 48, rows 64, picker footer 48, pills 48).
- **Contrast on live video, worst case = pure white behind** (WCAG relative luminance, measured 2026-12-11):

| Over the video | Backing | Result |
|---|---|---|
| White text (pill, hint, title, errors) | `--scan-scrim` 65 % black (worst case `#595959`) | 7.00:1 |
| White text on the top gradient | at least 60 % where text sits (`#666666`) | 5.74:1 |
| White icon on round button | 65 % scrim | 7.00:1 (needs 3) |
| White guide stroke | `--scan-halo` 70 % (`#4d4d4d`) | 8.45:1 |
| Locked stroke `#2dd4bf` | `--scan-halo` 70 % | 4.54:1 |
| Strip text, white | `--scan-strip-bg` 92 % near-black | over 13:1 |
| Warm-up spinner and text, white | `--lock-scrim` 72 % | over 8:1 |

  Muted grey text (`#cfd4da`) over video reaches only 3.85:1 at 60 % and 4.70:1 at 65 %: **use white only** on video.
- **Forced colours:** guide stroke `CanvasText`, strip and rows keep a 1 px `CanvasText` border, pressed buttons get `Highlight`.
- **Reduced motion:** listed per part above (spinner paused, no strip slide or drain, no tap-ring animation: the ring shows still for 1.2 s, no guide colour transition, no row enter).
- Tap-to-focus ring: 56 px circle, 2 px white with the 2 px halo, `aria-hidden`; pointer only.

## 9. Strings
From the spec (exact): see SCAN-001, 010, 012, 014, 018, 019, 040, 044, 050, 052, 055, 060, 062, 063, 070 to 074, 091, 092 and §6. Quick list: "Scan cards", "Close", "Torch", "Chime", "Loading", "Hold one card upright in the box, about 20 to 30 cm away. Tap to focus.", "Starting the camera…", "Loading the card reader…", "Loading the card data…", "Still waiting for the camera. Allow camera access in the prompt or in your browser settings.", "Looking for a card", "Hold the card steady", "Reading…", "Next card in `<s>` s", "Ready", "Next card", "Card already scanned.", "Scan anyway" (0.4.0; no "Added" chip), "Added `<name>`, `<code>`. Now `<n>`.", "Is this the right card?", "Best guess", the three reasons of SCAN-052, "None of these", "Skip", "Back", "Change printing", "On your list", "`<c>` copies of `<n>` cards", "No cards yet. Hold a card in the box.", "One fewer `<name>`", "One more `<name>`", "Remove `<name>`", "Change printing of `<name>`", "Removed `<name>`.", "You can add up to 99 copies of one printing at once.", "Add `<n>` copies", "Your earlier scan list (`<n>` cards) is still here.", "Start over", "Try again", "Search for a card", the discard confirm of SEARCH-065 (e).

**Missing from the spec, proposed here (builder uses these; mark them *default, proposed* in code comments):**
| Where | Proposed string |
|---|---|
| Pill, same card still in view (AC 10 says "the status says the card is still in view") | "Card already scanned." with the button "Scan anyway" (name "Scan anyway", SCAN-028, SCAN-132; 0.4.0, RJ Q31) |
| SCAN-090 hint for a player who can't aim a camera (tray empty state, desktop panel empty state) | text button "Can't use the camera? Search for a card" |
| Picker label above the other options | "Other possibilities" |
| Search step field label / placeholder | label "Card name or code", placeholder "jinx or ogn 30a" |
| Search step, before typing | "Type a card name or a printing code." |
| Desktop panel heading | "Your list" (matches the Search list's `aria-label`) |
| Kept line, one card | "Your earlier scan list (1 card) is still here." |
| Live region after Start over | "List cleared." |
| List toggle hidden suffix | ", show list" / ", hide list" (reuse `ADD_LIST_TEXT.showList` / `hideList` lower-cased after a comma) |
| Add button while empty | reuse the Search list's rule `ADD_LIST_TEXT.add(copies \|\| 1)`, disabled ("Add 1 copy") |

No `·` anywhere ([[Brief No Middle Dot]]): code and variant are separated by layout or a space, as `printingLabel()` does.

## 10. Reuse and new tokens
**Reuse:** `AppDialog` (open the scan view as a full-screen dialog panel that is **not** a sheet: add its class to `NOT_A_SHEET` or a new full-screen panel class, so Back, Escape and inert background come free) with `DIALOG_MOTION`; `dialogConfig('large')` for the picker on desktop; `ConfirmDialog` / `openConfirmDialog` for the discard; `app-card-art` (thumbnails, landscape, placeholder, ribbon chips); `app-meta-chip` ("Best guess", "On your list"); `app-empty-state` (search no-match); `add-list.ts` (`addOne`, `listTotalsText`, `printingLabel`, `ADD_LIST_MAX`, `ADD_LIST_TEXT`, `listToImport`'s resolved-entry shape for IMP-084); the `card-search-bar` field look; `theme-toggle.ts` as the pattern for pressed icon buttons with tooltips; `playEnter`; `ADD_MENU_ITEMS`; `--lock-scrim`, `--sheet-height`, `--radius-*`, `--space-*`, `--dur-*`, `--ease-*`, `--move-enter`, `--shadow-lift`, `--color-surface`, `--color-border-dialog`, `--color-accent*`.

**New icons** in `icon.ts` (Material Symbols outlined, Apache-2.0, as the rest): `photo_camera`, `flash_on`, `flash_off`, `volume_up`, `volume_off`, `no_photography`.

**New tokens** (fixed, the same in both themes: camera chrome only):
```scss
--scan-on-video: #ffffff;
--scan-scrim: rgb(0 0 0 / 65%);      // behind text and round buttons on video
--scan-dim: rgb(0 0 0 / 40%);        // outside the guide box
--scan-halo: rgb(0 0 0 / 70%);       // 2px edge around the guide and the focus ring
--scan-locked: #2dd4bf;              // = dark --color-accent-text
--scan-strip-bg: rgb(16 19 22 / 92%);
```

## 11. Open items for the builder (follow the spec; none needs RJ)
1. SCAN-014 says "Getting the card reader ready…", SCAN-018 and ACs 19 and 22 say "Loading the card reader…". **Use "Loading the card reader…".**
2. Row button names: SCAN-092 ("One fewer `<name>`") differs from the Search list ("Remove 1 `<name>` `<code>`"). Use SCAN-092 here; leave Search as it is.
3. SCAN-060's "Remove" is an icon button named "Remove `<name>`" (the word does not fit a 320 row with two steppers). Behaviour unchanged.
4. AC 29 ("the tray never overlaps the guide box") is met by shrinking the guide when the tray expands (§1.1). The card then has to be held a little farther away; **check read rate on RJ's phone with the tray expanded**, and if it drops, lower the expanded cap from 40 % to 35 % and record it (SCAN-100).
5. The global reduced-motion block freezes the MDC spinner mid-arc; pause it as in §2 and screenshot it.
6. The strings in §9's second table are not in the spec: use them and list them in the report so spec-writer can adopt them.
7. "Start over" has no confirm in the spec; keep it so (it only clears an unsaved list) and announce "List cleared.".

## 12. Acceptance points (for the reviewer)
1. 390 x 844 and 1440 x 900, list empty and with 6 rows, collapsed and expanded: screenshot shows no overlap between tray (or panel) and the guide box, and no control inside the box.
2. Guide 5 : 7, about 55 % of the view height when the tray is collapsed (±2 %), centred within 16 px.
3. Warm-up: white Material spinner with the status text over the dimmed preview; no guide, pill or hint; Close works; reduced motion shows a still ring plus text.
4. Lock (fake stream): strip under the guide with art, name, code, "Added"; guide turns teal; pill counts down; one live announcement; strip stays after 3 s with the bar empty (0.4.0); with reduced motion no slide and no drain bar.
5. Picker at 390: best guess first, larger, ringed, "Best guess" chip, focused; 3 across below; Skip and None of these 48 tall in a pinned footer; swipe down = Skip.
6. Torch and Chime: 48 x 48, icon only, tooltip on hover, `aria-pressed` toggles, the icon swaps and the on state is filled.
7. Rows: every control 44 x 44 or more; − `aria-disabled` at 1, + at 99 with the 99 text.
8. Each error case of §6 shows its message and actions; focus on the message; Close still works.
9. Contrast spot check over a white sheet of paper filling the camera: pill text, hint, title and icons at least 4.5:1 / 3:1 as in §8.
10. Light theme: camera chrome stays dark; tray and picker use light surfaces.
11. Add menu: four pills, Scan cards last with the camera icon; three when the API is missing.
12. No settings, sliders, crop boxes, raw text, export or "Wrong" anywhere (AC 18).

## 13. The strip that stays, "Not right?" and the pause button (SPEC-020 0.4.0, H-1568; *default, proposed* except RJ's words Q24 to Q35 in the spec's Summary)
Behaviour is in SPEC-020 SCAN-116 to SCAN-131; this is the look. Supersedes §3's chip, leave and no-tap lines.
- **Strip (about 80 tall since RJ Q33, "we can make the strip a little taller"; same slot as the hint, which grows by the same amount once; never changes height; the guide box never moves).**
```
 ┌────────────────────────────────────────────────┐
 │(×2)[art]  Jinx, Demolitionist   ┌────────────┐ │   badge: app-count-badge, top-left corner, over the art
 │    48x67  OGN-030a/298 [AA]       Not right?   │   button: app text button (matButton text, accent label), 44 high; art ~48 wide
 │           (room for a price line)└───────────┘ │   third line: the price chip (SCAN-108, SCAN-130; Brief H-1511 §4)
 │▔▔▔ timer bar, 2 px, drains once over 3 s, then empty ▔▔│
 └────────────────────────────────────────────────┘
```
- **Badge:** `app-count-badge` (`shared/collection/count-badge.ts`; `×N`, 24 px, 26 px at 40rem and below, surface-raised fill, strong border), `from` 1, with a new top-left place (e.g. an input `corner="top-left"`); keep `announce`; `bump` on a rise. It must not overlap the name, code, price room or button.
- **"Not right?":** the app's standard **text** button (`matButton` text, no border, no fill, not elevated; RJ Q33), with its label in the green accent `--scan-accent` (RJ Q34; text at least 4.5:1 over `--scan-strip-bg`), 44 high, visible focus ring. **"Scan anyway" is the app's standard outlined button (`matButton="outlined"`) with label and outline in `--scan-accent` (outline at least 3:1), not elevated; the same in both themes; the camera error page's button is unchanged.** The timer bar must be visibly drawn and shrinking with motion on (inside the strip, not clipped or covered); no bar under reduced motion. The only tappable part of the strip besides the price link chip (SPEC-020 0.5.0 SCAN-118 (c)). It stays the same element when a card replaces the strip, so focus is kept.
- **Sheet:** the §4 sheet; first option chip "Added as"; footer one outlined button "None of these" (no "Remove it", no Skip, no search step, RJ Q28); it removes the one copy just scanned, closes the sheet and shows the row Remove's own notice, "Removed `<name>`." with an **Undo** button (RJ Q29, Q30: "keep the undo button. it'll be just like the current remove a card"; same component, below the status row at 390, centred over the camera at 1440, 10 s; never over the strip, "Not right?", the pause button or the list toggle). Undo puts the one copy back (*default, proposed*; SPEC-020 SCAN-120 (e)). Reason "Tap the right card, or this one to keep it." The "Not right?" button's accessible name is "Not right? `<name>`, `<code and variant>`" (it starts with its visible text).
- **Top bar:** Close, title, then Torch, Camera, Chime, **Pause** (last, 48 px; 44 px with 4 px gaps at 360 and narrower). Icons `pause` and `play_arrow` (add to `icon.ts`); paused = the filled "on" style. Names "Pause scanning" / "Resume scanning", no `aria-pressed`. The title truncates first and may vanish at 320 (it stays in the DOM).
- **The card list is an overlay on a phone (SPEC-020 0.4.1, SCAN-157, RJ Q45):** the guide box and video are laid out as with the list closed, always. The open list sits on the bottom edge and grows up over the strip, its top below the box (default), rows scrolling inside, at least about 1.5 rows showing; it may cover the bottom of the box on a too-short screen; it never covers the pill, "Scan anyway" or notices; the strip is hidden and not focusable while covered; the kept-cards banner is drawn with the overlay. The desktop side panel is unchanged. §1.1's shrink of the guide for the expanded tray and the kept line's size rule no longer apply on a phone.
- **Pill while paused:** "Scanning paused"; the guide in its normal colour; the bar empty. **Every picker pauses scanning while open (RJ Q35, SPEC-020 SCAN-121 (f))**: the pill and the pause button behind the sheet show the paused state, with no announcement of their own; after a choice or Skip in the sheets that open by themselves the 3 s countdown still starts; a camera note ("Camera 0 didn't open. Still using Camera 2.") shows over "Scanning paused" for its 6 s.
- **Reduced motion:** no strip entrance, no bump, no bar. **Forced colours:** strip, button and badge have a visible border.
