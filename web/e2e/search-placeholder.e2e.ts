/**
 * H-998 (SEARCH-010, SPEC-014 0.4.15 AC 18; RJ 2026-12-09 "Just say search"): every card search box reads "Search" at
 * every width. Checked in the deck editor's Add cards search and in Collection at 360, 390 and 1440 px: the placeholder
 * and the accessible name are "Search", the placeholder fits its field, and exactly one searchbox named "Search" is in
 * the host. The Decks list keeps its deck search "Search decks" (not a card search box).
 */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage } from './fixtures';

async function openEditor(page: Page, width: number): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize({ width, height: 844 });
  await seedStorage(page, await buildSeed());
  await page.goto(`/decks/${OPEN_DECK_ID}/edit`);
  if (width <= 640) {
    await page.getByRole('button', { name: 'Add cards' }).click();
    await expect(page.getByRole('dialog').locator('app-editor-result').first()).toBeVisible();
  }
}

for (const width of [360, 390, 1440]) {
  test(`SEARCH-010 AC 18 (H-998) deck editor ${width}: placeholder and accessible name "Search", fits in full`, async ({
    page,
  }) => {
    await openEditor(page, width);
    const field = page.locator('app-card-search input[type="search"]').first();
    await expect(field).toBeVisible();
    await expect(field).toHaveAttribute('placeholder', 'Search');
    await expect(field).toHaveAttribute('aria-label', 'Search');
    await expect(page.getByRole('searchbox', { name: 'Search', exact: true })).toHaveCount(1);
    await expect(page.getByRole('searchbox', { name: /Search (cards|by name)/ })).toHaveCount(0);
    await page.waitForTimeout(800); // the sheet slides in
    const fits = await field.evaluate((el) => {
      const i = el as HTMLInputElement;
      const c = document.createElement('canvas').getContext('2d')!;
      const s = getComputedStyle(i);
      c.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      return {
        text: c.measureText(i.placeholder).width,
        room: i.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight),
        page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(fits.text, `placeholder ${fits.text}px in ${fits.room}px`).toBeLessThanOrEqual(fits.room);
    expect(fits.page).toBeLessThanOrEqual(0);
  });

  test(`SEARCH-010 AC 18 / COLL-108 (a) (H-998) Collection ${width}: "Search"`, async ({ page }) => {
    await blockFirebase(page.context());
    await page.setViewportSize({ width, height: 844 });
    await seedStorage(page, await buildSeed());
    await page.goto('/collection');
    const field = page.getByRole('searchbox', { name: 'Search', exact: true });
    await expect(field).toHaveCount(1);
    await expect(field).toHaveAttribute('placeholder', 'Search');
  });
}

test('SEARCH-010 AC 18 (H-998) the Decks list deck search is unchanged: "Search decks"', async ({ page }) => {
  await blockFirebase(page.context());
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedStorage(page, await buildSeed());
  await page.goto('/decks');
  const field = page.getByRole('searchbox', { name: 'Search decks by name' });
  await expect(field).toBeVisible();
  await expect(field).toHaveAttribute('placeholder', 'Search decks');
});
