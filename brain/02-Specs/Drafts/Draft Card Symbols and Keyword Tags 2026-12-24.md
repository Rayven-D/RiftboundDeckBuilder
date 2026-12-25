---
tags: [spec, draft]
status: draft
board: H-1795 (H-1790 to H-1799)
base: loop/H-1767-special-set-labels (831d9a1a)
updated: 2026-12-24
---
# Draft: Card symbols and keyword tags

## Summary
> A draft of changes. No live spec is changed; H-1795 moves it in. Look and sizes: [[Brief H-1791 Card Symbols]] and [[Brief H-1790 Keyword Tags]].

- **New spec (proposed):** SPEC-022 Card Symbols and Tags, IDs `SYM-`. SPEC-005, SPEC-011 and SPEC-014 get small changes that point to it.
- **Card text** is shown as words, keyword tags and symbols. Stored text and search don't change (SYM-001 to SYM-009).
- **Words:** each symbol that replaces a token is read and copied as a word (SYM-010 to SYM-013).
- **Symbols** show in domain and type filters, chips and Card facts, always beside the name (SYM-020 to SYM-026).
- **Release:** the public art list stays empty until Riot says yes, and the build enforces it (SYM-030 to SYM-038).
- **Tags** need no Riot art and can ship first. White text in both themes (SYM-040 to SYM-043).
- **Replaces:** "Color swatches only" and the ban on domain symbols. Deck stats stays as it is.

## RJ's words
2026-12-24, relayed by the orchestrator, verbatim:
- "We can create our own replica of the card icons. I also like the coloring for the keywords too" (the replica part was overtaken by the next quote)
- "No I want the same icon riot is using on the cards for everything"
- "Riot is incredibly supportive of the community. Why don't we create perfect 1:1 copies of each icon into an svg icon for our website"
- "Make them, but don't release them yet"
- "Tokens just use whatever it's main line card is (token unit uses unit icon, token gear uses gear icon)"
- "Also, there's the tap icon as well. If a card has tap or keywords or any icon in its description replace it with our icons here. I know some runes are repsented as [C] there should be others too"
- "The simple ones" (which runes the filters and card details use)
- "and make sure the texts on the keywords are white, even in dark mode. they should still be readable"
- "Always just use white text for the keywords. Use the same color for light and dark mode. None of the colors for these icons should change"
- To the question "Go with this look and my four picks?": "Everything looks great. Let's fix the spacing for the energy costs tho as they look a little misaligned with the number inside and with the rest of the icons"

Being replaced: "Color swatches only" (2026-12-09, H-965).

Anything not in these quotes is *default, proposed*. In the tables, "default" means that.

## 1. New requirements (SPEC-022, proposed)
Research: [[Riot Card Design Elements 2026-12-24]] (token table, tag colors, policy).

### A. Card text as pieces
| ID | Level | Requirement | Source |
|---|---|---|---|
| SYM-001 | MUST | Every place that shows a card's `text` or a keyword reminder shows it as pieces: plain words, line breaks, keyword tags and symbols. Those places are the card details of Collection, Wishlist, decks (dialog, panel, editor sheet) and friend pages, and their Keywords sections. Only the display changes: the stored text is untouched (CARD-004), and no part of it is treated as markup. | RJ: "If a card has tap or keywords or any icon in its description replace it with our icons here"; the rest default |
| SYM-002 | MUST | **Grammar.** *Keyword* = `[` term `]`, the bracketed term of [[Keyword Explanations]] (starts with a letter, 2 or more characters; a trailing number is its value). *Symbol* = exactly one token from SYM-003, capitals as written. *Marks* = `[>]`, `[>>]` (SYM-006). Everything else is plain text. | default |
| SYM-003 | MUST | **Tokens:** see the table below. | research token table |
| SYM-004 | MUST | `[C]` follows the domains of the card whose details are open, also inside a reminder borrowed from another card: one domain = that rune; two = the any-rune symbol; none or unknown = the text `[C]` (no card's own text needs this today). | research (two-domain picture seen on 7 of 9 cards); borrowed and no-domain cases default |
| SYM-005 | MUST | Symbols that follow directly (at most one space, then no gap) after **Equip, Empower, Repeat or Flow** sit **inside** that tag, in the tag's white text color, with or without art (without: the token text, `Equip [C]`). After `[Add]`, after a dash (`[Equip] — [A]`) or after words they stay outside, in their own color. | research; white: RJ's tag quote |
| SYM-006 | MUST | `[>]` directly after a keyword gives that tag a pointed end and prints nothing. `[>>]` prints nothing and joins the pointed tag before it to the tag after it, with or without spaces around it. A mark anywhere else stays as text. | research (`[>>]` meaning is an inference); fallback default |
| SYM-007 | MUST | Line breaks, `* ` and `- ` bullets, punctuation and all other characters stay as they are. | default |
| SYM-008 | MUST | An unknown token (for example `[Q]`) shows as that exact text. Nothing is ever dropped. A symbol whose art is missing falls back to its token text. A new bracketed word is a keyword, so it gets a grey tag (SYM-041). | default |
| SYM-009 | MUST | Reminders are handled exactly like rules text ([[Keyword Explanations]] KW-058). | default |

| Token | Symbol | Hidden word |
|---|---|---|
| `[S]`, `[M]` | Might | Might |
| `[T]`, `[E]` | exhaust | exhaust |
| `[R]` `[G]` `[B]` `[O]` `[P]` `[Y]`; `[C]` on a one-domain card | Fury, Calm, Mind, Body, Chaos, Order rune, the same round disc as in the filters | 1 `<Domain>` Power |
| `[A]`; `[C]` on a two-domain card | any rune | 1 Power of any domain |
| `[` digits `]` (data: `[0]` to `[8]`, `[12]`) | number in a filled circle | `<n>` energy |

### B. Words
| ID | Level | Requirement | Source |
|---|---|---|---|
| SYM-010 | MUST | A symbol that replaces a token has the hidden word above, read by screen readers and included in copied text. | default |
| SYM-011 | MUST | Words never run together: symbols with nothing between them read and copy with a comma and space (`[1][C]` = "1 energy, 1 Chaos Power"). Tags copy as their words, without brackets, with a space between joined tags. Copying adds no line breaks. | default ([[Brief H-1791 Card Symbols]]) |
| SYM-012 | MUST | The number drawn in an energy circle in card text is never copied or read a second time: "1 energy", not "1 1 energy". | default (bug seen in the sample) |
| SYM-013 | MUST | A symbol beside a visible name or label is silent; accessible names stay as they are. Without art there are no hidden words: the token text is read and copied as today. | default |

### C. Where symbols show (only with a complete art list)
| ID | Level | Requirement | Source |
|---|---|---|---|
| SYM-020 | MUST | **Filters and chips, every host.** Domain options and chips: the rune as a colored disc with a white symbol (a Fits chip: one per domain, in order). Type options and chips Legend, Champion, Unit, Spell, Gear, Rune, Battlefield: the type symbol. Might chips: the Might symbol. Power chips: the plain any rune. "Token", "No domain", "Unknown" and Energy chips stay text. | discs and simple drawings: RJ "The simple ones"; the lists default |
| SYM-021 | MUST | **Card facts** ([[Your Decks Ownership View]] OWN-014a): the type symbol on `Card Type:`, a disc before each domain on `Domain:` and each rune on `Power:`, the Might symbol on `Might:`, and the Energy number in a circle (read and copied once). Labels, words and line order don't change. | default |
| SYM-022 | MUST | **Token cards** show their own type's symbol beside the word Token (`unit`, `gear`, `battlefield`, from the stored `type`). Buff, Empowered and XP Tracker have no type: the word alone. | RJ: "token unit uses unit icon, token gear uses gear icon"; the rest default |
| SYM-023 | MUST | The name or label always stays. Color or a symbol is never the only signal. In forced-colors mode every symbol, number and tag stays visible. | default |
| SYM-025 | MUST | **One color set for both themes.** Each rune disc, its white symbol, the any-rune rainbow and each tag has exactly the same colors in light and dark, in every place. **Exception:** single-color symbols (card types, Might, exhaust, plain any rune, energy circle) follow the text color, or they would vanish in one theme. Runes and the rainbow have the card's own colors, also where that is below 3:1 (Order, Body, parts of the rainbow). Values and contrast: the two briefs. | RJ: "Use the same color for light and dark mode. None of the colors for these icons should change"; the exception default |
| SYM-026 | MUST | **Alignment.** In a line of text, in Card facts and inside a tag, all symbols have the same height and share one middle line, half the height of the capital letters. The number in an energy circle is centered in it by its visible edges, both ways, one or two digits. The circle has the same size for every number. Gaps between neighboring symbols are equal. Tolerance 0.5 px, also at 200% text. Values: [[Brief H-1791 Card Symbols]] section 6. | RJ 2026-12-24: "Let's fix the spacing for the energy costs tho as they look a little misaligned with the number inside and with the rest of the icons"; the rule itself default |
| SYM-024 | MUST | No other place changes (card tiles, deck rows, deck stats, rule-check messages, number buttons, Keywords filter, image alt text): the "Stays as is" list in [[Brief H-1791 Card Symbols]]. | default |

### D. Art list and release rule
The **16 symbols:** 6 runes, any rune, 7 card types (Legend, Champion, Unit, Spell, Gear, Rune, Battlefield), Might, exhaust. One rune drawing serves both the disc and the plain white symbol inside a tag.

| ID | Level | Requirement | Source |
|---|---|---|---|
| SYM-030 | MUST | One committed, public **art list** holds all symbol art plus an approval record: date, where the answer is kept (a brain note, no personal details), kind (`riot-yes` or `own-drawings`) and, if it happens, a withdrawn date. Until approval the list is **empty**. | RJ: "Make them, but don't release them yet"; form default |
| SYM-031 | MUST | **All or nothing.** With an empty list every place looks as today plus tags: the 10 px dot for domains, nothing for types, Might or Power, plain numbers in Card facts, token text such as `[T]` and `[1]` in card text. No blank space, no hidden words. The energy circle waits too, although it is our own drawing. | default |
| SYM-032 | MUST | Before the yes, no icon file, path data or screenshot showing the icons goes into the public repo, a pull request (files, text or images), the brain, a production build or any preview channel, staging included: preview URLs are public. | RJ: "don't release them yet"; the list of places default |
| SYM-033 | MUST | **Build check** in `web/scripts/build.mjs`, which production, preview and both Firebase predeploy steps run. It fails when the list has art without a complete approval or with a withdrawn date, or has some but not all 16, an extra entry or an empty one. Pure functions with unit tests (as `privacy-notice-checks.mjs`); the tests also check the committed list. | default |
| SYM-034 | MUST | **Local viewing.** RJ sees the real icons only on their own machine: a git-ignored local art file (for example `symbol-art.local.json`, never under `web/public/`) swapped in by a **serve-only** `symbols-local` configuration. `build.mjs` cannot select it. Angular needs a build configuration behind a serve one, so `ng build -c symbols-local` works by hand; both deploys rebuild through `build.mjs`, so that output is never deployed. It has its own output folder, and the production and preview configurations in `web/angular.json` never replace the art file (a unit test checks this). | default |
| SYM-035 | MUST | **Leak check** in the same build: it fails if the local art file is tracked by git or lies under `web/public/`, and, while there is no approval, if the built output contains any art string from the local file. An *art string* is each path's `d` value, compared after removing escapes and spaces. | default |
| SYM-036 | MUST | Tests and committed or shared screenshots use made-up shapes (square, triangle and so on), supplied by a test provider or test-only configuration. Never the real art. | default |
| SYM-037 | SHOULD | The SYM-033 check also runs on pull requests. Today no workflow checks `web/` on a pull request (only the deploy on `main`, and `functions-ci`). Part of H-1792. | default |
| SYM-038 | MUST | **Outcomes.** As in the table below. | default |

| Riot's answer | What happens |
|---|---|
| **Yes** to our SVG copies | RJ records it (H-1796). H-1797 adds all 16 and the approval in one change, then staging, then production. Any condition Riot sets goes into the spec first. |
| **Yes to something else** (only their gallery files, or only crops) | Not a yes to our copies. Spec change first; the list stays empty. |
| **No** | List stays empty and the copies are never released. RJ chooses (H-1798): our own drawings (`own-drawings`, plainly ours, not close copies of the runes) or today's look; own drawings only if Riot's answer leaves room for them. Deleting the local copies is RJ's call. |
| **No answer** | Silence is not a yes. List stays empty, no deadline; RJ may ask again. Tags stay live. |
| **Withdrawn later** | Empty the list and set the withdrawn date in one change; release to production and staging at once, and remove other preview channels. Don't roll Hosting back to a release with art. The public git history still holds the files; rewriting it is RJ's decision. |

**Can a git-ignored file still leak? Yes.**
| Route | Covered? |
|---|---|
| A source file imports it, so it is bundled | Yes, output scan (SYM-035). Builder proves it with a planted made-up shape. |
| Copied under `web/public/` (the build copies everything there, ignored or not) | Yes if it keeps its name (SYM-035) or its strings (output scan). |
| `git add -f` | The build fails on that file, but a pushed commit is already public. |
| Art pasted into another tracked file | Only if that file ends up in a build on the machine that has the local file. Otherwise review only. |
| Screenshot, chat or PR attachment; `ng serve --host` on a shared network | No. Rule only (SYM-032). |

CI and fresh clones have no local file, so the output scan protects only the machine that could leak.

### E. Tags (no Riot art)
| ID | Level | Requirement | Source |
|---|---|---|---|
| SYM-040 | MUST | Every keyword in rules text, reminders and Keywords section labels is a slanted colored tag: the term as printed, no brackets, value inside. Tags are text, not controls; in forced colors they keep a border. Filters get no tags. | RJ: "I also like the coloring for the keywords too"; shape and places default |
| SYM-041 | MUST | Color comes from a small hand-kept list by `keywordId`, in four groups (green, magenta, lime, grey) as listed in the research note, "What the cards show". A keyword not in the list is grey. This is the one exception to "Riot data only, no curated tables": Riot's data has no colors. | list is the orchestrator's reading of RJ's coloring quote: default |
| SYM-042 | MUST | Text on every tag is **white in both themes**, at least **4.5:1** on its fill. Costs inside a tag are white too. The four fills are the same in both themes; values: [[Brief H-1790 Keyword Tags]]. | RJ: "and make sure the texts on the keywords are white, even in dark mode. they should still be readable"; "Always just use white text for the keywords. Use the same color for light and dark mode. [...]"; 4.5:1 default (WCAG AA) |
| SYM-043 | MUST | Rules text and reminders show pointed and joined tags (SYM-006); Keywords section labels keep the plain end. | default |

**Shipping tags first.** H-1790 and H-1791 carry no Riot art and ship in a normal release before Riot answers (RJ approved this pick, 2026-12-24). The honest limit: the policy neither permits nor forbids these tags. Riot's general policy also says "Products cannot closely resemble Riot's games or products in style or function" and mentions auditing new features on the portal page (whether that applies here is not checked). Our own shades and font are the lowest-risk reading, not a permission. If Riot objects, tags go back to outlined chips and bracket text.

## 2. Changes to live requirements

### [[Card Search and Filters]] SPEC-014 0.8.3 (proposed 0.9.0)
| ID | Today | Proposed wording |
|---|---|---|
| SEARCH-054 | Domains are text; "no domain symbols (no Riot domain icons and no drawn look-alikes)"; the swatch is the only addition. | "**Domains by name, with a mark.** Domain options and chips always show the name. Beside it: with a complete art list the rune disc (SYM-020), else the SEARCH-056 swatch. Symbols come only from the art list (SYM-030). Color or a symbol is never the only way a value is shown." |
| SEARCH-056 (a) | Swatch on every domain option and chip; "No domain icons and no drawn look-alikes". | "Each domain option and chip shows one mark before the name: the rune disc with art, else the swatch. Sizes and disc colors: [[Brief H-1791 Card Symbols]]." (b) and (e) then apply "without art". |
| SEARCH-056 (c), (d), (f) | No mark for No domain and Unknown, space kept; one swatch per domain on a Fits chip; decorative, 3:1. | (c), (d): same rules for "mark" in place of "swatch"; spacing per the brief. (f): the mark stays `aria-hidden` and names don't change. **Its 3:1 and 1 px outline rule applies only to the swatch (without art).** The disc has the card's own colors and no ring (SYM-025), so the white symbol is below 3:1 on Order (2.05) and Body (2.99); the visible name carries the meaning. |
| SEARCH-056 research note | "so no icons, no look-alikes" | Keep as history, and add: "Riot's terms still allow only API assets, so symbols wait for Riot's answer (SYM-030 to SYM-038)." |
| SEARCH-023 | Type options as text. | Add: "With art, the seven type options show their symbol (SYM-020); Token and Unknown stay text. Labels and values don't change." |
| SEARCH-050 | Text chips; domain chips add a swatch. | Replace the swatch note with: "(domain chips show the SEARCH-056 mark; with art, type, Might and Power chips also show a symbol, SYM-020; accessible names don't change)". |
| SEARCH-020 | "each domain option shows a colour swatch before its name" | "each domain option shows a mark before its name (SEARCH-056)" |
| SEARCH-011 | Rules text match reads `nameKey(card.text)`. | Add: "It reads the card's own stored text with its tokens, never the hidden words. Searching `exhaust` doesn't find a card just because it shows the exhaust symbol, and pasted card text may not match." |
| SEARCH-015, SEARCH-016 | Card number and tag search. | No change. |
| AC 16 | Swatch checks. | Scope 16 to 16f to "with an empty art list"; add AC A11 below for art. |

### [[Your Decks Ownership View]] SPEC-005 0.49 (proposed 0.50)
| ID | Today | Proposed wording |
|---|---|---|
| OWN-014 | "its rules text (`text`, verbatim, plain text)" | "its rules text (`text`: words unchanged, keywords and tokens shown as SPEC-022 SYM-001 to SYM-009)" |
| OWN-014a | Labelled rows of text. | Add: "With art, symbols stand beside the values (SYM-021, SYM-022). Without art the rows are as written here." OWN-112 (g), DECK-149, WISH-033 (g), My Collection and FRND-071 (c) cite this row, so their wording doesn't change. |
| OWN-092 | "Card names, types and rules text are shown verbatim from the catalog; no Riot logos" | "... shown from the catalog with their words unchanged; bracket tokens and keywords as SPEC-022 says; no Riot logos ..." |
| OWN-136 (a) | "No Riot logos, domain symbols or card art in the chart; domains are names in text" | "No Riot logos or card art in the chart. No domain symbols in the chart, its list or table either: domains are names, with color and pattern." (RJ approved the pick "Deck stats unchanged", 2026-12-24.) |

### [[Keyword Explanations]] SPEC-011 0.4.1 (proposed 0.5.0)
| ID | Today | Proposed wording |
|---|---|---|
| KW-011b | Reminder verbatim, "symbol tokens and capitalisation unchanged". | "... words, order and capitalisation unchanged; tokens are shown per KW-058." |
| KW-033a | Markup such as `[>]` is "never stripped from a reminder". | "... is not part of the term and is never removed from the stored reminder; on screen it is shown per SPEC-022." |
| KW-034 | "the chip label" | "the tag label" (rules unchanged). |
| KW-050 | A chip and the reminder; no source line. | "a colored tag (SPEC-022 SYM-040 to SYM-042) with the label and the reminder as visible text. **No source line** ..." |
| KW-055 | Chips are text, not controls. | "Tags are text, not controls ..." (rest unchanged). |
| KW-058 | Tokens shown "exactly as the dialog shows the card's rules text", "never expanded to words or stripped". | "Keywords and tokens in a reminder are shown as in the rules text of the same dialog (SPEC-022 SYM-001 to SYM-013). `[C]` follows the open card. The stored reminder keeps its tokens; hidden words are added for symbols only." |
| AC 24 | `[1][C]` appears verbatim. | "**Then** `[1][C]` looks, reads and copies the same in the reminder and in the rules text of that dialog, with or without art." |

**No change:** [[Card Data Model]] SPEC-001 0.10.0 (CARD-004 stored text, CARD-058 labels); keyword detection (KW-004 to KW-038). Also update [[Design Direction]] ("not copied" list).

## 3. Acceptance criteria
Card strings are from `data/cards.json`. "Art" means the 16 made-up test shapes.

- **A1 Honeyfruit** (`[Level 6][>] [>>][Reaction][>] [T]: [Add] [1][A].`) **Given** an empty list **When** its details open **Then** tags Level 6 and Reaction are pointed and joined, Add is outside them, `[T]`, `[1]`, `[A]` show as text, and no `[>]` or `[>>]` shows. **Given** art **Then** `[T]`, `[1]`, `[A]` read "exhaust", "1 energy", "1 Power of any domain", with the costs outside the Add tag.
- **A2 Danger Zone** (Fury and Mind; `[Repeat] [1][C]`) **Given** art **Then** both symbols sit inside the Repeat tag in white and `[C]` is the any rune.
- **A3 Baccai Witherclaw** (`[Empower] [1][A][A] ([1][A][A]: ...`, `[Empowered][>][>>][Deathknell][>]`) **Given** an empty list or art **When** its details open **Then** the first costs are inside the Empower tag, those in the reminder are outside any tag, and Empowered and Deathknell are joined.
- **A4 Reckless Innovator** (Chaos) **Given** art **When** its text is copied **Then** `[1][C]` gives "1 energy, 1 Chaos Power" once, each `- ` line stays on its own line, and no brackets remain around keywords.
- **A5 Twisted Fate, Gambler** (`* [R] —`, `* [B] —`, `* [Y] —`) **Given** art **Then** the three bullets read "1 Fury Power", "1 Mind Power", "1 Order Power".
- **A6 Other costs:** Blade of the Exile `[Equip] — [A] or exhaust a friendly unit` and Jhin, Murderous Artist `[Add] [1][A]` keep the symbols outside the tag; Blood Rush `[Repeat] [1]` puts it inside, `[Assault 2]` is one tag, `[M]` reads "Might".
- **A7 Same symbol, two tokens:** **Given** art **Then** Lee Sin, Ascetic `[T]` and Baited Hook `[E]` both read "exhaust"; Lee Sin's `[S]` and Arise! `[M]` both read "Might".
- **A8 Unknown:** **Given** made-up text `[Q] [a] [>] [Newword]` **Then** the first three show as typed and `Newword` is a grey tag.
- **A9 Search** **Given** Include rules text is on **When** the user types `exhaust` **Then** Lee Sin, Ascetic (no such word in its text) is not a match, with or without art.
- **A10 No art** **Given** an empty list **When** Domain options, chips and Card facts show **Then** they match a before picture exactly; no hidden word, blank or extra accessible name.
- **A11 Art** **Given** art **Then** "Fury" has a disc and is still named "Remove filter: Fury"; a Fits chip has one disc per domain; `Card Type: Token` has the unit symbol on Mech, the gear symbol on Gold, none on Buff.
- **A12 Tags** **Given** light and dark **Then** Hidden, Shield 3, Deflect and Stun are green, magenta, lime and grey, each with white text at 4.5:1 or more.
- **A18 Places and controls** **Given** art **When** a card with Shield opens **Then** its Keywords label has the plain end, no tag or symbol is in the Tab order, and card tiles, deck rows, Deck stats, number buttons and the Keywords filter look as before.
- **A19 Forced colors** **Given** forced colors, with and without art **Then** every tag has a border, and every symbol, number and word is visible.
- **A20 `[C]` in other cases** **Given** made-up cards and art **When** a reminder with `[C]` borrowed from a Fury card shows on a Calm card **Then** it is the Calm rune; on a card with no or unknown domains it is the text `[C]`.
- **A16 Same colors** **Given** art **When** the theme changes between light and dark **Then** the computed colors of every rune disc, the rainbow and every tag are identical, and single-color symbols take the text color.
- **A17 Alignment** **Given** art, 390 px wide, 100% and 200% text **When** the energy circles 0 to 12 are measured in Card facts, card text (`[1][C]`) and inside a tag (`[Repeat] [1][C]`) **Then** the digits' center is within 0.5 px of the circle's both ways, circle and neighboring symbols have the same height and vertical center within 0.5 px, and the gaps between neighbors differ by at most 0.5 px.
- **A13 Build check** **Then** an empty list builds; art without approval, 15 of 16, or a withdrawn approval each stop both the production and preview build; 16 with approval builds.
- **A14 Leak check** **Given** a local file of made-up shapes and no approval **When** a source file imports it, or it sits under `web/public/`, or git tracks it **Then** the build fails; **When** none of these **Then** it passes and the output holds none of its strings.
- **A15 Local view** **When** `build.mjs` runs as `prod` or `preview` with a local file present **Then** the output has no local art; `build.mjs symbols-local` is refused.

## 4. Order of the rows
| Order | Row | Who, what | Needs first |
|---|---|---|---|
| beside 2 to 5 | H-1795 | spec-writer: this draft into the live specs | H-1767, which edits the same specs; done before the first merge |
| any time | H-1796 | RJ: send Riot the question, record the answer | nothing; start now, it is the longest wait |
| 2 | H-1790 | builder: tags in Keywords sections | this draft passed; H-1795 and ADR-0018 accepted before the merge |
| 3 | H-1791 | builder: card text as pieces, tags; tokens stay text | H-1790 |
| 4 | H-1792 | builder: slots, empty list, words, test shapes, checks, local view | H-1791 |
| 5 | H-1793, H-1794 | builder: slots in filters and chips; Card facts and card text | H-1792 |
| 6 | H-1797 | builder: add the art, release | a yes (H-1796), H-1793, H-1794, RJ has viewed all 16 locally |
| 6 | H-1798 | RJ, then builder: own drawings or today's look | a no (H-1796), H-1792 to H-1794 |
| any time | H-1799 | spec-writer: gear `effect` text (34 cards) the app never shows | nothing; it follows SYM-001 when shown |

## Needs RJ
Answered 2026-12-24: the look, the card's own colors, tags before Riot's answer, tag letters in normal case, Deck stats unchanged. Still to come:
1. **Send Riot the question** (H-1796).
2. **Accept ADR-0018** when H-1795 has written it.
3. **Only after a no:** own drawings or today's look (H-1798). Recommendation: today's look plus tags, since RJ asked for Riot's icons.

**ADR:** yes, one short one (proposed ADR-0018, written in H-1795): symbol art stays out until approved, the build enforces it, and keyword colors are a hand-kept exception to "Riot data only". RJ accepts it.

## Open (research)
- How `[C]` is paid on a two-domain card is not checked. "1 Power of any domain" describes the printed picture, not a confirmed rule.
- Not checked: that Angular can swap a JSON file in `symbols-local`. If it can't, the builder uses another file type; SYM-033 to SYM-035 still hold.

## Changelog
- 2026-12-24: first draft (H-1795); then RJ's answers on colors, tags and Deck stats, and the alignment rule.
