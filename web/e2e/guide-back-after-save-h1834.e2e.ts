/**
 * H-1834 (SPEC-006 DECK-165 (c), AC 81): each guide step is a history entry, so after Save the browser's Back went through
 * empty New deck pages. After Save, Back leaves the guide: to the page it was opened from. 390 and 1440, signed in locally.
 */
import { expect, test, type Page } from '@playwright/test';
import { REFUSED, watchErrors } from './console-errors';
import { blockFirebase, seedStorage } from './fixtures';
import { buildRealSeed } from './real-cards';

const LEGEND = 'ninetailed fox';
const heading = (page: Page) => page.locator('#guide-heading');
const cards = (page: Page) => page.locator('app-guide-card button.card');

async function go(page: Page, id: string): Promise<void> {
  const tag = page.locator(`button[data-step="${id}"]`);
  await tag.click();
  await expect(tag).toHaveAttribute('aria-current', 'step');
  await expect(page).toHaveURL(new RegExp(`step=${id}$`));
}

/** From Decks into a new deck with a Legend and a champion. */
async function start(page: Page, size: { width: number; height: number }): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await seedStorage(page, await buildRealSeed());
  page.on('dialog', (d) => void d.accept()); // a reload with an unsaved deck asks first
  await page.goto('/decks');
  await expect(page.locator('app-deck-tile').first()).toBeVisible();
  await page.goto('/decks/new');
  await expect(heading(page)).toContainText('Legend');
  const mine = page.locator('button.mine');
  if ((await mine.getAttribute('aria-pressed')) === 'true') await mine.click();
  await page.locator(`[data-result="${LEGEND}"] button.card`).click();
  await go(page, 'champion');
  await cards(page).first().click();
  await go(page, 'main');
}

const SAVED = /\/decks\/[0-9a-f-]{36}$/;

async function saveFromReview(page: Page): Promise<void> {
  await go(page, 'review');
  await page.locator('app-guide-review .save').click();
  await expect(page).toHaveURL(SAVED);
  await expect(page.locator('app-guide')).toHaveCount(0);
}

for (const size of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`DECK-165 (c) AC 81 / H-1834 (${size.width}): Back after saving a new deck goes to Decks, not to the steps`, async ({ page }) => {
    const errors = watchErrors(page, REFUSED);
    await start(page, size);
    await saveFromReview(page);
    const deck = page.url();
    for (let i = 0; i < 2; i++) {
      await page.evaluate(() => history.forward()); // there is only the deck, never a step
      await page.waitForTimeout(500);
      expect(page.url()).toBe(deck);
      await expect(page.locator('app-guide')).toHaveCount(0);
    }
    for (let i = 0; i < 2 && page.url() === deck; i++) {
      await page.evaluate(() => history.back());
      await page.waitForTimeout(500);
    }
    await expect(page).toHaveURL(/\/decks$/);
    await expect(page.locator('app-deck-tile').first()).toBeVisible();
    await expect(page.locator('app-guide')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test(`DECK-165 (c) AC 81 / H-1834 (${size.width}): from Save to the deck's page no other step shows, and it is quick`, async ({ page }) => {
    await start(page, size);
    await go(page, 'review');
    await page.waitForTimeout(500); // the step's change has ended
    await page.evaluate(() => {
      const seen = { steps: [] as string[], scroll: [] as number[], ms: 0 };
      (window as unknown as { h1834: typeof seen }).h1834 = seen;
      let from = 0;
      document.addEventListener('click', () => (from ||= performance.now()), true);
      const frame = () => {
        const h = document.querySelector('#guide-heading');
        if (from && !h) {
          seen.ms = performance.now() - from;
          return;
        }
        if (from) {
          seen.steps.push(h!.textContent!.trim());
          seen.scroll.push(Math.round(scrollY));
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    await page.locator('app-guide-review .save').click();
    await expect(page).toHaveURL(SAVED);
    await expect(page.locator('app-guide')).toHaveCount(0);
    await page.waitForFunction(() => (window as unknown as { h1834: { ms: number } }).h1834.ms > 0); // written one frame later
    const { steps, scroll, ms } = await page.evaluate(() => (window as unknown as { h1834: { steps: string[]; scroll: number[]; ms: number } }).h1834);
    console.log(`H-1834 (${size.width}): ${Math.round(ms)} ms from Save until the guide is gone; scroll places ${[...new Set(scroll)].join(', ')}`);
    expect(steps.length).toBeGreaterThan(0);
    for (const s of steps) expect(s).toContain('Review');
    expect(ms).toBeGreaterThan(0);
    expect(ms).toBeLessThan(1000); // the wait for Back never ran into its limit
  });

  test(`DECK-165 (c) AC 81 / H-1834 (${size.width}): Save from a middle step, after a dialog was opened and closed, also leaves all steps`, async ({ page }) => {
    await start(page, size);
    await go(page, 'battlefields');
    await page.getByRole('button', { name: 'Filter and sort' }).click();
    const sheet = page.getByRole('dialog', { name: 'Filter and sort' });
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(400); // it has opened
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toHaveCount(0);
    await page.getByRole('button', { name: 'Deck options' }).click();
    await page.getByRole('menuitem', { name: 'Save', exact: true }).click();
    await expect(page).toHaveURL(SAVED);
    await page.goBack();
    await expect(page).toHaveURL(/\/decks$/);
    await expect(page.locator('app-guide')).toHaveCount(0);
  });

  test(`DECK-165 (c) AC 81 / H-1834 (${size.width}): the same after a reload, the full editor and "Keep editing" on the way`, async ({ page }) => {
    await start(page, size);
    await page.reload();
    await expect(page.locator('app-guide .line', { hasText: 'Earlier deck kept.' })).toBeVisible();
    await page.getByRole('button', { name: 'Deck options' }).click();
    await page.getByRole('menuitem', { name: 'Full editor', exact: true }).click();
    await expect(page).toHaveURL(/editor=full$/);
    await page.locator('button.switch-editor').click();
    await expect(heading(page)).toContainText('Main Deck');
    await page.getByRole('link', { name: 'Decks', exact: true }).filter({ visible: true }).first().click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Keep editing' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await saveFromReview(page);
    await page.goBack();
    await expect(page).toHaveURL(/\/decks$/);
    await expect(page.locator('app-guide')).toHaveCount(0);
  });

  test(`DECK-165 (c) AC 81 / H-1834 (${size.width}): Back after Edit cards and Save shows the deck, then Decks, never a step`, async ({ page }) => {
    await start(page, size);
    await saveFromReview(page);
    const deck = page.url();
    await page.getByRole('button', { name: 'Edit cards' }).filter({ visible: true }).first().click();
    await expect(heading(page)).toContainText('Main Deck');
    await go(page, 'battlefields');
    await cards(page).first().click();
    await saveFromReview(page);
    expect(page.url()).toBe(deck);
    for (let i = 0; i < 3 && !/\/decks$/.test(page.url()); i++) {
      await page.goBack();
      await page.waitForTimeout(500); // the page change ends
      expect(page.url()).not.toMatch(/\/(edit|new)\b/);
      await expect(page.locator('app-guide')).toHaveCount(0);
    }
    await expect(page).toHaveURL(/\/decks$/);
  });
}
