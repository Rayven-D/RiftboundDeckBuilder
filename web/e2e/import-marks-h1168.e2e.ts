/**
 * H-1168 (SPEC-003 IMP-083, ACs 73 and 77), updated by H-1514 for SPEC-003 0.34 IMP-083 (j) and AC 79 (RJ 2026-12-14:
 * "Foil and promo marks will be shown with FOIL and PROMO"): marks show in Collection only.
 * AC 73's invented lines go through the Add menu's Paste in a real browser on the real card snapshot, at 1440 and 390.
 * The review adds no foil or promo text (only the existing IMP-067 / IMP-078 (b) messages that quote the typed code),
 * the stored collection carries the marks, Collection shows each mark kind on its own tile, and Deck detail shows no
 * "foil" or "promo" in its text or accessible names. Screenshots go to E2E_SHOTS when it is set.
 */
import { resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { COLLECTION_KEY, OPEN_DECK_ID, blockFirebase, pressPauseOver, seedStorage, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const SHOTS = process.env['E2E_SHOTS'];
const P = 'OGN-007a/298';
/** SPEC-003 AC 73's pasted lines (invented). */
const AC73 = ['2 Fury Rune OGN-007a', '1 Fury Rune OGN-007a-Foil', '1 OGN-169-p', '1 Gust OGN-169-p-Foil', '1 Gust', '1 Gust OGN-169-Foil-p'].join('\n');
/** IMP-083 (j) (v0.28.1, H-1169): the existing messages that quote the typed code or name, which may say promo or foil. */
const ALLOWED = [
  'OGN-169-p added as Gust, no printing.',
  'OGN-169-p-Foil added as Gust, no printing.',
  'No card named "Gust OGN-169-Foil-p" in the card data.',
];

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

async function openPage(page: Page, path: string, size: { width: number; height: number }): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto(path);
}

/** No "foil" or "promo" in the text (minus the allowed quotes) or in the accessible names of `scope`. */
async function expectNoMarkText(scope: Locator, allowed: readonly string[] = []): Promise<void> {
  const text = ((await scope.innerText()) ?? '').replace(/\s+/g, ' ');
  const rest = allowed.reduce((t, a) => t.split(a).join(''), text);
  expect(rest).not.toMatch(/foil|promo/i);
  const tree = allowed.reduce((t, a) => t.split(a).join(''), await scope.ariaSnapshot());
  expect(tree).not.toMatch(/foil|promo/i);
}

for (const [label, size] of [['1440', DESKTOP], ['390', PHONE]] as const) {
  test(`SPEC-003 ACs 73 and 79 / IMP-083 (j) / SPEC-021 PRICE-120 (${label}): marked lines import with no added foil or promo text, are stored with their marks, and show in Collection only`, async ({ page }) => {
    await openPage(page, '/collection', size);
    await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
    await page.locator('app-page-fab button').click();
    await page.getByRole('menuitem', { name: 'Paste' }).click();
    const dialog = page.locator('mat-dialog-container');
    await expect(dialog.locator('h2')).toHaveText('Add to your collection');
    await dialog.locator('textarea').fill(AC73);
    await dialog.getByRole('button', { name: 'Continue' }).click();

    // AC 73: the review.
    await expect(dialog.locator('.totals')).toHaveText('6 cards ready.');
    for (const a of ALLOWED) await expect(dialog).toContainText(a);
    await expectNoMarkText(dialog, ALLOWED);
    if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `H-1168-review-${label}.png`) });

    await pressPauseOver(page);
    await dialog.getByRole('button', { name: 'Add cards' }).click();
    const skip = page.getByRole('button', { name: 'Add without filling' });
    await pressPauseOver(page);
    if (await skip.isVisible({ timeout: 1_500 }).catch(() => false)) await skip.click();
    await expect(page.locator('mat-snack-bar-container')).toContainText('Added 6 copies of 2 cards.');
    await expectNoMarkText(page.locator('mat-snack-bar-container'));

    // IMP-083 (b): the stored record carries the marks.
    const cards = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).cards, COLLECTION_KEY);
    expect(cards['fury rune'].marks).toEqual({ [P]: { f: 1 } });
    expect(cards['gust'].marks).toEqual({ u: { p: 1, fp: 1 } });

    // AC 79 / IMP-083 (j): in Collection each mark kind has its own tile with its own count; the unmarked tile names no mark.
    const tileOf = (entry: string) => page.locator('app-collection-tile', { has: page.locator(`button[data-entry="${entry}"]`) });
    for (const [q, entry, rows] of [
      ['fury rune', `p:${P}`, [['', 2, null], ['~f', 1, ['AA', /foil/i]]]],
      ['gust', 'u:gust', [['', 1, null], ['~p', 1, ['PROMO', /promo/i]], ['~fp', 1, ['PROMO', /promo foil/i]]]],
    ] as const) {
      await page.goto(`/collection?q=${encodeURIComponent(q)}`);
      for (const [mark, count, shown] of rows) {
        const tile = tileOf(entry + mark);
        await expect(tile).toBeVisible({ timeout: 20_000 });
        // A single copy has no count badge.
        await expect(tile.locator('app-count-badge .badge')).toHaveText(count > 1 ? [`×${count}`] : []);
        if (!shown) await expectNoMarkText(tile);
        else {
          // COLL-135 (l): one chip, a printing type before PROMO before FOIL; the tile's name always says the mark.
          await expect(tile.locator('.ribbon')).toHaveText(shown[0]);
          await expect(tile.locator('button.tile')).toHaveAccessibleName(shown[1]);
        }
      }
      if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `H-1168-collection-${q.replace(' ', '-')}-${label}.png`) });
    }

    // AC 79: Deck detail shows no mark.
    await page.goto(`/decks/${OPEN_DECK_ID}`);
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 20_000 });
    await expectNoMarkText(page.locator('body'));
    if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `H-1168-deck-${label}.png`) });
  });
}
