---
title: Brief H-972 - Notice swipe on phones, and the phone notice over a dialog (H-971)
status: ready (RJ's words below are decided; everything else is *default, proposed*)
board: H-972, H-971
source: "RJ 2026-12-09 (chat, via the orchestrator, H-970). [[Accounts and Sync]] SYNC-161, SYNC-162; [[Brief H-733 Motion Fluidity]]; [[Brief H-698 Card Dialog Mobile]]; [[Dialog Conventions]]"
date: 2026-12-09
tags: [ui, brief, rj-requested, mobile, notice]
---

# Brief H-972: notice swipe on phones, and the phone notice over a dialog

**Scope:** the one notice component (`web/src/app/shared/notice/notice-snack-bar.ts`, gesture maths in `swipe.ts`) and the dialog room-making for notices (`web/src/app/core/notice-layer.ts`, `--notice-clear` in `styles.scss`). Phones = the shared `PHONE` query (`(max-width: 40rem)`, `shared/card-sheet/card-sheet.ts`).

## RJ decided (verbatim, 2026-12-09)
"The notice is affecting the mobile dialog view, the notice should not affect the layout of the mobile dialog view. also the notice should be able to swipe to dismiss as well as selecting ok on it only on mobile."

Earlier, still standing (SYNC-162 (c), 2026-11-26): "allow the user on mobile devices to swipe left or right on it to dismiss it. If the notice has an action, still allow the swipe to dismiss". Top placement at every width (SYNC-161 (a)).

## What exists
The swipe was built under H-680 and works today on **any touch or pen pointer at any width** (it is gated on `pointerType !== 'mouse'`, not on the phone query). So H-972 is mostly a **gate plus a check of the feel**, not a new gesture. Screenshots: `brain/04-UI/screenshots/H-970/before-390-dialog-notice.png` (the card sheet starts about 130 px lower under the notice) and `before-390-dialog-no-notice.png`.

## 1. The gesture (phones only) - *default, proposed*
- **Who gets it:** a `touch` or `pen` pointer **and** `PHONE` matching at `pointerdown`. A mouse never; a touch screen at 40rem and wider (tablet, touch laptop) never: OK only there.
- **Directions:** left or right (RJ). **Not up, not down:** vertical belongs to page scroll, the notice label's own scroll (long text, `max-height: 50vh`) and the sheet's swipe-down-to-close (H-698 B2); a third meaning would fight them.
- **Deciding the axis (keep `swipe.ts`):** nothing happens for the first **8 px** (`SWIPE_SLOP_PX`); then it is a swipe only if `|dx| > 1.5 x |dy|`, else it is a scroll and the notice ignores the rest of that touch. `touch-action: pan-y` stays, so the browser keeps vertical scrolling and nothing is `preventDefault`ed.
- **While dragging:** the notice surface follows the finger 1:1 on x (no lag, no easing), and its opacity falls linearly with distance to a floor of **0.4** at the full width. Pointer capture from the moment it becomes a swipe. A second finger is ignored.
- **Release:** dismiss when the drag passed **30 %** of the notice's width, or on a flick of at least **0.5 px/ms** over at least **24 px** (keep the constants). Otherwise **spring back**: to `translateX(0)` and full opacity over `--dur-fast` (120 ms) with `--ease-out`. `pointercancel` springs back the same way.
- **Leaving:** it keeps going the way it was swiped, to `translateX(±120%)` and opacity 0 over `--dur-fast` / `--ease-out` (read through `tokenTransition`, never a hard-coded ms), then closes like OK: no action runs (an Undo stays unused, SYNC-162 (g)), focus goes back where it was. Material's own exit must not replay a visible fade on top.
- A notice whose own timer ends mid-drag simply closes; no special case.

## 2. Reduced motion - *default, proposed*
The drag still follows the finger (it is the user's own movement, not an animation). **No spring-back animation** (it returns at once), **no slide-out** (a dismiss closes it at once), and Material's enter/exit are already zeroed by the global reduced-motion block.

## 3. Accessibility and desktop - *default, proposed*
- The swipe is **never the only way**: OK (or the notice's action) is always rendered, visible, at least 44 x 44 px, reachable with Tab, activated with Enter or Space, accessible name "OK" (SYNC-162 (d), (f)). Keyboard and screen-reader users use OK; a screen reader's own swipe gestures are not intercepted because the notice only reacts to a real horizontal drag on its own box.
- Opening a notice never moves focus; it is announced once by the live announcer as now. No "swipe to dismiss" hint text is added.
- **At 40rem and wider: no change in look or behaviour except that the swipe is gone.** Hover, focus rings and the OK button are as built; no pointer handlers act there.

## 4. Phone notice over an open dialog or sheet (H-971) - *default, proposed*
- **The sheet does not move or resize.** On phones the dialog pane gets no `--notice-clear` (0 px): its top, height and max-height are the same with and without a notice. Above 40rem the H-936 room-making stays exactly as built.
- **Where the notice sits on phones: top, just below the height of the top bar** (header height + top safe area + `--space-2`, SYNC-161 (f), (i) (2); since H-1460 a notice with no dialog open lies higher, over the top bar), still raised above the dialog (`raiseNotices`, unchanged). Not at the bottom: RJ chose top at every width, and the bottom of a sheet is where its actions and the tab bar are.
- **What it covers:** at 390 the card sheet's top is about 12 px down and its header row (grab handle, title, Close 44 px) ends about where the notice starts (about 64 px), so in the common case it covers only the top of the card art. It takes pointer events only inside its own box.
- **Reaching a covered control:** swipe the notice away or press OK; Back and Escape still close the sheet (OWN-153). Most notices also close on their own timer.
- **Spec conflict for `spec-writer`:** SYNC-161 (c) says a notice "must never cover the dialog's controls" (H-901, *default, proposed*, not RJ's words). RJ's 2026-12-09 words win on phones: SYNC-161 (c) needs "above 40rem" on that sentence and a phone line (the notice overlays; the sheet keeps its box). SYNC-162 (c) "touch devices" should read "phones (below 40rem)".

## 5. Acceptance criteria
1. At 390, with a dialog or sheet open, the dialog pane's bounding box (top, left, width, height) is identical with and without a notice (e2e, card sheet from `/collection`).
2. At 390 with a dialog open, the notice's top is 64 px (SYNC-161 (i) (2); with no dialog open it lies over the top bar, H-1460), and it is above the dialog (hit test at the notice's centre returns the notice).
3. At 1440 (and 1024) with a dialog open, SYNC-161 (c) still holds: no dialog control's box intersects the notice's box.
4. At 390, a touch drag of 40 % of the notice's width to the left closes it, and to the right closes it; no action runs (a notice with Undo leaves the change in place).
5. At 390, a slow touch drag of 15 % releases into a spring back: the notice stays open, transform returns to none, opacity to 1.
6. A 30 px drag in under 40 ms (flick) closes it; the same 30 px over 500 ms does not.
7. A mostly vertical drag (dy 60, dx 10) neither moves nor closes the notice, and the page or label still scrolls.
8. While dragging, the surface's `translateX` equals the finger's dx and its opacity is between 0.4 and 1, falling with distance.
9. The slide-out and the spring-back use `--dur-fast` and `--ease-out` from the computed style (unit test reads the transition string).
10. Under `prefers-reduced-motion: reduce`, a passing swipe closes the notice with no transition, and a short one returns with no transition.
11. At 1024 and 1440, a touch drag of 60 % of the width does nothing; OK still closes it. A mouse drag never does anything at any width.
12. At every width, OK (or the action) is visible, at least 44 x 44 px, reachable by Tab, closes on Enter and on Space, and has the accessible name "OK"; opening a notice leaves focus where it was.
13. After a swipe or OK closes a notice over a dialog, focus is still inside the dialog (H-198).
14. Tests are named by requirement ID (SYNC-161, SYNC-162); console clean; lint, build, unit and e2e pass.
