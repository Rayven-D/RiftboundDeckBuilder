/**
 * H-1010 (SEARCH-016, SPEC-014 0.4.17 AC 20; RJ 2026-12-09: "searching for legend tags like  ksante or ahri will pull up
 * their legend and champion units"): a card search box on the real card snapshot (data/cards.json) finds a card by its
 * Riot tag, alongside the name search. Checked in the Wishlist Add cards dialog, signed in locally with no collection,
 * so the app reads the bundled snapshot (the Large test set's generated catalog has no tags). "ahri" lists Nine-Tailed
 * Fox, the three Ahri units and Fox-Fire; "K'Sante" lists Pride of Nazumah, the two K'Sante units and Ntofo Strikes;
 * "ahr" (a prefix) finds the Ahri units by name only. The other hosts share the matcher (unit tests, card-tag.spec.ts).
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, seedStorage } from './fixtures';

// H-1412: Legends show their friendlyName (`Ahri, Nine-Tailed Fox`).
const AHRI = ['Ahri, Alluring', 'Ahri, Confident', 'Ahri, Inquisitive', 'Ahri, Nine-Tailed Fox', 'Fox-Fire'];
const KSANTE = ["K'Sante, Courageous", "K'Sante, Dauntless", "K'Sante, Pride of Nazumah", 'Ntofo Strikes'];
/** SEARCH-017 AC 21b (H-1020): the snapshot's `masteryi` cards (tag or championTag), 2026-12-09. */
const MASTER_YI = [
  'Alpha Strike',
  'Highlander',
  'Master Yi, Honed',
  'Master Yi, Meditative',
  'Master Yi, Tempered',
  'Master Yi, Unstoppable',
  'Master Yi, Wuju Bladesman',
  'Master Yi, Wuju Master',
];

async function search(page: Page, text: string, count: number): Promise<string[]> {
  const dialog = page.getByRole('dialog', { name: 'Add cards' });
  await dialog.getByRole('searchbox', { name: 'Search', exact: true }).fill(text);
  const adds = dialog.locator('li.result [data-add]');
  await expect(adds).toHaveCount(count);
  const labels = await adds.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''));
  return labels.map((l) => l.replace(/^Add 1 /, '').replace(/ to wishlist$/, '')).sort();
}

test("SEARCH-016 AC 20a, 20b, 20d (H-1010) Wishlist Add cards on the real snapshot: ahri and K'Sante find the Legend, champion units and spell by tag", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await blockFirebase(page.context());
  await page.setViewportSize({ width: 1440, height: 900 });
  const seed = await buildSeed();
  // Signed in (sync log) but no collection, decks or test marker: the catalog is the bundled snapshot.
  const entries = Object.fromEntries(Object.entries(seed.entries).filter(([k]) => k.endsWith('syncLog')));
  await seedStorage(page, { ...seed, entries });
  await page.goto('/wishlist');
  await page.getByRole('button', { name: 'Add cards' }).first().click();
  await expect(page.getByRole('dialog', { name: 'Add cards' }).locator('li.result').nth(1)).toBeVisible();

  expect(await search(page, 'ahri', AHRI.length)).toEqual(AHRI);
  expect(await search(page, "K'Sante", KSANTE.length)).toEqual(KSANTE);
  expect(await search(page, 'KSANTE', KSANTE.length)).toEqual(KSANTE);
  // Whole tag only: the Ahri units by name, and (H-1412, CARD-038) the Legend by its friendlyName.
  // The K'Sante list before it also has 4 rows, so poll until the new results are in.
  await expect.poll(() => search(page, 'ahr', 4)).toEqual(AHRI.slice(0, 4));
  expect(errors).toEqual([]);
});

test('SEARCH-017 AC 21a, 21b (H-1020) Wishlist Add cards on the real snapshot: "master yi" finds the masteryi cards; no Riot tag filter', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await blockFirebase(page.context());
  await page.setViewportSize({ width: 1440, height: 900 });
  const seed = await buildSeed();
  const entries = Object.fromEntries(Object.entries(seed.entries).filter(([k]) => k.endsWith('syncLog')));
  await seedStorage(page, { ...seed, entries });
  await page.goto('/wishlist');
  await page.getByRole('button', { name: 'Add cards' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add cards' });
  await expect(dialog.locator('li.result').nth(1)).toBeVisible();

  for (const q of ['master yi', 'Master-Yi', 'MASTERYI']) expect(await search(page, q, MASTER_YI.length), q).toEqual(MASTER_YI);
  // 21a: no group button for a Riot tag, also under More.
  await expect(dialog.getByRole('button', { name: /Champion tag|Card tags/ })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.getByText(/^(Champion tag|Card tags)$/)).toHaveCount(0);
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});

test('SEARCH-017 AC 21d (H-1020) an old Collection link with ctag= and ctags= opens unfiltered, with no notice, and the keys leave the URL', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await blockFirebase(page.context());
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedStorage(page, await buildSeed());
  await page.goto('/collection');
  const count = page.locator('#count-line');
  await expect(count).toHaveText(/\S/);
  const plain = await count.textContent();

  await page.goto('/collection?ctag=masteryi&ctags=thevoid');
  await expect(page.locator('[data-entry]').first()).toBeVisible();
  await expect(count).toHaveText(plain!);
  await expect.poll(() => new URL(page.url()).search).not.toMatch(/ctags?=/);
  await expect(page.getByText(/not found and was ignored/)).toHaveCount(0);
  expect(errors).toEqual([]);
});
