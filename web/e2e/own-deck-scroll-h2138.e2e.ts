/**
 * H-2138 (sweep 2026-12-26, Decks 2; SPEC-005 OWN-175 (a)): in "I own this deck" with more cards than fit only the cards scroll;
 * the title and the buttons stay where they are, and the line for screen readers is still said.
 */
import { expect, test, type Page } from '@playwright/test';
import { MISSING, deckSeed, openSeeded, showMissing } from './deck-seeds';
import { middleOf } from './double-press';

let seed: Awaited<ReturnType<typeof deckSeed>>;
test.beforeAll(async () => {
  seed = await deckSeed();
});

/** The dialog and every box around it up to the page: how far each is scrolled, and how much it could be. */
const outer = (page: Page) =>
  page.locator('app-own-deck-dialog').evaluate((e) => {
    const found: { what: string; top: number; more: number }[] = [];
    for (let p: Element | null = e; p && !p.classList.contains('cdk-overlay-container'); p = p.parentElement) {
      if (p.clientHeight > 0) found.push({ what: p.className || p.tagName, top: p.scrollTop, more: p.scrollHeight - p.clientHeight });
    }
    return found.filter((b) => b.top !== 0 || b.more > 1);
  });

for (const size of [
  { width: 390, height: 844 },
  { width: 1366, height: 650 },
])
  test(`OWN-175 (a) / H-2138 (${size.width}x${size.height}): 16 cards: the wheel past their end moves neither the title nor the buttons`, async ({ page }) => {
    await openSeeded(page, seed, size, `/decks/${MISSING.id}`);
    await showMissing(page);
    await page.locator('[data-test="own-deck"]').click();
    const dialog = page.locator('app-own-deck-dialog');
    await expect(dialog.locator('app-card-count-tile')).toHaveCount(16);
    await expect(dialog.locator('.own-deck-confirm')).toBeFocused();
    await page.waitForTimeout(400);
    const content = dialog.locator('mat-dialog-content');
    const left = () => content.evaluate((e) => Math.round(e.scrollHeight - e.clientHeight - e.scrollTop));
    expect(await left(), 'more cards than fit').toBeGreaterThan(100);
    const places = async () => [await dialog.locator('h2').boundingBox(), await dialog.locator('.own-deck-confirm').boundingBox()];
    const before = await places();
    expect(await outer(page)).toEqual([]);

    // Over the cards to their end and past it, then over the buttons.
    const cards = await middleOf(content);
    await page.mouse.move(cards.x, cards.y);
    for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 600);
    await expect.poll(left).toBeLessThanOrEqual(1);
    const bar = await middleOf(dialog.locator('mat-dialog-actions'));
    await page.mouse.move(bar.x, bar.y);
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 600);
    await page.waitForTimeout(300);
    expect(await outer(page)).toEqual([]);
    expect(await places()).toEqual(before);

    const last = dialog.locator('li[data-own]').last();
    await last.getByRole('button', { name: /^Remove 1 / }).click();
    const status = dialog.getByRole('status').filter({ hasText: /: 2\.$/ });
    await expect(status).toHaveCount(1);
    await expect(status).toHaveAttribute('aria-live', 'polite');
  });
