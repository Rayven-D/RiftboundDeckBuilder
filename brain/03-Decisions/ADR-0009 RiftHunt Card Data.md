---
tags: [adr]
status: deferred
date: 2026-11-27
updated: 2026-11-27
---
# ADR-0009: RiftHunt as a Temporary Card Data Source

> **Deferred by RJ, 2026-11-27:** "not yet let's just note it down then compare when i get an approved riot api".
> **Nothing changes:** the Riot API stays the only card source, in preview and production. No specs or code come
> from this ADR. The options and recommendation below are kept for later.
>
> **When RJ has approved Riot API access** (with the first live payload, H-020 / H-021), compare it with
> [[RiftHunt API]] "Measured coverage". RiftHunt will have changed by then, so read it again.
> Starting point, field by field: [[RiftHunt API#Riot (documented) vs RiftHunt (measured)]] (its Riot column is
> documented only, not observed). What is known about real Riot responses, dev-key 403s and approval waits:
> [[Card Data & Images]] #15-#22.
> 1. Printings and cards per set (RiftHunt on 2026-11-27: 1,732 printings, 1,112 cards, 12 sets), and which
>    printings only one source has (promos, tokens, runes, variants).
> 2. Field by field: which of name, rules text, images, type, domains, costs, might, keywords, tags, artist, flavor
>    text and variant each source fills.
> 3. Values on matched cards: names, rules text and stats. Riot's data is the reference.
> 4. What Riot lacks or leaves incomplete that RiftHunt has: champion and Signature flags, champion tag, foil
>    finishes, preview and SAMPLE markers, set order.
> 5. How IDs, set codes and collector numbers match (`riftbound_id` and `printing_id` against Riot's IDs).
> 6. How fast new sets and errata appear.
>
> Then RJ reopens or closes this ADR. Any use of RiftHunt data still faces the Riot policy conflict above.

## Context
- Today the Riot API is the only card source ([[ADR-0005 MVP Product Defaults]], [[Card Data Model]] CARD-001).
  There is no live Riot data yet (H-020, H-011), so the app has only invented fixture and test cards.
- RJ (2026-11-27): use RiftHunt for card names, images and text, keep the Riot API research and use the Riot API
  later, see how much card data RiftHunt gives, "maybe even use it for our preview environment".
- Full research: [[RiftHunt API]] (as of 2026-11-27). Coverage was measured the same day on all 1,732 printings
  (see that note, "Measured coverage"). It has what the app needs to show cards.
- **Rights:** RiftHunt's [terms](https://rifthunt.com/terms/) grant no rights to Riot's names, text or art.
  [Riot's Riftbound policy](https://developer.riotgames.com/policies/riftbound) says an app may only use Riftbound
  assets provided by the Riot API, and that products serving players must be registered. I saw no exception for
  previews or for gaps in the API (as of 2026-11-27). Not legal advice.
- **Preview today:** `npm run deploy:preview` publishes to a Hosting preview channel. Anyone with the link can open
  it. It uses the **same Firebase project as production** (`firebase.preview.json`, `web/src/environments/`), so
  signed-in data saved in preview lands in the same Firestore as real accounts.
- The web app reads cards from `/api/sets` and `/api/cards` (`web/src/app/core/cards/card-data.ts`). No API is
  hosted ([[ADR-0004 Hosting (Deferred)]]).

## Options
**A. Stay Riot-only.** Preview keeps test data until the Riot key arrives.
- + No policy risk beyond today's. No new work.
- − No real cards until H-020.

**B. RiftHunt in preview only, temporary.** Production stays Riot-only.
- + Real cards for building and testing screens, imports and matching.
- + Smaller exposure, and easy to remove.
- − A preview link is still reachable by anyone who has it, so the Riot policy conflict still applies.
- − Needs an answer to the shared database (decision 2).

**C. RiftHunt everywhere until the Riot API.**
- + The live site gets real cards now.
- − Puts the policy conflict on the public site, which may also be the demo for the production key (H-011).
- − Saved collections would use RiftHunt IDs and need moving to Riot IDs later.

## Decision
**Deferred, not accepted** (see the note at the top). Recommendation if reopened before Riot data exists: **B**,
with the rules below.

1. **Scope:** preview builds and local development only. Production builds must contain no RiftHunt data or image
   links, and a build check enforces it.
2. **How it gets in:** a script reads RiftHunt at build time, at most once a day, and maps it to the existing
   `/api/sets` and `/api/cards` shapes as static files in the preview build. The app in the browser never calls the
   RiftHunt API. Keep the last good copy if a fetch fails. The files are git-ignored, not committed.
3. **Two reads, joined on `printing_id`:** the paged search (`unique=prints`, 175 per page, 10 pages today) for
   images, legality and `oracle_name`; the bulk file for `supertype`. The script checks that the count equals the
   bulk file's, and stops if it doesn't. The measurement used `q=e>=0` to list everything; that is not a documented
   "all cards" query.
4. **IDs:** key printings by `printing_id`, group cards by `oracle_id` / `oracle_name`. Never key on
   `riftbound_id`; store it, with set and collector number, to help map to Riot IDs later.
5. **Images:** link to `images.rifthunt.com`. Don't copy or host the images. No hotlinking rule is stated, so this
   can stop working at any time; show the existing missing-image state when it does.
6. **Left out:** prices, affiliate links, community tags, rulings.
7. **Bans:** our official ban data stays in charge. RiftHunt's legality is not shown (its 2v2 list conflicts).
8. **Champion tag:** stays `null` until a rule for deriving it is specced and checked (see Consequences).
9. **Riot stays the plan:** keep the Riot adapter and research. This ADR ends when real Riot data is available, or
   earlier if Riot or RiftHunt asks.
10. **Notices:** keep the Riot "Legal Jibber Jabber" statement. Imply no endorsement.

### What RJ must decide
1. **Option A, B or C?** (Recommended: B.) Choosing B or C means accepting the Riot policy conflict above.
2. **Preview database** (needed for B):
   - **(a) A separate Firebase project for preview** (recommended). Preview data can't reach real accounts. RJ would
     create it and turn on sign-in.
   - **(b) No signing in on preview with real cards:** guest browsing only. Imports need an account today, so this
     would not test collection import without new work.
   - **(c) Keep the shared project** and use only a throwaway account. Nothing enforces this, and one sign-in with
     a real account would mix preview card IDs into real data.
3. **Ask Riot?** Recommended: yes, before applying for or using a key (H-011).
4. **User-Agent:** a generic client name (recommended), or one that names the project, as RiftHunt asks.

## Consequences
**If B:**
- spec-writer: amend CARD-001 and the ADR-0005 Riot-only rule for preview and development only; add a RiftHunt
  mapping to [[Card Data Model]] (source, version from the bulk `fetched` date, set order from `release_date` with
  a tie rule, variant mapping, `rules_text` symbol codes); cover the `s` / `*`, `sp`, `r01a`, `t06r` and promo
  number cases in the shared import parser; check [[Accounts and Sync]] SYNC-103 item 9 (card image host) and the
  privacy notice for preview (visitors' IP addresses reach RiftHunt and Cloudflare).
- builder, after the specs: the fetch-and-map script, preview-only data loading, the production build check.
- Preview collections are disposable. Moving them to Riot IDs is not planned.
- **Champion tag, possible rule (unverified):** the tag on a Legend that matches the start of its name. In the
  measurement it gave one tag for 58 of 58 Legends and 60 of 60 Signature cards, but only 129 of 177 Champion units
  matched one of those Legend names. Not enough for deck legality on its own.

**If A:** close the RiftHunt board row (filed as H-686; the number is also used on another branch).
[[RiftHunt API]] stays as research.

**If C:** as B, plus production, the privacy notice, saved-ID migration and the H-011 application need their own
plan before anything ships.

**Either way:** the [[Card Data & Images]] Riot research stays current.
