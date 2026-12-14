/**
 * H-1149 (RJ 2026-12-10, "A"): the format line under the text box of both import dialogs, "Read as <format>: <reason>."
 * with a Change menu (SPEC-003 0.26 IMP-012, IMP-013, AC 22), at 1440 and 390 wide, in a real browser on the real card
 * snapshot. Screenshots go to E2E_SHOTS when it is set (not into the repo).
 */
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const SHOTS = process.env['E2E_SHOTS'];
/** SPEC-003 AC 16: the npm 1.5.0 README example deck code. */
const README =
  'CIAAAAAAAAAQCAAAA4AACAIAABMQAAILAAAAICIMDMOVOX3AM5UHIAIDAAACO6XYAEAQKAAABX3QDGACUABKIAQAAEBQAAAWDBOQCAQAABMHE';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

async function openDialog(page: Page, kind: 'collection' | 'deck', size: { width: number; height: number }): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  if (kind === 'collection') {
    await page.goto('/collection');
    await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
    await page.locator('app-page-fab button').click();
    await page.getByRole('menuitem', { name: 'Paste' }).click();
  } else {
    await page.goto('/decks?import=1');
  }
  await expect(page.locator('mat-dialog-container h2')).toHaveText(kind === 'collection' ? 'Add to your collection' : 'Import deck', {
    timeout: 20_000,
  });
}

for (const kind of ['collection', 'deck'] as const) {
  for (const [label, size] of [['1440', DESKTOP], ['390', PHONE]] as const) {
    test(`AC 22 (${kind}, ${label}): the format line, its Change menu and a re-read fit the dialog`, async ({ page }) => {
      await openDialog(page, kind, size);
      const dialog = page.locator('mat-dialog-container');
      await expect(dialog.locator('.format-line')).toHaveCount(0);
      await dialog.locator('textarea').fill(README);
      const line = dialog.locator('.format-text');
      // H-1422 EDIT-C5: the deck dialog drops the reason.
      await expect(line).toHaveText(kind === 'collection' ? 'Read as Deck code: the input is a deck code (version 2).' : 'Read as Deck code.');
      const change = dialog.getByRole('button', { name: 'Change format' });
      await expect(change).toBeVisible();

      // The line sits inside the dialog surface, with no sideways scroll.
      const surface = (await dialog.boundingBox())!;
      for (const box of [(await line.boundingBox())!, (await change.boundingBox())!]) {
        expect(box.x).toBeGreaterThanOrEqual(surface.x - 0.5);
        expect(box.x + box.width).toBeLessThanOrEqual(surface.x + surface.width + 0.5);
      }
      const content = dialog.locator('mat-dialog-content');
      expect(await content.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
      if (size === PHONE) expect((await change.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `H-1149-${kind}-${label}.png`) });

      await change.click();
      const items = page.getByRole('menuitemradio');
      await expect(items).toHaveText(['Plain text', 'Section list', 'Deck code']);
      await expect(items.nth(2)).toHaveAttribute('aria-checked', 'true');
      if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `H-1149-${kind}-${label}-menu.png`) });
      await items.nth(0).click();
      await expect(line).toHaveText(kind === 'collection' ? 'Read as Plain text: you chose Plain text.' : 'Read as Plain text.');
      await expect(dialog.locator('.summary .issues')).toContainText(kind === 'collection' ? 'Start the line with a number' : 'needs a number.');
      await expect(change).toBeFocused();
    });
  }
}
