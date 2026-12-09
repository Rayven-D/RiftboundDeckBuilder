---
title: Brief H-959 - Import fill step ("Fill your decks?")
status: ready (2026-12-09). RJ decided only what is quoted under "RJ decided"; everything else is the ui-engineer's recommendation, *default, proposed*. Where the specs and this brief disagree, the specs win.
board: H-959 (brief); design input for H-960 (build)
source: "[[Collection Import]] 0.21 IMP-081, ACs 52 to 57; [[Physical Copies and Folders]] 0.4 COPY-067, ACs 24 to 33; [[Dialog Conventions]]; existing code: `shared/import/import-dialog.ts` (review step), `shared/import/import-confirm-dialog.ts` + `removal-step.ts` (COPY-062 step)"
date: 2026-12-09
tags: [ui, brief, import, decks]
---

# Brief H-959: Import fill step ("Fill your decks?")

> **Summary.**
> - A new step **inside the Add to your collection dialog**, after the review step, styled exactly like the review step ("Check the cards"): small step heading, a one-line lede, a scrolling list, actions pinned at the bottom.
> - One group per deck (deck name as a heading), one plain text row per card in the spec's format. No steppers, no checkboxes: the only choice is fill or skip.
> - Actions, in DOM and Tab order: **Back** · **Cancel** · **Add without filling** (outlined) · **Add and fill decks** (filled, primary). On phones they wrap into three rows.
> - No new tokens, no new shared component. Strings and the view builder live in a new `shared/import/fill-step.ts`, mirroring `removal-step.ts`.
> - No copy changes: the spec strings stand.

## RJ decided (2026-12-09, chat)
- "Ask first": "Before the import is saved, a step shows which decks will take which cards, with a choice to skip the fill."
- Decks "Created first".
- "any free copy".

Everything below is *default, proposed*.

## 1. Where the step sits
- **Add:** review step → user presses **Add cards** → the app computes the plan (IMP-081 (a)). Plan moves copies: the import dialog swaps to the fill step (nothing written, the Add cards button never shows "Saving…"). Plan moves nothing: write at once, as today.
- **Replace:** review step → **Replace collection** → the stacked Replace confirmation (IMP-079) → the "Where should the rest come from?" step when it is needed (COPY-062) → that dialog closes → the **import dialog** swaps to the fill step. Same dialog for both modes, so the error and "Saving…" handling of IMP-072 / IMP-078 stays where it already is.
- **Back:** Add returns to the review step with the user's text and picks (as the review step's Back keeps the list today). Replace reopens the Replace confirmation, and its removal step keeps the user's counts if it had one; confirming again comes back to the fill step with a freshly computed plan; cancelling it lands on the review step. Nothing is written either way.
- **Cancel, Escape, phone Back, the close button:** close the dialog and write nothing (OWN-153).

## 2. Layout
Reuse the review step's structure: `mat-dialog-content` with class `cards-review-content` (it keeps the focus ring inside the scroll area) and `mat-dialog-actions align="end"`. The dialog keeps its `large` width (40rem). Under 40rem `AppDialog` already makes it a full-width bottom sheet.

```
1440 (dialog 40rem)                              390 (bottom sheet)
+------------------------------------------+     +---------------------------+
| Add to your collection               [x] |     | Add to your collection [x]|
|------------------------------------------|     |---------------------------|
| Fill your decks?          (step heading) |     | Fill your decks?          |
| These decks are short of cards you're    |     | These decks are short of  |
| adding. They take free copies, oldest    |     | cards you're adding. They |
| deck first.                              |     | take free copies, oldest  |
| 3 copies into 2 decks.        (bold)     |     | deck first.               |
|                                          |     | 3 copies into 2 decks.    |
| Jinx Aggro                               |     |                           |
|   Ion Arc · 2 · from Card Inbox          |     | Jinx Aggro                |
| ---------------------------------------- |     |   Ion Arc · 2 · from Card |
| Kennen Tempo                             |     |   Inbox                   |
|   Ion Arc · 1 · from Card Inbox          |     | ------------------------- |
|                          (list scrolls)  |     | Kennen Tempo              |
|------------------------------------------|     |   Ion Arc · 1 · from ...  |
|  Back  Cancel  [Add without filling]     |     |---------------------------|
|                [ Add and fill decks ]    |     | Back               Cancel |
+------------------------------------------+     | [  Add without filling  ] |
  (one row when it fits; primary last)           | [  Add and fill decks   ] |
                                                 +---------------------------+
```

- **Step heading:** `h3.step-heading.review-heading`, `tabindex="-1"`, text "Fill your decks?".
- **Lede:** the explanation sentence, body size, `--color-text-muted` like the list step's `.lede`.
- **Total:** the spec places "`<n>` copies into `<m>` decks." after the list. *Proposed:* show it **right under the lede**, bold, reusing the review step's `.totals` look, so it is visible without scrolling a long list. If RJ prefers the spec position, put it after the list; nothing else changes.
- **Deck group:** deck name as `h4`, `--font-size-sm`, weight 600, `--color-text`, margin `var(--space-3) 0 var(--space-1)`. Groups are separated by the same hairline the review list uses (existing border token, no new value). Optional: the existing `deck-mark` before the name if it renders without extra data; skip it otherwise.
- **Card row:** one text line, the spec string unchanged ("Ion Arc · 2 · from Card Inbox", "… from Card Inbox and Main binder"). Card name at weight 500, the rest `--color-text-muted`. Indent rows by `var(--space-2)`. Rows wrap naturally at 390; never ellipsize (folder and deck names must read in full).
- **Plan changed (IMP-081 (e)):** "Your decks changed. Check the plan and try again." above the list (under the total), with the `warning` icon in `--color-warning` and text in `--color-text`, the same icon-plus-text pattern as the review step's warning lines. It stays until the user acts.
- **Write error (IMP-072, IMP-080):** the existing `p.error.commit-error` with `role="alert"` at the end of the content; scroll it into view when it appears (a long list would hide it).

## 3. Buttons
| Order | Label (Add / Replace) | Style | Notes |
|---|---|---|---|
| 1 | Back | text (`matButton`) | see §1 |
| 2 | Cancel | text, `mat-dialog-close` | writes nothing |
| 3 | Add without filling / Replace without filling | outlined (`matButton="outlined"`) | writes the import, every added copy in Card Inbox |
| 4 | Add and fill decks / Replace and fill decks | filled (`matButton="filled"`), primary | writes import + fill as one action |

- All four at least 44 px tall (as H-762 does in the confirm dialog).
- **Saving:** the pressed action shows "Saving…"; all four are disabled (`disabledInteractive`, so focus is not lost) until the write ends.
- **Phones (< 40rem):** actions wrap: row 1 Back (start) and Cancel (end); row 2 "Add without filling" full width; row 3 "Add and fill decks" full width. Visual order equals DOM order, so Tab order stays natural and the primary action sits nearest the thumb.
- Why outlined for the skip: it is a real, equal outcome (it saves the import), so it must not look like Cancel; filled stays reserved for the recommended path.

## 4. Focus, keyboard, screen reader
- On open, and when the plan is re-shown after "Your decks changed", focus moves to the step heading (as H-469 does for "Check the cards"). After a plan change the warning line is in a `role="status"` element, so it is announced once.
- Deck list: `<ul>` labelled by the step heading (`aria-labelledby`); each `<li>` holds the deck's `h4` and a nested `<ul>` of rows. Screen-reader users can jump deck to deck with heading navigation.
- The total is plain text (no live region on open; the heading focus is enough).
- No colour-only meaning anywhere: the step has no status colours beyond the warning icon, which always has its sentence.
- Escape closes and writes nothing. Reduced motion: the step swap uses no motion of its own (the review step has none).

## 5. Long lists
- Every deck and row is listed, never truncated or collapsed (IMP-081 (b)). `mat-dialog-content` scrolls; title and actions stay pinned, so the choice is always reachable.
- The total under the lede (§2) tells the size of the plan before scrolling.
- No "show more", no per-deck collapse: the list is read once and the choice is all-or-nothing.

## 6. Build notes for H-960
- New `shared/import/fill-step.ts`: `FILL_TEXT` (title, lede, actions for Add and Replace, plan-changed line, total) and `fillStep(input, plan)` that returns named groups and row strings, like `removalStep`. The template is a new `@else if` branch in `import-dialog.ts` next to the review branch.
- The committer needs a pause point between "plan computed" and "write" (for example the committer returns the plan for the dialog to show, or takes an `askFill(plan)` callback). Builder's choice; the screen only needs the plan in and "fill / skip" out.
- No new tokens, icons or shared components.

## 7. Acceptance points (reviewer)
1. 1440 screenshot: fill step inside the Add to your collection dialog, heading "Fill your decks?", lede, total, deck groups in oldest-first order, four buttons on one line with the filled primary last.
2. 390 screenshot: bottom sheet, rows wrap without ellipsis, actions in three rows (Back/Cancel, then the outlined skip, then the filled primary), each ≥ 44 px.
3. Tab order: heading (focused on open) → Back → Cancel → skip → primary; Escape closes with nothing written.
4. Accessibility snapshot: a list labelled "Fill your decks?", one `h4` per deck.
5. A plan with 20+ decks scrolls inside the content; actions stay visible.
6. "Saving…" on the pressed button, all actions disabled meanwhile; a failed write shows the alert on this step.
7. Dark and light: text ≥ 4.5:1 (existing tokens only), warning icon ≥ 3:1.
