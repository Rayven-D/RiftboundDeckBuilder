---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1176 H-1177 H-1181

2026-12-10 · H-1176, H-1177, H-1181 · PASS · lint (0), build (0), unit suite 158 files / 2296 tests (0 `NG0`), `check:changelog-release` and `check:privacy-release` fail only on the release placeholders, real browser at 1440, 390 and 320 wide, light and dark, signed out, `/privacy` and `/changelog` · failures: none

- Text verbatim: the General Policies line, the picture-server sentence and the Do Not Track ending were compared by script against [[Accounts and Sync]] 0.32.1 and [[Privacy Notice Draft]] 0.7 (present in all three, once in the notice); the 0.0.4 entry (title and five bullets) matches LOG-055 word for word. "Last updated" and the changelog date remain placeholders (`[set on release...]`, `null`); the release checks fail only on those.
- Browser: both legal lines visible at all widths (390: 50 + 84 px, 320: 67 + 101 px), no horizontal overflow (scrollWidth equals clientWidth less the scrollbar), footer links 44 px high and reachable (links sit above the notice at 40rem and below, as before). `/changelog` shows `Version 0.0.4 · Coming soon`, the title and five bullets. Dark 320 screenshot looked right.
- L-001: every live spec's Depends-on / pins for SPEC-010 sit at 0.32.1 (Wishlist and Physical Copies keep older numbers only in history prose); Spec Index cells and SPEC-012 0.1.6 correct; no todo or blocked board row pins a stale SPEC-010 (H-132 and H-1130 name v0.12 as history, not a pin). L-019: parentheses balanced on every Depends-on line. L-011: the RJ-approved labels cite RJ's quote "Ok I approve all" in Accounts and Sync, Changelog, Privacy Notice Draft and Spec Index. L-007/L-003: LOG-055, LOG-056, AC 11, AC 66, AC 116, SYNC-104 (e), SYNC-103 items 9, 13, 22 are named in test titles.
- Notes: at 390 and 320 the 44 px link hit area (negative margin by design, LOG-071) overlaps the notice box by 4 px; no visible text overlaps. The H-1106 PNGs were not regenerated. Dev server stopped.
