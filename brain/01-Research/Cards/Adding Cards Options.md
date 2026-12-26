---
tags: [research, collection, options]
area: cards
status: proposed
updated: 2026-12-25
as_of: 2026-12-09
board: [H-1100, H-1101, H-1102, H-1103, H-1104]
sources:
  - note: "[[Adding Cards Sources]] (facts, sources and dates, 2026-12-09)"
  - note: "[[Collection Import Formats]] (formats, 2026-11-24)"
  - note: "[[Riot Developer Rules]] (policy, 2026-12-08)"
  - url: https://map.rgpub.io/public/riftbound/latest/media/en/ogn030a298card_image_mockup.png
    tier: official
---
# Adding Cards Options (new ways to add cards to a collection)

## Summary
> **RJ decided, 2026-12-09, in chat (H-1100), his words:** "Let's allow something like this instead of immediately opening a dialog. Each "option" will be Paste, Import (csv or txt file, or Search for a card, which pulls up the same dialog llto add a card to wishlist"
>
> **What "something like this" shows** (RJ's screen recording of the Google Drive Android app, viewed by the orchestrator): tapping the round **+** button turns it into an **×**, dims the page behind, and stacks labelled pill buttons above it (icon + text, one per action). Tapping **×** or the dimmed page closes the stack. This is the Material 3 "FAB menu" pattern (inference from the recording; the Material name is not from RJ).
>
> **So option 1 changes shape.** The Collection **Add to your collection** FAB no longer opens the import dialog straight away. It opens a FAB menu with three actions: **Paste** (the import dialog with the text box), **Import** (a CSV or TXT file; the file picker, then the same import review), and **Search for a card** (the SPEC-014 search in add mode, the same dialog as the Wishlist's **Add cards**, WISH-021, adding to the collection instead). The "Find cards" tab proposed below is withdrawn. Board row: H-1105 (spec-writer).
>
> **Details that are *default, proposed* (not RJ's words), for the spec-writer:**
> - **Which printing Search adds. RJ, 2026-12-09, chat: "Per printing".** Results are one per printing (like the trade host, SEARCH-064), so a card-number search (SEARCH-015) lands on the exact printing. Open question 8, answered.
> - **How Search adds. RJ, 2026-12-09, chat: "Build a list first".** Each **Add** puts the printing on a pending list (with a count), and nothing is saved until the player confirms the list once. The list then goes through the import's review, IMP-081 deck fill, Card Inbox and **Undo** like any import (that last part is *default, proposed*). Open question 9, answered.
> - **Import:** keeps `.xlsx` too, since the import already accepts it (IMP-001), though RJ named "csv or txt".
> - **The menu everywhere:** on phones and desktop alike, keyboard reachable (Escape closes it, focus returns to the FAB); the empty state's own button and `/collection?add=1` open the same menu (*default, proposed*).

RJ asked on 2026-12-09 for new ways to add physical cards to a collection. Today there is **one way in**: the **Add to your collection** dialog, where the player pastes or uploads a text, CSV or Excel list ([[Collection Import]] SPEC-003). There is no per-card "+1" anywhere: the Collection card dialog moves or removes copies but has no add ([[My Collection]] COLL-103, COLL-116).

**Ranked shortlist, recommended first** (everything is *default, proposed* until RJ decides):

1. **Quick add by number or name** (H-1100, **RJ said yes on 2026-12-09, as a FAB menu: see the box above**). Type `ogn 30a` or `Jinx`, pick the printing and add, repeating fast. This reuses SEARCH-015 card-number search and the import commit. Small effort, exact, free, and uses Riot data only.
2. **Set checklist** (H-1101). Show a whole set in collector-number order from the Riot snapshot, with a − / + on each tile, then review and add. This suits binders and freshly opened boosters. Medium effort, exact, free, Riot data only.
3. **Scan the printed code with the camera** (H-1102). Read `OGN • 030a/298` from the bottom-left of the card on the device, check it against the 1,415 known codes, and confirm against the Riot card image. Large effort and needs a prototype first. Accuracy is unknown until we measure it. Free and private if it runs on the device. Ask Riot in an App Note.

   > **RJ decided, 2026-12-11, in chat (H-1102), his words:** "ok that plan works for me. You'll try to read some data on the card and the bottom left numbers/card number. but i'd also like to keep it continuous. so once it locks and find the card, the video stream is still going. waits like 3/4 seconds for the user to get a nother card ready then look for another card"
   >
   > The plan he approved: read the printed code, snap it to the known codes, confirm with the Riot image; a throwaway spike on ~50 real cards first; artwork matching only as a later fallback, after the App Note answer. "3/4 seconds" is read as 3 to 4 seconds (*default, proposed*; a setting in the spike).
4. **Presets for other tools' exports** (H-1103). Recognise the CSV or text that phone scanner apps export (Rift TCG Scanner, TCG Stacked and others), so players can scan there and import here. Small effort per format, but blocked on real sample files and on reading each site's terms.
5. **"I own this deck"** (H-1104). One action on a deck adds the copies it is missing to the collection, for players who bought or built a whole list. Small effort; exact only if the player really owns the list.

**Not recommended now:** artwork image recognition, product barcodes, "add a whole booster", precon presets, and copying a friend's collection (reasons in §3).

The facts behind this note are in [[Adding Cards Sources]]. Nothing here is a spec; each board row asks RJ for a yes before a spec-writer touches it.

## 1. How adding works today (dev at `5a81b2d`, plus PR #183)
- **One entry point:** the **Add to your collection** dialog, opened from the FAB on `/collection`, the empty state, or `/collection?add=1` (SPEC-003 IMP-060, SPEC-007 COLL-094). Code: `web/src/app/shared/import/` (`import-dialog.ts`, `parse-card-list.ts`, `collection-commit.ts`).
- **Input:** paste, or upload `.txt`, `.csv` or `.xlsx`. Every line needs a quantity (IMP-021). A line may carry a printing code such as `OGN-030a` or `RAD 001/167` (IMP-064…070). Piltover deck codes, TTS tokens and Riot decklist text are parsed too (IMP-031…036).
- **Commit:** Add (the default) or Replace. New copies land in **Card Inbox** (SPEC-015). PR #183 adds **IMP-081**: before saving, a step shows which decks the new copies fill, with a choice to skip the fill.
- **Search:** PR #183 adds **SEARCH-015**: a card number such as `RAD-090` or `rad090a` finds that printing in every search box.
- **Friends and Trades** ([[Friends and Visibility]], [[Trades]]) already move copies between two players, and received cards land in Card Inbox.
- **Gap:** adding one or two cards means typing a quantity and a name or code into a text box. A player with a binder sorted by number has no quick way in.

## 2. Options compared

Riot column: the rule is "Your App may only use Riftbound assets (including cards) provided by the Riot API" ([[Adding Cards Sources]] fact 2.1, official, 2026-12-09). "Riot data only" means the option matches against `data/cards.json` (the `riftbound-content-v1` snapshot) and shows Riot images, and nothing else.

| # | Option | For the player | Effort | Accuracy | Cost | Privacy | Riot rules |
|---|---|---|---|---|---|---|---|
| 1 | **Quick add by number or name** | In the Add dialog, a second tab **"Find cards"** next to "Paste or upload": a search box (SEARCH-010 + SEARCH-015) with results as tiles; tap a tile to choose the printing, set the count with − / +, then **Add**. The list builds up on the side and commits through the same review and fill (IMP-081). A **"Add copies"** button in the card dialog of every card in the card search covers one-offs. | **S–M**: no new parsing; the search, `lookupPrinting` and the commit exist | **Exact**: the player picks the printing they hold, with its Riot image | Free | Nothing new leaves the device; the result is the same Firestore write as today | Riot data only. Fine. |
| 2 | **Set checklist** | Pick a set (OGN, SFD, …) and see every printing in collector-number order with its image; − / + on each tile; filters "Base only / Alt-art / Overnumbered"; a running total; **Review and add**. Good for a binder in number order or a stack of opened boosters. | **M**: a new view over the snapshot plus stepper state; commit reused | **Exact** | Free | As today | Riot data only. Fine. Packs are random (fact 5.3), so this is the honest form of "add a booster". |
| 3 | **Camera: read the printed code** | **Scan cards** in the Add dialog opens the camera; the player holds one card at a time under a guide box at the bottom-left; each read shows the matched Riot image and "+1"; misreads are tapped away; then review and add. Desktop or no camera: the button is hidden and options 1 and 2 remain. | **L**: camera UI, an on-device text reader, a match step, a prototype first | **Unknown until measured.** In its favour: the code line is plain white sans-serif text on a black band (fact 1.8), its shape is fixed (`SET • NNN[a or *]/TOTAL`), and the read can be checked against the 1,415 known codes, so a wrong read mostly becomes "not found" instead of a wrong card (inference). Against it: small text, foil glare, phone focus (*unverified*). Third-party scanners publish no accuracy figures (fact 3.7). | Free if the text reader runs in the browser (Tesseract.js is Apache-2.0, fact 6.4). It adds a **dependency** and a download of unknown size (*unverified*). A cloud OCR API would cost money and send photos away, so no. | Frames stay on the device and are never stored or uploaded (to state in the privacy notice). The camera needs HTTPS and a permission prompt (fact 6.1). | Matching uses Riot data only, and the photo is the player's own. The policy is **silent** on scanning (fact 2.2), so ask in the **H-011 App Note**. |
| 3b | Camera: recognise the **artwork** | Same camera flow, matched by picture instead of text | **XL**: fingerprints of 1,415 Riot images, a model, CORS on `map.rgpub.io` unknown (H-956) | **Worse than 3 for printings**: a signed and an unsigned copy can differ only by a small signature and foil (inference, not checked), so the printing still needs the code | Free on the device, large download | As 3 | Fingerprints derived from Riot images: **gray**, App Note fact 2.6 |
| 4 | **Presets for other tools' exports** | **Paste or upload** gains "From another app" hints; the parser recognises known column layouts (a TCGplayer-style Product ID column, Rift TCG Scanner's CSV, …) and maps them to Riot printings by set and number, or by name | **S per format**, but **blocked**: no public sample files (Collection Import Formats fact 10; Adding Cards Sources 4.3–4.11) | Exact when the file has set and number; by name otherwise (IMP-025, ambiguity flagged) | Free | The player's own file; nothing fetched from the other site | The user brings their own file; no scraping (portal rule 7). The other sites' terms are **unread** (404 or not checked, 4.2, 4.4, 4.6, 4.7). Third-party IDs such as TCGplayer's are not Riot data, so **match by set and number, never store their IDs**. |
| 5 | **"I own this deck"** | On a deck (yours, or a tournament deck once added): **Add missing cards to my collection** shows the copies the deck lacks, then adds them to the collection and fills the deck (SPEC-015 auto-fill) | **S**: the missing-copies list exists (SPEC-005 ownership view, SPEC-016 "Add missing" to wishlist) | Exact for the deck's printings; if the player owns other printings they fix them later | Free | As today | Riot data only. Fine. |
| 6 | Product barcode (UPC/EAN) | Scan the box barcode to add its contents | M | **None for boosters** (random, fact 5.3); fixed products need lists | Free | — | Needs product-content data, which Riot does not publish as far as we found (5.4, 5.5) |
| 7 | **Add a precon or Proving Grounds deck** | Pick the product, add its fixed list | S once lists exist | Exact if the list is right | Free | — | **No official Riot list found** (5.5); a list from a fan site is non-Riot data, like the curated tables RJ ruled out ("Riot data only"). Blocked. |
| 8 | Copy from a friend | Take a friend's collection or deck as yours | S | Wrong by design: a collection is physical cards | — | Friend data | Trades already move real copies. Not needed. |

## 3. Why the order
1. **Quick add first.** It closes the biggest gap ("I got 3 new cards") with parts that are already built. It is exact, needs no new dependency, and works on every device. It also gives options 3 and 5 their confirm-and-review screen.
2. **Set checklist second.** This is the bulk path that suits how players store cards (binders by number) and how they open product (boosters). It is still exact and Riot data only. It is the honest stand-in for "add a whole booster", since boosters are random.
3. **Camera third, as a prototype.** It is the most wanted kind of feature (paid apps charge for it, fact 3.1), and our card text is unusually easy to read. But accuracy is unmeasured, it adds a dependency, and the policy is silent. So: a **spike** that measures read rates on 50 real cards under normal light, then RJ decides, and an App Note line for H-011. Reading the printed code beats recognising artwork, because only the code tells base, alt-art and signed apart.
4. **Export presets fourth.** It is cheap once we have files, and it lets players use a phone scanner app they already like. It is blocked until RJ or a tester exports sample files from those apps, and until we read their terms.
5. **"I own this deck" fifth.** It is cheap, but it adds whole lists the player may own only in part; the review step must make that clear.

Not recommended: **3b** artwork recognition (cost, gray policy, can't tell printings apart), **6** barcodes (cards carry none, fact 1.10; packs are random), **7** precon presets (no Riot source), **8** copy from a friend (Trades cover the real case).

## 4. Shared design notes (*default, proposed*)
- Every new path ends in the **existing** review → IMP-081 fill → commit → snack bar with **Undo** (IMP-052). There are no new write paths, so Card Inbox, decks and Undo keep working.
- Every path shows the **Riot image** of the matched printing before it is added. This is also how a scan is confirmed.
- Options 1 and 2 share one tile-with-stepper component. Option 3 feeds the same pending list.
- A ui-engineer brief should come **before** the specs for 1 and 2 (dialog tabs, phone layout, the stepper on tiles). It was not run for this note, to save usage.

## 5. Open questions for RJ
1. **Which options to take forward?** The board rows H-1100…H-1104 each ask for a yes, no or later.
2. ~~Quick add placement (H-1100)~~ **Answered 2026-12-09:** a FAB menu with Paste, Import and Search for a card (box above).
3. **Answered 2026-12-25, RJ (relayed by the Session Orchestrator): "your picks on both"**, so it only adds. The question, word for word: "Which parked features should I start? You approved two for later: (1) "I own this deck": on a deck, one tap adds the cards you're missing to your collection. My pick: only the missing copies, not the whole list. (2) Set checklist: pick a set, see every card in number order, and tap + or - on each. My pick: it only adds cards, it never lowers what you have. My pick is to start both." **Set checklist (H-1101):** may the checklist **set** absolute counts ("I own 2"), which can also remove copies like a Replace, or only **add** (proposed: add only, so no removal step)?
4. **Answered 2026-12-11, RJ, chat: "ok that plan works for me"** (box under option 3): the spike goes ahead, scanning continuously. Still open: can you photograph or lend ~50 real cards for the test (foils, alt-arts, signed)?
5. **Answered 2026-12-11, RJ, chat: "ok that plan works for me".** **Camera and Riot (H-1102):** add a line to the H-011 App Note: "May the app read the set code and number from a player's own photo, on the device, and match it to API card data?"
6. **Export presets (H-1103):** which other apps do you or testers use? Can you export a sample file from each (Rift TCG Scanner, TCG Stacked, Riftbound Companion, TCGplayer)?
7. **Answered 2026-12-25, RJ (relayed by the Session Orchestrator): "your picks on both"**, so only the missing copies (the question is quoted under 3). **"I own this deck" (H-1104):** should it add only the copies the deck is **missing** (proposed), or the whole list? **Who gets the new copies, RJ 2026-12-25 (relayed by the Session Orchestrator). Asked, word for word:** "I own this deck: you tap it on a deck, and an older deck is short of the same card. Who gets the new copies? A: this deck, so it ends up full (my pick). B: the older deck first, like when you import cards today. Then this deck can still be short afterwards." **RJ, verbatim:** "A". An exception to H-958 for this action only; imports keep "older decks take priority".
8. **Answered 2026-12-09, RJ, chat: "Per printing".** Search for a card shows one result per printing.
9. **Answered 2026-12-09, RJ, chat: "Build a list first".** Adds collect into a list that is saved once.

## Uncertainties
- Policy silence (fact 2.2) is from a fetch summary of the Riftbound policy page. Re-read the raw page before relying on it.
- The code line was checked on a Unit and a signed overnumber only (fact 1.8). Legends, Battlefields, Runes and Tokens may place it elsewhere, which matters for the camera guide box.
- OCR accuracy and download size are unknown (facts 6.4, 6.6); the spike exists to measure them.
- Third-party app formats and terms are mostly unverified (facts 3.x, 4.x).

## Impacts
[[Collection Import]] (new entry tabs, export presets) · [[My Collection]] (Add copies in the card dialog) · [[Card Search and Filters]] (SEARCH-015 reuse) · [[Physical Copies and Folders]] (fill, Card Inbox) · [[Your Decks Ownership View]] (I own this deck) · [[Privacy Notice Draft]] (camera) · [[Riot App Application]] (App Note)
