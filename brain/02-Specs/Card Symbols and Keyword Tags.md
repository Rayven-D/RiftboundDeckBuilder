---
tags: [spec]
id: SPEC-022
version: 0.2.1
status: draft
depends_on: ["[[Card Data Model]]", "[[Your Decks Ownership View]]", "[[Keyword Explanations]]", "[[Card Search and Filters]]"]
pins: "SPEC-001 0.12.2, SPEC-005 0.55.2, SPEC-011 0.6.0, SPEC-014 0.13.0"
research: ["[[Riot Card Design Elements 2026-12-24]]"]
decisions: ["[[ADR-0018 Riot Icons and Keyword Colors]]"]
ui: ["[[Brief H-1790 Keyword Tags]]", "[[Brief H-1791 Card Symbols]]"]
board: H-1790, H-1791, H-1792, H-1793, H-1794, H-1795
as_of: 2026-12-24
---
# SPEC-022: Card Symbols and Keyword Tags

## Summary
> Read this first. Full detail below only if needed.

- **What it is:** card text shows as words, keyword tags and the game's symbols; domain and type filters, chips and Card facts show symbols beside the names. Stored text and search don't change.
- **Card text:** keywords become tags and tokens become symbols; an unknown token stays as typed and nothing is dropped (SYM-001 to SYM-003, SYM-007 to SYM-009).
- **Own rune and costs:** `[C]` follows the open card's domains; costs right after Equip, Empower, Repeat or Flow sit inside the tag; `[>]` and `[>>]` shape the tags (SYM-004 to SYM-006).
- **Words:** each symbol that replaces a token is read and copied as a word; a symbol beside a name is silent (SYM-010 to SYM-013).
- **Where symbols show:** domain and type options, filter chips, Card facts and Token cards, always with the name. No other place changes (SYM-020 to SYM-024).
- **Look:** one color set for both themes, except single-color symbols, which follow the text; symbols line up; inside a tag Fury, Body and Order are lower than the energy circle (SYM-025, SYM-026).
- **Art and switch:** one committed file with 16 symbols and no Riot logo; one switch, shipped on, turns every Riot icon off (SYM-030 to SYM-033).
- **Release:** Riot's icons ship once tested, by RJ's decision. **Riot has not allowed it** ([[ADR-0018 Riot Icons and Keyword Colors]], accepted by RJ). If Riot objects, switch off and release; the footer notice stays (SYM-034, SYM-035).
- **Tags:** slanted, colored, white text in both themes, four color groups with grey for the rest. They use no Riot art and don't depend on the switch (SYM-040 to SYM-043).
- **Depends on:** the specs and versions in the frontmatter `pins:` line.
- **Sources:** each requirement's Source column says what is RJ's decision, what is *default, accepted by RJ with ADR-0018* and what is *default, proposed*; open points are in Open questions.

## RJ's words

2026-12-24, relayed by the orchestrator, verbatim:
- "We can create our own replica of the card icons. I also like the coloring for the keywords too" (the replica part was overtaken by the next quote)
- "No I want the same icon riot is using on the cards for everything"
- "Riot is incredibly supportive of the community. Why don't we create perfect 1:1 copies of each icon into an svg icon for our website"
- "Make them, but don't release them yet" (replaced by "Let's get it ready for release once tested", below)
- "Tokens just use whatever it's main line card is (token unit uses unit icon, token gear uses gear icon)"
- "Also, there's the tap icon as well. If a card has tap or keywords or any icon in its description replace it with our icons here. I know some runes are repsented as [C] there should be others too"
- "The simple ones" (which runes the filters and card details use)
- "and make sure the texts on the keywords are white, even in dark mode. they should still be readable"
- "Always just use white text for the keywords. Use the same color for light and dark mode. None of the colors for these icons should change"
- To the question "Go with this look and my four picks?": "Everything looks great. Let's fix the spacing for the energy costs tho as they look a little misaligned with the number inside and with the rest of the icons"
- The orchestrator asked: "keep the icons unreleased until Riot answers (my pick), or release them once they're tested?". RJ, after reading what the policies say and the risk to the API key: "Let's get it ready for release once tested"
- The orchestrator asked: "Accept the decision note for the icons (ADR-0018)?". RJ: "Accept"
- Asked whether, inside a keyword tag, the Order and Body runes should be as tall as the energy circle or a bit smaller, RJ: "The way it is now, smaller than the number. If I remember correctly, it's that way on official cards" (replaces RJ's "keep the after version for the runes" of the same day)
- About the page RJ approved, where Fury had its lower size: "Looks great! Let's get it started" (that the exception covers Fury is the orchestrator's reading, not RJ's words)

Replaced where the icon switch is on: "Color swatches only" (2026-12-09, H-965).

Anything not in these quotes is a default. Those that [[ADR-0018 Riot Icons and Keyword Colors]] states are *default, accepted by RJ with ADR-0018*; the rest are *default, proposed*.

## Purpose
Card text holds bracket tokens and keywords that the cards print as symbols and colored tags. The app shows them that way, and shows the same symbols beside domain and type names.

## Definitions
- **Icon switch:** the one setting of SYM-031.
- **With art:** the icon switch is on and the art file has loaded. **Without art:** anything else (SYM-031, SYM-032).
- **Tag, symbol, mark:** as in the grammar of SYM-002.

## Requirements

### A. Card text as pieces
| ID | Level | Requirement | Source |
|---|---|---|---|
| SYM-001 | MUST | Every place that shows a card's `text`, a gear's `effect` ([[Your Decks Ownership View]] OWN-014b) or a keyword reminder shows it as pieces: plain words, line breaks, keyword tags and symbols. Those places are the card details of Collection, Wishlist, decks (dialog, panel, editor sheet) and friend pages, and their Keywords sections. Only the display changes: the stored text is untouched ([[Card Data Model]] CARD-004), and no part of it is treated as markup. | RJ: "If a card has tap or keywords or any icon in its description replace it with our icons here"; the rest *default, proposed* |
| SYM-002 | MUST | **Grammar.** *Keyword* = `[` term `]`, the bracketed term of [[Keyword Explanations]] (starts with a letter, 2 or more characters; a trailing number is its value). *Symbol* = exactly one token from SYM-003, capitals as written. *Marks* = `[>]`, `[>>]` (SYM-006). Everything else is plain text. | *default, proposed* |
| SYM-003 | MUST | **Tokens:** see the table below. | [[Riot Card Design Elements 2026-12-24]], token table; the hidden words: *default, proposed* (SYM-010) |
| SYM-004 | MUST | `[C]` follows the domains of the card whose details are open, also inside a reminder borrowed from another card: one domain = that rune; two = the any-rune symbol; none or unknown = the text `[C]` (no card's own text needs this today). | [[Riot Card Design Elements 2026-12-24]] (two-domain picture seen on 7 of 9 cards); the borrowed and no-domain cases *default, proposed* |
| SYM-005 | MUST | Symbols that follow directly (at most one space, then no gap) after **Equip, Empower, Repeat or Flow** sit **inside** that tag, in the tag's white text color, with or without art (without: the token text, `Equip [C]`). After `[Add]`, after a dash (`[Equip] — [A]`) or after words they stay outside, in their own color. | [[Riot Card Design Elements 2026-12-24]]; white: RJ's tag quote |
| SYM-006 | MUST | `[>]` directly after a keyword gives that tag a pointed end and prints nothing. `[>>]` prints nothing and joins the pointed tag before it to the tag after it, with or without spaces around it. A mark anywhere else stays as text. | [[Riot Card Design Elements 2026-12-24]] (`[>>]` meaning is an inference); the fallback *default, proposed* |
| SYM-007 | MUST | Line breaks, `* ` and `- ` bullets, punctuation and all other characters stay as they are. | *default, proposed* |
| SYM-008 | MUST | An unknown token (for example `[Q]`) shows as that exact text. Nothing is ever dropped. A symbol whose art is missing falls back to its token text. A new bracketed word is a keyword, so it gets a grey tag (SYM-041). | grey for a new keyword: *default, accepted by RJ with ADR-0018*; the rest *default, proposed* |
| SYM-009 | MUST | Reminders are handled exactly like rules text ([[Keyword Explanations]] KW-058). | *default, proposed* |

**Tokens (SYM-003):**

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
| SYM-010 | MUST | A symbol that replaces a token has the hidden word above, read by screen readers and included in copied text. | *default, proposed* |
| SYM-011 | MUST | Words never run together: symbols with nothing between them read and copy with a comma and space (`[1][C]` = "1 energy, 1 Chaos Power"). Tags copy as their words, without brackets, with a space between joined tags. Copying adds no line breaks. | *default, proposed* ([[Brief H-1791 Card Symbols]]) |
| SYM-012 | MUST | The number drawn in an energy circle in card text is never copied or read a second time: "1 energy", not "1 1 energy". | *default, proposed* (bug seen in the sample) |
| SYM-013 | MUST | A symbol beside a visible name or label is silent; accessible names stay as they are. Without art there are no hidden words: the token text is read and copied as today. | *default, proposed* |

### C. Where symbols show (with the icon switch on)
| ID | Level | Requirement | Source |
|---|---|---|---|
| SYM-020 | MUST | **Filters and chips, every host.** Domain options and chips: the rune as a colored disc with a white symbol (a Fits chip: one per domain, in order). Type options and chips Legend, Champion, Unit, Spell, Gear, Rune, Battlefield: the type symbol. Might chips: the Might symbol. Power chips: the plain any rune. "Token", "No domain", "Unknown" and Energy chips stay text. | discs and simple drawings: RJ "The simple ones"; the lists *default, proposed* |
| SYM-021 | MUST | **Card facts** ([[Your Decks Ownership View]] OWN-014a): the type symbol on `Card Type:`, a disc before each domain on `Domain:` and each rune on `Power:`, the Might symbol on `Might:`, and the Energy number in a circle (read and copied once). Labels, words and line order don't change. | *default, proposed* |
| SYM-022 | MUST | **Token cards** show their own type's symbol beside the word Token (`unit`, `gear`, `battlefield`, from the stored `type`). Buff, Empowered and XP Tracker have no type: the word alone. | RJ: "token unit uses unit icon, token gear uses gear icon"; the rest *default, proposed* |
| SYM-023 | MUST | The name or label always stays. Color or a symbol is never the only signal. In forced-colors mode every symbol, number and tag stays visible. | *default, proposed* |
| SYM-024 | MUST | No other place changes (card tiles, deck rows, deck stats, rule-check messages, number buttons, Keywords filter, image alt text): the "Stays as is" list in [[Brief H-1791 Card Symbols]]. | *default, proposed* |
| SYM-025 | MUST | **One color set for both themes.** Each rune disc, its white symbol, the any-rune rainbow and each tag has exactly the same colors in light and dark, in every place. **Exception:** single-color symbols (card types, Might, exhaust, plain any rune, energy circle) follow the text color, or they would vanish in one theme. Runes and the rainbow have the card's own colors, also where that is below 3:1 (Order, Body, parts of the rainbow). Values and contrast: the two briefs. | RJ: "Use the same color for light and dark mode. None of the colors for these icons should change"; the exception *default, proposed* |
| SYM-026 | MUST | **Alignment.** In a line of text, in Card facts and inside a tag, all symbols have the same height and share one middle line, half the height of the capital letters. **Exception, only inside a tag** (plain one-color runes): Fury, Body and Order are lower than the energy circle, 0.941, 0.818 and 0.756 of its height (at 14 px text about 14.26, 12.40 and 11.45 px beside a 15.16 px circle, double at 200%). They stay on the same middle line and are as wide as the circle. Every other symbol inside a tag, and every symbol outside a tag, keeps the same height. The number in an energy circle is centered in it by its visible edges, both ways, one or two digits. The circle has the same size for every number. Gaps between neighboring symbols are equal, beside the lower runes too. Tolerance 0.5 px, also at 200% text. Values: [[Brief H-1791 Card Symbols]] section 6. | RJ 2026-12-24: "Let's fix the spacing for the energy costs tho as they look a little misaligned with the number inside and with the rest of the icons"; the rule itself *default, proposed*. Exception: Order and Body smaller, RJ 2026-12-24: "The way it is now, smaller than the number. If I remember correctly, it's that way on official cards"; Fury (the orchestrator's reading), the ratios, sizes, width and gaps *default, proposed*. The cards support the choice, not one exact number: Order and Body are lower on the Vendetta cards measured, Body is almost circle-high on one Spiritforged card, Fury is about circle-high ([[Riot Card Design Elements 2026-12-24]], "Rune height inside a tag, on the official cards") |

### D. Art file, switch and release
The **16 symbols:** 6 runes, any rune, 7 card types (Legend, Champion, Unit, Spell, Gear, Rune, Battlefield), Might, exhaust. One rune drawing serves both the disc and the plain white symbol inside a tag.

| ID | Level | Requirement | Source |
|---|---|---|---|
| SYM-030 | MUST | **Art file.** One plain committed file holds the 16 symbols: cleaned shapes and colors only. No raw wiki file, card crop, card image or mockup goes into git. It loads on demand, never in the first download. | RJ's release answer; the form *default, proposed* (orchestrator) |
| SYM-031 | MUST | **One switch.** A single committed setting turns all Riot icons on or off together; it ships **on**. Off, every place looks as today plus tags: the 10 px dot for domains, nothing for types, Might or Power, plain numbers in Card facts, token text such as `[T]` and `[1]` in card text. No blank space, no hidden words, no energy circles. Keyword tags don't depend on it. Both positions are tested. | one switch for all icons, shipped on, today's look when off, tags unaffected: *default, accepted by RJ with ADR-0018*; the details of the off look and testing both positions: *default, proposed* |
| SYM-032 | MUST | **Complete or nothing.** A test fails if the art file doesn't hold exactly the 16 named symbols, each with a shape. If the file can't be loaded, the page shows the off look. | *default, proposed* |
| SYM-033 | MUST | **No Riot logo.** The art file holds only the 16 game symbols: no Riot Games, League of Legends or Riftbound logo or word mark. A test checks the names in the art file and the file names under `web/public/` for logos. A test can't recognize a drawing, so a person looks at all 16 in review. | no Riot logo: *default, accepted by RJ with ADR-0018* (Riot's policies bar logos); the test and the review: *default, proposed* |
| SYM-034 | MUST | **If Riot objects:** turn the switch off and release at once, on staging too. Then remove the art file in the next change. Don't roll Hosting back to a release with icons. The public git history still holds the shapes; rewriting it is RJ's decision. The keyword tags stay unless Riot objects to them. | *default, accepted by RJ with ADR-0018* |
| SYM-035 | MUST | The Riot notice in the footer stays as it is. | *default, proposed* (orchestrator) |

**What the release rests on.** It is RJ's decision, made knowing the risk. **Riot has not allowed it.** Riot's Riftbound policy allows only assets provided by the Riot API, and Legal Jibber Jabber section 3 names icons among the things not to use in apps (facts 1 and 4 in [[Riot Card Design Elements 2026-12-24]]). The API has no icons. Riot could ask us to remove them or act on the API key.

**Tested** means the build items pass validation (*default, accepted by RJ with ADR-0018*).

**When it becomes public:** at the first push of a branch that holds the art file, not at the release.

### E. Tags (no Riot art)
| ID | Level | Requirement | Source |
|---|---|---|---|
| SYM-040 | MUST | Every keyword in rules text, reminders and Keywords section labels is a slanted colored tag: the term as printed, no brackets, value inside. Tags are text, not controls; in forced colors they keep a border. Filters get no tags. | RJ: "I also like the coloring for the keywords too"; shape and places *default, proposed* |
| SYM-041 | MUST | Color comes from a small hand-kept list by `keywordId`, in four groups (green, magenta, lime, grey) as listed in [[Riot Card Design Elements 2026-12-24]], "What the cards show". A keyword not in the list is grey. This is the one exception to "Riot data only, no curated tables": Riot's data has no colors. A new keyword stays grey until a builder adds it, from a board item filed when a research refresh finds the keyword and its printed color. | *default, accepted by RJ with ADR-0018* (the list is the orchestrator's reading of RJ's coloring quote) |
| SYM-042 | MUST | Text on every tag is **white in both themes**, at least **4.5:1** on its fill. Costs inside a tag are white too. The four fills are the same in both themes; values: [[Brief H-1790 Keyword Tags]]. | RJ: "and make sure the texts on the keywords are white, even in dark mode. they should still be readable"; "Always just use white text for the keywords. Use the same color for light and dark mode. [...]"; 4.5:1 *default, proposed* (WCAG AA) |
| SYM-043 | MUST | Rules text and reminders show pointed and joined tags (SYM-006); Keywords section labels keep the plain end. | *default, proposed* |

**The tags' own limit:** the policy neither permits nor forbids these tags. Riot's general policy also says "Products cannot closely resemble Riot's games or products in style or function" and mentions auditing new features on the portal page (whether that applies here is not checked). Our own shades and font are the lowest-risk reading, not a permission. If Riot objects, tags go back to outlined chips and bracket text.

## Data contract
No stored data changes: `text` and reminders keep their tokens ([[Card Data Model]] CARD-004), and search reads them as stored ([[Card Search and Filters]] SEARCH-011).

## Acceptance criteria
Card strings are from `data/cards.json`. "Art" means the switch is on (component tests may use made-up shapes); "no art" means it is off.

- **A1 Honeyfruit** (`[Level 6][>] [>>][Reaction][>] [T]: [Add] [1][A].`) **Given** no art **When** its details open **Then** tags Level 6 and Reaction are pointed and joined, Add is outside them, `[T]`, `[1]`, `[A]` show as text, and no `[>]` or `[>>]` shows. **Given** art **Then** `[T]`, `[1]`, `[A]` read "exhaust", "1 energy", "1 Power of any domain", with the costs outside the Add tag.
- **A2 Danger Zone** (Fury and Mind; `[Repeat] [1][C]`) **Given** art **Then** both symbols sit inside the Repeat tag in white and `[C]` is the any rune.
- **A3 Baccai Witherclaw** (`[Empower] [1][A][A] ([1][A][A]: ...`, `[Empowered][>][>>][Deathknell][>]`) **Given** art or no art **When** its details open **Then** the first costs are inside the Empower tag, those in the reminder are outside any tag, and Empowered and Deathknell are joined.
- **A4 Reckless Innovator** (Chaos) **Given** art **When** its text is copied **Then** `[1][C]` gives "1 energy, 1 Chaos Power" once, each `- ` line stays on its own line, and no brackets remain around keywords.
- **A5 Twisted Fate, Gambler** (`* [R] —`, `* [B] —`, `* [Y] —`) **Given** art **Then** the three bullets read "1 Fury Power", "1 Mind Power", "1 Order Power".
- **A6 Other costs:** Blade of the Exile `[Equip] — [A] or exhaust a friendly unit` and Jhin, Murderous Artist `[Add] [1][A]` keep the symbols outside the tag; Blood Rush `[Repeat] [1]` puts it inside, `[Assault 2]` is one tag, `[M]` reads "Might".
- **A7 Same symbol, two tokens:** **Given** art **Then** Lee Sin, Ascetic `[T]` and Baited Hook `[E]` both read "exhaust"; Lee Sin's `[S]` and Arise! `[M]` both read "Might".
- **A8 Unknown:** **Given** made-up text `[Q] [a] [>] [Newword]` **Then** the first three show as typed and `Newword` is a grey tag.
- **A9 Search** **Given** Include rules text is on **When** the user types `exhaust` **Then** Lee Sin, Ascetic (no such word in its text) is not a match, with or without art.
- **A10 No art** **Given** no art **When** Domain options, chips and Card facts show **Then** they match a before picture exactly; no hidden word, blank or extra accessible name.
- **A11 Art** **Given** art **Then** "Fury" has a disc and is still named "Remove filter: Fury"; a Fits chip has one disc per domain; `Card Type: Token` has the unit symbol on Mech, the gear symbol on Gold, none on Buff.
- **A12 Tags** **Given** light and dark **Then** Hidden, Shield 3, Deflect and Stun are green, magenta, lime and grey, each with white text at 4.5:1 or more.
- **A13 Art file** **Then** it holds exactly the 16 named symbols, each with a shape, and none is a logo; 15 of 16, an extra entry or an empty one fails the test. No file name under `web/public/` names a Riot logo. The Riot notice in the footer is unchanged (SYM-035).
- **A14 Switch** **Given** the switch off **When** the card details, filters and chips show **Then** A10 holds, card text shows tokens, tags still show, and the art file isn't loaded. **Given** the art file fails to load **Then** the same.
- **A15 First download** **Then** neither the art file nor the card text code is in the first download, measured on a build.
- **A16 Same colors** **Given** art **When** the theme changes between light and dark **Then** the computed colors of every rune disc, the rainbow and every tag are identical, and single-color symbols take the text color.
- **A17 Alignment** **Given** art, 390 px wide, 100% and 200% text **When** the energy circles 0 to 12 are measured in Card facts, card text (`[1][C]`) and inside a tag (`[Repeat] [1][C]`) **Then** the digits' center is within 0.5 px of the circle's both ways, circle and neighboring symbols have the same height and vertical center within 0.5 px, and the gaps between neighbors differ by at most 0.5 px. **Except** a Fury, Body or Order rune inside a tag: its drawn height is 0.941, 0.818 or 0.756 of the circle's within 0.5 px (at 14 px text about 14.26, 12.40 or 11.45 px beside 15.16 px); its width, vertical center and gap are as for the others. One test checks these heights on the real drawings, another the layout in the browser with made-up shapes that fill their box.
- **A18 Places and controls** **Given** art **When** a card with Shield opens **Then** its Keywords label has the plain end, no tag or symbol is in the Tab order, and card tiles, deck rows, Deck stats, number buttons and the Keywords filter look as before.
- **A19 Forced colors** **Given** forced colors, with and without art **Then** every tag has a border, and every symbol, number and word is visible.
- **A20 `[C]` in other cases** **Given** made-up cards and art **When** a reminder with `[C]` borrowed from a Fury card shows on a Calm card **Then** it is the Calm rune; on a card with no or unknown domains it is the text `[C]`.

## Out of scope
- The places of SYM-024.

## Open questions / BLOCKED
1. **For RJ, optional:** ask Riot anyway (H-1796); the text is in [[Riot Card Design Elements 2026-12-24]], "Question for Riot". It holds nothing up.
2. **Research:** how `[C]` is paid on a two-domain card is not checked. "1 Power of any domain" describes the printed picture, not a confirmed rule.
3. **Still *default, proposed*** (neither RJ's words nor stated by ADR-0018), and stays unless RJ replaces it: SYM-001 (all but the replacing of tap, keywords and icons), SYM-002, SYM-003 (the hidden words), SYM-004 (the borrowed and no-domain cases), SYM-006 (the fallback), SYM-007, SYM-008 (all but grey for a new keyword), SYM-009 to SYM-013, SYM-020 (the lists), SYM-021, SYM-022 (all but the unit and gear icons), SYM-023, SYM-024, SYM-025 (the single-color exception), SYM-026 (the rule; in its exception, all but Order and Body being smaller), SYM-030 (the form), SYM-031 (the off look's details and testing both positions), SYM-032, SYM-033 (the test and the review), SYM-035, SYM-040 (shape and places), SYM-042 (4.5:1), SYM-043. The token and tag behavior of SYM-003 to SYM-006 rests on [[Riot Card Design Elements 2026-12-24]].

## Changelog
- 0.2.1 (H-1799, 2026-12-25; text only here): SYM-001 names a gear's `effect`, now shown.
- 0.2.0 (2026-12-24, H-1792; behaviour change): SYM-026 and A17 get an exception: inside a tag Fury, Body and Order are lower than the energy circle. RJ's words cover Order and Body being smaller; Fury and the values are *default, proposed*.
- 0.1.0 (2026-12-24, H-1795): first version, moved in from [[Draft Card Symbols and Keyword Tags 2026-12-24]] with the same SYM- and A- IDs.
