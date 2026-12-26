/**
 * H-2154 (SPEC-005 OWN-113, SPEC-007 COLL-136, SPEC-016 WISH-034): in the card details, Previous card and Next card at an end
 * are switched off under their own focus; the focus goes to the other button of the pair. The step bar at 390 and the head at
 * 768, with a click and with Enter. The Large test set (signed in locally, Firebase blocked).
 */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ wishlist: 3 });
});

const button = (page: Page, name: string) => page.locator(`mat-dialog-container button[aria-label="${name}"]:visible`);

/** Steps by key until `name` is off: the details are at that end. The keys never move the focus. */
async function goToEnd(page: Page, name: string, key: string): Promise<void> {
  await expect(async () => {
    await page.keyboard.press(key);
    await expect(button(page, name)).toBeDisabled({ timeout: 100 });
  }).toPass({ timeout: 20_000, intervals: [0] });
}

for (const width of [390, 768])
  for (const [where, path, tile, ends] of [
    ['Wishlist', '/wishlist', 'app-wishlist-tile button.tile', 2],
    ['deck', `/decks/${OPEN_DECK_ID}`, '[data-card]', 2],
    ['Collection', '/collection', '[data-entry]', 1], // the last of its thousands of tiles is a unit test
  ] as const)
    test(`OWN-113, COLL-136, WISH-034 / H-2154 (${width}) ${where}: a click or Enter that reaches the end moves the focus to the other step button`, async ({ page, context }) => {
      await blockFirebase(context);
      await page.setViewportSize({ width, height: 900 });
      await seedStorage(page, seed);
      await page.goto(path);
      await expect(page.locator(tile).first()).toBeVisible({ timeout: 30_000 });
      // The blocked sync's notice can lie over the head's buttons.
      await page.addStyleTag({ content: 'mat-snack-bar-container { display: none !important; }' });
      await page.locator(tile).first().click();
      await expect(button(page, 'Next card')).toBeVisible();
      await page.waitForTimeout(500); // the sheet has slid in, and a press now is a new one

      const pairs = [
        { name: 'Previous card', other: 'Next card', key: '[', away: ']' },
        { name: 'Next card', other: 'Previous card', key: ']', away: '[' },
      ].slice(0, ends);
      for (const { name, other, key, away } of pairs) {
        for (const how of ['click', 'Enter']) {
          await goToEnd(page, name, key);
          await page.keyboard.press(away);
          await expect(button(page, name)).toBeEnabled();
          if (how === 'click') await button(page, name).click();
          else await button(page, name).press('Enter');
          await expect(button(page, name)).toBeDisabled();
          await expect(button(page, other), `${name}, ${how}`).toBeFocused();
        }
      }
    });

test('WISH-034 / H-2154 (390): Enter held down on Next card stops at the last card; let go, one Enter on Previous card goes one card back', async ({ page, context }) => {
  await blockFirebase(context);
  await page.setViewportSize({ width: 390, height: 900 });
  await seedStorage(page, seed);
  await page.goto('/wishlist');
  await expect(page.locator('app-wishlist-tile')).toHaveCount(3, { timeout: 30_000 });
  await page.locator('app-wishlist-tile button.tile').first().click();
  const next = button(page, 'Next card');
  const previous = button(page, 'Previous card');
  const title = page.locator('mat-dialog-container h2');
  await expect(next).toBeVisible();
  await page.waitForTimeout(500); // the sheet has slid in
  const first = await title.innerText();

  await next.focus();
  await page.keyboard.down('Enter');
  await expect(title).not.toHaveText(first);
  const second = await title.innerText();
  await page.keyboard.down('Enter'); // the key is still down: a repeat
  await expect(next).toBeDisabled();
  await expect(previous).toBeFocused();
  const last = await title.innerText();
  expect(last).not.toBe(second);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.down('Enter');
    await page.waitForTimeout(150); // a step would be drawn by now
    expect(await title.innerText()).toBe(last);
    await expect(previous).toBeFocused();
  }
  await page.keyboard.up('Enter');
  await page.keyboard.press('Enter');
  await expect(title).toHaveText(second);
  await expect(next).toBeEnabled();
});
