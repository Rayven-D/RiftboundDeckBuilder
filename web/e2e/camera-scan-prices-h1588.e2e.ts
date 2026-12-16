/**
 * H-1588 (SPEC-020 0.5.0 SCAN-108 (a) to (f), SCAN-130; ACs 81, 105, 140): the price chip is the scan strip's third line
 * at the strip's one height (about 80 px). What fits, what a press does, and which printing's price shows. When the
 * prices are read, and the list's room for them, is `camera-scan-prices-h1541.e2e.ts` (AC 141). Prices are invented.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { installFakeCamera, installHeldReader, showCard, type FakeCard } from './fake-camera';
import { buildRealSeed } from './real-cards';

const JINX: FakeCard = { code: 'OGN • 030a/298', name: ['Jinx', 'DEMOLITIONIST'] };
const VIKTOR: FakeCard = { code: 'OGN • 265/298', name: ['Herald of the Arcane'] };
const KAISA: FakeCard = { code: 'OGN • 247/298', name: ['Daughter of the Void'] };
const ALTAR: FakeCard = { code: 'OGN • 275/298', name: ['Altar to Unity'], turn: 'cw' };
const DOC = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: '2026-12-14T20:06:31+0000',
  syncedAt: '2026-12-14T21:00:00.000Z',
  // Kai'Sa has no match (a plain chip); the Battlefield is linked but has no price (a link chip "No Price Info").
  p: { 'OGN-030a/298': { id: 900030, n: 5.57 }, 'OGN-030/298': { id: 900031, n: 0.4 }, 'OGN-265/298': { id: 900265, n: 1234.5 }, 'OGN-275/298': { id: 900275 } },
  stats: { linked: 4, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
};
const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

const screen = (page: Page) => page.locator('app-scan-screen');
const strip = (page: Page) => screen(page).locator('.strip');
const chip = (page: Page) => strip(page).locator('app-price-chip .chip');
const link = (page: Page) => strip(page).locator('app-card-price a');
const pill = (page: Page) => screen(page).locator('.pill');
const row = (page: Page, code: string) => screen(page).locator('.row').filter({ has: page.locator('.row-code', { hasText: new RegExp(`^${code}( |$)`) }) });
const list = (page: Page) =>
  page.evaluate((k) => {
    const kept = JSON.parse(sessionStorage.getItem(k) ?? '{}') as { lines?: { p: string; n: number }[] };
    return (kept.lines ?? []).map((l) => `${l.p} x${l.n}`).sort();
  }, KEPT_KEY);
interface Box { x: number; y: number; width: number; height: number }
const box = async (l: Locator): Promise<Box> => (await l.boundingBox())!;
const overlaps = (a: Box, b: Box) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

/** `prices` false: the read found a switched-off document, so no price is shown anywhere. */
async function openScan(page: Page, size: { width: number; height: number }, prices = true): Promise<void> {
  await blockFirebase(page.context());
  await page.context().route('https://www.tcgplayer.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>TCGplayer</title>' }));
  await installHeldReader(page, { hold: 'none', confidence: 90 });
  await installFakeCamera(page, { fixed: true });
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.evaluate((v) => localStorage.setItem('riftPrices.tcgplayer', v), JSON.stringify({ readAt: Date.now(), doc: { ...DOC, enabled: prices } }));
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await expect(pill(page)).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  await page.waitForTimeout(400); // the opening animation (H-1574)
}
async function lock(page: Page, card: FakeCard, code: string): Promise<void> {
  await showCard(page, card);
  await expect(strip(page).locator('.strip-code')).toHaveText(new RegExp(`^${code}`), { timeout: 30_000 });
}
const places = async (page: Page) => ({ guide: await box(screen(page).locator('.guide')), slot: await box(screen(page).locator('.slot')) });

/** AC 140 (d): the chip is whole, inside the strip, and touches nothing. */
async function fits(page: Page, what: string): Promise<void> {
  const s = await box(strip(page));
  const c = await box(chip(page));
  expect(s.height, what).toBeCloseTo(80, 0);
  expect(c.height, what).toBeCloseTo(24, 0);
  for (const [name, sel] of [['Not right?', '.not-right'], ['the badge', '.badge'], ['the name', '.strip-name'], ['the code', '.strip-code'], ['the art', '.strip-art']] as const) {
    expect(overlaps(c, await box(strip(page).locator(sel))), `${what}: the chip over ${name}`).toBe(false);
  }
  expect(c.x, what).toBeGreaterThanOrEqual(s.x);
  expect(c.x + c.width, what).toBeLessThanOrEqual(s.x + s.width);
  expect(c.y, what).toBeGreaterThanOrEqual(s.y);
  expect(c.y + c.height, what).toBeLessThanOrEqual(s.y + s.height);
  expect(await chip(page).evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight), `${what}: the chip's text is cut`).toBe(true);
}

for (const size of [{ width: 320, height: 640 }, { width: 360, height: 740 }, { width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`SCAN-108 (a), (f), SCAN-130 / SPEC-020 AC 140 (a), (d), AC 81, AC 95, AC 104, AC 105 (${size.width} x ${size.height}): the strip's third line is the chip ("$5.57", "$1,234.50", "No Price Info"), the strip and the slot keep about 80 px, the guide box stays, and nothing is covered or cut`, async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page, size);
    const at = await places(page);
    expect(at.slot.height).toBeCloseTo(80, 0);
    const still = async (what: string) => {
      await fits(page, what);
      const now = await places(page);
      for (const part of ['guide', 'slot'] as const) for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(now[part][k] - at[part][k]), `${what}: ${part} ${k}`).toBeLessThanOrEqual(1);
      await expect(chip(page).locator('app-icon:visible'), `${what}: icons`).toHaveCount(size.width <= 360 || what === 'no match' ? 0 : 2);
    };
    await lock(page, JINX, 'OGN-030a/298');
    await expect(link(page)).toHaveText('$5.57');
    await expect(link(page)).toHaveAttribute('href', 'https://www.tcgplayer.com/product/900030');
    await expect(link(page)).toHaveAttribute('target', '_blank');
    await expect(link(page)).toHaveAccessibleName('Jinx, Demolitionist, OGN-030a/298 Alt Art: $5.57 on TCGplayer, opens in a new tab');
    const code = await box(strip(page).locator('.strip-code'));
    expect((await box(chip(page))).y - (code.y + code.height)).toBeCloseTo(4, 0); // SCAN-108 (a)
    await still('$5.57');
    await lock(page, VIKTOR, 'OGN-265/298');
    await expect(link(page)).toHaveText('$1,234.50');
    await still('$1,234.50');
    await lock(page, KAISA, 'OGN-247/298');
    await expect(chip(page)).toHaveText('No Price Info');
    await expect(link(page)).toHaveCount(0);
    if (size.width > 360) await expect(chip(page).locator('app-icon:visible')).toHaveCount(1); // the plain chip has the one
    await fits(page, 'No Price Info, no match');
    await lock(page, ALTAR, 'OGN-275/298');
    await expect(link(page)).toHaveText('No Price Info');
    await still('a Battlefield, No Price Info');
    await page.evaluate(() => {
      const s = document.querySelector('app-scan-screen .strip')!;
      s.querySelector('.strip-name')!.textContent = 'Wwwwwwwwww mmmmmmmmm wwwwwwwww mmmmmmmmm wwwwwwwww mmmmmmmmm';
      s.querySelector('.badge')!.textContent = '×99';
    });
    await still('a long name, ×99, No Price Info');
    if (size.width === 1440) {
      await expect(row(page, 'OGN-030a/298').locator('app-card-price a')).toHaveText('$5.57');
      await expect(row(page, 'OGN-247/298').locator('app-price-chip')).toHaveText('No Price Info');
      await expect(screen(page).locator('app-price-attribution')).toContainText('Prices from TCGplayer, updated');
    }
  });
}

test('SCAN-108 (a) / SPEC-020 AC 140 (b) (1440): the strip\'s chip follows "Not right?", Change printing, a removed row and Undo: always the price of the printing shown', async ({ page }) => {
  test.setTimeout(150_000);
  await openScan(page, { width: 1440, height: 900 });
  await lock(page, JINX, 'OGN-030a/298');
  await expect(link(page)).toHaveText('$5.57');
  await screen(page).locator('.not-right').click();
  await page.getByRole('dialog', { name: 'Is this the right card?' }).getByRole('button', { name: 'Jinx, Demolitionist, OGN-030/298', exact: true }).click();
  await expect(strip(page).locator('.strip-code')).toHaveText('OGN-030/298');
  await expect(link(page)).toHaveText('$0.40');
  await expect(link(page)).toHaveAttribute('href', 'https://www.tcgplayer.com/product/900031');
  await expect(row(page, 'OGN-030/298').locator('app-card-price a')).toHaveText('$0.40');
  // Change printing on its row, back to the alt art.
  await row(page, 'OGN-030/298').locator('.row-change').click();
  const change = page.getByRole('dialog', { name: 'Change printing' });
  await change.getByRole('button', { name: /OGN-030a\/298/ }).first().click();
  await expect(change).toHaveCount(0);
  await expect(link(page)).toHaveText('$5.57');
  await expect(row(page, 'OGN-030a/298').locator('app-card-price a')).toHaveText('$5.57');
  // The newest row removed: the strip falls back; Undo brings it and its price back.
  await page.waitForTimeout(3500);
  await lock(page, VIKTOR, 'OGN-265/298');
  await expect(link(page)).toHaveText('$1,234.50');
  await row(page, 'OGN-265/298').locator('.remove').click();
  await expect(link(page)).toHaveText('$5.57');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(link(page)).toHaveText('$1,234.50');
});

test('SCAN-108 (f), (h) / SPEC-020 AC 140 (e), AC 141 (f) (390): with no prices shown there is no chip and no empty third line; the strip, the slot and the guide box are where they are with prices', async ({ page }) => {
  test.setTimeout(120_000);
  await openScan(page, { width: 390, height: 844 }, false);
  const at = await places(page);
  await lock(page, JINX, 'OGN-030a/298');
  await expect(strip(page).locator('app-card-price')).toHaveCSS('display', 'none');
  const text = await box(strip(page).locator('.strip-text'));
  expect(text.height).toBeCloseTo(36, 0); // the name and the code alone
  expect((await box(strip(page))).height).toBeCloseTo(80, 0);
  expect(await places(page)).toEqual(at);
  await screen(page).locator('.toggle').click();
  await expect(screen(page).locator('app-price-attribution')).toHaveCount(0);
  await expect(screen(page).locator('.row app-card-price')).toHaveCount(0);
});

for (const size of [{ width: 320, height: 640 }, { width: 390, height: 844 }]) {
  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: size });

    test(`SCAN-108 (d), (f), SCAN-118 (c), SCAN-126 (f) / SPEC-020 AC 140 (c), (d) (${size.width}): a real tap on the strip's chip opens TCGplayer in a new tab, also while paused, and the scan is still paused after; its hit area is 44 px high inside the strip and leaves "Not right?" alone`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page, size);
      await lock(page, JINX, 'OGN-030a/298');
      await expect(link(page)).toHaveText('$5.57');
      const hit = await page.evaluate(() => {
        const s = document.querySelector('app-scan-screen .strip')!.getBoundingClientRect();
        const a = document.querySelector('app-scan-screen .strip app-card-price a')!;
        const c = a.getBoundingClientRect();
        const over = (x: number, y: number) => a.contains(document.elementFromPoint(x, y));
        let high = 0;
        for (let y = s.top - 30; y <= s.bottom + 30; y++) if (over(c.left + c.width / 2, y)) high++;
        const n = document.querySelector('app-scan-screen .strip .not-right')!.getBoundingClientRect();
        let onButton = 0;
        for (let x = n.left + 1; x < n.right; x += 2) for (let y = n.top + 1; y < n.bottom; y += 2) if (over(x, y)) onButton++;
        return { high, onButton, above: over(c.left + c.width / 2, s.top - 2), below: over(c.left + c.width / 2, s.bottom + 2) };
      });
      expect(hit.high).toBeGreaterThanOrEqual(44);
      expect({ ...hit, high: 0 }).toEqual({ high: 0, onButton: 0, above: false, below: false });
      const tap = async () => {
        const c = await box(link(page));
        const [tab] = await Promise.all([page.context().waitForEvent('page'), page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2)]);
        await tab.waitForURL('https://www.tcgplayer.com/product/900030');
        await tab.close();
        await page.bringToFront();
      };
      await tap();
      const pause = screen(page).locator('.pause');
      if ((await pause.getAttribute('aria-label')) !== 'Pause scanning') throw new Error('the scan was paused by the tap');
      await pause.click();
      await expect(pill(page)).toHaveText('Scanning paused');
      await expect(link(page)).toHaveText('$5.57');
      const before = await list(page);
      await tap();
      await expect(pill(page)).toHaveText('Scanning paused');
      await expect(pause).toHaveAccessibleName('Resume scanning');
      expect(await list(page)).toEqual(before);
    });
  });
}
