/**
 * H-711 (SPEC-006 section P, Brief H-706 Part B): the deck editor in a real browser on the Large test set, signed in
 * locally (fixtures). Desktop: Edit cards opens the two-column editor, Add puts a copy in the deck panel, a tab tap
 * with a change asks first (Keep editing stays), Save lands on Deck detail with "Deck saved."; phone: Add cards opens
 * the search sheet and adding keeps it open. No console errors. Set E2E_SHOTS to a folder to keep screenshots.
 */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, pressInPlace, pressPauseOver, seedStorage } from './fixtures';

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
  await expect(page.locator('.unsaved')).toHaveText('Unsaved'); // H-1422 I2
  await shot(page, 'editor-1440-changed');
  await page.getByRole('link', { name: 'Collection' }).first().click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByRole('heading')).toHaveText('Discard changes?'); // H-1422 I3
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

test('H-1422 phone (390): Save is at least 44 px tall, the deck name is one ellipsized line, an empty new deck has no verdict, the tray says "1 card"', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const seed = await buildSeed();
  await seedStorage(page, seed);
  await page.goto(`/decks/${OPEN_DECK_ID}/edit`);
  const save = page.locator('button.save');
  await expect(save).toBeVisible();
  // Editor finding 2: the header Save is a full touch target.
  expect((await save.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // Editor finding 6: the name never wraps; a long one ends in an ellipsis.
  const name = page.locator('.deck-name').first();
  const css = await name.evaluate((el) => {
    const s = getComputedStyle(el);
    return [s.whiteSpace, s.overflow, s.textOverflow];
  });
  expect(css).toEqual(['nowrap', 'hidden', 'ellipsis']);
  expect((await name.boundingBox())!.height).toBeLessThanOrEqual(48);

  await page.goto('/decks/new?editor=full');
  await expect(page.getByRole('button', { name: 'Add cards' })).toBeVisible();
  // Editor finding 3: no "Not legal" verdict or Problems toggle until a card is added; EDIT-C2: no start card.
  await expect(page.locator('.verdict')).toHaveCount(0);
  await expect(page.locator('button[aria-controls="editor-problems"]')).toHaveCount(0);
  await expect(page.getByText('Start with a Legend or any card.')).toHaveCount(0);
  await expect(page.getByText('No cards yet')).toHaveCount(0);
  await page.getByRole('button', { name: 'Add cards' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.locator('app-editor-result button.add').first().click();
  // Editor finding 1: one card reads "1 card".
  await expect(sheet.locator('.tray-total')).toHaveText('1 card');
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.verdict')).toHaveCount(1);
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('H-1829 phone (390): closing Add cards keeps the place in the deck', async ({ page, context }) => {
  await blockFirebase(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await seedStorage(page, await buildSeed());
  await page.goto(`/decks/${OPEN_DECK_ID}/edit`);
  const open = page.locator('.phone-bar .add-cards');
  await expect(open).toBeVisible();
  await expect(page.locator('app-editor-row').first()).toBeVisible();
  await page.evaluate(() => scrollTo({ top: 300, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(300);
  for (const close of ['Done', 'Escape', 'Back']) {
    expect(await page.evaluate(() => scrollY), `${close}: before the press`).toBe(300);
    await pressPauseOver(page);
    await pressInPlace(page, open);
    const sheet = page.getByRole('dialog');
    await expect(sheet.locator('app-editor-result').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.style.top), `${close}: opened`).toBe('-300px');
    if (close === 'Done') await sheet.getByRole('button', { name: 'Done' }).click();
    else if (close === 'Escape') await page.keyboard.press('Escape');
    else await page.goBack();
    await expect(sheet).toHaveCount(0);
    await expect(open).toBeFocused();
    await expect.poll(() => page.evaluate(() => scrollY), { message: close }).toBe(300);
  }
});
