/**
 * H-1027 (SPEC-014 0.4.21 SEARCH-036, AC 22; SPEC-007 0.27 COLL-044; RJ 2026-12-09: "1021 just collection. It'll only
 * affect the collection search and deck card search. Not wishlist card search"): the "Your tags" filter in a real
 * browser on the Large test set, signed in locally (fixtures). No screen creates tags today, so the account's tag record
 * is seeded: "Trade bait" on one owned printing of two cards, "Collector" on the first, "Old deck" on a printing no one
 * owns (dormant). Collection (1440 and 390) and the deck editor (1440) show the group under More; the Wishlist does not.
 */
import { expect, test, type Page } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { generateLargeSample } from '../src/app/shared/collection/sample-data';
import type { StoredTags, Tag } from '../src/app/shared/storage/records';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

const TRADE = 't_trade1';
const COLLECTOR = 't_coll01';
const OLD = 't_old001';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const tag = (id: string, label: string, excludeFromDecks = false): Tag => ({
  id,
  label,
  key: label.toLowerCase(),
  colour: null,
  excludeFromDecks,
  createdAt: '2026-12-01T00:00:00.000Z',
});

interface Tagged {
  seed: Seed;
  /** The two tagged entries (`p:<printingId>`) and their card names. */
  a: { entry: string; name: string };
  b: { entry: string; name: string };
}

/** The Large set plus a tag record with the AC 22 shape (kept beside any tags the test set already has). */
async function taggedSeed(opts: { wishlist?: number } = {}): Promise<Tagged> {
  const seed = await buildSeed(opts);
  const catalog = generateLargeSample(5000).catalog;
  const owned = Object.entries(seed.collection.cards)
    .map(([cardKey, rec]) => ({ cardKey, pid: Object.keys(rec.byPrinting).find((p) => rec.byPrinting[p] > 0) }))
    .filter((x): x is { cardKey: string; pid: string } => !!x.pid && !!catalog.printings[x.pid]);
  const [a, b] = owned;
  const old: StoredTags | null = seed.entries[STORAGE_KEYS.tags] ? JSON.parse(seed.entries[STORAGE_KEYS.tags]) : null;
  const tags: StoredTags = {
    schemaVersion: 3,
    updatedAt: old?.updatedAt ?? new Date().toISOString(),
    tags: [...(old?.tags ?? []), tag(TRADE, 'Trade bait'), tag(COLLECTOR, 'Collector', true), tag(OLD, 'Old deck')],
    assignments: {
      ...(old?.assignments ?? {}),
      [`p:${a.pid}`]: [...(old?.assignments[`p:${a.pid}`] ?? []), TRADE, COLLECTOR],
      [`p:${b.pid}`]: [...(old?.assignments[`p:${b.pid}`] ?? []), TRADE],
      'p:never-owned-printing': [OLD],
    },
  };
  seed.entries[STORAGE_KEYS.tags] = JSON.stringify(tags);
  return {
    seed,
    a: { entry: `p:${a.pid}`, name: catalog.cards[a.cardKey].name },
    b: { entry: `p:${b.pid}`, name: catalog.cards[b.cardKey].name },
  };
}

test('SEARCH-036 AC 22a, 22j, 22k (H-1027) Collection 1440: Your tags under More, Tag chip, tag=<id> URL, unknown id notice', async ({
  page,
  context,
}) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const { seed, a, b } = await taggedSeed();
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible();

  const bar = page.locator('app-card-search');
  await bar.locator('.filter-button[data-group="more"]').click();
  const menu = page.locator('.mat-mdc-menu-panel');
  await expect(menu.getByText('Your tags', { exact: true })).toBeVisible();
  await expect(menu.getByRole('menuitemcheckbox', { name: /^Collector\s*1$/ })).toBeVisible();
  await expect(menu.getByRole('menuitemcheckbox', { name: /^Trade bait\s*2$/ })).toBeVisible();
  await expect(menu.getByRole('menuitemcheckbox', { name: /Old deck|Untagged/ })).toHaveCount(0);
  await menu.getByRole('menuitemcheckbox', { name: /^Trade bait/ }).click();
  await page.keyboard.press('Escape');

  await expect(bar.getByRole('button', { name: 'Remove filter: Tag: Trade bait' })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/collection\\?tag=${TRADE}$`));
  const tiles = page.locator('app-collection-tile');
  await expect(tiles).toHaveCount(2);
  await expect(page.locator(`[data-entry="${a.entry}"]`)).toBeVisible();
  await expect(page.locator(`[data-entry="${b.entry}"]`)).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('collection-1440-tag.png') });

  // AC 22k: Clear all drops the tag.
  await bar.getByRole('button', { name: 'Clear all' }).click();
  await expect(bar.locator('.chip')).toHaveCount(0);
  await expect(page).toHaveURL(/\/collection$/);

  // AC 22j (delete) / SEARCH-043: an id that is not in the account's tags is dropped with the notice.
  await page.goto(`/collection?tag=t_zzzzzz`);
  await expect(page.getByText('1 filter value not found and was ignored')).toBeVisible();
  await expect(page).toHaveURL(/\/collection$/);
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('SEARCH-036 AC 22a (H-1027) Collection 390: Your tags in the Filters sheet', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const { seed } = await taggedSeed();
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const sheet = page.locator('app-card-filters-sheet');
  await sheet.locator('.more-toggle').click();
  await expect(sheet.getByRole('heading', { name: 'Your tags', exact: true })).toBeVisible();
  await sheet.getByRole('checkbox', { name: /^Trade bait/ }).click();
  await sheet.locator('.footer .show').click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Remove filter: Tag: Trade bait' })).toBeVisible();
  await expect(page.locator('app-collection-tile')).toHaveCount(2);
  await page.screenshot({ path: test.info().outputPath('collection-390-tag.png') });
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('SEARCH-036 AC 22b (H-1027) deck editor 1440: Your tags matches cards by an owned printing; gone after reopening', async ({
  page,
  context,
}) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const { seed, a, b } = await taggedSeed();
  await seedStorage(page, seed);
  await page.goto(`/decks/${OPEN_DECK_ID}/edit`);
  await expect(page.locator('app-editor-result').first()).toBeVisible();

  const bar = page.locator('app-card-search');
  await bar.locator('.filter-button[data-group="more"]').click();
  const menu = page.locator('.mat-mdc-menu-panel');
  await expect(menu.getByText('Your tags', { exact: true })).toBeVisible();
  await expect(menu.getByRole('menuitemcheckbox', { name: /^Collector\s*1$/ })).toBeVisible();
  await menu.getByRole('menuitemcheckbox', { name: /^Trade bait\s*2$/ }).click();
  await page.keyboard.press('Escape');
  await expect(bar.getByRole('button', { name: 'Remove filter: Tag: Trade bait' })).toBeVisible();
  const results = page.locator('app-editor-result');
  await expect(results).toHaveCount(2);
  const names = (await results.locator('.name').allTextContents()).map((s) => s.trim()).sort();
  expect(names).toEqual([a.name, b.name].sort());
  await page.screenshot({ path: test.info().outputPath('editor-1440-tag.png') });

  // SEARCH-072: the selection lives in the editor's state only.
  await page.goto(`/decks/${OPEN_DECK_ID}`);
  await page.goto(`/decks/${OPEN_DECK_ID}/edit`);
  await expect(page.locator('app-editor-result').first()).toBeVisible();
  await expect(bar.getByRole('button', { name: /^Remove filter: Tag:/ })).toHaveCount(0);
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('SEARCH-036 AC 22f (H-1027) Wishlist page and Add cards: no Your tags group; tag= ignored without a notice', async ({
  page,
  context,
}) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const { seed } = await taggedSeed({ wishlist: 5 });
  await seedStorage(page, seed);
  await page.goto(`/wishlist?tag=${TRADE}`);
  const bar = page.locator('app-card-search').first();
  await expect(bar).toBeVisible();
  await bar.locator('.filter-button[data-group="more"]').click();
  const menu = page.locator('.mat-mdc-menu-panel');
  await expect(menu).toBeVisible();
  await expect(menu.getByText('Your tags', { exact: true })).toHaveCount(0);
  await expect(menu.getByRole('menuitemcheckbox', { name: /Trade bait/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByText(/filter value.* not found/)).toHaveCount(0);

  await page.getByRole('button', { name: 'Add cards' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add cards' });
  await expect(dialog.locator('li.result').first()).toBeVisible();
  await dialog.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.locator('.mat-mdc-menu-panel').last()).toBeVisible();
  await expect(page.getByText('Your tags', { exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});
