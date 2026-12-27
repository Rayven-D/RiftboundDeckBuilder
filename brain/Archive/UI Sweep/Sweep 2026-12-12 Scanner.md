---
archived: true
archived_on: 2026-12-24
reason: older UI sweep
tags: [loop, ui-sweep]
date: 2026-12-12
commit: a068b11
---
# UI Sweep 2026-12-12 (scanner, before release 0.0.5)

## Run
- `dev` at a068b11. RJ asked for it before the production release. Area: Camera Card Scan, plus a quick look at `/changelog` and `/privacy`. Spec [[Camera Card Scan]] 0.2.9.
- Sizes 1440x900 and 390x844 (some checks at 320 and 844x390), both themes, reduced motion. Model: Opus. Camera: the e2e fake camera with the real reader.
- Accounts (emulators only): A `a-0vv10@example.test` / `SweepA0vv10`; C `c-0vv10@example.test` / `SweepC0vv10`.

## Result
| Area | P1 | P2 | P3 | Note |
|---|---|---|---|---|
| Camera Card Scan | 2 | 1 | 8 | [[2026-12-12/Camera Card Scan]] |

Of the 23 findings of [[Sweep 2026-12-11 Scanner]], 22 are fixed; #1 was only partly fixed and is H-1271. `/changelog` and `/privacy` are right.

## P1 findings (both block the release)
- 390 and 1440: a card left still in view is counted again, sometimes with a wrong card: H-1271
- 390: a removed card still in view comes back by itself: H-1272

## Could not test
- Real phones (how often real cards give odd reads), card data failure (SCAN-074), a failed write on review, real tab switching, screen readers.

## Board rows filed
- H-1271, H-1272 (P1), H-1273 (P2), H-1274 (P3 polish)
