---
tags: [ui, brief]
board: H-1829
status: second look (A) chosen by RJ 2026-12-25, ready for the specs and the build
updated: 2026-12-25
---
# Brief H-1829: Guided deck builder

# Second look (A)

**RJ, 2026-12-25, relayed by the orchestrator, verbatim.** On the first version: "I like that as a first iteration for the deck building, but can you make it more sleek overall? There's tons of buttons and such. Can't we use something that's more in theme, like maybe breadcrumbs that look like the keywords on the card tied together?" On the mockups: "No need for "press this card again to add another ..." It just explains too much. I really like the design for this. Can we add this card count styling to the rest of the app? Like in collections and wishlist? And everywhere where there's a xN on a card". On which one: "Keep A, but just not the text at the bottom. Keep the other stuff."

**So RJ decided:** A, as in its pictures (Legend, Main Deck, Review and the open panel), without the sentence in the panel. **Everything else in this section is *default, proposed*.** It changes looks and presses only: the rules, the six steps, the data and what is stored stay as they are. **This section wins over sections 1 to 14 below**; replaced parts are marked there.

**Limits for every part:** targets at least 44 x 44 px, text 4.5:1, control edges 3:1, no sideways scroll at 320 px, no sentence that explains how to press something.

## A1. Page frame
| | Phone (to 40rem) | 40 to 64rem | From 64rem |
|---|---|---|---|
| Top to bottom | name line, chain, tools, cards | same | left column: chain, tools, cards. Right column 24rem: name line, deck list |
| Bottom bar | none | none | none |
| Main Deck, first card starts at y | 212 | about the same | 185 |

- **Gone:** the back link, the pencil, Full editor, Discard and Save in the header, the old step row, the big step heading, Back, and the whole bottom bar. A10 says where each went.
- **Name line** (44 px): `h1` in `--font-display`, 700, `--font-size-lg`, one line with an ellipsis and the full name in `title`. Under it "Unsaved" (`--font-size-xs`, `--color-text-muted`) only while there are unsaved changes. Right: **Deck 37** (below 64rem, from the first Legend on; text button in `--color-accent-text`) and ⋮.
- The name line is the page's today, outside `app-guide`. Project it into the guide's grid as its first child, so it can stand above the deck list on desktop. Reading order everywhere: name line, chain, tools, cards, deck list.
- Gaps: 8 px above the name line on phones and 20 px on desktop, 4 px (phone) or 8 px (desktop) between the lines, 10 to 12 px before the cards.

## A2. The chain
**Shape.** Visible tag 36 px tall inside a 44 px tall button. Every joint uses one edge: from the left, the top is 7 px in, the notch 13 px in at 40 % of the height, the bottom 0. The right edge is the same line, so a tag's point lies in the next one's notch. Tags overlap by 10 px, which leaves a 3 px gap.
```
middle: polygon(7px 0, calc(100% - 6px) 0, 100% 40%, calc(100% - 13px) 100%, 0 100%, 13px 40%)
first:  polygon(10px 0, calc(100% - 6px) 0, 100% 40%, calc(100% - 13px) 100%, 0 100%)
last:   polygon(7px 0, 100% 0, calc(100% - 10px) 100%, 0 100%, 13px 40%)
```
Two layers with the same shape, the edge color and 1.5 px inside it the fill, on an element behind the text. Don't clip the button itself, or its focus ring is cut off. It is the family of `keyword-tag.ts`; no copied artwork.

**Text:** `--font-display`, 700, `--font-size-sm`, sentence case, not slanted. Marks 18 px (`check`, `chevron_right`) or the step's number.

| State | Edge | Fill | Text | Mark |
|---|---|---|---|---|
| Current | tag green | tag green | white | its number (desktop); check when done |
| Done | `--color-accent-text` | `--color-sidebar-active` | `--color-text` | check in `--color-accent-text` |
| Next, once the current step is complete | `--color-accent-text`, 2.5 px | `--color-surface` | `--color-text` | `chevron_right` |
| To come | `--color-border-strong` | `--color-surface` | `--color-text-muted` | number |
| Not possible yet (no Legend) | none | `--color-chip-bg` | `--color-text-muted`, weight 500 | number |

- **Tag green** is `#0b836b` with white text (4.69:1) in both themes: use the token the count tag gets, not `--color-accent`. "Done" follows today's rules (DECK-154): an empty Sideboard has a check only once the four steps before it are complete (right after Battlefields it looks like Next). A following step that is already done keeps the "Done" look.
- Hover: fill `--color-surface-raised` (not on the current one). Pressed: down 1 px. No change of size.

**Names and widths.** Decide by the chain's own width (container query), not the window's:
| Chain's width | Shows | Seen at |
|---|---|---|
| 44rem or more | all six: mark and name | 1440 (about 720 px) |
| 348 px to 44rem | the current one its name, the others their mark (at least 54 px wide, 44 px apart); the tags fill the line | 390 (358 px) |
| under 348 px | marks only; the step's name moves into the tools row: "Main Deck 24 of 40" | 320 to 379 |

Names: Legend, Champion, Main Deck, Battlefields, Sideboard, Review. The chain starts and ends on the content's edges.

- **Sticky:** only the chain, under the app header (`top: calc(var(--header-height) + env(safe-area-inset-top))`), on `--color-bg`, with a 1 px `--color-border` bottom edge once stuck (`stuckUnderHeader`). The tools scroll away. A focused card must never sit behind it: `scroll-margin-top` on the cards.
- **Focus ring:** the normal 2 px ring as a rectangle around the button, above its neighbors.
- **Forced colors:** no shapes; each tag a 1 px `CanvasText` border, the current one a 3 px `Highlight` border instead (no outline: that is the focus ring).
- **Motion:** as today, the step slides in by `--move-shift`; nothing under reduced motion. The chain itself doesn't move.
- **200 % text:** the chain falls to marks only by itself (widths in rem), the name is in the tools row, which wraps.
- **Screen reader and keyboard:** as today (`nav` "Steps", ordered list, `aria-current="step"`, today's names, each tag a Tab stop). A tag that isn't possible yet is `aria-disabled` with "Choose a Legend first." as its description; a press shows the same notice.
- **Step change:** as today, to the top of the page with focus on the step's `h2` (A5).

**Going on:** the chain, and after the last card a button **Next: Battlefields**: filled when the step is complete (always on Sideboard), else outlined. Without a Legend it is `aria-disabled` with the same notice. There is no Back; the chain does it. "Skip to Next" before the cards stays and moves focus to that button.

## A3. The card tile
`app-editor-result` with today's `guide` input. Phones: three across, or two on Legend, Champion and Battlefields, and everywhere when the column is 9.75rem or narrower (large text on a small phone), so the count tag leaves the middle of the card free. In the 64rem left column: four across, three on Battlefields.

**Two targets, side by side in the code, never one inside the other:**
1. **The card:** a button over the whole art and the name. On Main Deck and Sideboard a press adds one copy.
2. **The corner:** a button at the art's bottom right, above the first one. Its box is at least 44 x 44 px (wider when the tag is), flush with the corner. At 0 copies it shows **(i)** and opens Card details. From 1 copy it shows the **count tag** and opens the panel (A4).

A press in that box is always the corner's, elsewhere always the card's. On the smallest tile (90 px wide) that leaves more than two thirds of the art for adding.

- **(i):** a 28 px circle, `--color-surface`, 1 px `--color-border-strong`, `info` icon 20 px, 5 px in from both edges.
- **Count tag:** `app-count-badge` exactly as in the rest of the app, from 1 copy, with its bump. No extra sign. Hover makes the fill darker (`#086b57`, white 6.46:1); pressed goes down 1 px; the ring is on the 44 px box. At the copy or Signature limit the word stands in the tag, as in the picture: "×3 Max" (the number only on a card narrower than 5.2rem).
- **The tag counts this step's zone only.** Copies in the other zone are in the line below, else a "Max" there looks wrong.
- **Line under the art** (`--font-size-xs`): phones show one thing, the first that applies: "1 missing", "1 in Main Deck" or "1 in Sideboard", "Champion", "Own 3" / "Not owned". Desktop shows the name, then the ownership and any of the others. "Missing" is in `--color-text`, weight 600; no warning color.
- The "In deck" pill goes on Main Deck and Sideboard; the tag says it. Art is always in full color.

| State | Looks | A press on the card |
|---|---|---|
| Can be added | (i) or the tag | adds one |
| Copy or Signature limit | tag with "Max" (nothing extra at 0 copies) | nothing; notice with today's sentence |
| Zone full | the tools row reads "40 of 40" with a muted "Full" | nothing; notice with today's sentence |
| Missing copies | the line "1 missing" | adds, never blocked |
| Ban soon | today's `app-status-label` under the art | adds |
| Banned, unknown, token | never shown (DECK-156) | |
| Panel open | 3 px ring in `--color-accent-text`, 2 px off the art | adds, the panel's number follows |
| No picture | the name on the placeholder of `app-card-art` | the same |

**Accessible names.** Card: "Add Ion Arc to Main Deck, own 3", then "Add one Ion Arc, 2 in deck, own 3, 1 missing". At a limit it stays focusable, `aria-disabled`, with the reason as its description. (i): "Card details: Ion Arc". Tag: "Ion Arc, 2 in Main Deck. Change number or see details", with `aria-expanded` and `aria-controls`.

## A4. The panel
A row of its own directly under the pressed card's row, as wide as the cards. It covers nothing; the rows below move down.

- **Content, in one line where it fits:** name (`--font-size-sm`, 600) with the full ownership text under it ("Own 3, 1 free, 1 missing"); − number +; **Card details** as a text button. At a limit + reads "Max" or "Full", as today. On phones Card details may go to a second line. **No sentence.**
- **Looks:** `--color-surface`, 1 px `--color-border-strong`, `--radius-lg`, a small point toward the card's middle.
- **Build:** a list item right after the pressed card's, spanning all columns, in a grid with `grid-auto-flow: row dense`. The later cards of that row then stay beside the pressed one, the panel follows the card in Tab order, and a new window width sorts itself out. Only the point's place is measured, again on resize.
- **Opens** by the count tag. It also opens **by itself once each time the guide is opened**: on the first copy added by a press on a card. Only a value in memory remembers that. So a reload with a kept draft, a saved deck opened again and Start over show it once more; going to the full editor and back doesn't. Nothing is stored. If the panel would end below the screen, scroll just enough to show it, but never move the pressed card out of view.
- **Stays open** while the person adds: on this card its number follows; on another card it doesn't move or close, because rows that jump between two quick presses would put the wrong card under the finger.
- **Closes** by the count tag again, Escape, a press on an empty place, a step change, or another card's tag (one panel at a time). When another panel opens above, keep the pressed tag where it is by scrolling, where the page has room for it.
- **At 0** it stays open with 0, − off (`aria-disabled`) and + on. The corner turns back into (i). It must not close by itself: the next press on − would land on a card and add it. Once closed, the card has only its (i) again.
- **The card leaves the list** (search, filter, My cards, sort to a page not shown): the panel closes. Focus is then already on the control that did it.
- **Focus:** opening leaves focus where it was; Tab goes on to −, + and Card details. Escape and closing by the tag put focus on the corner button. Closing by a press elsewhere moves no focus.
- **Screen reader:** a `group` named after the card. The one polite line stays today's: "Main Deck, 26 of 40. 1 missing." When it opens by itself, `aria-expanded` on the tag is enough; no extra announcement.
- **Motion:** opacity over `--dur-fast`; nothing under reduced motion.
- **Moving a card to another zone** is not here but in the deck list's panel (A8), as today.

## A5. Tools row
Order: `h2`, search, My cards, filter button. It wraps when it must.

- **`h2`** (focus goes here on a step change): on screen "24 of 40", on Legend and Champion "Choose a Legend" and "Choose a champion"; once chosen, the card's name. For screen readers always the zone's name first: "Main Deck, 24 of 40". Sideboard: "2 of 10" and a muted "Optional". `--font-size-md` on phones, `--font-size-lg` from 64rem. All numbers come from the format data.
- **Status lines under the row** stay, one at a time, `--font-size-sm`, muted: "Runes added: 6 Calm, 6 Mind", "1 spot is kept for your Chosen Champion.", "Earlier deck kept." with **Start over**, and "You don't own any legends yet. Showing all." (the other steps with today's nouns).
- **My cards:** one switch button instead of two, `aria-pressed`. A 32 px pill in a 44 px target. On: check in a green box, `--color-sidebar-active` fill, `--color-accent-text` edge. Off: empty box, `--color-border-strong`. It has the same rules as today's My cards | All cards: starts on, holds for the next steps, off by itself when nothing that fits is owned. In that last case it is `aria-disabled`, described by the status line. **Show all cards** stays after the last card (beside Next) and in the no-match message; focus then goes to this switch. Not on Champion, nor when the collection can't be read.
- **Search, from 40rem up:** the field, as today. **On phones** an icon button (`search`, `aria-expanded`). A press opens the field on a line of its own below the row, with the cursor in it; the row stays. The field stays as long as it has text, also after leaving the step and coming back, so a running search is always visible. Its ✕ empties it. An empty field closes by the icon, Escape or leaving the step; focus goes to the icon.
- **Filter and sort:** one button, `filter_list`, 44 px; from 64rem with its words. It opens today's filter sheet (`card-filters-sheet`) on phones and the same content as a dialog above that (`cardDialogConfig`, 32rem wide). Title "Filter and sort". A first section **Sort** with two radio choices, Name and Set & number, then today's groups of that step and **Show n cards**. Sort is applied with that button too, and Clear all doesn't touch it. The sheet gets optional sort inputs, so other pages don't change. If a step has no filter group it shows Sort only.
- **Active filters:** the number on the button (today's `.badge`; name "Filter and sort, 2 active") and today's chips with **Clear all** on a line below. While a search or filter is active the count line shows too ("Showing 12 of 293 cards", SEARCH-051); otherwise it is there for screen readers only.
- Build it as a layout option of `app-card-search`, not as a second search.

## A6. ⋮ menu
`matIconButton` with `more_vert`, named "Deck options", a `mat-menu`.

| New deck | Saved deck |
|---|---|
| Rename deck | |
| Full editor | Full editor |
| Save (from the first Legend on; not on Review) | Save (not on Review) |
| Start over (from the first Legend on) | |
| Discard | Discard |

- Rename deck turns the name into today's field with the cursor in it. Enter or leaving keeps, Escape cancels, focus returns to ⋮. A saved deck is renamed on Deck detail, as today.
- Start over asks "Discard changes?" as today. Discard goes to Decks (new) or Deck detail (saved), with the same question when something changed.
- On phones, Decks in the tab bar also leaves, with the same guard. The full editor keeps its own header with Back to steps.
- "Unsaved" is the only word for the state. Never "Saved" or "Draft saved" before a real Save.

## A7. The steps
- **Legend.** A press chooses. The chosen card gets a leaning tag "Chosen" at the bottom left (the count tag's look, no ×, not a button) and `aria-pressed`. Another press on it does nothing. Pressing another Legend replaces it, with today's "Change Legend to …?" only when Main Deck or Sideboard cards would go. (i) stays on every card. No automatic jump; the next tag takes its "Next" look.
- **Champion.** The same presses and marks. All 2 to 4 cards, the user's own first. No search, switch or filter button, so the tools row is only the `h2`.
- **Main Deck.** A3 to A5. With no champion: 39 and today's line.
- **Battlefields.** A wide frame (88:63, `object-fit: contain`, no grey bars), with the name. A press adds, a second press takes it out again: names "Add Altar to Unity" and "Remove Altar to Unity". In the deck: a leaning tag "In deck" at the bottom left. (i) always, no count, no panel. A fourth: nothing, notice "You have 3 battlefields. Remove one to add another."
- **Sideboard.** As Main Deck; "Optional" in the tools row, Next always filled.
- **Review**, top to bottom:
  1. `h2` "Review": on screen only when the chain has no names, else for screen readers.
  2. The verdict with its icon and problem count, "5 copies missing" (hidden at 0 or when the collection can't be read). Above 40rem **Save** is at the right of this line; on phones it comes after the problems, full width.
  3. The problems, open, one per line, and what was not checked. This is also where an unfinished deck says what is short. Save stays possible: an unfinished or not legal deck saves without a question, as today. While saving: `aria-disabled` and `aria-busy`. After a failed Save: today's notice, everything stays.
  4. **Deck name** (new decks only), today's field.
  5. Legend and Champion as small pictures, Runes beside them.
  6. Main Deck, Battlefields, Sideboard: heading with "40 of 40" and small pictures (52 px wide, battlefields 72 px) with a small `×3` and the card's name as alt text. An empty zone shows its heading and count only; an empty Sideboard a muted "Optional" instead of "0 of 10", also in the deck list (RJ: "Remember the sideboard is also optional. They don't have to add card to jt"; the wording *default, proposed*).
  - No Edit buttons: the chain goes to every step. The pictures are not buttons.
- **Runes on Review:** one line per rune: color dot (`app-domain-swatch`), number, name, one **+**. It is today's `inc('runes', key)`:
  - Below 12 runes, + adds one.
  - At 12, + on Calm gives Calm one and takes one from Mind (6 and 6 becomes 7 and 5). To go back, press + on Mind. So no minus is needed.
  - When the other rune is at 0, + is `aria-disabled`; a press shows "12 runes is the limit."
  - A Legend with one domain (none today, all 58 have two): one line, + only while below 12.
  - Names: "Add one Calm Rune", and at 12 "Add one Calm Rune, remove one Mind Rune". The polite line says "Runes, 7 Calm, 5 Mind."

## A8. Deck list and deck sheet
One component (`app-guide-deck-list`): beside the step from 64rem (sticky, own scroll, a 1 px line at its left instead of the box), else in today's Deck sheet (phones) or dialog (tablets), opened by **Deck 37**.

- **Row:** one button, 44 px: small picture, name, "1 missing", `×2`. No −, + or ⋮ in the row.
- **Pressed**, the row opens the same panel right under itself, one at a time, with `aria-expanded`. Name of a row: "Ion Arc, 2 in Main Deck, 1 missing".

| Row | A press gives |
|---|---|
| Legend | Card details at once (it is changed by choosing another) |
| Chosen Champion | Card details, ⋮ |
| Main Deck, Sideboard | − number +, Card details, ⋮ |
| Battlefields, runes | − number +, Card details |

- **⋮** is today's row menu without Card details: "Move to Sideboard" and back, "Move 1 to …", "Move to Chosen Champion", "Remove from deck". It lists only moves that fit (`guideMoves`).
- At 0 the row goes, as today, with focus on the zone's heading. After a move the panel closes, with focus on the heading of the zone it left if the row is gone.
- Runes here keep −, +, today's linked behavior and limits.
- **Deck stats** closed, now after the last zone. Empty zones show heading and count.
- Escape closes an open panel first, then the sheet.

## A9. Empty, loading and error
Today's stay (section 9 below), with these differences: the skeleton is the name line, the chain's six tags and the tiles; the banners stand in place of tools and cards, with the chain off; "Rules couldn't be checked." keeps its own Full editor button; without a readable collection there is no My cards, no ownership line and no missing count.

## A10. Where every function lives now
| Today | Now |
|---|---|
| Back link | breadcrumb; on phones Decks in the tab bar; ⋮ Discard |
| Name, pencil | name line; ⋮ Rename deck, and Deck name on Review |
| Full editor, Discard | ⋮ |
| Save in the header or bar | Review, and ⋮ on every other step |
| "Unsaved" | under the name |
| "Earlier deck kept.", Start over | status line; Start over also in ⋮ |
| Six step buttons, `?step=`, browser Back | chain; the address and browser Back don't change |
| Back, Next, Skip to Next | chain; Next after the last card; Skip to Next goes there |
| Step heading, count chip, "Optional" | `h2` in the tools row |
| Runes line, kept champion spot | status line |
| My cards \| All cards, Show all cards | My cards switch; Show all cards after the last card |
| Search, its clear button | field, or icon and field on phones |
| Filters, chips, Clear all, sort | Filter and sort; chips below the row |
| Result count | with a search or filter; else for screen readers |
| Show more cards | stays, before Next |
| Picture and name open Card details | (i); the panel; a deck row's panel |
| Choose / Chosen | press on the card; "Chosen" tag |
| Add, + | press on the card; + in the panel |
| − | − in the panel (count tag or deck row) |
| Battlefields Add / Remove | press, press again |
| Max, Full and their sentences | tag, "Full" in the tools row, panel; same notices |
| ×n badge, "In deck" pill | count tag |
| Own, in deck, free, missing | line under the art; all of it in the panel |
| Ban soon | under the art |
| Deck button with its number | "Deck 37" in the name line |
| Deck list −, +, ⋮, moves, Remove | a deck row's panel. For runes "Remove from deck" goes; − does the same |
| Deck stats | end of the deck list |
| Change Legend, Discard changes | the same dialogs |
| Review: name, verdict, problems, not checked, Missing | Review |
| Review: Edit per zone | chain |
| Review: runes − and + | one + per rune |
| Price attribution line | stays at the end of the page |
| Polite announcements, page to top on a step change | the same |
| Banners, Try again, guest banner, sign-in panel | the same |

## A11. Checks
- [ ] At 390 the first Main Deck card starts at y 212 or higher up, at 1440 at 185 or higher up. At 320, 390, 768, 1024 and 1440 in both themes there is no sideways scroll and the chain starts and ends on the content's edges.
- [ ] Main Deck at 390: 11 controls around the cards, two per card, each at least 44 x 44 px.
- [ ] No sentence in the guide explains a press.
- [ ] The first card added opens its panel; the second doesn't. Quick presses on two different cards add exactly those two. After a reload it opens once more, and nothing new is in the tab's storage.
- [ ] − to 0 and pressed again changes nothing and adds nothing. Hiding the card with the search closes the panel without losing focus.
- [ ] A panel that is open when the window changes from four to three columns stays under its card's row.
- [ ] A search on a phone is still visible after leaving the step and coming back. Two filters show "2" on the button.
- [ ] Every row of A10 can be done by touch, by keyboard only and with a screen reader. Every item of section 14 still holds, except where it names the old bar or buttons.
- [ ] Forced colors, reduced motion and 200 % text at 390 looked at.
- [ ] Specs changed first: DECK-153 to -155, -157 to -160, -162, -164, -166, -168; COLL-125 and DECK-146 with the count tag; SEARCH-074.

# First version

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
> **Replaced in part by "Second look (A)":** Full editor is in the ⋮ menu (A6), not beside the name. The rest holds.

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
> **Replaced in part by "Second look (A)":** the drawing, step row, heading, Back and Next bar and Save in the header (A1, A2, A5, A6); a picture no longer opens Card details (A3). "Next needs only a Legend", no automatic jump and no verdict while building still hold.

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
> **Replaced in part by "Second look (A)":** the Choose, Add and Remove buttons (A3, A7), Review's order, Edit buttons and rune rows (A7). Cards shown, filters and limits still hold.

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
> **Replaced in part by "Second look (A)":** the two-part switch (A5) and the chips on the tile (A3). The rules and numbers still hold.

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
> **Replaced in part by "Second look (A)":** the words on the button and the split button (A3, A4). The limits and sentences still hold.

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
> **Replaced in part by "Second look (A)":** the drawings, step row, bottom bar, "only the search row sticks" and "no new color tokens" (A1 to A5, A8). The shared draft, search and sheet still hold.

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
> **Replaced in part by "Second look (A)":** the order, button names and the 200% line (A2 to A5). Focus on a step change, announcements and targets still hold.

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
