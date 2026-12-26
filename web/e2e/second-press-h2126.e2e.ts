/**
 * H-2126, H-2127, H-2128, H-2131, H-2132 (sweep 2026-12-26, Collection 1, 2, 3, 6 and 7) and H-2184: the second press of a double press never answers
 * a question that has just opened, never closes a dialog that has just opened, and never lands on what lies under a sheet that
 * is closing. Quick presses that open and close nothing all count. Each test first shows that the second press does lie on the
 * other button. Real card snapshot, Firebase blocked. Time, distance and keyboard: second-press.spec.ts, app-dialog.spec.ts.
 */
import { expect, test, type Page } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import type { StoredSharing, StoredTags } from '../src/app/shared/storage/records';
import { BINDER, W, WATER, binderSeed, openBinder, owned } from './binder-seed';
import { readStored } from './deck-seeds';
import { middleOf, overlap, pressBoth, pressEach, under } from './double-press';
import { noticeSettled, pressPauseOver, type Seed } from './fixtures';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

let seed: Seed;
test.beforeAll(async () => {
  seed = await binderSeed();
});

const card = (page: Page) => page.locator('app-card-dialog');
const question = (page: Page) => page.locator('app-delete-copies-dialog');
const notice = (page: Page) => page.locator('mat-snack-bar-container');
const dialogs = (page: Page) => page.locator('mat-dialog-container');
/** Nothing on the page moves any more. */
const still = (page: Page) => page.waitForTimeout(400);

/** The card dialog of Wielder of Water, with its Foil and Promo rows. */
async function openWater(page: Page, size: { width: number; height: number }): Promise<void> {
  await openBinder(page, seed, size, '/collection?q=wielder');
  await page.locator(`button.tile[data-entry="p:${W}"]`).click();
  await expect(card(page).getByRole('group', { name: `Promo copies of ${W}` })).toBeVisible();
  await still(page);
}

for (const size of [
  { width: 1366, height: 650 },
  { width: 1366, height: 700 },
  { width: 1280, height: 720 },
  { width: 1536, height: 730 },
])
  test(`SPEC-015 COPY-073 / H-2126 (${size.width}x${size.height}): "Delete from collection…" pressed twice: the question stands there and nothing is deleted; a press after the pause deletes`, async ({ page }) => {
    await openWater(page, size);
    const open = card(page).getByRole('button', { name: 'Delete from collection…', exact: true });
    const answer = question(page).getByRole('button', { name: 'Delete', exact: true });
    // Where both buttons are, the question opened by keyboard.
    await open.press('Enter');
    await expect(answer).toBeVisible();
    await still(page);
    const theirs = (await answer.boundingBox())!;
    await page.keyboard.press('Escape');
    await expect(question(page)).toHaveCount(0);
    await still(page);
    const at = overlap((await open.boundingBox())!, [theirs], 'Delete from collection… and the question\'s Delete');

    await pressBoth(page, at);
    await pressPauseOver(page);
    expect(await owned(page, WATER), 'copies after the double press').toBe(5);
    await expect(question(page)).toBeVisible();
    expect(await under(page, at)).toBe('Delete'); // where the second press landed
    await page.mouse.click(at.x, at.y);
    await expect(question(page)).toHaveCount(0);
    await expect(notice(page)).toContainText('Deleted 1 copy of Wielder of Water.');
    expect(await owned(page, WATER)).toBe(4);
  });

test('COLL-025 / H-2127 (1440): Delete of a tag pressed twice where the question\'s Delete tag will be: the question stays and the tag too; a press after the pause deletes it', async ({ page }) => {
  const at0 = new Date().toISOString();
  const tags: StoredTags = {
    schemaVersion: 3,
    updatedAt: at0,
    tags: ['four', 'one', 'three', 'two'].map((n, i) => ({ id: `t_tag00${i}`, label: `T ${n}`, key: `t ${n}`, colour: null, excludeFromDecks: false, createdAt: at0 })),
    assignments: {},
  };
  await openBinder(page, { ...seed, entries: { ...seed.entries, [STORAGE_KEYS.tags]: JSON.stringify(tags) } }, DESKTOP, '/collection');
  const stored = () => page.evaluate((k) => (JSON.parse(localStorage.getItem(k) ?? 'null') as StoredTags).tags.length, STORAGE_KEYS.tags);
  await page.getByRole('button', { name: 'Tags', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Your tags' });
  const deletes = editor.getByRole('button', { name: /^Delete tag / });
  await expect(deletes).toHaveCount(4);
  const answer = page.getByRole('alertdialog').getByRole('button', { name: 'Delete tag', exact: true });
  await deletes.first().press('Enter');
  await expect(answer).toBeVisible();
  await still(page);
  const theirs = (await answer.boundingBox())!;
  await page.keyboard.press('Escape');
  await expect(answer).toHaveCount(0);
  await still(page);
  const rows = await Promise.all((await deletes.all()).map(async (d) => (await d.boundingBox())!));
  const at = overlap(theirs, rows, "the question's Delete tag and the rows' Delete");

  await pressBoth(page, at);
  await pressPauseOver(page);
  expect(await stored(), 'tags after the double press').toBe(4);
  await expect(answer).toBeVisible();
  expect(await under(page, at)).toBe('Delete tag');
  await page.mouse.click(at.x, at.y);
  await expect(notice(page)).toContainText(/^\s*Tag “T .+” deleted\./);
  expect(await stored()).toBe(3);
});

test('SEARCH-053 / H-2128 (390): "Show n cards" pressed twice, 250 ms apart: the sheet closes and Collection stays, though a tab lies there now', async ({ page }) => {
  await openBinder(page, seed, PHONE, '/collection', 'no-preference');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const sheet = page.locator('app-card-filters-sheet');
  await expect(sheet).toBeVisible();
  await still(page);
  const at = await middleOf(sheet.locator('.footer .show'));
  await pressBoth(page, at, at, 250);
  await expect(sheet).toHaveCount(0);
  await pressPauseOver(page);
  expect(await under(page, at)).toBe('the tab bar');
  await expect(page).toHaveURL(/\/collection$/);
  await expect(dialogs(page)).toHaveCount(0);
  await page.locator('.tab-bar').getByRole('link', { name: 'Decks' }).click();
  await expect(page).toHaveURL(/\/decks$/);
});

test('SPEC-010 SYNC-162 / H-2128 (390): the card sheet\'s X pressed twice, 250 ms apart, with a notice showing: its Undo does not run; a press after the pause does', async ({ page }) => {
  await openBinder(page, seed, PHONE, '/collection?q=wielder', 'no-preference');
  await page.locator(`button.tile[data-entry="p:${W}"]`).click();
  await expect(card(page)).toBeVisible();
  await still(page);
  await card(page).getByRole('button', { name: 'Delete from collection…', exact: true }).click();
  await still(page);
  await question(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(question(page)).toHaveCount(0);
  await expect(notice(page)).toContainText('Deleted 1 copy of Wielder of Water.');
  await noticeSettled(page);
  const x = await middleOf(card(page).locator('.close-button'));

  await pressBoth(page, x, x, 250);
  await expect(card(page)).toHaveCount(0);
  await pressPauseOver(page);
  expect(await under(page, x)).toBe('Undo'); // where the second press landed
  expect(await owned(page, WATER)).toBe(4);
  await page.mouse.click(x.x, x.y);
  await expect.poll(() => owned(page, WATER)).toBe(5);
});

test('COLL-118 / H-2131 (1440): the Select bar\'s "Delete from collection…" pressed twice: the question stays open', async ({ page }) => {
  await openBinder(page, seed, DESKTOP, '/collection');
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.locator('app-collection-tile button.tile').first().click();
  await expect(page.locator('.selection-count')).toHaveText(/^1 card selected/);
  const at = await middleOf(page.locator('.selection-bar').getByRole('button', { name: 'Delete from collection…' }));
  await pressBoth(page, at);
  await expect(dialogs(page)).toBeVisible();
  await pressPauseOver(page);
  expect(await under(page, at)).toBe('the backdrop'); // a press there closes a dialog
  await expect(dialogs(page)).toBeVisible();
  await page.mouse.click(at.x, at.y);
  await expect(dialogs(page)).toHaveCount(0);
});

/** The boxes of the tiles on screen. */
const tiles = async (page: Page) => Promise.all((await page.locator('app-collection-tile button.tile').all()).map(async (t) => (await t.boundingBox())!));

test('SEARCH-050 / H-2132 (390): Clear all beside the chips pressed twice: the filter is off and the card that lies there now stays shut', async ({ page }) => {
  await openBinder(page, seed, PHONE, '/collection');
  const later = await tiles(page); // where the tiles are with no chips above them
  await page.goto('/collection?cat=unit');
  const clear = page.locator('app-card-search .clear-all');
  await expect(clear).toBeVisible();
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  await still(page);
  const at = overlap((await clear.boundingBox())!, later, 'Clear all and the tiles');
  await pressBoth(page, at);
  await expect(clear).toHaveCount(0);
  await pressPauseOver(page);
  expect(await under(page, at)).toBe('a tile');
  await expect(dialogs(page)).toHaveCount(0);
  await page.mouse.click(at.x, at.y);
  await expect(card(page)).toBeVisible();
});

test('FRND-042 / H-2132 (390): Hide from friends in the folder menu pressed twice: the folder is hidden once and the card under the menu stays shut', async ({ page }) => {
  await openBinder(page, seed, PHONE, `/collection?in=${BINDER}`);
  const cards = await tiles(page);
  await page.getByRole('button', { name: 'Folder actions for Main binder' }).click();
  const hide = page.getByRole('menuitem', { name: 'Hide from friends' });
  await expect(hide).toBeVisible();
  await still(page);
  const at = overlap((await hide.boundingBox())!, cards, 'Hide from friends and the tiles');
  await pressBoth(page, at);
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(notice(page)).toContainText('Undo');
  await pressPauseOver(page);
  expect(await under(page, at)).toBe('a tile');
  await expect(dialogs(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Folder actions for Main binder' }).click();
  await expect(page.getByRole('menuitem', { name: 'Show to friends' })).toBeVisible();
});

for (const size of [DESKTOP, PHONE]) {
  test(`FRND-043 / SPEC-018 AC 51 / H-2184 (${size.width}): Hide from friends pressed twice in a card's details hides the card and it stays hidden; a press after the pause shows it, and Enter twice does both`, async ({ page }) => {
    await openWater(page, size);
    const hide = card(page).getByRole('button', { name: 'Hide from friends', exact: true });
    const show = card(page).getByRole('button', { name: 'Show to friends', exact: true });
    const hidden = async () => (await readStored<StoredSharing>(page, STORAGE_KEYS.sharing))?.hiddenCards[WATER]?.h ?? false;
    // Enter twice, the second at once. "Hidden from friends." above the button moves it: where it is before and after.
    await hide.focus();
    await still(page);
    await page.keyboard.press('Enter');
    await expect(show).toBeFocused();
    expect(await hidden()).toBe(true);
    const moved = (await show.boundingBox())!;
    await page.keyboard.press('Enter');
    await expect(hide).toBeFocused();
    expect(await hidden()).toBe(false);
    await expect(notice(page)).toHaveCount(0, { timeout: 10_000 }); // it closes by itself after 6 s
    // On phones Show to friends covers part of the place. On desktop the notice moves the dialog down too: the row above lies there.
    const at = size.width < 640 ? overlap((await hide.boundingBox())!, [moved], 'Hide from friends and Show to friends') : await middleOf(hide);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur()); // so the press has to bring the focus

    await pressBoth(page, at);
    await pressPauseOver(page);
    expect(await hidden(), 'hidden after the double press').toBe(true);
    await expect(show).toBeFocused();
    await expect(dialogs(page)).toHaveCount(1); // the second press opened nothing either
    if (size.width < 640) expect(await under(page, at)).toBe('Show to friends'); // where the second press landed
    if (size.width < 640) await page.mouse.click(at.x, at.y);
    else await show.click();
    await expect(hide).toBeFocused();
    expect(await hidden()).toBe(false);
  });

  test(`COLL-139 / H-2126 (${size.width}): + pressed three times, 100 ms apart, in a card dialog counts all three`, async ({ page }) => {
    await openWater(page, size);
    const foil = card(page).getByRole('group', { name: `Foil copies of ${W}` });
    const more = await middleOf(foil.getByRole('button', { name: 'More foil copies' }));
    await pressEach(page, [more, more, more], 100);
    await expect(foil.getByRole('textbox')).toHaveValue('3');
  });

  test(`COLL-136 / H-2126 (${size.width}): Next pressed three times, 100 ms apart, goes three cards on`, async ({ page }) => {
    await openBinder(page, seed, size, '/collection');
    const title = card(page).locator('h2').first();
    const next = card(page).getByRole('button', { name: 'Next card', exact: true }).filter({ visible: true });
    const first = page.locator('app-collection-tile button.tile').first();
    await first.click();
    await expect(title).toBeVisible();
    await still(page);
    const names = [await title.innerText()];
    const at = await middleOf(next);
    for (let i = 0; i < 3; i++) {
      await next.press('Enter');
      await expect(title).not.toHaveText(names[i]);
      names.push(await title.innerText());
    }
    await page.keyboard.press('Escape');
    await expect(card(page)).toHaveCount(0);
    await still(page);
    await first.click();
    await expect(title).toHaveText(names[0]);
    await still(page);
    await pressEach(page, [at, at, at], 100);
    await expect(title).toHaveText(names[3]);
  });
}
