---
tags: [loop, validation]
updated: 2026-12-01
---
# Validator Lessons

Read by the **validator** before every check (via the `/validate` skill). Each lesson is a
check to add, learned from [[Validator Ledger]]. Lessons never replace [[Validation Checks]].
Rules for adding, retiring and proposing: `.claude/skills/validate/SKILL.md` Step 4.

## Active
- **L-001** · scope: any spec or brain change · Check that every spec whose version the diff bumps has its new version in [[Spec Index]] and in the Depends-on pins of specs and board rows that cite it. · added 2026-12-01 · evidence: H-725, H-742 · hits 1 · last-hit 2026-12-01
- **L-002** · scope: any change under `web/src/app/` · After the unit run, scan its output for `NG0` codes and unhandled errors; a green exit code is not enough. · added 2026-12-01 · evidence: H-721 (NG0205) · hits 1 · last-hit 2026-12-01
- **L-003** · scope: items with a spec AC list · For each AC in the Accept column, find a test whose title names it; when an AC and its requirement text disagree, report it as a NOTE and check a `spec-writer` row exists. · added 2026-12-01 · evidence: H-723 (AC 4 vs COPY-021), H-722 (AC 19) · hits 1 · last-hit 2026-12-01
- **L-004** · scope: any spec change · Check the pin to every other spec the changed spec cites (e.g. Test Data cites SPEC-015 0.1.3, now 0.2) against that spec's current version, and report a lag as a NOTE. · added 2026-12-01 · evidence: H-754 (MISSED) · hits 0
- **L-005** · scope: research or service notes citing web pages · For every claim that a source page shows no date or version, fetch the page and grep for "Last updated"; compare any stated date to the page. · added 2026-12-01 · evidence: H-732 (try 1) · hits 0

## Retired
(none yet)
