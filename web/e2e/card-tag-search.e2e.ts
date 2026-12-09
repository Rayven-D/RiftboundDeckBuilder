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

const AHRI = ['Ahri, Alluring', 'Ahri, Confident', 'Ahri, Inquisitive', 'Fox-Fire', 'Nine-Tailed Fox'];
const KSANTE = ["K'Sante, Courageous", "K'Sante, Dauntless", 'Ntofo Strikes', 'Pride of Nazumah'];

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
  expect(await search(page, 'ahr', 3)).toEqual(AHRI.slice(0, 3)); // whole tag only: the Ahri units by name
  expect(errors).toEqual([]);
});
