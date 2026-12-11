---
tags: [research, policy]
area: policy
status: partial  # app side checked in the working tree (= dev); key type and product status only RJ can confirm
as_of: 2026-12-10
sources:
  - url: https://developer.riotgames.com/policies/riftbound
    tier: official
  - url: https://developer.riotgames.com/policies/general
    tier: official  # "last updated May 29, 2025"
  - url: https://developer.riotgames.com/docs/riftbound
    tier: official
  - url: https://developer.riotgames.com/docs/portal
    tier: official
  - url: https://developer.riotgames.com/terms
    tier: official  # last updated 2013-12-09
  - url: https://www.riotgames.com/en/legal
    tier: official  # Legal Jibber Jabber, last updated Aug 2018
  - url: https://playriftbound.com/en-us/news/announcements/radiance-ban-list-updates-effective-november-23-2026/
    tier: official
---
# Riot Policy Compliance 2026-12-10

## Summary
Audit of Rift Builder against Riot's current developer and fan-content policies before a production release (RJ:
"we're actually using it now so need to double check"). The app side mostly meets them: the Section 6 notice is in
the footer of every page, no Riot logos, free, key server-side only, static Riot snapshot with no runtime API calls,
images hotlinked from Riot's host, no metagame data, ban list current. **The one release blocker is the key:** the
brain records that RJ *registered* the product (H-011, 2026-12-09) but never that it is **Approved** with a
**production key**, and the rate limits RJ read from his portal (20 / 1 s, 100 / 2 min) are exactly the documented
**personal key** limits; personal and development keys may not serve a public product. Smaller gaps: the General
Policies boilerplate is missing, the privacy notice doesn't name Riot's image host, the hosting name contains
"riftbound", and `/styleguide` shows invented card mock-ups in production.

## What changed since the 2026-12-08 / 2026-11-23 notes
- **Key types are now pinned by Riot's portal docs** (#4): development (24 h, prototypes, "may not maintain a public
  product"), personal (20 / s, 100 / 2 min, "may not run your application for public consumption"), production
  (500 / 10 s, 30,000 / 10 min, public). [[Riot Developer Rules]] #12 said the key type behind RJ's limits was not
  stated; they match the **personal** key (inference, `unverified` until RJ checks the portal).
- **General Policies boilerplate** (#2) was not recorded in [[Riot Developer Rules]] or [[Riot App Application]]; it
  is a second required notice, separate from Legal Jibber Jabber Section 6.
- **Conflict, monetization:** the Riftbound docs page now says "You can't monetize your App, including via in-app
  advertisements" and donations are allowed, while the Riftbound policy page still allows a free tier with ads,
  subscriptions and crowdfunding. [[Card Data & Images]] #5 records only the policy page. We are free with no ads,
  so it changes nothing for us. `status: conflict` on that point.
- General Policies also require **new features to be audited through the product's portal page** (#2) and the
  Riftbound policy asks to keep the product description current (#1): friends and trades are new since H-011.
- No change found to: required Section 6 text, asset rule (Riot API only), rule enforcement, metagame-data ban, the
  Terms (2013), Legal Jibber Jabber (Aug 2018). No December 2026 DevRel post on Riftbound found (search, 2026-12-10).
- Hotlink vs. cache: still no Riot rule. H-997 (questions for Riot) was archived by RJ on 2026-12-10 ("not needed
  anymore").

## Facts (policies)
| # | Fact | Source | As of |
|---|---|---|---|
| 1 | Riftbound policy: register any player-facing product and keep its description current; approved use cases include deck builders and card libraries; no metagame-defining data; only Riftbound assets from the Riot API, official English text, label previewed cards; built-in deckbuilding must enforce official rules; support new card properties in reasonable time; one product per production key; HTTPS; no key in code; must show the Legal Jibber Jabber statement in a clear, easy-to-find place; don't imply endorsement. Monetizing needs status **Approved**, a free tier, transformative paid content. (official) | https://developer.riotgames.com/policies/riftbound | 2026-12-10 |
| 2 | General Policies (last updated 2025-05-29): all products must be registered and audited through the portal, and **new features or changes must also be audited** there; one product per production key; HTTPS; no key in code; Riot logos only from the Press Kit and only where unavoidable; no alternatives to official ranking. Products must show, where players can readily see it, a boilerplate that starts "[Your product] isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties" and ends "Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc." (official) | https://developer.riotgames.com/policies/general | 2026-12-10 |
| 3 | Riftbound docs: an app needs "either a written license from us or a valid App-specific API key"; apply via the portal with a reachable URL. The page lists as prohibited: monetizing "including via in-app advertisements" (donations OK, rewards for play not), automated rule enforcement, standalone clients, ranks or ladders, metagame-defining data. (official) | https://developer.riotgames.com/docs/riftbound | 2026-12-10 |
| 4 | Portal key types: development (issued at sign-in, deactivates every 24 h, "You may not maintain a public product with a development API key"); personal (via product registration, no verification, **20 requests per second and 100 every 2 minutes**, "You may not run your application for public consumption using a personal key", incl. open alpha / beta); production (separate registration per project, usually after a working prototype, starting at 500 / 10 s and 30,000 / 10 min, for public products). (official) | https://developer.riotgames.com/docs/portal | 2026-12-10 |
| 5 | Legal Jibber Jabber §5: no Riot logos or trademarks without a written license; "You may not register domain names, social media accounts, or similar stuff that uses Riot Games or any of our trademarks, trade names, character names, etc."; no Riot trademarks as search keywords. §6 notice: "[The title of your Project] was created under Riot Games' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project." §2 exception 3: commercial API projects are allowed with a valid key for that project. (official) | https://www.riotgames.com/en/legal | 2026-12-10 |
| 6 | API Terms (2013-12-09): keep the key confidential; on termination delete all Game Information; development keys limited to 10 calls / 10 s (older figure than the portal docs). No image caching rule. (official) | https://developer.riotgames.com/terms | 2026-12-10 |
| 7 | Latest official ban wave: Radiance ban list updates, effective 2026-11-23 (Standard and 2v2). No December 2026 change found. (official, via search) | https://playriftbound.com/en-us/news/announcements/radiance-ban-list-updates-effective-november-23-2026/ | 2026-12-10 |

## Compliance table (app checked in the working tree on `dev`, 2026-12-10)
| Requirement | Source | App state (file / line) | Verdict | Fix |
|---|---|---|---|---|
| Approved product with a production (app-specific) key before the public uses it | #3, #4, [[Riot Developer Rules]] #1 | Brain: H-011 done 2026-12-09, RJ "I've already registered my product. Thats how I got an API key" (archived board). No note says **Approved** or **production key**. RJ's limits 20 / 1 s, 100 / 2 min ([[Riot Developer Rules]] #12) = personal key limits (#4). `services/src/adapters/riot-content-client.ts` error text still mentions 24 h development keys | **gap (likely), unclear until RJ checks** | RJ: open the portal, read the product's status and key type. If it is personal / development or Pending, don't release the live snapshot to `main` (or release with fixture only) until Approved; H-1175 |
| Product description and new features audited in the portal | #1, #2 | Friends and trades (ADR-0012) built since registration | **unclear** | RJ updates the product page (friends, trades, Firebase accounts); H-1175 |
| Legal Jibber Jabber §6 notice, easy to find | #1, #5 | `web/src/app/app.html` 124-127 footer on every page: "Rift Builder was created under Riot Games' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project." Also `web/src/app/core/privacy/privacy-notice.md` line 7; tested in `app.spec.ts` 260-266 | **meets** | — |
| General Policies boilerplate ("isn't endorsed ... trademarks or registered trademarks of Riot Games, Inc.") | #2 | Not present anywhere in `web/src` (grep "views or opinions", "trademark": none) | **gap** | Add the boilerplate under the §6 line in the footer (and privacy notice), product name "Rift Builder"; H-1176 |
| No Riot / Riftbound logos, no look-alike branding | #2, #5 | `web/public/favicon.svg`, `apple-touch-icon.png`: own stacked-cards mark; `web/src/index.html` title "Rift Builder"; no logo files in `web/public` | **meets** | — |
| No "official" or endorsement wording | #1, #5 | No user-facing "official" or "Riftbound" text in `web/src/app` templates / markdown (only code identifiers in `core/legality`) | **meets** | — |
| No Riot trademarks in domain names or similar | #5 | Hosting `riftbound-deckbuilder.web.app`; `.firebaserc` line 3 project `riftbound-deckbuilder`; sign-in mail from `noreply@riftbound-deckbuilder.firebaseapp.com` (privacy notice line 28); GitHub repo name also contains "Riftbound" | **gap (low to medium)** | RJ: add a Hosting site without the trademark (for example `rift-builder.web.app`) or the custom domain (H-203), and a custom auth domain for the mail; H-1178 |
| Card data only from the Riot API | #1, [[Riot Developer Rules]] #7 | `data/cards.json` (Riot 2026-12-07, v1.5.21) written by `services/` ingest from `americas.api.riotgames.com/riftbound/content/v1/contents?locale=en` (`riot-content-client.ts` line 10); no Riftcodex / RiftHunt / TCGplayer calls in `web/src`, `services/src`, `functions/src` | **meets** | — |
| No runtime API calls from the live site | #1 (key not in code), ADR-0013 | `web/src/app/core/cards/card-data.ts` line 17 imports the bundled `data/cards.json` as a lazy chunk; no `riotgames.com` URL in `web/src` except the official-source check `core/legality/data-check.ts` line 20; Cloud Functions do friends / trades only | **meets** | — |
| Key never in web code or git | #1, #2, #6 | `.gitignore` 17-20 (`.env`, `.env.*`, keeps `.env.example`); `.env.example` line 3 `RIOT_API_KEY=` empty; `services/src/config.ts` wraps it in `Secret`; sent only as `X-Riot-Token` (`riot-content-client.ts` 2, 32); no `RGAPI-` + hex anywhere in the working tree (grep 2026-12-10); `data/raw/` ignored (line 25) | **meets** (tree) / **unclear** (history) | Git history not searched in this run (no shell). Validator: `git log --all -p -S RGAPI-` outside `brain/`; earlier runs checked only `git grep` |
| Card images: Riot assets only, hotlink or cache | #1, #6; [[Card Data & Images]] #7 | `data/cards.json` line 11 `mediaBaseUrl` `https://map.rgpub.io/public/riftbound/1.5.21/`; images are plain `<img>` (CARD-072 test `card-image-plain-img.spec.ts`), nothing re-hosted | **meets / unclear** | Riot has no hotlink rule; host not named in Riot docs (L28). H-997 archived by RJ, so accepted as is |
| Privacy: visitors' browsers contact Riot's image host | own privacy notice (SYNC-103 item 9), [[Privacy Notice Requirements]] | `privacy-notice.md` names only Google; "No other party tracks you" line 63; Current State: "Before real card images ship: add `map.rgpub.io`" | **gap** | Name Riot's image host in "Who receives it" / "What Google collects" before release; H-1177 |
| Free; no ads, no paid tiers, no rewards for play | #1, #3 | Privacy notice line 7 "free and non-commercial", line 32 no ads / analytics, 34 no payments; no payment or ads packages in `web/package.json` | **meets** (under both readings, see conflict) | — |
| No metagame-defining data, no ranks | #1, #3, ADR-0003 | No win / play rate, tier or matchup text in `web/src/app`; Tournaments is the CAT-080 placeholder with an invented, labelled example Top 8 (`pages/home/top-eight-panel.ts` 35-36 "Player N", "Legend X") | **meets** | — |
| Official English text; previewed cards labelled | #1 | Snapshot `locale=en`; all 6 sets released; `core/legality/set-legality.ts` treats `preview` sets as "not released yet" | **meets** (no previewed cards in the snapshot) | Recheck when a preview set appears |
| Deckbuilder enforces official rules; bans current | #1, #7 | `core/legality` (SPEC-002, Standard + 2v2); `data/banlist.json` waves through `std-2026-11-23` / `2v2-2026-11-23` (lines 56-60, 108-112), official sources enforced (`data-check.ts`) | **meets** | `/research-refresh` after the NA Regional (2026-12-11 to 13) for any new wave or regional list |
| No external or unofficial card materials | #1 | `web/public/fixture-cards/*.svg` (invented cards labelled SAMPLE / FIXTURE, with real set codes such as "OGN · 001") are deployed; `/styleguide` is a public route (`app.routes.ts` 130-133); the sample loader is dev-only (`styleguide-page.ts` 371) | **gap (low)** | Keep `/styleguide` and `fixture-cards` out of production builds; H-1179 |
| Non-Riot formats: deck codes | #1 | Piltover Archive deck codes are decoded from user-pasted text (`shared/import/import-formats.ts`, reading of the Apache-2.0 npm library); no data fetched from Piltover | **meets** | — |
| riot.txt verification file | portal registration ("verify your product", #4), H-056 | `web/public/import/riot.txt` untracked (RJ 2026-12-01); every Actions deploy of `main` removes it; `/release after` restores it | **meets with manual step** | Keep the `/release after` step; RJ may prefer committing it (public anyway) |
| Rate limits | #4, [[Riot Developer Rules]] #12 | One request per ingest run, run by hand | **meets** | — |
| Delete Game Information if the agreement ends | #6 | Snapshot committed in git and bundled | **meets now** | If the key is revoked: remove the snapshot and images (history too, if Riot asks) |

## Conflicts / uncertainties
- `status: conflict` (monetization): Riftbound docs page says no monetization incl. in-app ads; the Riftbound policy page allows a free tier with ads and subscriptions. Irrelevant while the app stays free.
- Key type: inferred from the limits RJ quoted on 2026-12-08; RJ never named the key type. A product registered as "personal" gets a personal key; a production application shows as pending until approved, with only the development key meanwhile.
- Whether a static snapshot fetched with a non-production key counts as "maintaining a public product" with that key: Riot doesn't say; the Riftbound docs require an app-specific key for the app either way.
- Whether a `*.web.app` subdomain counts as "registering a domain name" under §5: not stated; common fan practice, but the text covers "similar stuff".
- Git history was not searched for keys in this run.

## Impacts
[[Riot Developer Rules]] (#12 key type), [[Riot App Application]], [[Card Data & Images]] (#5 conflict), [[Accounts and Sync]] (privacy notice, footer text SYNC-104), [[ADR-0013 Card Data Snapshot]]. Board: H-1175 to H-1179.
