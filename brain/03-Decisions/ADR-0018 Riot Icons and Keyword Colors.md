---
tags: [adr, cards, ui]
status: accepted
date: 2026-12-24
---
# ADR-0018: Riot Icons and Keyword Colors

## Summary
**Accepted by RJ on 2026-12-24.** Copies of Riot's card symbols ship once tested, **without Riot's answer** (RJ's decision). **Riot has not allowed it.** One switch turns them all off. Keyword tag colors come from a short list we keep by hand. **Accepting meant:** RJ takes that risk, with that switch, and confirms the color list.

RJ's words (2026-12-24, relayed by the orchestrator, verbatim):
1. "No I want the same icon riot is using on the cards for everything"
2. The orchestrator asked: "keep the icons unreleased until Riot answers (my pick), or release them once they're tested?". RJ: "Let's get it ready for release once tested". **This replaces "Make them, but don't release them yet".** *Context, not RJ's words:* RJ answered after reading what the policies say and the risk to the API key.
3. "I also like the coloring for the keywords too"
4. The orchestrator asked: "Accept the decision note for the icons (ADR-0018)?", after sending this note and a summary of its points. RJ: "Accept"
5. RJ's reason, given after accepting: "i also decided just to release our icons. We're not copying the art of the card, just the standard iconography. We have ample disclaimers too." *Context, not RJ's words:* this is RJ's view, not a finding that the policies allow it; the policy facts below stand.

Anything not in quotes 1 to 3 was our suggestion. RJ accepted those defaults with this ADR (words 4); they are not RJ's own words.

## Context
Sources and policy wording: [[Riot Card Design Elements 2026-12-24]], "Are we allowed?" (as of 2026-12-24). The API has no icons and no keyword colors.
- **Riftbound policy** (https://developer.riotgames.com/policies/riftbound): "Your App may only use Riftbound assets (including cards) provided by the Riot API. No external or unofficial materials."
- **Legal Jibber Jabber** (https://www.riotgames.com/en/legal): section 3 names "icons" among the things not to take for a game or app. Projects with a valid API key are allowed if they follow the API policies, which leads back to the line above.
- **Risk:** Riot could ask us to remove the icons or act on our API key.
- **Public for good:** the first push of a branch with the art file makes the shapes public, before any release. They stay in the public git history, even with the switch off.

## Options
- **Ship once tested (chosen by RJ, words 2; reason: words 5).**
- **Wait for Riot's answer.** The orchestrator's pick; no date for an answer. Asking stays optional.
- **Our own drawings.** Lower risk for plainly generic shapes, but not the cards' symbols (words 1).
- **Today's look** (color dots and words). No new risk, no symbols.

## Decision
1. **Release (RJ, words 2).** The icons ship once tested, without waiting for Riot. "Tested" means the build items pass validation. No Riot logo goes in. (Both: *default, accepted by RJ with this ADR*.)
2. **Off switch (*default, accepted by RJ with this ADR*).** One committed setting for all Riot icons, shipped on. Off, every place looks as it does today. Keyword tags stay, as they use no Riot art. Changing it needs a new release, which only RJ merges into `main`, so the icons go away as fast as RJ can merge.
3. **If Riot objects (*default, accepted by RJ with this ADR*).** Turn the switch off and release at once, staging too. Remove the art file in the next change, and never roll back to a release with icons. Rewriting git history would be RJ's decision. Tags stay unless Riot objects to them.
4. **Keyword colors (the orchestrator's reading of words 3, confirmed by words 4).** A hand-kept list in four groups, as printed on the cards: green, magenta, lime, grey. It is the **one exception to "Riot data only, no curated tables"**, because Riot's data has no colors. Our shades differ from the print. The policy pages neither permit nor forbid such tags.
5. **New keywords (*default, accepted by RJ with this ADR*).** An unlisted keyword is grey until someone adds it: a builder does, from a board item filed when a research refresh finds the keyword and its printed color.

## Consequences
- Replaces "Color swatches only" (RJ 2026-12-09).
- The requirements are SYM-030 to SYM-043 in [[Draft Card Symbols and Keyword Tags 2026-12-24]] (H-1795 moves them into the specs).
