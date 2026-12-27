---
tags: [moc, adr]
---
# Decision Log

RJ approves all ADRs. Status: `proposed` · `accepted` · `deferred` · `superseded`

| ADR | Title | Status |
|---|---|---|
| ADR-0001 | [[ADR-0001 Tech Stack]] | accepted |
| ADR-0002 | [[ADR-0002 Closed-Loop Development]] | accepted |
| ADR-0003 | [[ADR-0003 Tournament Results Only]] | accepted |
| ADR-0004 | [[ADR-0004 Hosting (Deferred)]] | accepted 2026-12-09 (RJ: "stick to firebase for now") |
| ADR-0005 | [[ADR-0005 MVP Product Defaults]] | accepted (decision 3 narrowed by ADR-0006; decision 1 superseded by ADR-0007 amendment 2, 2026-11-24) |
| ADR-0006 | [[ADR-0006 Two Imports - Collection and Decks]] | accepted ("Runes are ignored" reversed by RJ 2026-11-24: runes are cards, H-097; RJ 2026-11-24: "No notice" about the change, SPEC-005 OWN-029; RJ 2026-11-24: Import button → account (username) in the header, "Add to your collection" FAB on Collection, "Import deck" on Decks, `/import` removed, H-174) |
| ADR-0007 | [[ADR-0007 Firebase Accounts and Firestore]] | accepted (amended 2026-11-24: account required to import, H-080; amendment 2, 2026-11-24: account-only, local-only mode dropped, browser is a cache, infinite scroll, H-171) |
| ADR-0008 | [[ADR-0008 Keyword Glossary Source]] | accepted (RJ 2026-12-09: "I accept adr 0008 to keep empowered description empty"; option A2, definitions from Riot card reminder text, tiers 1 + 2, per RJ "All keywords can be used"; Empowered has no description; H-092, H-1019) |
| ADR-0009 | [[ADR-0009 RiftHunt Card Data]] | deferred (RJ 2026-11-27: compare with the Riot API once approved; Riot stays the only source) |
| ADR-0010 | [[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]] | accepted (RJ 2026-11-28, chat: deck editor + New deck, shared search, physical copies in folders and decks, wishlist; H-700…H-708; RJ answers parts 1–3 the same day: per-deck locks, deck version history) |
| ADR-0011 | [[ADR-0011 Workspace Redesign]] | accepted (RJ 2026-12-06: "All defaults good", confirmed by selecting "Accept ADR-0011"; RJ 2026-12-04 chose Redesign B with C's roundness, uniform borders, Sign in + theme at the foot of the sidebar; H-827) |
| ADR-0012 | [[ADR-0012 Cloud Functions and Friends]] | accepted (RJ 2026-12-04, chat, plan approved, [[Plan Friends and Trades]]: Blaze is active, Cloud Functions for usernames, friends, the friend view and trades; lifts the Spark-only constraint of ADR-0007 and [[Firestore Data Shape]] decision 1; H-829) |
| ADR-0013 | [[ADR-0013 Card Data Snapshot]] | accepted (RJ 2026-12-08: "Accept ADR-0013"; H-940; proposed 2026-12-08 after RJ: "let's link the two together. should we create our own local card data for it?"; static snapshot of Riot's data bundled with the web build, images linked to Riot) |
| ADR-0015 | [[ADR-0015 Password Sign-in]] | accepted (RJ 2026-12-13: "A: email + password"; email + password sign-in next to the email link, usernames stay display names; details *default, proposed* in SPEC-010 section Q; H-1310; amended 2026-12-13, RJ: "require a password", existing email-link users set one at their next sign-in, H-1314) |
| ADR-0014 | [[ADR-0014 On-Device Card Scanning]] | accepted (RJ 2026-12-11, chat: "Approve (Recommended)" to "Approve ADR-0014: add Tesseract.js (Apache-2.0) for on-phone text reading, served from our own site and downloaded only the first time someone opens Scan cards?"; H-1102; Tesseract.js v5 for on-device card scanning, self-hosted and lazy-loaded, no CDN) |
| ADR-0016 | [[ADR-0016 TCGplayer Prices via TCGCSV]] | accepted (RJ 2026-12-14: "I accept"; RJ: "Let's plan to use the tcgcsv." and "Only sync once a week for now."; weekly; amended 2026-12-22, RJ: "let's do daily at 21:00 UTC" (daily); RJ the same day: Normal market price else Foil, the price is the only TCGplayer link, no match = "No Price Info" with no link and 0.00, per-user price switch in account settings, default on; prices only as a chip in the card info dialog, Wishlist card details too, the scan pop-up and list, and a Deck detail chip (no link) that cycles Deck total / Collected total / Missing total, reset on refresh, print specific; total chips on every Collection place (Master, Card Inbox, In decks, each folder; rail on desktop, selected place on phones), every copy counted (×3 = 3 × price), signed-out visitors see prices, plain links (no affiliate), no request to TCGplayer, foil-marked copies use the Foil price and get their own tile in Collection only, foil and promo marks shown as FOIL / PROMO printing chips (reverses IMP-083 (j)), and a Wishlist grand total; linking, storage, attribution and site-wide switch *default, proposed*) |
| ADR-0017 | [[ADR-0017 Stand-in Printings and Scan Matching]] | accepted (RJ 2026-12-24, relayed: "Accept, add promo / Accept the plan as written, and add a promo control beside the foil one"; "let's do the stand in, using only images from Riot's api key"; printings Riot lacks, listed from TCGCSV, Riot images only, scanner matches both; PROMO mark for shared codes and an off switch, RJ 2026-12-24, relayed) |
| ADR-0018 | [[ADR-0018 Riot Icons and Keyword Colors]] | accepted (RJ 2026-12-24, relayed: "Accept" to "Accept the decision note for the icons (ADR-0018)?"; Riot's card symbols ship once tested without Riot's answer, RJ 2026-12-24, relayed: "Let's get it ready for release once tested"; one off switch; hand-kept keyword colors) |
