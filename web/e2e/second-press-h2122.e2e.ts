/**
 * H-2122, H-2123 (sweep 2026-12-26, Collection Add 1 and 2): a real double press on a final Add button, 130 ms apart in the same
 * place, is one press. It answers no "Fill your decks?", skips no scanner review (IMP-084 (a)) and lands on no tab under a sheet
 * that has closed. H-2124 (finding 3): a press on the sheet's X just after Add does not undo it.
 * Real card snapshot, Firebase blocked. Time, distance and keyboard: second-press.spec.ts, notice-snack-bar.spec.ts.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import type { StoredCollection, UserDeck } from '../src/app/shared/storage/records';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { installFakeCamera } from './fake-camera';
import { SEEN_RELEASE, blockFirebase, dismissNotice, noticeSettled, pressPauseOver, seedStorage, type Seed } from './fixtures';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
/** The only deck: 3 Gust short. No deck uses Kai'Sa. */
const DECK_ID = '00000000-0000-4000-8000-000000000001';
const GUST = { number: '169', key: 'gust' };
const KAISA = { number: '39', key: 'kaisa survivor' };

let seed: Seed;
test.beforeAll(async () => {
  const snap = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as { catalogVersion: string };
  const backend = new MemoryBackend();
  const now = Date.now();
  const at = new Date(now).toISOString();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  const collection = {
    schemaVersion: 1 as const,
    updatedAt: at,
    catalogVersion: snap.catalogVersion,
    cards: { 'acceptable losses': { quantity: 1, byPrinting: { 'OGN-179/298': 1 } } },
  };
  await stores.raw.collection.save(collection);
  await stores.raw.folders.save({ schemaVersion: 1, updatedAt: at, folders: [], placements: {}, copiesMigratedAt: at });
  const deck: UserDeck = {
    schemaVersion: 1, id: DECK_ID, name: 'Short deck', format: 'standard', source: { kind: 'user', text: null, url: null }, sourceFormat: 'manual',
    notes: '', createdAt: at, updatedAt: at, catalogVersion: snap.catalogVersion, legend: null, champion: null,
    main: [{ cardKey: 'gust', name: 'Gust', qty: 3 }], sideboard: [], runes: [], battlefields: [],
  };
  await stores.raw.decks.put(deck);
  seed = { entries: Object.fromEntries(backend.data), collection, decks: [] };
});

const checklist = (page: Page) => page.locator('app-set-checklist-dialog');
const search = (page: Page) => page.locator('app-collection-add-dialog');
const notice = (page: Page) => page.locator('mat-snack-bar-container');
const owned = (page: Page, key: string) =>
  page.evaluate(([k, c]) => (JSON.parse(localStorage.getItem(k) ?? 'null') as StoredCollection | null)?.cards[c]?.quantity ?? 0, [STORAGE_KEYS.collection, key] as const);
/** The copies of Gust that stand in the deck. */
const inDeck = (page: Page) =>
  page.evaluate((k) => {
    const deck = JSON.parse(localStorage.getItem(k) ?? 'null') as { copies?: Record<string, Record<string, number>> };
    return Object.values(deck.copies?.['gust'] ?? {}).reduce((a, n) => a + n, 0);
  }, `${STORAGE_KEYS.deckPrefix}${DECK_ID}`);

/** The Collection with its Add menu's `item` pressed. */
async function openWay(page: Page, size: { width: number; height: number }, item: string): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
  await expect(notice(page)).toContainText("Couldn't sync.");
  await dismissNotice(page);
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem', { name: item }).click();
}

/** The Set checklist with one copy of `card` of Origins on its list. */
async function openChecklist(page: Page, size: { width: number; height: number }, card: { number: string }): Promise<void> {
  await openWay(page, size, 'Set checklist');
  await checklist(page).locator('.set-select').click();
  await page.getByRole('option', { name: /^Origins\s*,/ }).click();
  const box = checklist(page).getByRole('textbox', { name: 'Card number. Enter adds 1.' });
  await box.fill(card.number);
  await box.press('Enter');
  await expect(checklist(page).locator('.commit')).toHaveText('Add 1 copy');
}

/** Search for a card with one copy of the printing on its list. */
async function openSearch(page: Page, size: { width: number; height: number }, query: string, printingId: string): Promise<void> {
  await openWay(page, size, 'Search for a card');
  await search(page).getByRole('searchbox', { name: 'Search' }).fill(query);
  const result = search(page).locator(`li.result[data-printing="${printingId}"]`);
  await result.hover();
  await result.locator('.half--add').click();
  await expect(search(page).locator('.commit')).toHaveText('Add 1 copy');
}

interface Spot {
  x: number;
  y: number;
}
async function middleOf(l: Locator): Promise<Spot> {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
/** What a press at the spot would reach now. */
const under = (page: Page, at: Spot) =>
  page.evaluate(({ x, y }) => {
    const e = document.elementFromPoint(x, y);
    if (e?.closest('.tab-bar')) return 'the tab bar';
    if (e?.closest('.cdk-overlay-backdrop')) return 'the backdrop';
    return e?.closest('button')?.textContent?.trim() ?? e?.tagName ?? '';
  }, at);

/**
 * Presses the places one after another, `gap` ms apart, as a hand does: nothing waits for the page in between, so a slow page
 * gets the presses at the same times.
 */
async function pressBoth(page: Page, first: Spot, second: Spot = first, gap = 130, touch = false): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const press = ({ x, y }: Spot, clickCount: number) =>
    touch
      ? [
          cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }),
          cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
        ]
      : [
          cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }),
          cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount }),
          cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount }),
        ];
  const sent = press(first, 1);
  await new Promise((r) => setTimeout(r, gap));
  sent.push(...press(second, second === first ? 2 : 1));
  await Promise.all(sent);
  await cdp.detach();
}

for (const size of [DESKTOP, PHONE]) {
  test(`SPEC-003 IMP-081 / SEARCH-078 / H-2122 (${size.width}): Set checklist, Add pressed twice: "Fill your decks?" stays unanswered; one press after it answers`, async ({ page }) => {
    await openChecklist(page, size, GUST);
    const add = await middleOf(checklist(page).locator('.commit'));
    await pressBoth(page, add);
    await expect(checklist(page).locator('.fill-heading')).toHaveText('Fill your decks?');
    await pressPauseOver(page);
    expect(await under(page, add)).toBe('Add and fill decks'); // where the second press landed
    await expect(checklist(page).locator('.fill-heading')).toBeVisible();
    expect([await owned(page, GUST.key), await inDeck(page)]).toEqual([0, 0]);
    await page.mouse.click(add.x, add.y);
    await expect(checklist(page)).toHaveCount(0);
    await expect(notice(page)).toContainText('Added 1 copy of 1 card. 1 copy went into 1 deck.');
    expect([await owned(page, GUST.key), await inDeck(page)]).toEqual([1, 1]);
  });

  test(`SPEC-003 IMP-081 / SEARCH-065 / H-2122 (${size.width}): Search for a card, Add pressed twice: "Fill your decks?" stays unanswered`, async ({ page }) => {
    await openSearch(page, size, 'gust', 'OGN-169/298');
    await pressBoth(page, await middleOf(search(page).locator('.commit')));
    await expect(search(page).locator('.fill-heading')).toHaveText('Fill your decks?');
    await pressPauseOver(page);
    await expect(search(page).locator('.fill-heading')).toBeVisible();
    expect([await owned(page, GUST.key), await inDeck(page)]).toEqual([0, 0]);
    await search(page).getByRole('button', { name: 'Add without filling' }).click();
    await expect(search(page)).toHaveCount(0);
    expect([await owned(page, GUST.key), await inDeck(page)]).toEqual([1, 0]);
  });

  test(`SPEC-003 IMP-081 / H-2122 (${size.width}): a pasted list, Continue and then Add cards pressed twice: the review and "Fill your decks?" each stay until they get their own press`, async ({ page }) => {
    await openWay(page, size, 'Paste');
    const dialog = page.locator('mat-dialog-container');
    await dialog.locator('textarea').fill('1 Gust');
    await pressBoth(page, await middleOf(dialog.getByRole('button', { name: 'Continue' })));
    const add = dialog.getByRole('button', { name: 'Add cards' });
    await expect(add).toBeVisible();
    await pressPauseOver(page);
    await expect(add).toBeVisible();
    await pressBoth(page, await middleOf(add));
    await expect(dialog.locator('.fill-heading')).toHaveText('Fill your decks?');
    await pressPauseOver(page);
    await expect(dialog.locator('.fill-heading')).toBeVisible();
    expect([await owned(page, GUST.key), await inDeck(page)]).toEqual([0, 0]);
    await dialog.getByRole('button', { name: 'Add without filling' }).click();
    await expect(dialog).toHaveCount(0);
    expect([await owned(page, GUST.key), await inDeck(page)]).toEqual([1, 0]);
  });

  test(`SPEC-003 IMP-084 (a) / H-2122 (${size.width}): the scanner, Add pressed twice: the review stays open with nothing added; Add cards adds the cards once`, async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('rift.scan-list.e2e-local-only-user', JSON.stringify({ v: 1, lines: [{ p: 'OGN-039/298', n: 2 }] })));
    await installFakeCamera(page, { fixed: true });
    await openWay(page, size, 'Scan cards');
    const button = page.locator('app-scan-screen').getByRole('button', { name: 'Add 2 copies' });
    await expect(button).toBeEnabled({ timeout: 60_000 });
    await page.waitForTimeout(400); // the screen has settled
    const add = await middleOf(button);
    await pressBoth(page, add);
    const review = page.getByRole('dialog', { name: 'Add to your collection' });
    await expect(review.locator('.review-heading')).toHaveText('Check the cards');
    await pressPauseOver(page);
    expect(await under(page, add)).toBe(size === PHONE ? 'Add cards' : 'the backdrop');
    await expect(review.locator('.review-heading')).toBeVisible();
    expect(await owned(page, KAISA.key)).toBe(0);
    await review.getByRole('button', { name: 'Add cards' }).click();
    await expect(page.locator('app-scan-screen')).toHaveCount(0);
    await expect(notice(page)).toContainText('Added 2 copies of 1 card.');
    expect(await owned(page, KAISA.key)).toBe(2);
  });
}

/** After the double press: the sheet is gone, the cards are in once and Collection still shows, though a tab lies there now. */
async function staysOnCollection(page: Page, dialog: Locator, add: Spot): Promise<void> {
  await expect(dialog).toHaveCount(0);
  await expect(notice(page)).toContainText('Added 1 copy of 1 card.');
  await pressPauseOver(page);
  expect(await under(page, add)).toBe('the tab bar');
  expect(new URL(page.url()).pathname).toBe('/collection');
  await expect(page.getByRole('menu')).toHaveCount(0);
  expect(await owned(page, KAISA.key)).toBe(1);
}

test('SEARCH-078 / H-2123 (390): Set checklist, Add pressed twice for a card no deck needs: Collection stays; a press on the tab bar after it works', async ({ page }) => {
  await openChecklist(page, PHONE, KAISA);
  const add = await middleOf(checklist(page).locator('.commit'));
  await pressBoth(page, add);
  await staysOnCollection(page, checklist(page), add);
  await page.locator('.tab-bar').getByRole('link', { name: 'Decks' }).click();
  await expect(page).toHaveURL(/\/decks$/);
});

test('SEARCH-065 / H-2123 (390): Search for a card, Add pressed twice for a card no deck needs: Collection stays', async ({ page }) => {
  await openSearch(page, PHONE, "kai'sa, survivor", 'OGN-039/298');
  const add = await middleOf(search(page).locator('.commit'));
  await pressBoth(page, add);
  await staysOnCollection(page, search(page), add);
});

test('SPEC-003 IMP-073 / SEARCH-078 (d) / H-2124 (390): Add and then a press where the X was: the add stays; after the pause the same press undoes it', async ({ page }) => {
  await openChecklist(page, PHONE, KAISA);
  const add = await middleOf(checklist(page).locator('.commit'));
  const x = await middleOf(checklist(page).getByRole('button', { name: 'Close', exact: true }));
  await pressBoth(page, add, x, 300);
  await expect(checklist(page)).toHaveCount(0);
  await expect(notice(page)).toContainText('Added 1 copy of 1 card.');
  await noticeSettled(page);
  await expect(notice(page)).toContainText('Added 1 copy of 1 card.');
  expect(await owned(page, KAISA.key)).toBe(1);
  expect(await under(page, x)).toBe('Undo'); // where that press landed
  await page.mouse.click(x.x, x.y);
  await expect(notice(page).filter({ hasText: 'Import undone.' })).toBeVisible();
  await expect.poll(() => owned(page, KAISA.key)).toBe(0);
});

test('SPEC-003 IMP-073 / H-2124 (390): Enter on Undo works at once', async ({ page }) => {
  await openChecklist(page, PHONE, KAISA);
  await checklist(page).locator('.commit').click();
  await notice(page).getByRole('button', { name: 'Undo' }).press('Enter');
  await expect(notice(page).filter({ hasText: 'Import undone.' })).toBeVisible();
  await expect.poll(() => owned(page, KAISA.key)).toBe(0);
});

test.describe('touch', () => {
  test.use({ hasTouch: true });

  test('SEARCH-078 / H-2123 (390): the same with two taps', async ({ page }) => {
    await openChecklist(page, PHONE, KAISA);
    const add = await middleOf(checklist(page).locator('.commit'));
    await pressBoth(page, add, add, 130, true);
    await staysOnCollection(page, checklist(page), add);
  });
});
