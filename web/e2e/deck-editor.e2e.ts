/**
 * H-711 (SPEC-006 section P, Brief H-706 Part B): the deck editor in a real browser on the Large test set, signed in
 * locally (fixtures). Desktop: Edit cards opens the two-column editor, Add puts a copy in the deck panel, a tab tap
 * with a change asks first (Keep editing stays), Save lands on Deck detail with "Deck saved."; phone: Add cards opens
 * the search sheet and adding keeps it open. No console errors. Set E2E_SHOTS to a folder to keep screenshots.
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

test('H-711 desktop: Edit cards, Add, the leave warning, Save', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const seed = await buildSeed();
  await seedStorage(page, seed);
  await page.goto(`/decks/${OPEN_DECK_ID}`);
  await page.getByRole('button', { name: 'Edit cards' }).first().click();
  await expect(page).toHaveURL(new RegExp(`/decks/${OPEN_DECK_ID}/edit$`));
  await expect(page.locator('app-editor-result').first()).toBeVisible();
  await expect(page.locator('.deck-panel')).toBeVisible();
  await shot(page, 'editor-1440');
  const first = page.locator('app-editor-result').first();
  await first.locator('button.add').click();
  await expect(page.locator('.unsaved')).toHaveText('Unsaved changes');
  await shot(page, 'editor-1440-changed');
  await page.getByRole('link', { name: 'Collection' }).first().click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Discard your changes to');
  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page).toHaveURL(new RegExp('/edit$'));
  await page.locator('button.save').click();
  await expect(page).toHaveURL(new RegExp(`/decks/${OPEN_DECK_ID}$`));
  await expect(page.getByText('Deck saved.')).toBeVisible();
  // H-799: a viewport change during the route's view transition makes the browser abort it (and Angular log that), so
  // the window is resized once the page change is over.
  await page.waitForFunction(() => (document as Document & { activeViewTransition?: unknown }).activeViewTransition === null);
  await page.setViewportSize({ width: 768, height: 1000 });
  await page.getByRole('button', { name: 'Edit cards' }).first().click();
  await expect(page.getByRole('tab', { name: /Find cards/ })).toBeVisible();
  await shot(page, 'editor-768');
  await page.getByRole('tab', { name: /Deck \(/ }).click();
  await shot(page, 'editor-768-deck');
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('H-711 phone: the deck is the page; Add cards opens the sheet and adding keeps it open', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const seed = await buildSeed();
  await seedStorage(page, seed);
  await page.goto(`/decks/${OPEN_DECK_ID}/edit`);
  await expect(page.getByRole('button', { name: 'Add cards' })).toBeVisible();
  await shot(page, 'editor-390');
  await page.getByRole('button', { name: 'Add cards' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.locator('app-editor-result').first()).toBeVisible();
  await page.waitForTimeout(800);
  await shot(page, 'editor-390-sheet');
  await sheet.locator('app-editor-result button.add').first().click();
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.unsaved')).toBeVisible();
  await page.goto('/decks');
  await shot(page, 'decks-390');
  // blockFirebase aborts the Firebase requests on purpose (ERR_FAILED); nothing else may be logged.
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});
