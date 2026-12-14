/**
 * H-712 (SPEC-006 section Q, SPEC-005 OWN-127 / OWN-128, Brief H-706 Part C): version history in a real browser on the
 * Large test set, signed in locally (fixtures). Desktop: an editor Save makes version 2, More → Version history lists
 * it with its change lines, Restore version 1 asks and adds version 3, New deck from version 1 shows the Open notice
 * and the page stays. Phone: View opens the sheet; New deck from it works; every action is at least 44 px. No console
 * errors. Set E2E_SHOTS to a folder to keep screenshots.
 */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage } from './fixtures';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const shot = async (page: Page, name: string) => {
  const dir = process.env['E2E_SHOTS'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png`, fullPage: false });
};

/** One editor Save with a card change (version 2), back on Deck detail. */
async function saveOneEdit(page: Page): Promise<void> {
  await page.goto(`/decks/${OPEN_DECK_ID}/edit`);
  await expect(page.locator('app-editor-result').first()).toBeVisible();
  await page.locator('app-editor-result').first().locator('button.add').click();
  await page.locator('button.save').click();
  await expect(page).toHaveURL(new RegExp(`/decks/${OPEN_DECK_ID}$`));
}

test('H-712 desktop: Save makes version 2; Version history, Restore version 1, New deck from version 1', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedStorage(page, await buildSeed());
  await saveOneEdit(page);
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Version history' }).click();
  await expect(page).toHaveURL(new RegExp(`/decks/${OPEN_DECK_ID}/history$`));
  await expect(page.getByRole('heading', { level: 1, name: 'Version history' })).toBeVisible();
  const versions = page.locator('li.version');
  await expect(versions).toHaveCount(2);
  await expect(versions.first()).toContainText('Current');
  await expect(versions.first().locator('.lines li')).toHaveCount(1);
  await expect(versions.nth(1)).not.toContainText('Before version history'); // H-1422 DECK-C16
  await shot(page, 'history-1440');
  // H-1422 Decks finding 7: the View buttons are told apart by name, exactly "View version N".
  await expect(versions.nth(0).getByRole('button', { name: 'View version 2', exact: true })).toHaveCount(1);
  await versions.nth(1).getByRole('button', { name: 'View version 1', exact: true }).click();
  await expect(page.locator('aside.panel h2')).toHaveText('Version 1');
  await page.locator('aside.panel').getByRole('button', { name: 'Restore', exact: true }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('Restore version 1?');
  await shot(page, 'history-1440-restore');
  await confirm.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.getByText(/^Restored\./)).toBeVisible(); // H-1422 E20
  await expect(versions).toHaveCount(3);
  await expect(versions.first()).toContainText('Restored version 1');
  await versions.nth(2).getByRole('button', { name: 'New deck from version 1' }).click();
  await expect(page.getByText(/^Deck created\./)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/history$`));
  await shot(page, 'history-1440-forked');
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('(from version 1)');
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('H-712 phone: View opens the sheet; New deck from it forks and the page stays; targets 44 px', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedStorage(page, await buildSeed());
  await saveOneEdit(page); // on desktop: the phone editor keeps its search in a sheet
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/decks/${OPEN_DECK_ID}/history`);
  await expect(page.locator('li.version')).toHaveCount(2);
  await expect(page.locator('aside.panel')).toHaveCount(0);
  await shot(page, 'history-390');
  for (const b of await page.locator('li.version .row-actions button').all()) {
    const box = (await b.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await page.locator('li.version').nth(1).getByRole('button', { name: 'View version 1', exact: true }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: 'Version 1' })).toBeVisible();
  await page.waitForTimeout(600);
  await shot(page, 'history-390-sheet');
  await sheet.getByRole('button', { name: 'New deck from version 1' }).click();
  await expect(page.getByText(/^Deck created\./)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/history$`));
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});
