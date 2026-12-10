---
tags: [spec]
id: SPEC-008
version: 0.9
status: superseded
superseded_by: "[[Physical Copies and Folders]] (SPEC-015)"
depends_on: [SPEC-001, SPEC-003, SPEC-005, SPEC-006, SPEC-007, SPEC-010]
research: ["[[Physical Copies Across Decks]]", "[[Deck Construction Rules]]"]
decisions: ["[[ADR-0005 MVP Product Defaults]]", "[[ADR-0006 Two Imports - Collection and Decks]]"]
ui: ["[[Decks]]"]
board: H-058, H-097, H-076, H-252, H-157, H-256, H-383, H-662, H-663, H-664, H-666, H-670, H-671, H-674, H-675
as_of: 2026-11-26
---
# SPEC-008: Shared Cards and Lock-in

## Summary
> **v0.9 (H-703, RJ 2026-11-28, chat, [[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]] §3 and answers parts 1 and 2): this spec is SUPERSEDED by [[Physical Copies and Folders]] (SPEC-015).** Nothing below is in force; it is kept for history and for the IDs other specs still cite. What replaced what:
> - **Shared pool** (SHARE-010…015, SHARE-031, `available(D, k)`, "unlocked decks reserve nothing") → **physical copies**: each copy is in one place and decks hold their own copies (COPY-001…008); the deck view's pool is **held(D, k)** (COPY-079).
> - **Card-name locks** (section I, SHARE-080…095, the derived deck lock, partial locks, the per-name control) → **withdrawn**; **locks are per deck only** (COPY-050…057; RJ: "let's just keep it to the decks now").
> - **Counted zones and need** (SHARE-001, 003, 005, 006) → COPY-005, COPY-008 (same rules).
> - **Lock in / Unlock** (SHARE-020…029, 096, 097) → COPY-052, COPY-053 (the RJ-approved "Can't lock. Missing `<x>` cards." and "Can't lock. `<reason>`." notices and "`<deck name>` is locked in." carry over; the confirmation and unlock texts are reworded, *default, proposed*).
> - **Delete with Undo keeps the lock** (SHARE-024) → COPY-055 (copies freed when the Undo window ends).
> - **Removal confirmations** (SHARE-087…091, `lockLosses()`) → COPY-061…065 (Card Inbox first, then the user picks; repair after a sync).
> - **Display** (SHARE-040…044, 050, 051, 053) → SPEC-005 v0.23 and COPY-070…081; "Could fit in" → "Decks that need this card" (COPY-074).
> - **Storage** (`StoredDeckLocks` v2, SHARE-060…065) → v3 per deck (COPY-102); migration COPY-090…096.
> - **Neutrality** (SHARE-052, SHARE-095) → COPY-039.

- **"Can't lock" notice (v0.7, H-670, RJ 2026-11-26, chat):** pressing the lock toggle on a deck that is not complete locks nothing and shows "Can't lock. Missing `<x>` cards." (`x` = the deck's missing copies, RJ's choice; "1 card"); pressing "Lock these copies" on a name that is not fully available shows "Can't lock. Missing `<x>` copies." ("1 copy"). The visible reason line "Lock in needs every card available: n cards short" is removed ("Remove it to save space"); the string stays as hidden screen-reader text (SHARE-020, SHARE-096). The apostrophe and the final period are builder formatting, not RJ's typing. Notices open at the top of the page (SPEC-010 SYNC-161).
- **v0.8 (H-674, H-675, RJ 2026-11-26, chat, multiple choice):** (1) **RJ approved the card-name lock wording "as built"** ("Approve as built"): the removal dialog (title "Unlock cards in your decks?", intro, per-deck lines, "'`<deck>`' will no longer be locked.", button "Unlock and continue"), the sync notice "Locks removed after a change on another device." with its per-deck lines, the card dialog buttons "Lock these copies" / "Unlock these copies", and the auto-lock and partial-unlock snack bars (SHARE-029, 088, 091, 094; Open questions 8 (a), 9 (labels and snack bars), 14 closed). (2) **Other lock-blocking reasons now show a notice** ("Yes, show a notice", Open question 17 closed): pressing the deck toggle or the card-name Lock control while it is blocked for read-only, locks unreadable, ownership unavailable or no cards shows "Can't lock. " followed by that reason's existing sentence; a save in progress shows nothing (new SHARE-097, ACs 40, 41). The exact strings come from existing text and are builder defaults for RJ to confirm.
> Read this first. Full detail below only if needed.

**v0.6 (H-664, RJ 2026-11-26, in chat) changes the lock model. Read this block first; where it conflicts with the older Key rules below, v0.6 wins (the older bullets are marked "v0.6:" where they changed).**
- **The lock is now per card name, per deck (section I, SHARE-080…095).** A **name lock** (deck, `cardKey`) reserves that deck's required copies of the name from the shared pool, so other decks can't count them. It is allowed only when the name is **fully satisfied** for that deck (every required copy available, "fully coloured in"; SHARE-081). It is independent of the deck's own lock status.
- **The deck lock is derived:** a deck is locked **exactly when every card name in it has a name lock** (SHARE-083). The last name lock locks the deck automatically; the deck lock toggle (H-662) locks every name at once and unlocking a locked deck removes **only that deck's** name locks (SHARE-084). Unlocking one name of a locked deck leaves the deck not locked and its other names locked (SHARE-085; RJ 2026-11-26, chat, Open question 7 resolved).
- **A locked name is never short.** The "Locked · n cards short" state, the "stays locked and flagged" rule and the "will be n cards short" warnings are **removed** (SHARE-033, SHARE-034, SHARE-050 rewritten). Replaced by: **removing copies takes free copies first; only if that would drop a lock below its deck's need does a confirmation list the decks and names it unlocks** (SHARE-087…090). A change from another device that leaves a locked name short **unlocks it with one combined notice, no dialog** (SHARE-091, replaces SYNC-074).
- **Storage:** `StoredDeckLocks` `schemaVersion: 2`, entries per (deck, name); a v1 deck lock migrates to a lock on every name of the deck (SHARE-092). The Firestore `state/locks` document changes shape (SPEC-010 SYNC-017).
- **UI:** the per-name Lock / Unlock control is in the **card dialog only**; Deck detail tiles and rows show only a small lock icon for a locked name, no other text (SHARE-094).

**Purpose:** a user's decks draw on one physical collection. Every deck shows which of its cards other
decks also use (which decks, how many each needs). A **complete** deck can be **locked in**: its copies
then stop counting toward any other deck until it is unlocked or deleted (RJ, ADR-0006 "Shared cards, lock
in and runes").

**Key rules**
- SHARE-001/002/006: counted sections are **Legend, Chosen Champion, Main Deck, Battlefields, Runes,
  Sideboard** (v0.4: Runes too, RJ 2026-11-24; SPEC-009 withdrawn); one pool per `cardKey` (card name)
  across all printings and all decks.
- SHARE-004: the pool is SPEC-007 `ownedForDecks` (excluded-tag copies never count).
- SHARE-010/011: **available(D, k) = ownedForDecks(k) − lockedByOthers(D, k)**, where lockedByOthers is
  the copies of `k` held by the name locks of decks other than D (v0.6: per name, not per deck). This replaces `ownedForDecks` as SPEC-005's pool.
- SHARE-012: **unlocked decks reserve nothing**; each sees the full available count. Which other decks use a card is shown in the card dialog or panel only (SHARE-043); **v0.5: not on the Deck detail tile or row** (SHARE-042).
- SHARE-014/020: Lock in needs a **complete** deck (at least one card, every card fully available, runes
  included), readable ownership and locks, and a writable deck. No legality needed. An empty deck can't be
  locked ("Lock in needs at least one card", v0.4).
- SHARE-024/025: Delete releases all the deck's locks when its 10 s Undo window ends (v0.7, RJ 2026-11-26: Undo restores the deck **still locked**, older locks win); a locked deck's cards
  can't be edited (v0.6: "locked deck" = every name locked, SHARE-083). **v0.4.5 (H-252, RJ 2026-11-25): a lock freezes the cards only.** Rename (name, description,
  source) works at any time on every deck, locked and tournament decks included (SHARE-025, SPEC-006 DECK-081).
- SHARE-029 (v0.4.5, new): feedback after Lock in and Unlock ("… is locked in.", "… is unlocked. Its cards count
  toward your other decks again.", no Undo), the "Locking in…" state, and a visible reason line while Lock in is
  disabled (SHARE-020).
- SHARE-020/041 (v0.4.9, H-662, RJ 2026-11-26): on Deck detail the lock is an **icon-only toggle after the deck name**; no "Locked" badge, no lock date, no Lock in / Unlock button in the header. The tile badge is unchanged. `lockedAt` stays in the data.
- SHARE-030…032 (v0.6: rewritten): a name lock's `lockedAt` orders locks **only to settle a conflict** (two locks that together hold more than is owned, which a sync from two devices can produce): the **earlier lock keeps its copies, the later is dropped**. A lock never yields to an unlocked deck. SHARE-033 (a locked deck that falls short stays locked, flagged "N cards short") is **withdrawn in v0.6**: a locked name always holds its full need.
- SHARE-034 (v0.6: **replaced** by SHARE-087…090): the "will be n cards short. It stays locked." warning and the "is now n cards short" notice are gone. A change that would take copies a name lock holds shows a confirmation listing the decks and names it unlocks; a change from another device unlocks them with a notice (SHARE-091). *(v0.3 to v0.5 text, history: the warning sat inside each confirmation and read "… will be `<n>` cards short. It stays locked.")*
- SHARE-051 (v0.2): each deck is in exactly one ownership group: Locked, Ready to build,
  Partly available or None available; an empty deck is None available. **v0.4.2:** when ownership is
  unavailable the group is `unavailable` (matches no ownership option), see SHARE-053. **v0.6:** Locked means every name is locked (SHARE-083); there is no "locked and short" deck.
- SHARE-053 (v0.4.2; **RJ, 2026-11-25, in chat**): when ownership is unavailable (SPEC-005 OWN-062/063) a stored lock is
  still shown: "Locked" badge, lock filter works, Unlock works, Lock in is disabled "Ownership unavailable";
  the deck tile line reads "Ownership unavailable". `canLock` gets the stored lock from the caller (SHARE-020). v0.6: a deck is "locked" when every name in it has a stored name lock (needs no ownership).
- SHARE-030 (v0.4.2): a `lockedAt` that doesn't parse sorts after every parseable one, then by raw string,
  then `deckId` (v0.6: then `cardKey`).
- SHARE-034 (v0.4.2 and v0.4.1, history: per-card comparison, RJ 2026-11-25): **withdrawn in v0.6**, see above. The per-card idea lives on in `lockLosses()` (SHARE-087).
- SHARE-042 (v0.5, H-663, RJ 2026-11-26, in chat): **no other-deck line on Deck detail card tiles or list rows** ("Also in N other decks · n locked" removed from Card view and List view). The information stays in the card dialog or panel (SHARE-015, SHARE-043).
- SHARE-043: card breakdown "Owned for decks X · Locked by other decks Y · Available Z · This deck needs N"
  plus every other deck using the card (needs, locked or not, holds).
- SHARE-060 (v0.4.4, account-only): locks belong to the signed-in account and live in their own `DeckLockStore`, the browser cache of it (SPEC-010 SYNC-140…, cleared on sign-out); `UserDeck` is unchanged.

**Shared types:** `NameLock` (v0.6; was `DeckLock`), `StoredDeckLocks`, `DeckLockStore`, `SharedPoolInput`, `SharedPool`,
`CardPool`, `CardUse`, `DeckLockState`, `CardAvailability`, `LockCheck`, `NameLockCheck`, `LockLoss`. Functions `computeSharedPool()`,
`availability()`, `canLock()`, `canLockName()`, `lockLosses()` (v0.6; replaces `lockedShortfalls()`), `settleLocks()` (all pure).
**Depends on:** [[Card Data Model]] v0.4.2, [[Collection Import]] v0.17.1, [[Accounts and Sync]] v0.19.1, [[Your Decks Ownership View]] v0.18,
[[Deck Import]] v0.18, [[My Collection]] v0.16. **Consumers:**
[[Your Decks Ownership View]] (pool, labels, breakdown), [[My Collection]] and [[Collection Import]]
(removal confirmation, v0.6), [[Deck Import]] (edit/delete/duplicate rules), [[Accounts and Sync]] (locks document, sync drop notice).
**Open:** v0.6 has **Open questions 8–16 for RJ** (7, 8 (b) and 11 resolved by RJ 2026-11-26; the rest are readings and proposed wording that are not his words: dialog and notice wording, card edits in a partly locked deck, migration of a short locked deck, ADR-0006 text). Design decisions 3–6 and no force lock were accepted by RJ 2026-11-23 and 4 and 5 are changed by v0.6 as noted there.

## Purpose
Users import several community decks they want to build ([[ADR-0006 Two Imports - Collection and Decks]]).
They often share cards: two Kennen decks need the same Legend, the same signature spells, the same
battlefields. A physical card can only sit in one assembled deck at a time ([[Physical Copies Across Decks]]
facts 6, 7), so the app must show where copies are contested, and let the user commit copies to one deck
("lock in") so other decks stop counting them.

This spec owns the cross-deck pool, the lock rules and their storage, and the shared-card display content.
SPEC-005 owns the deck view and tiles and reads this spec's `SharedPool`. Runes have no rule of their own
(SHARE-006; SPEC-009 was withdrawn on 2026-11-24).

## Definitions
- **Deck**: a SPEC-006 `UserDeck` in the `DeckStore` (DECK-090).
- **Counted zone**: `legend`, `champion`, `main`, `battlefields`, `runes`, `sideboard` (`COUNTED_ZONES` =
  the SPEC-005 `ZONE_ORDER`, v0.4; v0.3 left out `runes`).
- **Counted entry**: any `DeckCard` in a counted zone, so every entry of the deck (v0.4; v0.3 left out
  rune entries, SPEC-009 RUNE-001, withdrawn).
- **cardKey / pool key**: SPEC-001 `cardKey` = `nameKey(canonical name)` (CARD-012). All printings and
  variants of a name share it (CARD-013).
- **need(D, k)**: Σ `qty` of `k` over D's counted entries (= SPEC-005 card required, OWN-021).
- **User of k**: a deck with need(D, k) ≥ 1.
- **ownedForDecks(k)**, **ownedExcluded(k)**: from SPEC-007 `deckOwnership(input, k)` (COLL-081); 0 for an
  unknown card (SPEC-005 OWN-061).
- **Name lock** (v0.6): a `NameLock { deckId, cardKey, lockedAt }` in the `DeckLockStore`: deck D has locked its copies of name k (SHARE-080).
- **Locked deck** (v0.6, derived): a deck with at least one counted entry in which **every** counted `cardKey` has a name lock (SHARE-083). A deck with some but not all names locked is **partly locked**, which is not locked. **Lock order**: name locks sorted by `lockedAt` ascending, then `deckId`, then `cardKey`; it only settles conflicts (SHARE-032, SHARE-090).
- **hold(L, k)** (v0.6): need(L, k) when L has a name lock on k, else 0 (SHARE-031).
- **lockedByOthers(D, k)**: Σ hold(L, k) over decks L ≠ D.
- **available(D, k)**: max(0, ownedForDecks(k) − lockedByOthers(D, k)).
- **free(k)** (v0.6): ownedForDecks(k) − Σ hold over all decks: the copies no lock holds (SHARE-087).
- **Complete deck**: SHARE-014. ~~Short locked deck~~ (SHARE-033 withdrawn in v0.6).
- **Now**: the current time, an input to locking only (`lockedAt`). The pool computation reads no clock.

## Design decisions (summary)
1. **Every physical section counts, runes too** (RJ, ADR-0006; runes added by RJ on 2026-11-24: "Allow
   users to import runes as well and treat them like any other card."). Legend, Battlefield and Rune cards
   are not Main Deck cards, but each assembled deck needs its own physical copies (facts 6, 7, 10), so they
   compete across decks like any card. Chosen Champion, Main Deck and Sideboard copies of one name are one
   pool (facts 2, 3, 8). Rune names have no per-name limit (fact 10), so one deck can need 9 or 12 of one.
2. **Pool per card name, not per printing.** The deck rules count names (fact 2, fact 14), decks store only
   `cardKey`s (DECK-096), and SPEC-007 already gives one per-name number (`ownedForDecks`) from its
   per-printing Collection. So this spec never looks at printings, and the "exclude from decks" tag applies
   before any lock.
3. **Earliest lock wins** (Claude default, accepted by RJ 2026-11-23). When locked decks together need more than the user owns (after a
   re-import or edit), the deck locked first keeps its copies. Any fixed rule works; this one never takes
   copies from a deck that was complete when the user locked a newer one.
4. **A lock never yields to an unlocked deck** (Claude default, accepted by RJ 2026-11-23). That is the point of locking.
5. **~~Short locked decks stay locked~~ (reversed in v0.6, RJ 2026-11-26).** A name lock can only exist while the name is fully held; when a collection change would leave it short, the lock is dropped after the user confirms (or, for a change from another device, with a notice). A locked name is never short and there is no "cards short" flag.
6. **No card edits while locked (Claude default, accepted by RJ 2026-11-23); Undo restores the deck still locked (reversed in v0.7, RJ 2026-11-26, chat, "Yes, keep its locks"; the earlier default "Undo restores unlocked" is withdrawn).** Editing could silently grow a
   lock's hold and push a later lock short. *(Withdrawn reasoning: restoring a deleted deck's old lock time could take copies from a
   deck locked during the Undo window. Now the restored deck's older locks win, SHARE-024 (c).)* **The name, description and source are not cards** (v0.4.5, RJ 2026-11-25:
   "All deck names can be changed by the user at any time"): they stay editable while locked, because they change
   no need, hold or lock order.
7. **Only the lock is stored.** Holds, availability and shortfall are computed from (decks, locks,
   collection, tags) every time, like SPEC-005 ownership (OWN-026).

## Requirements
### A. Counted sections and the pool
| ID | Level | Requirement | Source |
|---|---|---|---|
| SHARE-001 | MUST | Shared and locked counting covers the counted zones **Legend, Chosen Champion, Main Deck, Battlefields, Runes and Sideboard** (v0.4: Runes added; v0.3 left rune entries out). | [[ADR-0006 Two Imports - Collection and Decks]] "Shared cards, lock in and runes"; RJ decision 2026-11-24; [[Physical Copies Across Decks]] facts 1, 6, 7, 8, 10 |
| SHARE-002 | MUST | There is **one pool per `cardKey`**, across all printings and variants and across all counted zones of all decks. The Chosen Champion, Main Deck and Sideboard copies of one name draw on the same pool. A Legend and a Battlefield are pools of their own because their names differ from every unit's name (e.g. Legend `Kennen, Heart of the Tempest` vs. Chosen Champion `Kennen, Storm of Shuriken`). | [[Physical Copies Across Decks]] facts 2, 3, 4, 6, 7, 14; [[Deck Construction Rules]] #5; [[Card Data Model]] CARD-012, CARD-013 |
| SHARE-003 | MUST | need(D, k) uses the deck's stored quantities as they are, also when they break a rule (e.g. 4 copies, or 2 of one battlefield). Legality stays SPEC-002's job and never changes a count here. | [[Deck Import]] DECK-050 (legality never blocks); design rule |
| SHARE-004 | MUST | The pool size of `k` is **`ownedForDecks(k)`** from SPEC-007 COLL-081. Copies carrying an "exclude from decks" tag (`ownedExcluded`) are never available to any deck, locked or not; they are only shown (SHARE-043). | [[My Collection]] COLL-081; [[ADR-0006 Two Imports - Collection and Decks]] Gate H-036 #6 |
| SHARE-005 | MUST | Every deck in the `DeckStore` takes part, including read-only decks (DECK-091) and separate copies made with "Add another copy" (DECK-064) or Duplicate (DECK-084): each is its own deck and its own user of its cards. | [[Deck Import]] DECK-064, DECK-084, DECK-090, DECK-091; design rule |
| SHARE-006 | MUST | **Runes are cards** (v0.4). A rune entry (in the `runes` zone, or a card with `category: 'rune'` in any zone) has a need, a hold, a breakdown and a place in other decks' "Other decks using this card" lists exactly like any card; it counts toward completeness (SHARE-014), `no-cards` and `incomplete` (SHARE-020), shortfall (SHARE-033, SHARE-034), the deck tile line (SHARE-050) and the ownership group (SHARE-051). Every printing of a rune name shares one pool (SHARE-002). No function, label or check in this spec tests for runes. | RJ decision 2026-11-24 ("Allow users to import runes as well and treat them like any other card."); [[Physical Copies Across Decks]] facts 10, 11, 14 |

### B. Availability
| ID | Level | Requirement | Source |
|---|---|---|---|
| SHARE-010 | MUST | **lockedByOthers(D, k)** = Σ hold(L, k) over every locked deck L ≠ D (SHARE-031). | [[ADR-0006 Two Imports - Collection and Decks]] "Shared cards, lock in and runes" |
| SHARE-011 | MUST | **available(D, k) = max(0, ownedForDecks(k) − lockedByOthers(D, k))**. SPEC-005 uses available(D, k) as the deck's pool for `k` (OWN-020) for allocation, fill, labels, summary, missing list and filters. With no locks, available = ownedForDecks. | [[ADR-0006 Two Imports - Collection and Decks]] (3 owned, deck 1 locked → deck 2 "0 of 3 available"; 4 owned → 1) |
| SHARE-012 | MUST | **Unlocked decks reserve nothing.** An unlocked deck's need never lowers another deck's available count. Two unlocked decks that each need 3 of a card the user owns 2 of both show 2 available. | [[ADR-0006 Two Imports - Collection and Decks]]; RJ (H-058 brief) |
| SHARE-013 | MUST | Within one deck, available(D, k) is split over the deck's counted zone entries of `k` by SPEC-005 OWN-022 (zone order, Main before Sideboard). | [[Your Decks Ownership View]] OWN-022 |
| SHARE-014 | MUST | A deck is **complete** when it has at least one counted entry and available(D, k) ≥ need(D, k) for every counted `cardKey` k. An unknown card (OWN-061) has pool 0, so a deck containing one is not complete. Rune entries count like any entry (SHARE-006; v0.3's exception, SPEC-009 RUNE-004, is withdrawn). | [[ADR-0006 Two Imports - Collection and Decks]]; RJ decision 2026-11-24 |
| SHARE-015 | MUST | The **other uses** of `k` for deck D are every other deck that is a user of `k`, each with deck id, name, need, locked or not, and hold (0 if not locked). Order: locked decks in lock order, then unlocked decks by name (SPEC-007 COLL-034 name comparison), then `deckId`. | RJ (H-058 brief: "which ones, and how many each needs"); design rule |

### C. Locking and unlocking
| ID | Level | Requirement | Source |
|---|---|---|---|
| SHARE-020 | MUST | **v0.6 (H-664):** the toggle is the **deck-level** control. Locking locks every name of the deck that is not locked yet (SHARE-084); `already-locked` below means **every** name is locked (SHARE-083); a partly locked deck is not locked, so its toggle reads "Lock deck" and locks the names still open; Unlock removes only this deck's name locks (SHARE-084). The completeness check below is unchanged. The deck view header has the **lock toggle**, an icon-only button right after the deck name (v0.4.9, RJ 2026-11-26, H-662; SPEC-005 OWN-010 (g)): it locks an unlocked deck ("Lock in") and unlocks a locked one ("Unlock"); there is no separate Lock in / Unlock button in the actions row. Locking is enabled only when `canLock()` is ok: the deck is complete (SHARE-014), ownership is available (SPEC-005 OWN-062/063 not in effect), the lock store is readable (SHARE-061) and the deck is not read-only (DECK-091). Otherwise it is disabled with the reason of the **first** failing check, in this order (`LockCheck.reason`): `read-only` "This deck is read-only"; `locks-unreadable` "Locked decks could not be read"; `ownership-unavailable` "Ownership unavailable"; `no-cards` (the deck has no entry at all) "Lock in needs at least one card" (v0.4; v0.3 also covered a runes-only deck and read "… besides runes"); `incomplete` "Lock in needs every card available: `<n>` cards short" (n = counted `cardKey`s with available < need; "1 card short" for one). `already-locked` is checked before all of these and has no message: a locked deck shows Unlock instead (SHARE-022). **Whether a deck is locked comes from the lock store, not from the pool** (v0.4.2): the caller passes `isLocked` (the deck has a `DeckLock` in a readable lock store), so `already-locked` is returned also when ownership is unavailable (the pool is null, SHARE-053). With an unreadable lock store `isLocked` is false and the reason is `locks-unreadable`. **v0.4.5 (RJ default, [[Decks]] §13 choice 22; superseded by v0.7 below):** while locking is disabled the toggle stays focusable (`aria-disabled`) and the reason is tied to the toggle. **v0.7 (H-670, RJ 2026-11-26, chat):** (a) **the visible reason line is removed** at every width, so the incomplete reason "Lock in needs every card available: `<n>` cards short" is **hidden screen-reader text only**: visually hidden, still the toggle's `aria-describedby`, still the `LockCheck.reason` string; (b) a deck that is `incomplete` is **not** `aria-disabled`: the toggle stays operable, `aria-pressed` stays false, pressing it locks nothing and shows the "Can't lock" notice of SHARE-096; (c) the other reasons (`read-only`, `locks-unreadable`, `ownership-unavailable`, `no-cards`, and a save in progress) keep `aria-disabled` with focus kept, and their text is also hidden screen-reader text; **v0.8 (H-675, RJ 2026-11-26, chat, "Yes, show a notice"): pressing the toggle for one of these reasons shows the "Can't lock. `<reason>`." notice of SHARE-097 (a save in progress shows none)**. | [[ADR-0006 Two Imports - Collection and Decks]] ("when a deck is complete, the user can lock it in"); v0.7 (a), (b): RJ 2026-11-26 (chat, H-670): "Remove it to save space" |
| SHARE-021 | MUST | Lock in asks for confirmation: "Lock in '`<deck name>`'? Its cards won't count toward your other decks until you unlock or delete it." If other decks use any of its counted cards, the dialog SHOULD add "`<m>` other decks use some of these cards: `<names>`" (at most 3 names, then "and `<r>` more"). On confirm it stores one `NameLock { deckId, cardKey, lockedAt: now }` per name not yet locked (v0.6; v0.5 stored one `DeckLock`). | [[ADR-0006 Two Imports - Collection and Decks]]; design rule |
| SHARE-022 | MUST | **v0.6:** there is at most **one name lock per (deck, `cardKey`)**; locking a locked name is not possible (the control shows Unlock). *(v0.5: a lock was per deck, at most one per deck.)* | design rule |
| SHARE-023 | MUST | **Unlock of the deck** (the toggle on a locked deck) removes **every name lock of that deck and no other deck's**, at once, without confirmation; those copies are available to other decks on the next computation. Locking it again needs SHARE-020 again, with new `lockedAt` values. *(v0.6: the toggle is the only deck-level unlock; one name is unlocked from the card dialog, SHARE-085.)* | [[ADR-0006 Two Imports - Collection and Decks]] ("until that deck is unlocked or deleted"); RJ 2026-11-26 (answer 1): "removes only that deck's card-name locks; other decks keep theirs" |
| SHARE-024 | MUST | **Delete** (DECK-082) removes the deck and, **when the 10 s Undo window ends**, all its name locks; the confirmation of a locked deck adds "Its locked cards will count toward your other decks again." **v0.7 (RJ 2026-11-26, chat, multiple choice "Yes, keep its locks"): Undo (DECK-083) restores the deck exactly as it was, still locked.** (a) **During the window** the deleted deck's name locks **stay stored** (same `lockedAt`) but the pool **ignores them** while the deck is gone, so its cards count toward the other decks at once; nothing about the delete or the locks is synced inside the window (SPEC-010 SYNC-035). (b) **Undo** restores the deck with its locks and identical timestamps. (c) **If another deck locked those cards in the meantime**, the restored deck's **older locks win** (SHARE-032, SHARE-090: the earlier `lockedAt` keeps its copies, the later lock is dropped whole), and the usual lock-drop rules and notice apply to the later lock. (d) **With no Undo**, when the window ends the removal is final: one pull, then one push, carry the deck's tombstone and the removal of its name locks (SPEC-010 SYNC-126 (a) 4). | [[ADR-0006 Two Imports - Collection and Decks]]; design decision 6 (reversed in v0.7); RJ 2026-11-26 (chat): "Yes, keep its locks" |
| SHARE-025 | MUST | While a deck is locked (v0.6: every name locked, SHARE-083; a partly locked deck is covered by SHARE-093), its **cards can't be changed**: the DECK-080 actions (add a card, change a quantity, move between zones, remove an entry) are disabled with the hint "Unlock this deck to change its cards". Rename, source and notes (DECK-081), Export (DECK-085), Duplicate (DECK-084) and Delete stay available. **v0.4.5 (RJ 2026-11-25): "a lock freezes the cards, not the name".** Rename works on a locked deck exactly as on an unlocked one, tournament decks included: the name, the description (`notes`) and, for an imported deck, the source text and URL; a rename never changes the lock, `lockedAt`, any hold or need, or the lock order (SHARE-030), and does not unlock the deck. Renaming changes the `deckName` other decks list under "Other decks using this card" (SHARE-015, SHARE-043), and where unlocked decks are ordered by name, their position. | design decision 6; RJ 2026-11-25 ([[Decks]] §13a #2) |
| SHARE-026 | MUST | New decks are unlocked: Deck Import saves, "Add to your decks" (DECK-060), "Add another copy" (DECK-064) and Duplicate (DECK-084) never copy a lock. | design rule |
| SHARE-027 | MUST | Locking needs no legality verdict: an illegal or "Not fully checked" deck can be locked, and a lock says nothing about legality. | [[Deck Import]] DECK-050; design rule |
| SHARE-028 | MUST | No snapshot of the deck is stored with the lock. If a locked deck's cards change anyway (another tab, a restore), its need is recomputed from the current contents. | design decision 7 |
| SHARE-029 | MUST | **Feedback and saving state (v0.4.5).** (a) After Lock in is saved: the header toggle shows the closed lock (SHARE-041), the tiles read "… locked in", and a snack bar says "`<deck name>` is locked in." (b) After Unlock: a snack bar says "`<deck name>` is unlocked. Its cards count toward your other decks again." **Neither has an Undo**: locking again needs SHARE-020 and a new `lockedAt` (SHARE-023). (c) While the lock is saving, the lock toggle stays `aria-disabled` (v0.4.9: the toggle is icon-only, so it has no "Locking in…" text; the confirmation's Lock in button is unchanged); a failed save shows "Couldn't save the lock. Try again." (SHARE-063) and changes nothing. (d) The confirmation SHARE-021 keeps its text; its default focus is the Lock in button, Escape cancels. The snack bar names the deck without quotes. **(v0.6; the two snack-bar texts approved by RJ 2026-11-26, chat, "Approve as built", v0.8):** (a) also applies when the deck becomes locked because its last name was locked (SHARE-083): "`<deck name>` is locked in." **(RJ-approved)**; (b) applies to the deck toggle; unlocking one name of a locked deck shows "`<deck name>` is no longer fully locked." **(RJ-approved)**. *Still a proposal, not asked:* locking a single name that does not complete the deck, or unlocking a single name of a deck that is not locked, gives no snack bar (the dialog's control and the tile's lock icon change instead; Open question 9). | RJ default ([[Decks]] §13 choice 16: "Locking changes other decks' numbers out of sight, so say so"); (c), (d) from [[Decks]] §9 |

### D. Lock order and shortfall
| ID | Level | Requirement | Source |
|---|---|---|---|
| SHARE-030 | MUST | **Lock order (v0.6: of name locks; it only settles conflicts, SHARE-032, SHARE-090).** It is a total order, compared in these steps: (1) `lockedAt` parsed as an ISO 8601 date-time, ascending; a `lockedAt` that does not parse sorts **after every parseable one** (v0.4.2); (2) the raw `lockedAt` string, ascending (separates equal instants written differently and orders two unparseable values); (3) `deckId` ascending; (4, v0.6) `cardKey` ascending. A name lock whose `lockedAt` does not parse is still a lock (SHARE-041). `lockedAt` is never displayed. | design decision 3; H-059 engine choice, H-076 |
| SHARE-031 | MUST | **Holds (v0.6 rewrite).** hold(L, k) = need(L, k) when L has a name lock on k (and k is in L's counted entries), else 0. **Invariant:** for every `cardKey` k, Σ over decks of hold(L, k) ≤ ownedForDecks(k). The invariant is kept by SHARE-081 (a lock needs available ≥ need), SHARE-087…090 (removals) and SHARE-090 (conflicts after a sync). *(v0.5: holds were min(need, remaining copies) in lock order, so a later deck could hold less than its need.)* | RJ 2026-11-26: "reserves…"; design decision 3; [[ADR-0006 Two Imports - Collection and Decks]] |
| SHARE-032 | MUST | A lock **never yields copies to an unlocked deck**. Between two name locks that together hold more than is owned (only reachable through a sync of two devices, SHARE-090), the earlier lock in lock order keeps its copies and the later one is dropped. | design decisions 3, 4; RJ 2026-11-26 did not change this rule |
| SHARE-033 | — | **Withdrawn in v0.6 (RJ 2026-11-26).** A locked name is never short, so there is no "short locked deck", no "Locked · `<n>` cards short" flag and no automatic refill. What replaces it: a collection change that would leave a name lock short either unlocks it after a confirmation (SHARE-087…089) or, when it comes from another device, unlocks it with a notice (SHARE-091). The ID is retired. | RJ 2026-11-26: "If a user removes cards from their collection and it reduces a lock < required cards in any deck, it will unlock it." |
| SHARE-034 | — | **Withdrawn in v0.6, replaced by SHARE-087…090.** It warned "'`<deck name>`' (locked) will be `<n>` cards short. It stays locked." before a change and, after an Undo, "… is now `<n>` cards short." Both strings are gone. History of the old rule: **Which decks are warned about (v0.4.2, per card):** a deck that is locked both before and after the change is listed when, for **at least one** `cardKey`, hold(L, k) after is lower than hold(L, k) before. A Σ-total that stays equal does not hide it (a Replace import that moves copies from card A to card B warns when the deck now holds fewer of A, even if it holds more of B). A deck whose holds only rise or stay equal is not listed. Unchanged otherwise: When a Collection change would lower the copies a locked deck holds, the warning is shown **before** the change, **inside the change's confirmation**, naming each affected locked deck: "'`<deck name>`' (locked) will be `<n>` cards short. It stays locked." ("1 card short" for one; n counts `cardKey`s, as in SHARE-033; a short deck stays locked, SHARE-033). This one warning string is used in every confirmation (edits, Replace, Undo). This covers the SPEC-007 edits (− on an entry, a typed lower quantity, Remove card, turning on an exclude flag, assigning an excluded tag; COLL-088; an edit that has no confirmation of its own asks for one only when `lockedShortfalls` is not empty), an Owned Cards Import committed in **Replace** mode, whose SPEC-003 IMP-050 confirmation adds the warning computed on the parsed import (the collection as it would be after Replace; IMP-050a), and (v0.3) an **Undo** of the last import commit (IMP-052), computed on the snapshot it would restore: the warning goes inside the SPEC-007 COLL-058 Undo confirmation when manual edits followed the import; an Undo with no confirmation of its own asks for one only when `lockedShortfalls` is not empty, like the edits above. After a confirmed **Undo** (only), a notice per affected deck follows: "'`<deck name>`' (locked) is now `<n>` cards short." Cancelling changes nothing and shows no notice. An import committed in **Add** mode never lowers a hold, so it has no warning. No change shows the warning only after it has run. Computed with `lockedShortfalls(before, after)`, where `after` is the `SharedPool` for the collection as it would be after the change. | design rule; SHARE-033; [[My Collection]] COLL-058, COLL-084 (*deferred*, SPEC-007 0.13), COLL-088 (confirmation pattern; its edit part is deferred, the import part is active); [[Collection Import]] IMP-050, IMP-050a, IMP-052; RJ decision 2026-11-23 (H-049 follow-up: Undo warns before and notifies after; "It stays locked."); the per-card comparison: RJ 2026-11-25 (in chat, H-157) |
| SHARE-035 | MUST | Holds, available counts, completeness and whether a deck is locked are **computed, never stored** (only `NameLock` is stored; v0.6: the deck lock is derived, SHARE-083). | design decision 7; [[Your Decks Ownership View]] OWN-026 |

### E. Display in a deck
| ID | Level | Requirement | Source |
|---|---|---|---|
| SHARE-040 | MUST | Tile count labels (SPEC-005 OWN-033): in an unlocked deck "`<allocated>` of `<qty>` available" (e.g. "0 of 3 available"); in a locked deck "`<allocated>` of `<qty>` locked in" (e.g. "3 of 3 locked in"). **v0.6:** a tile of a **locked name** reads "locked in" (`<q>` of `<q>` locked in) whether or not the deck is fully locked, and shows the lock icon (SHARE-094); a tile of a name that is not locked reads "available" in every deck (Open question 10: whether a locked name should say "locked in" or only show the icon). Fill and state follow OWN-023 from the allocation of available(D, k). | [[ADR-0006 Two Imports - Collection and Decks]] ("deck 2 then shows 0 of 3 available") |
| SHARE-041 | MUST | A **locked deck** shows its lock on the **deck tile** (Decks list) as a **separate badge** (`app-lock-badge`, lock icon plus text, not colour alone) next to the ownership chip, **without a date**. **v0.4.9 (RJ 2026-11-26, H-662):** in the **Deck detail header** the lock is shown only by the icon-only lock toggle after the name (closed lock when locked, SPEC-005 OWN-010 (g)); the header has **no "Locked" badge, no "Locked in on `<date>`" text and no "cards short" badge**. `lockedAt` stays stored (SHARE-030 lock order) but is shown nowhere. **v0.6: the badge appears only on a fully locked deck (SHARE-083); a locked deck is never short, so there is no "Locked · `<n>` cards short" badge and every counted tile of a locked deck is full colour.** A partly locked deck has no badge. | RJ (H-058 brief: "all owned, locked badge"); design decision 5; RJ 2026-11-25 (H-382 (2): separate badge on the tile, no date); RJ 2026-11-26 (H-662: "No need to show the date locked, just lock/unlocked status.") |
| SHARE-042 | MUST NOT | **No shared indicator on a Deck detail tile or row (rewritten in v0.5, H-663).** A counted card tile (Card view) and a counted card row (List view) in Deck detail show **no other-deck information**: no "Also in `<n>` other deck(s)" line, no " · `<m>` locked" part, no `stacks` icon for it, no count of other decks or of copies other decks hold, and nothing of it in the tile's or row's accessible name. The tile and row keep this deck's own information: name, `×N` badge, count label "`<a>` of `<q>` available" / "… locked in" with its deck-total part (SHARE-040, OWN-033), state icon, fill, ban label and Preview flag. The other-deck information is **only** in the card dialog or panel: the SHARE-043 breakdown ("Locked by other decks: `<Y>`") and the list "Other decks using this card" (SHARE-015, SHARE-043), unchanged. This holds for rune tiles too (SHARE-006). It does not change the lock confirmation (SHARE-021, which still names other decks) or the Decks list tile (it never showed this line). *(v0.4.9 and earlier: MUST show "Also in `<n>` other decks" on every counted tile of a card with another use, as part of its accessible name.)* | RJ 2026-11-26 (H-663, in chat): "In the deck list, no need to display how many of that card is in another deck. Keep information small and just within the deck. We can keep it in the dialogue/full card info, but in the card view or list view, we don't need to see other deck information there"; replaces the tile line that [[ADR-0006 Two Imports - Collection and Decks]] ("each deck must show that the card is also used by other imported decks") led to: the dialog still shows it |
| SHARE-043 | MUST | **Card breakdown** in the card's details, i.e. the Card tab of the card panel or the card dialog (SPEC-005 OWN-042, OWN-112; v0.4.5: there is no inline expand), the same from every zone tile of `k` in D: "Owned for decks: `<X>`" (+ " (`<E>` more excluded from decks)" when E > 0), "Locked by other decks: `<Y>`", "Available to this deck: `<Z>`", "This deck needs: `<N>`", and in a locked deck "Locked in by this deck: `<H>`". X = ownedForDecks, Y = lockedByOthers(D, k), Z = available(D, k), N = need(D, k), H = hold(D, k). Then a list **"Other decks using this card"** in SHARE-015 order, one row per deck: "`<deck name>` · needs `<n>` · Locked, holds `<h>`" or "`<deck name>` · needs `<n>` · Not locked", each linking to that deck. With no other use: "No other deck uses this card." | RJ (H-058 brief: "owned X, locked by other decks Y, available Z, needed N"; "which decks locked it and how many each holds") |
| SHARE-044 | MUST | A tile's accessible name carries its own text only, e.g. "Hextech Ray, Main Deck, 0 of 3 available" (**v0.5: no "also in 1 other deck, 1 locked"**, SHARE-042). The lock badge and the breakdown (in the dialog or panel) are plain text a screen reader reads in order. | design rule (WCAG 2.2 SC 1.4.1, 1.3.1) |

### F. Deck list and "ready to build"
| ID | Level | Requirement | Source |
|---|---|---|---|
| SHARE-050 | MUST | A deck tile in the Decks list shows the lock badge ("Locked" for a fully locked deck; **v0.6: "Locked · `<n>` cards short" is removed**, a locked deck is never short, and a deck whose names are only partly locked shows no badge; **v0.4.7:** a separate badge next to the ownership chip, no date, SHARE-041) and the ownership line "`<A>` of `<R>` copies available" (unlocked) or "`<A>` of `<R>` copies locked in" (locked), A and R as in SPEC-005 OWN-050. **v0.4.8 (H-660, as built in H-521):** "copy" instead of "copies" when R = 1 ("1 of 1 copy available", "1 of 1 copy locked in"; SPEC-005 OWN-050, AC 38). A deck with R = 0 (no entry at all) shows "No cards to count" instead. **v0.4.5:** the tile also shows the user's completion percentage `A / R` and the ownership chip (SPEC-005 OWN-101, OWN-102; **v0.4.7:** a locked complete deck has no chip, only the badge; v0.6: there is no short locked deck, so no chip next to the badge); the percentage uses this line's A and R, so a locked deck's percentage is its locked-in copies over its need. | design rule |
| SHARE-051 | MUST | The Decks list ownership filter (SPEC-005 OWN-006) uses availability. Every deck has **exactly one** ownership group (SPEC-005 `DeckTileSummary.ownershipFilter`), taken from the **first** rule that matches, in this order: (0) `unavailable` (v0.4.2): ownership is unavailable (SHARE-053), whatever the lock; (1) `locked`: locked, every name locked (SHARE-083; A = R, R > 0); (2) `none`: R = 0 (empty deck); (3) `ready`: not locked and complete (SHARE-014; then A = R); (4) `none`: A = 0; (5) `partial`: every other deck (0 < A < R). **v0.6:** a partly locked deck is not locked and takes rules 2 to 5 like an unlocked deck. The filter options are **Ready to build** (`ready`), **Partly available** (`partial`) and **None available** (`none`); a `locked` or `unavailable` deck matches none of the three and is found with the lock filter. The lock filter **Locked** / **Not locked** is independent of the ownership filter; **Locked** lists fully locked decks only, and a partly locked deck is under **Not locked**, with no badge (RJ 2026-11-26, chat, "No badge, counts as not locked"; Open question 11 resolved). URL: `own=ready|partial|none`, `lock=locked|unlocked`. | Product vision ("which decks you can build right now"); design rule |
| SHARE-053 | MUST | **Ownership unavailable (v0.4.2; RJ 2026-11-25, in chat, H-157: keep showing the lock).** While SPEC-005 OWN-062 or OWN-063 is in effect (collection or tags unreadable, or catalog not loaded) no `SharedPool` exists, but the lock store may still be readable. Then: (a) a deck that is locked by SHARE-083 (every counted name has a stored name lock; needs no ownership) has the lock state `{ deckId, locked: true, lockedAt, lockedNames, complete: false }` (holds are unknown); a deck that is not locked, or any deck when the lock store is unreadable (SHARE-061), has `lock: null` (v0.6: `short` and `cardsShort` are gone). (b) A locked deck shows the "Locked" badge on the tile (no date) and the closed-lock toggle in the Deck detail header (SHARE-041; no date anywhere), never "cards short", and matches the lock filter **Locked**. (c) **Unlock** stays enabled (it needs no ownership); Lock in is disabled with `ownership-unavailable` (SHARE-020). (d) Its ownership group is `unavailable` (SHARE-051). (e) Its tile line (SHARE-050) reads **"Ownership unavailable"**, the term of the SPEC-005 OWN-062 banner; no count line, no "locked in" text, no completion percentage and no ownership chip (SPEC-005 OWN-101 (c), OWN-102; the lock badge stays). (f) Lock holds are not computed, and no function shows a hold or a shortfall. | RJ 2026-11-25 (in chat, H-157; was the H-076 gate); [[Your Decks Ownership View]] OWN-062/063, OWN-065 |
| SHARE-052 | MUST NOT | Nothing here ranks decks against each other or the meta, or suggests which deck to lock (ADR-0003). | [[ADR-0003 Tournament Results Only]] |

### G. Storage
| ID | Level | Requirement | Source |
|---|---|---|---|
| SHARE-060 | MUST | **Account-only storage (v0.4.4).** Locks belong to the signed-in account (its `state/locks` document, [[Accounts and Sync]] SPEC-010 SYNC-017, SYNC-070…077). They are read and written through a `DeckLockStore` interface, separate from the `DeckStore`, backed by the **browser cache** of the account (SYNC-140…SYNC-145), cleared on sign-out, account deletion and when a different account signs in (SYNC-142) and never uploaded into an account (SYNC-143). No lock exists outside an account. `UserDeck` (DECK-096) is unchanged. | [[ADR-0007 Firebase Accounts and Firestore]] amendment 2026-11-24 (2); [[Deck Import]] DECK-090, DECK-096; [[Accounts and Sync]] |
| SHARE-061 | MUST | `StoredDeckLocks` has `schemaVersion: 2` (v0.6; v1 held one `DeckLock` per deck and is migrated on load, SHARE-092). A newer or unreadable record is never overwritten; counts then **ignore all locks**, a banner says "Locked decks could not be read; counts ignore locks.", and Lock in / Unlock are disabled. | [[Deck Import]] DECK-091 (same pattern); design rule |
| SHARE-062 | MUST | A name lock whose `deckId` is not in the `DeckStore`, or whose `cardKey` is not among that deck's counted entries (v0.6), is ignored by the computation and removed the next time the lock store is saved. | design rule |
| SHARE-063 | MUST | A failed save leaves the previous lock state in place and shows "Couldn't save the lock. Try again." | [[Deck Import]] DECK-093 (same pattern) |
| SHARE-064 | MUST | Lock changes made in another tab are picked up like other store changes (SPEC-005 OWN-071). **v0.6 (H-666, RJ 2026-11-26):** every lock or unlock (a deck toggle, one name, the automatic deck lock, the drops a confirmed removal makes) is a **major action** that starts an immediate sync when signed in ([[Accounts and Sync]] SYNC-126). | [[Your Decks Ownership View]] OWN-071 |
| SHARE-065 | MUST | If the deck JSON backup (DECK-087) is offered, it does not carry locks, and restored decks are unlocked. | design decision 6 |

### H. Computation
| ID | Level | Requirement | Source |
|---|---|---|---|
| SHARE-070 | MUST | `computeSharedPool(input)` is a **pure function** of (decks, locks, `DeckOwnershipInput`): same inputs, same output; no network, no storage writes, no clock. It calls SPEC-007 `deckOwnership(input, k)` at most once per counted `cardKey` (none for an unknown card). | [[Your Decks Ownership View]] OWN-025; [[My Collection]] COLL-081 |
| SHARE-071 | MUST | The Decks list and every deck view read the **same** `SharedPool` for the same inputs, so a deck tile's summary always equals its deck view (OWN-073). | design rule |
| SHARE-072 | MUST | With 200 decks of 150 entries (DECK-092) and 100 fully locked decks (v0.6: up to 100 × 150 = 15,000 name locks), `computeSharedPool` finishes in under 100 ms on a mid-range laptop. | [[Deck Import]] DECK-092; design rule |

### I. Card-name locks (v0.6, H-664, RJ 2026-11-26)
**RJ's words (chat, 2026-11-26), the source of this section:** "Once all cards of a name is fulfilled for a specific deck, a user can lock in those card copies for that specific deck so it can't be used for another deck. This doesn't affect the entire decks lock status. However if all cards are locked in a deck, the entire deck automatically becomes locked, and unlocking the deck at this point removes all locks on all decks." / "Well also change the deletion from collection with locking. If a user removes cards from their collection and it reduces a lock < required cards in any deck, it will unlock it. Prioritize unlocked cards. If any of the named cards are locked, show to the user in a confirmation dialog the deck(s) it's locked in and how many. You can only lock in a deck if ALL cards of that name is satisfied (fully colored in)". **His answers to the follow-up questions (same day):** (1) unlocking a fully locked deck removes **only that deck's** card-name locks, other decks keep theirs ("all locks on all decks" meant all locks in that deck); (2) the per-name Lock / Unlock control is **in the card dialog (full card info) only**, and Deck detail tiles and rows show just a small lock icon when that name is locked in this deck, no other text; (3) when **another device's sync** leaves a locked name short, the same rule applies: the name's lock drops (and the deck lock with it), **no confirmation dialog**, a notice says which decks were unlocked, one combined notice. Anything below that is not in those words is marked *proposal* and is listed in the Open questions.

| ID | Level | Requirement | Source |
|---|---|---|---|
| SHARE-080 | MUST | **Name lock.** A name lock is `(deckId, cardKey)`. It **reserves that deck's required copies of that name** (need(D, k), all counted zones together, SHARE-002) from the shared pool: the other decks' available count drops by them (SHARE-010, SHARE-011). It is created and removed on its own, **independently of the deck's lock status**: locking or unlocking one name does not by itself lock or unlock the deck, except as SHARE-083 and SHARE-085 say. | RJ 2026-11-26: "a user can lock in those card copies for that specific deck so it can't be used for another deck. This doesn't affect the entire decks lock status." |
| SHARE-081 | MUST | **A name can be locked only when it is fully satisfied for that deck:** need(D, k) ≥ 1 and available(D, k) ≥ need(D, k), which is the same as every tile of `k` in D being fully coloured in (SPEC-005 OWN-022, OWN-023: all zone entries of `k` full). Otherwise the Lock control is disabled with a visible reason and nothing is stored. Also disabled, with the first failing reason in this order (`NameLockCheck.reason`): `read-only` "This deck is read-only"; `locks-unreadable` "Locked decks could not be read"; `ownership-unavailable` "Ownership unavailable"; `not-full` (**proposal wording**) "Lock needs every copy available: `<a>` of `<q>`" (a = available(D, k) capped at need, q = need; e.g. "2 of 3"); `already-locked` is checked first and shows Unlock instead. Chosen Champion, Main Deck and Sideboard copies of one name are **one** lock (SHARE-002). Locking a name needs no legality and no complete deck. **v0.7 (H-670):** in the `not-full` case the control is **operable** (not `aria-disabled`) and pressing it shows the "Can't lock. Missing `<x>` copies." notice of SHARE-096 (b); the visible reason above stays in the dialog; the other three reasons keep the disabled control (`aria-disabled`, focusable) **and, from v0.8 (H-675, RJ 2026-11-26), pressing it shows the "Can't lock. `<reason>`." notice of SHARE-097**. | RJ 2026-11-26: "You can only lock in a deck if ALL cards of that name is satisfied (fully colored in)"; reason strings: proposal, patterned on SHARE-020 |
| SHARE-082 | MUST | **Locking a name** (the Lock control in the card dialog, SHARE-094) stores `NameLock { deckId, cardKey, lockedAt: now }` at once, **without a confirmation** (*proposal*: it is one reversible tap; the deck-level lock keeps its SHARE-021 confirmation). The deck's other names, its lock status (unless SHARE-083 applies) and every other deck's locks are unchanged. A failed save shows "Couldn't save the lock. Try again." and changes nothing (SHARE-063). **Unlocking a name** removes that one `NameLock` at once, without a confirmation. | RJ 2026-11-26 (above); no-confirmation choice: proposal (Open question 9) |
| SHARE-083 | MUST | **The deck lock is derived.** A deck is **locked** exactly when it has at least one counted entry and **every** counted `cardKey` in it has a name lock. So when the last open name is locked the deck **becomes locked automatically**: the header toggle closes, the tile shows "Locked", the cards are frozen (SHARE-025), the snack bar of SHARE-029 (a) shows. A deck with some but not all names locked is **partly locked** and counts as not locked (no badge, no lock-filter match, cards editable subject to SHARE-093). Whether a deck is locked is **computed, never stored** (SHARE-035). | RJ 2026-11-26: "if all cards are locked in a deck, the entire deck automatically becomes locked" |
| SHARE-084 | MUST | **Deck-level toggle.** Locking the deck (SHARE-020, a complete deck; SHARE-021 confirmation) creates a name lock for **every** counted name not yet locked, all with the same `lockedAt`. **Unlocking a locked deck removes every name lock of that deck and none of any other deck**; other decks keep theirs and the copies the unlocked deck held become available to the others (SHARE-023). | RJ 2026-11-26: "unlocking the deck at this point removes all locks"; answer 1: "removes only that deck's card-name locks; other decks keep theirs." |
| SHARE-085 | MUST | **Unlocking one name in a locked deck** (card dialog) removes that name's lock only. The deck is then **not locked** (its toggle opens, no badge, cards editable) and **its other names stay locked** (they keep their icons and their reserved copies). The snack bar of SHARE-029 (b, v0.6) shows. | RJ 2026-11-26 (chat, multiple choice "Deck unlocks, others stay"): unlocking one name leaves the deck not locked and its other names locked |
| SHARE-086 | MUST | **Lock order between decks (kept).** Earlier name locks win a conflict, a lock never yields to an unlocked deck (SHARE-032) and `lockedAt` is stored but never shown. With every lock created only when its name is fully available (SHARE-081), two locks can conflict only through a sync of two devices (SHARE-090) or a collection change (SHARE-089). | design decisions 3, 4 (accepted by RJ 2026-11-23); RJ 2026-11-26 did not change them |
| SHARE-087 | MUST | **Removing copies from the collection takes free copies first.** free(k) = ownedForDecks(k) − Σ hold(L, k) (Definitions). A change that lowers ownedForDecks(k) by r copies leaves a lock untouched when r ≤ free(k); it then runs with **no extra dialog**. When r > free(k), the locked copies must go: the change is **computed first** with `lockLosses(before, after)` (Data contract), and a confirmation is shown (SHARE-088); it applies only on confirm. "Removing" includes every path that lowers ownedForDecks(k) (SHARE-089). | RJ 2026-11-26: "Prioritize unlocked cards." / "If a user removes cards from their collection and it reduces a lock < required cards in any deck, it will unlock it." |
| SHARE-088 | MUST | **The removal confirmation.** When SHARE-087 finds locked copies affected, a confirmation lists **each affected deck and, per card name, how many copies of it the deck has locked** that the change unlocks (one line per deck and name, name locks that stay are not listed) and says when a deck will stop being locked. **Confirm** applies the change and removes exactly those name locks, plus (by SHARE-083) the deck's locked status; every other lock is kept. **Cancel** changes nothing: collection, locks and decks as before, no notice. When no locked copy is affected there is **no** dialog and no mention. Where the action has a confirmation of its own (the SPEC-003 Replace import, IMP-050; an Undo that also loses manual edits, COLL-058) the lines go **inside that confirmation**, one dialog only. *Wording **approved by RJ 2026-11-26 (chat, "Approve as built"), v0.8**:* title "Unlock cards in your decks?"; body "Some of the cards you are removing are locked in your decks. Going on unlocks them:"; one line per deck "'`<deck name>`': `<n>` `<card name>`, `<n2>` `<card name2>`" (names joined with ", "; as built in H-665, the old pattern's parentheses were notation, v0.7) and "'`<deck name>`' will no longer be locked." for a locked deck; buttons **Cancel** and **Unlock and continue** (the import's own confirm button keeps its label inside the import confirmation). | RJ 2026-11-26: "show to the user in a confirmation dialog the deck(s) it's locked in and how many"; wording: RJ 2026-11-26 (chat, "Approve as built"; v0.8) |
| SHARE-089 | MUST | **Paths that lower ownedForDecks(k)**, each of which applies SHARE-087 and SHARE-088 (checked 2026-11-26): (1) an Owned Cards Import in **Replace** mode (SPEC-003 IMP-050, computed on the parsed import); (2) the **Undo** of an import (IMP-052, computed on the snapshot it would restore; after a confirmed Undo no further notice); (3) *deferred on the page, v0.13* the Collection edits: **−** on an entry, a typed lower quantity, **Remove card** (COLL-050…054); (4) turning on an "exclude from decks" flag or assigning an excluded tag (COLL-084; *deferred*), which lowers ownedForDecks without lowering owned; (5) deleting or merging a tag **never** lowers it. **Not paths with a dialog:** an import in Add mode never lowers anything; deleting a **deck** never lowers it (it frees copies, SHARE-024); a change that arrives from another device or from a catalog change (a name the catalog no longer has has pool 0) follows SHARE-091; **Delete account and data** (SYNC-095) removes the locks with everything else and has its own confirmation. | design rule; the list is the spec-writer's check of every collection-lowering path; RJ's "removes cards from their collection" |
| SHARE-090 | MUST | **Which locks drop, and conflicts.** When SHARE-087 must unlock copies of k, name locks on k are dropped **whole** (a lock holds its deck's need, never part of it), **latest `lockedAt` first** (reverse lock order, SHARE-030), until Σ hold ≤ ownedForDecks(k); the earliest locks keep their copies, as SHARE-032 already says. The same rule settles any conflict where Σ hold > ownedForDecks(k) after a merge (SHARE-091). The dialog lists exactly the locks that rule drops. `settleLocks(pool)` returns the name locks to drop. **Decided by RJ 2026-11-26 (chat, "Most recently locked"):** when two decks hold the name and copies run short, the newest name lock drops first. | RJ 2026-11-26 "Prioritize unlocked cards"; RJ 2026-11-26 (chat) "Most recently locked"; earlier basis: design decision 3 (accepted by RJ 2026-11-23), applied here as a proposal |
| SHARE-091 | MUST | **A change from elsewhere** (a pull from another device, SPEC-010 SYNC-074; a catalog change) that leaves a name lock short applies SHARE-090 with **no dialog** (the change came from elsewhere): the lock is dropped and the deck's locked status with it (SHARE-083); the saved locks are written like a lock change (SPEC-010 SYNC-017). One combined notice, **wording approved by RJ 2026-11-26 (chat, "Approve as built"; v0.8):** "Locks removed after a change on another device." with one line per affected deck: "'`<deck name>`' is no longer locked: `<card names>` unlocked." for a deck that was locked, "'`<deck name>`': `<card names>` unlocked." for a partly locked one. No notice when no lock dropped. This **replaces** the v0.5 behaviour (a short locked deck stays locked with "'`<deck name>`' (locked) is now `<n>` cards short."; SPEC-010 SYNC-074 as built in H-148). | RJ 2026-11-26, answer 3: "the same rule applies … no confirmation dialog … a notice says which decks were unlocked … Keep the single combined notice"; wording: RJ 2026-11-26 (chat, "Approve as built"; v0.8) |
| SHARE-092 | MUST | **Migration from v0.5 locks.** A `StoredDeckLocks` with `schemaVersion: 1` (one `DeckLock { deckId, lockedAt }` per deck) is converted once, on load, before the decks are shown: for each deck with a lock **every counted `cardKey` of the deck gets a `NameLock` with the deck's `lockedAt`** (an existing deck lock → every name locked, so the deck is still locked). A name the old rule held short (hold < need, a v0.5 "short" deck; see AC 18's case) gets **no** lock (a lock must be fully held, SHARE-081) and the deck becomes partly locked; no notice (*proposal, Open question 12*). Orphans (deck missing) are dropped (SHARE-062). The converted record is written as `schemaVersion: 2` and the v1 shape is never written again. The conversion is a pure function of (v1 record, decks, collection, tags) and runs on every device that loads a v1 record; the cloud document is migrated by the first device that writes (SPEC-010 SYNC-017). | RJ 2026-11-26 (brief: "an existing deck lock → every name locked"); short-name case: proposal |
| SHARE-093 | SHOULD | **Deck contents changing while some names are locked (proposal, Open question 13).** A fully locked deck's cards can't be edited (SHARE-025). For a partly locked deck, a card change that alters need(D, k) of a locked name k, or removes k, **removes that name's lock**; a name added to a fully locked deck by a change from another device (SYNC-072) is simply not locked, so the deck stops being locked. An increase in need that is still fully available keeps no lock (the lock reserved the old need). | spec-writer's reading; RJ gave no rule |
| SHARE-094 | MUST | **Display (RJ's answer 2).** (a) The per-name **Lock / Unlock** control is in the **card dialog or panel** (SPEC-005 OWN-042, OWN-112), in the breakdown of SHARE-043, **only**: a button "Lock these copies" / "Unlock these copies" (**RJ-approved wording**, 2026-11-26, chat, "Approve as built"; v0.8) with the SHARE-081 reason as visible text when disabled. It is not on Deck detail tiles or rows, nor in the Decks list. (b) A Deck detail **tile (Card view) and row (List view)** of a **locked name** shows **a small lock icon** and **no other lock text**; the icon has an accessible name "Locked in this deck" (*proposal*) that is part of the tile's accessible name only; no other-deck information (SHARE-042). (c) The Decks list tile shows the "Locked" badge for a fully locked deck only (SHARE-041). (d) The Collection page and its dialog keep SPEC-007 COLL-102…107 "Locked in" (the decks that hold a copy: now one entry per deck whose name lock holds it). | RJ 2026-11-26, answer 2: "per-card-name Lock / Unlock control lives in the card dialog (full card info) only. Deck detail tiles and rows show just a small lock icon when that name is locked in this deck, and no other text"; control labels: RJ 2026-11-26 (chat, "Approve as built"; v0.8); the icon's accessible name "Locked in this deck" stays a proposal |
| SHARE-095 | MUST NOT | v0.6 adds **no** ranking, no suggestion which names or decks to lock and no play-rate data (ADR-0003, SHARE-052). | [[ADR-0003 Tournament Results Only]] |
| SHARE-096 | MUST | **"Can't lock" notice (v0.7, H-670).** When the user tries to lock and the lock requirements are not met, nothing is locked and an **info notice** (kind `info`, SPEC-010 SYNC-087; opens at the top of the page, SYNC-161) says how much is missing. (a) **Deck toggle** (SHARE-020, `incomplete`): "Can't lock. Missing `<x>` cards." with `x` = **the deck's missing copies**, i.e. the total of its missing list (SPEC-005 OWN-051: Σ `qty − allocated`; copies held by other locked decks count as missing); "Can't lock. Missing 1 card." when `x` = 1. (b) **Card name** (the "Lock these copies" control in the card dialog or panel, SHARE-081 `not-full`): "Can't lock. Missing `<x>` copies." with `x` = `need(D, k) − available(D, k)` (copies of that name); "Can't lock. Missing 1 copy." when `x` = 1. (c) The control is **operable** in these two cases (not `aria-disabled`) so the press can show the notice; the card dialog keeps its **visible** reason "Lock needs every copy available: `<a>` of `<q>`" (SHARE-081). (d) The other reasons (read-only, locks unreadable, ownership unavailable, no cards) show the "Can't lock. `<reason>`." notice of SHARE-097 (**v0.8, RJ 2026-11-26, "Yes, show a notice"**; v0.7 showed none). (e) *Builder formatting, not RJ's typing:* the apostrophe in "Can't" and the final period; RJ wrote "Cant lock. Missing x cards/copies". | RJ 2026-11-26 (chat, H-670): "when a user tires to lock a deck/card that hasn't met locking requirements, show a notice 'Cant lock. Missing x cards/copies' cards if trying to lock a deck, copies if trying to lock a card"; what `x` counts for a deck: RJ 2026-11-26 (chat, multiple choice): **missing copies**, not incomplete card names |
| SHARE-097 | MUST | **"Can't lock" notice for the other blocking reasons (v0.8, H-675).** (a) **When.** The user presses (taps, or Enter or Space on) the **deck lock toggle** of an unlocked deck (SHARE-020) or the card dialog's **"Lock these copies"** control (SHARE-081) while locking is blocked for a reason **other than** missing cards (`incomplete`, `not-full`: SHARE-096). Nothing is locked, no confirmation opens and nothing is stored or synced. (b) **The notice.** An **info notice** like SHARE-096's (kind `info`, same place, opens at the top of the page, SYNC-161) reading **"Can't lock. " followed by that reason's existing sentence, then a final period**. The reason is the **first** failing check in the SHARE-020 / SHARE-081 order (one notice per press, never two reasons). (c) **The control stays as built:** `aria-disabled` and focusable (so the press reaches the handler), `aria-pressed` unchanged, and its hidden screen-reader reason text unchanged (SHARE-020 (c)). (d) **A save in progress is the exception:** while the lock is saving (SHARE-029 (c)) a press is **ignored**: no notice, no second save. (e) **Only locking.** Unlocking a locked deck or name never shows this notice, and the notice is never shown for a press that works. (f) **Strings.** *Builder defaults for RJ to confirm (RJ's direction is "Can't lock. " plus the existing sentence; the final period is builder formatting as in SHARE-096 (e)):* `read-only` "Can't lock. This deck is read-only."; `locks-unreadable` "Can't lock. Locked decks could not be read."; `ownership-unavailable` "Can't lock. Ownership unavailable."; `no-cards` "Can't lock. Lock in needs at least one card." (deck toggle only: an empty deck has no names). The card-name control uses the first three. The sentences are the existing `LockCheck.reason` / `NameLockCheck.reason` strings (the build's `LOCK_TEXT` in `deck-locks.ts` and `shared-pool.ts`), so the notice is built from them, not retyped. *As built, the card-name control is not shown while ownership is unavailable (Open question 20), so its "Can't lock. Ownership unavailable." is reachable only if that is changed.* | RJ 2026-11-26 (chat, multiple choice, "Yes, show a notice", H-675): a notice in the same style, "Can't lock. " followed by the reason's existing sentence; the saving exception (no notice, ignore the tap) is part of the same answer as relayed to the spec-writer; the exact strings: spec-writer from existing text (builder defaults) |

## Data contract
```ts
// shapes only; no implementation
import type { UserDeck, DeckZone } from './deck-import';                  // SPEC-006 v0.16.1
import type { DeckOwnershipInput } from './my-collection';              // SPEC-007 v0.11, COLL-081
type CardKey = string;
type IsoDateTime = string;                                              // ISO 8601 UTC

// Counted zones: every zone, = SPEC-005 ZONE_ORDER (SHARE-001, SHARE-006; v0.4 added 'runes').
const COUNTED_ZONES: DeckZone[] = ['legend', 'champion', 'main', 'battlefields', 'runes', 'sideboard'];

// ---- Stored (SHARE-060..065; v0.6 = SHARE-080..092) ----
interface NameLock {              // v0.6: replaces DeckLock { deckId, lockedAt }
  deckId: string;                 // UserDeck.id
  cardKey: CardKey;               // the name locked in that deck
  lockedAt: IsoDateTime;          // lock order key (SHARE-030); never displayed
}
interface StoredDeckLocks {
  schemaVersion: 2;               // v1 = [{ deckId, lockedAt }], migrated on load (SHARE-092)
  updatedAt: IsoDateTime;
  locks: NameLock[];              // at most one per (deckId, cardKey) (SHARE-022); orphans dropped on save (SHARE-062)
}
interface DeckLockStore {         // adapter: the browser cache of the account's locks (SHARE-060)
  load(): Promise<StoredDeckLocks | null>;   // throws / reports unreadable or newer → SHARE-061
  save(l: StoredDeckLocks): Promise<void>;
}

// ---- Computed (never stored, SHARE-035) ----
interface SharedPoolInput {
  decks: UserDeck[];                         // every deck in the DeckStore (SHARE-005)
  locks: NameLock[] | null;                  // null = lock store unreadable → all locks ignored (SHARE-061)
  ownership: DeckOwnershipInput;             // SPEC-007
}

interface CardUse {                          // one deck using one card (SHARE-015)
  deckId: string;
  deckName: string;
  need: number;                              // need(D, k), counted zones only
  locked: boolean;                           // v0.6: this deck's name lock on k (not the deck lock)
  hold: number;                              // hold(D, k); 0 when the name is not locked
}

interface CardPool {
  cardKey: CardKey;
  ownedForDecks: number;                     // COLL-081; 0 for an unknown card
  ownedExcluded: number;                     // COLL-081; never available
  heldTotal: number;                         // Σ hold over name locks; ≤ ownedForDecks (SHARE-031)
  free: number;                              // v0.6: ownedForDecks − heldTotal (SHARE-087)
  uses: CardUse[];                           // every user of k, SHARE-015 order
}

interface DeckLockState {
  deckId: string;
  locked: boolean;                           // v0.6: every counted cardKey has a name lock (SHARE-083)
  lockedAt: IsoDateTime | null;              // v0.6: latest name `lockedAt` of a locked deck, else null; internal, never shown
  lockedNames: CardKey[];                    // v0.6: counted cardKeys with a name lock (partly locked: some, not all)
  complete: boolean;                         // SHARE-014
  // v0.6: `short` and `cardsShort` are removed (SHARE-033 withdrawn)
}

interface SharedPool {
  locksIgnored: boolean;                     // true when input.locks === null (SHARE-061)
  byCard: Record<CardKey, CardPool>;         // counted cardKeys of all decks
  byDeck: Record<string, DeckLockState>;
}

interface CardAvailability {                 // what one deck sees for one card (SHARE-043)
  deckId: string;
  cardKey: CardKey;
  ownedForDecks: number;                     // X
  ownedExcluded: number;                     // E
  lockedByOthers: number;                    // Y (SHARE-010)
  available: number;                         // Z = max(0, X − Y) (SHARE-011)
  need: number;                              // N
  heldByThisDeck: number | null;             // H when this deck has a name lock on k (v0.6), null otherwise
  nameLocked: boolean;                       // v0.6: this deck has a name lock on k (drives the lock icon, SHARE-094)
  otherUses: CardUse[];                      // SHARE-015, without this deck
}

type LockCheck =                            // first failing check wins (SHARE-020):
  | { ok: true }                             // already-locked → read-only → locks-unreadable →
  | { ok: false; reason: 'already-locked' | 'no-cards' | 'incomplete' | 'ownership-unavailable'
                       | 'locks-unreadable' | 'read-only'; cardsShort?: number };
                                             // ownership-unavailable → no-cards → incomplete;
                                             // cardsShort only with 'incomplete'; message per SHARE-020

// computeSharedPool(input: SharedPoolInput): SharedPool                       — pure (SHARE-070)
// availability(pool: SharedPool, deckId: string, cardKey: CardKey): CardAvailability — pure
//   a cardKey not in pool.byCard (no deck uses it) gets all zeros; since v0.4 rune cards are in byCard
// canLock(pool: SharedPool | null, deck: UserDeck, readOnly: boolean, isLocked: boolean): LockCheck — pure;
//   pool null = ownership unavailable (OWN-062/063); isLocked = the deck has a DeckLock in a readable
//   lock store (v0.4.2, SHARE-020), so 'already-locked' also works with a null pool
// v0.6 (replaces lockedShortfalls, SHARE-034 withdrawn):
type NameLockCheck =                        // first failing check wins (SHARE-081)
  | { ok: true }
  | { ok: false; reason: 'already-locked' | 'read-only' | 'locks-unreadable' | 'ownership-unavailable'
                       | 'not-in-deck' | 'not-full'; available?: number; need?: number };
interface LockLoss {                         // one name lock that SHARE-090 drops
  deckId: string; deckName: string;
  cardKey: CardKey; cardName: string;
  copies: number;                            // hold(D, k) lost = the deck's need of that name
  deckUnlocks: boolean;                      // the deck was locked and stops being so (SHARE-083)
}
// canLockName(pool: SharedPool | null, deck: UserDeck, cardKey: CardKey, readOnly: boolean,
//             isNameLocked: boolean): NameLockCheck                              — pure (SHARE-081)
// lockLosses(before: SharedPool, after: SharedPool): LockLoss[]                  — pure (SHARE-087…090)
//   `after` is the pool for the collection as it would be after the change (Replace import, Undo of an
//   import: the snapshot it would restore, edits, an exclude flag) computed BEFORE it is committed; the
//   result lists the name locks SHARE-090 drops, latest lock first, and is empty when free copies cover
//   the change (no dialog). The same function with the merged state gives the SHARE-091 notice
// settleLocks(locks: NameLock[], ownedForDecks: (k) => number, decks: UserDeck[]): NameLock[]
//   — pure; the locks to keep after SHARE-090 (the Σ hold ≤ ownedForDecks invariant)
// migrateLocksV1(v1: { deckId; lockedAt }[], decks, collection input): StoredDeckLocks — pure (SHARE-092)
// With ownership unavailable (SHARE-053) the caller builds DeckLockState from the stored name locks:
//   { deckId, locked: true, lockedAt, lockedNames, complete: false } when every counted name is locked, else null
```

## Acceptance criteria
`Hextech Ray` is the card in RJ's example (H-058 brief); deck names are illustrative. "Deck 1" is
`Kennen Tempo`, "Deck 2" is `Kennen Control`, "Deck 3" (AC 9 only) is `Kennen Aggro` and needs 2 `Hextech
Ray`. Unless stated, Decks 1 and 2 each need 3 `Hextech Ray` in Main, no copy is excluded, and every other
card of every deck is owned in full.

1. **2 owned, no locks** (SHARE-011, SHARE-012, SHARE-042, SHARE-043, SHARE-020)
   **Given** `ownedForDecks('hextech ray') = 2` and no locks **When** either deck opens **Then** its Hextech
   Ray tile is `allocated 2`, fill 2/3, `partial`, label "2 of 3 available", no other-deck line (SHARE-042, v0.5);
   the card dialog's breakdown reads "Owned for decks: 2", "Locked by other decks: 0", "Available to this deck: 2",
   "This deck needs: 3", and lists "Kennen Control · needs 3 · Not locked" (from Deck 1). Lock in is
   disabled with "Lock in needs every card available: 1 card short".
2. **3 owned, Deck 1 locked** (SHARE-031, SHARE-040, SHARE-041, SHARE-042, SHARE-043)
   **Given** `ownedForDecks = 3`, both decks complete, **When** the user locks Deck 1 **Then** Deck 1 shows
   the "Locked" badge and "3 of 3 locked in" (full colour), its breakdown adds "Locked in by this deck: 3";
   Deck 2's tile is `allocated 0`, `none`, "0 of 3 available", no other-deck line (SHARE-042, v0.5);
   its dialog breakdown reads Owned for decks 3, Locked by other decks 3, Available 0, Needs 3, and lists
   "Kennen Tempo · needs 3 · Locked, holds 3"; Deck 2's missing list has `3 Hextech Ray` under `Main Deck:`;
   Deck 2's Lock in is disabled ("1 card short").
3. **4 owned, Deck 1 locked** (SHARE-011)
   **Given** AC 2 with `ownedForDecks = 4` **When** Deck 2's view opens **Then** Deck 2 shows "1 of 3 available", fill 1/3, and the
   breakdown Owned 4, Locked by other decks 3, Available 1, Needs 3.
4. **Unlock releases** (SHARE-023)
   **Given** AC 2 **When** the user unlocks Deck 1 **Then**, without reload, both decks show "3 of 3
   available", Deck 2's list row reads "Kennen Tempo · needs 3 · Not locked", and Deck 2 can be locked.
5. **Delete releases; Undo restores the deck still locked** (SHARE-024; rewritten in v0.7, RJ 2026-11-26)
   **Given** AC 2 **When** the user deletes Deck 1 (confirmation includes "Its locked cards will count toward
   your other decks again.") **Then** Deck 2 shows "3 of 3 available" and "No other deck uses this card.", and Deck 1's name locks are still stored with their `lockedAt` but are ignored by the pool.
   **When** the user presses Undo within 10 s **Then** Deck 1 is back **locked** with the same `lockedAt`, Deck 2 shows "0 of 3 available" again, and no sync ran during the window. **When** instead the user locks Deck 2 inside the window (Deck 1's `lockedAt` 2026-11-23T10:00:00Z is earlier) and then presses Undo **Then** Deck 1 is back locked and **keeps** its copies (older lock wins), Deck 2's lock is dropped whole and the sync-drop rules and notice of SHARE-091 apply to it. **Given** no Undo **When** the 10 s window ends **Then** the deck's tombstone and the removal of its name locks are pushed after one pull.
6. **Chosen Champion shares the main pool** (SHARE-002, SHARE-013)
   **Given** Deck A with Chosen Champion `Kai'Sa, Survivor` ×1 and `Kai'Sa, Survivor` ×2 in Main (need 3),
   Deck B with Chosen Champion `Kai'Sa, Survivor` ×1 and ×1 in Main (need 2), `ownedForDecks = 4`, and
   Deck A locked **When** Deck B's view opens **Then** Deck A holds 3; Deck B's available is 1, so its Champion tile is "1 of 1 available · 1 of 2 in this deck"
   (full) and its Main tile "0 of 1 available · 1 of 2 in this deck" (none; SPEC-005 OWN-033 card-total suffix); Deck B's breakdown reads Owned 4, Locked by other
   decks 3, Available 1, Needs 2.
7. **Legend** (SHARE-001, SHARE-002)
   **Given** two decks with Legend `Kennen, Heart of the Tempest` ×1, `ownedForDecks = 1`, no locks **When**
   either deck's view opens **Then** both Legend tiles are "1 of 1 available" with no other-deck line (its dialog lists the other deck).
   **When** Deck 1 is locked **Then** Deck 2's Legend tile is "0 of 1 available" (darkened) and Deck 2 is not
   complete. **Given** `ownedForDecks = 2` instead **When** Deck 1 is locked **Then** Deck 2's Legend is "1 of
   1 available". The Legend never shares a pool with `Kennen, Storm of Shuriken`.
8. **Battlefield** (SHARE-001)
   **Given** `Zaun Warrens` ×1 in the Battlefields of a locked deck and of an unlocked deck, `ownedForDecks =
   1` **When** the unlocked deck's view opens and the user expands its Zaun Warrens tile **Then** that tile is
   "0 of 1 available" with no other-deck line, and the dialog breakdown lists the locked deck with
   "needs 1 · Locked, holds 1".
9. **Superseded in v0.6 (H-664).** The v0.5 "shortfall, earliest lock wins" case (a locked deck that goes short and stays locked, "Locked · 1 card short", refills by itself) no longer exists. Its replacements are ACs 25 to 35: a removal that touches a lock asks first (AC 31), an unlock after another device's change shows the notice (AC 32), and the earliest lock keeps its copies in a conflict (AC 33).
10. **Excluded copies never count** (SHARE-004, SHARE-043)
    **Given** 4 Hextech Ray owned, 1 of them a foil tagged `Collector` (exclude from decks), so
    `ownedForDecks = 3`, `ownedExcluded = 1`, and Deck 1 locked **When** Deck 2's view opens and the user
    expands its Hextech Ray tile **Then** Deck 2's breakdown reads "Owned for decks: 3 (1 more excluded from
    decks)", "Locked by other decks: 3", "Available to this deck: 0".
11. **Locked decks can't change cards** (SHARE-025, SHARE-026)
    **Given** Deck 1 locked **When** the user opens Edit **Then** add, quantity, move and remove are disabled
    with "Unlock this deck to change its cards"; Rename works. **When** the user duplicates Deck 1 **Then**
    the copy is unlocked and shows "0 of 3 available" for Hextech Ray (Deck 1 holds all 3).
12. **Runes block lock in like any card** (SHARE-006, SHARE-014, SHARE-020; v0.4, replaces "Runes never
    block lock in")
    **Given** `KENNEN_1` ([[2026-11 RC Europe - 1 - ASC Evansrhim - Kennen]], Runes `Chaos Rune` ×9 and
    `Order Rune` ×3), every non-rune card owned in full, and no rune owned **When** the deck view opens
    **Then** the deck is not complete, `canLock` returns `{ ok: false, reason: 'incomplete', cardsShort: 2 }`
    and **pressing the lock toggle locks nothing and shows "Can't lock. Missing 12 cards."** (v0.7, SHARE-096: 12 missing copies, 9 + 3; the toggle is not `aria-disabled`; no visible reason line; the text "Lock in needs every card available: 2 cards short" is only the toggle's hidden screen-reader description). **When** the user
    imports `9 Chaos Rune` and `3 Order Rune` (SPEC-003 Add) **Then**, without reload, the deck is complete
    and Lock in is enabled.
13. **Lock store unreadable** (SHARE-061)
    **Given** `StoredDeckLocks` with `schemaVersion: 3` (v0.6: 2 is current) **When** Decks opens **Then** the banner "Locked
    decks could not be read; counts ignore locks." shows, AC 2's Deck 2 shows "3 of 3 available", Lock in
    and Unlock are disabled, and the stored record is unchanged.
14. **Determinism and purity** (SHARE-030, SHARE-035, SHARE-070; v0.6)
    **Given** two name locks on `hextech ray` with the same `lockedAt`, on decks `a1…` and `b2…`, needing 3 each, `ownedForDecks =
    4` (a conflict only a sync could make) **When** `settleLocks` and `computeSharedPool` run twice **Then** both outputs are deep-equal, the lock of `a1…` is kept (hold 3), the lock of `b2…` is dropped (hold 0; lock order `lockedAt`, then `deckId`), and the stored locks, decks and collection inputs are unchanged.
15. **Empty and runes-only decks; one ownership group per deck** (SHARE-006, SHARE-014, SHARE-020, SHARE-050, SHARE-051; v0.4)
    **Given** an unlocked deck `Rune Test` whose only entries are `Chaos Rune` ×9 and `Order Rune` ×3 in
    Runes, with no rune owned, an unlocked deck `Empty Draft` whose entries were all removed, and an unlocked
    deck `Ray Only` whose only entry is `Hextech Ray` ×3 in Main and which has 0 available (Deck 1, locked earlier,
    holds all 3 owned; v0.6: it was a "locked, short" deck before) **When** Decks opens and the user then opens `Rune Test` and `Empty Draft` **Then**
    the `Rune Test` tile reads "0 of 12 copies available" with `ownershipFilter: 'none'` (A = 0); the `Empty
    Draft` tile reads "No cards to count" with `ownershipFilter: 'none'` (R = 0); neither has a lock badge;
    `Ray Only` reads "0 of 3 copies available" with no badge and `ownershipFilter: 'none'`;
    with `own=none` all three are listed, with `own=partial` and `own=ready` none of them is; with
    `own=none&lock=locked` none is; Deck 1 (`ownershipFilter: 'locked'`) matches no `own` option
    and is listed with `lock=locked`. In `Rune Test`'s view the rune tiles read "0 of 9 available" and "0 of
    3 available" (darkened) and `canLock` returns `{ ok: false, reason: 'incomplete', cardsShort: 2 }`
    (its hidden description reads "Lock in needs every card available: 2 cards short"; pressing the toggle shows "Can't lock. Missing 12 cards.", SHARE-096); in `Empty Draft`'s view `canLock` returns
    `{ ok: false, reason: 'no-cards' }` and Lock in is disabled with "Lock in needs at least one card".
    **Given** the user then owns `Chaos Rune` ×9 and `Order Rune` ×3 and no locked deck uses runes **Then**
    `Rune Test` is `ownershipFilter: 'ready'` and can be locked.
16. **Superseded in v0.6 (H-664):** the v0.5 Replace and Undo warnings "will be 1 card short. It stays locked." and the after-Undo notice "is now 1 card short." are gone. Their cases are re-stated for the new rules in ACs 30 and 31 (Replace and Undo with free copies, and with a lock hit).
17. **Runes are shared and held like any card** (SHARE-001, SHARE-006, SHARE-031, SHARE-042, SHARE-043; v0.4)
    **Given** `KENNEN_1` and `KENNEN_7` ([[2026-11 RC Europe - 7 - HXN Gonkra - Kennen]]), both with Runes
    `Chaos Rune` ×9 and `Order Rune` ×3, every non-rune card owned in enough copies for both decks at once
    (so locking one never makes the other short on a non-rune card), `ownedForDecks('chaos rune')
    = 12` and `ownedForDecks('order rune') = 3`, no locks **When** either deck's view opens **Then** its
    Chaos Rune tile is "9 of 9 available" and its Order Rune tile "3 of 3
    available", neither with an other-deck line (SHARE-042, v0.5). **When** the user locks `KENNEN_1` **Then** `KENNEN_7`'s Chaos Rune
    tile is "3 of 9 available" (fill 3/9, partial), still with no other-deck line, its dialog breakdown reads
    "Owned for decks: 12", "Locked by other decks: 9", "Available to this deck: 3", "This deck needs: 9" and
    lists "`<KENNEN_1 name>` · needs 9 · Locked, holds 9"; its Order Rune tile is "0 of 3 available"; and
    pressing `KENNEN_7`'s lock toggle shows "Can't lock. Missing 9 cards." (6 + 3 missing copies, SHARE-096; hidden description "Lock in needs every card available: 2 cards short").
18. **A deck locked before v0.4 whose runes aren't owned** (SHARE-006, SHARE-092; SPEC-005 OWN-029; rewritten in v0.6)
    **Given** a v1 `DeckLock` for `KENNEN_1` stored before v0.4 (when runes didn't count), every non-rune card of
    it owned in full and no rune in the collection **When** Decks opens after the update **Then** the lock
    record is migrated to v2 (AC 34): every non-rune name gets a name lock, `Chaos Rune` and `Order Rune` get none,
    `KENNEN_1` is **partly locked** (no "Locked" badge, no "cards short"), its rune tiles read "0 of 9 available" and "0 of 3 available",
    and its deck tile is `ownershipFilter: 'partial'`. **When** the user imports `9 Chaos Rune` and `3 Order Rune` **Then** nothing locks by itself; the runes can now be locked from the dialog (AC 25), and once both are locked the deck is locked (AC 27).

19. **Ownership unavailable, locked deck** (SHARE-020, SHARE-051, SHARE-053; v0.4.2)
    **Given** Deck 1 (`Kennen Tempo`) has a name lock on every one of its names (`lockedAt: 2026-11-23T10:00:00Z`), the lock store is
    readable, and the collection cannot be read (OWN-062) **When** Decks opens **Then** Deck 1's view has
    `lock = { deckId, locked: true, lockedAt: '2026-11-23T10:00:00Z', lockedNames: [every name], complete: false }`, shows the closed-lock
    toggle (accessible name "Unlock deck") and no date, with no "cards short"; its tile `lockBadge` is "Locked", its
    `ownershipLine` is "Ownership unavailable" and `ownershipFilter` is `unavailable`; `lock=locked` lists it;
    `own=none`, `own=partial` and `own=ready` do not; `canLock(null, deck1, false, true)` returns
    `{ ok: false, reason: 'already-locked' }`, Unlock is enabled and works. An unlocked `Kennen Control` has
    `lock: null`, the same line and filter group, `canLock(null, deck2, false, false)` returns `{ ok: false,
    reason: 'ownership-unavailable' }` ("Ownership unavailable"), and `lock=unlocked` lists it. **Given** the
    lock store is also unreadable (SHARE-061) **Then** both decks have `lock: null` and the SHARE-061 banner shows.
20. **Unparseable `lockedAt`** (SHARE-030; v0.4.2)
    **Given** locks `a` (`2026-11-23T10:00:00Z`), `b` (`yesterday`), `c` (`2026-11-23T09:00:00Z`) and `d` (`soon`)
    **When** lock order is computed **Then** it is `c, a, d, b` (parseable first by time; then the unparseable ones by raw string, `"soon"` before
    `"yesterday"`), and the tile of `b` shows "Locked" without a date.
21. **Replace import that moves copies between cards** (SHARE-087, SHARE-090; v0.6, replaces the v0.4.2 per-card warning)
    **Given** Deck 1 with name locks on `Hextech Ray` (need 3, owned 3) and `Gust` (need 2, owned 2) **When** the user commits an Owned Cards Import of
    `2 Hextech Ray` and `3 Gust` in Replace mode **Then** the IMP-050 confirmation lists "'Kennen Tempo': 3 Hextech Ray" only (the lock on `Gust` is not affected although the total owned is unchanged). **Given** instead `3 Hextech Ray` and `2 Gust` **Then** no lock is affected and no locked-deck line is shown.
22. **Rename a locked deck** (SHARE-025; v0.4.5, RJ 2026-11-25)
    **Given** Deck 1 `Kennen Tempo` locked at `2026-11-23T10:00:00.000Z` holding 3 `Hextech Ray` of 3 owned, and Deck 2 (unlocked) needing 3 `Hextech Ray`, shown "0 of 3 available" **When** the user renames Deck 1 to
    `Kennen budget` (and changes its description) **Then** Deck 1 is still locked with the same `lockedAt`, still holds 3, its badge still reads "Locked", Deck 2 still reads "0 of 3 available" and its
    "Other decks using this card" row now reads "Kennen budget · needs 3 · Locked, holds 3"; the card controls of the deck (when a card editor exists) still say "Unlock this deck to change its cards". **Given** the same deck is a tournament deck **Then** the rename is allowed too and its `source` is unchanged.
23. **Lock and Unlock feedback; reason line** (SHARE-020, SHARE-029; v0.4.5)
    **Given** a complete unlocked deck `Kennen Tempo` **When** the user presses the lock toggle (v0.4.9; SPEC-005 AC 39) and confirms Lock in **Then** while saving the toggle is `aria-disabled`, then it shows the closed lock and a snack bar says "Kennen Tempo is locked in."; **When** the user presses the toggle on the locked deck **Then** the lock goes at once and a snack bar says
    "Kennen Tempo is unlocked. Its cards count toward your other decks again." with no Undo. **Given** an incomplete deck 3 cards short **Then** (v0.7, H-670) the lock toggle is **not** `aria-disabled`, `aria-pressed` is false, **no reason line is visible**, and "Lock in needs every card available: 3 cards short" is **visually hidden text** that is the toggle's `aria-describedby`; pressing it shows the SHARE-096 notice (AC 36). Other reasons (read-only, locks unreadable, ownership unavailable, no cards, saving) keep `aria-disabled` with focus kept.
    **Given** the save fails **Then** the notice "Couldn't save the lock. Try again." shows and nothing changes.
24. **No other-deck line on tiles or rows; the dialog keeps it** (SHARE-042, SHARE-043, SHARE-044; v0.5, RJ 2026-11-26, H-663)
    **Given** `Kennen Tempo` and `Kennen Control` each need 3 `Hextech Ray` in Main, `ownedForDecks = 3`, and `Kennen Tempo` is locked **When** `Kennen Control`'s Deck detail opens in **Card view** **Then** the Hextech Ray tile reads "0 of 3 available" and has no text, icon or count about other decks (no "Also in 1 other deck", no "· 1 locked"), and its accessible name is "Hextech Ray, Main Deck, 0 of 3 available". **When** the user switches to **List view** **Then** the row reads "3× Hextech Ray" with "0 of 3 available" and the same absence, and the same accessible name. **When** the user presses the tile or row (the dialog below 64rem, the Card tab from 64rem) **Then** it shows "Locked by other decks: 3" and, under "Other decks using this card", "Kennen Tempo · needs 3 · Locked, holds 3" (AC 2). **Given** a card no other deck uses **Then** the tile is the same and the dialog reads "No other deck uses this card." **Given** the deck is locked **Then** its tiles still read "3 of 3 locked in" and show no other-deck line. The Lock in confirmation still names other decks that use its cards (SHARE-021, AC 23).

**v0.6 (H-664) ACs 25 to 35.** Same example data: `Kennen Tempo` (Deck 1) needs `Hextech Ray` ×3 in Main and `Gust` ×2 in Main; `Kennen Control` (Deck 2) needs `Hextech Ray` ×3; `Kennen Aggro` (Deck 3) needs `Hextech Ray` ×2 and `Gust` ×2. Every other card of every deck is owned in full. Unless stated `ownedForDecks('hextech ray') = 3` and `('gust') = 2`.
25. **Lock one name** (SHARE-080, SHARE-082, SHARE-094; RJ 2026-11-26)
    **Given** no locks **When** the user opens `Kennen Tempo`'s Hextech Ray in the card dialog and presses "Lock these copies" **Then** one `NameLock { deckId: Tempo, cardKey: 'hextech ray', lockedAt: now }` is stored with no confirmation; Tempo's Hextech Ray tile and row show a small lock icon and read "3 of 3 locked in" with no other lock text; Tempo is **not** locked (Gust is open: no "Locked" badge on its list tile, the header toggle is open, `lock=locked` does not list it); `Kennen Control`'s Hextech Ray reads "0 of 3 available" and its dialog says "Locked by other decks: 3". The dialog's control now reads "Unlock these copies".
26. **Locking is blocked unless the name is fully available** (SHARE-081)
    **Given** AC 25's lock, **When** the user opens `Kennen Control`'s Hextech Ray dialog **Then** the Lock control is disabled (`aria-disabled`, focusable) with the visible line "Lock needs every copy available: 0 of 3", and no lock is stored (v0.7: the control is operable, and pressing it shows "Can't lock. Missing 3 copies.", AC 37). **Given** instead `ownedForDecks = 2` and no lock **Then** the line reads "Lock needs every copy available: 2 of 3" in either deck.
27. **The last name locks the deck** (SHARE-083, SHARE-029)
    **Given** AC 25 **When** the user locks Tempo's `Gust` the same way **Then** Tempo is locked automatically: its header toggle closes, its list tile shows "Locked", `lock=locked` lists it, the snack bar reads "Kennen Tempo is locked in.", and its cards can't be edited (SHARE-025). No confirmation dialog appeared.
28. **Deck toggle locks every name; unlocking clears only that deck's names** (SHARE-084, SHARE-023)
    **Given** `ownedForDecks('hextech ray') = 5` and `('gust') = 2`, Tempo fully locked by AC 27 and **Aggro** with a name lock on `Hextech Ray` (needs 2) only **When** the user presses Tempo's lock toggle **Then** Tempo is unlocked at once (no confirmation), **all** its name locks are removed (no lock icon on its tiles), **Aggro's** `Hextech Ray` lock is unchanged (lock icon stays; Σ hold = 2), Control's Hextech Ray reads "3 of 3 available", and the snack bar reads "Kennen Tempo is unlocked. Its cards count toward your other decks again." **When** the user then presses the toggle on Tempo again (complete) and confirms **Then** Tempo has name locks on `Hextech Ray` and `Gust` with one `lockedAt`, and is locked.
29. **Unlocking one name in a locked deck** (SHARE-085; proposal, Open question 7)
    **Given** Tempo locked (AC 27) **When** the user opens its `Gust` dialog and presses "Unlock these copies" **Then** the `Gust` lock is removed, Tempo is **not locked** (header toggle open, no "Locked" badge, `lock=locked` does not list it), its Hextech Ray tile keeps its lock icon and "3 of 3 locked in", `Gust`'s tile loses its icon and reads "2 of 2 available", and the snack bar reads "Kennen Tempo is no longer fully locked." (RJ-approved wording, 2026-11-26, "Approve as built").
30. **Removal uses free copies first; no dialog** (SHARE-087, SHARE-089)
    **Given** `ownedForDecks('hextech ray') = 5`, Tempo's Hextech Ray locked (holds 3, free = 2) **When** the user commits a Replace import that leaves 3 Hextech Ray **Then** the IMP-050 confirmation lists the removed and changed names as before and has **no** locked-deck lines, the lock stays, and Tempo's tile still reads "3 of 3 locked in". **Given** instead an Add import of `2 Hextech Ray` committed on top of 3 owned (5 owned, Tempo holds 3) and no manual edit since **When** the user presses Undo (IMP-052) **Then** the collection is back to 3 with no confirmation and the lock stays. **Given** the same Add import with no lock **Then** Undo also runs at once.
31. **Removal that hits a lock: dialog; confirm and cancel** (SHARE-087…090, SHARE-088; RJ-approved wording, v0.8)
    **Given** Tempo locked (AC 27; holds 3 Hextech Ray and 2 Gust; owned 3 and 2) and Aggro with no locks **When** the user commits a Replace import that leaves 2 Hextech Ray (and 2 Gust) **Then** the IMP-050 confirmation shows, besides the removed and changed names, "Some of the cards you are removing are locked in your decks. Going on unlocks them:" with the line "'Kennen Tempo': 3 Hextech Ray" and "'Kennen Tempo' will no longer be locked." (v0.7: when the same removal hits two names of one deck, e.g. a Replace that leaves 2 Hextech Ray and 1 Gust, the deck has **one** line, "'Kennen Tempo': 3 Hextech Ray, 2 Gust", names joined with ", ", as built.) **When** the user cancels **Then** the collection, the locks and Tempo's locked status are unchanged and no notice shows. **When** the user commits again and confirms **Then** `ownedForDecks('hextech ray') = 2`, the `Hextech Ray` name lock is removed, Tempo is not locked, its Gust lock stays (icon on `Gust`), Tempo's Hextech Ray reads "2 of 3 available", and nothing else is changed. **Given** instead an Undo of an import that lowers 3 → 2 with the same lock **Then** the same lines appear in the Undo's confirmation (inside the COLL-058 one when manual edits followed); after confirming, no further notice.
32. **A sync drops a lock; notice, no dialog** (SHARE-091; SPEC-010 SYNC-074; RJ 2026-11-26 answer 3)
    **Given** the laptop and phone synced with Tempo locked (AC 27) **When** the phone lowers `hextech ray` to 2 and the laptop pulls **Then** on the laptop, with **no dialog**, Tempo's `Hextech Ray` lock is dropped, Tempo is not locked, its `Gust` lock stays, and **one** notice shows: "Locks removed after a change on another device." with the line "'Kennen Tempo' is no longer locked: Hextech Ray unlocked." (RJ-approved wording, 2026-11-26, "Approve as built"). **Given** the pull lowers a name nobody locked, or only free copies **Then** no lock changes and no notice shows.
33. **Conflict: the earlier lock keeps its copies** (SHARE-032, SHARE-090)
    **Given** `ownedForDecks('hextech ray') = 3`, the laptop locks Tempo's Hextech Ray at 10:00 and the phone, offline, locks Control's Hextech Ray at 10:05 **When** both sync **Then** both devices keep Tempo's lock (hold 3), drop Control's (hold 0) and show the SHARE-091 notice for Control; Σ hold = 3 ≤ owned.
34. **Migration from deck-level locks** (SHARE-092)
    **Given** a stored v1 record `{ schemaVersion: 1, locks: [{ deckId: Tempo, lockedAt: '2026-11-23T10:00:00Z' }] }`, Tempo with `Hextech Ray` ×3 and `Gust` ×2 fully owned **When** Decks loads **Then** the record becomes `schemaVersion: 2` with `NameLock`s `(Tempo, 'hextech ray')` and `(Tempo, 'gust')`, both `lockedAt: '2026-11-23T10:00:00Z'`; Tempo is locked exactly as before, its holds and the other decks' available counts are unchanged and no notice shows; running the migration again on the v2 record changes nothing. **Given** a v1 lock for a deck the store no longer holds **Then** it is dropped. **Given** a v1-locked deck that was short on `Gust` (1 owned, hold 1 of 2) **Then** `Hextech Ray` is locked, `Gust` is not, the deck is partly locked and no notice shows (Open question 12).
35. **Control only in the dialog; icon only on tiles and rows** (SHARE-094, SHARE-042)
    **Given** Tempo's Hextech Ray locked **When** Deck detail shows Card view and List view **Then** the tile and the row each show a small lock icon, the same count label and **no** Lock or Unlock button and no other lock text, and their accessible name is "Hextech Ray, Main Deck, 3 of 3 locked in, Locked in this deck" (proposal) with no other-deck information. **When** the user opens the dialog **Then** the Unlock control is there, and nowhere else.

**v0.7 (H-670, RJ 2026-11-26, chat) ACs 36 to 39.** Same example data as ACs 25 to 35.
36. **"Can't lock" notice on a deck that is not complete** (SHARE-096 (a), SHARE-020; H-670)
    **Given** `Kennen Tempo` (Deck 1) needs `Hextech Ray` ×3 and `Gust` ×2, `ownedForDecks('hextech ray') = 1` and `('gust') = 2`, no locks, **When** its `/decks/<id>` opens at 390 px and at 1440 px **Then** the lock toggle is open ("Lock deck"), not `aria-disabled`, `aria-pressed="false"`, no reason line is visible anywhere, and the toggle's `aria-describedby` points at visually hidden text "Lock in needs every card available: 1 card short". **When** the user presses it **Then** nothing is locked (no confirmation, no `NameLock` stored, no sync), `aria-pressed` stays false, and an info notice at the top of the page reads **"Can't lock. Missing 2 cards."** (2 missing copies of `Hextech Ray`; `x` counts copies, not names). **Given** the deck is missing exactly 1 copy **Then** it reads **"Can't lock. Missing 1 card."** **Given** instead 0 `Hextech Ray` and 1 `Gust` owned **Then** `x` = 3 + 1 = 4 ("Can't lock. Missing 4 cards."), although 2 names are short.
37. **"Can't lock" notice on a card name that is not fully available** (SHARE-096 (b), SHARE-081; H-670)
    **Given** AC 26's data (`Kennen Control`, `Hextech Ray` need 3, available 0, `ownedForDecks = 3` and Tempo holds 3) **When** the user opens its dialog and presses "Lock these copies" **Then** nothing is stored, the dialog stays open with its visible line "Lock needs every copy available: 0 of 3", the control is not `aria-disabled`, and the notice **"Can't lock. Missing 3 copies."** shows above the dialog at the top of the page. **Given** `ownedForDecks = 2` and no lock **Then** "Can't lock. Missing 1 copy." (singular). **Given** the deck is read-only or the lock store is unreadable **Then** the control stays `aria-disabled` with its reason and (v0.8, SHARE-097, AC 40) pressing it shows "Can't lock. This deck is read-only." / "Can't lock. Locked decks could not be read." (v0.7 showed no notice here).
38. **No notice when the lock works; one notice per press** (SHARE-096, SHARE-029)
    **Given** a complete deck **When** the user locks it **Then** no "Can't lock" notice shows (SHARE-029 (a) shows). **Given** AC 36's incomplete deck **When** the user presses the toggle twice **Then** each press shows the notice at the same place.
39. **The old reason string is not shown, only read** (SHARE-020 v0.7; H-670)
    **Given** any incomplete deck **Then** a text search of the visible page for "cards short" finds nothing, and the string "Lock in needs every card available: `<n>` cards short" is present only as the toggle's visually hidden description. **Given** a code search `rg "cards short" web/src` **Then** it finds only that string's builder (`cardsShortText`), comments about history and tests (the H-665 Accept line "finds only history comments" is superseded; Open question 18).

**v0.8 (H-675, RJ 2026-11-26, chat) ACs 40 and 41.** Same example data as ACs 25 to 39.
40. **"Can't lock" notice for the other blocking reasons** (SHARE-097; H-675; strings are builder defaults)
    **Given** `Kennen Tempo` is read-only (DECK-091) **When** the user presses its lock toggle **Then** nothing is locked or stored, the toggle stays `aria-disabled` and focusable, and an info notice at the top of the page reads **"Can't lock. This deck is read-only."** **Given** the lock store is unreadable (SHARE-061) **Then** the toggle's notice reads "Can't lock. Locked decks could not be read." **Given** ownership is unavailable (SPEC-005 OWN-062) and the deck is not locked **Then** it reads "Can't lock. Ownership unavailable." **Given** an empty deck (no entry at all) **Then** it reads "Can't lock. Lock in needs at least one card." **Given** a deck that is both read-only and short of cards **Then** one notice, the first failing reason in the SHARE-020 order, "Can't lock. This deck is read-only." (not the missing-cards notice). **Given** the card dialog of a name in the read-only deck **When** the user presses "Lock these copies" **Then** "Can't lock. This deck is read-only."; with the lock store unreadable, "Can't lock. Locked decks could not be read." **Given** a locked deck whose toggle unlocks, or any press that locks **Then** no "Can't lock" notice shows. **Given** `rg "Can't lock" web/src` **Then** the reason sentences are not retyped: the notice is built from the existing reason strings.
41. **A save in progress ignores the press** (SHARE-097 (d), SHARE-029 (c); H-675)
    **Given** a complete deck whose lock is saving (the toggle is `aria-disabled`) **When** the user presses the toggle again **Then** no notice shows, no second save starts and the first save completes as before. **Given** the card dialog's control while its lock saves **Then** the same: ignored, no notice.

## Out of scope
- Sharing decks with other people. *(Accounts and syncing locks between a user's own browsers were out of scope
  until v0.4; since v0.4.1 they are specified in [[Accounts and Sync]] SPEC-010.)*
- Reserving a specific printing for a deck ("lock my foil into this deck"): decks stay by `cardKey` (DECK-096).
- Lock priorities the user sets, or automatic suggestions of which deck to lock. *(v0.5 also listed "partial locks (locking some cards of a deck)" here; since v0.6 they are in scope as name locks, SHARE-080.)*
- Reserving only some of a deck's copies of one name (a name lock holds the deck's whole need of it, SHARE-090).
- Tokens (not cards, [[Physical Copies Across Decks]] fact 13; rejected by DECK-026). *(v0.3 also left
  runes out of scope, SPEC-009; since v0.4 they are counted, SHARE-006.)*

## Open questions / BLOCKED
1. **Resolved 2026-11-23: RJ accepted the Claude defaults (ADR-0006 "Shared cards, lock in and runes"):** earliest lock wins
   (SHARE-030/031); a lock never yields to an unlocked deck (SHARE-032); short decks stay locked and are
   flagged (SHARE-033); no card edits while locked (SHARE-025); Undo after delete restores unlocked (SHARE-024).
2. **Resolved 2026-11-23 (RJ): no force lock.** A deck short only because of copies locked elsewhere can't be
   locked; lock needs complete (SHARE-020).
3. No research blockers: the section rules come from [[Physical Copies Across Decks]] (verified 2026-11-23).
4. **Resolved 2026-11-24 (RJ):** runes are counted like any card ("Allow users to import runes as well and
   treat them like any other card."), reversing ADR-0006's 2026-11-23 "runes are ignored" (SHARE-001,
   SHARE-006; SPEC-009 withdrawn). A deck locked before this change keeps its lock and may become short
   (AC 18); no notice is shown (SPEC-005 OWN-029, open question 7 there).

5. **Resolved 2026-11-25 (RJ, in chat, H-157; was "For RJ (H-076, SHARE-053)"): a locked deck keeps showing its lock while ownership is unavailable** (the recommended option). It keeps the "Locked" badge and its place under the lock filter, Unlock stays enabled, Lock in is disabled with "Ownership unavailable", the deck tile line reads "Ownership unavailable", and the deck is in its own filter group `unavailable`, not "None available" (SHARE-053, SHARE-051, SHARE-020; SPEC-005 OWN-065). The alternatives (hide the lock state until ownership is back, or the longer tile sentence "Your collection could not be read") were **not used**.
6. **Resolved 2026-11-25 (RJ, in chat, H-157; was "For RJ (H-076, SHARE-034)"): the shortfall warning compares per card** (the recommended option): a locked deck is named when it holds fewer copies of any one card after the change, even when the total is unchanged (SHARE-034, `lockedShortfalls`, AC 21). The v0.4.1 total comparison was **not kept**.

7. **Resolved 2026-11-26 (RJ, in chat, multiple choice "Deck unlocks, others stay"): unlocking one name in a fully locked deck** leaves the deck not locked and its other names locked (SHARE-085). The alternative (unlocking the whole deck) was not used.
8. **(a) Resolved 2026-11-26 (RJ, chat, "Approve as built", v0.8); (b) resolved earlier; (c) a reading, below: the removal confirmation** (SHARE-088, SHARE-090). (a) **Wording approved by RJ as built:** title "Unlock cards in your decks?", body "Some of the cards you are removing are locked in your decks. Going on unlocks them:", lines "'`<deck>`': `<n>` `<card>`" and "'`<deck>`' will no longer be locked.", buttons Cancel / "Unlock and continue". (b) **Resolved 2026-11-26 (RJ, in chat, "Most recently locked"): which deck loses when two decks hold the name:** the most recently locked name lock drops first, whole (SHARE-090); the earliest locks keep their copies. (c) A lock drops whole, so the copies freed can exceed the copies removed; the rest become free.
9. **Partly resolved 2026-11-26 (RJ, chat, "Approve as built", v0.8): locking one name** (SHARE-082, SHARE-029). **Approved by RJ:** the control labels "Lock these copies" / "Unlock these copies", the auto-lock snack bar "`<deck>` is locked in." and the partial-unlock snack bar "`<deck>` is no longer fully locked.". **Still a proposal, not asked:** no confirmation for one name (the deck-level lock keeps its confirmation); no snack bar when locking a name that does not complete the deck or unlocking a name of a deck that is not locked; the tile icon's accessible name "Locked in this deck" (mine).
10. **For RJ (H-664): the count label of a locked name** (SHARE-040, SHARE-094). Your answer 2 says tiles show "just a small lock icon … and no other text". Proposed: a locked name keeps the count label, which reads "`<q>` of `<q>` locked in" (as a locked deck's tiles did); the icon is the only *added* mark. Alternative: keep "available" and show only the icon.
11. **Resolved 2026-11-26 (RJ, in chat, "No badge, counts as not locked"): partly locked decks** (SHARE-051, SHARE-094): a deck with some names locked shows no badge on its list tile and is found under the lock filter "Not locked"; only a fully locked deck shows "Locked". (A hint such as "3 of 12 cards locked" was not asked for and is not specified.)
12. **For RJ (H-664): migration of a short locked deck** (SHARE-092). A deck locked before today and already short on a name (holds < need) has no valid lock on that name under the new rule. Proposed: lock the names that are fully held, leave the short ones open, make no notice, so the deck becomes partly locked. Alternative: tell the user once with a notice.
13. **For RJ (H-664): editing a partly locked deck's cards** (SHARE-093). Proposed: a card change that alters or removes a locked name drops that name's lock; only a fully locked deck freezes its cards (SHARE-025). There is no card editor on Deck detail today, so this matters for changes from another device (SPEC-010 SYNC-072) and for a later editor.
14. **Resolved 2026-11-26 (RJ, chat, "Approve as built", v0.8): the sync notice** (SHARE-091). The single combined notice and "one line per unlocked deck" are his answer 3; the wording "Locks removed after a change on another device." and its per-deck lines (as built) are approved by him.
15. **ADR-0006 text this changes (RJ owns ADRs; not edited here).** In "Shared cards, lock in and runes" and the decisions accepted on 2026-11-23: (a) "a locked deck that falls short stays locked" and its flag / warning ("Locked · n cards short", "… will be n cards short. It stays locked.") are reversed (design decision 5); (b) "lock in" is described per **deck** ("when a deck is complete, the user can lock it in"); it is now per card name, with the deck lock derived (SHARE-083), and "no partial locks" no longer holds; (c) the sentence that the deck-level lock is "until that deck is unlocked or deleted" stays true for the deck toggle. Please confirm the ADR may be updated, or say how to word it.
16. **Not decided here (nothing blocks):** the size of `state/locks` with per-name entries (SPEC-010 SYNC-017, builder to measure and record in [[Firestore Data Shape]]), and the Firestore rules cap for the `locks` map (SYNC-112: 400 entries today, too low). *(v0.7: built in H-665, the cap is 6,000; the build measured the Large test data at 62 entries, 7,658 B, and a 6,000-entry `state/locks` at 715,290 B, a little above SYNC-123's 700 KB level, which is worded for the collection document and logs no warning for locks; whether SYNC-123 should cover `state/locks` is not decided, SPEC-010 Open question 18.)*
17. **Resolved 2026-11-26 (RJ, chat, multiple choice "Yes, show a notice", H-675, v0.8): the other lock reasons now show a notice** "Can't lock. " plus the reason's existing sentence (SHARE-097, ACs 40, 41); a save in progress shows none. The exact strings are builder defaults for RJ to confirm. History (v0.7): You said to remove the visible line "Lock in needs every card available: n cards short". As built, the **whole reason line is gone for every reason** (read-only, locks unreadable, ownership unavailable, no cards), each kept only as hidden screen-reader text on a toggle that stays `aria-disabled`, and those cases show **no** "Can't lock" notice (you asked for the notice only for unmet locking requirements). A sighted user pressing a disabled toggle for one of those reasons sees nothing. Say if you want a notice or a visible reason there.
18. **Spec gap, H-665 Accept (v0.7, build note gap 2).** The H-665 row's check "`rg "cards short|shortfall" web/src` finds only history comments" cannot hold: the SHARE-020 reason string is still a spec string and is now the toggle's hidden screen-reader description (`cardsShortText`). Resolved by AC 39: the string may remain there; every other "cards short" or `shortfall` hit must be a history comment or a test. H-670's Accept uses the corrected check.
19. **Reading to confirm (v0.7, build note gap 3).** `computeSharedPool` settles the stored name locks itself, so a lock whose need no longer fits (collection lowered, or a conflict between devices) shows as **not locked at once**, even before a removal path or a sync drops it from storage (AC 14 asks for the later lock to be hold 0). The spec has no rule on the gap between "shown unlocked" and "removed from storage". Proposed: keep as built (the display never over-holds copies, and the next save or sync removes the dead lock). RJ's wish is not recorded.
20. **Conflict to settle (v0.7, build note gap 6).** SHARE-081 / OWN-121 (b) say the per-name control is disabled with "Ownership unavailable" as visible text. As built it is **not shown** while ownership is unavailable (the card content has no breakdown then, SPEC-005 OWN-112, OWN-062), so a partly locked deck's names cannot be unlocked one by one until ownership is back (the deck toggle still unlocks a fully locked deck; tiles still show the lock icon from storage). Proposed: keep as built and reword SHARE-081 / OWN-121 (b) once RJ agrees; RJ has not been asked.

## Changelog
Current: **0.9 (2026-11-28, H-703, RJ 2026-11-28, chat, ADR-0010 §3 and answers parts 1 and 2):** status `superseded` by [[Physical Copies and Folders]] (SPEC-015 0.1): the shared pool and the card-name locks are replaced by physical copies in places and per-deck locks; a mapping block at the top of the Summary says which SPEC-015 IDs replace which SHARE IDs. No requirement text below was edited; nothing below is in force. History: [[Shared Cards and Lock-in changelog]]
