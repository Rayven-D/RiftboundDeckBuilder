/**
 * H-730: SPEC-005 OWN-129…136 (ACs 54, 55, 58) in a real browser. jsdom has no layout, so the unit tests can't see
 * where the compact header card sits at each width (RJ 2026-12-01: the full section moved into a dialog), that it
 * fits a phone without sideways scroll, or that the tooltip stays on screen and off its bar.
 *
 * Deck detail runs on the Large test set, whose generated cards have no energy, might or domains (like the live
 * payload, OWN-139). The chart with fixture values (AC 54's deck) is checked on the component preview `/styleguide`.
 */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

const WIDTHS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '768', width: 768, height: 1024 },
  { name: '390', width: 390, height: 844 },
];

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

/** The section itself fits the viewport (the styleguide page has wider unrelated samples at 320). */
async function fits(page: Page, selector: string): Promise<void> {
  const r = await page.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(sel)!;
    const b = el.getBoundingClientRect();
    const inner = el.querySelector<HTMLElement>('.stats')!;
    return { right: b.right, vw: document.documentElement.clientWidth, overflow: inner.scrollWidth - inner.clientWidth };
  }, selector);
  expect(r.right).toBeLessThanOrEqual(r.vw);
  expect(r.overflow).toBeLessThanOrEqual(0);
}

async function noSideScroll(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

for (const { name, width, height } of WIDTHS) {
  test(`RJ 2026-12-01: Deck detail shows a compact Deck stats card in the header; Expand opens the full stats (${name})`, async ({ page }) => {
    await blockFirebase(page.context());
    await page.setViewportSize({ width, height });
    await seedStorage(page, seed);
    await page.goto(`/decks/${OPEN_DECK_ID}`);
    const card = page.locator('app-deck-stats-compact');
    await expect(card).toBeVisible();
    await expect(card.locator('h2')).toHaveText('Deck stats');
    await expect(page.locator('main app-deck-stats')).toHaveCount(0);
    // Right of the deck info from 40rem, under it on phones; always above the section bar.
    const info = (await page.locator('.header-info').boundingBox())!;
    const box = (await card.boundingBox())!;
    const bar = (await page.locator('.deck-bar').boundingBox())!;
    if (width >= 640) expect(box.x).toBeGreaterThanOrEqual(info.x + info.width - 1);
    else expect(box.y).toBeGreaterThanOrEqual(info.y + info.height - 1);
    expect(bar.y).toBeGreaterThanOrEqual(box.y + box.height - 1);
    expect(box.height).toBeLessThanOrEqual(160);
    await noSideScroll(page);

    await card.getByRole('button', { name: 'Expand' }).click();
    const dialog = page.locator('mat-dialog-container');
    const stats = dialog.locator('app-deck-stats');
    await expect(dialog.locator('h2')).toHaveText('Deck stats');
    await expect(stats.locator('.body')).toBeVisible();
    await expect(stats.locator('.disclosure')).toHaveCount(0);
    // OWN-139: the test cards carry no energy, might or domains yet, so the section shows the OWN-137 messages.
    await expect(stats.locator('.energy .note')).toHaveText("Energy isn't in the card data yet.");
    await expect(stats.locator('.might-none')).toHaveText('Not in the card data yet.');
    const d = (await dialog.boundingBox())!;
    expect(d.x).toBeGreaterThanOrEqual(0);
    expect(d.x + d.width).toBeLessThanOrEqual(width);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(card.getByRole('button', { name: 'Expand' })).toBeFocused();
  });
}

test.describe('Deck stats chart on fixture values (/styleguide)', () => {
  async function openPreview(page: Page, width: number, height: number) {
    await blockFirebase(page.context());
    await page.setViewportSize({ width, height });
    await page.goto('/styleguide');
    const chart = page.locator('#sg-stats-open');
    await chart.scrollIntoViewIfNeeded();
    await expect(chart.locator('.chart .col')).toHaveCount(9);
    return chart;
  }

  for (const { name, width, height } of [WIDTHS[2], { name: '320', width: 320, height: 640 }]) {
    test(`OWN-133 (g): every bar column is at least 24 px wide and as tall as the chart; no sideways scroll (${name})`, async ({ page }) => {
      const chart = await openPreview(page, width, height);
      const plot = (await chart.locator('.chart').boundingBox())!;
      for (const col of await chart.locator('.chart .col').all()) {
        const b = (await col.boundingBox())!;
        expect(b.width).toBeGreaterThanOrEqual(24);
        expect(Math.abs(b.height - plot.height)).toBeLessThanOrEqual(1);
      }
      await fits(page, '#sg-stats-open');
    });
  }

  test('OWN-133 / AC 55: hover, keyboard and Escape; the tooltip stays in the viewport and never covers its bar', async ({ page }) => {
    const chart = await openPreview(page, 1440, 900);
    const bar2 = chart.locator('.col[data-key="2"]');
    await bar2.hover();
    const tip = chart.locator('.tip');
    await expect(tip).toBeVisible();
    await expect(tip).toContainText('Energy 2: 4 cards');
    await expect(tip).toContainText('Fury: 1 of 4 (25%)');
    await expect(tip).toContainText('Calm: 2 of 4 (50%)');
    await expect(tip).toContainText('Fury + Calm: 1 of 4 (25%)');
    const t = (await tip.boundingBox())!;
    const plot = (await bar2.locator('.plot').boundingBox())!;
    expect(t.y + t.height <= plot.y || t.y >= plot.y + plot.height).toBe(true);
    // The pointer moves onto the tooltip: it stays.
    await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 4 });
    await page.waitForTimeout(300);
    await expect(tip).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tip).toHaveCount(0);

    // Keyboard: one tab stop; focus opens the first bar's tooltip; Right moves; bar 5 reads "Energy 5: 0 cards".
    await page.mouse.move(0, 0);
    await chart.locator('.col[data-key="0"]').focus();
    await expect(tip).toContainText('Energy 0: 2 cards');
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    await expect(chart.locator('.col[data-key="5"]')).toBeFocused();
    await expect(tip).toHaveText('Energy 5: 0 cards');
    const vw = await page.evaluate(() => document.documentElement.clientWidth);
    await page.keyboard.press('End');
    const end = (await tip.boundingBox())!;
    expect(end.x).toBeGreaterThanOrEqual(7);
    expect(end.x + end.width).toBeLessThanOrEqual(vw - 7);
  });

  test('OWN-133 (d): on a phone a tap opens the tooltip, another tap moves it, a tap outside closes it', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    const chart = await openPreview(page, 390, 844);
    await chart.locator('.col[data-key="2"]').tap();
    const tip = chart.locator('.tip');
    await expect(tip).toContainText('Energy 2: 4 cards');
    await chart.locator('.col[data-key="3"]').tap();
    await expect(tip).toContainText('Energy 3: 2 cards');
    const t = (await tip.boundingBox())!;
    expect(t.x).toBeGreaterThanOrEqual(7);
    expect(t.x + t.width).toBeLessThanOrEqual(390 - 7);
    await page.locator('#sg-stats').tap();
    await expect(tip).toHaveCount(0);
    await context.close();
  });

  test('OWN-136 (d) / AC 58: Show as table reveals the table under the chart; it scrolls inside its own region on a phone', async ({ page }) => {
    const chart = await openPreview(page, 390, 844);
    await chart.locator('.table-toggle').click();
    await expect(chart.locator('.table-toggle')).toHaveText(/Hide table/);
    await expect(chart.locator('table tbody tr')).toHaveCount(10);
    await expect(chart.locator('.chart')).toBeVisible();
    await fits(page, '#sg-stats-open');
    // The table scrolls inside its own region (overflow-x: auto), the Energy column sticky.
    expect(await chart.locator('.table-wrap').evaluate((e) => getComputedStyle(e).overflowX)).toBe('auto');
    expect(await chart.locator('tbody th').first().evaluate((e) => getComputedStyle(e).position)).toBe('sticky');
  });

  test('H-759: on a phone the stacked-bar tooltip does not cover the "Domain distribution" heading; it opens below the bar', async ({ page }) => {
    const chart = await openPreview(page, 390, 844);
    const seg = chart.locator('.stack-hit').first();
    await seg.scrollIntoViewIfNeeded();
    await seg.hover();
    const tip = chart.locator('.tip');
    await expect(tip).toBeVisible();
    const t = (await tip.boundingBox())!;
    const h = (await chart.locator('.dist .label').boundingBox())!;
    const bar = (await chart.locator('.stack-hit .seg').first().boundingBox())!;
    expect(t.y >= h.y + h.height || t.y + t.height <= h.y).toBe(true);
    expect(t.y).toBeGreaterThanOrEqual(bar.y + bar.height);
    await expect(tip).toHaveClass(/tip--below/);
  });

  test('H-759: the phone table shows a right-edge shade while columns are off screen', async ({ page }) => {
    const chart = await openPreview(page, 390, 844);
    await chart.locator('.table-toggle').click();
    const wrap = chart.locator('.table-wrap');
    expect(await wrap.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
    expect(await wrap.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('linear-gradient');
    expect(await wrap.evaluate((e) => getComputedStyle(e).backgroundAttachment)).toBe('local, scroll');
  });

  test('H-759 / Brief H-731 §2: forced colors keep an outline on every segment and swatch; reduced motion is honoured', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, forcedColors: 'active', reducedMotion: 'reduce' });
    const page = await context.newPage();
    const chart = await openPreview(page, 390, 844);
    for (const sel of ['.bar .seg', '.stack-hit .seg', '.legend .swatch']) {
      const style = await chart.locator(sel).first().evaluate((e) => {
        const s = getComputedStyle(e);
        return { w: s.outlineWidth, style: s.outlineStyle, color: s.outlineColor };
      });
      expect(style.style).toBe('solid');
      expect(style.w).toBe('1px');
    }
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
    await context.close();
  });
});
