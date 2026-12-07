---
title: Critique - Friends and Trades as built (2026-12-06)
status: review done; builder rows H-900…H-914, H-919; RJ proposals H-915, H-916; spec-writer H-917, H-918
date: 2026-12-06
tags: [ui, critique, accessibility, friends, trades]
source: "RJ (2026-12-06): \"Run the ui builder on it for any improvement\"; [[Friends and Visibility]] SPEC-018; [[Trades]] SPEC-019; [[Brief H-830 Friends and Trades]]; [[Design Direction]]"
---

# Critique: Friends and Trades as built (2026-12-06)

> **Summary.** The feature reads well. The Friends page, the read-only friend space, the trade screen and the one-sided labels follow the brief closely. Hide and Lock stay separate, and nothing hidden is dimmed. **3 major problems:** (1) trade notices never close by themselves, the live ones have no Dismiss, and they cover controls, including the open card dialog's Previous / Close and the deck page's More actions (a real click was blocked); (2) the friend collection's place rail links point to **your own** Collection (`/collection?in=…`), so Back, open-in-new-tab and copy-link leave the friend's space; (3) a friend's deck with hidden cards says **"Not legal in Standard today"**, which is wrong for the owner and misleading for the viewer. Also 2 WCAG 2.5.3 (Label in Name) failures, a dark-mode segmented control at 1.13:1, Decline not shown in danger colour, History rounds with no expand cue, and trade lines that wrap to 5 lines on phones.

## 0. How this was seen
- **Running app, real data:** `ng serve --configuration emulators` on port 4330 against the Auth, Firestore and Functions emulators (`demo-rift-builder`). It was seeded the way `web/e2e/trades-two-user.emu.ts` does: 4 fresh accounts (Ana, Bo with the Small test set each; Cyrus, Dee empty). Ana and Bo are friends, Cyrus asked Ana, and Ana asked Dee. Ana wished for a card. Bo sent Ana a trade from her wishlist (waiting for Ana), and Ana sent Bo a gift, which Bo then accepted in the browser. Bo hid one card (Gilded Warden 7, in two decks) and one deck (Generated Locked B).
- **Widths:** 1440 × 900 and 390 × 844 in light and dark. A second isolated browser context opened at about 929 px wide, so the Bo views (hide controls, gift, accept) are at about 929, then 390 and 1440.
- **Screenshots** (git-ignored, under the main checkout): `G:\Projects\RiftboundDeckBuilder\.playwright-mcp\fr\`: `fr-signin-notice-1440-dark.png` (light, despite the name), `friends-1440-light.png`, `trades-1440-light.png`, `trade-incoming-1440-light.png`, `trade-counter-1440-light.png`, `trade-picker-1440-light.png`, `friend-collection-1440-light.png`, `friend-collection-inbox-1440-light.png`, `friend-card-dialog-1440-light.png`, `friend-decks-1440-light.png`, `friend-deck-1440-light.png`, `friend-deck-main-1440-light.png`, `notice-covers-deck-actions-1440-light.png`, `own-deck-menu-hide-929-light.png`, `own-card-dialog-hide-929-light.png`, `own-card-dialog-hidden-929-light.png`, `own-deck-hidden-929-light.png`, `friend-wishlist-929-light.png`, `gift-incoming-929-light.png`, `gift-accept-confirm-929-light.png`, `gift-accepted-929-light.png`, `live-notice-accepted-1440-light.png`, `friend-decks-hidden-1440-dark.png`, `friend-deck-hidden-1440-dark.png`, `friend-deck-390-dark.png`, `account-menu-390-dark.png`, `friends-390-dark.png`, `friends-390-dark-b.png`, `trades-390-dark.png`, `trade-new-390-dark.png`, `trade-picker-390-dark.png`, `trade-new-line-390-dark.png`, `discard-or-trades-390-light.png`, `friend-wishlist-390-light.png`, `trades-bo-1440-light.png`, `focus-tab-1440-light.png`.
- **Not seen in the browser** (judged from code and brief only, or not judged): the Add friend dialog's error states, the Remove friend confirm, the Review trade dialog, a counter with "changed" / "new" tags, the accept-time "card is gone" alert, offline and load-failed states, the no-username state, Collection Select mode with bulk hide, the folder dialog's Hide switch and the rail's hidden glyph, 1024 and 768, touch-pointer sizes (the browser reports a fine pointer, so the 44 px coarse rules weren't exercised), and forced colours. Reduced motion was checked in the CSS only (the refresh spin and the badge fade both stop).
- During the session a concurrent builder edit (H-272) broke the dev build twice. The Vite error overlay was removed by script and one page reload came from HMR. Neither is a Friends finding.

## 1. What works (keep it)
- **The badge** (red, ringed, "Friends, 2 waiting for you") on the sidebar item, the phone avatar and the account-menu item, and the account tab active on `/friends/**` at 390. The phone menu has the separate Friends group (4 dividers).
- **The friend space** makes "not yours" clear: the friend's name as `h1` and in the breadcrumb and title, the "Friend · read-only" tag, no edit controls, and Friends stays active in the nav. "Boyxvm has 375 copies of 50 cards" reads well.
- **"2 cards hidden"** with `visibility_off` on deck tiles and the deck page, and it never names the card. Hidden decks leave no trace.
- **Hide controls:** the deck More actions item sits after Rename. The card dialog's Friends section and the "Hidden from friends" tag in the lead block (icon + text, not dimmed) work, and so does the tile's eye-off badge.
- **One-sided trades are clear to both people:** the One-sided tag, "A gift from Anayxvm: you send nothing back.", the "Nothing" panel with `redeem`, and the gift confirm line "A gift: 1 card arrives in your Card Inbox and nothing leaves your collection."
- **Locked copies are shown, never hidden**, in the pickers ("0 of 1 can be sent · 1 in locked decks" with a lock and a reason), and Add uses `aria-disabled` with `aria-describedby`.
- **The live notice** "Boyxvm accepted your trade." arrives within a second of the accept.
- Focus rings are visible on the tab track and buttons, and keyboard order on `/friends` runs Add friend → Copy → tabs → rows. The console showed 0 errors.

## 2. Findings (by severity)

### Major
**M1. Trade notices cover controls and some can't be closed** (H-900, H-901, H-916). The sign-in notice (`info`, no timer) and the TRADE-113 live notices (`info`, only **View**, no Dismiss) stay until acted on, at the top centre, above everything:
- At about 929 px it sat over the deck title row. Playwright's click on **More actions** failed with "trade-notice … intercepts pointer events" (`notice-covers-deck-actions-1440-light.png`).
- It sits **above an open dialog**: the card dialog's Previous card button was hidden under it (`friend-card-dialog-1440-light.png`), and "Hidden from friends." covered the card dialog's title.
- At 390 the live "accepted your trade" notice covered the `h1` and **Add friend** for over a minute with no way to close it except View (`friends-390-dark-b.png`).
- Fix now (builder): a Dismiss on every trade notice (H-900), and notices never over an open dialog's controls (H-901). The timing and placement are RJ's call (H-916, below).

**M2. The friend collection's place rail links go to your own Collection** (H-902). In the friend's space the rail's links have `href="/collection"`, `/collection?in=none`, `/collection?in=decks` and `/collection?in=f_test01`. A plain click is intercepted and works in place, but the URL never changes, so **Back** doesn't return to the last place, and middle-click, open in new tab or a copied link opens **your** Collection. The friend's folder ids also end up in a link into your own space.

**M3. A friend's deck with hidden cards claims "Not legal in Standard today"** (H-915, RJ). After Bo hid one card, both of Bo's visible decks show "Not legal in Standard today" on the tile and the deck page (`friend-decks-hidden-1440-dark.png`, `friend-deck-hidden-1440-dark.png`). Before the hide they read "Not fully checked". The deck is unchanged for Bo, so the line is wrong about it, and it hints that something was removed. This is a behaviour question (what legality a viewer sees when the view is partial), so it's a proposal for RJ.

### Accessibility (WCAG 2.1 AA)
**A1. Label in Name (2.5.3, Level A) fails twice** (H-903, H-904).
- Friend card dialog: the visible text is "Ask for this card", but the accessible name is "Ask Boyxvm for Cinder Warden 3 (GNA-003a)". The name doesn't contain the visible words, so "click Ask for this card" fails in voice control. SPEC-019 AC 24 names the button **Ask Ari for this card**.
- Friend wishlist tile: the visible text is "Trade", but the accessible name is "Offer Ashen Gambit 31 to Anayxvm".

**A2. The active segment of a segmented track in dark is 1.13:1 against its track** (H-909): `--color-surface` rgb(29,33,38) on `--color-surface-raised` rgb(38,43,49). Only the text colour and weight change marks the current tab, which fails 1.4.11 for the selected-state indicator. This applies to the Friends | Trades tabs and the friend's Collection | Decks | Wishlist sub-nav (`trades-390-dark.png`). The shared Card / List toggle (`deck-detail-sections.scss` `.view-toggle`) uses the same tokens, so it shares the problem. Light mode is fine (white on grey).

**A3. Decline isn't shown as a danger action** (H-905). `trade-detail.scss` `.danger-text { color: var(--color-danger) }` loses to Material's outlined-button label colour, so Decline renders like Counter (`trade-incoming-1440-light.png`). The brief §7.5 has Decline "outlined, danger text". Colour isn't the only signal here (the label says it), so this is a consistency and hierarchy fix, not a WCAG failure.

**A4. History rounds have no expand cue** (H-906). `summary { display: flex }` removes the native disclosure triangle, so "Round 1 · Boyxvm proposed" looks like plain text with a pointer cursor. Nothing tells you it expands. Keyboard users get an expandable control with no visible state.

### Layout and polish
**P1. Trade lines on phones wrap into 5 lines** (H-907). At 390 the stepper (3 × 40 px) and ✕ keep their row, so the text gets about 100 px: "Ashen Current / 41 / GNE-005a · 2 of / 2 can be sent / From Card / Inbox" (`trade-new-line-390-dark.png`).

**P2. The trade picker scrolls sideways by 8 px at 1440** (H-908). `mat-dialog-content` has scrollWidth 636 and clientWidth 628, and a horizontal scrollbar shows under the results (`trade-picker-1440-light.png`).

**P3. Icons sit 3 px above their labels** in the new buttons (H-910): Add friend, Copy, Add your cards / Add Boyxvm's cards, Trade, Trade with Boyxvm, Ask for this card, Hide from friends / Show to friends, and the wishlist Trade. Measured: icon middle 368 vs text middle 371. Decks and Home use `matButtonIcon` and line up.

**P4. "As of 08:15 PM"** (H-911). The leading zero comes from `hour: '2-digit'` in `asOfTime()`, while the account menu says "Synced · 8:19 PM".

**P5. The trade page says "Waiting for you" twice** (H-912): once in the meta line under the title and again as the action bar's label. The editor's bar carries "You give 1 · You get 1" there, which is more useful.

**P6. The accepted trade's receipt floats** (H-913). "Added to Card Inbox" sits alone between the panels and History (`gift-accepted-929-light.png`). It belongs to the Receiving panel and could link to Card Inbox.

**P7. The phone action bar on the trade screen is 2 rows, about 100 px** (H-914): the summary on one line, then Cancel and Review trade. With the tab bar under it, about 180 px of a 844 px screen is chrome (`trade-new-390-dark.png`). The brief §7.1 has one 64 px row: summary and Review trade. Back and "← Trades" already cancel.

**P8. A friend's deck page stacks two headers** (H-919). It shows ← Friends, the friend's name, the tag, Refresh, Trade, ⋮, then the sub-nav, then "← Boyxvm's decks", then the deck title with a second ⋮. At 1440 the deck title starts at y ≈ 364, and the two ⋮ buttons do different things 230 px apart (`friend-deck-1440-light.png`).

### Copy (spec strings, so they go to spec-writer)
- **C1.** The picker says "0 of 1 can be sent · 1 in locked decks" and then "All 1 are in locked decks." That's ungrammatical at 1 and repeats itself (H-917). SPEC-019 TRADE-011 has the string.
- **C2.** The incoming trade line says "GNC-004a · 1 available", but the editor says "1 of 3 can be sent · 2 in locked decks" for the same copy. One phrase for the same fact would help (included in H-917).
- **C3.** The friend row has no "Trade waiting for you" chip (brief §4.1). SPEC-018 FRND-005 never picked it up, so you have to open the Trades tab to see which friend is waiting on you (H-918).
- **C4 (idea, not filed).** The sign-in and live notices say "sent you a trade." / "accepted your trade." even for a gift. "Anayxvm sent you a gift." would match the One-sided language. This is a TRADE-110a / TRADE-113 copy choice, *default, proposed*. Raise it with RJ if he wants it.

## 3. Rows filed
Builder: H-900 (Dismiss on live notices), H-901 (notices never over dialogs), H-902 (friend rail links), H-903 (Ask label in name), H-904 (wishlist Trade label in name), H-905 (Decline danger colour), H-906 (History expand cue), H-907 (phone trade lines), H-908 (picker overflow), H-909 (dark segment contrast), H-910 (icon alignment), H-911 (As of time), H-912 (no duplicate status in the bar), H-913 (receipt placement), H-914 (one-row phone bar), H-919 (compact friend deck header).
RJ: H-915 (legality on a friend's deck with hidden cards), H-916 (trade notice timing and placement).
spec-writer: H-917 (locked-copy wording), H-918 (Trade waiting chip on the friend row).
