---
archived: true
archived_on: 2026-12-13
---
# Validation H-732

2026-12-01 · H-732 · FAIL (one docs point) · source fetch (index-overview, storage-size, quotas), arithmetic recomputed, SPEC-010 0.24 consistency (SYNC-018/020/021, OQ21), CRLF, links, frontmatter, lessons L-001 to L-004

## Results
| Check | Result |
|---|---|
| Index exemption on a map field covers its subfields (index-overview, fetched 2026-12-01) | PASS: page says "If you create an index exemption for a map field, the map's subfields inherit those settings", subfield override and parent-inherit rule, manual index still works, 40,000 / 8 MiB / 200 / 1,000 limits all match |
| Storage-size rules (facts 6, 7) | PASS: string bytes + 1, int/float/timestamp 8, bool/null 1, map as document, doc = name + fields + 32, name = IDs + 16, index entry = both names + field name + value + 32 |
| 1 GiB free, 1 MiB doc (quotas, fetched 2026-12-01) | PASS |
| Arithmetic | PASS: 2^30 / 408,000 = 2,632; / 398,000 = 2,698 (SPEC-010 about 2,700); / 220,000 = 4,881; / 2,100,000 = 511; 102+100+15+3 = 220; 710+1000+300+100 = 2,110; 213 x 2,000 = 426 KB; 6,000 x 130 = 780 KB; 441+15 = 456; 506,395 B = 494.5 KiB |
| Estimates labelled, inputs shown, unverified marked | PASS (own assumptions marked; folders and wishlist caps "not measured" / `unverified`) |
| No claim stronger than source | PASS except the point below |
| Consistency with SPEC-010 0.24 (SYNC-018 (b), SYNC-020, SYNC-021, OQ21) | PASS: 441 / 506,395 / 521 / 15 KB / 780 / 430 / 220 KB / 2 MB / 2,700 all match |
| CRLF (382 of 382 lines), frontmatter, wikilinks ([[Accounts and Sync]], [[Validation H-712]] resolve) | PASS |
| Source dates stated correctly | FAIL: see below |

## Failures
- docs: the note says (refresh intro line, and the index-exemption section) that the Firebase pages show no "last updated" date. The fetched quotas, storage-size and index-overview pages each show "Last updated 2026-12-01 UTC". Expected the true date; got "no date". Board row H-766.

## Notes
- The summary bullet above the refresh bullet still says storage holds about 7,000 accounts and SPEC-010 says "from about 6,600"; the refresh bullet discloses that the older figures exclude the new data, so not a failure.
- Decision 1 still says Blaze at about 4,000 accounts; the refresh paragraph flags it as now above storage capacity, no edit made (RJ decision).

## Retry 2

2026-12-01 · H-732 · PASS (try 2) · live page re-fetch (quotas, storage-size, index-overview), grep for remaining "last updated" claims, diff vs HEAD scope, line endings, lessons L-001 to L-004

| Check | Result |
|---|---|
| docs / source dates | PASS: all three pages fetched 2026-12-01 show "Last updated 2026-12-01 UTC"; lines 297 and 334 now state exactly that |
| No other "no last updated" claim in the Refresh section | PASS: grep finds only line 56 (older section, read 2026-11-23, left deliberately) |
| Diff vs HEAD | PASS: only the H-732 board row (todo to doing), lines 297 and 334 of the note, and H-766 (this validation) |
| Line endings | PASS: unchanged from HEAD (note and board are LF in the repo) |
| L-001 to L-004 | none in scope (no spec version bump, no web/ change, no AC list) |

## Notes
- Line 56 ("None showed a last updated date", read 2026-11-23) is unverifiable now and contradicts the live pages; it is the older section. Not a failure for H-766 (its Accept names the refresh section), but a researcher may reword it to "date not recorded".
- H-766 satisfied by this fix and marked done.
