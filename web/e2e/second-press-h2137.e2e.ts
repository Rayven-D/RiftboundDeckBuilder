/**
 * H-2137 (sweep 2026-12-26, Decks 1): the second press of a double press on the deck pages never answers a question, never opens
 * or closes a dialog and never lands on what lies under a sheet that is closing. Each test shows that the second press does lie on
 * something else. Real card snapshot, Firebase and pictures blocked. The rule itself: second-press.spec.ts, app-dialog.spec.ts.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import type { StoredDeckLocks, StoredWishlist, UserDeck } from '../src/app/shared/storage/records';
import { FREE, LOCKED, MISSING, READY, VERSIONS, deckCount, deckSeed, openSeeded, readStored, showMissing } from './deck-seeds';
import { middleOf, overlap, pressBoth, under, type Box, type Spot } from './double-press';
import { noticeSettled, pressPauseOver } from './fixtures';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

let seed: Awaited<ReturnType<typeof deckSeed>>;
test.beforeAll(async () => {
  seed = await deckSeed();
});

const dialogs = (page: Page) => page.locator('mat-dialog-container');
const dialogButton = (page: Page, name: string) => dialogs(page).last().getByRole('button', { name, exact: true });
const notice = (page: Page) => page.locator('mat-snack-bar-container');
/** Nothing on the page moves any more. */
const still = (page: Page) => page.waitForTimeout(400);
const boxes = async (l: Locator): Promise<Box[]> => (await Promise.all((await l.all()).map((e) => e.boundingBox()))).filter((b) => b !== null);
const storedDeck = (page: Page, id: string) => readStored<UserDeck>(page, `${STORAGE_KEYS.deckPrefix}${id}`);
const lockedDecks = async (page: Page) => (await readStored<StoredDeckLocks>(page, STORAGE_KEYS.locks))!.locks.map((l) => l.deckId);
const wishes = async (page: Page) => (await readStored<StoredWishlist>(page, STORAGE_KEYS.wishlist))?.entries.length ?? 0;
/** What can be pressed at the spot: a card, or a button's or link's text; '' for nothing. */
const control = (page: Page, at: Spot) =>
  page.evaluate(({ x, y }) => {
    const e = document.elementFromPoint(x, y);
    return e?.closest('[data-card]') ? 'a card' : (e?.closest('button, a')?.textContent?.trim() ?? '');
  }, at);

async function openMenuItem(page: Page, name: string): Promise<Locator> {
  await page.getByRole('button', { name: 'More actions', exact: true }).click();
  const item = page.getByRole('menuitem', { name, exact: true });
  await expect(item).toBeVisible();
  await still(page);
  return item;
}

test('DECK-082 / H-2137 (1440x900): Delete in the deck menu pressed twice where the question\'s Delete will be: the question stands and the deck stays; a press after the pause deletes it', async ({ page }) => {
  // Its Deck stats stand at the right, so the menu opens above the middle of the window.
  await openSeeded(page, seed, DESKTOP, `/decks/${READY.id}`);
  await expect(page.locator('app-deck-stats-compact')).toBeVisible();
  const decks = await deckCount(page);
  let item = await openMenuItem(page, 'Delete');
  const mine = (await item.boundingBox())!;
  await item.press('Enter');
  const answer = dialogButton(page, 'Delete');
  await expect(answer).toBeVisible();
  await still(page);
  const theirs = (await answer.boundingBox())!;
  await page.keyboard.press('Escape');
  await expect(dialogs(page)).toHaveCount(0);
  await still(page);
  const at = overlap(mine, [theirs], "the menu's Delete and the question's Delete");
  item = await openMenuItem(page, 'Delete');
  expect(await item.boundingBox()).toEqual(mine);

  await pressBoth(page, at);
  await pressPauseOver(page);
  expect(await deckCount(page), 'decks after the double press').toBe(decks);
  await expect(page).toHaveURL(new RegExp(`/decks/${READY.id}$`));
  await expect(answer).toBeVisible();
  expect(await under(page, at)).toBe('Delete'); // where the second press landed
  await page.mouse.click(at.x, at.y);
  await expect(page).toHaveURL(/\/decks$/);
  await expect(notice(page)).toContainText('Undo');
});

test('DECK-103 / H-2137 (390): Continue in Import deck pressed twice: the review stands and no deck is saved; a press after the pause saves it', async ({ page }) => {
  await openSeeded(page, seed, PHONE, '/decks?import=1');
  const decks = await deckCount(page);
  await dialogs(page).locator('textarea').fill(seed.list);
  await still(page);
  const at = await middleOf(dialogButton(page, 'Continue'));
  await pressBoth(page, at);
  await pressPauseOver(page);
  expect(await deckCount(page), 'decks after the double press').toBe(decks);
  const save = dialogs(page).locator('.save-deck');
  await expect(save).toBeVisible();
  await expect(save).not.toHaveAttribute('aria-disabled', 'true'); // it would have saved
  expect(await under(page, at)).toBe('Save deck');
  await page.mouse.click(at.x, at.y);
  await expect(dialogs(page)).toHaveCount(0);
  expect(await deckCount(page)).toBe(decks + 1);
});

test('OWN-157 (b) / H-2137 (390): Add deck pressed twice: the choice stays open; a press after the pause takes the one that lies there', async ({ page }) => {
  await openSeeded(page, seed, PHONE, '/decks');
  const at = await middleOf(page.locator('app-page-fab button'));
  await pressBoth(page, at);
  await pressPauseOver(page);
  await expect(dialogs(page)).toHaveCount(1);
  await expect(dialogs(page).locator('h2')).toHaveText('Add deck');
  expect(await under(page, at)).toBe('Import deck');
  await page.mouse.click(at.x, at.y);
  await expect(dialogs(page).locator('h2')).toHaveText('Import deck');
});

for (const size of [DESKTOP, PHONE])
  test(`SHARE-023 / H-2137 (${size.width}): Unlock pressed twice unlocks and asks nothing; a press after the pause asks to lock in`, async ({ page }) => {
    await openSeeded(page, seed, size, `/decks/${LOCKED.id}`);
    const toggle = page.locator('.lock-toggle');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    const at = await middleOf(toggle);
    await pressBoth(page, at);
    await pressPauseOver(page);
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(dialogs(page)).toHaveCount(0);
    await expect(notice(page)).toContainText(`${LOCKED.name} unlocked.`);
    expect(await lockedDecks(page)).not.toContain(LOCKED.id);
    await page.mouse.click(at.x, at.y); // Lock lies in the same place
    await expect(dialogButton(page, 'Lock in')).toBeVisible();
  });

test('WISH-054 (a) / H-2137 (1440): Add to wishlist pressed twice adds once and its Undo stays and works; a press after the pause says "Already on your wishlist."', async ({ page }) => {
  await openSeeded(page, seed, DESKTOP, `/decks/${MISSING.id}`);
  await showMissing(page);
  const add = page.locator('[data-test="add-to-wishlist"]');
  await add.scrollIntoViewIfNeeded();
  const at = await middleOf(add);
  await pressBoth(page, at);
  await noticeSettled(page);
  await expect(notice(page)).toContainText('Added 16 cards.');
  expect(await wishes(page)).toBe(16);
  await notice(page).getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => wishes(page)).toBe(0);
  await page.mouse.click(at.x, at.y);
  await expect(notice(page)).toContainText('Added 16 cards.');
  await pressPauseOver(page);
  await page.mouse.click(at.x, at.y);
  await expect(notice(page)).toContainText('Already on your wishlist.');
});

test('OWN-143 / H-2137 (390): Fill with free copies pressed twice fills once and the card that lies there now stays shut', async ({ page }) => {
  const fill = page.locator('[data-test="fill-free"]');
  const middle = async () => {
    await openSeeded(page, seed, PHONE, `/decks/${FREE.id}`);
    await showMissing(page);
    // Low in the window, so the Missing heading shows too: the focus it gets after the fill then scrolls nothing.
    await fill.evaluate((e) => window.scrollBy({ top: e.getBoundingClientRect().top - 660, behavior: 'instant' }));
    await still(page);
    return (await fill.boundingBox())!;
  };
  // Where the cards are once it is filled, by keyboard.
  const mine = await middle();
  await fill.press('Enter');
  await expect(fill).toHaveCount(0);
  await still(page);
  await expect(page.locator('app-deck-body [data-card]')).toHaveCount(18);
  const cards = await boxes(page.locator('app-deck-body [data-card]'));
  expect(await middle()).toEqual(mine);
  const at = overlap(mine, cards, 'Fill with free copies and the cards');

  await pressBoth(page, at);
  await expect(fill).toHaveCount(0);
  await pressPauseOver(page);
  expect(await control(page, at)).toBe('a card');
  await expect(dialogs(page)).toHaveCount(0);
  await expect(notice(page)).toContainText('Moved 36 copies into E2E Free.');
});

test('FRND-041 / H-2137 (390): Hide from friends in the deck menu pressed twice hides the deck once and presses nothing under the menu', async ({ page }) => {
  await openSeeded(page, seed, PHONE, `/decks/${MISSING.id}`);
  await expect(page.locator('main .edit-cards')).toBeVisible();
  await still(page);
  const beneath = await boxes(page.locator('main .edit-cards, main app-deck-stats-compact button, main [data-test="missing-toggle"], main [data-card]'));
  const hide = await openMenuItem(page, 'Hide from friends');
  const at = overlap((await hide.boundingBox())!, beneath, 'Hide from friends and the page');
  await pressBoth(page, at);
  await expect(page.getByRole('menu')).toHaveCount(0);
  await pressPauseOver(page);
  await expect(page).toHaveURL(new RegExp(`/decks/${MISSING.id}$`));
  await expect(dialogs(page)).toHaveCount(0);
  await expect(page.locator('app-hidden-badge')).toBeVisible();
  await expect(notice(page)).toContainText('Hidden from friends.');
});

/**
 * Opens the deck's menu; where Duplicate is, and Edit cards moved to `below` px under its middle, so it is sure what lies there. Style
 * sheets, not a style: a page drawn anew keeps them.
 */
async function duplicateOverEditCards(page: Page, below: number): Promise<{ item: Box; edit: Box }> {
  const edit = page.locator('main .edit-cards');
  await expect(edit).toBeVisible();
  await page.addStyleTag({ content: 'main .edit-cards { position: fixed !important; z-index: 5; width: 60px !important; margin: 0 !important; }' });
  await still(page);
  const item = (await (await openMenuItem(page, 'Duplicate')).boundingBox())!;
  const [x, y] = [item.x + item.width / 2 - 30, item.y + item.height / 2 - 22 + below];
  await page.addStyleTag({ content: `main .edit-cards { left: ${x}px !important; top: ${y}px !important; }` });
  await still(page);
  return { item, edit: (await edit.boundingBox())! };
}
const editPage = new RegExp(`/decks/${MISSING.id}/edit`);

for (const size of [DESKTOP, PHONE]) {
  test(`OWN-146 / H-2151, H-2172 (${size.width}): Duplicate in the deck menu pressed twice makes one copy and presses nothing under the menu; a press after the pause does`, async ({ page }) => {
    await openSeeded(page, seed, size, `/decks/${MISSING.id}`);
    const decks = await deckCount(page);
    const { item, edit } = await duplicateOverEditCards(page, 0);
    const at = overlap(item, [edit], 'Duplicate and Edit cards');
    await pressBoth(page, at);
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(notice(page)).toContainText('Deck duplicated');
    await pressPauseOver(page);
    await expect(page).toHaveURL(new RegExp(`/decks/${MISSING.id}$`));
    expect(await deckCount(page)).toBe(decks + 1);
    await page.mouse.click(at.x, at.y); // Edit cards lay there
    await expect(page).toHaveURL(editPage);
  });

  test(`OWN-122 / H-2151 (${size.width}): Duplicate chosen and Edit cards pressed 300 ms later at another place: both work`, async ({ page }) => {
    await openSeeded(page, seed, size, `/decks/${MISSING.id}`);
    const decks = await deckCount(page);
    const { item, edit } = await duplicateOverEditCards(page, 70);
    const middle = (b: Box): Spot => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
    await pressBoth(page, middle(item), middle(edit), 300);
    await expect(page).toHaveURL(editPage);
    await expect.poll(() => deckCount(page)).toBe(decks + 1);
  });
}

for (const size of [DESKTOP, PHONE])
  test(`DECK-140 / H-2139 (${size.width}): New deck from this pressed twice in the list makes one deck; a press after the pause makes another`, async ({ page }) => {
    await openSeeded(page, seed, size, `/decks/${VERSIONS.id}/history`);
    const decks = await deckCount(page);
    const at = await middleOf(page.locator('li.version').nth(1).locator('.fork'));
    await pressBoth(page, at);
    await expect(notice(page)).toContainText('Deck created.');
    await pressPauseOver(page);
    expect(await deckCount(page)).toBe(decks + 1);
    expect(await under(page, at)).toBe('New deck from this'); // the same button lies there still
    await page.mouse.click(at.x, at.y);
    await expect.poll(() => deckCount(page)).toBe(decks + 2);
  });

test('OWN-153 / H-2137 (390): the last button of six closing sheets pressed twice, 250 ms apart: the page under them stays and each did its work once', async ({ page }) => {
  test.setTimeout(180_000);
  /** Presses the button twice; the page is as it was, though a tab lies there now. */
  const closeTwice = async (name: string, button: Locator) => {
    await expect(button).toBeVisible();
    await still(page);
    const url = page.url();
    const at = await middleOf(button);
    await pressBoth(page, at, at, 250);
    await expect(dialogs(page), name).toHaveCount(0);
    await pressPauseOver(page);
    expect(page.url(), name).toBe(url);
    expect(await under(page, at), name).toBe('the tab bar');
    await expect(dialogs(page), name).toHaveCount(0);
    await expect(page.getByRole('menu'), name).toHaveCount(0);
  };
  const open = (path: string) => openSeeded(page, seed, PHONE, path, 'no-preference');

  await open(`/decks/${READY.id}`);
  await (await openMenuItem(page, 'Rename')).click();
  await dialogs(page).locator('input').first().fill('E2E Renamed');
  await closeTwice('Deck details, Save', dialogButton(page, 'Save'));
  expect((await storedDeck(page, READY.id))!.name).toBe('E2E Renamed');

  await page.locator('.lock-toggle').click();
  await closeTwice('Lock in', dialogButton(page, 'Lock in'));
  await expect(page.locator('.lock-toggle')).toHaveAttribute('aria-pressed', 'true');
  expect((await lockedDecks(page)).filter((id) => id === READY.id)).toHaveLength(1);

  await page.getByRole('button', { name: 'Test draw', exact: true }).click();
  await closeTwice('Test draw, Close', dialogButton(page, 'Close'));

  await open(`/decks/${VERSIONS.id}/history`);
  await page.getByRole('button', { name: 'View version 1', exact: true }).click();
  await expect(dialogButton(page, 'Restore')).toBeVisible();
  await still(page);
  await dialogButton(page, 'Restore').click();
  await expect(dialogs(page)).toContainText('Restore version 1?');
  await closeTwice('Restore', dialogButton(page, 'Restore'));
  await expect(page.locator('li.version')).toHaveCount(3);

  await open('/decks');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await closeTwice('Filters, Show n decks', dialogs(page).locator('.foot .show'));

  await open('/decks?import=1');
  const decks = await deckCount(page);
  await dialogs(page).locator('textarea').fill(seed.list);
  await dialogButton(page, 'Continue').click();
  await expect(page).toHaveURL(/\/decks$/);
  await closeTwice('Import deck, Save deck', dialogs(page).locator('.save-deck'));
  expect(await deckCount(page)).toBe(decks + 1);
});
