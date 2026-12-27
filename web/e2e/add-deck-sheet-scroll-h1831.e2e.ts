/**
 * H-1831 (SPEC-005 OWN-157 (b)): on a phone, closing the "Add deck" sheet must leave the Decks list where it was. The
 * floating button gets the focus back, and `html.has-fab`'s scroll padding covers that button, so the browser could
 * scroll the page. By Close, Escape, browser Back and the backdrop; from the middle and from near the end of the list.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, dismissNotice, scrollSettled, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ extraDecks: 24 });
});

test.use({ hasTouch: true });

const CLOSERS: Record<string, (page: Page) => Promise<unknown>> = {
  Close: (page) => page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).tap(),
  Escape: (page) => page.keyboard.press('Escape'),
  Back: (page) => page.goBack(),
  backdrop: (page) => page.touchscreen.tap(195, 60),
};

for (const [name, close] of Object.entries(CLOSERS)) {
  test(`OWN-157 (b) / H-1831 (390): the Decks list keeps its place when the Add deck sheet closes by ${name}`, async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize({ width: 390, height: 844 });
    await seedStorage(page, seed);
    await page.goto('/decks');
    await expect(page.locator('app-deck-tile')).toHaveCount(seed.decks.length);
    await dismissNotice(page);
    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    expect(max).toBeGreaterThan(1500);
    const button = page.locator('app-page-fab button');
    for (const from of [Math.round(max / 2), max - 40]) {
      await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), from);
      const before = await scrollSettled(page);
      expect(before).toBeGreaterThan(300);
      await button.tap();
      await expect(page.getByRole('dialog')).toContainText('Add deck');
      await page.waitForTimeout(400); // the sheet has slid in
      await close(page);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      const after = await scrollSettled(page);
      expect(Math.abs(after - before), `from ${before} to ${after}`).toBeLessThanOrEqual(1);
      await expect(button).toBeFocused();
    }
  });
}
