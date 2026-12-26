// Briefs H-698 (card dialog bottom sheet) and H-733 (motion) acceptance checks that are about styles and wiring, not
// behaviour jsdom can run: the unit-test builder loads no global styles and jsdom has no media queries or layout, so,
// like notice-position.spec.ts, these check the stylesheet and component source. Tests are named by the brief's check
// number. Checks that need a real browser (measured pixels, drag, Back) stay with the validator.
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { longJumpStart } from '../app/shared/motion';

const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const flat = (s: string) => strip(s).replace(/\s+/g, ' ');

const styles = read('styles.scss');
const sheetChrome = read('app/shared/card-sheet/_card-sheet.scss');
const sheetTs = read('app/shared/card-sheet/card-sheet.ts');
const collDialog = read('app/shared/collection/card-dialog.scss');
const deckContent = read('app/shared/deck-detail/deck-card-content.ts');
const deckDialog = read('app/shared/deck-detail/deck-card-dialog.scss');

/** The bodies of every `@media (max-width: 40rem)` block (or `@media #{$phone}` in the shared mixin) of `scss`, joined. */
function phoneBlock(scss: string): string {
  const s = strip(scss);
  const re = /@media (?:\(max-width: 40rem\)|#\{\$phone\})\s*\{/g;
  let out = '';
  for (let m = re.exec(s); m; m = re.exec(s)) {
    const open = m.index + m[0].length - 1;
    let depth = 0;
    for (let j = open; j < s.length; j++) {
      if (s[j] === '{') depth++;
      if (s[j] === '}' && --depth === 0) {
        out += s.slice(open + 1, j) + ' ';
        break;
      }
    }
  }
  expect(out).not.toBe('');
  return out;
}

describe('Brief H-698 checks (card dialog sheet, phones)', () => {
  it('H-698 check 5: the sheet is sized below the top safe-area inset, so the title row clears a notch', () => {
    // OWN-163 (H-1300): the formula lives in the one --sheet-height token, which the sheet uses.
    expect(sheetTs).toContain("SHEET_HEIGHT = 'var(--sheet-height)'");
    expect(flat(styles)).toContain('--sheet-height: calc(100dvh - env(safe-area-inset-top) - var(--space-3));');
    expect(read('index.html')).toContain('viewport-fit=cover');
  });

  it('H-698 check 6: the last line clears the bottom inset by --space-6 (Collection); the deck step bar pads for it', () => {
    expect(flat(sheetChrome)).toContain(
      'padding: var(--space-2) var(--space-4) calc(var(--space-6) + env(safe-area-inset-bottom))',
    );
    expect(flat(deckDialog)).toMatch(/\.step-bar \{[^}]*padding: 0 var\(--space-2\) env\(safe-area-inset-bottom\)/);
    // The deck sheet's body ends above the bar: the bar is a flex sibling, not overlaid.
    expect(flat(deckDialog)).not.toMatch(/\.step-bar \{[^}]*position: (fixed|absolute)/);
  });

  it('H-698 check 7: headings 14 px / 600 / muted; later sections start with a hairline; lead 16 px / 600; art min(60vw, 15rem)', () => {
    const h3 = flat(collDialog).match(/(?:^| )h3 \{([^}]*)\}/)?.[1] ?? '';
    expect(h3).toContain('font-size: var(--font-size-sm)');
    expect(h3).toContain('font-weight: 600');
    expect(h3).toContain('color: var(--color-text-muted)');
    expect(styles).toMatch(/--font-size-sm:\s*0?\.875rem/);
    expect(flat(collDialog)).toMatch(/\.printing \{[^}]*font-weight: 600/);
    expect(flat(collDialog)).toMatch(/\.printing \{.{0,160}@media \(max-width: 40rem\) \{ font-size: var\(--font-size-md\)/);
    expect(styles).toMatch(/--font-size-md:\s*1rem/);
    expect(flat(phoneBlock(collDialog))).toMatch(
      /\.info > section\.section \{[^}]*padding-top: var\(--space-4\); border-top: 1px solid var\(--color-border\)/,
    );
    expect(flat(collDialog)).toContain('width: min(60vw, 15rem)');
  });

  it('H-698 check 7 (deck dialog): headings 14 px / 600 / muted; hairline per section; lead 16 px / 600; art min(60vw, 15rem)', () => {
    const phone = flat(phoneBlock(deckContent));
    expect(flat(deckContent)).toMatch(/ h3 \{[^}]*font-weight: 600; letter-spacing: 0; color: var\(--color-text-muted\)/);
    expect(phone).toMatch(/ h3 \{[^}]*font-size: var\(--font-size-sm\)/);
    expect(flat(deckContent)).toMatch(/\.lead \{ font-size: var\(--font-size-md\); font-weight: 600/);
    expect(phone).toMatch(/\.info > section\.section \{[^}]*padding-top: var\(--space-4\); border-top: 1px solid var\(--color-border\)/);
    expect(phone).toMatch(/\.art-frame \{ width: min\(60vw, 15rem\)/);
  });

  it('H-698 check 8: list rows are >= 44 px with hairlines, links are not underlined and fill the row', () => {
    const phone = flat(phoneBlock(collDialog));
    expect(phone).toMatch(/\.printings li \+ li \{ border-top: 1px solid var\(--color-border\)/);
    expect(phone).toMatch(/\.link \{ width: 100%; &:hover \{ text-decoration: none/);
    expect(phone).toMatch(/\.rows li \{ min-height: 44px/);
    expect(flat(collDialog)).toMatch(/\.printings li \{[^}]*@media \(pointer: coarse\), \(max-width: 40rem\) \{ min-height: 44px/);
    expect(flat(collDialog)).toMatch(/\.rows li \{[^}]*& \+ li \{ border-top: 1px solid var\(--color-border\)/);
  });

  it('H-698 check 8 (deck dialog): rows >= 44 px with hairlines, not underlined, whole row tappable, chevron on link rows', () => {
    const phone = flat(phoneBlock(deckContent));
    expect(phone).toMatch(/\.lines li \{ display: flex; align-items: center; min-height: 44px/);
    expect(phone).toMatch(/\.lines li \+ li, \.links li \+ li \{ border-top: 1px solid var\(--color-border\)/);
    expect(phone).toMatch(/\.links a \{ flex: 1;[^}]*text-decoration: none/);
    expect(phone).toMatch(/\.chev \{ display: inline-block/);
    expect(deckContent).toContain('class="chev"');
  });

  it('H-698 check 18: the body scrolls on its own and keeps its overscroll inside (contain; none while a drag moves the sheet)', () => {
    const phone = flat(phoneBlock(sheetChrome));
    expect(phone).toMatch(/\.sheet-body \{[^}]*overflow-y: auto; overscroll-behavior: contain/);
    expect(phone).toContain('overscroll-behavior-y: none');
  });

  it('H-698 check 19: a notice raised while the sheet is open shows above it (no z-index on the sheet; notices are later overlays)', () => {
    const s = strip(styles);
    for (const sel of ['\\.card-sheet-panel', '\\.card-sheet-backdrop']) {
      const rule = s.match(new RegExp(`${sel} \\{([^}]*)\\}`))?.[1] ?? '';
      expect(rule).not.toMatch(/z-index/);
    }
    // The sheet's own chrome never sets a z-index either, so the notice's overlay pane (opened later) stacks on top.
    expect(sheetChrome).not.toMatch(/z-index/);
    expect(s).toMatch(/\.cdk-overlay-pane:has\(> \.mat-mdc-snack-bar-container\) \{\s*pointer-events: none/);
  });
});

describe('Brief H-733 checks (motion)', () => {
  it('H-733 check 9: notices enter 8 px down over --dur-med / --ease-enter and leave in --dur-fast; swipe timings are tokens', () => {
    const s = flat(styles);
    expect(s).toContain('--move-enter: 8px');
    expect(s).toMatch(/\.mat-snack-bar-container-enter \{ animation: notice-in var\(--dur-med\) var\(--ease-enter\) both/);
    expect(s).toMatch(/\.mat-snack-bar-container-exit \{ animation: notice-out var\(--dur-fast\) var\(--ease-out\) both/);
    // H-1902: one class more than Material's own rules, which are added later (e2e/notice-dialog.e2e.ts sees them play).
    for (const state of ['enter', 'exit']) expect(s).toContain(`.mat-mdc-snack-bar-container.mat-snack-bar-container-animations-enabled.mat-snack-bar-container-${state} {`);
    expect(s).toMatch(/@keyframes notice-in \{ from \{ opacity: 0; transform: translateY\(calc\(-1 \* var\(--move-enter\)\)\)/);
    expect(s).toContain('--dur-fast: 120ms');
    expect(s).toContain('--dur-med: 220ms');
    const swipe = read('app/shared/notice/notice-snack-bar.ts');
    expect(swipe).toContain("'--dur-fast'");
    expect(swipe).not.toMatch(/SLIDE_MS|ease-in/);
  });

  it('H-733 check 14: the Collection grid fades in on a sort change over --dur-fast / --ease-out, nothing per row', () => {
    const page = read('app/pages/collection/collection-page.ts');
    expect(page).toMatch(/playEnter\(this\.gridHost\(\)\?\.nativeElement, \{ dur: '--dur-fast', ease: '--ease-out' \}\)/);
    expect(page.indexOf('playEnter(this.gridHost()')).toBeGreaterThan(page.indexOf('protected setSort'));
    // Typing does not fade, and no animation is set on rows or tiles.
    expect(page.slice(page.indexOf('onSearchInput'), page.indexOf('clearSearch'))).not.toContain('playEnter');
    expect(flat(read('app/pages/collection/collection-page.scss'))).not.toMatch(/animation:/);
  });

  it('H-733 check 15: disclosures animate their height over --dur-med / --ease-out (Top 8 details, notes, phone name)', () => {
    const top8 = flat(read('app/pages/home/top-eight-panel.scss'));
    expect(top8).toContain('interpolate-size: allow-keywords');
    expect(top8).toContain('block-size var(--dur-med) var(--ease-out)');
    const motion = read('app/shared/motion.ts');
    expect(motion).toContain('export function playHeight');
    expect(motion).toMatch(/--dur-med/);
    const detail = read('app/pages/deck-detail/deck-detail.ts');
    expect(detail).toMatch(/playHeight\(this\.desc\(\)\?\.nativeElement, from\)/);
    expect(detail).toMatch(/playHeight\(this\.nameText\(\)\?\.nativeElement, from\)/);
  });

  it('H-733 check 16: the first page fades in once; <main> keeps a screen of height while it loads; Home is excluded', () => {
    const app = flat(read('app/app.scss'));
    expect(app).toMatch(/&\.cold \{ min-height: calc\(100svh - var\(--header-height\)\)/);
    // The fade is a global rule (the routed host is outside the app component's encapsulated styles); e2e/cold-load.e2e.ts
    // proves it runs in a browser.
    const rule = flat(styles).match(/\.site-main\.cold > router-outlet \+ \*:not\(app-home-page\) \{([^}]*)\}/)?.[1] ?? '';
    expect(rule).toContain('animation: fade-in var(--dur-med) var(--ease-enter) both');
    expect(rule).not.toMatch(/translate|transform/);
    const html = read('app/app.html');
    expect(html).toContain('[class.cold]="cold()"');
    expect(html).toContain('(animationend)="cold.set(false)"');
    expect(read('app/app.ts')).toContain('skip(1)');
  });

  it('H-733 check 17: a target more than 1.5 screens away is reached by an instant jump to one screen short, then smooth', () => {
    // Down: 5000 px away on an 800 px screen -> jump to target - 800. Up: to target + 800.
    expect(longJumpStart(0, 5000, 800)).toBe(4200);
    expect(longJumpStart(5000, 0, 800)).toBe(800);
    // Exactly 1.5 screens, and anything shorter, scroll smoothly all the way.
    expect(longJumpStart(0, 1200, 800)).toBeNull();
    expect(longJumpStart(300, 900, 800)).toBeNull();
    expect(longJumpStart(0, 1201, 800)).toBe(401);
    expect(longJumpStart(0, 5000, 0)).toBeNull();
    const detail = read('app/shared/deck-detail/deck-body.ts');
    expect(detail).toContain('longJumpStart(this.scrollY(), top, win.innerHeight)');
    expect(detail).toContain("if (pre !== null && !reduce) win.scrollTo({ top: pre, behavior: 'instant' })");
  });

  it('H-733 S15: the art zoom returns over --dur-med; only the zoom-in takes --dur-slow', () => {
    const s = flat(styles);
    expect(s).toMatch(/\.legend-art \{ transition: transform var\(--dur-med\) var\(--ease-out\)/);
    expect(s).toMatch(/\.zoom-art:hover \{[^}]*transition-duration: var\(--dur-slow\)/);
  });
});
