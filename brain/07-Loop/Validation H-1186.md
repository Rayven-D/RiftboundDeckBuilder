# Validation H-1186

2026-12-10 · H-1186 · FAIL · docs checks (spec text only), L-001 pin script (specs, Spec Index, all board rows incl. todo/blocked), L-019 paren script, L-011, L-014, anchor check · 1 failure

Checks
- Accept: SYNC-104 (e), SYNC-103 item 22, ACs 69/116/118, Open question 30, HOME-005 and AC 13 present; RJ's verbatim "Middle ground" quoted; builder row H-1187 exists. PASS.
- L-001: SPEC-010 0.34 and SPEC-017 0.1.5 in Spec Index; every live Depends-on/pins line (wrapped lines joined) cites 0.34 (SPEC-010) / no stale SPEC-017 pin. Older versions found are history prose only (Wishlist, Physical Copies, board rows H-132/H-1130). PASS.
- L-019: Depends-on/pins lines edited by the diff are balanced. PASS.
- Anchor plan: `## Who we are` is the first heading of web/src/app/core/privacy/privacy-notice.md and holds both full paragraphs verbatim (script match). Route `privacy` exists in app.routes.ts; no `anchorScrolling` yet (spec assigns it to builder H-1187). `id="who-we-are"` is not yet in code (expected). PASS for spec.
- L-014: Home Page 0.1.5 follows SPEC-010; Privacy Notice Draft is unchanged, as stated. PASS.
- L-011: FAIL. AC 118, the 0.34 changelog entry and HOME-005's source cell call the short line RJ's words; his words were "Middle ground", the line was the orchestrator's proposal within that option. Open question 30 does not list the line wording. Row H-1188.
