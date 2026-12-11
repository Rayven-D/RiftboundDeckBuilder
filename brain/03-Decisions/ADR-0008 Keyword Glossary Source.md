---
tags: [adr]
status: accepted
accepted: 2026-12-09
date: 2026-11-24
updated: 2026-12-09
---
# ADR-0008: Keyword Glossary Source

## Context
The Collection card dialog should explain each keyword on a card ([[Collection]] §5.5, H-090,
[[Keyword Explanations]] SPEC-011). Keyword definitions are game facts. These rules apply:
- [[ADR-0005 MVP Product Defaults]] #4: **Riot data only**, with no hand-curated tables beside Riot's data (named:
  no alias table, no release-date table). Its interpretation note allows Riot-*published* data stored with a
  citation (ban waves, Top 8 decklists) "because they are Riot-published … not a curated alias or date table".
- CLAUDE.md: every game fact needs a source and an as-of date.

### What research found (H-089, [[Card Keywords]], as of 2026-11-24)
- **The API names keywords but does not define them.** The documented card schema has `keywords: List[string]`,
  `description` and `tags`. There is **no** definition, reminder or glossary field and **no** rules or rulesets
  endpoint (A1). Riot's docs list "rulesets" among API assets, and the policy says apps "must implement all
  applicable rules for Riftbound found within the Riot API", but no such resource is documented (A2). The live
  payload (H-020) may still show something.
- **Reminder text is not a glossary.** It sits in the card text, differs per card, has no game function (Core
  Rules 135.2.d.3) and is missing from many printings (B1, B5). SPEC-011 KW-004 never uses it as a definition.
  The card text, reminder text included, is already shown as Riot's card text wherever the app shows a card.
- **Official definitions exist only in the Core Rules** (rules 805-832, 28 keywords, rev. 2026-10-09, in effect
  2026-10-16). None of the 28 definitions in our research has been checked against the official PDF yet (F).
- **Policy (E1-E3).** Riot's Riftbound app policy, verbatim: "Your App may only use Riftbound assets (including
  cards) provided by the Riot API." and "No external or unofficial materials." The general fan policy sends any app
  using Riot IP to the API policy (E2). **No Riot statement allows or forbids quoting Core Rules text in an app**,
  and none says whether the Core Rules PDF is a "Riftbound asset" (E3). Read strictly, rules text that does not
  come through the API is an "external material", so options B and C are **not clearly allowed**. That reading is
  ours, not Riot's.

### New finding (H-092, [[Keyword Definitions in the Riot API]], as of 2026-12-09)
RJ, chat, 2026-12-09: "yes research these. Note-some cards descriptions and words might already say what some
keywords are". Research confirms it:
- The raw Riot payload (v1.5.21, 2026-12-07) has **no keyword list, glossary or ruleset resource**, and every card's
  `keywords` is empty. Riot's docs page names no such resource either (checked 2026-12-09).
- But the card text the API provides **already holds reminder text in parentheses** after most bracketed keywords.
  Of the 28 Core Rules keywords, **27 have a reminder in the API text** (24 plain, 3 partial: Deathknell, Legion,
  Level) and **Empowered has none**. Five more terms (Predict, Burn, Stun, Buff, Mighty) carry reminders too.
- Wording varies between cards (pronouns, values, a newer Deflect wording) and is missing on some cards (a bare
  `[Weaponmaster]`, `[Level 11]`).
- Riot's rule, verbatim: "Your App may only use Riftbound assets (including cards) provided by the Riot API."
  Reminder text on a card **is** such an asset. So definitions from reminder text stay inside the policy and ADR-0005 #4
  (Riot data only). Re-using one card's reminder on another card is our reading and is not addressed by Riot.
- Catch: SPEC-011 KW-004 (never use reminder text) and KW-031 (never read keywords from card text) forbid exactly
  this today. They were written when the API was assumed to carry a `keywords[]` list. With `keywords[]` empty, the
  only link from a card to a keyword is the bracket in its text.

## Options
**A. Riot API data only.** Definitions come only from a structured API field or a rules resource. Card text and
reminder text are not mined (SPEC-011 KW-004, KW-031). With the API as documented today, there are no definitions,
so the Keywords section is hidden on every card (KW-056).
- + Clearly within Riot's policy and ADR-0005 #4. No upkeep. Nothing to take down later.
- − No feature today. It appears only if the live API (H-020) or a later API version carries definitions.

**A2. Riot API data only, definitions from reminder text (new, 2026-12-09).** Amends A: the definition is the
reminder text that Riot's own card text carries. Two tiers, RJ may take one or both:
- **Tier 1, the card's own reminder.** In the Collection dialog's Keywords section, for each bracketed term whose
  `description` is directly followed by a parenthesis `[Term] (…)`, show that reminder verbatim, with the card as
  source ("Reminder text on this card, as of <date>"). No lookup across cards.
- **Tier 2, derived index.** For a card that prints a keyword with no reminder (a bare `[Weaponmaster]`, `[Level 11]`,
  granted keywords), use the most common reminder for that keyword (and value) from other API cards, labelled "as
  printed on <card name>". Built automatically at build time from Riot data, not hand-written.
- + Inside Riot's policy for tier 1 without doubt; tier 2 is our reading. No Core Rules text, no curated file, no
  upkeep per set (it re-derives on every card refresh). Matches RJ's note that card text already explains keywords.
- − Needs RJ to relax SPEC-011 KW-004 and KW-031 for this purpose (keywords are found from the bracket plus a
  directly following reminder; never a bare `[...]`, because brackets also mark `[Add]` and symbols). Empowered has no
  reminder, so it stays unexplained. Reminder text is not rules text (it has no game function and wording varies), so
  the label says "reminder text", not "rule". Tier 2 should be put to Riot in the App Note.

**B. Sourced glossary file.** A file in `data/` holds one `KeywordEntry` per keyword: Riot's verbatim Core Rules
text, rule number, URL and as-of date, copied from a verified research note. Research refreshes it with each set and
errata, like ban waves. Matching uses the file.
- + Works whatever the API carries.
- − Not clearly allowed under the policy (E1, E3). Needs ADR-0005 #4 extended. Upkeep per set. Matching against the
  file goes beyond Riot's card data. **Dominated by C**: SPEC-011 already takes keywords only from the API.

**C. Hybrid.** **Which** keywords a card has always comes from the API `keywords[]` field. **Definitions** come from
the API when it has them, otherwise from the cited glossary file of option B (Riot's Core Rules text only, each entry
`verified` against the official PDF). The file never adds a keyword to a card.
- + Delivers the feature. Card data stays Riot-only. A missing entry hides one keyword (KW-052) and is reported.
- − Same policy doubt as B: it shows Riot text that the API did not provide. Showing it before Riot answers could
  hurt the production key application (H-011). Needs ADR-0005 #4 extended. Research must first verify the 28
  definitions against the PDF. Upkeep per Core Rules revision (SPEC-011 KW-060).

## Decision
**Accepted 2026-12-09.** RJ, chat, 2026-12-09 (verbatim): "I accept adr 0008 to keep empowered description empty". **Decision:** keyword definitions come from the reminder text in Riot's own card text, option **A2** with tier 1 (the card's own reminder) and tier 2 (another card's reminder for a keyword printed without one), per RJ's "All keywords can be used"; **Empowered has no description** (RJ: "1019 no description needed just keep it blank"). B and C stay off. Built as [[Keyword Explanations]] SPEC-011 0.3.x (H-1000, H-1001, H-1026). Not decided: asking Riot about tier 2 (decision 2; question (e) in H-997 if RJ wants it) and RJ-1 in general (decision 5; spec default, hide a keyword with no definition, stands).

*(History below: the proposal as it stood before RJ's answer.)*

**Recommendation (revised after H-089): accept A now, and ask Riot.**
1. Accept **A** now. SPEC-011's keyword engine and the hidden section can be built and tested on fixtures; the
   section stays hidden because the glossary is empty.
2. Add a question to the App Note for the production key ([[Riot App Application]], H-011), for example: *"May an
   approved app show the keyword definitions from the Riftbound Core Rules (verbatim, cited with rule number and
   date) next to a card, or must rules text come only from the Riot API? Is there, or will there be, a ruleset
   resource in the API?"*
3. If Riot says yes, RJ revisits this ADR and moves to **C** (and extends ADR-0005 #4). If the live payload (H-020)
   or a new API version carries definitions, A turns the feature on with no new decision.

Why not C now: the policy line is explicit about "external or unofficial materials", the gain (definitions in a
dialog that already shows Riot's card text, reminder text included where printed) is small, and the risk lands on
the production key that the whole app needs.

### Recommendation update, 2026-12-09 (H-092, *default, proposed*, still not accepted)
**Accept A2 (tier 1 and tier 2), keep B and C off, and still ask Riot.** Reason: the API **does** hold definitions, in
reminder text, so the feature can ship with no Core Rules text and no curated file, which was the policy risk of B and
C. Tier 1 is clearly inside the rule; tier 2 is the only part that needs Riot's blessing, and it can be switched off
on its own. The earlier "accept A now" recommendation is **superseded**: A as written would still hide the section on
every card, although the data to fill it is in the API.

### What RJ must decide
1. **Source of definitions.** Pick one:
   - **(a2) Accept A2** (*default, proposed*; new, 2026-12-09). Definitions from the reminder text in Riot's card text.
     Say whether to take **tier 1 only** (safest, the card's own reminder) or **tier 1 + tier 2** (*default, proposed*;
     fills bare keywords from other cards' reminders).
   - **(a) Accept A as written.** Feature hidden until the API has a structured definition or Riot allows rules text.
     Not recommended now (see the update above).
   - **(b) Accept C now**, pending Riot's answer. Research verifies the 28 definitions against the PDF, builder adds
     the glossary file; RJ accepts the policy risk and agrees to remove it if Riot says no.
   - **(c) Keep this ADR open** until Riot answers. Same app behaviour as (a), but SPEC-011's blocked rows stay open.
2. **Ask Riot?** Yes or no to adding the question above to the questions for Riot in H-997 (H-011 is done: RJ registered the product, 2026-12-09) (*default, proposed*: yes; if (a2),
   shorten it to: may the app show one card's reminder text on another card that prints the same keyword, and is a
   ruleset resource planned?).
3. **Only if (a2):** relax SPEC-011 **KW-004** (reminder text may be the definition) and **KW-031** (a keyword may be
   read from a bracketed term that is directly followed by a reminder in parentheses; never from a bare bracket, and
   never when `keywords[]` has entries: then `keywords[]` wins) (*default, proposed*). Add an ADR-0005 #4 note that
   definitions derived automatically from Riot's card text are Riot data, not a curated table.
4. **Only if (b):** extend ADR-0005 #4's interpretation to a cited glossary of Riot's Core Rules text (like ban waves).
5. **Separate, SPEC-011 RJ-1:** keep "hide a keyword with no definition" (spec default) or show a "No definition yet"
   chip.

### RJ's answer, 2026-12-09 (chat, verbatim; accepted the same day, see Decision)
RJ: "092. All keywords can be used. Empowered basically just "empowers a cards ability for an extra cost""
- **Read as decision 1 = (a2), tier 1 + tier 2** (the orchestrator's reading of "All keywords can be used", *default, proposed* until RJ accepts the ADR): every keyword gets the reminder text Riot prints for it, the card's own first, otherwise another card's (tier 2).
- **Empowered:** RJ's sentence is **his own description**, not text provided by the Riot API, so under "Your App may only use Riftbound assets (including cards) provided by the Riot API" it is recorded here as RJ's description only and is **not** shown as a Riot definition. How Empowered is shown (hidden like any keyword with no reminder, per SPEC-011 RJ-1's spec default, or shown as an unlabelled note in RJ's words) is *default, proposed*: hidden; asked in H-1019.
- **Not answered yet:** decision 2 (ask Riot about tier 2) and decision 5 (RJ-1, hide or "No definition yet" chip), both in H-1019 with the formal accept. Decisions 3 (relax SPEC-011 KW-004, KW-031; ADR-0005 #4 note) follow from (a2) and are written into SPEC-011 as *default, proposed* (H-1000); decision 4 does not apply.
- **RJ, chat, 2026-12-09 (verbatim), answering H-1019 (2):** "1019 no description needed just keep it blank". Empowered shows no description (no row), as SPEC-011 already gives it. Still open in H-1019: the formal accept (1), asking Riot about tier 2 (3), and RJ-1 in general (4).

## Consequences
- **If A:** SPEC-011 KW-003 reads "option A"; KW-011b, KW-015 and KW-060…062 are parked. builder may build the engine
  (KW-030…037) and the hidden section (KW-050…056) on fixtures, with no glossary file. The KW-035 build report still
  lists the keywords the live data uses.
- **If A2:** SPEC-011 KW-003 reads "option A2"; KW-004 and KW-031 are rewritten as in decision 3; KW-011b is settled
  as "the reminder text, verbatim, with a source line naming the card"; KW-010…017 (the glossary file shape) are
  replaced by a build-time reminder index; KW-013 (`verified` against the PDF), KW-015 and KW-060…062 (Core Rules
  refresh) are dropped or parked. builder gets items for the text-to-keyword extractor (tier 1), the derived index
  (tier 2) and the dialog section; the KW-035 report lists keywords with no reminder (Empowered today). Nothing
  here needs the Core Rules PDF check. Research is in [[Keyword Definitions in the Riot API]].
- **If C:** ADR-0005 #4 gets a note. researcher verifies each definition against the official Core Rules PDF
  (SPEC-011 KW-013); SPEC-011 KW-011b settles the definition form and symbol-token display; builder gets an item for
  `data/keywords.json` and its loader; `/research-refresh` re-checks entries per Core Rules revision (KW-060).
- **Either way (A, B, C):** a card's keywords never come from a project-made list or from card text (SPEC-011 KW-030,
  KW-031), and definitions never come from reminder text (KW-004). **Only A2 changes this**, and only after RJ accepts it.
