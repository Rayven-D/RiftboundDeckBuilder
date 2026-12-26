/**
 * H-2147 (sweep 2026-12-26, Friends 6): offline, a press on the tab of a page that was never opened says so. The page's code is
 * loaded on demand, so it can't open. Firebase is blocked, signed out.
 */
import { expect, test } from '@playwright/test';
import { STATIC_PAGE, blockFirebase, dismissNotice } from './fixtures';

for (const [width, height] of [
  [390, 844],
  [1440, 900],
] as const)
  test(`SYNC-081 / H-2147 (${width}): offline, Friends and Wishlist, never opened, say "You're offline." once per press and the page stays`, async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize({ width, height });
    await page.goto(STATIC_PAGE);
    await page.evaluate(() => localStorage.clear());
    await page.goto('/privacy');
    await expect(page.locator('app-account-menu')).toBeAttached();
    await page.waitForLoadState('networkidle');
    await dismissNotice(page);
    await context.setOffline(true);
    const notice = page.locator('mat-snack-bar-container');
    const nav = page.locator(width < 640 ? '.tab-bar' : '#app-sidebar');
    for (const name of ['Friends', 'Wishlist', 'Friends']) {
      await nav.getByRole('link', { name }).click();
      await expect(notice).toHaveCount(1);
      await expect(notice).toContainText("You're offline.");
      await expect(page).toHaveURL(/\/privacy$/);
      await notice.getByRole('button', { name: 'OK' }).click();
      await expect(notice).toHaveCount(0);
      await page.waitForTimeout(500);
      await expect(notice, 'one notice per press').toHaveCount(0);
    }
  });
