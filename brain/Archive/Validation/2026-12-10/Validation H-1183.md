---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1183

2026-12-10 · H-1183 · PASS · lint, production build, unit (211 files, 3302 tests, no NG0), e2e (wishlist, tab-switch-top, motion, guest-test-data, cold-load, redesign-h788, redesign-h789, home-h787), production-config real-browser probe at 1440 and 390, merged gated-pages.spec.ts check, L-001/002/003/007/014/020 · failures: none for H-1183; one pre-existing e2e failure filed as H-1185

- Production-config build (`ng build`, served from `dist/web/browser` on a free port, stopped after): at 1440 and 390, signed out, on `/`, `/collection`, `/decks`, `/wishlist`: sidebar Decks, Collection, Wishlist, Friends; phone bar Decks, Collection, Wishlist, Sign in (4 columns); no Tournaments in either; `/tournaments` loads by URL (h1 Tournaments); footer Privacy notice, What's new, Assets (44 px tall each); Assets opens `/styleguide`; no "Load test data" text on any page; `?testData=1` adds nothing; no page errors.
- gated-pages.spec.ts holds both builders' assertions (`TEST_DATA_ENABLED` false provider and the four-item sidebar / three-link tab bar lists).
- AC 33 (Remove): `collection-test-data.spec.ts` "TEST-041 / TEST-081 / AC 33" checks the banner shows only Remove with the flag off; no test clicks Remove with the flag off. The Remove button and `confirmRemoveTest` are not gated by the flag (collection-page.html), and the Remove flow is covered with the flag on. Judged enough for the Accept; NOTE.
- L-007 NOTE: TEST-082, TEST-083, SYNC-164 and AC 101/102 are not named in test titles (TEST-083 and AC 117's tab part sit in comments or titles naming AC 71/81/34).
- Flaky/pre-existing: motion.e2e.ts AC 85 at 375 fails 6/6 here and 4/4 on dev 173a8fa (clean worktree). Filed H-1185.
- Not run: the full e2e suite and emulator e2e. A stray `G:\tmp_unit.txt` (unit log written by mistake) could not be removed by the validator; RJ may delete it.
