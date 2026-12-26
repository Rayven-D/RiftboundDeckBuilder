/**
 * H-2159 (sweep 2026-12-26, Home 1): Back with the account menu open goes to the page before, as today, and the menu closes
 * instead of staying on top of it. Signed in locally, Firebase blocked.
 */
import { expect, test } from '@playwright/test';
import { blockFirebase, buildSeed, pressPauseOver, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

for (const [width, height] of [
  [390, 844],
  [1440, 900],
] as const)
  test(`SYNC-150 / H-2159 (${width}): What's new from the footer, the account menu, then Back: Home shows, the menu is closed and the focus is on the account button`, async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize({ width, height });
    await seedStorage(page, seed);
    await page.goto('/');
    const account = page.locator(width < 640 ? '.tab-account button.account-tab.signed-in' : 'button.account-trigger');
    await expect(account).toBeVisible({ timeout: 30_000 });
    // The blocked sync's notice comes at any time and can lie over the buttons.
    await page.addStyleTag({ content: 'mat-snack-bar-container { display: none !important; }' });
    await page.getByRole('navigation', { name: 'Footer' }).getByRole('link', { name: "What's new" }).click();
    await expect(page.locator('app-changelog-page h1')).toBeVisible();
    await pressPauseOver(page);

    const menu = page.locator('.account-menu-panel');
    await account.click();
    await expect(menu).toBeVisible();
    await page.goBack();
    await expect(page.locator('app-home-page')).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await expect(menu).toHaveCount(0);
    await expect(account).toBeFocused();

    // It opens again, and an item still opens its page.
    await pressPauseOver(page);
    await account.click();
    await menu.getByRole('menuitem', { name: 'Privacy notice' }).click();
    await expect(page.locator('app-privacy-page h1')).toBeVisible();
    await expect(menu).toHaveCount(0);
  });
