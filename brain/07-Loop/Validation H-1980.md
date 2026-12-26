---
tags: [loop, validation]
updated: 2026-12-25
---
# Validation H-1980

## Verdict: PASS (2026-12-25)

[[Changelog]] (SPEC-012): What's new features that open with a tap, the `Other small things` row, the dialog's lead line, entry `0.0.10`. Branch `claude/whats-new-next-release-7855e1` at `7fc8a6f3`, base `5ad16006`. H-1980 has no row on this branch's board; the Accept text came with the brief.

Validated **by reading only** (orchestrator's order): no build, test, server or browser was run on the PC.

**Not part of this pass:** the whole main browser set. It runs later, after the last merge of `dev`.

## Checks

| Check | Result |
|---|---|
| Types, lint, build | reused (`7fc8a6f3`), GitHub run 51887358005: pass |
| Unit tests | reused (`7fc8a6f3`): 320 files, 5151 passed; speed tests 2 passed |
| Browser, 5 files | reused (`7fc8a6f3`): 78 passed, 1 skipped (`redesign-h788` screenshot test); `whats-new-h1980` 24, `whats-new-h1507` 21, `shell-home-h1420` 12, `redesign-h788` 12, `no-space-comma-h1219` 9 |
| Emulators `whats-new-h1507` | reused (`7fc8a6f3`): 7 of 7 |
| Accept: LOG-020 to LOG-032, LOG-061 to LOG-063, LOG-080 to LOG-095, ACs 14, 25 to 37 | hold, from code and tests read against the text |
| Entry facts against the app code | present, except `I own this deck` and `Set checklist`, which LOG-063 covers |
| Older entries | unchanged in `changelog.json`; no new class or attribute without features |
| V-009 (spec and API Contracts wording), V-010 (no statistics) | pass |

The run's head commit is `4d21e50d`: `7fc8a6f3` plus four files under `.github/` (the test-run workflow). No app, test or package file differs.

L-002: the unit log has `NG0912`, `NG0955` and `NG0956` warnings and no unhandled error. The new renderer tracks by index; none of the warnings names it. The build warns that `app.scss` is 1 byte over budget; this change does not touch that file.

L-007: MUST and SHOULD IDs of SPEC-012 with no test title: LOG-013, 030, 040, 042, 043, 051, 057, 058, 060, 063, 073. None was changed by H-1980 except LOG-063 (release conditions, process only).

## Failures
None.

## After this pass
Tests only, in the commit that adds this note: AC 26 (no rule under the last row) and AC 32 (a tap in the dialog) now have a check. SPEC-012 now says "13 lines".

Found with pictures of the real app: on phones Material stopped the dialog's content at 65vh, so an opened last row was cut off behind the button. Fixed in `2d84d253` (`styles.scss`; LOG-091, AC 37), with a check. GitHub run 51889883967 on `1ec076d3`: `whats-new-h1980` 24 of 24, types, lint and build pass.

After the merge of `dev` (`228bb5a2`) and board run 7 (`2bb518f8`), by reading: all 13 lines and both bullets of `0.0.10` match the merged app; `I own this deck` and `Set checklist` are in. The promo tick is still off (`promoTick`), and the text does not name it. LOG-063 still needs the deploy of H-1894. The whole browser set has not run on the merged code yet.

## Notes (not failures)
- **AC 26, last clause:** "no rule shows under the last row" has no assertion. The style (`.feature:not(:last-child)`) reads right, but no test would fail if it broke. LOG-029 is a SHOULD.
- **AC 32 in the dialog:** rows are opened with a mouse click there; a real tap is only tested on the page. The sheet's drag code cancels only a downward move, so a tap should reach the row.
- **LOG-063 and releases:** `0.0.10` is undated, so `check:changelog-release` fails on any release that carries this change. The release skill's `prep` step dates every `null` entry and does not mention LOG-063. `I own this deck` and `Set checklist` were also not on `origin/dev` when checked.
- SPEC-012 (RJ's words and Open question 26) says "13 sentences"; there are 13 lines, holding more sentences.
- The features list also has a rule above its first row; LOG-029 names only rules between rows.
