/**
 * H-1588, H-1610 (SPEC-020 0.6.0 SCAN-108 (a) to (f), SCAN-130; ACs 81, 105, 140): the price chip is the scan strip's third
 * line at the strip's one height (about 80 px), and the third line of a list row's text inside the row's 64 px. What fits,
 * what a press does, and which printing's price shows. When the prices are read, and when they come and go, is
 * `camera-scan-prices-h1541.e2e.ts` (AC 141). Prices are invented.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { blockFirebase, pressPauseOver, seedStorage, type Seed } from './fixtures';
import { holdExtraCopy, installFakeCamera, installHeldReader, showCard, type FakeCard } from './fake-camera';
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
async function openScan(page: Page, size: { width: number; height: number }, prices = true, kept: readonly string[] = []): Promise<void> {
  await blockFirebase(page.context());
  await page.context().route('https://www.tcgplayer.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>TCGplayer</title>' }));
  await installHeldReader(page, { hold: 'none', confidence: 90 });
  await installFakeCamera(page, { fixed: true });
  await holdExtraCopy(page); // SPEC-020 0.8.0: no read adds a copy; the extra copy is camera-scan-extra-h1780
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.evaluate((v) => localStorage.setItem('riftPrices.tcgplayer', v), JSON.stringify({ readAt: Date.now(), doc: { ...DOC, enabled: prices } }));
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  if (kept.length) await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [KEPT_KEY, JSON.stringify({ v: 1, lines: kept.map((p) => ({ p, n: 2 })) })] as const);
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
  await pressPauseOver(page);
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
  await expect(row(page, 'OGN-030a/298')).toBeVisible();
  await expect(screen(page).locator('app-price-chip')).toHaveCount(0);
  await expect(screen(page).locator('app-price-attribution')).toBeHidden();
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

/** One-line names and codes: "$1,234.50" first, then a landscape Battlefield ("No Price Info", a link), "No Price Info" (no match), "$0.40". */
const ROWS = ['OGN-265/298', 'OGN-275/298', 'OGN-247/298', 'OGN-030/298', 'OGN-280/298', 'OGN-281/298', 'OGN-277/298', 'OGN-288/298', 'OGN-015/298', 'OGN-012/298', 'OGN-001/298', 'OGN-002/298'];
const openList = async (page: Page) => {
  const toggle = screen(page).locator('.toggle');
  if (await toggle.count()) await toggle.click();
  await page.evaluate(() => {
    const w = window as unknown as { ng: { getComponent(e: Element | null): { keptCards: { set(v: null): void } }; applyChanges(c: unknown): void } };
    const c = w.ng.getComponent(document.querySelector('app-scan-screen'));
    c.keptCards.set(null); // no kept-cards banner
    w.ng.applyChanges(c);
  });
  await page.waitForTimeout(400);
};

for (const size of [{ width: 390, height: 844, rows: 2.2 }, { width: 360, height: 640, rows: 1.5 }, { width: 320, height: 640, rows: 1.5 }, { width: 844, height: 390, rows: 1.5 }, { width: 1440, height: 900, rows: 0 }]) {
  for (const prices of [true, false])
    test(`SCAN-108 (b), (e), (f), (h), SCAN-157 (b) / SPEC-020 AC 140 (${prices ? 'a' : 'e'}), (f), AC 159, SPEC-021 AC 18, AC 21, AC 22 (${size.width} x ${size.height}, prices ${prices ? 'on' : 'off'}): 12 rows, ${size.width === 1440 ? 'one line 64 px and a wrapped name taller' : 'all one height'}; ${prices ? 'each chip is whole under its code and touches nothing, and the attribution ends the list' : 'no chip, no attribution, no empty line'}; the guide box is not covered and has not moved`, async ({ page }) => {
      test.setTimeout(120_000);
      const desktop = size.width === 1440;
      await openScan(page, size, prices, ROWS);
      const guide = await box(screen(page).locator('.guide'));
      await openList(page);
      const rows = screen(page).locator('.row');
      await expect(rows).toHaveCount(12);
      const tall = await rows.evaluateAll((e) => e.map((r) => Math.round(r.getBoundingClientRect().height * 100) / 100));
      const shown = await box(screen(page).locator('#scan-rows'));
      const tray = await box(screen(page).locator('.tray'));
      expect(await box(screen(page).locator('.guide'))).toEqual(guide);
      expect(overlaps(guide, tray)).toBe(false);
      console.log(`AC 140 (f) ${size.width}x${size.height} prices ${prices ? 'on' : 'off'}: rows ${Math.min(...tall)} to ${Math.max(...tall)}, ${(shown.height / 64).toFixed(2)} shown, box ends ${guide.y + guide.height}, list from ${tray.y}`);
      if (desktop) for (const h of tall) expect(h).toBeGreaterThanOrEqual(63); // SCAN-108 (h): a wrapped name takes a line more
      if (!desktop) {
        for (const h of tall) expect(Math.abs(h - 64)).toBeLessThanOrEqual(1);
        expect(shown.height / 64).toBeGreaterThanOrEqual(size.rows - 0.11);
      }
      if (process.env['E2E_SHOTS']) await page.screenshot({ path: `${process.env['E2E_SHOTS']}/H-1610-${size.width}-${prices ? 'on' : 'off'}.png` });
      const foot = screen(page).locator('#scan-rows app-price-attribution');
      if (!prices) {
        await expect(screen(page).locator('app-price-chip')).toHaveCount(0);
        await expect(foot).toBeHidden();
        for (const t of await rows.locator('.row-text').all()) await expect(t).toHaveCSS('padding-bottom', '0px');
        return;
      }
      for (const [code, text] of [['OGN-265/298', '$1,234.50'], ['OGN-275/298', 'No Price Info'], ['OGN-247/298', 'No Price Info'], ['OGN-030/298', '$0.40']] as const) {
        const r = row(page, code);
        const c = r.locator('app-price-chip .chip');
        await expect(c).toHaveText(text);
        await expect(c.locator('app-icon:visible')).toHaveCount(0);
        const room = await r.evaluate((e) => e.querySelector('.fewer')!.getBoundingClientRect().left - e.querySelector('.row-text')!.getBoundingClientRect().left);
        const at = await box(c);
        console.log(`  ${size.width} ${code} "${text}": chip ${at.width.toFixed(1)} px, ${room.toFixed(1)} px up to the minus`);
        expect(await c.evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight), `${code}: the chip's text is cut`).toBe(true);
        for (const q of ['.row-art', '.row-name', '.row-code', '.fewer', '.more', '.remove']) expect(overlaps(at, await box(r.locator(q))), `${code}: the chip over ${q}`).toBe(false);
        const [codeBox, whole] = [await box(r.locator('.row-code')), await box(r)];
        expect(at.x).toBeCloseTo(codeBox.x, 0);
        expect(at.y).toBeGreaterThanOrEqual(codeBox.y + codeBox.height);
        expect(at.y + at.height).toBeLessThanOrEqual(whole.y + whole.height);
      }
      // Tab order: Change printing, the chip, then −.
      await row(page, 'OGN-030/298').locator('.row-change').focus();
      await page.keyboard.press('Tab');
      await expect(row(page, 'OGN-030/298').locator('app-card-price a')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(row(page, 'OGN-030/298').locator('.fewer')).toBeFocused();
      // Scrolled to the end: the last row, then both lines whole; the last row's buttons work.
      await screen(page).locator('#scan-rows').evaluate((e) => e.scrollTo(0, e.scrollHeight));
      const wrap = await box(screen(page).locator('#scan-rows'));
      const last = await box(rows.last());
      const lines = foot.locator('.line');
      await expect(lines).toHaveText(['Prices from TCGplayer, updated Dec 14, 2026', 'This product uses TCGplayer data but is not endorsed or certified by TCGplayer.']);
      for (const line of await lines.all()) {
        const b = await box(line);
        expect(b.y).toBeGreaterThanOrEqual(Math.max(wrap.y, last.y + last.height) - 0.5);
        expect(b.y + b.height).toBeLessThanOrEqual(wrap.y + wrap.height + 0.5);
      }
      await rows.last().locator('.more').click();
      await expect(rows.last().locator('.count')).toHaveText('3');
      await rows.last().locator('.fewer').click();
      await expect(rows.last().locator('.count')).toHaveText('2');
      await rows.last().locator('.remove').click();
      await expect(rows).toHaveCount(11);
    });
}

for (const size of [{ width: 320, height: 640 }, { width: 390, height: 844 }]) {
  test.describe('a list row on a touch screen', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: size });

    test(`SCAN-108 (d), (f), SCAN-061 / SPEC-020 AC 140 (f) (${size.width}): real taps: the row's chip opens TCGplayer, the art and the name open Change printing, −, + and Remove work; the chip's hit area is at least 44 x 44 px, inside its row, off the art and the buttons`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page, size, true, ROWS);
      await openList(page);
      for (const [code, id] of [['OGN-265/298', 900265], ['OGN-275/298', 900275], ['OGN-030/298', 900031]] as const) {
        const r = row(page, code);
        await r.evaluate((e) => e.scrollIntoView({ block: 'start' }));
        const hit = await r.evaluate((e) => {
          const a = e.querySelector('app-card-price a')!;
          const over = (x: number, y: number) => a.contains(document.elementFromPoint(x, y));
          const c = a.getBoundingClientRect();
          const b = e.getBoundingClientRect();
          const on = (q: string) => {
            const n = e.querySelector(q)!.getBoundingClientRect();
            let hits = 0;
            for (let x = n.left + 0.5; x < n.right; x++) for (let y = n.top + 0.5; y < n.bottom; y++) if (over(x, y)) hits++;
            return hits;
          };
          let [high, wide] = [0, 0];
          for (let y = b.top + 0.25; y < b.bottom; y += 0.5) if (over(c.left + c.width / 2, y)) high += 0.5;
          for (let x = b.left + 0.25; x < b.right; x += 0.5) if (over(x, c.top + c.height / 2)) wide += 0.5;
          const name = e.querySelector('.row-name')!.getBoundingClientRect();
          return { high, wide, outside: over(c.left + 5, b.top - 1) || over(c.left + 5, b.bottom + 1), art: on('.row-art'), fewer: on('.fewer'), more: on('.more'), remove: on('.remove'), name: over(name.left + 5, name.top + name.height / 2) };
        });
        console.log(`  ${size.width} ${code}: hit area ${hit.wide} x ${hit.high} px`);
        expect(hit.high).toBeGreaterThanOrEqual(44);
        expect(hit.wide).toBeGreaterThanOrEqual(44);
        expect({ ...hit, high: 0, wide: 0 }).toEqual({ high: 0, wide: 0, outside: false, art: 0, fewer: 0, more: 0, remove: 0, name: false });
        const c = await box(r.locator('app-card-price a'));
        const [tab] = await Promise.all([page.context().waitForEvent('page'), page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2)]);
        await tab.waitForURL(`https://www.tcgplayer.com/product/${id}`);
        await tab.close();
        await page.bringToFront();
      }
      const r = row(page, 'OGN-030/298');
      const tap = async (q: string) => {
        const b = await box(r.locator(q));
        await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      };
      const change = page.getByRole('dialog', { name: 'Change printing' });
      for (const q of ['.row-art', '.row-name']) {
        await tap(q);
        await expect(change).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(change).toHaveCount(0);
      }
      await tap('.more');
      await expect(r.locator('.count')).toHaveText('3');
      await tap('.fewer');
      await expect(r.locator('.count')).toHaveText('2');
      await tap('.remove');
      await expect(r).toHaveCount(0);
    });
  });
}
