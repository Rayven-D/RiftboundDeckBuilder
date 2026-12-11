/**
 * H-1002 (RJ 2026-12-09: "On mobile on adding cards in wishlist, there is a gap between the dialog header and the search
 * area"). At 390 px the Wishlist Add cards sheet and the deck editor's Add cards sheet have the same header-to-search
 * spacing at rest (the body's --space-2 plus the bar's own --space-2), and once the results scroll the search bar sticks
 * flush under the head, so no band of scrolling cards shows between them. At 1440 the Wishlist dialog is unchanged.
 */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage } from './fixtures';

const SHOTS = process.env['H1002_SHOTS'];

interface Gap {
  /** Head bottom to the search bar box. */
  bar: number;
  /** Head bottom to the search field. */
  field: number;
}

async function gap(page: Page, host: string): Promise<Gap> {
  return page.locator(host).evaluate((d) => {
    const head = d.querySelector('.head')!.getBoundingClientRect().bottom;
    return {
      bar: Math.round(d.querySelector('app-card-search')!.getBoundingClientRect().top - head),
      field: Math.round(d.querySelector('app-card-search .search')!.getBoundingClientRect().top - head),
    };
  });
}

async function dismissNotice(page: Page): Promise<void> {
  // Firebase is blocked, so the "Couldn't sync." notice can cover the sheet head; it is not what this test measures.
  const ok = page.getByRole('button', { name: 'OK', exact: true });
  if (await ok.isVisible().catch(() => false)) await ok.click();
}

async function scrollBody(page: Page, host: string): Promise<void> {
  await page.locator(`${host} .sheet-body`).evaluate((b) => b.scrollTo(0, 600));
  await page.waitForTimeout(300);
}

async function openWishlistAdd(page: Page, width: number): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize({ width, height: 844 });
  await seedStorage(page, await buildSeed());
  await page.goto('/wishlist');
  await page.getByRole('button', { name: 'Add cards' }).first().click();
  await expect(page.getByRole('dialog', { name: 'Add cards' }).locator('li.result').nth(1)).toBeVisible();
  await page.waitForTimeout(800); // the sheet slides in
  await dismissNotice(page);
}

test('H-1002 phone 390: Wishlist Add cards header-to-search gap equals the deck editor sheet, at rest and scrolled (bar flush under the head)', async ({
  page,
}) => {
  await openWishlistAdd(page, 390);
  const wishRest = await gap(page, 'app-wishlist-add-dialog');
  await scrollBody(page, 'app-wishlist-add-dialog');
  const wishScrolled = await gap(page, 'app-wishlist-add-dialog');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/H-1002-after-390.png` });

  await page.goto(`/decks/${OPEN_DECK_ID}/edit`);
  await page.getByRole('button', { name: 'Add cards' }).click();
  await expect(page.getByRole('dialog').locator('app-editor-result').first()).toBeVisible();
  await page.waitForTimeout(800);
  await dismissNotice(page);
  const editRest = await gap(page, 'app-editor-search-sheet');
  await scrollBody(page, 'app-editor-search-sheet');
  const editScrolled = await gap(page, 'app-editor-search-sheet');

  expect(wishRest).toEqual(editRest);
  expect(wishRest).toEqual({ bar: 8, field: 16 });
  expect(wishScrolled).toEqual(editScrolled);
  expect(wishScrolled.bar).toBe(0);
});

test('H-1002 desktop 1440: the Wishlist Add cards dialog keeps its header-to-search spacing', async ({ page }) => {
  await openWishlistAdd(page, 1440);
  const g = await gap(page, 'app-wishlist-add-dialog');
  // H-1049: the head stays put (the body scrolls), so its var(--space-3) = 12 px is now its own bottom padding (its
  // divider sits under it) instead of a margin; the bar's own top padding var(--space-2) = 8 px. From the title the
  // spacing is unchanged: 12 + 8 = 20 px to the field.
  expect(g).toEqual({ bar: 0, field: 8 });
  const fromTitle = await page
    .locator('app-wishlist-add-dialog')
    .evaluate((d) => Math.round(d.querySelector('app-card-search .search')!.getBoundingClientRect().top - d.querySelector('.head-row')!.getBoundingClientRect().bottom));
  expect(fromTitle).toBe(20);
});
