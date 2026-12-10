/**
 * SYNC-087 / AC 114 / H-1081 (RJ 2026-12-09, Accept): the "Your wishlist already has every missing card ..." notice stays on
 * Deck detail until OK, and closes when the user goes to Wishlist, so it never covers Wishlist's H1 and Add cards.
 * Run at 390 and 1440. Local seed, Firebase blocked.
 */
import { expect, test } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage } from './fixtures';

for (const width of [390, 1440]) {
  test(`SYNC-087 / AC 114 / H-1081 at ${width}: the nothing-to-add notice closes on leaving Deck detail`, async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize({ width, height: 900 });
    await seedStorage(page, await buildSeed());
    await page.goto(`/decks/${OPEN_DECK_ID}`);
    if (width >= 1024) await page.getByRole('tab', { name: 'Missing' }).click(); // Missing is a tab beside the card
    else {
      await page.locator('[data-test="missing-toggle"]').click(); // collapsed on open (OWN-161)
      await page.waitForTimeout(400);
    }
    const add = page.getByRole('button', { name: 'Add missing cards to wishlist' });
    await add.click();
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    await add.click(); // everything is on the wishlist now: the info notice replaces the Undo one
    const notice = page.locator('mat-snack-bar-container', { hasText: 'already has every missing card' });
    await expect(notice).toBeVisible();
    // Staying on the page keeps it until OK (a query change too: see the unit tests).
    // The app's own router (a full load would drop it anyway): the nav link, or the phone's nav.
    await page.getByRole('link', { name: 'Wishlist', exact: true }).first().click();
    await expect(page).toHaveURL(/\/wishlist$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Wishlist' })).toBeVisible();
    await expect(notice).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Add cards/ }).first()).toBeVisible();
  });
}
