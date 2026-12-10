---
tags: [research]
area: cards
status: partial
as_of: 2026-12-09
sources:
  - url: https://developer.riotgames.com/docs/riftbound
    tier: official
  - url: https://developer.riotgames.com/policies/riftbound
    tier: official
  - url: data/cards.json (Riot API snapshot, riftbound-content-v1 v1.5.21, lastUpdated 2026-12-07; fetched 2026-12-09T05:16Z)
    tier: official (Riot API data, as stored in this repo)
  - url: data/raw/riot-contents-failed-2026-12-09T04-31-12.893Z.json (raw Riot payload, metadata version 1.5.21, updatedAt 2026-12-07)
    tier: official (Riot API data)
---
# Keyword Definitions in the Riot API

## Summary
Board item H-092 (RJ unblocked it on 2026-12-09: "yes research these. Note-some cards descriptions and words might
already say what some keywords are"). Question: which keyword-definition sources may the app use under Riot's
rule "Your App may only use Riftbound assets (including cards) provided by the Riot API"?
**Finding:** the API has **no keyword list, glossary or ruleset resource** (the raw payload has only `data.sets[].cards[]`
and `metadata`). But the card text the API does provide carries **inline reminder text** in parentheses after most
bracketed keywords, so the API itself **does define 27 of the 28 Core Rules keywords** on at least some cards, plus 5 more
bracketed terms. That makes ADR-0008 option A ("Riot API data only") **viable with definitions taken from reminder text**,
but it needs RJ to relax SPEC-011 KW-004 and KW-031 first (see Impacts). All counts below are from line searches of
`text` in the snapshot (mention counts checked by script, reminder counts approximate, see Method).

## Method (as of 2026-12-09)
- Corpus: `data/cards.json`, 1,108 cards, one `text` per card (`text` = the raw Riot `description`, same wording).
  Printings also carry `altText` (= "Riftbound <Type>: <Name>. " + the same text) and `extra.watcherText` (the errata-era
  text, inferred). 2,783 lines of the file hold a `description`, `altText` or `watcherText` value.
- **Mention** = card `text` that contains `[Term]` (any use, including cards that merely *grant* or refer to the keyword).
  **Reminder** = card `text` where `[Term]`, an optional period and optional cost tokens are directly followed by `(`.
  Both are line counts of a text search, so they can be off by a few. Counts are per card (not per printing).
- **Script check (orchestrator, 2026-12-09):** a Node script over `data/cards.json` (cards whose `text` matches `[Term]` or `[Term N]`) gives the same **mention** count for every keyword in the table below. Reminder counts were not re-derived exactly (a loose "`(` within 80 characters on the same line" pattern over-counts, e.g. Empowered 13), so they stay the hand counts above.
- Symbol tokens in this data are `[S]` (Might, in `description`/`text`; `watcherText` writes `[M]`), `[A]` (any-domain
  Power), `[C]` (domain Power), `[E]`, `[T]` (exhaust), `[>]` (ability marker), `[1]`, `[0]`. **There are no `:rb_might:`
  style tokens in either file** (0 hits in the raw payload and the snapshot); the `:rb_…:` tokens in [[Card Keywords]]
  come from the Riftcodex mirror, not from Riot.

## Facts
| # | Fact | Source | As of |
|---|---|---|---|
| 1 | The raw Riot payload has top-level `data` (`game`, `version`, `lastUpdated`, `sets`) and `metadata` (`version`, `updatedAt`, `language`) only. Each card has `id`, `collectorNumber`, `setId`, `name`, `description`, `cardTypeIds`, `recordType`, `colors`, `flavorText`, `altText`, `tagIds`, `stats`, `media`, `domainIds`, `availableInProductIds`, `rarityId`, `superTypeIds`, `illustratorIds`, `orientation`, `publicCode`, `newUntil`, `subtitle`, `watcherText`. **No `keywords`, `glossary`, `rules` or `rulesets` key.** The only hits for "keyword" in the whole 3.5 MB file are 3 card texts (e.g. Kato the Arm: "give a friendly unit my keywords"). | raw payload (Grep, 2026-12-09) | 2026-12-09 |
| 2 | `tagIds` hold tribes and factions (e.g. `spirit`, `shadowisles`, `noxus`), not keywords. Every card's `keywords` is `[]` in `data/cards.json` (SPEC-001 0.5; [[Riot Content API Live Shape]] L4). | raw payload; [[Riot Content API Live Shape]] | 2026-12-09 |
| 3 | Riot's Riftbound docs page names no endpoint or field for keywords, glossary or rules. It says only that the API gives access to "select Riftbound assets" including "card art, rulesets, and other materials" and that card text must be the official English text "if available via the API". Fetched 2026-12-09 from https://developer.riotgames.com/docs/riftbound. No resource called "ruleset" is documented. | https://developer.riotgames.com/docs/riftbound (official) | 2026-12-09 |
| 4 | Riot's Riftbound policy line, verbatim: "Your App may only use Riftbound assets (including cards) provided by the Riot API. No external or unofficial materials." The general developer rules add: don't scrape sources outside the Riot API ([[Riot Developer Rules]] rule 7). Another policy sentence found in a web search (to verify against the page): apps "must implement all applicable rules for Riftbound found within the Riot API". | https://developer.riotgames.com/docs/riftbound (official, quote fetched 2026-12-09); https://developer.riotgames.com/policies/riftbound (official; search snippet only, `unverified` wording); [[Riot Developer Rules]] | 2026-12-09 |
| 5 | Reminder text printed in `description` **is Riot API data**. Showing it (alone, on its own card, verbatim) uses only an asset "provided by the Riot API". Whether *re-using* one card's reminder text as the definition shown on **another** card counts as using the asset is not addressed by Riot (`status: unverified`, ask in the App Note, see [[ADR-0008 Keyword Glossary Source]]). | policy quote above; our reading, not Riot's | 2026-12-09 |
| 6 | **All 28 Core Rules keywords** ([[Card Keywords]] F, rules 805-832) occur as `[Term]` in the card text. 24 of them have reminder text on most of their cards, 3 have it on a trailing ability pattern (Deathknell, Legion, Level), and **Empowered has no reminder of its own** (43 cards mention it; the only parentheses nearby explain *other* keywords). Five more bracketed terms outside the 28 also carry reminders: Predict, Burn, Stun, Buff, Mighty. | `data/cards.json` `text` (Grep) | 2026-12-09 |
| 7 | **Reminders are often written once per keyword, but several wordings exist**: pronoun swaps ("me" / "it" / "them" / "each" / "us" / "this"), number swaps (`Shield 3`: "+3 [S]"), cost tokens, and a newer longer wording on some Deflect cards ("for each time they choose me", seen in `watcherText` and in some `text`). One card merges two reminders into one after a combined line (`[Assault 2]. (Opponents must pay [A] to choose me with a spell or ability. +2 [S] while I'm an attacker.)`). | `data/cards.json`; raw payload (Kato the Arm SFD-112/221: `description` "to choose me", `watcherText` "for each time they choose me") | 2026-12-09 |
| 8 | **Reminder is missing on some cards.** Examples: a bare `[Weaponmaster]` line with no parentheses (rules text on the next line); `[Level 11]` and `[Level 16]` lines have none (the `[Level 3]`/`[Level 6]` lines carry "(While you have N+ XP, get the effect.)" on 13 of 15 cards); Deathknell has it on 24 of 29 cards; Legion on 8 of 10; Hidden 44 of 50 mentions; Deploy 14 of 24. Some "missing" counts are cards that *grant* the keyword ("Friendly units have [Deflect]") rather than print it. | `data/cards.json` | 2026-12-09 |

## Keywords found in the API text (28 Core Rules keywords + 5 others)
"API defines?" = **yes** (reminder in parentheses on most cards that print the keyword), **partial** (reminder trails the
whole ability or is missing on some cards), **no** (none found). Field for every row: `description` (snapshot `text`);
the same wording is in each printing's `altText`; `extra.watcherText` carries a second, sometimes different, wording
(row 7) with `[M]` instead of `[S]`. Example = a card whose text carries the reminder (cardKey is the slug of the name;
names marked † are from [[Card Keywords]] and were not re-found by name in the snapshot).

| Keyword (rule) | Cards: mention / reminder | API defines? | Verbatim reminder (parameterised form) | Varies? | Example card |
|---|---|---|---|---|---|
| Accelerate (805) | 32 / 30 | yes | "[Accelerate] (You may pay [1][C] as an additional cost to have me enter ready.)" | one wording; a few cards bare | Blazing Scorcher |
| Action (806) | 104 / 92 | yes | "[Action] (Play on your turn or in showdowns.)" | 91 of 92 identical; no leading `[Action]` left bare | Cleave |
| Assault (807) | 48 / 27 | yes | "[Assault N] (+N [S] while I'm an attacker.)"; N = 2, 3, 4 seen; plain `[Assault]` = "+1 [S]" | pronoun and number change ("they're attackers", "it's an attacker"); merged reminder on a combined line | Chemtech Enforcer (`[Assault 2]`) |
| Deathknell (808) | 29 / 24 | partial | "[Deathknell][>] <effect>. (When I die, get the effect.)" ; "(When I die while Empowered, get the effect.)" | trails the effect; 5 cards without | Watchful Sentry |
| Deflect (809) | 52 / 34 | yes | "[Deflect] (Opponents must pay [A] to choose me with a spell or ability.)"; "[Deflect N]" = N times `[A]` ("[A][A]"); newer: "...[A] for each time they choose me with a spell or ability." | **yes**: two wordings, pronouns me/it/them/each, a capital "Ability" typo, one with an XP clause | Kato the Arm (SFD-112/221) |
| Ganking (810) | 39 / 28 | yes | "[Ganking] (I can move from battlefield to battlefield.)" | "It can move...", "We can move..."; merged with Deflect on one card | Vi, Destructive |
| Hidden (811) | 50 / 44 | yes | "[Hidden] (Hide now for [A] to react with later for [0].)" | one wording; 6 mentions are `[Hidden]` used in rules text | Stand United |
| Legion (812) | 10 / 8 | yes (trailing) | "[Legion] — <effect>. (Get the effect if you've played another card this turn.)" | one card lacks the final period | Noxus Hopeful |
| Reaction (813) | 127 / 76 | yes | "[Reaction] (Play any time, even before spells and abilities resolve.)" | 71 of 76 match exactly; the rest differ in punctuation (not inspected); the other mentions are cards that grant or refer to Reaction | Abandon |
| Shield (814) | 39 / 30 | yes | "[Shield N] (+N [S] while I'm a defender.)"; plain `[Shield]` = "+1 [S]" | pronoun and number change; `[Shield]` also appears as a noun ("equal to my [Shield]") | Stalwart Poro |
| Tank (815) | 30 / 23 | yes | "[Tank] (I must be assigned combat damage first.)" | one wording | Blitzcrank, Impassive |
| Temporary (816) | 24 / 13 | yes | "[Temporary] (Kill me at the start of my controller's Beginning Phase, before scoring.)" | me / it / this; "its controller's" | Sprite |
| Vision (817) | 9 / 9 | yes | "[Vision] (When you play me, look at the top card of your Main Deck. You may recycle it.)" | "you play us / this" | Jeweled Colossus |
| Equip (818) | 50 / 36 | yes | "[Equip] <cost> (<cost>: Attach this to a unit you control.)" cost tokens vary: `[C]`, `[1][C]`, "— [A] or exhaust a friendly unit. (Pay the cost: Attach ...)" | **yes**: cost forms vary, "Pay the cost:" vs the repeated tokens | Rabadon's Deathcrown † |
| Quick-Draw (819) | 6 / in group | yes | "[Quick-Draw] (This has [Reaction]. When you play it, attach it to a unit you control.)"; also "(It gains [Reaction]. ...)" | two wordings | Sterak's Gage † |
| Repeat (820) | 24 / 23 | yes | "[Repeat] <cost> (You may pay the additional cost to repeat this spell's effect.)"; multi-cost: "[Repeat] — [1] / [A] / [1][A] (You may pay each additional cost to repeat ...)" | cost form varies | Desert's Call † |
| Weaponmaster (821) | 12 / in group | yes | "[Weaponmaster] (When you play me, you may [Equip] one of your Equipment to me for [A] less, even if it's already attached.)" | some cards print `[Weaponmaster]` bare, then rules text | Master Bingwen † |
| Ambush (822) | 15 / 13 | yes | "[Ambush] (You may play me as a [Reaction] to a battlefield where you have units.)" | one wording | Soulspinner † |
| Hunt (823) | 12 / in group | yes | "[Hunt N] (When I conquer or hold, gain N XP.)"; plain `[Hunt]` = 1 XP | number change | Voracious Gromp † |
| Level (824) | 15 / 13 | partial | "[Level N][>] <effect>. (While you have N+ XP, get the effect.)"; N = 3, 6, 11, 16 | `[Level 11]`, `[Level 16]` lines have none; some reminders add the explanation of another keyword | Master Yi - Unstoppable † |
| Unique (825) | 3 / in group | yes | "[Unique] (Your deck can have only 1 card with this name.)" | one wording | Rabadon's Deathcrown † |
| Backline (826) | 4 / in group | yes | "[Backline] (I must be assigned combat damage last.)" | one wording | LeBlanc - Everywhere At Once † |
| Empower (827) | 40 / 28 | yes | "[Empower] <cost> (<cost>: Empower me. Use only if not Empowered.)" | "Empower this", one card omits "Use only if not Empowered."; "Pay the cost:" form | Punching Poro † |
| Empowered (828) | 43 / 0 | **no** | none; used as a status in text ("[Empowered][>] I have +1 [S].") | n/a | n/a |
| Flow (829) | 17 / 15 | yes | "[Flow] <cost> (You may play this from your trash for its Flow cost. Then banish it.)" | cost tokens vary | Dredge Up † |
| Deploy (830) | 24 / 14 | yes | "[Deploy] (Play this only to a battlefield. When an opponent holds here, kill this.)" | the remaining 10 are bare or grant text; one reminder reads "...kill this. When each dies, deal 2 ..." on a token-making card | Banner of Conquest |
| Disarm (831) | 9 / in group | yes | "[Disarm N] (When I attack, give an enemy unit here -N [S] this turn.)"; plain `[Disarm]` = -1 | number change | Ahri, Confident |
| Show Off (832) | 6 / 6 | yes | "[Show Off] a gear. (As you play this, you may reveal a gear from hand or pick a friendly gear.)" | the reminder names the gear type of this card | Incorrigible Construct |
| *Not in the 28:* Predict | 14 / 10 | yes | "[Predict]. (Look at the top card of your Main Deck. You may recycle it.)"; "[Predict 2]. (Look at the top 2 cards of your Main Deck. Recycle any of them and put the rest back in any order.)" | number change | Abandon |
| *Not in the 28:* Burn | 9 / 5 | yes | "[Burn N]. (Put the top N cards of your Main Deck into your trash.)"; "(They put the top card of their Main Deck into their trash.)" | player wording changes | n/a |
| *Not in the 28:* Stun | 18 / some | yes | "[Stun] a unit. (It doesn't deal combat damage this turn.)" | phrased as a verb with an object | n/a |
| *Not in the 28:* Buff | 14 / some | yes | "[Buff] me. (Give me a +1 [S] buff if I don't have one.)" | me / a friendly unit / all units here | n/a |
| *Not in the 28:* Mighty | 12 / 1 | yes (1 card) | "[Mighty], I have [Deflect], [Ganking], and [Shield]. (I'm Mighty while I have 5+ [S].)" | 11 mentions without a reminder | n/a |
| *Not keywords (actions and costs):* Add, `[C]`, `[A]`, `[S]`, `[M]`, `[E]`, `[T]`, `[Y]`, `[B]`, `[O]`, `[>]`, `[NO TEXT]` | many | n/a | brackets also mark game actions (`[Add]`: 39 cards) and symbols, so a bare `[...]` cannot say "this is a keyword" | n/a | n/a |

"in group" = the keyword is in a combined search (Vision, Backline, Hunt, Disarm, Weaponmaster, Quick-Draw, Unique: 55
mentions in total, 50 with a reminder), so a separate per-keyword reminder count was not taken; 4 to 5 mentions have no
reminder. Mention counts that are far above reminder counts are mostly cards that *give* the keyword to other units.

## Keywords SPEC-011 expects that the API does not define
- SPEC-011 does **not** hard-code a keyword list (Definitions; KW-010). It expects the 28 Core Rules keywords as the glossary ([[Card Keywords]] F).
- **Not defined anywhere in the API:** Empowered (rule 828, no reminder text on any card in the snapshot).
- **Defined only on a trailing ability pattern or only on some cards** (partial): Deathknell, Legion, Level (levels 11 and 16).
- **No structured field at all:** the API does not say *which* keywords a card has (`keywords` is `[]` on all 1,108 cards).
  The only link between a card and a keyword is the bracket in its text, which SPEC-011 KW-031 currently forbids reading.

## Which card text to prefer (suggestion, *default, proposed*)
1. For a keyword **on this card**, show the reminder printed on **this card** (its own `description`, verbatim, with its
   value). This keeps the value and the pronoun right and uses only this card's Riot data.
2. If this card prints the keyword with **no** reminder (bare `[Weaponmaster]`, `[Level 11]`, granted keywords), use the
   most common reminder for that keyword (and value) across the API cards, attributed as "as printed on <card name>".
   This is derived at build time from Riot data, not hand-written (needs RJ, see ADR-0008 option A2).
3. Between `description` and `watcherText`, prefer `description` (what the card shows today). `watcherText` appears to be
   the newer, errata-era wording (Deflect "for each time they choose me"); which one is current is `unverified` (a
   spec choice, and a Riot question).

## Conflicts / uncertainties
- **Is reusing one card's reminder on another card "using an asset provided by the Riot API"?** Riot gives no answer
  (fact 5). Showing a card's own reminder is clearly fine; the cross-card index is our reading only. Ask in the App Note ([[Riot App Application]]).
- **Reminder text is not rules.** Core Rules 135.2.d.3 (as transcribed, [[Card Keywords]] B1) says reminder text has
  no game function; wording differs between cards; some is shorter than the rule. The app would show it as "reminder
  text on <card>", not as the rule.
- **Two live texts.** `description` and `watcherText` disagree on some cards (Deflect). Which is current is unverified.
- **No API keyword list.** Revisit if Riot adds `keywords` (docs list `keywords: List[string]`; the live payload does not have it, [[Riot Content API Live Shape]] L4).
- I did **not** re-check Riot's endpoint schema page today. The portal's API-methods page lists `riftbound-content-v1` but I only read the Riftbound docs page and policy snippets; third-party mirrors of the endpoint were not used as evidence. `status: partial`.
- Mention counts were checked by a Node script over `data/cards.json` (orchestrator, 2026-12-09; the validator re-ran one, 33 of 33 match); reminder counts come from hand-written text searches, so expect small errors there. A builder script over `data/cards.json` would give exact counts (SPEC-011 KW-035 already asks for such a report).

## Impacts
_Which specs this affects:_ [[Keyword Explanations]] (KW-003, KW-004, KW-011b, KW-015, KW-030…031, KW-060…062),
[[Card Data Model]] (`keywords[]` empty), [[Collection]] §5.5. Decision: [[ADR-0008 Keyword Glossary Source]] (still proposed).
