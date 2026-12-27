# UI sweep: how to test, what to check

Read by the `ui-tester` agent on every `/ui-sweep` run. Short on purpose: follow it as a checklist.

## 1. Sizes, themes, motion
| Pass | Size | Theme | Notes |
|---|---|---|---|
| Desktop | 1440 × 900 | the default theme | full element sweep |
| Phone | 390 × 844 | the default theme | full element sweep; phone layout (bottom tab bar, sheets, full-screen dialogs) |
| Other theme | 1440 and 390 | the other theme (account menu → Theme, or `browser_emulate_media` if it follows the system) | screenshot + probe per route, then only the elements whose colours change (states, chips, notices, focus rings) |
| Reduced motion | 390 | default | `browser_emulate_media` `reducedMotion: reduce`: open and close each dialog / sheet / list fade once; things must rest, not animate |
| `--full` only | 1024 × 768 and 768 × 1024 | default | screenshot + probe per route, then the elements that change layout at that breakpoint |

Screenshots: JPEG, file name `<area>-<route-slug>-<width>-<what>.jpg` in the folder the brief names.
Take one per route per size, plus one for every finding.

## 2. The page probe (run on every route, every size, after the page settles)
Paste into `browser_evaluate` as the function. It reports what a script can measure; you still
judge the rest by eye and by keyboard.

```js
() => {
  const vw = innerWidth, phone = vw < 600, out = {};
  const vis = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0; };
  const label = (el) => (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || el.getAttribute('placeholder') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
  out.horizontalOverflow = document.documentElement.scrollWidth > vw + 1 ? document.documentElement.scrollWidth - vw : 0;
  const inter = [...document.querySelectorAll('a[href],button,input,select,textarea,[role=button],[role=tab],[role=menuitem],[role=checkbox],[role=switch],[role=option],[tabindex]:not([tabindex="-1"])')].filter(vis);
  const min = phone ? 44 : 24;
  out.smallTargets = inter.filter((el) => { const r = el.getBoundingClientRect(); return r.width < min || r.height < min; })
    .map((el) => { const r = el.getBoundingClientRect(); return `${label(el)} ${Math.round(r.width)}x${Math.round(r.height)}`; }).slice(0, 20);
  const named = (el) => {
    if (el.getAttribute('aria-label') || el.getAttribute('title')) return true;
    const lb = el.getAttribute('aria-labelledby'); if (lb && lb.split(' ').some((id) => document.getElementById(id)?.textContent.trim())) return true;
    if (el.innerText?.trim() || el.querySelector('img[alt]:not([alt=""])')) return true;
    if (el.id && document.querySelector(`label[for="${el.id}"]`)) return true;
    return !!el.closest('label');
  };
  out.noName = inter.filter((el) => !named(el)).map((el) => el.outerHTML.slice(0, 90)).slice(0, 15);
  out.offRight = [...document.querySelectorAll('body *')].filter((el) => vis(el) && el.getBoundingClientRect().right > vw + 1 && getComputedStyle(el).position !== 'fixed')
    .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`).slice(0, 10);
  out.imgNoAlt = [...document.images].filter((i) => vis(i) && !i.hasAttribute('alt')).map((i) => i.src.slice(-50)).slice(0, 10);
  out.imgBroken = [...document.images].filter((i) => vis(i) && i.complete && i.naturalWidth === 0).map((i) => i.src.slice(-50)).slice(0, 10);
  out.clipped = [...document.querySelectorAll('body *')].filter((el) => { if (!vis(el) || !el.childNodes.length) return false;
      const s = getComputedStyle(el); return [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && el.scrollWidth > el.clientWidth + 1 && s.overflowX !== 'visible' && s.textOverflow !== 'ellipsis'; })
    .map(label).slice(0, 10);
  const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e);
      if (s.backgroundImage !== 'none') return null; const c = rgb(s.backgroundColor); if (c.length < 4 || c[3] > 0.9) return c; } return [255, 255, 255]; };
  out.lowContrast = [...document.querySelectorAll('body *')].filter((el) => vis(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
    .map((el) => { const s = getComputedStyle(el), bg = bgOf(el); if (!bg) return null;
      const fg = rgb(s.color), a = lum(fg), b = lum(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const large = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
      const disabled = el.closest('[disabled],[aria-disabled=true]');
      return !disabled && ratio < (large ? 3 : 4.5) ? `${label(el)} ${ratio.toFixed(2)}` : null; })
    .filter(Boolean).slice(0, 15);
  const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(vis).map((h) => +h.tagName[1]);
  out.headings = { h1: hs.filter((n) => n === 1).length, skips: hs.filter((n, i) => i && n > hs[i - 1] + 1).length };
  const ids = [...document.querySelectorAll('[id]')].map((e) => e.id); out.dupIds = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))].slice(0, 10);
  out.title = document.title; out.lang = document.documentElement.lang;
  return out;
}
```

A probe hit is a lead, not a finding: confirm it by eye (a 20 px icon inside a 44 px hit area is
fine; text over a card image needs a manual contrast check, the probe skips it). Text over images
and gradients: zoom the screenshot and judge.

## 3. The scenario matrix (apply every row that fits the element)
| Scenario | How |
|---|---|
| Default | as the page loads |
| Hover | `browser_hover` (desktop only); cursor, colour and tooltip |
| Keyboard focus | Tab to it from the previous element: focus ring visible (≥ 3:1 against its background), order follows the visual order, nothing focusable that is hidden |
| Activate | click, and also Enter / Space from the keyboard |
| Pressed / selected / current | toggles, tabs, chips, nav items show state by more than colour |
| Disabled | find the condition that disables it; disabled looks disabled and says why where the spec says so |
| Loading | slow it with `browser_run_code_unsafe` (`page.route('**/*', r => setTimeout(() => r.continue(), 1500))` on the relevant requests) or catch it on a cold load; skeletons hold the layout, no jump when content lands |
| Empty | an account or folder with nothing in it |
| Error / invalid input | wrong or blank input, too long input (username > 20, emoji), pasted junk in imports; the message names the problem and the fix |
| Offline / sync failure | `browser_run_code_unsafe` `page.context().setOffline(true)`, do the action, then back online; "Couldn't sync." and recovery as SPEC-010 says |
| Cancel / Escape / back | Escape closes dialogs and menus and returns focus to the opener; browser Back does what the user expects; unsaved-changes guard where the spec has one |
| Undo | every Undo notice the spec defines, inside and after its window |
| Long content | the longest card names, deck names and usernames the data has; 20-character usernames; many tags |
| Many items | the Large test set (5,000) for lists: smooth scroll, no pagination, place kept on return |
| Signed out | each route signed out: gate, sign-in prompt, what stays visible (SPEC-010) |
| Deep link / reload | load the route cold and reload mid-flow; the same state comes back |
| Phone specifics | bottom tab bar, sheets instead of popovers, full-screen dialogs, sticky bars not covering content, on-screen keyboard space (inputs near the bottom) |
| Notices over dialogs | a notice while a dialog is open never covers the dialog's controls (SYNC-161) |

Don't confirm destructive actions on account A except where the brief allows it (account
deletion is tested once, last, on the throwaway account C). Every other delete / remove is fine
on test data: the accounts are thrown away.

## 4. What to check
1. **Spec:** each requirement the Coverage section lists for the element: behaviour, exact strings
   (character for character, American spelling), counts and order. A difference is `spec-drift`
   (behaviour) or `strings` (text). A case the spec doesn't cover is `spec-gap`.
2. **Design Direction and briefs:** tokens (colours, spacing, radius, type scale), the accent used
   sparingly, card art as the centrepiece, ownership shown by text plus icon (never colour alone),
   motion from the tokens. A difference is `style`.
3. **Layout:** no horizontal scroll on the phone, nothing clipped or overlapping, sticky bars don't
   cover headings or the last row, alignment on a consistent grid, no layout shift on load. `layout`.
4. **Accessibility (WCAG 2.1 AA):** names, roles, contrast, focus, targets ≥ 44 px on the phone,
   keyboard-only completion of every flow, reduced motion. `a11y`.
5. **UX judgement:** would a first-time Riftbound player understand it; is the next step obvious;
   is feedback immediate; are errors recoverable; is it consistent with the same control elsewhere
   in the app; does it feel calm and deliberate rather than cluttered or generic. Say *why*, from
   the user's side. `ux`.
6. **Runtime:** console errors and warnings, failed requests, NG0xxx, unhandled rejections. `runtime`.
   A control that doesn't work at all is `broken`.

## 5. Severity
- **P1:** a task can't be finished, data is wrong or lost, content unreachable on one size, a
  WCAG A failure (keyboard trap, no name on a key control), horizontal scroll on the phone, an
  unhandled error, a spec *behaviour* the user would notice.
- **P2:** works but wrong: string drift, AA contrast or target size, confusing or missing feedback,
  clear inconsistency with the rest of the app, clipped text, a visible style drift.
- **P3:** polish: spacing a few px off, a smoother transition, a better word that the spec doesn't fix.

When a spec and good UX disagree, the spec wins for the finding's *Kind* (`spec-drift` only if the
build differs from the spec); file the UX concern as a `ux` finding that says "spec says X; users
will likely Y" so RJ can decide. Never mark your own preference as a spec requirement.
