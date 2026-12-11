/**
 * H-1187 / SYNC-104 (e) AC 116, AC 118: the full Riot paragraphs show on Home only; every other page shows the short
 * link, which lands on "Who we are" in view under the header.
 */
import { expect, test } from '@playwright/test';
import { blockFirebase } from './fixtures';

for (const vp of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test.describe(`AC 118 footer short Riot line at ${vp.width}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(vp);
      await blockFirebase(page.context());
    });

    test('AC 116 Home shows both full paragraphs and no short link', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('footer .legal')).toHaveCount(2);
      await expect(page.locator('footer .legal-short')).toHaveCount(0);
    });

    test('AC 118 /decks shows only the short link, 44px tall, no horizontal scroll; following it scrolls Who we are into view', async ({
      page,
    }) => {
      await page.goto('/decks');
      const link = page.locator('footer a.legal-short');
      await expect(link).toHaveText('Not endorsed by Riot Games.');
      await expect(link).toHaveAttribute('href', '/privacy#who-we-are');
      await expect(page.locator('footer .legal')).toHaveCount(1);
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await link.click();
      await expect(page).toHaveURL(/\/privacy#who-we-are$/);
      const h = page.locator('#who-we-are');
      await expect(h).toHaveText('Who we are');
      await expect(async () => {
        const box = (await h.boundingBox())!;
        const header = (await page.locator('header.site-header').boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(header.y + header.height);
        expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
      }).toPass();
    });
  });
}
