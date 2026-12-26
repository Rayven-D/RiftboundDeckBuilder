---
tags: [ui, brief]
board: H-2060
status: default, proposed; ready for the specs and the build
updated: 2026-12-25
---
# Brief H-2060: Floating Next and endless lists
**RJ, 2026-12-25, chat, verbatim:** "For the guided deck builder, the next button going to the next step, when it's clickable, like when the user selects a legend or a chose lm champ, don't keep it at the bottom, have it float on the bottom right, like the add to collections button so it's quickly reachable. Also can we do pagination for the cards, but have it in a "infinity scrolling" way so the user doesn't have to keep pressing "show more cards" every time. Do this for collections and anywhere you can search for a large number of cards"

**Everything below is *default, proposed*.** It was designed from the code; nothing was measured in a browser. **[M]** = measure it in the build.

## Summary
- **Next** floats at the bottom right with `app-page-fab`, from the first Legend on, on every step but Review. From 64rem it sits in the corner of the **cards column**, so the deck list stays free. The Next after the cards goes.
- **Lists** add 60 cards by themselves before the user reaches the end. One shared piece does it in every list that has "Show more cards" today. That button stays only as the keyboard and screen reader way.
- Collection's own card list already loads as you scroll (COLL-093): no change. Its **Search for a card** gets the new piece.

# Part 1: floating Next
## 1.1 Where it is
| Width | Place |
|---|---|
| To 40rem | as Collection: `--content-gutter` from the right, `--space-4` above the tab bar |
| 40 to 64rem | as Collection: the content's right edge, `--space-5` from the bottom |
| From 64rem | the **cards column's** right edge: the normal `right` plus `24rem + var(--space-5)` (the guide's own column and gap), `--space-5` from the bottom |

- **Why the cards column:** it is beside the cards just pressed, and the deck list keeps its full height and its counts. The other way would shorten a list that already scrolls. The code gives no better place.
- **In the DOM:** a direct child of `app-guide`, **between the name line and the chain**, one element for all steps. **Not inside `.main-col` or the step's `section`:** the column is a size container and the section slides with `transform`; both can make a `fixed` button hang on them instead of on the window.
- It needs an offset input or custom property on `app-page-fab` (0 by default), so Collection and Decks don't change.
## 1.2 When it shows and how it looks
| State | Look |
|---|---|
| No Legend, no card or rules data, or Review | not there; no room kept for it |
| Step not complete | fill `--color-surface`, text `--color-text`, 1 px edge `--color-border-strong`; hover `--color-surface-raised` |
| Step complete (Sideboard: always) | fill `--color-accent`, text `--color-accent-contrast`, 1 px edge in the fill's color; hover `--color-accent-hover` |
| Both | 56 px tall, `--radius-control`, `--shadow-lift`, the 2 px focus ring; no see-through fill |

- **Label:** "Next: Champion", "Next: Main Deck", "Next: Battlefields", "Next: Sideboard", "Next: Review". **Icon:** `chevron_right`, 24 px, **after** the label. It is the mark of the chain's next tag, it points onward, and it stays in place when the label folds away. No `aria-haspopup`: it opens no dialog.
- **Outlined to filled:** only the colors fade, `--dur-fast`; the size stays (both have the 1 px edge). No pulse. **Between steps:** the same button stays and its label changes at once, with no second arrival. It arrives (fade from 92 %) only when it first appears or comes back from Review. Reduced motion: no arrival, no move, no folding animation.
- **Phones, scrolling down:** yes, it folds to the 56 x 56 icon as on Collection, because the full label would cover about two of the three cards in a row. It unfolds on scrolling up, at the top, **and when the step becomes complete**, so the full label is there right when it is needed. It also stays folded while the search field has focus. The name never changes for screen readers.
- **Forced colors:** a 1 px system border in both states. Complete or not is also on the chain (check), so it is never color alone.
## 1.3 Keyboard and screen reader
- **Order:** name line, **Next**, chain, tools row, cards, deck list. Next is before the cards, as Collection's button is (COLL-094 (f)), so a growing list can't push it away.
- **"Skip to Next" stays** before the cards: after a step change focus is on the heading, which is behind Next. It is only there while Next is. The skip moves focus back to Next.
- **Appearing takes no focus.** The polite line says it once, on the first Legend: "Ahri, Nine-Tailed Fox is now the Legend. Next: Champion." Later choices and counts keep their lines; the button's change of color is not announced.
- Pressing Next works as today: top of the page, focus on the new step's heading.
## 1.4 What it stays clear of
| Thing | Rule |
|---|---|
| Last row, its count tag and corner button | `html.has-fab` keeps 56 + 16 + 16 px at the page's end, so they scroll clear. In the middle of a list it may lie over a card, as on Collection |
| Focused card or button | the page's `scroll-padding-bottom` (`--fab-clearance`) does it. While Next is there, take the tab bar's part out of `--guide-bottom` for cards and buttons, or it counts twice |
| Open card panel (DECK-169) | `reveal` reads the panel's own `scroll-margin-bottom`: make it `--fab-clearance` while Next is there, so −, + and Card details end above it. The pressed card still never leaves the view |
| Notices | no conflict: in the guide they open at the **top**, over the top bar |
| Price line and footer | the dock (`--fab-dock`) stops it 16 px above the footer; the price line is above the kept room |
| Phone keyboard | Android: the page shrinks, so it sits above the keyboard, folded. iOS: it stays behind the keyboard; don't lift it |
| Deck sheet, menus, dialogs | over it (`z-index: 15`, as today) |
| 200 % text at 390 and 320 | "Next: Battlefields" does not fit on one line: let the label wrap to two lines, `min-height: 56px` with height by content, and `--space-2` above and below. In the guide `--fab-size` is `max(56px, 3.5rem)`, so the kept room grows too **[M]** |

# Part 2: endless lists
## 2.1 The shared piece
**Confirmed, with the corrections in bold.** The first 60, then 60 more when the list's end is within 1.5 screens of the visible area, again and again until that room is filled.
- The visible area is the list's own scroller: the page, or the sheet's or dialog's body. **Give the observer that scroller as its root and look again after each batch:** an observer says nothing while the end just stays near.
- **Adding cards never moves the page. Turn off scroll anchoring on the button and what follows it (and on the page's footer while more remain):** if the browser holds the footer in place, the end stays near and all 1,000 load at once.
- **A new search, filter, sort or My cards change** starts at the first 60 **and at the list's top**, so a long scroll doesn't start loading again by itself.
- No spinner, no fade for new cards, no "end of list" text. Image slots keep their size (COLL-093 (c)).
- The count line counts **matches**, never how many are drawn, so it says nothing when cards are added. **Nothing else is announced.**
## 2.2 The keyboard way
The fallback is right: without it a keyboard user tabs through every card to get past the list.
| Part | Rule |
|---|---|
| Pause | starts when **keyboard** focus (`:focus-visible`) lands on something in the list. A mouse or touch press on a card doesn't pause |
| End of the pause | wheel, touch or pointer press, or a new query. Focus leaving the list or its button does not end it, or cards would be added above what the user tabbed to. **A press on the button itself ends it only after its click,** or it would vanish under the pointer |
| Button "Show more cards" | after the list while more remain: outlined, centered, 44 px tall on every width, `--space-4` above. **Its room is always kept.** Shown while paused or focused; otherwise `opacity: 0` and no pointer events, never `display: none`, so screen readers always find it. Without `IntersectionObserver` it is always shown |
| Press by keyboard or screen reader | adds 60, focus goes to the first new card's main button, the pause goes on |
| Press by mouse | adds 60, focus stays, adding goes on by itself |
| Tab past the button | the next thing after the list. After the last batch the button is gone |
## 2.3 Where
| List | Scroller | Note |
|---|---|---|
| Guide steps (`guide-cards`) | page | "Show all cards" (My cards on) stays, after the true end |
| Deck editor search (`editor-search`) | page, or the phone sheet | "Skip to deck" stays |
| Shared Add cards (`add-cards-body`): Collection's Search for a card, Wishlist, trades, displayed cards | the shell's body | one change covers all hosts |
| Scan picker's search (`scan-picker`) | the dialog's content | arrow keys stop at the last card; Tab reaches the button |
| Collection's card list | page | already endless: no change |

**Specs to change:** DECK-155, DECK-168, DECK-169 (c); SEARCH-068 (d) and the other rows that say "60, then Show more cards" (Card Search and Filters, Camera Card Scan, Trades). COLL-093 (a) allows no button that only reveals more: add the keyboard way as its exception.

## Check in the build
- [ ] No Legend: no Next. Choose one far down the list: Next shows with its full label without a scroll. Review has none.
- [ ] 1024, 1440, 1920, sidebar open and closed: Next's right edge is the cards column's, to 1 px, and it touches nothing of the deck list **[M]**.
- [ ] It stays fixed to the window during a step's slide, also in Safari and Firefox **[M]**.
- [ ] 1440, 768, 390, 320: at the end of every step the last count, corner button, price line and footer are clear of it. A panel opened in the lowest row shows −, + and Card details above it **[M]**.
- [ ] 200 % text at 390 and 320: the whole label is readable, nothing is cut, no sideways scroll **[M]**. Real phone, keyboard open: Next covers no field.
- [ ] Light and dark, both looks, over a light and a dark card: text 4.5:1; edge 3:1 against its own fill and the page **[M]**. Forced colors and reduced motion as above.
- [ ] Every list in 2.3: scroll to the last card with no press and see no button. End key or a fast throw: no jump, and not everything loads at once **[M]**.
- [ ] Keyboard: Tab from the last card reaches the button; it adds 60 and lands on the first new card; Tab past it leaves the list. A wheel turn starts adding again. A screen reader finds the button and hears nothing when cards are added.
- [ ] All cards of the longest list drawn on a mid-range phone: scrolling and one press on a card stay quick **[M]**. If not, file a row; don't bring the button back.
- [ ] Collection's and Decks' floating buttons look and act as before.

## Questions for RJ
None. The place of Next on a desktop is in the pictures he sees.
