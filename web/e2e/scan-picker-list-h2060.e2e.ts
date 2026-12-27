/**
 * H-2060 (SPEC-020 SCAN-054; SPEC-014 SEARCH-083, ACs 37 to 39): the search in the scan picker loads while scrolling, in a
 * real browser at 390 and 1440. The picker is opened from a kept list line (Change printing), so no card has to be read.
 * The shipped card names, with a plain picture in place of every card's.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import type { Seed } from './fixtures';
import { buildRealSeed } from './real-cards';
import { W, openScan, rows, settled as animationsDone, showList } from './scan-stand-ins';

const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 744 1039"><rect width="744" height="1039" fill="#456"/></svg>';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

interface Picker {
  readonly field: Locator;
  readonly said: Locator;
  readonly cards: Locator;
  readonly more: Locator;
}

/** Change printing, None of these, then "a": hundreds of printings. */
async function openSearch(page: Page, size: { width: number; height: number }): Promise<Picker> {
  test.setTimeout(120_000);
  await page.context().route(/rgpub\.io/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
  await openScan(page, seed, size, { keptLines: [{ p: W, n: 1 }] });
  await showList(page);
  await rows(page).first().locator('.row-change').click();
  const picker = page.getByRole('dialog', { name: 'Change printing' });
  await picker.getByRole('button', { name: 'None of these' }).click();
  const field = picker.getByLabel('Card name or code');
  await expect(field).toBeFocused();
  await animationsDone(page);
  await page.keyboard.type('a');
  const p = { field, said: picker.locator('#scan-picker-search-hint'), cards: picker.locator('.grid .opt'), more: picker.getByRole('button', { name: 'Show more cards' }) };
  await expect(p.cards).toHaveCount(60);
  expect(Number.parseInt((await p.said.textContent())!, 10)).toBeGreaterThan(180);
  expect(await settled(p)).toBe(60);
  return p;
}

/** The number of cards listed once it has stopped changing. */
async function settled(p: Picker): Promise<number> {
  let n = -1;
  await expect
    .poll(async () => {
      const last = n;
      n = await p.cards.count();
      return n === last;
    }, { intervals: [300] })
    .toBe(true);
  return n;
}

/** How far what scrolls around the cards is from its end, in its own heights; and where it is. */
const place = (p: Picker) =>
  p.cards.first().evaluate((card) => {
    let at = card.parentElement!;
    while (!(at.scrollHeight > at.clientHeight && /auto|scroll/.test(getComputedStyle(at).overflowY))) at = at.parentElement!;
    return { top: at.scrollTop, left: (at.scrollHeight - at.clientHeight - at.scrollTop) / at.clientHeight };
  });

for (const size of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`SCAN-054 / SEARCH-083 (b), (c), (d), (f) / ACs 37, 38 (${size.width}): the wheel alone gets past the 60th card, more come before the end is reached; a new query starts at 60, from the top`, async ({ page }) => {
    const p = await openSearch(page, size);
    const said = await p.said.textContent();
    await expect(p.more).toHaveCSS('opacity', '0');
    await p.cards.nth(1).hover();
    let before = await place(p);
    for (let i = 0; i < 80 && (await p.cards.count()) === 60; i++) {
      before = await place(p);
      await page.mouse.wheel(0, 200);
      await page.waitForTimeout(100);
    }
    expect(await settled(p)).toBe(120);
    expect(before.left, 'screens left before the last turn of the wheel').toBeGreaterThan(0.5);
    await expect
      .poll(async () => {
        await page.mouse.wheel(0, 200);
        return p.cards.nth(60).evaluate((c) => c.getBoundingClientRect().top < innerHeight / 2);
      }, { timeout: 20_000, intervals: [100] })
      .toBe(true);
    await expect(p.cards.nth(60)).toBeInViewport();
    await expect(p.said).toHaveText(said!);

    // Put in by script: typing would scroll to the field by itself.
    await p.field.evaluate((f: HTMLInputElement) => {
      f.value = 'an';
      f.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(p.said).not.toHaveText(said!);
    expect(Number.parseInt((await p.said.textContent())!, 10)).toBeGreaterThan(120);
    expect(await settled(p)).toBe(60);
    expect((await place(p)).top).toBeLessThanOrEqual(1);
    await expect(p.cards.first()).toBeInViewport();
  });

  test(`SCAN-054, SCAN-055 / SEARCH-083 (e) / AC 39 (${size.width}): the arrows stop at the last card listed, Tab reaches Show more cards, and Enter there adds 60 with focus on the 61st card`, async ({ page }) => {
    const p = await openSearch(page, size);
    await page.keyboard.press('Tab'); // Clear search; from here on the browser counts focus as the keyboard's
    const last = p.cards.nth(59);
    await last.evaluate((b: HTMLElement) => b.focus());
    expect(await settled(p)).toBe(60);
    for (const key of ['ArrowRight', 'ArrowDown']) {
      await page.keyboard.press(key);
      await expect(last, key).toBeFocused();
    }
    await expect(p.more).toHaveCSS('opacity', '1');
    expect((await p.more.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Tab');
    await expect(p.more).toBeFocused();
    expect(await settled(p)).toBe(60);

    await page.keyboard.press('Enter');
    await expect(p.cards).toHaveCount(120);
    await expect(p.cards.nth(60)).toBeFocused();
    await expect(p.cards.nth(60)).toBeInViewport();
    expect(await settled(p)).toBe(120);
  });
}
