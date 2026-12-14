/**
 * H-1163 / H-1164 (SPEC-003 0.27, *default, proposed*): an invented shape-A collection export chosen with the Add menu's
 * Import is read by its column names (IMP-046, AC 66), and both import dialogs show the hint that names a live printing
 * (IMP-062, AC 72), at 1440 and 390 wide, in a real browser on the real card snapshot. The CSV rows are invented, not a
 * real export. Screenshots go to E2E_SHOTS when it is set (not into the repo).
 */
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const SHOTS = process.env['E2E_SHOTS'];
const HINT = 'One card per line with its number: "3x Lightning Rush", "Lightning Rush x3". A set code is optional: "3 Lightning Rush VEN 156/166".';
/** Invented rows in shape A's columns (AC 66 form). */
const SHAPE_A = [
  'Variant Number,Card Name,Set,Foil,Quantity,Language,Condition',
  'OGN-169,Gust,,false,3,English,',
  'VEN-156,Lightning Rush,,true,2,French,Played',
  'OGN-169-Nexus,Gust,,true,1,English,',
].join('\n');

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

async function openPage(page: Page, path: string, size: { width: number; height: number }): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto(path);
}

for (const [label, size] of [['1440', DESKTOP], ['390', PHONE]] as const) {
  test(`SPEC-003 0.28.1 AC 66 (${label}): a shape-A file from the Add menu's Import fills the text box and reads by its column names`, async ({ page }) => {
    await openPage(page, '/collection', size);
    await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
    await page.locator('app-page-fab button').click();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('menuitem', { name: 'Import' }).click();
    await (await chooser).setFiles({ name: 'exportA.csv', mimeType: 'text/csv', buffer: Buffer.from(SHAPE_A) });
    const dialog = page.locator('mat-dialog-container');
    await expect(dialog.locator('h2')).toHaveText('Add to your collection');
    // SPEC-003 0.28.1 IMP-046 (b) (H-1168): a Foil cell "true" adds -Foil to the code.
    await expect(dialog.locator('textarea')).toHaveValue('3 Gust OGN-169\n2 Lightning Rush VEN-156-Foil\n1 Gust OGN-169-Nexus-Foil');
    await expect(dialog.locator('.format-text')).toHaveText(
      'Read as CSV or Excel rows: uploaded file exportA.csv, read by its column names.',
    );
    await expect(dialog.getByText('exportA.csv', { exact: true })).toBeVisible();
    if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `H-1163-shapeA-${label}.png`) });
  });

  for (const kind of ['collection', 'deck'] as const) {
    test(`SPEC-003 0.27 AC 72 (${kind}, ${label}): the hint names "3 Lightning Rush VEN 156/166", which reads with no problem`, async ({ page }) => {
      if (kind === 'collection') {
        await openPage(page, '/collection', size);
        await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
        await page.locator('app-page-fab button').click();
        await page.getByRole('menuitem', { name: 'Paste' }).click();
      } else {
        await openPage(page, '/decks?import=1', size);
      }
      const dialog = page.locator('mat-dialog-container');
      await expect(dialog.locator('h2')).toHaveText(kind === 'collection' ? 'Add to your collection' : 'Import deck', { timeout: 20_000 });
      const hint = dialog.locator('#import-format-hint');
      if (kind === 'collection') {
        await expect(hint).toBeVisible();
        expect((await hint.textContent())!.replace(/\s+/g, ' ').trim()).toBe(HINT);
      } else await expect(hint).toHaveCount(0); // H-1422 EDIT-C3: the deck dialog has no format hint
      await dialog.locator('textarea').fill('3 Lightning Rush VEN 156/166');
      // H-1422 EDIT-C5: the deck dialog drops the reason.
      await expect(dialog.locator('.format-text')).toHaveText(
        kind === 'collection' ? 'Read as Plain text: no section labels found.' : 'Read as Plain text.',
      );
      await expect(dialog.locator('.summary .issues')).toHaveCount(0);
      if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `H-1164-hint-${kind}-${label}.png`) });
    });
  }
}
