/**
 * H-2158 (SPEC-016 WISH-061): in the wishlist card details a long deck name under "Needed for" shows in full, over more than
 * one line, and "needs 3" stays whole beside or under it. Real card data; the deck needs 3 copies of a card you don't own.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { catalogFromSnapshot, type CardSnapshotFile } from '../src/app/core/cards/card-snapshot';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import type { StoredWishlist } from '../src/app/shared/storage/records';
import { MISSING, deckSeed, openSeeded } from './deck-seeds';
import type { Seed } from './fixtures';

const NAME = 'The deck with the very long name that I take to every Friday evening at the shop';
const AT = '2026-12-01T10:00:00.000Z';

let seed: Seed;
test.beforeAll(async () => {
  const base = await deckSeed();
  const deck = { ...base.decks.find((d) => d.id === MISSING.id)!, name: NAME };
  const cardKey = deck.main[0].cardKey;
  const file = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as CardSnapshotFile;
  const printingId = catalogFromSnapshot(file)!.cards[cardKey].defaultPrintingId;
  const wishlist: StoredWishlist = {
    schemaVersion: 1,
    updatedAt: AT,
    entries: [{ id: 'w_e2e000', cardKey, printingId, anyPrinting: true, want: 1, fromDecks: {}, createdAt: AT, updatedAt: AT }],
  };
  seed = {
    ...base,
    entries: {
      ...base.entries,
      [`${STORAGE_KEYS.deckPrefix}${deck.id}`]: JSON.stringify(deck),
      [STORAGE_KEYS.wishlist]: JSON.stringify(wishlist),
    },
  };
});

for (const [width, text] of [
  [390, 100],
  [320, 100],
  [390, 200],
  [320, 200],
  [1440, 100], // the side panel
])
  test(`WISH-061 / H-2158 (${width}, ${text} % text): "Needed for" shows a long deck name in full, and "needs 3" stays whole`, async ({ page }) => {
    await openSeeded(page, seed, { width, height: 900 }, '/wishlist');
    if (text === 200) await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    const row = page.locator('app-wishlist-details a.row-link:visible');
    if (width < 1024) await page.locator('app-wishlist-tile button.tile').first().click(); // the side panel shows the only entry by itself
    await expect(row).toHaveCount(1);
    await expect(row.locator('.row-name')).toHaveText(NAME);
    await expect(row.locator('.row-end > span')).toHaveText('needs 3');
    await row.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500); // the sheet has slid in

    const at = await row.evaluate((r) => {
      const lines = (el: Element) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return new Set([...range.getClientRects()].map((b) => Math.round(b.top))).size;
      };
      const name = r.querySelector('.row-name')!;
      const end = r.querySelector('.row-end')!;
      const box = (el: Element) => el.getBoundingClientRect();
      const [n, e, all] = [box(name), box(end), box(r)];
      return {
        name: [name.scrollWidth, name.clientWidth],
        row: [r.scrollWidth, r.clientWidth],
        nameLines: lines(name),
        endLines: lines(end.querySelector('span')!),
        endInRow: e.left >= all.left - 1 && e.right <= all.right + 1,
        apart: e.left >= n.right - 1 || e.top >= n.bottom - 1,
      };
    });
    expect(at.name[0]).toBeLessThanOrEqual(at.name[1]);
    expect(at.row[0]).toBeLessThanOrEqual(at.row[1]);
    expect(at.nameLines).toBeGreaterThan(1);
    expect(at).toMatchObject({ endLines: 1, endInRow: true, apart: true });
  });
