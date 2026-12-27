/**
 * H-1450 / H-1451 (Decks and editor copy follow-ups, RJ "Bugs + all copy as proposed"): the Delete deck confirm keeps
 * room between its last line and the action bar (Decks finding 12), and `/decks/:id/edit` ends its breadcrumb with
 * "Edit" (Copy Review EDIT-C11), at 1440 and 390 on the Large test set (signed in locally, Firebase blocked).
 */
import { expect, test } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

const SIZES = [
  { label: '1440', width: 1440, height: 900 },
  { label: '390', width: 390, height: 844 },
] as const;

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

for (const size of SIZES) {
  test(`H-1450 (${size.label}): the Delete deck confirm content clears the action bar's divider`, async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize({ width: size.width, height: size.height });
    await seedStorage(page, seed);
    await page.goto(`/decks/${OPEN_DECK_ID}`);
    await page.getByRole('button', { name: 'More actions' }).first().click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    const gap = await dialog.evaluate((d) => {
      const content = d.querySelector<HTMLElement>('.app-dialog-content')!;
      const last = content.lastElementChild?.getBoundingClientRect().bottom ?? content.getBoundingClientRect().top;
      const actions = d.querySelector('.app-dialog-actions')!.getBoundingClientRect();
      return { pad: parseFloat(getComputedStyle(content).paddingBottom), gap: actions.top - last };
    });
    expect(gap.pad).toBeGreaterThanOrEqual(12);
    expect(gap.gap).toBeGreaterThanOrEqual(12);
  });

  test(`H-1451 EDIT-C11 (${size.label}): the editor's last crumb reads "Edit"`, async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize({ width: size.width, height: size.height });
    await seedStorage(page, seed);
    await page.goto(`/decks/${OPEN_DECK_ID}/edit`);
    await expect(page.locator('button.save')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('nav.breadcrumbs .crumb--current')).toHaveText('Edit');
  });
}
