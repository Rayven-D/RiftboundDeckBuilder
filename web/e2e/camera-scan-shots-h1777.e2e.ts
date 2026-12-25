/**
 * H-1777, H-1765: pictures of the scanner for a look by eye, no checks. Skipped unless `SCAN_SHOTS_DIR` names a folder; writes only
 * there. Invented prices and lists (`scan-stand-ins.ts`), drawn cards.
 */
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { showCard } from './fake-camera';
import { type Seed, dismissNotice } from './fixtures';
import { buildRealSeed } from './real-cards';
import { FURY_RUNE, JA, JINX, W, WIELDER, box, lock, openScan, rows, settled, showList, strip, tab } from './scan-stand-ins';

const DIR = process.env['SCAN_SHOTS_DIR'];
test.skip(!DIR, 'set SCAN_SHOTS_DIR to take the pictures');

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

for (const [width, scheme] of [[390, 'light'], [390, 'dark'], [320, 'dark']] as const)
  test(`pictures of the scanner (${width}, ${scheme})`, async ({ page }) => {
    test.setTimeout(180_000);
    await openScan(page, seed, { width, height: width === 320 ? 640 : 844 }, { scheme, keptLines: [{ p: W, n: 1, pr: 1 }, { p: W, n: 1, f: 1, pr: 1 }] });
    const shot = async (name: string) => {
      await settled(page);
      await page.screenshot({ path: join(DIR!, `${name}-${width}-${scheme}.png`) });
    };
    await lock(page, JINX, JA);
    await expect(tab(page)).toBeVisible();
    await shot('strip-promo-alone');
    await lock(page, WIELDER, W);
    await expect(box(page, 'Promo')).toBeVisible();
    await shot('strip-foil-and-promo');
    await lock(page, FURY_RUNE, 'UNL-R01');
    await expect(strip(page).locator('app-card-price')).toContainText('$0.20');
    await shot('strip-stand-in');
    await showList(page);
    await shot('list');
    await rows(page).filter({ hasText: 'UNL-R01' }).locator('.row-change').click();
    await expect(page.getByRole('dialog', { name: 'Change printing' })).toBeVisible();
    await shot('change-printing-stand-in');
    await page.keyboard.press('Escape');
    // The picker ("Is this the right card?") with a stand-in first.
    await page.locator('app-scan-screen .tray-row .toggle').click();
    await strip(page).locator('.not-right').click();
    await expect(page.getByRole('dialog', { name: 'Is this the right card?' })).toBeVisible();
    await shot('picker-stand-in');
  });

// H-1900 (SPEC-020 SCAN-184 (b)): the question after a clearly seen star with no known signed card; its line is the longest one.
for (const [width, scheme] of [[320, 'dark'], [390, 'light']] as const)
  test(`picture of the question about a star (${width}, ${scheme})`, async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, seed, { width, height: width === 320 ? 640 : 844 }, { scheme });
    await showCard(page, { code: 'RAD • 176*/167', name: ['Exemplar of Demacia'] });
    await expect(page.getByRole('dialog', { name: 'Is this the right card?' })).toBeVisible({ timeout: 40_000 });
    await dismissNotice(page); // blocked Firebase's "Couldn't sync." lies over the title
    await page.waitForTimeout(3000); // the card pictures
    await settled(page);
    await page.screenshot({ path: join(DIR!, `picker-star-${width}-${scheme}.png`) });
  });
