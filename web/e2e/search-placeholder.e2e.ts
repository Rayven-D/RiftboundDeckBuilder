/**
 * H-895 (SEARCH-010, v0.4.8, H-893): the card-level search placeholder in a real browser, in the deck editor's Add cards
 * search. At 360 and 390 px (40rem and below) the placeholder is "Search cards", fits its field without being cut, and the
 * accessible name stays "Search cards by name"; at 1440 px the placeholder is "Search cards by name".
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

for (const width of [360, 390]) {
  test(`SEARCH-010 (H-895) phone ${width}: placeholder "Search cards" fits in full, accessible name "Search cards by name"`, async ({
    page,
  }) => {
    await openEditor(page, width);
    const field = page.locator('app-card-search input[type="search"]').first();
    await expect(field).toBeVisible();
    await expect(field).toHaveAttribute('placeholder', 'Search cards');
    await expect(field).toHaveAttribute('aria-label', 'Search cards by name');
    await expect(page.getByRole('searchbox', { name: 'Search cards by name' })).toBeVisible();
    // Fits: the field has no horizontal overflow and the page does not scroll sideways.
    await page.waitForTimeout(800); // the sheet slides in
    const fits = await field.evaluate((el) => {
      const i = el as HTMLInputElement;
      const c = document.createElement('canvas').getContext('2d')!;
      const s = getComputedStyle(i);
      c.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      const text = c.measureText(i.placeholder).width;
      const room =
        i.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
      return {
        text,
        room,
        page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(fits.text, `placeholder ${fits.text}px in ${fits.room}px`).toBeLessThanOrEqual(
      fits.room,
    );
    expect(fits.page).toBeLessThanOrEqual(0);
  });
}

test('SEARCH-010 (H-895) desktop 1440: placeholder "Search cards by name", same accessible name', async ({
  page,
}) => {
  await openEditor(page, 1440);
  const field = page.locator('app-card-search input[type="search"]').first();
  await expect(field).toBeVisible();
  await expect(field).toHaveAttribute('placeholder', 'Search cards by name');
  await expect(page.getByRole('searchbox', { name: 'Search cards by name' })).toBeVisible();
});
