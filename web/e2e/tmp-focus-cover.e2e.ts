/**
 * TEMPORARY, H-2060: what covers a focused element in the guide's Main Deck, and by how many pixels? Copy into web/e2e/,
 * run with playwright.config.ts on 2d81c06a (dev), 384935b0 and the newest H-2060 commit, then delete. Never commit it.
 * It prints lines that start with COVER and never fails on a covered element. No emulators.
 *   script = the way guided-deck-h1829 does it: focus() on the last card, then on Next.
 *   keys   = the way a person does it: Tab from card 50 on, past the 60th, to the end of the list or 40 presses.
 * below / above = pixels of the element's height that are off or covered at its bottom / top (worst of three columns);
 * by = what lies there. A focused element that is free has 0 and 0.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, dismissNotice, seedStorage, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 744 1039"><rect width="744" height="1039" fill="#456"/></svg>';
let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

/** The focused element now. */
const measure = (page: Page) =>
  page.evaluate(() => {
    const e = document.activeElement as HTMLElement;
    const r = e.getBoundingClientRect();
    const name = (x: Element | null) => (x ? `${x.localName}${x.id ? '#' + x.id : ''}${[...x.classList].map((c) => '.' + c).join('')}` : 'off screen');
    const run = (from: number, step: 1 | -1) => {
      let worst = 0;
      let by = '';
      for (const part of [0.1, 0.5, 0.9]) {
        const x = r.left + r.width * part;
        let n = 0;
        let first = '';
        for (let y = from; y > r.top && y < r.bottom; y += step) {
          const hit = document.elementFromPoint(x, y);
          if (hit && e.contains(hit)) break;
          if (!first) {
            const bar = hit?.closest('app-tab-bar, .tab-bar, .site-header, .site-footer, nav.chain, app-page-fab, .end, li[data-result]');
            first = hit ? `${name(hit)} in ${name(bar ?? hit.parentElement)}` : 'off screen';
          }
          n++;
        }
        if (n > worst) [worst, by] = [n, first];
      }
      return { px: worst, by };
    };
    const below = run(r.bottom - 1, -1);
    const above = run(r.top + 1, 1);
    const card = e.closest('li[data-result]');
    const fab = document.querySelector('.page-fab');
    const f = fab?.getBoundingClientRect();
    return {
      what: `${name(e)}${card ? ` (card ${[...document.querySelectorAll('li[data-result]')].indexOf(card) + 1})` : ''}`,
      visibleFocus: e.matches(':focus-visible'),
      top: Math.round(r.top), bottom: Math.round(r.bottom), window: innerHeight,
      below: below.px, belowBy: below.by, above: above.px, aboveBy: above.by,
      underNext: !!f && fab !== e && r.left < f.right && f.left < r.right && r.top < f.bottom && f.top < r.bottom,
      cards: document.querySelectorAll('li[data-result]').length, scrollY: Math.round(scrollY),
    };
  });

for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900]]) {
  const open = async (page: Page) => {
    await blockFirebase(page.context());
    await page.context().route(/rgpub\.io/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
    await page.setViewportSize({ width, height });
    await seedStorage(page, seed);
    page.on('dialog', (d) => void d.accept());
    await page.goto('/decks/new');
    await expect(page.locator('#guide-heading')).toContainText('Legend');
    await dismissNotice(page);
    await page.locator('[data-result="ninetailed fox"] button.card').click();
    await page.locator('button[data-step="main"]').click();
    await expect(page.locator('#guide-heading')).toContainText('Main Deck');
    const mine = page.locator('button.mine');
    if ((await mine.getAttribute('aria-pressed')) === 'true') await mine.click();
    await expect(mine).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('li[data-result]')).toHaveCount(60);
  };

  test(`script ${width}`, async ({ page }) => {
    test.setTimeout(60_000);
    await open(page);
    await page.evaluate(() => scrollTo({ top: 900, behavior: 'instant' }));
    const last = await page.locator('[data-result]').last().getAttribute('data-result');
    for (const [what, b] of [['last card', page.locator(`[data-result="${last}"] button.card`)], ['next', page.locator('button.page-fab, button.forward')]] as const) {
      await b.focus();
      let before = '';
      for (let ms = 0; ms <= 2000; ms += 100) {
        const m = JSON.stringify(await measure(page));
        if (m !== before) console.log(`COVER script ${width} ${what} +${ms}ms ${m}`);
        before = m;
        await page.waitForTimeout(100);
      }
    }
  });

  test(`keys ${width}`, async ({ page }) => {
    test.setTimeout(90_000);
    await open(page);
    await page.locator('li[data-result]').nth(49).locator('button.card').focus();
    let bad = 0;
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(300);
      const m = await measure(page);
      if (m.what.startsWith('body')) break;
      if (m.below > 0 || m.above > 0 || m.underNext) {
        bad++;
        console.log(`COVER keys ${width} press ${i + 1} ${JSON.stringify(m)}`);
      }
      if (i === 39) console.log(`COVER keys ${width} last ${JSON.stringify(m)}`);
    }
    console.log(`COVER keys ${width} total covered: ${bad}`);
  });
}
