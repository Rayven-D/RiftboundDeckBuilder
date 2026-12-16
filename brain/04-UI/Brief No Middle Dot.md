---
title: Brief No Middle Dot - remove the "·" separator from the UI (idea B, layout does the separating)
status: approved
approved: "RJ 2026-12-11 (chat): idea B. Every per-string mapping below is *default, proposed*"
board: H-1210
source: "RJ 2026-12-11 (chat); [[Design Direction]]; specs listed in §5"
date: 2026-12-11
tags: [ui, brief, rj-requested, copy, typography]
---

# Brief No Middle Dot: remove the `·` separator from the UI

> **H-1420 (RJ 2026-12-13, "Bugs + all copy as proposed"):** strings in this note that changed since: the What's new meta line is the date only (no version number).

## Summary
- **RJ decided (2026-12-11, chat, verbatim):** on the card dialog line "Origins (OGN) · #042 · Epic": "why are there so many dots?"; then "yeah i hate it. i want to remove it. run a session detached from here to remove it with the UI-engineer"; after seeing three ideas: **"Go with idea B (layout does the separating) i like those chips too"**.
- **What idea B means:** chips, muted second lines and right alignment separate the parts. No glyph separates parts in page text. "|" is used only in browser tab titles, which are plain text.
- **What RJ was shown for B:** tab "Kennen Tempo | Rift Builder"; the deck source date on a second muted line; Trades row = bold name, status chip, time muted and right-aligned; select bar "3 cards selected" + "12 copies" chip; editor zone heading "Main Deck" + "37 / 40" chip; move dialog option = name left, muted "3 copies" right; chip = small neutral tint, about 12 px text, secondary text colour.
- **Inventory:** 121 user-visible dot lines in 57 files (§4; the 121st is the bundled `core/privacy/privacy-notice.md:3`, found by the H-1210 validation because the first grep skipped `*.md`), plus 6 code lines that parse the dot and must change with it. Excluded: 64 comment lines, 1 test harness, the H-1205/H-1206 card dialog line, and 54 `*.spec.ts` files (§6). All dots found are separators. None is a decimal point or a bullet.
- **Everything below the RJ lines is *default, proposed*:** the chip, which pattern each string gets, the 390 behaviour and the exact wording. RJ approves it through the PR.

Other options shown to RJ on 2026-12-11, not picked: A, plain words and commas only; C, a mix chosen per context.

## 1. The rules (idea B), *default, proposed*

| Rule | When | What builder does |
|---|---|---|
| **B1 Tab title** | `document.title` (route `title`, `Title.setTitle`) | `<page> \| Rift Builder`. More parts are joined the same way: `<name> \| Collection \| Rift Builder`. A tab title is plain text, so layout can't separate its parts. The pipe is the common web convention and doesn't clash with the en dash used for date ranges ("Nov 6 – Nov 8") or the breadcrumb `›`. Put the separator in one helper (for example `pageTitle(...parts)` with a `TITLE_SEP = ' \| '` constant). The breadcrumb parser in `app.ts` must use that helper (§3). |
| **B2 Label + count or qualifier** | A heading, label or sentence followed by a count, a status or a short qualifier | The label as plain text, then an **`app-meta-chip`** (§2) holding the count or qualifier: "Missing" [32 copies], "Main Deck" [37 / 40], "3 cards selected" [6 copies]. Several qualifiers become several chips in a row. |
| **B3 Item + attribute in a row** | List rows, dialog rows, select options: a name followed by a count, a code or a "needs / holds" phrase | The name on the left and the attribute in muted text, right-aligned (`display:flex; justify-content:space-between; gap: var(--space-3)`; the attribute uses `white-space:nowrap`, `font-variant-numeric: tabular-nums`, `color: var(--color-text-muted)`). Use a **muted second line** under the name instead when the row already has a trailing control (a stepper, a button or a count column) or carries two or more attributes. |
| **B4 Line of separate facts** | A meta line of independent items (source, pilot, link, verdict, date, status) | Each fact is its own item in a `display:flex; flex-wrap:wrap; align-items:center; gap: 0 var(--space-3)` row. Remove the `aria-hidden` dot spans. A date or time is muted. A status becomes a chip (B2). |
| **B5 Stacked parts** | One value split into parts (the tile count + "2 of 3 in this deck"; per-zone splits) | One part per line. Every line after the first is muted. The view model keeps the parts as separate fields or an array, never as one string to split later. |
| **B6 Plain-text fallback** | Strings that can't hold markup: `title` tooltips, `aria-label`, notices and snack bars, trade messages, clipboard text, native `<option>`, the mat-select trigger's default text | A comma, or brackets for a code: "Friends, 3 waiting"; "Kennen Tempo, needs 2"; "Ion Arc (OGN-012)". Never a dot. |

**Screen readers.** Remove every `<span aria-hidden="true">·</span>` and every `content: '·'`. A visual split can lose the pause in an accessible name, so `app-meta-chip` renders a visually hidden ", " before its text (input `lead`, default on). Rows built under B3 or B5 that become one accessible name (links, buttons, options) add a visually hidden ", " between the parts. Running text is then read as "Missing, 32 copies", "Kennen Tempo, needs 2 more". Where a visually hidden spoken text already exists (", 51 percent"), keep it and set `aria-hidden` on the chip.

**At 390 px.**
- Chip rows use `flex-wrap: wrap` and the chip uses `white-space: nowrap`, so a chip never breaks inside. If it doesn't fit, it wraps whole to the next line, left-aligned under the label.
- In a heading, the label and chip share the first baseline (`align-items: baseline`).
- B3 right-aligned attributes stay right while the name and the attribute fit. The name takes `minmax(0, 1fr)` and wraps (or keeps its existing ellipsis). Below the shared `PHONE` query (40rem), a row that also has a trailing control drops the attribute to the muted second line.
- In a Trades list row, the time stays at the top right and the status chip wraps under the name.
- B4 meta lines wrap whole items, never inside one.

## 2. The chip: `app-meta-chip` (new), *default, proposed*
No existing component fits:
- `app-count-badge` is the `×N` overlay on card art.
- `app-hidden-badge` is an outlined 600-weight badge with a border.
- The tag chips in `card-tags.ts` are outlined pills that look interactive.
- `app-status-label` and `app-deck-status-chip` carry ban and ownership meaning.

Builder adds one small component, `web/src/app/shared/meta-chip.ts`. It has inputs `text`, an optional `icon` (an `IconName`) and `lead` (the hidden comma, default `true`). It is not interactive: no hover, no focus.

| Property | Value |
|---|---|
| Token | new `--color-chip-bg: color-mix(in srgb, var(--color-text) 8%, transparent)` in `styles.scss`. One definition works in both themes because it follows `--color-text` |
| Text | `var(--color-text-muted)`, `var(--font-size-xs)` (12 px), weight 600, line-height 1.4, `font-variant-numeric: tabular-nums`, `white-space: nowrap` |
| Shape | `display:inline-flex; align-items:center; gap:2px; padding: 1px var(--space-2); border-radius: var(--radius-pill)` (Design Direction: small round count things stay fully round); icon 14 px |
| Forced colours | `border: 1px solid CanvasText` |
| Contrast, measured 2026-12-11 (WCAG) | muted text on the chip: dark 5.87 on bg, 5.24 on surface, 4.58 on raised and dialog; light 5.09 on bg, 5.45 on surface, 4.65 on raised. All ≥ 4.5. The chip fill against the page is 1.17 to 1.25. That is decorative, and allowed because the chip isn't a control and its text carries the meaning (1.4.11 doesn't apply) |
| Don'ts | never on card art; never the only cue for a state (an icon + text, as now); not for prices or stats |

## 3. Code that parses the dot (change with the strings)
| file:line | What it does | Change |
|---|---|---|
| `app.ts:179`, `:182`, `:191` | builds breadcrumbs by stripping " · Rift Builder" from the tab title and splitting on " · " | use the B1 helper's separator, or better, take the crumbs from route data |
| `shared/deck-detail/detail-view.ts:223` | `labelParts` splits a tile label on " · " | B5: the view model carries `count` and `total` as separate fields |
| `shared/deck-editor/editor-result.ts:31` | splits the ownership text on " · " to build the accessible name | build it from the parts array |
| `shared/import/import-confirm-dialog.ts:171` | strips " · has n" with a regex to get the place name | keep the place name as its own field |

## 4. Every string (idea B), *default, proposed*
Paths are under `web/src/app/`. [x] = an `app-meta-chip`. "2nd line" = a muted second line. "right" = muted and right-aligned (B3).

| file:line | Current | Proposed (B) | Layout | Spec pin |
|---|---|---|---|---|
| `app.routes.ts:12,18,23,29,36,43,48,57,63,113,120,126,131` | "Collection · Rift Builder" (13 route titles) | "Collection \| Rift Builder", "What's new \| Rift Builder", … | B1 | SPEC-012 LOG-002, AC 1 ("What's new · Rift Builder") |
| `pages/deck-detail/deck-detail.ts:428` | "`<deck>` · Rift Builder" | "`<deck>` \| Rift Builder" | B1 | SPEC-005 Open question 19 mentions "Deck not found · Rift Builder" (a reviewer's idea, not pinned) |
| `pages/deck-detail/deck-detail.ts:429` | "Deck detail · Rift Builder" | "Deck detail \| Rift Builder" | B1 | – |
| `pages/deck-editor/deck-editor.ts:370` | "New deck · …" / "Edit `<name>` · Rift Builder" | "New deck \| Rift Builder" / "Edit `<name>` \| Rift Builder" | B1 | – |
| `pages/deck-history/deck-history.ts:148` | "Version history: `<deck>` · Rift Builder" | "Version history: `<deck>` \| Rift Builder" | B1 | – |
| `pages/friend/friend-space.ts:142` | "`<name>` · `<page>` · Rift Builder" | "`<name>` \| `<page>` \| Rift Builder" | B1 | SPEC-018 FRND-001 ("{name} · Collection · Rift Builder") |
| `pages/collection/collection-page.ts:755` | "`<place>` · Collection · Rift Builder" | "`<place>` \| Collection \| Rift Builder" | B1 | SPEC-007 COLL-113 |
| `pages/trades/trade-detail.ts:212` | "`<heading>` · Rift Builder" | "`<heading>` \| Rift Builder" | B1 | – |
| `pages/trades/trade-editor.ts:233` | "Counter-offer / New trade · Rift Builder" | "… \| Rift Builder" | B1 | – |
| `app.ts:126` | rail tooltip "Friends · 3 waiting" | "Friends, 3 waiting" | B6 (tooltip) | SPEC-018 FRND-002 (a) (cited in code; the spec has no quoted dot string) |
| `shared/deck-detail/deck-missing.ts:42,66,70` | "Missing · 32 copies" | "Missing" [32 copies] | B2, chip inside the `h2` | SPEC-005 OWN-161 (b); AC 80, 86; Open question 24 |
| `shared/deck-detail/detail-view.ts:175,176` | section counts "· 39 cards · 12 available" | `<zone>` [39 cards] [12 available] ("locked in" in a locked deck); empty: [0 cards] | B2; return an array of chip texts | SPEC-005 OWN-011; AC 17 ("Runes · 12 cards · 6 available") |
| `pages/deck-editor/deck-editor.html:208` | zone heading "Main Deck · 37 / 40" | "Main Deck" [37 / 40] (no target: [37]) | B2 (RJ saw it) | SPEC-006 DECK-117 (the target; no dot quoted) |
| `pages/deck-editor/deck-editor.ts:350` | phone tray "Main Deck 37 / 40 · 52 cards" | "Main Deck" [37 / 40] … "52 cards" right | B2 + B3 (tray row `space-between`) | SPEC-006 DECK-112 ("Main Deck 37 · 52 cards") |
| `pages/deck-editor/deck-editor.html:169`, `shared/deck-editor/editor-legality.ts:79` | "`<verdict>` · 3 problems" | `<verdict>` [3 problems] ("1 problem") | B2; the chip stays `aria-hidden` like today | Brief H-706 B4 (no spec pin) |
| `shared/deck-detail/deck-card-content.ts:62` | "`<zone>` · `<count>`" | `<zone>` [2 of 2 available] | B2 | SPEC-005 OWN-033 |
| `shared/deck-detail/deck-card-content.ts:133` | group label "Owned · excluded from decks" | "Owned" [Excluded from decks] | B2 | SPEC-005 OWN-041; AC 2, AC 6; data contract |
| `shared/search/card-search-bar.html:94` | group button "Domain · 2" | "Domain" [2] inside the button | B2; a visually hidden ", 2 selected" | – (spec comments only) |
| `shared/trades/trade-screen.ts:36` | "Sending · 3 cards" / "Receiving · …" | "Sending" [3 cards] | B2 | SPEC-019 TRADE-016 |
| `shared/trades/trade-screen.ts:90` | "Counter-offer · round 2" | "Counter-offer" [Round 2] | B2; plain-text uses (the tab title) read "Counter-offer, round 2" | SPEC-019 TRADE-018 |
| `shared/trades/trade-screen.ts:641` | "Round 2 · Ana proposed (why)" | [Round 2] "Ana proposed (why)" | B2, chip first | SPEC-019 TRADE-112 ("Round `<n>` · `<name>` proposed") |
| `pages/deck-history/deck-history.html:91` | "Version 3 · Current" | "Version 3" [Current] | B2 | SPEC-017 HOME-023 ("Version 3 · Current") |
| `shared/deck-history/version-dialog.ts:40` | "`<when>` · `<label>` · Current" | `<when>` (muted), `<label>`, [Current] | B4 | – |
| `shared/friends/friend-view.ts:38` | "Friend · read-only" | "Friend" [Read-only] | B2 | SPEC-018 FRND-025; AC 15 |
| `shared/friends/friend-view.ts:50` | suffix " · You're offline" | [You're offline] with the `cloud_off` icon | B2 | – |
| `pages/home/home-page.html:61,85,113,139`, `pages/home/top-eight-example.ts:6` | caption "Rift Builder / Decks · example" | "Rift Builder / Decks" [Example] | B2 | SPEC-017 Home Page §panels (line 35), HOME-020…024; SPEC-004 CAT-080 |
| `pages/collection/collection-page.html:151,159` | count line "`<count>` · Used for decks · Hidden from friends" | `<count>` [✓ Used for decks] [Hidden from friends] (the icons stay) | B2; the `deck-status` spans become chips in a wrapping row; the live region still reads them | SPEC-007 COLL-112; AC 46 ("2 copies of 1 card · Used for decks") |
| `shared/collection/collection-view.ts:539` | card dialog heading "OGN-007a Showcase · 3 copies" | "OGN-007a Showcase" [3 copies] | B2 | SPEC-007 COLL-103; AC 34 |
| `pages/collection/collection-page.ts:520,521` | "3 cards selected · 6 copies" (phone "3 selected · 6 copies") | "3 cards selected" [6 copies] (phone "3 selected" [6 copies]) | B2 (RJ saw it) | SPEC-007 COLL-118 (e); AC 54, 56, 84; SPEC-018 FRND-047, AC 22 |
| `shared/wishlist/wishlist-page-view.ts:46` | "23 cards · 41 copies wanted" | "23 cards" [41 copies wanted] | B2 | SPEC-016 WISH-004 (b); AC 3, 23, 33; SPEC-014 SEARCH-051 |
| `pages/friend/friend-wishlist.ts:242` | "3 cards · 5 wanted" | "3 cards" [5 wanted] | B2 | – |
| `pages/deck-detail/deck-detail.html:163` | "34 of 66 copies available · 51%" | "34 of 66 copies available" [51%] (chip `aria-hidden`; the hidden ", 51 percent" stays) | B2 | SPEC-005 OWN-010 (f), OWN-101 (d), OWN-156; AC 28, 33, 36, 38, 80; Open question 10 |
| `pages/friend/friend-deck.ts:93` | "`<copies>` · 51%" | same as above | B2 | SPEC-005 OWN-101 (d) |
| `core/decks/deck-stats.ts:219` | "52 cards · Average might 2.2" | "52 cards" [Average might 2.2] | B2 | SPEC-005 OWN-129; AC 54; SPEC-006 DECK-145; SPEC-017 HOME-020, AC 5 |
| `shared/deck-editor/editor-draft.ts:341,342` | "Own 3 · 2 in deck · 1 free" | "Own 3" [2 in deck] [1 free] | B2; return parts (see §3, `editor-result.ts`) | SPEC-006 DECK-125, DECK-146, DECK-147; AC 50, 63, 65, 68; SPEC-015 COPY-077, AC 14 |
| `shared/trades/trade-screen.ts:395,400` | "4 of 5 can be sent · 1 in locked decks" / "Ana can send 3 · …" | "4 of 5 can be sent" [1 in locked decks] | B2 | SPEC-019 TRADE-011, TRADE-012; AC 1, 19; SPEC-014 SEARCH-064, SEARCH-065, SEARCH-066 AC 25 |
| `shared/wishlist/wishlist-page-view.ts:173` | "You own 1 of this printing · 3 in all" | "You own 1 of this printing" [3 in all] | B2 | SPEC-016 WISH-033 (f) |
| `shared/trades/trade-screen.ts:273,283,576,577` | "You give 2 · You get 1 (gift)" | "You give 2" "You get 1" [Gift] / [One-sided] | B4 items + B2 chip; plain-text uses: "You give 2, you get 1 (gift)" | SPEC-019 TRADE-014a, TRADE-016, TRADE-111, TRADE-112; AC 4 |
| `shared/sync/status-text.ts:12,16,22` | "Synced · 10:42", "Offline · changes are saved on this device", "… · 2 changes not synced yet" | line 1 "Synced" / "Offline"; 2nd line "10:42" / "Changes are saved on this device"; [2 changes not synced yet]. Plain-text uses (`sync.service.ts:106`): "Synced at 10:42, 2 changes not synced yet" | B5 + B2 / B6 | SPEC-010 SYNC-084, SYNC-126; AC 19, 41, 54, 83, 85, 86 |
| `shared/import/import-dialog.ts:459` | "… from 3 lines · 2 lines need fixing" | its own item: error icon + "2 lines need fixing" (keeps `.bad`) | B4 | – |
| `shared/collection/move-dialog.ts:55` | From: "Main binder · 3 copies" | "Main binder" … "3 copies" right | B3 | – |
| `shared/collection/move-dialog.ts:60,70` | mat-option "Main binder · 3 copies", "`<printing>` · 3 copies" | name left, "3 copies" right | B3 (RJ saw it); add a `<mat-select-trigger>` with the same layout, because the default trigger concatenates the text ("Main binder3 copies") | – |
| `shared/collection/move-dialog.ts:267` | `.dest-note::before { content: '·' }` | delete the `::before`; `.dest-note` becomes a 2nd line under `.dest-name` | B3 | – |
| `shared/collection/delete-copies-dialog.ts:38` | native `<option>` "`<place>` · 3 copies" | change it to a mat-select like the Move dialog (Dialog Conventions 8) with the B3 option; while it stays native: "Main binder (3 copies)" | B3 / B6 | – |
| `pages/collection/collection-page.ts:1754` | move item label "Ion Arc · OGN-012" | name with "OGN-012" on a 2nd line; where it is plain text: "Ion Arc (OGN-012)" | B3 / B6 | – |
| `pages/collection/collection-page.html:603` | "`<key>` · ×3" | `<key>` … "×3" right | B3 | – |
| `shared/collection/card-dialog.ts:274` | where-row "`<place>` · `<printing>`" + count column | `<place>` with `<printing>` on a 2nd line; the count column stays right | B3 (2nd line, because the row has a count column) | SPEC-007 COLL-116; AC 48 ("Main binder · OGN-012 2"); SPEC-015 COPY-070, AC 1 |
| `shared/collection/bulk-tags-dialog.ts:161` | "Staples · on 2 of 2 cards" | "Staples" … "On 2 of 2 cards" right | B3 | SPEC-007 COLL-027; AC 85 |
| `shared/collection/places-view.ts:303` | "Kennen Tempo · needs 2 more" | deck link … "Needs 2 more" right; accessible name "Kennen Tempo, needs 2 more" | B3 | SPEC-007 COLL-117, AC 50; SPEC-015 COPY-021, COPY-074 |
| `shared/deck-detail/copies-view.ts:131`, `detail-view.ts:348` | "Jinx Aggro · holds 2" | deck link (lock icon) … "Holds 2" right | B3 | SPEC-005 OWN-126, OWN-144; AC 51, 61, 63; SPEC-015 COPY-078, AC 15 |
| `shared/deck-detail/copies-view.ts:136` | "Showcase · 1 · not used for decks" | "Showcase" … "1 copy" right; 2nd line "Not used for decks" | B3 | same as above |
| `shared/deck-detail/detail-view.ts:330` | "Jinx Aggro · needs 2 · Locked, holds 2" / "… · Not locked" | deck link; 2nd line "Needs 2" [🔒 Locked, holds 2] or [Not locked] | B3 + B2 | SPEC-008 SHARE-043; AC 1, 2, 4, 8, 17, 22, 24; SPEC-005 AC 40 |
| `shared/deck-detail/detail-view.ts:313` | "OGN-012 Foil ×1 · Collector" | "OGN-012 Foil ×1" [Collector] (one chip per tag) | B2 | SPEC-005 OWN-041; AC 2 |
| `shared/deck-detail/detail-view.ts:288`, `deck-card-content.ts:416` | "2 of 3 in this deck · Main Deck 2 of 2 · Sideboard 0 of 1" | one muted line each: "2 of 3 in this deck" / "Main Deck 2 of 2" / "Sideboard 0 of 1" | B5 | SPEC-005 OWN-042; AC 4 |
| `core/decks/deck-ownership-view.ts:220` | tile label "1 of 1 available · 1 of 2 in this deck" | line 1 "1 of 1 available", 2nd line "1 of 2 in this deck" (tiles already show 2 lines) | B5; separate fields (see §3, `labelParts`) | SPEC-005 OWN-033; AC 4, 18; SPEC-008 AC 6 |
| `core/decks/deck-stats.ts:192` | "Fury: 1 of 4 (25%) · Outside this deck's domains" | as a visible legend row: 2nd line "Outside this deck's domains"; as plain text: "Fury: 1 of 4 (25%), outside this deck's domains" | B5 / B6 | SPEC-005 OWN-133 (b) |
| `shared/deck-detail/deck-dialogs.ts:265` | banned "`<card>` · Main Deck" | `<card>` … "Main Deck" right | B3 | – |
| `shared/import/deck-review.ts:374` | "`<card>` · Main Deck · `<wave>`" | `<card>`; 2nd line "Main Deck" [`<wave>`] | B3 + B2 | – |
| `shared/import/collection-add-dialog.ts:186` | "Ion Arc · OGN-012 · 2" (then − and +) | "Ion Arc", 2nd line "OGN-012"; the count is the stepper's value | B3 (2nd line, because of the stepper) | SPEC-014 SEARCH-065; AC 23 |
| `shared/import/fill-step.ts:27` | "Ion Arc · 2 · from Card Inbox" | "Ion Arc" (500) … "2" right; 2nd line "From Card Inbox" | B3 | SPEC-003 IMP-081 (b); AC 52, 55, 57, 60; SPEC-015 COPY-067, AC 26 |
| `shared/import/removal-step.ts:22` | "Ion Arc · OGN-012 · 1 more to remove" | "Ion Arc" [1 more to remove]; 2nd line "OGN-012" | B2 + B3 | SPEC-003 IMP-050, IMP-075, AC 51; SPEC-015 COPY-062, AC 10 |
| `shared/import/removal-step.ts:24` | "Main binder · has 1" (stepper) | "Main binder", 2nd line "Has 1", stepper right | B3 (see §3, `import-confirm-dialog.ts`) | same as above |
| `pages/trades/trade-cards.ts:103`, `shared/trades/trades.ts:120` | card label "Ion Arc · OGN-012" ("· no printing") | in lists: name, then the printing on the existing `.meta` line; in messages and notices: "Ion Arc (OGN-012)", "Ion Arc (no printing)" | B3 / B6 | SPEC-019 TRADE-150; AC 1, 2, 3, 5, 8, 24, 27 |
| `pages/trades/trade-editor.ts:403` | Review line "2 × Ion Arc · OGN-012" | "2 × Ion Arc", 2nd line "OGN-012" | B3; return parts | SPEC-019 TRADE-015 (Review; no dot quoted) |
| `pages/trades/trade-editor.html:167`, `pages/trades/trade-picker.ts:196` | meta "OGN-012 · 4 of 5 can be sent" | meta line items "OGN-012" and "4 of 5 can be sent" [1 in locked decks] | B4 + B2 | SPEC-014 SEARCH-064 (host table), SEARCH-066 AC 25; SPEC-019 TRADE-011/012 |
| `pages/trades/trade-detail.html:181` | "`<printing>` · `<available>`" | meta line items, as above | B4 | same as above |
| `shared/wishlist/wishlist-page-view.ts:62` | tile "Want 2 · OGN-012a Showcase" | "Want 2", 2nd line "OGN-012a Showcase" | B5 | SPEC-016 WISH-005, WISH-012, WISH-014; AC 4, 13, 32 |
| `shared/wishlist/wishlist-page-view.ts:215`, `wishlist-details.ts:168` (aria-label) | "Jinx Aggro · needs 2" | visible text is already two cells; accessible text "Jinx Aggro, needs 2" | B6 | SPEC-016 WISH-060, WISH-061; AC 5, 11 |
| `pages/deck-detail/deck-detail.html:111,113,125,131` | meta line "source · pilot · Source · legality · Rule check" | items in the existing flex row; gap raised to `var(--space-3)`; the `.sep` spans and text dots go | B4 | SPEC-005 OWN-156 (b) |
| `core/decks/deck-ownership-view.ts:476` | "1st, Riftbound Regional Championship: Europe · Nov 6, 2026 – Nov 8, 2026" | line 1 "1st, Riftbound Regional Championship: Europe"; 2nd line "Nov 6, 2026 – Nov 8, 2026" | B5 (RJ saw it); `sourceLine` becomes `sourceTitle` + `sourceDates` | SPEC-005 OWN-003; AC 11, 26; Design Direction "Deck source line" |
| `pages/trades/trade-detail.html:11,13` | header "Round 2 · 3h ago · Waiting for you" | items: "Counter-offer" [Round 2] (TRADE-018 text), time muted, status chip with its icon | B4 + B2 | SPEC-019 TRADE-018 |
| `pages/trades/trades-list.html:107,111` | "Ana · Round 2 · 3h" | **Ana** (bold) [status or Round 2] … time right, muted | B3 + B2 (RJ saw it) | SPEC-019 TRADE-111 |
| `pages/changelog/changelog-page.ts:24` | "Version 1.2 · Dec 3, 2026" | items "Version 1.2" and the date (muted) | B4 | – |
| `pages/home/top-eight-panel.ts:57` | "`<when>` · Top 8" | `<when>` (muted) [Top 8] | B2 | – |
| `core/decks/shared-pool.ts:470` | "Also in 1 other deck · 1 locked" | not shown since H-663: builder may delete it; if kept: "Also in 1 other deck, 1 locked" | – | SPEC-008 SHARE-042 (removed) |
| `pages/styleguide/styleguide-page.ts:67` | "Component preview · sample data, not real cards" | "Component preview" [Sample data, not real cards] | B2 | – (internal preview page) |
| `pages/styleguide/styleguide-page.ts:71,74` | sample source line, sample copies line | follow the real components (B5, B2) | – | – |
| `pages/styleguide/dialog-samples.ts:18`, `search-preview.ts:62` | "Dialog shell · m", "Card search · every group filled" | "Dialog shell (m)", "Card search: every group filled" | plain text | – |
| `core/privacy/privacy-notice.md:3` (bundled, rendered on /privacy by `shared/privacy/notice-markdown.ts` and `pages/privacy/privacy-page.ts:67`) | "Effective 2026-11-25 · Last updated 2026-12-10" | two lines, no glyph: "Effective 2026-11-25" then "Last updated 2026-12-10" (**B5 stacked**, decided by ui-engineer, *default, proposed*). In the .md: two paragraphs, a blank line between, "Effective 2026-11-25" and "Last updated 2026-12-10". The notice wording is RJ-approved, so only the separator goes; no words change. See the notes under the table | B5; the page puts the muted `.dates` style on both paragraphs (the template has `[class.dates]="$index === 1"`, which must become index 1 and 2), with a small gap between them (`var(--space-1)`) and `var(--space-5)` under the second | SPEC-010 SYNC-174 (b, c), AC 66; [[Privacy Notice Draft]] line 100 (`Effective \`[set on release: …]\` · Last updated \`[set on release: …]\``, H-1214) |

Count check: 121 visible dots on the rows above (several rows hold more than one line).

**Privacy notice notes (H-1213), for builder:**
- **Why two paragraphs:** `parseNoticeMarkdown` joins consecutive lines of a paragraph with a space, so two lines in one paragraph would render as one line. A blank line between them makes two `p` blocks; no parser change.
- **Page:** `privacy-page.ts` marks only block index 1 as `.dates`. Mark index 1 and 2, and give the first a bottom margin of `var(--space-1)` and the second `var(--space-5)` (today's `.dates` margin). The h1 stays first; nothing else moves. 390 and 1440 look the same (two short lines).
- **Release date stamp keeps working:** nothing replaces by line. `/release prep` replaces each "[set on release…" placeholder with the date, and `check-privacy-release.mjs` / `privacy-notice-checks.mjs` only search for the substring "[set on release" (and "[RJ", "[builder"). Two lines hold one placeholder each, so both are still found and replaced. The `.md` is CRLF; keep it.
- **Tests to update:** `privacy-page.spec.ts:11,40,45-47` and `tooling/privacy-notice-checks.spec.ts:23,28` use the one-line `SHIPPED_LINE`. Split it into an effective line and an updated line (replace each separately; `h1 + p.dates` is the effective line, `p.dates + p.dates` the updated line). Keep `'Last updated 2026-12-10'` replaced in `privacy-notice-checks.spec.ts:89`; it still matches. Do not add `
` to a replace string, because the file is CRLF.
- **Spec (spec-writer, H-1214):** [[Privacy Notice Draft]] line 100 becomes two lines with the same placeholders; SYNC-174 (c) and AC 66 quote "Effective 2026-11-25 · Last updated 2026-12-10": restate them as two lines.
- **Not bundled UI, left alone:** `web/public/fixture-cards/*.svg` use `·` inside fake card art ("OGN · 001 · Rare"). They are test fixtures served from `public/`, not from `web/src/app`; builder may leave them.

## 5. Spec-pinned strings, per spec (for spec-writer)
Each quoted string below contains a `·` and needs the idea B form. The quoted examples are what an AC checks. The visible text in the spec can describe the layout ("Missing" with a "32 copies" chip).
- **SPEC-005 Your Decks Ownership View:** OWN-003 source line (AC 11, 26); OWN-010 (f) / OWN-101 (d) / OWN-156 "… · 51%" (AC 28, 33, 36, 38, 80; Open question 10); OWN-011 section counts (AC 17); OWN-033 "… · 2 of 3 in this deck" (AC 4, 18); OWN-041 "Owned · excluded from decks", "×1 · Collector" (AC 2, 6, data contract); OWN-042 per-zone split (AC 4); OWN-126 / OWN-144 "· holds", "· not used for decks" (AC 51, 61, 63); OWN-129 "… · Average might" (AC 54); OWN-133 (b) "· Outside this deck's domains"; OWN-161 "Missing · n copies" (AC 80, 86; Open question 24); SHARE-043 rows (AC 40). Keep the existing "no '·'" rules (OWN-014a, OWN-112, AC around line 859); they already agree.
- **SPEC-006 Deck Import:** DECK-112 tray; DECK-125 / DECK-146 / DECK-147 "Own N · M in deck · F free" (AC 50, 63, 65, 68); DECK-145 summary line; Q6 note (line 42). DECK-149 "no '·'" already agrees.
- **SPEC-007 My Collection:** COLL-103 heading (AC 34); COLL-112 count line (AC 46); COLL-113 tab title; COLL-116 (AC 48); COLL-117 (AC 50); COLL-118 select bar (AC 54, 56, 84); COLL-027 bulk tags (AC 85).
- **SPEC-008 Shared Cards and Lock-in:** SHARE-043 "`<deck>` · needs n · Locked, holds h" (AC 1, 2, 4, 8, 17, 22, 24); SHARE-033/040 tile label (AC 6).
- **SPEC-010 Accounts and Sync:** SYNC-084 / SYNC-126 status text (AC 19, 41, 54, 83, 85, 86); SYNC-174 (b, c) and AC 66 date line "Effective … · Last updated …" (two lines).
- **SPEC-010-NOTICE Privacy Notice Draft:** line 100 "Effective … · Last updated …" (two lines; H-1214).
- **SPEC-003 Collection Import:** IMP-050 / IMP-075 removal lines (AC 51); IMP-081 (b) fill rows (AC 52, 55, 57, 60).
- **SPEC-012 Changelog:** LOG-002 tab title (AC 1).
- **SPEC-014 Card Search and Filters:** SEARCH-051 Wishlist count line; SEARCH-064 / SEARCH-065 / SEARCH-066 trade meta (AC 23, 25).
- **SPEC-015 Physical Copies and Folders:** COPY-021 / COPY-074 "needs m more"; COPY-062 removal; COPY-067 (AC 26); COPY-070 (AC 1); COPY-077 (AC 14); COPY-078 (AC 15).
- **SPEC-016 Wishlist:** WISH-004 (b) count line (AC 3, 23, 33); WISH-005 / WISH-012 / WISH-014 "Want n · printing" (AC 4, 13, 32); WISH-033 (f); WISH-060 / WISH-061 "· needs" (AC 5, 11). WISH-033 "no '·'" already agrees.
- **SPEC-017 Home Page:** panel captions "… · example" (line 35, HOME-020…024); HOME-020 "55 of 66 copies available · 83%", "31 cards · Average might 2.4" (AC 5); HOME-023 "Version 3 · Current".
- **SPEC-018 Friends and Visibility:** FRND-001 friend tab title; FRND-025 "Friend · read-only" (AC 15); FRND-047 select bar (AC 22).
- **SPEC-019 Trades:** TRADE-011 / TRADE-012 (AC 1, 19); TRADE-014a / TRADE-016 / TRADE-111 / TRADE-112 give/get summaries and headings (AC 4); TRADE-018 "Counter-offer · round n"; TRADE-112 "Round n · name proposed"; TRADE-150 card label (AC 1, 2, 3, 5, 8, 24, 27).
- **SPEC-004 Tournament Deck Catalog:** CAT-080 caption.
- **SPEC-001 Card Data Model:** CARD-058 AC 20 "Origins (OGN) · #012 · Epic": left to H-1205/H-1206.

**Pinned in a spec, but no matching dot in the code:**
- "Locked · n cards short": removed (SPEC-005 v0.16, SPEC-008 v0.6, SPEC-010 SYNC-074/077).
- "Also in N other decks · n locked": not displayed (SHARE-042).
- SHARE-043's old summary "Owned for decks X · Locked by other decks Y · …": now built as separate lines.
- SPEC-009 line 80 "Runes · `<n>` cards · not…": no such string in the code.
- HOME-020 "55 of 66 copies available · 83%": the deck tile renders the percent as its own element, with no dot.
- COLL-105 "· short" and "Free · No account · Stored in your browser": struck or gone.

These only need their text cleaned when the spec is next edited.

**Not UI (they stay):** specs and brain notes use `·` in their own prose: navigation orders ("Decks · Collection · Wishlist · Friends"), button pairs ("**Cancel** · **Send request**"), type lists, regex example columns and status lists.

## 6. Left with a dot, and why
- `shared/collection/collection-view.ts:206`, the card dialog details line "Origins (OGN) · #042 · Epic": **left to H-1205/H-1206** ("Origins (OGN) 042", with the rarity on its own line).
- 64 code comments (including `deck-editor.html:47` inside an HTML comment and `deck-detail.scss:180`): not shown. Builder may update the ones that quote changed strings.
- `pages/trades/testing/trade-harness.ts:200`: a test harness, not shipped UI.
- 54 `*.spec.ts` files: test expectations. Builder updates them with the strings.
- Specs and brain prose: see §5.

## 7. Acceptance (for the reviewer)
1. `grep -rn "·" web/src/app` with **no `--include` filter** (every file type bundled from `web/src/app`: `*.ts`, `*.html`, `*.scss`, `*.md`, `*.json`) returns only comments, `*.spec.ts`, the test harness and (until H-1205/H-1206 land) `collection-view.ts:206`. Also grep for the escapes `\u00b7`, `&middot;` and `&#183;` (none today). Then open /privacy: the two date lines show with no dot (L-022).
2. Tab titles read "`<page>` | Rift Builder", and the desktop breadcrumbs are unchanged (1440, `/decks/<id>`, `/friends/<uid>/collection`, `/collection` in a folder).
3. 1440 and 390, both themes:
   - deck detail: the source date on a muted second line, the meta line without dots, the Missing heading "Missing" + chip;
   - deck editor: the zone heading "Main Deck" + "37 / 40" chip;
   - Collection: the select bar "3 cards selected" + chip, and the place count line with chips;
   - Trades: the list row with a bold name, a status chip and the time right-aligned (at 390 the chip wraps under the name and the time stays top right);
   - Move dialog: the open options and the closed trigger both show the name left and "3 copies" right, with no run-together text.
4. Chip contrast measured ≥ 4.5:1 on surface, raised and dialog in both themes. Forced colours shows a chip border.
5. Screen reader (accessibility snapshot): "Missing, 32 copies", "3 cards selected, 6 copies", "Kennen Tempo, needs 2 more". No dot characters and no run-together words in names.
