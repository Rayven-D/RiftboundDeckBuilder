---
tags: [ui, build, trades]
board: H-834
date: 2026-12-06
specs: ["[[Trades]]"]
brief: "[[Brief H-830 Friends and Trades]]"
---
# Trade screens build (H-834)

Built from SPEC-019 0.1.5 (TRADE-004…019, 030…037, 064, 065, 099, 101, 102, 110…115, 150) and the H-830 brief §7, on top of the H-880 back end (`TradesService`, the callables, `viewerSides`, `swappedRevision`, `tradeErrorText`). Needs RJ's review (`needs-RJ`). Contract: [[API Contracts]] "Trade screens". The two-user e2e: [[Browser Tests]] "On the emulators".

## What is where
- **Routes:** `/friends/trades/new` (`with`, plus `card` + `ask` or `card` + `printing` + `count` from H-860's links), `/friends/trades/:id/counter` and `/friends/trades/:id`, with a "Trades" breadcrumb. The H-860 placeholder is gone; the Friends list's **Trade** button is on (`TRADES_BUILT`).
- **Trade screen** (`pages/trades/trade-editor.*`, new and counter): Sending and Receiving columns from the viewer's side, each with its "sends nothing" box, **Add your cards** / **Add `<friend>`'s cards** pickers, lines with stepper, ✕, counts, "From Card Inbox" or the deck warning, the One-sided line when a box is ticked, and the **You give a · You get b** bar (sticky below 64rem, above the tab bar on phones). **Review trade** opens the Review dialog (One-sided tag and sentence, Back, Send). Leaving with changes asks first (TRADE-017).
- **Trade page** (`trade-detail.*`): title "Trade from / with `<friend>`", round, time, status, the One-sided tag and sentence for both people, read-only columns ("Nothing" for an empty side), **Decline · Counter · Accept trade** (or **Cancel trade** for the proposer) with the TRADE-018 confirms, the failed-accept alert with Counter and Decline, the live-change alert with **Show it** (TRADE-115), "Taken from" / "Added to Card Inbox" from my receipt (TRADE-114) and History rounds (TRADE-112).
- **Trades tab** (`trades-list.*` inside the Friends page): Waiting for you (Review), Waiting for friends (View, Cancel trade), History (20 at a time, Show older trades), empty state, skeleton, load failures with Try again.
- **Notices** (`core/trades/trade-notices.ts`): the sign-in notice with **View trades** and **Dismiss** (TRADE-110a) and the other party's accept / decline / counter / cancel notices with **View** (TRADE-113).

## Choices to confirm (default, proposed)
1. The pickers are a name-search dialog (per printing, counts, locked reason, up to 60 shown, search narrows), not the brief's `app-card-search` add mode with filters (follow-up H-864).
2. A Receiving line's maximum is the larger of what the friend's view shows and what the friend offered in this trade (`allowedReceive`); the server checks the real count.
3. The sign-in notice is decided once, at the listener's first result; if the user is on `/friends/trades` then, it isn't shown later in that session.
4. After a failed accept, **Counter** opens the counter screen with both sides cut to what can be sent now (a line at 0 dropped).
5. Live-change texts I added beyond the spec's list: "`<friend>` accepted this trade." and "`<friend>` declined this trade.".
6. The accept notice's action is **OK** (no Undo, TRADE-036), not View.
7. The giver's lines on the trade page read "N available" (or "You have N available" when short).
8. A round closed by the system reads e.g. "Round 1 · cancelled (you're no longer friends)".
9. The One-sided tag uses the `redeem` (gift) icon.

## Found while building
- A cold load of a friend page could stay on the skeleton (FriendViews cleared views when the uid arrived late): fixed in H-865 at the cause. The trade screen's workaround (opening an emptied view again) is gone; it opens the friend's view once the uid is known and again after an account switch.
- On a cold load `TradesService.me()` is null at first, so the History read waits for it (it showed "Couldn't load your trade history" before).

## Screenshots
`brain/04-UI/screenshots/H-834/` at 1440 and 390 (emulators, two test accounts with the Small test set): `trade-new`, `trade-one-sided` (Ari1 sends nothing, a gift), `trade-picker`, `trade-review-gift`, `trade-detail-gift` (One-sided for the receiver, "Nothing" column), `trades-list` (Waiting for you with the One-sided tag, History) and `signin-notice`.
