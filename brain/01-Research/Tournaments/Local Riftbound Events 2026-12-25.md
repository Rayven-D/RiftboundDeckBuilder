---
tags: [research]
area: tournaments
status: partial
as_of: 2026-12-25
sources:
  - url: https://playriftbound.com/en-US/events
    tier: official
  - url: https://playriftbound.com/en-us/news/announcements/introducing-the-new-playriftboundcom/
    tier: official
  - url: https://playriftbound.com/en-us/news/organizedplay/riftbound-2027-local-play/
    tier: official
  - url: https://playriftbound.com/en-us/news/organizedplay/august-2026-state-of-play/
    tier: official
  - url: https://developer.riotgames.com/apis#riftbound-content-v1
    tier: official
  - url: https://developer.riotgames.com/policies/general
    tier: official
  - url: https://www.riotgames.com/en/terms-of-service
    tier: official
  - url: https://topdeck.gg/docs/tournaments-v2
    tier: organizer
  - url: https://topdeck.gg/developer-terms
    tier: organizer
  - url: https://locator.riftbound.uvsgames.com/find-a-store
    tier: organizer
---
# Local Riftbound Events: how could we find them?

RJ, 2026-12-25: "let's do some research on RIftbound local events. Let's start research on how we can find local riftbound events (nexus nights, skirmishes, prereleases) would it be an API? who knows. let's look into that first"

**RJ's answer, 2026-12-25** (word for word, relayed by the Session Orchestrator; asked about the button, on Home, and about asking Riot): "Not now for both but keep events in memory. Theres no actual API for it? What's the page you're looking at"

**Parked:** both are kept for later, and nobody asks again until RJ brings it up. Then check first whether Riot has an events API by that time ([API list](https://developer.riotgames.com/apis#riftbound-content-v1), [DevRel posts](https://developer.riotgames.com/)).

## Summary
**Would it be an API? Not today.** Riot runs the official list itself, at **playriftbound.com/events**, but offers no public API for it: Riot's Riftbound API has one method, and it returns card content only. The website must get its data from somewhere, but that is undocumented and so **not** permission.

- **The official finder is good.** It covers Nexus Nights, Summoner Skirmishes and Pre-Rifts, with type, format, date, price, free seats, distance and sign-up. It replaced carde.io for store events on 2026-09-14.
- **The only documented API that allows display is TopDeck.gg's.** It is free, but lists almost no local Riftbound events: 24 entries worldwide.
- **Fan sites do show store events.** The ones that name a method read Riot's or UVS's site by program. None shows a permission.
- **Riot has left a door open.** It says it wants community tools to go on, if they follow its developer rules.

**Recommendation (made before RJ's answer, now parked):** (1) a plain **"Find local events" button** that opens the official finder. It needs no API, no key and no location. (2) Meanwhile **RJ asks Riot** for a documented events feed or written permission (draft below). (3) Build no event list of our own until Riot says yes.

## Options, ranked
| Rank | Option | Allowed today? | Coverage | Key / cost | Verdict |
|---|---|---|---|---|---|
| **1** | Button to https://playriftbound.com/events | Yes, as far as found: no rule against linking in Riot's Terms of Service | Everything official | none / free | My first pick; parked (H-2020) |
| **2** | Ask Riot for an events API or written permission | Needs Riot's yes | Everything official | would be Riot's API key / unknown | My pick alongside it; parked (H-2021). Expect a long wait |
| 3 | Same button with the place filled in | Works, but the link form is undocumented | Everything official | none / free | Later, if at all: needs coordinates, may break without notice |
| 4 | TopDeck.gg API | Yes, with a visible credit and link | Very small for local events; some larger ones | free key, needs an account and a server function | Not worth it now; look again if stores move there |
| 5 | Players or stores enter events in our app | Yes | Starts empty | free | No: needs moderation and goes stale, while Riot's list is complete |
| – | Read playriftbound.com by program | **No** | Everything official | – | Don't: undocumented, and against Riot's rules |
| – | carde.io or the old UVS locator | **No** | Closed for store events since 2026-10-15 | – | Dead end |

## 1. Kinds of local events
| Event | Run by | How often | Format | Source |
|---|---|---|---|---|
| **Nexus Night** | local store | weekly, day chosen by the store | store's choice | [Organized Play, 2025-07-28](https://playriftbound.com/en-us/news/organizedplay/riftbound-organized-play/) |
| **Pre-Rift** (the prerelease) | local store | before each set, about a week ahead | Sealed | same; stays in 2027 ([Local Play, 2026-10-26](https://playriftbound.com/en-us/news/organizedplay/riftbound-2027-local-play/)) |
| **Summoner Skirmish** | local store | twice per set | 1v1 Constructed | same as Nexus Night; **ends after Radiance** ([State of Play, 2026-08-04](https://playriftbound.com/en-us/news/organizedplay/august-2026-state-of-play/)) |
| **Nexus Cup** (new, 2027) | local store | once per set | crowns the store's best player | Local Play, 2026-10-26 |
| **Challenge Series** (new, 2027) | selected stores | once per set | competitive, gives Ladder Points | Local Play, 2026-10-26 |
| Learn to Play, Open Play | local store | not stated | any | types in the finder's filter |
| Release event | local store | only Origins found (October 2025) | preconstructed decks | Organized Play, 2025-07-28 |

**Not local, for context:**
- **Showdown Series:** partner organizers, from 2026.
- **Regionals:** the new name for Regional Qualifiers in 2027.
- **Continentals:** the new name for Regional Championships. 2027: Dallas, Melbourne, London, Toronto ([Premier Play, 2026-10-26](https://playriftbound.com/en-us/news/organizedplay/riftbound-2027-premier-play/)).
- A community guide says these larger events are not in the store finder ([senseos.gg](https://senseos.gg/guides/riftbound/find-events/)); `unverified`.

**For RJ's list:** "skirmishes" are being replaced. A feature built in 2027 needs Nexus Cup and Challenge Series instead.

**Next Pre-Rift (Legacy):** January 22 to 28. Riot's article prints the year 2026; it was published in October 2026, so 2027 must be meant.

## 2. Where they are listed
| Place | State on 2026-12-25 |
|---|---|
| **playriftbound.com/events** (Riot) | The official finder. Works signed out; sign-up needs a Riot ID. |
| locator.riftbound.uvsgames.com (UVS) | Its banner says that since 2026-10-15 it no longer finds, hosts or registers store events, and points to Riot's finder. Still lists stores. |
| carde.io | Was the platform until Riot's move on 2026-09-14. |
| [riftboundop.com](https://riftboundop.com) (UVS) | Larger events, not local ones (read through a summarising tool). |
| China | Own track. [playloltcg.com](https://playloltcg.com/) sends players to a mini program (read through a summarising tool; operator `unverified`). |

**What the finder shows** (seen in a browser, signed out):
- **List:** date, time, name, type, 1v1 or 2v2, format, price, seats taken and total or "Full", store, distance, city.
- **Filters:** place or store, distance, event type, format, favourite stores, map.
- **Event page:** own address (`/events/<number>`), "Register" button, street address, rounds, store contact, and the **public names of registered players**.
- **Regions:** one search each found events near Los Angeles, Chicago, Berlin, Seoul, Singapore and Mexico City. Shanghai showed none within 20 miles.
- **Times** appear in the visitor's own time zone, not the store's: a Seoul event titled 13:00 on December 26 showed as 10 PM on December 25.

## 3. Can a program read them?
| Source | Documented? | Key / cost | Data | Freshness | Regions |
|---|---|---|---|---|---|
| Riot Riftbound API | yes, **but no events**: the only method is `GET /riftbound/content/v1/contents` | key, free | cards | – | – |
| Riot's finder website | **no** API, calendar export, feed or structured event data found on the list page or on the one event page opened | – | see section 2 | seat counts shown; update interval unknown | see section 2 |
| UVS, carde.io | no public API or partner program found | – | – | – | – |
| **TopDeck.gg API** | [yes](https://topdeck.gg/docs/tournaments-v2) | free key; 100 requests a minute for the search | name, format, start, place, coordinates, distance search up to 500 km, registered and maximum players, weekly repeats. Search results leave out price | not stated | worldwide, but only events run on TopDeck |
| Melee.gg API | page refused the visit (403) | `unverified` | `unverified` | – | – |
| Eventbrite | public event search ended 2019-12-12 (search snippet, `unverified`) | – | – | – | – |
| Meetup | needs a paid plan (community source, `unverified`) | paid | – | – | – |
| Store websites, Discord, Facebook | no common feed found | – | – | – | – |

**How small TopDeck is for this:** its [Riftbound page](https://topdeck.gg/riftbound), distance "Any", showed **24 upcoming entries** worldwide (a weekly series counts once), most with 0 registered. The fan site riftboundevents.com claims 12,986 upcoming store events in the US alone.

## 4. What the terms allow
| Source | Rule (exact words) | What it means for us |
|---|---|---|
| [Riot Terms of Service](https://www.riotgames.com/en/terms-of-service), 2024-12-01, linked in the finder's footer | Bans unauthorized "scripts, bots, trainers and automation programs that interact with the Riot Services in any way" | "Riot Services" includes its websites. No reading by program without permission. |
| [Riot General Policies](https://developer.riotgames.com/policies/general), 2025-05-29 | "Products should use supported services from Riot Games for data ingestion" | An undocumented endpoint is not a supported service. |
| Same page | "Any new features or changes to a product must be audited" | An events feature belongs in our product entry in the Developer Portal. |
| [Riot Riftbound policy](https://developer.riotgames.com/policies/riftbound), no date shown | "No external or unofficial materials." | Written about card assets. Whether it covers event data from others (TopDeck) is **unclear**; ask. |
| [[Riot Developer Rules]], row 7 | (paraphrased there) no scraping of undocumented endpoints | Settles it for this project. |
| [New site announcement](https://playriftbound.com/en-us/news/announcements/introducing-the-new-playriftboundcom/), 2026-09-04 | Community tools are welcome "so long as they abide by the developer agreements and guidelines" | A good opening for our question, not a permission. |
| [carde.io terms](https://www.carde.io/terms-and-conditions), 2024-09-25 | No access "through automated or non-human means" | Closed. They also forbid unauthorized linking. |
| [TopDeck Developer Terms](https://topdeck.gg/developer-terms), 2026-10-27 | "You may display the public Event data you get through the API, with attribution" | Allowed with a visible credit and link. Keep only what is needed, no selling, key never in the browser. Includes an indemnity clause (14.1). |

**Not an argument:** the `robots.txt` of playriftbound.com allows all visitors (read through a summarising tool), but that does not override the terms.

**Storing:** no Riot rule about storing event data was found, because Riot offers none.

## 5. What others do
| Site | Shows | How it says it gets the data |
|---|---|---|
| [riftboundevents.com](https://riftboundevents.com) | US store events by distance | "refreshed from Riot's event finder all day"; its [public code](https://github.com/DanielRSnell/charleston-rift) says it pulls the finder's API and scrapes event pages |
| [riftfound](https://github.com/eric-maynard/riftfound) (open source) | event calendar | its page describes a scraper of the UVS and Riot endpoints |
| [riftbound.org](https://riftbound.org/events/in/united-states) | US events, seats, fees | not stated; sends players to playriftbound.com to register |
| [Riftbound Companion](https://riftbound-companion.com) (app) | nearby events | not stated |
| [riba.gg](https://riba.gg), [battlica.com](https://battlica.com) (Korea) | store events | not stated |

Only the first was checked in a browser; the rest were read through a summarising tool. No page read claims a partnership or permission for event data. That others do it is **not** permission for us.

## 6. What works right away, and whom to ask
**The button.** Open `https://playriftbound.com/events` in a new tab, for example "Find local events", with a line saying that the list is Riot's. Use no Riot logo and don't suggest a partnership.

**Filling in the place.** `…/en-US/events?q=Chicago&lat=41.9&lng=-87.6` opened with results for that area. With `q` alone there were none, so coordinates are needed. No page documents this form: it works today, without any promise. We would also have to turn a city into coordinates, only to save the player one step on Riot's page.

**Whom to ask**
| Whom | Where | For what |
|---|---|---|
| **Riot Developer Relations** (first) | our product's messages in the Developer Portal, or https://support-developer.riotgames.com/ | an events API or written permission |
| UVS Games | community@uvsgames.com or https://uvsgames.com/contact-us/ | only if Riot sends us there |
| TopDeck.gg | contact@topdeck.gg | only if option 4 is chosen |

**Expect a wait.** Riot's [December 2026 update](https://developer.riotgames.com/devrel-update-december-2026.html) names a four-digit backlog of API key requests, with some waits over 12 months. The team is back in January, and new policy pages are being worked on for 2027.

### Draft message to Riot (not sent; parked)
> **Subject:** Riftbound store events in a third-party app: is there a supported way?
>
> Hello,
>
> I run Rift Builder, a free Riftbound deck builder and collection tool that uses the Riftbound content API. [Product or app ID]
>
> I would like to help players find local events: Nexus Nights, Pre-Rifts, and the new Nexus Cup and Challenge Series. Your September 4 article about the new PlayRiftbound.com says you want community tools to continue if they follow the developer guidelines, so I would like to ask first.
>
> 1. Is there, or will there be, a documented API or feed for the store events on playriftbound.com/events?
> 2. If not, could you give written permission to read and show public event details? I would need only name, type, format, date and time, store, city, price, free seats and the link to your event page. No player names. Registration would stay on your site.
> 3. If yes: how often may I refresh the data, how long may I keep it, and how should I name the source?
> 4. Until then, may I link to playriftbound.com/events, and is there a supported link format that opens the finder for a city?
> 5. May an app that uses the Riftbound API also show events from another platform's documented API, with credit?
>
> I will not read the event pages by program without your approval.
>
> Thank you,
> [Name]

## 7. Privacy for "near me"
**Facts**
- **The plain button needs no location from us.** The player types a place, or allows it, on Riot's page.
- A browser gives a site the location only over HTTPS and after the player agrees; high accuracy is off unless asked for ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition)). There is no setting that guarantees a rough position.
- The [W3C standard](https://www.w3.org/TR/geolocation/) tells sites to ask only when needed, use the location only for that task, not keep it without permission, and say what they do with it.
- California law treats a device location within a 1,850-foot radius as "precise geolocation", which is sensitive personal information ([CPPA memo](https://cppa.ca.gov/meetings/materials/20250724_item4_ab322_memo.pdf), search snippet; exact subdivision `unverified`).
- GDPR Article 5(1)(c) limits personal data to what is necessary ([UK text](https://www.legislation.gov.uk/eur/2016/679/article/5)).
- Coordinates in a link are visible to the site opened and stay in the browser history.

**From least to most data**
1. Plain button: nothing.
2. The player types a city or postcode, and we compare distances on the device. Needs a place list with coordinates (not researched).
3. "Use my location" button: ask once, round to about 10 km on the device, don't store or send it.
4. Sending coordinates to another service, such as TopDeck's search: that service gets the location, so the privacy notice must say so.

Showing registered players' names would add other people's personal data. Leave them out in every option.

## Conflicts / uncertainties
- **Nexus Cup and Challenge Series frequency:** in August 2026 Riot called Nexus Cups monthly; in October it said once per set. The later article is used here.
- **Place links:** undocumented; tested with a few single page views only.
- **Read through a summarising tool, not in a browser:** the MDN, W3C and UK GDPR pages in section 7.
- **China, Japan, Taiwan:** China's platform is `unverified`; Japan and Taiwan were not checked in the finder.
- **`unverified`:** Melee.gg's API and terms (403), Eventbrite, Meetup, riftindex.com (429).
- **Looked for, not found:** a Riot events API or announced date for one; documented link formats; a calendar export; a public permission for any fan site; a UVS or carde.io developer program.
- Riot's key requirement is for apps using its assets. No page answers our exact question about event data, so the reading of the terms here is ours, not legal advice.

## Impacts
_No spec changes._ Parked by RJ, 2026-12-25: H-2020 (button) and H-2021 (message to Riot) on the [[Handoff Board]]. A later feature would touch [[Tournament Deck Catalog]] or [[Home Page]] (where the button goes) and, only if we handle a location, [[Accounts and Sync]] (privacy notice). See also [[Riot Developer Rules]], [[Formats]] and [[Format Catalog]].
