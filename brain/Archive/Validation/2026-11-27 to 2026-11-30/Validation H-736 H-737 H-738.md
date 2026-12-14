---
tags: [loop, validation]
updated: 2026-11-29
archived: true
archived_on: 2026-12-13
---
# Validation H-736 H-737 H-738

2026-11-29 · H-736 · PASS · firebase.preview.json vs firebase.json (and on `dev`); preview-deploy.spec.ts in the full run · none. No change needed: the H-064 `/api` rewrite regex `^/(|[^a].*|a|a[^p].*|ap|ap[^i].*|api[^/].*)$` is identical in `firebase.json:15` and `firebase.preview.json:14`, also in `git show dev:firebase.preview.json` (line 14). Closes as already fixed (commit 3d11623).

2026-11-29 · H-737 · PASS (with notes) · `web/src/tooling/brief-checks.spec.ts` (7 tests), `card-art.spec.ts` (3 new tests) · none blocking
- Tests are named by check number: H-698 checks 5, 6, 7, 8, 18, 19; H-733 checks 9, 10 (card-art.spec.ts), plus 14-17 and S15 (used by H-738).
- Checks 10 and 17 run real behaviour (pending/arriving classes, load/error events, reduced motion; `longJumpStart` values). The H-698 and the rest are source/stylesheet pattern matches (the file header says so: jsdom has no layout), so they guard against regressions in the CSS text, not against the rendered result.
- Notes: H-698 check 7 and 8 test only the Collection dialog (`card-dialog.scss`), not the deck dialog's headings, hairlines or chevron rows that the brief text also names (`brief-checks.spec.ts:72-100`). Check 16 passes on source text while the behaviour is broken (see H-738).

2026-11-29 · H-738 · FAIL · S12, S13, S15 pass in a real browser; S14 cold-load fade does not run
- S12 (375 and 1440): a sort change calls `animate()` once on `div.grid-host`, opacity 0 to 1, 120 ms, `--ease-out`; nothing under reduced motion. PASS.
- S13 (375 and 1440): "Show more" animates the description height 72 to full over 220 ms (`cubic-bezier(0.2,0.8,0.2,1)`); the top edge stays put (185 / 181 px); "Show less" returns to 72. Reduced motion: instant, no animation. PASS.
- S15 (375, 1440): the Runes section-bar link jumps instantly to about one screen short (first frame 5477 of target 6413 at 375; 2490 of 3519 at 1440), then scrolls smoothly; under reduced motion it lands in one frame. PASS.
- S14: `main` keeps its height (836 px at 1440, 756 at 375 - the footer sits just below the fold at 901 / 813 px and never jumps; no mid-screen footer). PASS for the min-height half. FAIL for the fade: on a cold load of `/tournaments` the routed page's computed `animation-name` is `none`, no `fade-in` animationstart/animationend fires, and `main` keeps class `cold` indefinitely. Cause: `app.scss:156` `&.cold > router-outlet + *:not(app-home-page)` is in an emulated-encapsulation component style, so it needs the component's `_ngcontent` attribute on `*`, which the routed component's host element does not have (no `::ng-deep`). Unit check 16 does not see this because it only matches the source text (`brief-checks.spec.ts:~140`). Side effect: `.cold` min-height stays on the first page until the next navigation.

Full run (web): `npm run lint` clean; `npm run build` OK; `npm test` 111 files, 1693 tests passed (no `dialog-history.spec.ts` flake this run).

Proposed follow-ups (builder): (1) make the S14 first-page fade actually match (for example `::ng-deep` or a rule in `styles.scss`, or animate a wrapper) and clear `cold` by timer or when the first page has rendered; (2) add a real-browser e2e for S14 (animation-name not `none` on the first child) and for S12, S13, S15; (3) extend H-698 checks 7 and 8 tests to the deck dialog.

## Re-check (attempt 2)

2026-11-29 · H-738 · PASS · S14 fade: `web/e2e/cold-load.e2e.ts` 4/4 pass (`E2E_PORT=4399 npm run e2e`): cold load of /tournaments starts `fade-in` on the routed element and `cold` clears; computed animation-name is `fade-in` while `cold` is set; reduced motion: no animation and `cold` clears; Home has no fade and `cold` clears. `npm test` 111 files, 1695 tests green; lint clean. H-737 note on H-698 checks 7 and 8 (deck dialog) addressed in `brief-checks.spec.ts`. Server started by Playwright stopped itself.
