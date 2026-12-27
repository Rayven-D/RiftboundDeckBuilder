---
tags: [archive, changelog]
archived: true
archived_on: 2026-12-24
reason: spec changelog
superseded_by: "[[Changelog]]"
---
# Changelog changelog

Moved out of [[Changelog]]. Newest first.

## Moved 2026-12-25 (with 0.4.0)
- 0.2.1 (2026-12-14, ID fix only): the 0.1.10 requirement "What `0.0.6` leaves out" is now LOG-073; LOG-060 was already the sign-in release rule (RJ, chat, 2026-12-14: "Keep both"). AC 13 and the 0.1.10 line below follow.

## Moved 2026-12-25 (with 0.3.1)
- 0.2.0 (H-1420, 2026-12-13; copy and layout, so a minor bump; RJ, chat, 2026-12-13, verbatim: "Bugs + all copy as proposed"): LOG-020 and LOG-070 meta line is the date only, no version and no `·` (*default, proposed*, operator's call); LOG-023 intro line removed; LOG-072 rule at 390; ACs 1, 3, 4, 6, 11, 12 follow; Open question 6 (open for RJ, the operator's default applied). The LOG-020 and LOG-023 Source cells carry the same labels (H-1434). Labels (H-1435, no new bump): LOG-072's rule at 390, changelog page only, is *default, proposed* (operator, H-1420), new Open question 7; the Summary and Open question 6 say H13 offered "`0.0.5 · December 13, 2026`, or date only" and the operator took date only. Entries of released versions are not rewritten (H-1430). Pin [[Accounts and Sync]] 0.38.1 (0.37.0 on the H-1420 branch). Merged after dev's 0.1.10: AC 13 (entry `0.0.6`) follows the date-only meta line. Builder: H-1420.

## Moved 2026-12-24
### Changelog entries
- 0.1.10 (2026-12-13, text only): LOG-059 pins the `0.0.6` entry (RJ 2026-12-13, "Add as proposed"), LOG-073 (LOG-060 until 0.2.1) what it leaves out; AC 13.
- 0.1.9 (2026-12-13, text only): the `0.0.5` release date is 2026-12-13 (held a day for scanner fixes) in LOG-057 and AC 12; nothing else changed.
- 0.1.8 (2026-12-12, text only): LOG-057 pins the `0.0.5` entry, LOG-058 what it leaves out; AC 12; Open question 5.
- 0.1.7 (H-1211, 2026-12-11, text only; RJ, chat, 2026-12-11, verbatim: "yeah i hate it. i want to remove it" and "Go with idea B (layout does the separating) i like those chips too"): LOG-002 and AC 1 tab title `What's new · Rift Builder` becomes `What's new | Rift Builder` (the `|` is *default, proposed*; [[Brief No Middle Dot]] B1). Nothing else changed. Builder row H-1212.
- 0.1.6 (H-1180, 2026-12-10, text only, no requirement changed; RJ, chat, 2026-12-10, verbatim: "Ok I approve all"): LOG-055 and LOG-056 and AC 11 now read "RJ approved 2026-12-10"; Open question 4 closed; release date 2026-12-10 recorded (LOG-042). Pin SPEC-010 0.32.1. Builder: none new.
- 0.1.5 (H-1180, 2026-12-10, text only; was *default, proposed*, approved in 0.1.6): LOG-055 pins the `0.0.4` entry (title and five bullets, `"date": null`) and LOG-056 what it leaves out; AC 11; Open question 4. Pin SPEC-010 0.32 (was 0.29.2 in the last pin-only line; the SYNC ids this spec cites, SYNC-009, SYNC-012, SYNC-100, SYNC-104, SYNC-151, SYNC-158, are unchanged by 0.30 to 0.32 except SYNC-104 (e), which gains Riot's footer line: LOG-010 says only where the links sit, which is unchanged). Builder: H-1180's builder row (the `changelog.json` entry).
- Pin-only fix 2026-12-09 (H-1084; no version bump, no requirement change): pin SPEC-010 0.29.2 (was 0.28.3). 0.29 (SYNC-161 (h), SYNC-162 (c), ACs 89 and 111 to 113), 0.29.1 (its own pin) and 0.29.2 (Open question 26) touch no id this spec cites.
- Pin-only fix 2026-12-06 (H-937; no version bump, no requirement change): pin SPEC-010 0.28.3 (was 0.27). The changes since 0.27 (0.28 trade sync, 0.28.1 privacy approval, 0.28.2 nav icon, 0.28.3 SYNC-161) touch no id this spec cites (SYNC-151, SYNC-158, SYNC-104). The Spec Index row already said 0.28.3.
- 0.1.4 (H-829 / H-843, 2026-12-04, patch, text only; follows [[Accounts and Sync]] 0.27 and [[Friends and Visibility]] 0.2, RJ-approved H-830 brief §11.21): LOG-011 and AC 3 note that the phone account menu has **Friends** in its own group and 4 dividers; above 40rem the menu and its 3 dividers are unchanged; What's new keeps its place. Pin SPEC-010 0.27 (was 0.26). No requirement added or removed; no builder item.
- 0.1 (2026-11-25, H-201): draft from RJ's request; route `/changelog`, "What's new" links, JSON data file, `0.0.X` rule, null-date placeholder with a release-time check, first entry `0.0.1`. Build item: H-202.
- 0.1.3 (Redesign B, 2026-12-04, patch, text only; follows [[Accounts and Sync]] 0.26; RJ's words 2026-12-04: "let's move the sign in on the desktop to the bottom of the left nav drawer, as well as the toggle for light/dark mode"): LOG-011's **account menu** is the same menu, now opened from the account control at the **foot of the left sidebar** above 40rem (SYNC-165; the trigger is no longer in the header) and from the fifth phone tab at 40rem and below (unchanged); the menu opens upward from the trigger on desktop. The item, its place after Privacy notice, the three dividers and its offline and deletion behaviour are unchanged. LOG-012 says "main navigation" for the desktop sidebar instead of "main tabs". The footer links (LOG-010) are unchanged. Pin SPEC-010 0.26. No requirement added or removed; no builder item.
- 0.1.2 (2026-11-25, H-244, patch, text only): follows [[Accounts and Sync]] 0.17.0 (RJ 2026-11-25: theme toggle moves to the header, no Theme in the menu or footer). LOG-010 and AC 2 (footer row has the legal line, no theme switch), LOG-013 and AC 3 (menu without Theme). Pin SPEC-010 0.17.0 (0.17.1, H-248, rewords the boundary only: LOG-010 and AC 2 now say "above 40rem"; no version bump). No requirement is added or removed; the `What's new` links are unchanged.
- 0.1.1 (2026-11-25, H-220, patch, text only): LOG-024 now names the run-time skip check exactly as built and accepted in H-202 (LOG-031 field rules, LOG-022 limits, hash guard on titles and bullets, a bare 7+ digit run counts as a hash), so it agrees with AC 5 (which gains the other skip cases); LOG-053 records the release-script messages for invalid JSON and not-an-array; LOG-071 notes the shared 65ch column with `/privacy`; Impacts marked applied (SPEC-010 0.16.1). No requirement is added or removed.

