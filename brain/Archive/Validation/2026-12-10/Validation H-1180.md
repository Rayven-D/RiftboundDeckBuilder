---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1180

2026-12-10 · H-1180 · PASS · docs check of the uncommitted tree (Accounts and Sync 0.32, Changelog 0.1.5, Privacy Notice Draft 0.7, pin-only edits, rows H-1176, H-1177, H-1181) · no failures

Checks run (lessons L-001, L-011, L-014, L-019 applied; L-002, L-007, L-016, L-017, L-020, L-021 not in scope: text only, no code):
- Riot boilerplate: fetched https://developer.riotgames.com/policies/general with curl and grepped the sentence. The text in SYNC-104 (e), SYNC-103 item 22, AC 116, Privacy Notice Draft 0.7 and board H-1176 matches Riot's text word for word, with "Rift Builder" for "[Your product]". PASS.
- Image-host sentence: names `map.rgpub.io`, says "Riot Games' picture server", no Google product name (also not any AC 66 absent string). AC 66 gains the three present strings. PASS.
- Approval wording (SYNC-174 (e), L-011): every new wording is labelled *default, proposed*, Accounts and Sync Open question 28 lists it for RJ (a to e) and Changelog Open question 4 lists the 0.0.4 text. No clause is written as RJ's words; Changelog LOG-056 marks only the quoted "Not display for it yet" as RJ's. Spec Index SPEC-010 and SPEC-012 cells say *default, proposed*. Privacy Notice Draft stays `status: review` for 0.7. PASS.
- 0.0.4 text (LOG-055): title is 30 characters, bullets are 103, 96, 102, 69 and 99 characters (limits 60 and 140). The text does not contain foil, promo, Wishlist, banned or legal. The content is built on dev per Current State. PASS, with the notes below.
- "Last updated" stays `[set on release: date dev → main ships friends]` in the draft, SYNC-174 (e) and AC 116. PASS.
- L-001 scripted scan (Depends-on lines with wrapped lines joined, `pins:`, Spec Index Depends-on cells, board todo and blocked rows) for SPEC-010 0.32 and SPEC-012 0.1.5: every live pin is at 0.32. The only older values are history text (the SPEC-008 0.19 pin in the superseded row, version-history clauses, and the Accounts and Sync changelog line that cites Changelog 0.1.2). The board rows H-132 and H-1130 cite only "SPEC-010 v0.12" as a past withdrawal. PASS.
- L-019: parentheses on every changed Depends-on or `pins:` line balance (0) and match the same line on `dev`: Collection Import (2 lines), Friends and Visibility, Home Page, Physical Copies and Folders, Trades, Wishlist, Your Decks Ownership View (2), Test Data. PASS.
- L-014: SPEC-010 0.32 lists no new "Impacts" for other specs. The consumers' pins moved, and LOG-010's footer link places are unchanged.
- Wikilinks: [[Riot Policy Compliance 2026-12-10]] resolves to brain/01-Research/Policy/. PASS.

Notes (not failures):
- 0.0.4 bullet 5 ("names the server that sends the card pictures") describes text that is not on dev until H-1177 is built and RJ approves 0.7. LOG-056 already says RJ drops or rewords it on release day.
- Bullet 1 "Usernames are now unique": Current State says the production username migration is still to do.
- AC 66 still says dev builds show the `sign-in` placeholder, while SYNC-174 (c) and AC 116 say `friends`. This was already so before 0.32.
