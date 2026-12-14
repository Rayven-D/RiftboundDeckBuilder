/**
 * H-723 (SPEC-007 COLL-112…119, SPEC-015 COPY-009…026, 070…076; Brief H-707 §15): Collection places in a real browser
 * on the Large test set (signed-in look, Firebase blocked). Desktop 1440: the rail, New folder, Move from Card Inbox
 * into the folder with its notice, Remove from folder, Delete folder with Undo, an unknown `in` id. Phone 390: the
 * location button opens the "Show" sheet. No console errors.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const rail = (page: Page) => page.getByRole('navigation', { name: 'Collection places' });
const snack = (page: Page) => page.locator('mat-snack-bar-container').last();

test('H-723 desktop 1440: rail, New folder, Move, Remove from folder, Delete folder with Undo, unknown id', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible();

  // COPY-075 / COPY-009 (c): Master, Card Inbox, In decks; Master is current.
  const links = rail(page).getByRole('link');
  await expect(links.nth(0)).toHaveAccessibleName(/^Master collection, /);
  await expect(links.nth(1)).toHaveAccessibleName(/^Card Inbox, /);
  await expect(links.nth(2)).toHaveAccessibleName(/^In decks, /);
  await expect(links.nth(0)).toHaveAttribute('aria-current', 'page');
  // SPEC-013 TEST-026 (c): the test set brings its two folders (so no "no folders yet" hint).
  await expect(rail(page).getByRole('link', { name: /^Generated Binder, / })).toBeVisible();
  await expect(rail(page).getByRole('link', { name: /^Generated Box, / })).toBeVisible();

  // COPY-010 / COPY-011: New folder.
  await rail(page).getByRole('button', { name: 'New folder' }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg.getByRole('heading', { name: 'New folder' })).toBeVisible();
  await expect(dlg.getByRole('button', { name: 'Create folder' })).toHaveAttribute('aria-disabled', 'true'); // disabledInteractive
  await expect(dlg).toContainText('Give the folder a name.');
  await expect(dlg.getByRole('radio', { name: 'Binder' })).toHaveAttribute('aria-checked', 'true');
  await dlg.getByLabel('Name').fill('Main binder');
  await expect(dlg).toContainText('11 / 40');
  await dlg.getByRole('button', { name: 'Create folder' }).click();
  await expect(page).toHaveURL(/in=f_[0-9A-Za-z]{6}/);
  await expect(page.getByRole('heading', { level: 2, name: 'Main binder', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Main binder', exact: true })).toBeFocused();
  await expect(page.getByText('Nothing in Main binder yet')).toBeVisible();
  await expect(page).toHaveTitle('Main binder | Collection | Rift Builder');
  await expect(page.locator('#count-line')).toContainText('Used for decks');

  // COPY-021 / COPY-023: Move one copy from Card Inbox into Main binder.
  await rail(page).getByRole('link', { name: /^Card Inbox, / }).click();
  await expect(page).toHaveURL(/in=none/);
  await expect(page.getByRole('heading', { level: 2, name: 'Card Inbox', exact: true })).toBeVisible();
  await page.locator('app-collection-tile button').first().click();
  const card = page.getByRole('dialog');
  await expect(card).toContainText(/Card Inbox: \d+ cop(y|ies)/);
  await expect(card.getByRole('heading', { name: 'Where your copies are' })).toBeVisible();
  await expect(card.getByRole('heading', { name: 'Decks that need this card' })).toHaveCount(0); // C32: hidden when no deck needs the card
  await expect(card).not.toContainText('Could fit in');
  await card.getByRole('button', { name: 'Move…' }).click();
  const move = page.getByRole('dialog').last();
  await expect(move.getByRole('heading', { name: /^Move / })).toBeVisible();
  await expect(move.getByRole('radio', { name: /Card Inbox/ })).toHaveAttribute('aria-disabled', 'true');
  await move.getByRole('radio', { name: /Main binder/ }).check();
  await move.getByRole('button', { name: 'Move 1 copy' }).click();
  await expect(snack(page)).toContainText(/Moved 1 .+ to Main binder\./);
  await expect(snack(page).getByRole('button', { name: 'Undo' })).toBeVisible();
  await expect(card.getByText('Main binder', { exact: true })).toBeVisible(); // a new "Where your copies are" row
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // COPY-072: Remove from folder (no confirmation, the copy stays owned).
  await rail(page).getByRole('link', { name: /^Main binder, 1 copy/ }).click();
  await expect(page.locator('app-collection-tile')).toHaveCount(1);
  await page.locator('app-collection-tile button').first().click();
  await expect(page.getByRole('dialog')).toContainText('In this folder: 1 copy');
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Delete from collection…', exact: true })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove from folder' }).click();
  await expect(snack(page)).toContainText(/Moved 1 .+ to Card Inbox\./);
  await expect(page.getByRole('dialog')).toContainText('In this folder: 0 copies'); // the dialog stays on the card
  await page.keyboard.press('Escape');
  await expect(page.getByText('Nothing in Main binder yet')).toBeVisible();

  // COPY-015: Delete folder, lands on Card Inbox, Undo restores it.
  await page.getByRole('button', { name: 'Folder actions for Main binder' }).click();
  await page.getByRole('menuitem', { name: 'Delete folder' }).click();
  const confirm = page.getByRole('alertdialog'); // the shared confirm dialog (RJ 2026-12-01)
  await expect(confirm).toContainText('Delete Main binder?');
  await confirm.getByRole('button', { name: 'Delete folder' }).click();
  await expect(page).toHaveURL(/in=none/);
  await expect(snack(page)).toContainText('Folder deleted.');
  await expect(rail(page).getByRole('link', { name: /^Main binder/ })).toHaveCount(0);
  await snack(page).getByRole('button', { name: 'Undo' }).click();
  await expect(rail(page).getByRole('link', { name: /^Main binder/ })).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath('desktop-places.png') });

  // COLL-112: an unknown id shows Master with the COLL-062 notice.
  await page.goto('/collection?in=nope');
  await expect(page.getByText('Some link filters were ignored.')).toBeVisible();
  await expect(page).toHaveURL(/\/collection$/);
  await expect(rail(page).getByRole('link').first()).toHaveAttribute('aria-current', 'page');

  // H-723 critique: a direct load of Card Inbox doesn't focus the heading, and its tiles carry no deck or lock band (COLL-115).
  await page.goto('/collection?in=none');
  await expect(page.getByRole('heading', { level: 2, name: 'Card Inbox', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Card Inbox', exact: true })).not.toBeFocused();
  await expect(page.locator('app-collection-tile .band')).toHaveCount(0);
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('H-723 / COLL-121 phone 390: the location switcher (the heading row) opens the "Show" sheet; picking a place shows it', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  await expect(rail(page)).toHaveCount(0);
  // Keyboard, not a click: the blocked sync's "Couldn't sync" notice sits over the heading row on phones.
  await page.getByRole('button', { name: 'Location: Master collection' }).focus();
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: 'Show' })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('phone-sheet.png') });
  await sheet.getByRole('link', { name: /^In decks, / }).click();
  await expect(page).toHaveURL(/in=decks/);
  // COLL-121: on phones the switcher names the place (no separate place heading) and takes focus after the pick.
  await expect(page.getByRole('button', { name: 'Location: In decks' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Location: In decks' })).toBeFocused();
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('H-752 phone 390: "Where your copies are" row actions are 44 px targets', async ({ page, context }) => {
  await blockFirebase(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await page.locator('app-collection-tile button').first().click();
  const dlg = page.getByRole('dialog');
  await expect(dlg.getByRole('heading', { name: 'Where your copies are' })).toBeVisible();
  const actions = dlg.locator('.where-row').locator('button.row-move, .locked');
  expect(await actions.count()).toBeGreaterThan(0);
  // Poll: the bottom sheet scales in, so a first read can be a fraction short.
  await expect.poll(async () => Math.min(...(await actions.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))))).toBeGreaterThanOrEqual(44);
});
