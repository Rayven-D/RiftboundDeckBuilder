---
tags: [ui, brief]
board: H-1829
status: answered by RJ 2026-12-25, ready for the specs and the build
updated: 2026-12-25
---
# Brief H-1829: Guided deck builder

> Design only; `builder` writes the code. **Looked at:** the editor, Decks and search code, `styles.scss`, `data/cards.json`, `data/formats.json` and `data/banlist.json`. The app was not opened, so sizes here are to be measured in the build.

## What RJ said
2026-12-25, relayed by the orchestrator, verbatim: "Starting from scratch, we'll guide the user to create the deck. First selecting a legend, then the available legend champions. It's like filtering their collection based on the card types and names, lie first it'll only show legends for the legends spot, only those legends champion tag on selecting the chosen champion. Make them build their main deck, select the battlefields, and have optional side board items. All will be up to specs and legality of the decks"

RJ's answers to the four choices of the first draft, 2026-12-25, relayed by the orchestrator, verbatim (the numbers are the choices: 1 starting on My cards, 2 runes, 3 the entry, 4 carrying on later):
> "1) yes, only their cards first, but have all just simply
> 2) auto add runes. no need for an extra step. they can adjust it in revie
> 3) New Deck will be Guided deck. there will be no separate guided deck option, it'll simply take over new deck
> 4) where you left off"

**Everything else below is *default, proposed*.** The rules come from [[Deck Legality]] (SPEC-002), not from this brief.

## Summary
- **New deck** now opens a guide: **Legend → Chosen Champion → Main Deck → Battlefields → Sideboard → Review**.
- Each step shows only cards that fit that spot and the cards already chosen. It starts on the user's own cards; **All cards** is one press away.
- Add stops at every limit, so the guide itself never makes an illegal deck, only an unfinished one.
- Same page, draft, search, deck rows, legality check and Save as the editor. The full editor is one press away (**Full editor**), with the same draft.
- An unfinished deck made with New deck opens again at its first unfinished step. Nothing extra is stored on the deck.

## 1. Entry
- **New deck opens the guide everywhere it is offered** (RJ, answer 3): the Add deck menu and sheet, the empty Decks page, and Home's "Build a deck". Their rows, labels, icons and links stay as they are; there is no "Guided deck" anywhere. Import deck stays.
- **Routes stay:** `/decks/new` and `/decks/:id/edit`, with the same sign-in gate and leave guard. The page decides between the guide and the full editor (table below). The guide's step is in the address, `?step=main`; the full editor chosen by hand is `?editor=full`.
- **Heading and tab title** of a new deck: "New deck", then the Legend's name, as today.
- A new deck is always Standard and the guide shows no format choice, because 2v2 status is hidden (H-779). The format can be changed in the full editor.

**Which one opens**
| Deck | Opens |
|---|---|
| New deck | the guide, at Legend |
| Saved, made with New deck (`sourceFormat` "manual", also from before this feature), Standard, with a Legend, **unfinished**, and holding only cards and counts the guide allows | the guide, at the first unfinished step |
| Finished | full editor |
| Imported or a tournament deck, finished or not | full editor |
| 2v2, no Legend, or holding something the guide would not allow (a banned or unknown card, a fourth copy, 41 cards) | full editor |

- **Unfinished** = no Chosen Champion, Main Deck below 40, fewer than 3 battlefields, or fewer than 12 runes. An empty Sideboard is not unfinished. This is worked out from the cards each time, so there is no new stored field.
- **First unfinished step**, in this order: Chosen Champion, Main Deck, Battlefields; only runes short: Review.
- A locked, read-only or missing deck behaves as it does today, before either one opens.

**Switching**
- In the guide, a text button **Full editor** at the right of the deck name, on every step. It keeps the draft, unsaved changes included, and asks nothing.
- In the full editor, **Back to steps** at the same place, for a new deck or one that opened unfinished, only while the draft has nothing the guide would not allow. Otherwise it is not shown.
- Deck detail's **Edit cards** button does not change: same label, same link.

## 2. Parts every step shares
```
Desktop, 1440
← Decks
Ahri, Nine-Tailed Fox [✎]   Full editor                     Unsaved  [Discard] [Save]
(✓ Legend) (✓ Champion) (3 Main Deck) (4 Battlefields) (5 Sideboard) (6 Review)
┌ step, 1fr ──────────────────────────────────────┐ ┌ deck so far, 24rem, sticky ┐
│ Main Deck [25 / 40]                             │ │ Legend [1 / 1]             │
│ (My cards | All cards)                          │ │  ▯ Ahri, …                 │
│ [Search …]  Sort   [Type▾][Cost▾][Might▾]…      │ │ Chosen Champion [1 / 1]    │
│ Showing 42 of 118 cards                         │ │ Main Deck [25 / 40]        │
│ ▯ ▯ ▯ ▯ ▯                                       │ │  ▯ Ion Arc    [−] 2 [+] ⋮  │
├─────────────────────────────────────────────────┤ │ Battlefields [0 / 3] …     │
│ [Back]                                   [Next] │ │                            │
└─────────────────────────────────────────────────┘ └────────────────────────────┘
```
- **Step row:** six buttons. A finished step shows a check, the others their number. The current one has the accent fill. Until a Legend is chosen, steps 2 to 6 are `aria-disabled`; after that every step can be opened in any order.
- **Step heading** (`h2`): the zone's usual name and its count chip (`app-meta-chip`), as in the editor. Targets come from the format data, never typed into the code.
- **Back and Next** sit in a sticky bar at the bottom. Next always goes to the next step in the row. It is filled when the step is complete (and always on Sideboard, which is optional), outlined when it is not.
- **Next needs only a Legend.** Without one it is `aria-disabled`, and a press shows the notice "Choose a Legend first." The Legend step has no Back button. Every later step can be left unfinished: the count shows what is missing and Review lists it again.
- **No automatic jump** after a choice. The user sees what they picked, then presses Next.
- **Save** is in the header from the first Legend on, so an unfinished deck can be saved at any step. On Review it moves to the bottom bar in place of Next, so there is never a second one.
- **No verdict while building.** "Not legal, 5 problems" on a half-made deck is noise; the verdict appears on Review.
- **A card's picture and name** open Card details, as in the editor. In the guide those details use the same limits as the tiles.

## 3. What a card must pass
A pure function in `shared/deck-editor/` answers two questions for a card, the draft and a step: *does it fit here?* (if not, it is not shown) and *can one more be added?* (if not, Add is off, with the reason). It must agree with `core/legality`; a unit test adds cards at random through it and expects no error except missing cards.

Never shown in any step: cards banned today in Standard, cards not in a legal set, tokens, and cards whose domains are unknown (none today). A card whose ban starts later stays, with its "Ban soon" label.

## 4. The steps
| Step | Cards shown | Filters | Choice | Complete at |
|---|---|---|---|---|
| Legend | every Legend (58) | search, Domain, Set | **Choose** | 1 |
| Chosen Champion | Champion Units, not Signature, with the Legend's champion tag and domains (2 to 4) | none | **Choose** | 1 |
| Main Deck | units, spells and gear in the Legend's domains or with no domain; Signature cards only of the Legend's champion (about 300) | the editor's groups, without Owned and Ban status | **Add**, then − / + | 40 with the champion |
| Battlefields | all legal ones (about 67 after bans) | search, Set | **Add** / **Remove** | 3, different names |
| Sideboard | as Main Deck | as Main Deck | **Add**, then − / + | 0 to 10, always complete |
| Review | no grid | | **Save** | |

A filter group with one option or none is not shown. Sort is the editor's: Name, then Set & number.

**Legend and Chosen Champion.**
- The button reads **Choose**. The chosen card gets the accent pill with a check, reading "Chosen", and its button reads "Chosen", outlined and muted, and is `aria-disabled`. Choosing another card replaces it (section 7).
- Chosen Champion shows all 2 to 4 cards, the user's own first, each with its ownership text. There is no My cards switch: with so few cards it would only hide options.
- Choosing a champion adds one copy. If the deck already holds 3 of that card, one of them moves to the champion spot instead, from Main Deck first, then Sideboard.

**Main Deck.**
- The count includes the Chosen Champion, as in the editor. More copies of the same champion card can be added, up to 3 in all.
- If the champion step was skipped, the guide stops at 39 and shows one muted line under the heading: "1 spot is kept for your Chosen Champion."
- Deck stats sit in the deck panel, closed, as in the editor. Test draw stays in the editor and on Deck detail.

**Battlefields.** One of each name, so the button switches between **Add** and **Remove**. Two tiles across on phones, because the art is wide.

**Sideboard.** The heading has a muted "Optional". The −, + and `×n` badge count the Sideboard only; the chip "2 in deck" counts the whole deck, because the limit of 3 covers all of it.

**Runes: no step of their own.** Only two rune cards fit any Legend, so choosing a Legend adds **6 + 6**. The Legend and Chosen Champion steps then say so under the heading, for example "Runes added: 6 Calm, 6 Mind" (on a phone the Legend heading is out of view by then), and they show in the deck panel at once. The split is changed on Review with two linked rows: + on one takes one from the other, so the total stays 12. A saved deck with fewer than 12 runes is never filled quietly: there + adds until 12, and only then starts taking from the other. (RJ, answer 2: added by themselves, no step, changed on Review.)

**Review**, top to bottom:
1. **Deck name** (new decks only): a labelled field, filled with the Legend's name (DECK-124), 80 characters at most. A saved deck is renamed on Deck detail, as today.
2. **Rule check:** the editor's verdict line and Problems list, open here.
3. **Parts:** one row per zone with its count chip and an **Edit** button that opens that step ("Edit Battlefields"). The Runes row holds the split.
4. **Missing** [12 copies]: copies the user has no free copy for. Hidden at 0. Shown only as a number; the list is on Deck detail after Save.
5. **Save** in the bottom bar.

## 5. Ownership
- **Switch at the top of the step: My cards | All cards.** My cards = at least one copy owned, any printing: the Owned filter of SEARCH-034 with a clearer place. "Owned" then leaves the More menu.
- Each step starts on My cards (RJ, answer 1). If the user owns nothing that fits, the step opens on All cards with one muted line, for example "You don't own any battlefields yet." No empty page, no extra press.
- Once the user presses the switch, that choice holds for the following steps.
- **End of My cards:** after the last tile, a text button **Show all cards**.
- **Wording (DECK-125, plus the "missing" chip below):** "Own 3" [2 in deck] [1 free], or "Not owned". "Free" shows only when it differs from the number owned.
- **Owning fewer copies never blocks Add.** With 1 owned, the user may add 3; the other 2 are missing cards, as in any deck.
- **Going over what you own, on the tile.** The press that adds the first copy the user has no free copy for also adds a chip:
  - Desktop: "Own 1" [2 in deck] [1 missing]. On a card not owned: "Not owned" [1 in deck] [1 missing].
  - Phones: the one line under the art changes from "Own 1" to "1 missing"; the `×2` badge already gives the copies.
  - The number is the copies in the whole deck minus the copies free for this deck, so all tiles, the Legend, the champion and the runes together add up to **Missing** on Review. "Own 3" [1 free] can therefore be over at the second copy.
  - Same muted chip as the others, no warning color, no notice, no question: it is information, not a mistake. It goes when − brings the count back.
  - Screen reader: the polite line adds it, "Main Deck, 26 of 40. 1 missing." The tile's name includes it too.
- Cards are full color, owned or not, as in the editor.
- **Phone tiles** hide the name and ownership text today. In the guide they show one line under the art, "Own 3" or "Not owned", since the choice depends on it.

## 6. Limits
| Limit | On the tile | When pressed anyway |
|---|---|---|
| 3 of one card, whole deck | + reads "Max" | "3 copies is the limit." |
| 3 Signature cards, Main Deck and Sideboard together | + or Add reads "Max" | "3 Signature cards is the limit." |
| Main Deck at 40 | + or Add reads "Full" | "Main Deck is full. Remove a card to add another." |
| 3 battlefields | Add reads "Full" | "You have 3 battlefields. Remove one to add another." |
| Sideboard at 10 | + or Add reads "Full" | "Sideboard is full. Remove a card to add another." |

- The button stays focusable (`aria-disabled`), muted, with the word instead of the plus. A press changes nothing and shows the sentence as an info notice at the top.
- **The Main Deck can't pass 40 in the guide.** The same limits apply to + in the deck panel, to Card details and to "Move to", which lists only moves that fit.
- **Split button:** after the first Add, the button becomes − and + side by side, each at least 44 px, so a wrong tap is fixed on the tile. Focus stays on +; when − reaches 0 it goes back to Add (as [[Note H-977 Wishlist Overlay]]).
- Riot has not settled whether the Sideboard counts for the Signature limit (LEGAL-006a is only a warning). The guide takes the strict reading.

## 7. Moving back and changing a choice
Going back never changes the deck. The search text and filters of a step are kept until the guide closes; choosing a new Legend clears those of the other steps.

**New Legend:**
| Card | What happens |
|---|---|
| Main Deck and Sideboard cards that fit the new Legend | stay |
| Main Deck and Sideboard cards that don't fit, Signature cards of the old champion | removed, after a warning |
| Chosen Champion | stays if it fits (only between the two Master Yi Legends), else removed |
| Runes | set to 6 + 6 of the new domains |
| Battlefields | stay |
| Deck name | follows the new Legend, unless the user typed one |

- **Warning only when Main Deck or Sideboard cards would go** (shared `ConfirmDialog`): title "Change Legend to Ahri, Nine-Tailed Fox?", text "14 cards don't fit and will be removed.", buttons **Cancel** (focused) and **Change Legend** (danger). Copies are counted, including the champion.
- With only a champion and runes to lose, the change happens at once, with the notice "Choose a new Chosen Champion."
- No Undo as well: the warning comes first, and a notice can be missed.

**New Chosen Champion:** no other card stops fitting, so there is no warning. The old one leaves the deck, except copies the user added to the Main Deck. This differs from the editor (DECK-115 sends the old one to Main Deck), because in the guide it would quietly add a card or pass 40.

## 8. Saving, leaving, reload
- **Save** is the editor's: writes once, opens Deck detail, shows "Deck saved." and fills in free copies. Unfinished decks save without a question. A failed Save shows the existing notice and changes nothing in the guide.
- **Carrying on later (RJ, answer 4):** Edit cards on an unfinished deck opens the guide where the user left off (section 1).
- **Leaving without saving:** "Unsaved" beside Save, and the editor's "Discard changes?" with Keep editing / Discard changes. Choosing a Legend already counts as a change.
- **Browser Back** goes one step back in the guide. From the step the guide opened on, it leaves, with that question. Switching to the full editor and back counts as a step.
- **Discard** goes to Decks for a new deck and to Deck detail for a saved one, as today.
- **Reload, or a tab the phone closed by itself, with a new deck:** the draft is still there, at the same step, with one line under the heading, "Earlier deck kept.", and a text button **Start over** (asks "Discard changes?"). The line goes with the first change or step.
  - How: the draft of a **new** deck is kept in the tab's **session storage**, per signed-in user, exactly as the scan list is (SCAN-063). It holds card keys, counts, zones and a typed name. It goes on Save, Discard, Start over, sign-out, another account signing in, and closing the tab.
  - It is not a save: nothing reaches the account, other tabs or other devices before Save.
  - Changes to a deck that is already saved are not kept; the browser's own warning stays for both, because closing the tab does lose them.
  - Test data (guest) keeps no draft.

## 9. Other states
| State | What shows |
|---|---|
| Loading | the editor's skeleton after 200 ms: step row and tiles; the deck panel as rows from 64rem |
| Card data not loaded | the editor's banner "Card data not loaded." with **Try again**, in place of the step. Steps are off. A draft in progress is kept |
| Rules or ban data not loaded | the same banner with "Rules couldn't be checked." and **Try again**, plus **Full editor**. The guide can't promise legal cards without the rules |
| Collection can't be read | All cards, no switch, no ownership text (not "Not owned", which would be wrong), no Missing row |
| Search with no match | the editor's messages and buttons. On My cards, also **Show all cards** when that would find some |
| Signed out | the sign-in panel under "New deck" or "Edit cards", as today |
| Test data (guest) | the guest banner, as in the editor |
| No card image | the text placeholder of `app-card-art` |

## 10. Layout and parts
| Part | Reuses | Notes |
|---|---|---|
| Draft, Save, leave guard | `editor-draft.ts`, `DeckEditor` save path | move the shared logic out of `deck-editor.ts`; don't copy it |
| Search and tiles | `app-editor-search`, `app-editor-result` | new inputs: choose / split mode, off reason, phone ownership line |
| Deck so far | `app-editor-row`, `.deck-panel` | new input: can add one more |
| My cards switch | the Card view / List view toggle's look | `--radius-control`, inner `--radius-control-inner` |
| Step row | new, small | `--color-accent`, `--color-accent-contrast`, `--color-border-strong`, `--radius-control` |
| Bottom bar | the editor's `.phone-bar` rule | `--color-bg`, 1 px `--color-border`, `--space-2` |
| Deck sheet (phone) | the shell of `editor-sheets.ts`, `--sheet-height` | title "Deck" |

No new color tokens and no new dependency.

**1440:** the editor's grid, `minmax(0, 1fr) 24rem`. The bottom bar covers the left column only and sticks to the window's bottom.
**Tablet (40 to 64rem):** one column with the phone's bottom bar and step names in the step row; the deck opens as a dialog.
**390:**
```
← Decks                       Unsaved [Save]
Ahri, Nine-Tail… [✎]      Full editor
(✓)(✓)(3)(4)(5)(6)
Main Deck [25 / 40]
(  My cards  |  All cards  )
[Search ……………………………] [Filters] [Sort]
▯ ▯ ▯      3 across, "Own 3", [−][+]
┌──────────────────────────────────────────┐
│ [←]  [Deck, 41 cards ▴]           [Next] │  bottom bar
├──────────────────────────────────────────┤
│ Decks  Collection  Wishlist  …           │  tab bar stays
└──────────────────────────────────────────┘
```
- The step row shows only numbers and checks on phones; the heading below names the step. Six buttons fit at 320 px.
- The bottom bar sits on the tab bar: `bottom: calc(var(--tabbar-height) + var(--tabbar-border) + env(safe-area-inset-bottom))`, 48 px buttons. Give the buttons of the step its height as `scroll-margin-bottom` (not `scroll-padding-bottom` on the page: focus on the bar's own buttons would then move the list), so the last tile and a focused button are never behind it.
- Only the search row sticks at the top; the step row and heading scroll away. Otherwise two bars above and two below leave too little for cards.
- **Deck sheet:** all six zones with −, + and ⋮. Close, swipe and Back return to the same scroll position.
- With the keyboard open, the bottom bar must not cover the search results. Check on a real phone.
- **Tiles:** Legend, Chosen Champion and Battlefields two across with the name; Main Deck and Sideboard three across.

## 11. Keyboard and screen reader
- **Step row:** `nav` named "Steps" with an ordered list. Names: "Step 3, Main Deck, 25 of 40", "Step 1, Legend, complete". The current one has `aria-current="step"`.
- **On step change:** the page goes to the top and focus moves to the step's heading. This reads "Main Deck, 25 of 40".
- **Order:** back link, name, Full editor, header buttons, step row, switch, search, filters, tiles, Back, Next, deck panel. Before the tiles a hidden-until-focused button **Skip to Next**, like the editor's "Skip to deck".
- **Names:** "Choose Ahri, Alluring", "Add Ion Arc to Main Deck", "Add one Ion Arc", "Remove one Ion Arc". At a limit, the reason is the button's description.
- **Announcements, one polite line:** about 1 s after the last change, "Main Deck, 26 of 40". After a choice, "Ahri, Alluring is now your Chosen Champion." The search's count line stays as it is.
- **Targets:** at least 44 px on phones, including −, +, step buttons and the switch.
- **Never color alone:** chosen, finished, full and owned all have a word or an icon.
- **Motion:** a step slides in by `--move-shift` in its direction over `--dur-med` (`startScopedTransition`). Under reduced motion it changes at once.
- **200% text at 390 px:** the bottom bar wraps the Deck button to its own line; nothing is cut and the page does not scroll sideways.

## 12. What not to do
- No "popular", "recommended" or "best" cards, and no curve advice (ADR-0003). No automatic card picks, except the runes.
- No Riot or Riftbound logos, and nothing that looks like the game's own deck builder.
- No middle dots, no thick left borders, no full-screen wizard that hides the navigation.
- No second search, rule check or copy of the numbers 40, 12, 3 and 10.
- No confetti, tips or tour. No text that explains a rule the screen already enforces.

## 13. Before the build
Spec changes (`spec-writer`): SPEC-006 (New deck opens the guide, which one opens, the steps, limits, runes, the kept draft; DECK-110 to DECK-113, DECK-115, DECK-120, DECK-124 and DECK-125), SPEC-005 (OWN-122, OWN-123, OWN-157 where they describe the editor), SPEC-014 (the guide as a host, with the My cards switch), SPEC-010 (the kept draft is cleared like the scan list) and one sentence in the privacy notice beside the scan list's.

**Before the release, not before the build:** recheck Riot's ban list and update `data/banlist.json` if it changed. The list is from 2026-11-23 and was last checked 2026-11-28 ([[Ban List]]); the guide hides banned cards, so an old list would offer a card that is no longer legal.

## 14. Acceptance
- [ ] A deck made only with the guide, every step complete, is "Legal in Standard", for one Legend of each domain pair.
- [ ] No step can pass its limit: tiles, deck panel, Card details and "Move to" all stop, and each says why.
- [ ] An account with no cards can finish a deck without meeting an empty step.
- [ ] Changing the Legend removes exactly the cards that don't fit, and the warning's number matches. Cancel changes nothing.
- [ ] Save at step 3, then Edit cards: the guide opens on Main Deck with the same cards. A finished deck, an imported unfinished deck and a deck with a banned card open in the full editor.
- [ ] Browser Back from step 3 shows step 2 with the deck unchanged.
- [ ] Full editor and Back to steps keep every unsaved change.
- [ ] Reload a new deck at step 3: same step, same cards. After Discard, Save or sign-out nothing is left in the tab's storage.
- [ ] "Guided deck" appears nowhere in the app.
- [ ] 1440, 768, 390 and 320, light and dark: the bars never cover the last tile or a focused button; no sideways scroll.
- [ ] Keyboard only: a full deck can be made, and focus is never lost when Add splits or a step changes.
- [ ] The full editor behaves as before.

## 15. Choices for RJ
All four answered on 2026-12-25 (see "What RJ said"). None open.
