/**
 * RJ 2026-12-10: on a phone, with the floating "Add to your collection" button collapsed to its + (scrolled down),
 * opening the Add menu must not flash the full labelled button, and closing it must leave the page where it was
 * (not back at the top). Real browser, real card snapshot, motion on (the flash is a transition).
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

const PHONE = { width: 390, height: 844 };

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

async function open(page: Page): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize(PHONE);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
}

const fab = (page: Page) => page.locator('app-page-fab button');

/** Scrolls down the way a finger does (several steps), so the button collapses to its +. */
async function scrollDown(page: Page): Promise<number> {
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(80);
  }
  await expect(fab(page)).toHaveClass(/collapsed/);
  await page.waitForTimeout(400); // the collapse transition settles
  return page.evaluate(() => scrollY);
}

/** Records, every frame, whether the floating button is drawn wider than its 56 px + (visible and expanded). */
async function watchWidth(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __wide: number[]; __stop: boolean };
    w.__wide = [];
    w.__stop = false;
    const b = document.querySelector<HTMLElement>('app-page-fab button')!;
    const tick = () => {
      const s = getComputedStyle(b);
      if (s.visibility !== 'hidden' && b.getBoundingClientRect().width > 60) w.__wide.push(b.getBoundingClientRect().width);
      if (!w.__stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function stopWatching(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const w = window as unknown as { __wide: number[]; __stop: boolean };
    w.__stop = true;
    return w.__wide;
  });
}

test.describe('Floating Add button on phones keeps its + and the scroll position', () => {
  test('opening the Add menu from the collapsed + never draws the full button', async ({ page }) => {
    await open(page);
    await scrollDown(page);
    await watchWidth(page);
    await fab(page).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.waitForTimeout(600);
    expect(await stopWatching(page)).toEqual([]);
  });

  test('closing the Add menu keeps the scroll position and the collapsed +', async ({ page }) => {
    await open(page);
    const y = await scrollDown(page);
    expect(y).toBeGreaterThan(300);
    await fab(page).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.waitForTimeout(400);
    await watchWidth(page);
    await page.locator('app-add-menu .twin').click();
    await expect(page.getByRole('menu')).toHaveCount(0);
    await page.waitForTimeout(800);
    expect(await stopWatching(page)).toEqual([]);
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThanOrEqual(2);
    await expect(fab(page)).toHaveClass(/collapsed/);
  });
});
