/**
 * H-1830: a Back or Forward during a page change's fade makes the browser skip that fade, which Angular's dev build logs
 * as "AbortError: Transition was skipped". The pages still change; tests leave out exactly that line (console-errors.ts).
 */
import { expect, test } from '@playwright/test';
import { REFUSED, watchErrors } from './console-errors';
import { blockFirebase, seedStorage } from './fixtures';
import { buildRealSeed } from './real-cards';

test('H-1830 (390): quick Back and Forward end on the right page with no other error; any other error still counts', async ({ page }) => {
  const errors = watchErrors(page, REFUSED);
  await blockFirebase(page.context());
  await page.setViewportSize({ width: 390, height: 844 });
  await seedStorage(page, await buildRealSeed());
  await page.goto('/decks');
  await expect(page.locator('app-deck-tile').first()).toBeVisible();
  const link = (name: string) => page.getByRole('link', { name, exact: true }).filter({ visible: true }).first();
  await link('Collection').click();
  await expect(page).toHaveURL(/\/collection/);
  for (let i = 0; i < 4; i++) {
    await page.evaluate(async () => {
      history.back();
      await new Promise((r) => setTimeout(r, 60)); // inside the fade
      history.forward();
      await new Promise((r) => setTimeout(r, 60));
    });
  }
  await expect(page).toHaveURL(/\/collection/);
  await expect(page.locator('app-deck-tile')).toHaveCount(0);
  await page.waitForTimeout(500); // the last fade ends
  expect(errors).toEqual([]);

  await page.evaluate(() => {
    console.error('AbortError: Transition was skipped'); // the one line left out, in both its forms
    console.error('AbortError: Transition was skipped. New ViewTransition started');
    console.error('AbortError: Transition was skipped. Document hidden');
    console.error('AbortError: The user aborted a request.');
    console.error('Transition was skipped by us');
  });
  await expect.poll(() => errors).toEqual(['AbortError: Transition was skipped. Document hidden', 'AbortError: The user aborted a request.', 'Transition was skipped by us']);
});
