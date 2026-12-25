---
tags: [ui, dialogs, conventions]
updated: 2026-12-24 (H-1505: the dialogs the app opens on its own)
status: built, conventions *default, proposed*
---
# Dialog Conventions

> **Summary.** RJ 2026-12-01 (chat): "yes let's centralize common components like dialogs, so stylings can be consistent".
> Every plain dialog is built in one shared frame, `DialogShell`; every yes / no question is the shared
> `ConfirmDialog`; widths come from four named sizes. Code: `web/src/app/shared/dialog/`. Previewed on `/styleguide`
> ("Dialogs"). The conventions below were picked by the builder from what most dialogs already did: **all
> *default, proposed*, for RJ to confirm.** Spec text (H-769, H-770): [[Your Decks Ownership View]] OWN-153 (Back, Escape, phone sheet) and OWN-154 (frame, sizes, which dialog uses which), with each other spec's Summary naming its own dialogs; Open question 28 there is the lone-Close question.

## The parts
| Part | File | What it gives |
|---|---|---|
| `DialogShell` (`<app-dialog-shell>`) | `dialog-shell.ts` | Material's `mat-dialog-title`, `mat-dialog-content`, `mat-dialog-actions` (end-aligned) around projected content and a `[dialogActions]` slot. Inputs: `title`, `closeButton` (✕), `form` (+ `submitted`, `nativeValidation`), `stackActions`. Takes no box (`display: contents`). |
| `ConfirmDialog`, `openConfirmDialog`, `confirmDialog` | `confirm-dialog.ts` | Title, optional body and muted note, way-out label (default Cancel), action label, `danger`, `focus` ('cancel' default / 'confirm'). `role="alertdialog"`, small size. Closes `true` (action), `false` (way out), nothing (Escape, Back, backdrop). |
| `DIALOG_WIDTH`, `dialogConfig(size, config)` | `dialog-sizes.ts` | The dialog motion, the size's width, `maxWidth: calc(100vw - 2rem)`, `autoFocus: 'first-tabbable'` (overridable). |

`AppDialog` (RJ 2026-12-01, PR #156) still gives every dialog Back-to-close and the phone bottom sheet; it finds the
shell's Material title and content for its drag zones, so nothing changed there.

## Conventions (*default, proposed*)

**Phone sheet height (H-1300, [[Your Decks Ownership View]] OWN-163; RJ 2026-12-09: "Same cap, fit content"):** on phones (40rem and below) every tall sheet (Add cards, Decks Filters, both import dialogs, New folder, the card sheets) has one height and top, `calc(100dvh - env(safe-area-inset-top) - var(--space-3))` (the [[Brief H-698 Card Dialog Mobile]] value: 12 px dimmed strip at 390 x 844), from one shared token; no `100svh`. Every content-height dialog (plain dialogs, the Collection place sheet) fits its content with that value as its maximum. The formula, the place sheet's cap, the kept keyboard rule and the import dialogs / Filters as sheets are *default, proposed*.
1. **Sizes:** `small` 28rem (confirmations, one-field forms), `medium` 32rem (a few fields or short information),
   `large` 40rem (pasted text: the import dialogs; the Import deck dialog opens `large` and `import-dialog.ts` resizes it to 45rem on desktop, H-453; the Collection import stays 40rem; both are tall sheets of the shared phone height (OWN-163, H-1300) on phones, 40rem and below; Import deck has no handle and no swipe-to-close, while Add to your collection is the handled sheet like New folder since H-1139 (RJ 2026-12-10); Back and Escape close them, H-772), `wide` 52rem (charts and tables: Deck stats). 30rem (Account
   Information, Move) became medium; Sign in, Sign out and Delete account, which had no width, got medium / small /
   medium.
2. **Action order:** at the end, the way out first (Cancel / Close / Not now / Keep editing), other choices next, the
   main action **last**.
3. **Emphasis:** the way out is a **text** button; other choices **outlined**; the main action **filled**, with
   `class="danger"` when it deletes or discards. The editor's Keep editing / Reload / Cancel were outlined: now text,
   like every other way out.
4. **A dialog with only Close:** kept as built (Rule check and Deck stats: filled Close; Account Information and Sign
   in: text Close). *Open question for RJ:* one style for a lone Close (text is the proposal).
5. **✕:** only on dialogs with no Cancel or Close in their actions. No plain dialog has one today, so none was added.
6. **Confirmations** are `alertdialog`s. Focus starts on the way out, except where the spec says otherwise (Lock in:
   the action, SHARE-029 d).
7. **Forms** in a dialog use `form` on the shell: content and actions share one `<form novalidate>`; Rename keeps the
   browser's own checks (`nativeValidation`, its Source link is `type="url"`).
8. **Titles** (RJ 2026-12-01, "headline font"): every dialog title is set in Archivo (`--font-display`) at 20 px, line-height 1.25; card dialogs keep the larger title (**Redesign B, 2026-12-04, *default, proposed*: the weight is 700 at normal width, it was 800, and the card dialog title is 26 px, it was 28**, see [[Redesign Option B 2026-12-04]] §1; RJ's "headline font" is unchanged). Dialogs grow with their content up to `calc(100svh - 4rem)` and only then scroll inside, with title and actions fixed. Selects in dialogs are Material selects (*default, proposed*). Built in H-788: `mat.dialog-overrides` subhead tokens plus a `.mat-mdc-dialog-title` font-stretch rule and the growth rule in `styles.scss`; the Move dialog's From and Printing are `mat-select`.

9. **Surface, corners and scrim (Redesign B, 2026-12-04; all *default, proposed*, RJ decided none of the values).** Menus and dialogs share one surface: a hairline edge and the deeper lift shadow, with the action buttons on their own ruled footer strip. A desktop dialog has **20 px corners** (`--radius-xl`); a phone sheet has 20 px top corners and square bottom corners; a menu has 14 px corners with rounded item rows inset from its edge. Buttons in dialogs use the 10 px control corner (`--radius-control`). The scrim is cooler and fades in on `--dur-med` and **out on `--dur-fast`**, so it reaches 0 no later than the surface leaves ([[Brief H-733 Motion Fluidity]] §10 rule 4). The dark dialog border token value changed with the new surface colours. Sheets are `width: 100%` of the overlay; in a 390 px desktop window with classic scrollbars a 10 px strip of page shows at the right (the reserved scrollbar gutter, an open item, RP-08); on real phones the sheet is 0 to 390.

## Dialogs the app opens on its own (H-1505)
A dialog that opens inside a route view transition crashed Chromium's renderer (H-1322, H-699), so each one waits.
Found by reading every `dialog.open` in `web/src/app` on 2026-12-24:

| Dialog | Opened by | Waits with |
|---|---|---|
| Set a password | a sign-in without a password | `routeSettled()` (H-1322) |
| Choose a username, Choose a new username | a sign-in, a released name | `routeSettled()` (H-1322) |
| What's new | a sync pass with an unseen release | `routeSettled()` (H-1507) |
| Finish signing in | an email link opened on another device | `routeSettled()` (H-1505) |
| Import deck | `/decks?import=1` | `readyForDialog()`, which uses `routeSettled()` (H-1505) |
| Add menu | `/collection?add=1` | `readyForDialog()` (H-1505) |
| Card dialog, reopened by Back | Collection and Deck detail | `routeSettled()` (H-699, H-1751) |

Two more can open without a press on the page. They don't wait, because no navigation has just finished:
- **The scan's card picker** (SCAN-053) opens after an uncertain read, on a scan screen that is already open.
- **Discard changes?** in the deck and trade editors also opens on the browser's Back. It holds that navigation until the
  player answers, so waiting for the navigation to end would never open it.

Every other dialog follows a press or a key. Notices (snack bars) are not on this list and don't wait.

## What uses what
- **ConfirmDialog:** Delete deck (DECK-082), Lock in (SHARE-021), test data Replace / Remove / Add notice (TEST-022,
  TEST-050, TEST-032), the editor's Discard changes, Overwrite or reload, Restore version (DECK-120, DECK-094, DECK-132).
- **DialogShell:** Sign in, Finish signing in, Sign out (`stackActions` while the unsynced warning shows), Delete
  account, Account Information, Username, Load test data, Rename deck, Rule check, Deck stats, Test draw ([[Test Draw]]), New / Edit folder, Move,
  Delete copies (no title: named by its question), the import Replace / Undo confirmation with its removal step.
- **Add cards element** ([[Card Search and Filters]] SEARCH-066 to SEARCH-069, H-1191): one shell, body and tile frame in `web/src/app/shared/add-cards/` for the Wishlist's Add cards, Collection's Search for a card (with its list footer) and the two trade pickers (Add your cards, Add `<friend>`'s cards); the deck editor keeps its own search (RJ). A card-sheet-family dialog (Back, swipe), so not `DialogShell`; what differs per host is SPEC-014's host table.
- **Left as they are, with reasons:** the card-sheet family (card dialogs, wishlist dialogs, version history, editor
  sheets, card filters, place rail: own layout and Back handling, per the brief); the phone Deck filters dialog
  (a tall sheet of the shared height, OWN-163, with a sticky footer, own head); the two import dialogs (`ImportDialog`, Import deck and Add to your collection: both tall sheets (OWN-163) on phones; Import deck with no handle and no swipe-to-close, *default, proposed*; Add to your collection with the handle and swipe since H-1139, RJ 2026-12-10, and with pinned
  actions and several content states styled by class; it opens at the `large` size; the deck kind is then resized to 45rem on desktop).
- Sign out and Delete copies were listed as confirm-style; they have states a yes / no question can't hold (Sync now,
  the copies stepper), so they use the shell with the same button rules.
