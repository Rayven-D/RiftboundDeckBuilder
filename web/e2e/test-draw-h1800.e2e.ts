/**
 * H-1800 (SPEC-023, AC 8): Test draw in a real browser at 1440 and 390, by pointer and by keyboard, on real card data
 * (`buildRealSeed`), so every card has an energy. The card pictures are blocked: the placeholder has the same size.
 * Set E2E_SHOTS to a folder to keep screenshots (with the real pictures).
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage } from './fixtures';
import { buildRealSeed } from './real-cards';

type RealSeed = Awaited<ReturnType<typeof buildRealSeed>>;
const SHOTS = process.env['E2E_SHOTS'];

let seed: RealSeed;
test.beforeAll(async () => {
  seed = await buildRealSeed({ battlefields: 0 });
});

const deck = () => seed.decks.find((d) => d.name === 'Draven Midrange')!;

async function open(page: Page, path: string, width: number, height: number) {
  await blockFirebase(page.context());
  if (!SHOTS) await page.context().route(/rgpub\.io/, (r) => r.abort());
  await page.setViewportSize({ width, height });
  await seedStorage(page, seed);
  await page.goto(path);
  return page.getByRole('button', { name: 'Test draw', exact: true });
}

const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/test-draw-${name}.png` });
};

for (const { name, width, height, columns } of [
  { name: '1440', width: 1440, height: 900, columns: 4 },
  { name: '390', width: 390, height: 844, columns: 2 },
]) {
  test(`DRAW-003 / DRAW-010 to DRAW-016 / AC 8: draw, choose 2, no third, one mulligan, New draw, focus back (${name})`, async ({ page }) => {
    const button = await open(page, `/decks/${deck().id}`, width, height);
    await shot(page, `${name}-page`);
    await button.click();
    const dialog = page.getByRole('dialog', { name: 'Test draw' });
    const cards = dialog.locator('button.card');
    const chosen = dialog.locator('button.card[aria-pressed="true"]');
    const mulligan = dialog.getByRole('button', { name: 'Mulligan', exact: true });
    await expect(cards).toHaveCount(4);

    // Every card is a Main Deck card with its own energy, readable under the art.
    const energies = new Map(deck().main.map((c) => [c.name, seed.catalog.cards[c.cardKey].stats.energy]));
    for (const c of await cards.all()) {
      const m = /^(.*), Energy (\d+)$/.exec((await c.getAttribute('aria-label'))!)!;
      expect(energies.get(m[1])).toBe(Number(m[2]));
      await expect(c.locator('.energy')).toHaveText(`Energy ${m[2]}`);
    }
    // DRAW-015: four across, two by two on phones; nothing is cut off sideways.
    await page.waitForTimeout(400); // the dialog's own motion
    const boxes = await cards.evaluateAll((els) => els.map((e) => ({ x: Math.round(e.getBoundingClientRect().x), w: e.getBoundingClientRect().width })));
    expect(new Set(boxes.map((b) => b.x)).size).toBe(columns);
    for (const b of boxes) expect(b.w).toBeGreaterThanOrEqual(120);
    expect(await dialog.locator('mat-dialog-content').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    // Every energy shows without scrolling at these sizes.
    expect(await dialog.locator('mat-dialog-content').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);

    await expect(mulligan).toHaveAttribute('aria-disabled', 'true');
    await cards.nth(0).click();
    await cards.nth(2).click();
    await expect(chosen).toHaveCount(2);
    await shot(page, `${name}-chosen`);
    await expect(dialog.locator('.hint')).toHaveText('2 chosen. Unselect one to choose another.');
    // A real press on a card that can't be chosen: `force`, because Playwright waits for an aria-disabled button to be enabled.
    await cards.nth(1).click({ force: true });
    await expect(chosen).toHaveCount(2);
    await expect(cards.nth(1)).toHaveAttribute('aria-pressed', 'false');

    const kept = [await cards.nth(1).getAttribute('aria-label'), await cards.nth(3).getAttribute('aria-label')];
    await mulligan.click();
    await expect(dialog.locator('.hint')).toHaveText('Mulligan used. One per hand.');
    expect([await cards.nth(1).getAttribute('aria-label'), await cards.nth(3).getAttribute('aria-label')]).toEqual(kept);
    await expect(mulligan).toHaveAttribute('aria-disabled', 'true');
    await cards.nth(1).click({ force: true });
    await expect(chosen).toHaveCount(0);

    await dialog.getByRole('button', { name: 'New draw' }).click();
    await expect(dialog.locator('.hint')).toHaveText('Choose up to 2 cards to mulligan.');
    await expect(cards).toHaveCount(4);

    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(button).toBeFocused();
  });

  test(`DRAW-014 / DRAW-016 / AC 8: the whole thing by keyboard, from the deck editor (${name})`, async ({ page }) => {
    const button = await open(page, `/decks/${deck().id}/edit`, width, height);
    await shot(page, `${name}-editor`);
    await button.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Test draw' });
    const cards = dialog.locator('button.card');
    await expect(cards).toHaveCount(4);
    await expect(dialog).toBeFocused(); // Material moves focus in after the enter animation
    await page.keyboard.press('Tab');
    await expect(cards.nth(0)).toBeFocused();
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    // A third can be reached but not chosen, by Space or Enter. Checked after each press: two would cancel each other out.
    await page.keyboard.press('Tab');
    await expect(cards.nth(2)).toBeFocused();
    for (const key of ['Space', 'Enter']) {
      await page.keyboard.press(key);
      await page.waitForTimeout(100); // time for a wrong choice to show
      expect(await cards.evaluateAll((els) => els.map((e) => e.getAttribute('aria-pressed')))).toEqual(['true', 'true', 'false', 'false']);
    }
    for (let i = 0; i < 4; i++) await page.keyboard.press('Tab'); // the last card, Close, New draw, Mulligan
    const mulligan = dialog.getByRole('button', { name: 'Mulligan', exact: true });
    await expect(mulligan).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog.locator('.hint')).toHaveText('Mulligan used. One per hand.');
    await expect(mulligan).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await expect(dialog.locator('.hint')).toHaveText('Choose up to 2 cards to mulligan.');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(button).toBeFocused();
    await expect(page.locator('.unsaved')).toHaveCount(0); // DRAW-005: the draft is untouched
  });
}

for (const { height, limited } of [
  { height: 844, limited: false },
  { height: 664, limited: true },
])
  test(`DRAW-015 / H-2142 (390x${height}): all four energies show without scrolling; the pictures are ${limited ? 'smaller' : 'as wide as the sheet allows'}`, async ({ page }) => {
    const button = await open(page, `/decks/${deck().id}`, 390, height);
    await button.click();
    const dialog = page.getByRole('dialog', { name: 'Test draw' });
    await expect(dialog.locator('button.card')).toHaveCount(4);
    await page.waitForTimeout(400);
    const content = dialog.locator('mat-dialog-content');
    const m = await content.evaluate((e) => {
      const box = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      const hand = e.querySelector('.hand')!.getBoundingClientRect();
      return {
        over: e.scrollHeight - e.clientHeight,
        bottom: box.bottom,
        room: e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight),
        hand: hand.width,
        middle: hand.x + hand.width / 2 - (box.x + e.clientWidth / 2),
        energies: [...e.querySelectorAll('.energy')].map((x) => x.getBoundingClientRect().bottom),
      };
    });
    expect(m.over).toBeLessThanOrEqual(0);
    for (const bottom of m.energies) expect(bottom).toBeLessThanOrEqual(m.bottom);
    expect(Math.abs(m.middle)).toBeLessThanOrEqual(1);
    if (limited) {
      expect(m.hand).toBeLessThan(m.room - 10);
      expect((await dialog.locator('button.card').first().boundingBox())!.width).toBeGreaterThanOrEqual(110);
    } else expect(Math.abs(m.hand - m.room)).toBeLessThanOrEqual(0.5);
  });
