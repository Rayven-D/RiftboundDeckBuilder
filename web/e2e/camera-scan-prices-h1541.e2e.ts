/**
 * H-1541 (SPEC-020 SCAN-108 (g) "scanning never waits", SCAN-028, SCAN-112; SPEC-021 PRICE-101, PRICE-112): the guide
 * box stays where it is when a price read starts, ends or fails during a countdown, and a card swapped in then is still
 * read. H-1610 (SPEC-020 0.6.0 SCAN-108 (h), AC 141): nothing is reserved for prices; chips and attribution come and go in
 * the strip and the list together, inside rows of one height. The price read is held and settled by the test, through the
 * dev build's `ng` debug API; nothing is fetched. Prices are invented.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { holdExtraCopy, installFakeCamera, installHeldReader, showCard, type FakeCard } from './fake-camera';
import { buildRealSeed } from './real-cards';

const A: FakeCard = { code: 'OGN • 247/298', name: ['Daughter of the Void'] };
const B: FakeCard = { code: 'OGN • 265/298', name: ['Herald of the Arcane'] };
const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';
const DOC = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: '2026-12-14T20:06:31+0000',
  syncedAt: '2026-12-14T21:00:00.000Z',
  p: { 'OGN-247/298': { id: 900247, n: 5.57 }, 'OGN-265/298': { id: 900265, n: 0.12 } },
  stats: { linked: 2, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
};

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

interface Held {
  data: { read: () => Promise<unknown>; failedAt: number | null; want(): void; settled(): Promise<void> };
  end(doc: unknown): void;
  fail(): void;
  reads: number;
}
interface Win {
  __price: Held;
  __guide: string[];
  ng: { getComponent(el: Element): { prices: Held['data'] } };
}

/** Collection open with its own (blocked) price read over; from now on the test holds every read. */
async function openCollection(page: Page, cache?: { hoursOld: number; enabled: boolean }): Promise<void> {
  await blockFirebase(page.context());
  await installHeldReader(page, { hold: 'none', confidence: 90 });
  await installFakeCamera(page, { fixed: true });
  await holdExtraCopy(page); // SPEC-020 0.8.0: no read adds a copy; the extra copy is camera-scan-extra-h1780
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  if (cache) {
    const stored = JSON.stringify({ readAt: Date.now() - cache.hoursOld * 3_600_000, doc: { ...DOC, enabled: cache.enabled } });
    await page.evaluate((v) => localStorage.setItem('riftPrices.tcgplayer', v), stored);
  }
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  await page.evaluate(async () => {
    const w = window as unknown as Win;
    const data = w.ng.getComponent(document.querySelector('app-collection-page')!).prices;
    await data.settled();
    const held: Held = { data, reads: 0, end: () => undefined, fail: () => undefined };
    data.read = () => {
      held.reads++;
      return new Promise((res, rej) => {
        held.end = res;
        held.fail = () => rej(new Error('offline'));
      });
    };
    w.__price = held;
  });
}

/** A read starts now, as after the retry pause. */
const startRead = (page: Page) =>
  page.evaluate(() => {
    const { data } = (window as unknown as Win).__price;
    data.failedAt = null;
    data.want();
  });

async function openScan(page: Page, tray: boolean): Promise<void> {
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await expect(page.locator('app-scan-screen .pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  if (tray) await page.locator('app-scan-screen .toggle').click();
}

/** From now on every frame's guide box place and size, each new one once. */
const watchGuide = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as Win;
    w.__guide = [];
    const tick = () => {
      const r = document.querySelector('app-scan-screen .guide')?.getBoundingClientRect();
      const now = r ? [r.x, r.y, r.width, r.height].map((n) => n.toFixed(1)).join(' ') : 'none';
      if (w.__guide.at(-1) !== now) w.__guide.push(now);
      requestAnimationFrame(tick);
    };
    tick();
  });
const guidePlaces = (page: Page) => page.evaluate(() => (window as unknown as Win).__guide);
const list = (page: Page) =>
  page.evaluate((k) => {
    const kept = JSON.parse(sessionStorage.getItem(k) ?? '{}') as { lines?: { p: string; n: number }[] };
    return (kept.lines ?? []).map((l) => `${l.p} x${l.n}`).sort();
  }, KEPT_KEY);
const countdown = (page: Page) => expect(page.locator('app-scan-screen .pill')).toHaveText(/^Next card in /);

const CASES = [
  ['a read running when the screen opened fails', true, 'fail'],
  ['a read running when the screen opened ends with prices', true, 'end'],
  ['a read starts and fails', false, 'fail'],
  ['a read starts and ends with prices', false, 'end'],
] as const;
for (const tray of [false, true]) {
  for (const [what, before, how] of CASES) {
    test(`SCAN-108 (g), (h), SCAN-112 / SPEC-020 AC 141 (b), (d), (e), (f) / PRICE-101, PRICE-112 (H-1541, 390, tray ${tray ? 'open' : 'closed'}): ${what} during a countdown: the guide box stays, and the card swapped in is read`, async ({ page }) => {
      test.setTimeout(120_000);
      await openCollection(page);
      if (before) await startRead(page);
      await openScan(page, tray);
      // Opening the screen made the read (SCAN-108 (g)); a read that "starts" later is a second one, after this failed.
      if (!before) await page.evaluate(() => (window as unknown as Win).__price.fail());
      await showCard(page, A);
      await expect.poll(() => list(page), { timeout: 30_000 }).toEqual(['OGN-247/298 x1']);
      await countdown(page);
      // AC 141 (b): while the first read runs, the strip's third line is a placeholder of the chip's size; after a failure there is none.
      await expect(page.locator('app-scan-screen .strip .chip--skeleton')).toHaveCount(before ? 1 : 0);
      await page.waitForTimeout(400);
      await watchGuide(page);
      await showCard(page, B);
      await page.waitForTimeout(200);
      if (!before) {
        await startRead(page);
        await page.waitForTimeout(200);
      }
      await countdown(page);
      await page.evaluate(([how, doc]) => {
        const p = (window as unknown as Win).__price;
        if (how === 'fail') p.fail();
        else p.end(doc);
      }, [how, DOC] as const);
      await page.waitForTimeout(250);
      await countdown(page);
      expect(await guidePlaces(page)).toHaveLength(1);
      await expect.poll(() => list(page), { timeout: 15_000 }).toEqual(['OGN-247/298 x1', 'OGN-265/298 x1']);
      // SCAN-108 (g), (h): a card read before the prices arrived gets its chip.
      const chips = page.locator('app-scan-screen app-price-chip');
      if (how === 'end') await expect(chips.first()).toContainText('$');
      else await expect(chips).toHaveCount(0);
      expect(await page.evaluate(() => (window as unknown as Win).__price.reads)).toBe(before ? 1 : 2); // new chips read nothing again (AC 141 (e)): the opening read, and the one the test starts
    });
  }
}

const reads = (page: Page) => page.evaluate(() => (window as unknown as Win).__price.reads);
const settle = (page: Page, how: 'end' | 'fail') =>
  page.evaluate(([how, doc]) => {
    const p = (window as unknown as Win).__price;
    if (how === 'fail') p.fail();
    else p.end(doc);
  }, [how, DOC] as const);
const closeScan = async (page: Page) => {
  await page.keyboard.press('Escape');
  const ask = page.getByRole('alertdialog');
  // A non-empty list asks first (SCAN-062). H-1690: `isVisible` does not wait (its timeout is ignored), so a question that
  // opened a moment later was missed; wait for one of the two outcomes.
  await expect.poll(async () => (await ask.count()) > 0 || (await page.locator('app-scan-screen').count()) === 0).toBe(true);
  if (await ask.count()) await ask.getByRole('button', { name: 'Discard' }).click();
  await expect(page.locator('app-scan-screen')).toHaveCount(0);
};
const screen = (page: Page) => page.locator('app-scan-screen');
const strip = (page: Page) => screen(page).locator('.strip');
const row = (page: Page, code: string) => screen(page).locator('.row').filter({ hasText: code });
const attribution = (page: Page) => screen(page).locator('#scan-rows app-price-attribution');
const height = async (page: Page, q: string) => screen(page).locator(q).first().evaluate((e) => e.getBoundingClientRect().height);
/** SCAN-108 (h): nothing of prices is drawn or takes room in the strip or the list: no chip, placeholder, attribution or line kept free. */
async function noPrices(page: Page): Promise<void> {
  await expect(screen(page).locator('app-price-chip')).toHaveCount(0);
  for (const host of await screen(page).locator('app-card-price, app-price-attribution').all()) await expect(host).toHaveCSS('display', 'none');
  for (const text of await screen(page).locator('.row-text').all()) await expect(text).toHaveCSS('padding-bottom', '0px');
}
const toggle = (page: Page) => page.locator('app-scan-screen .toggle').click();
const guideTop = (page: Page) => page.evaluate(() => document.querySelector('app-scan-screen .guide')!.getBoundingClientRect().toJSON());

test('SCAN-108 (g) / PRICE-112 / SPEC-020 AC 141 (a), SPEC-021 AC 35 (390): a 30 h old document and a failed read on Collection a moment ago: opening the scanner makes exactly 1 read, and the card then shows "$5.57"', async ({ page }) => {
  test.setTimeout(120_000);
  await openCollection(page, { hoursOld: 30, enabled: true }); // the Collection page's own read failed (blocked network)
  await openScan(page, false);
  expect(await reads(page)).toBe(1);
  await settle(page, 'end');
  await showCard(page, A);
  await expect(page.locator('app-scan-screen .strip app-card-price .chip:not(.chip--skeleton)')).toHaveText(/\$5\.57/, { timeout: 30_000 });
  expect(await reads(page)).toBe(1);
});

test('SCAN-108 (g) / PRICE-112 / SPEC-020 AC 141 (a), SPEC-021 AC 35 (390): a document 3 h old: opening the scanner makes 0 reads', async ({ page }) => {
  test.setTimeout(120_000);
  await openCollection(page, { hoursOld: 3, enabled: true });
  await openScan(page, false);
  await page.waitForTimeout(500);
  expect(await reads(page)).toBe(0);
});

const hidePage = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
/** The page hidden, then shown, and the scanner ready again. */
async function hideAndShow(page: Page): Promise<void> {
  await hidePage(page, true);
  await page.waitForTimeout(300);
  await hidePage(page, false);
  await expect(page.locator('app-scan-screen .pause')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(300);
}
test('SCAN-108 (h) / PRICE-101 / SPEC-020 AC 141 (b), (f) (390): no cached document and the read still running: the strip and the row show a placeholder and no attribution; the document arrives: both show "$5.57" at once, the attribution ends the list, the row is as tall as before and the guide box stays', async ({ page }) => {
  test.setTimeout(120_000);
  await openCollection(page);
  await openScan(page, true);
  await watchGuide(page);
  await showCard(page, A);
  await expect.poll(() => list(page), { timeout: 30_000 }).toEqual(['OGN-247/298 x1']);
  await expect(strip(page).locator('.chip--skeleton')).toHaveCount(1);
  await expect(row(page, 'OGN-247/298').locator('.chip--skeleton')).toBeVisible();
  await expect(screen(page).locator('app-card-price .chip:not(.chip--skeleton)')).toHaveCount(0);
  await expect(attribution(page)).toBeHidden();
  const before = [await height(page, '.row'), await height(page, '.strip'), await height(page, '.slot')];
  expect(before[0]).toBeCloseTo(64, 0);
  await settle(page, 'end');
  await expect(strip(page).locator('app-card-price .chip:not(.chip--skeleton)')).toHaveText(/\$5\.57/);
  await expect(row(page, 'OGN-247/298').locator('app-card-price .chip:not(.chip--skeleton)')).toHaveText(/\$5\.57/);
  await expect(attribution(page)).toContainText('Prices from TCGplayer, updated Dec 14, 2026');
  await expect(attribution(page)).toContainText('This product uses TCGplayer data but is not endorsed or certified by TCGplayer.');
  expect(await attribution(page).evaluate((e) => e.previousElementSibling?.className === 'rows' && e.nextElementSibling === null)).toBe(true);
  await page.waitForTimeout(400);
  expect([await height(page, '.row'), await height(page, '.strip'), await height(page, '.slot')]).toEqual(before);
  expect(await guidePlaces(page)).toHaveLength(1);
});

test('SCAN-108 (h) / PRICE-101 / SPEC-020 AC 141 (c), (f) (390): a 30 h old document with enabled false, the new one arrives while it scans: the strip\'s and the row\'s chip "$5.57" and the attribution show at once, with no restart; the strip, the row and the guide box keep their size and place', async ({ page }) => {
  test.setTimeout(120_000);
  await openCollection(page, { hoursOld: 30, enabled: false });
  await openScan(page, true);
  expect(await reads(page)).toBe(1);
  await showCard(page, A);
  await expect.poll(() => list(page), { timeout: 30_000 }).toEqual(['OGN-247/298 x1']); // scanning works
  await expect(row(page, 'OGN-247/298')).toBeVisible();
  await noPrices(page);
  const at = async () => [await guideTop(page), await strip(page).boundingBox(), await height(page, '.row'), await height(page, '.slot')];
  const before = await at();
  expect(before[2]).toBeCloseTo(64, 0);
  await settle(page, 'end');
  await expect(strip(page).locator('app-card-price .chip:not(.chip--skeleton)')).toHaveText(/\$5\.57/);
  await expect(row(page, 'OGN-247/298').locator('app-card-price .chip:not(.chip--skeleton)')).toHaveText(/\$5\.57/);
  await expect(attribution(page)).toContainText('Prices from TCGplayer, updated');
  await page.waitForTimeout(400);
  expect(await at()).toEqual(before);
  await toggle(page);
  await expect(strip(page).locator('app-card-price .chip:not(.chip--skeleton)')).toBeVisible();
  expect(await reads(page)).toBe(1);
});

test('SCAN-108 (g), (h) / PRICE-101 / SPEC-020 AC 141 (d), (f), SPEC-021 AC 35 (390): no cached document and the read fails: the placeholders go at once and nothing of prices is left, no notice; the page hidden and shown makes no read; closed and opened again, 1 read is made at once and the chips show', async ({ page }) => {
  test.setTimeout(120_000);
  await openCollection(page); // the Collection page's own read failed a moment ago
  await openScan(page, true);
  expect(await reads(page)).toBe(1);
  await showCard(page, A);
  await expect.poll(() => list(page), { timeout: 30_000 }).toEqual(['OGN-247/298 x1']);
  await expect(row(page, 'OGN-247/298').locator('.chip--skeleton')).toBeVisible();
  await page.waitForTimeout(400);
  const before = [await guideTop(page), await height(page, '.row'), await height(page, '.slot')];
  const notices = await page.locator('.mat-mdc-snack-bar-container').count(); // other notices may be up; the failed read adds none
  await settle(page, 'fail');
  await page.waitForTimeout(400);
  await noPrices(page);
  expect([await guideTop(page), await height(page, '.row'), await height(page, '.slot')]).toEqual(before);
  expect(await screen(page).locator('#scan-rows').evaluate((e) => e.scrollHeight - e.querySelector('.rows')!.getBoundingClientRect().height)).toBeLessThanOrEqual(Math.max(0, (await height(page, '#scan-rows')) - before[1]!) + 1); // nothing under the last row
  await expect(page.locator('.mat-mdc-snack-bar-container')).toHaveCount(notices);
  await hideAndShow(page);
  expect(await reads(page)).toBe(1);
  await noPrices(page);
  await closeScan(page);
  await showCard(page, null); // else the first card may be added again just as the second one is laid, and its name check reads the second (H-1618)
  await openScan(page, false);
  expect(await reads(page)).toBe(2);
  await settle(page, 'end');
  await showCard(page, B);
  await expect(strip(page).locator('app-card-price .chip:not(.chip--skeleton)')).toHaveText(/\$0\.12/, { timeout: 30_000 });
});

test('SCAN-108 (g) / SPEC-020 AC 141 (d) (390): with prices shown, the page hidden and shown makes no read and the chips stay', async ({ page }) => {
  test.setTimeout(120_000);
  await openCollection(page, { hoursOld: 30, enabled: true });
  await openScan(page, true);
  await settle(page, 'end');
  await showCard(page, A);
  await expect(row(page, 'OGN-247/298').locator('app-card-price .chip:not(.chip--skeleton)')).toHaveText(/\$5\.57/, { timeout: 30_000 });
  await hideAndShow(page);
  await expect(row(page, 'OGN-247/298').locator('app-card-price .chip:not(.chip--skeleton)')).toHaveText(/\$5\.57/);
  await expect(attribution(page)).toContainText('Prices from TCGplayer, updated');
  expect(await reads(page)).toBe(1);
});

/** One-line names and codes, a landscape Battlefield (OGN-275) second. */
const ROWS = ['OGN-247/298', 'OGN-275/298', 'OGN-265/298', 'OGN-280/298', 'OGN-281/298', 'OGN-277/298', 'OGN-288/298', 'OGN-015/298', 'OGN-012/298', 'OGN-030/298', 'OGN-001/298', 'OGN-002/298'];
for (const size of [{ width: 390, height: 844, rows: 2.2 }, { width: 360, height: 640, rows: 1.5 }, { width: 320, height: 640, rows: 1.5 }, { width: 844, height: 390, rows: 1.5 }, { width: 1440, height: 900, rows: 0 }]) {
  for (const how of ['end', 'fail'] as const)
    test(`SCAN-108 (e), (h), SCAN-157 (b) / SPEC-020 AC 140 (f), AC 141 (b), (d), (f), AC 159 (${size.width} x ${size.height}): 12 rows while the first read runs and after it ${how === 'end' ? 'ends with prices' : 'fails'}: every row keeps its height, the open list shows as many rows, and the guide box is not covered and does not move`, async ({ page }) => {
      test.setTimeout(120_000);
      const desktop = size.width === 1440;
      await openCollection(page);
      await page.setViewportSize(size);
      await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [KEPT_KEY, JSON.stringify({ v: 1, lines: ROWS.map((p) => ({ p, n: 1 })) })] as const);
      await openScan(page, !desktop);
      await expect(screen(page).locator('.row')).toHaveCount(12);
      await page.evaluate(() => {
        const w = window as unknown as { ng: { getComponent(e: Element | null): { keptCards: { set(v: null): void } }; applyChanges(c: unknown): void } };
        const c = w.ng.getComponent(document.querySelector('app-scan-screen'));
        c.keptCards.set(null); // no kept-cards banner
        w.ng.applyChanges(c);
      });
      await expect(screen(page).locator('.kept')).toHaveCount(0);
      await page.waitForTimeout(400);
      const look = () =>
        page.evaluate(() => {
          const r = (q: string) => document.querySelector(`app-scan-screen ${q}`)!.getBoundingClientRect();
          const [guide, tray, wrap] = [r('.guide'), r('.tray'), r('#scan-rows')];
          const rows = [...document.querySelectorAll('app-scan-screen .row')].map((e) => Math.round(e.getBoundingClientRect().height * 100) / 100);
          const over = Math.min(guide.right, tray.right) > Math.max(guide.left, tray.left) ? Math.max(0, guide.bottom - tray.top) : 0;
          return { guide: [guide.x, guide.y, guide.width, guide.height], rows, list: wrap.height, over };
        });
      await expect(screen(page).locator('.row .chip--skeleton')).toHaveCount(12);
      const before = await look();
      await settle(page, how);
      if (how === 'end') await expect(screen(page).locator('.row app-price-chip .chip:not(.chip--skeleton)')).toHaveCount(12);
      else await noPrices(page);
      await page.waitForTimeout(300);
      const after = await look();
      console.log(`AC 140 (f) ${size.width}x${size.height} reading: rows ${Math.min(...before.rows)} to ${Math.max(...before.rows)}, ${(before.list / 64).toFixed(2)} shown, covers ${before.over}; ${how === 'end' ? 'prices came' : 'read failed'}: rows ${Math.min(...after.rows)} to ${Math.max(...after.rows)}, ${(after.list / 64).toFixed(2)} shown, covers ${after.over}`);
      expect(after.guide).toEqual(before.guide);
      expect(before.over).toBe(0);
      expect(after.over).toBe(0);
      if (desktop) return; // names wrap in the side panel (H-1255), so a row may be taller there
      for (const h of [...before.rows, ...after.rows]) expect(Math.abs(h - 64)).toBeLessThanOrEqual(1);
      expect(after.list).toBe(before.list);
      expect(after.list / 64).toBeGreaterThanOrEqual(size.rows - 0.11);
    });
}
