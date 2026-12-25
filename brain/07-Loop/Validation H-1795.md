---
tags: [loop, validation]
item: H-1795, H-1440
date: 2026-12-25
verdict: PASS
---
# Validation H-1795 (with H-1440)

## Verdict
- **H-1795: PASS**
- **H-1440: PASS**

Branch `loop/board-2026-12-25-after-promo` at `a5fa9c01`. Spec diff `db0565a3..7ccad73f` (PR 282). Reading only: no tests, build or browser run (spec item). Pre-check: passed per the brief, not repeated.

## Checks
| Check | Result |
|---|---|
| Draft rows against SPEC-022 (SYM rows, token rows, ACs, by script: 55 each) | pass; only SYM-026, A17 (RJ's later rune choice) and SYM-041 (adds ADR-0018 decision 5) differ |
| Draft section 2 (SPEC-014 0.9.0, SPEC-005 0.50, SPEC-011 0.5.0) and Design Direction | pass, every row applied |
| Draft section 4 (row order) and Needs RJ | board planning, no spec change; the ADR is accepted, asking Riot is SPEC-022 Open question 1 |
| RJ's quotes and source labels (L-011) | pass |
| Search unchanged | pass: SEARCH-011 still reads stored text; SEARCH-015 and 016 untouched by this item |
| Old wording left in consumer specs (L-001, L-014) | none found |
| Token forms in `data/cards.json` against SPEC-022 (read-only node script) | pass, see below |
| V-009 documentation | pass |
| Other lessons | out of scope (no code, tests or scan change) |

## Token forms (H-1440)
| Form | Where | SPEC-022 |
|---|---|---|
| `[S]`, `[M]`, `[T]`, `[E]`, `[R]` `[G]` `[B]` `[O]` `[P]` `[Y]`, `[A]`, `[C]` | `text`, `effect` | SYM-003 table (symbol and hidden word), SYM-004 |
| `[0]` to `[8]`, `[12]` | `text` | SYM-003 (number in a circle, "n energy") |
| `[>]`, `[>>]` | `text`, `effect` (`[>]` only) | SYM-006; every `[>]` directly follows a keyword |
| 34 keywords, with or without a number | `text`, `effect` | SYM-002, SYM-040, SYM-041; all 34 are in the research color groups |
| `[*]`, `[NO TEXT]`, `[ADD]` | printings' `altText` and `extra.watcherText` only | not named; the app shows neither field (CARD-057, KW-005) |

Gear `effect` is not shown by the app: SPEC-022 Out of scope and row H-1799. Builder rows H-1791 and H-1794 are filed and done.

## Notes (not failures)
- The main behavior of SYM-003 to SYM-006 is sourced to the research note, not labeled *default, proposed*; Open question 3 says so. Same as the draft.
- `[*]`, `[NO TEXT]` and `[ADD]` are named only in [[Riot Card Design Elements 2026-12-24]].
- The SPEC-005 0.50 changelog line pins SPEC-022 0.1.0; the frontmatter has 0.2.0 (moved by H-1792). True when written.
