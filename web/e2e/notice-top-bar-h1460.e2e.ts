/**
 * SPEC-010 SYNC-161 (i) (H-1460; RJ 2026-12-25), ACs 137 to 139: on phones (40rem and below) a notice opens over the app's top
 * bar while no dialog is open, and keeps its place under the header while one is; above 40rem nothing changed.
 * Real card snapshot, signed-in look, Firebase blocked. The specs' example card Ion Arc is not in the snapshot, so
 * Fury Rune stands in for it. At the end, H-1759 (WISH-074, IMP-073): the longest import notice at 390, 375 and 320. The blocked Firebase raises "Couldn't sync." once per load: that is the notice that stays
 * until OK; the other tests close it first.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import type { UserDeck } from '../src/app/shared/storage/records';
import { SEEN_RELEASE, blockFirebase, buildSeed, noticeSettled, pressPauseOver, seedStorage, type Seed } from './fixtures';
import { dragsFromButton, expectFollowsBothWays, slowEntrance } from './notice-swipe';

const PHONES = [
  { width: 390, height: 844 },
  { width: 640, height: 844 },
];
/** SYNC-161 (f): the header (56 px) plus --space-2. */
const UNDER_HEADER = 64;

let seed: Seed;
test.beforeAll(async () => {
  const snap = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as { catalogVersion: string };
  const backend = new MemoryBackend();
  const now = Date.now();
  const at = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  const collection = { schemaVersion: 1 as const, updatedAt: at(0), catalogVersion: snap.catalogVersion, cards: {} };
  await stores.raw.collection.save(collection);
  await stores.raw.folders.save({ schemaVersion: 1, updatedAt: at(0), folders: [], placements: {}, copiesMigratedAt: at(0) });
  const entry = (id: string, cardKey: string, printingId: string, want: number, age: number) =>
    ({ id, cardKey, printingId, anyPrinting: true, want, fromDecks: {}, createdAt: at(age), updatedAt: at(age) });
  await stores.raw.wishlist.save({
    schemaVersion: 1,
    updatedAt: at(0),
    entries: [entry('w_e2e000', 'gust', 'OGN-169/298', 1, 0), entry('w_e2e001', 'fury rune', 'OGN-007/298', 2, 1)],
  });
  seed = { entries: Object.fromEntries(backend.data), collection, decks: [] };
});

const notice = (page: Page) => page.locator('mat-snack-bar-container');
const themeButton = (page: Page) => page.locator('.theme-toggle:visible');

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}
/** The element's box once its own enter animation has ended. */
const settledRect = (l: Locator): Promise<Rect> =>
  l.evaluate(async (e) => {
    await Promise.all(e.getAnimations().map((a) => a.finished.catch(() => undefined)));
    const r = e.getBoundingClientRect();
    return { top: r.top, left: r.left, width: r.width, height: r.height };
  });
/** The notice's box after it has come in. */
async function noticeRect(page: Page): Promise<Rect> {
  await expect(notice(page)).toHaveClass(/mat-snack-bar-container-enter/);
  return settledRect(notice(page));
}
const near = (a: number, b: number, what: string) => expect(Math.abs(a - b), `${what}: ${a} vs ${b}`).toBeLessThanOrEqual(1);
function sameBox(a: Rect, b: Rect, what: string): void {
  for (const k of ['top', 'left', 'width', 'height'] as const) near(a[k], b[k], `${what} ${k}`);
}

/** Opens `path` and waits for "Couldn't sync." */
async function open(page: Page, path: string, size: { width: number; height: number }, data = seed): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await seedStorage(page, data);
  await page.goto(path);
  await expect(notice(page)).toContainText("Couldn't sync.");
}

async function pressOk(page: Page): Promise<void> {
  await notice(page).getByRole('button', { name: 'OK', exact: true }).click();
  await expect(notice(page)).toHaveCount(0);
}

/** Removes Gust (below 64rem from its sheet or dialog, else from the sidebar); "Removed Gust." with Undo shows for 10 s. */
async function removeGust(page: Page): Promise<void> {
  await page.locator('app-wishlist-tile button.tile', { hasText: 'Gust' }).click();
  await page.getByRole('button', { name: 'Remove from wishlist' }).click();
  await expect(page.locator('mat-dialog-container')).toHaveCount(0);
  await expect(notice(page)).toContainText('Removed Gust.');
  await expect(notice(page).getByRole('button', { name: 'Undo' })).toBeVisible();
}

/** The notice lies wholly within the top bar, centred on it (the window less the 10 px kept for a scrollbar). */
async function expectInTopBar(page: Page): Promise<Rect> {
  const n = await noticeRect(page);
  const bar = await settledRect(page.locator('.header-row'));
  expect(n.top).toBeGreaterThanOrEqual(bar.top);
  expect(n.top + n.height).toBeLessThanOrEqual(bar.top + bar.height);
  near(n.left + n.width / 2, bar.left + bar.width / 2, 'notice centre');
  return n;
}

for (const size of PHONES) {
  test(`SYNC-161 (i) (1) / AC 137 (${size.width}): "Removed Gust." lies within the top bar; search, Sort and Filters take a click while it shows`, async ({ page }) => {
    await open(page, '/wishlist', size);
    await pressOk(page);
    await removeGust(page);
    const n = await expectInTopBar(page);
    const search = page.getByRole('searchbox', { name: 'Search' });
    const filters = page.getByRole('button', { name: 'Filters', exact: true });
    const sort = page.getByRole('button', { name: 'Sort by' });
    for (const l of [page.getByRole('heading', { level: 1 }), page.locator('#wish-count'), search, filters, sort])
      expect((await l.boundingBox())!.y).toBeGreaterThanOrEqual(n.top + n.height);

    await search.click();
    await expect(search).toBeFocused();
    await sort.click();
    await expect(page.getByRole('menuitemradio', { name: 'Name' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitemradio')).toHaveCount(0);
    await filters.click();
    await expect(page.locator('app-card-filters-sheet')).toBeVisible();
    await expect(notice(page)).toContainText('Removed Gust.'); // it showed all along
  });

  test(`SYNC-161 (i) (1) / AC 137 (${size.width}): a notice of two lines starts where the one-line notice does`, async ({ page }) => {
    await open(page, '/wishlist', size);
    await pressOk(page);
    await removeGust(page);
    const one = await expectInTopBar(page);
    // No notice is sure to wrap at both widths, so this one's text is made longer in place.
    await notice(page)
      .locator('app-notice .mat-mdc-snack-bar-label')
      .evaluate((label, chars) => (label.textContent = 'Removed Gust. '.repeat(chars / 14)), size.width === 390 ? 56 : 112);
    const two = await noticeRect(page);
    near(two.height, one.height + 20, 'one more 20 px line');
    near(two.top, one.top, 'top');
  });

  test(`SYNC-161 (i) (4) / AC 137 (${size.width}): a notice that stays until OK lies over the top bar until OK; then the theme button takes a click`, async ({ page }) => {
    await open(page, '/wishlist', size);
    await expectInTopBar(page);
    const button = (await themeButton(page).boundingBox())!;
    const covered = () =>
      page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('mat-snack-bar-container'), { x: button.x + button.width / 2, y: button.y + button.height / 2 });
    // At 640 the notice is narrower than the window and ends left of the theme button.
    if (size.width === 390) {
      expect(await covered()).toBe(true);
      await page.waitForTimeout(6_500); // longer than a success notice (6 s)
      expect(await covered()).toBe(true);
    }
    await pressOk(page);
    expect(await covered()).toBe(false);
    if (size.width === 390) await pressPauseOver(page); // SYNC-162 (i): the button lies under OK there
    const dark = await themeButton(page).getAttribute('aria-pressed');
    await themeButton(page).click();
    await expect(themeButton(page)).toHaveAttribute('aria-pressed', dark === 'true' ? 'false' : 'true');
  });
}

test('SYNC-161 (i) (1), (4) / COLL-118 (d) / H-1747 (390): on /collection with "Couldn\'t sync." showing, Select takes a click', async ({ page }) => {
  await open(page, '/collection', PHONES[0], await buildSeed());
  const n = await expectInTopBar(page);
  const select = page.getByRole('button', { name: 'Select cards', exact: true });
  expect((await select.boundingBox())!.y).toBeGreaterThanOrEqual(n.top + n.height);
  await select.click();
  await expect(page.getByRole('button', { name: 'Done', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(notice(page)).toContainText("Couldn't sync."); // it showed all along
});

test('SYNC-161 (h), (i) (2) / AC 138 (390): the Filters sheet moves the notice under the header and back; the sheet has the same box without a notice', async ({ page }) => {
  await open(page, '/wishlist', PHONES[0]);
  await pressOk(page);
  await removeGust(page);
  await expectInTopBar(page);
  const pane = page.locator('.cdk-overlay-pane:has(app-card-filters-sheet)');
  const openFilters = async () => {
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    await expect(pane).toBeVisible();
    return settledRect(pane);
  };
  const withNotice = await openFilters();
  near((await noticeRect(page)).top, UNDER_HEADER, 'notice top with the sheet open');
  await page.keyboard.press('Escape');
  await expect(pane).toHaveCount(0);
  await expectInTopBar(page);

  await notice(page).getByRole('button', { name: 'Undo' }).click();
  await expect(notice(page)).toHaveCount(0);
  sameBox(await openFilters(), withNotice, 'Filters sheet');
  await expect(notice(page)).toHaveCount(0);
});

test('SYNC-161 (i) (2) / AC 138 (390): a notice that first shows while a dialog is open opens under the header', async ({ page }) => {
  await open(page, '/collection', PHONES[0], await buildSeed());
  await pressOk(page);
  await page.locator('app-collection-tile button').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hide from friends' }).click();
  await expect(notice(page)).toContainText('Hidden from friends.');
  near((await noticeRect(page)).top, UNDER_HEADER, 'notice top');
});

for (const size of [
  { width: 641, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`SYNC-161 (a), (f) / AC 139 (${size.width}): "Removed Gust." is just below the header, as before`, async ({ page }) => {
    await open(page, '/wishlist', size);
    await pressOk(page);
    await removeGust(page);
    const n = await noticeRect(page);
    const header = await settledRect(page.locator('.site-header'));
    near(n.top, UNDER_HEADER, 'notice top');
    expect(n.top).toBeGreaterThanOrEqual(header.top + header.height);
    if (size.width === 1440) {
      const column = await settledRect(page.locator('.workspace'));
      near(n.left + n.width / 2, column.left + column.width / 2, 'notice centre');
    }
  });
}

/** The seed plus two decks short of Gust and Fury Rune, and Any entries that an import of those and Abandon removes. */
async function importSeed(): Promise<Seed> {
  const backend = new MemoryBackend();
  for (const [k, v] of Object.entries(seed.entries)) backend.data.set(k, v);
  const stores = createBrowserStores(backend, { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  const at = new Date().toISOString();
  // One owned card, so the page has its title, search and filters.
  const collection = { ...seed.collection, cards: { 'acceptable losses': { quantity: 1, byPrinting: { 'OGN-179/298': 1 } } } };
  await stores.raw.collection.save(collection);
  const deck = (n: number, over: Partial<UserDeck>): UserDeck => ({
    schemaVersion: 1, id: `00000000-0000-4000-8000-00000000000${n}`, name: `Short deck ${n}`, format: 'standard',
    source: { kind: 'user', text: null, url: null }, sourceFormat: 'manual', notes: '', createdAt: at, updatedAt: at,
    catalogVersion: collection.catalogVersion, legend: null, champion: null, main: [], sideboard: [], runes: [], battlefields: [], ...over,
  });
  await stores.raw.decks.put(deck(1, { main: [{ cardKey: 'gust', name: 'Gust', qty: 3 }] }));
  await stores.raw.decks.put(deck(2, { runes: [{ cardKey: 'fury rune', name: 'Fury Rune', qty: 7 }] }));
  const wish = (await stores.raw.wishlist.load())!;
  const abandon = { ...wish.entries[0], id: 'w_e2e002', cardKey: 'abandon', printingId: 'UNL-131/219' };
  await stores.raw.wishlist.save({ ...wish, entries: [...wish.entries, abandon] });
  return { entries: Object.fromEntries(backend.data), collection, decks: [] };
}

/** The whole text shows (no scrolling inside the notice), and the notice and its buttons are inside the window. */
async function expectNotCutOff(page: Page, what: string): Promise<void> {
  const cut = await notice(page).evaluate((n) => {
    const labels = [...n.querySelectorAll('.mat-mdc-snack-bar-label')]; // Material's box and the app's own inside it
    const out = (e: Element) => {
      const r = e.getBoundingClientRect();
      return r.left < 0 || r.top < 0 || r.right > document.documentElement.clientWidth || r.bottom > innerHeight;
    };
    return {
      text: labels.some((l) => l.scrollHeight > l.clientHeight + 1 || l.scrollWidth > l.clientWidth + 1),
      outside: [n, ...n.querySelectorAll('button')].filter(out).map((e) => e.textContent),
    };
  });
  expect(cut, what).toEqual({ text: false, outside: [] });
}

/** The page's controls (not the top bar's, SYNC-161 (i)) that the notice lies over. */
const coveredControls = (page: Page): Promise<string[]> =>
  notice(page).evaluate((n) => {
    const a = n.getBoundingClientRect();
    return [...document.querySelectorAll('main :is(a, button, input, select, textarea, [role="button"], [role="link"])')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return e.checkVisibility() && r.width > 1 && r.height > 1 && r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top;
      })
      .map((e) => e.getAttribute('aria-label') ?? (e.textContent?.trim() || e.tagName));
  });

/** The longest import notice, on the Collection; `opening`: while its opening animation, slowed down, still runs. */
async function importNotice(page: Page, width: number, opening = false): Promise<void> {
  await open(page, '/collection', { width, height: 844 }, await importSeed());
  await pressOk(page);
  if (opening) await slowEntrance(page);
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem', { name: 'Paste' }).click();
  const dialog = page.locator('mat-dialog-container');
  await dialog.locator('textarea').fill('14 Gust\n14 Fury Rune\n14 Abandon');
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await pressPauseOver(page);
  await dialog.getByRole('button', { name: 'Add cards' }).click();
  await pressPauseOver(page);
  await page.getByRole('button', { name: 'Add and fill decks' }).click();
  await expect(notice(page).locator('app-notice .mat-mdc-snack-bar-label')).toHaveText(
    'Added 42 copies of 3 cards. 10 copies went into 2 decks. 3 cards removed from your wishlist: you have them now.',
  );
  await expect(dialog).toHaveCount(0);
  if (!opening) await noticeRect(page);
}

/** A touch swipe to the left over `share` of the notice's width (CDP touch events, as in notice-dialog.e2e.ts). */
async function swipeAway(page: Page, share: number): Promise<void> {
  const box = (await notice(page).boundingBox())!;
  const [x, y] = [box.x + box.width * 0.8, box.y + box.height / 2];
  const cdp = await page.context().newCDPSession(page);
  const at = (type: 'touchStart' | 'touchMove' | 'touchEnd', px: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y, id: 1 }] });
  await at('touchStart', x);
  for (let i = 1; i <= 8; i++) {
    await at('touchMove', x - (box.width * share * i) / 8);
    await page.waitForTimeout(40);
  }
  // H-1901: with the finger still down, the notice is where the finger took it.
  await expect.poll(async () => Math.abs((await notice(page).boundingBox())!.x - (box.x - box.width * share)), { timeout: 2_000 }).toBeLessThanOrEqual(2);
  await at('touchEnd', x - box.width * share);
  await cdp.detach();
}

for (const width of [390, 375, 320]) {
  // RJ, 2026-12-25: the longest notice may cover the collection's name, Select, Tags and Export until it goes away.
  test(`IMP-073, WISH-074 / H-1759 (${width}): the import notice with the deck and wishlist sentences isn't cut off and leaves Search, Filters and Sort free; Undo works`, async ({ page }) => {
    await importNotice(page, width);
    await expectNotCutOff(page, 'import notice');
    for (const free of [page.getByRole('searchbox', { name: 'Search', exact: true }), page.getByRole('button', { name: 'Filters', exact: true }), page.getByRole('button', { name: 'Sort by' })]) await expect(free).toBeVisible();
    const covered = await coveredControls(page);
    expect(covered.filter((name) => !['Location: Master collection', 'Select cards', 'Tags', 'Export CSV'].includes(name))).toEqual([]);
    await noticeSettled(page);
    await notice(page).getByRole('button', { name: 'Undo' }).click();
    await expect(notice(page).filter({ hasText: 'Import undone.' })).toBeVisible();
    await expect(notice(page)).toHaveCount(1); // the import notice has left
    await expect(page.locator('app-collection-tile')).toHaveCount(1); // only the seed's card again
  });

  test.describe('touch', () => {
    test.use({ hasTouch: true });

    test(`SYNC-162 (c) / AC 146 / H-1759, H-1901 (${width}): the import notice follows a swipe and closes, frees the controls under it and undoes nothing`, async ({ page }) => {
      await importNotice(page, width);
      await swipeAway(page, 0.5);
      await expect(notice(page)).toHaveCount(0);
      await page.getByRole('button', { name: 'Select cards' }).click({ trial: true });
      await expect(page.locator('app-collection-tile')).toHaveCount(4); // the seed's card and the three imported ones
    });
  });

  test(`TRADE-113, WISH-074 / H-1759 (${width}): the text of an accepted trade with the wishlist sentence isn't cut off`, async ({ page }) => {
    // A trade needs the emulators (trades-two-user.emu.ts), so its text is put in the same notice component here.
    await open(page, '/wishlist', { width, height: 844 });
    await notice(page)
      .locator('app-notice .mat-mdc-snack-bar-label')
      .evaluate((label) => (label.textContent = 'Done. 42 cards in your Card Inbox. Jinx Aggro is now 2 copies short. 3 cards removed from your wishlist: you have them now.'));
    await noticeRect(page);
    await expectNotCutOff(page, 'trade notice');
  });
}

/** AC 146's three notices, each shown the way a user gets it, over the top bar. */
const DRAGGED: { name: string; show: (page: Page, opening: boolean) => Promise<void> }[] = [
  {
    name: '"Test data loaded."',
    show: async (page, opening) => {
      await blockFirebase(page.context());
      await page.setViewportSize(PHONES[0]);
      await page.goto('/collection'); // signed out: the set goes into memory only
      await page.locator('app-sign-in-panel').getByRole('button', { name: 'Load test data' }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel(/Small/).check();
      if (opening) await slowEntrance(page);
      await dialog.getByRole('button', { name: 'Load' }).click();
      await expect(notice(page)).toContainText('Test data loaded.');
      await expect(page.locator('mat-dialog-container')).toHaveCount(0);
    },
  },
  {
    name: 'an Undo notice ("Removed Gust.")',
    show: async (page, opening) => {
      await open(page, '/wishlist', PHONES[0]);
      await pressOk(page);
      if (opening) await slowEntrance(page);
      await removeGust(page);
    },
  },
  { name: 'the longest import notice', show: (page, opening) => importNotice(page, 390, opening) },
];

test.describe('touch: the notice follows the finger (H-1905)', () => {
  test.use({ hasTouch: true });

  for (const { name, show } of DRAGGED) {
    for (const opening of [true, false]) {
      test(`SYNC-162 (c) / AC 146 / H-1901 (390): ${name}, dragged ${opening ? 'while it opens' : 'after 2 s'}, is 60 px right, then 60 px left of its place under the finger, and stays open`, async ({ page }) => {
        await show(page, opening);
        await expectFollowsBothWays(page, notice(page), opening);
      });
    }
  }

  test('SYNC-162 (c) / AC 148 / H-1901 (390): "Removed Gust." dragged from its Undo, short or past the threshold, undoes nothing: past it the notice follows and closes, and Gust stays removed', async ({ page }) => {
    await open(page, '/wishlist', PHONES[0]);
    await pressOk(page);
    await removeGust(page);
    await noticeRect(page);
    await dragsFromButton(page, notice(page), notice(page).getByRole('button', { name: 'Undo' }));
    await page.waitForTimeout(300);
    await expect(page.locator('app-wishlist-tile')).toHaveCount(1); // Fury Rune
    await expect(page.locator('app-wishlist-tile', { hasText: 'Gust' })).toHaveCount(0);
  });
});
