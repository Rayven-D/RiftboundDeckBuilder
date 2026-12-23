---
tags: [loop, validation]
board: H-1622, H-1623
---
# Validation H-1622 H-1623

2026-12-22 · H-1622 (privacy notice 0.12) · **FAIL** (1 failure, spec leftovers) · checks: web unit `ng test` 4042/4042 (incl. privacy-page and privacy-notice-checks specs, new 0.12 word-for-word test); lint clean; build OK; Playwright `shell-home-h1420` + `footer-riot-h1187` 16/16 (privacy dates line passes with the marker); `npm run check:privacy-release` fails with the "[set on release" message (by design); notice text vs Draft 0.12 changelog word for word (all three additions match, placement matches); facts vs code: `showPrices` written only by `setShowPrices` on a user change (sync-engine.ts, pending flag, SYNC-187), price document read from our own Firestore (no tcgplayer.com request in web code except the `productUrl` link out, prices.ts line 42), cache key `riftPrices.tcgplayer` has no `rift.` prefix so sign-out keeps it (price-notice.ts line 9), sync runs daily (PRICE-010, 0 21 * * *); RJ words only "yes mention it in the privacy notice"; exact lines and the cache sentence marked *default, proposed* in the Draft changelog; L-011, L-014 sweep of "privacy notice ... no change" claims.

- **FAIL, L-011 / L-014:** [[ADR-0016 TCGplayer Prices via TCGCSV]] line 172 still says "so the privacy notice needs no change for prices", false after RJ's 2026-12-22 decision. [[Accounts and Sync]] Open question 40 (f) names two of the three additions and does not mark the exact lines or the cache sentence (beyond RJ's words) as *default, proposed* awaiting his read. Board row H-1624.

2026-12-22 · H-1623 (SPEC-020 0.6.1, SPEC-021 0.2.7 scan choices) · **PASS** · checks: RJ's quote "use the suggested defaults for the scan screen" verbatim in Camera Card Scan changelog, Open question 40, TCGplayer Prices PRICE-061 and PRICE-090; used only for the three choices (SCAN-108 (b), (e), (f)); other parts of Open question 40 still open; Camera Card Scan frontmatter version 0.6.1, pins SPEC-021 0.2.7; Spec Index SPEC-020 0.6.1 and TCGplayer Prices pin SPEC-020 0.6.1; no code changed by this item.

### Notes
- Draft frontmatter `status: approved` carries the 0.12 comment saying the lines await RJ's read; fine, but /release must not ship before he reads them (the date marker blocks the deploy meanwhile).

## Retry 2

2026-12-22 · H-1622 (retry 2) and H-1624 · **PASS** · checks: ADR-0016 Privacy bullet (line 172) now carries "Amended 2026-12-22" with RJ verbatim "yes mention it in the privacy notice", points to Privacy Notice Draft 0.12 and no longer says the notice needs no change; Accounts and Sync Open question 40 (f) strikes the old "not changed" claim, quotes RJ verbatim, names all three 0.12 additions (stored choice, prices from our own database with nothing sent to TCGplayer, browser copy kept on sign-out) and marks the exact lines and the third addition *default, proposed* pending RJ read; matches Privacy Notice Draft 0.12 changelog and approval-gate row. Re-scan of live notes (01-Research, 02-Specs, 03-Decisions, 04-UI, 05-Services, 05-Handoffs) for "privacy notice ... no change/unchanged" claims: remaining hits are about camera, password, friends or other topics (Camera Card Scan lines 25, 190, 617 are about the scanner picture, not prices; SYNC-183 (a) is rules/functions); none says the notice needs no change for prices or the setting. Handoff Board row text on H-1624 quotes the old claim as history only. Unit, e2e, functions, lint, build not rerun (no code or test change since try 1; try 1 results stand). No failures, no new rows.
