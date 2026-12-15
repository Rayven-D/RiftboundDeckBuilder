/**
 * H-1541 (SPEC-020 SCAN-108 (g) "scanning never waits", SCAN-028, SCAN-112; SPEC-021 PRICE-101, PRICE-112): the guide
 * box stays where it is when a price read starts, ends or fails during a countdown, and a card swapped in then is still
 * read. The price read is held and settled by the test, through the dev build's `ng` debug API; nothing is fetched.
 * Prices are invented.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { installFakeCamera, installHeldReader, showCard, type FakeCard } from './fake-camera';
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
    test(`SCAN-108 (g), (h), SCAN-112 / SPEC-020 AC 81 (b), (d), (e), (f) / PRICE-101, PRICE-112 (H-1541, 390, tray ${tray ? 'open' : 'closed'}): ${what} during a countdown: the guide box stays, and the card swapped in is read`, async ({ page }) => {
      test.setTimeout(120_000);
      await openCollection(page);
      if (before) await startRead(page);
      await openScan(page, tray);
      // Opening the screen made the read (SCAN-108 (g)); a read that "starts" later is a second one, after this failed.
      if (!before) await page.evaluate(() => (window as unknown as Win).__price.fail());
      await showCard(page, A);
      await expect.poll(() => list(page), { timeout: 30_000 }).toEqual(['OGN-247/298 x1']);
      await countdown(page);
      // With the tray open A's new row itself moves the box, prices or not; a swap counts once that move is 1.5 s old (SCAN-028).
      await page.waitForTimeout(tray ? 1900 : 400);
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
      // SCAN-108 (g): a card read before the prices arrived gets its chip, where the screen kept room for it.
      const chips = page.locator('app-scan-screen app-price-chip');
      if (how === 'end') await expect(chips.first()).toContainText('$'); // the room was kept (AC 81 (b), (d)), the document fills it
      else await expect(chips).toHaveCount(0);
      expect(await page.evaluate(() => (window as unknown as Win).__price.reads)).toBe(before ? 1 : 2); // new chips read nothing again (AC 81 (e)): the opening read, and the one the test starts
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
  if (await ask.isVisible({ timeout: 1000 }).catch(() => false)) await ask.getByRole('button', { name: 'Discard' }).click(); // a non-empty list asks first (SCAN-062)
  await expect(page.locator('app-scan-screen')).toHaveCount(0);
};
const guideTop = (page: Page) => page.evaluate(() => document.querySelector('app-scan-screen .guide')!.getBoundingClientRect().toJSON());

test('SCAN-108 (g) / PRICE-112 / SPEC-020 AC 81 (a), SPEC-021 AC 35 (390): a 30 h old document and a failed read on Collection a moment ago: opening the scanner makes exactly 1 read, and the card then shows "$5.57"', async ({ page }) => {
  test.setTimeout(120_000);
  await openCollection(page, { hoursOld: 30, enabled: true }); // the Collection page's own read failed (blocked network)
  await openScan(page, false);
  expect(await reads(page)).toBe(1);
  await settle(page, 'end');
  await showCard(page, A);
  await expect(page.locator('app-scan-screen .strip app-card-price a')).toHaveText(/\$5\.57/, { timeout: 30_000 });
  expect(await reads(page)).toBe(1);
});

test('SCAN-108 (g) / PRICE-112 / SPEC-020 AC 81 (a), SPEC-021 AC 35 (390): a document 3 h old: opening the scanner makes 0 reads', async ({ page }) => {
  test.setTimeout(120_000);
  await openCollection(page, { hoursOld: 3, enabled: true });
  await openScan(page, false);
  await page.waitForTimeout(500);
  expect(await reads(page)).toBe(0);
});

test('SCAN-108 (h) / PRICE-101 / SPEC-020 AC 81 (c), (f) (390): a 30 h old document with enabled false, the new one arrives after the scanner is ready: no room, no chip, no attribution, the guide box does not move; opened again, the chips show', async ({ page }) => {
  test.setTimeout(120_000);
  await openCollection(page, { hoursOld: 30, enabled: false });
  await openScan(page, false);
  expect(await reads(page)).toBe(1);
  await expect(page.locator('app-scan-screen.priced')).toHaveCount(0);
  const before = await guideTop(page);
  await settle(page, 'end');
  await page.waitForTimeout(400);
  expect(await guideTop(page)).toEqual(before);
  await expect(page.locator('app-scan-screen.priced')).toHaveCount(0);
  await expect(page.locator('app-scan-screen app-price-attribution')).toHaveCount(0);
  await showCard(page, A);
  await expect.poll(() => list(page), { timeout: 30_000 }).toEqual(['OGN-247/298 x1']); // scanning works
  await expect(page.locator('app-scan-screen app-price-chip')).toHaveCount(0);
  await page.waitForTimeout(2000);
  await closeScan(page);
  await openScan(page, false);
  await expect(page.locator('app-scan-screen.priced')).toHaveCount(1);
  await page.locator('app-scan-screen .toggle').click();
  await expect(page.locator('app-scan-screen .row app-card-price a')).toHaveText(/\$5\.57/);
});

test('SCAN-108 (h) / PRICE-101 / SPEC-020 AC 81 (d), (f) (390): no cached document and the read fails: no chip, no notice, the empty room stays and the box does not move; closed and opened again, 1 read is made at once and the chips show', async ({ page }) => {
  test.setTimeout(120_000);
  await openCollection(page); // the Collection page's own read failed a moment ago
  await openScan(page, false);
  expect(await reads(page)).toBe(1);
  await expect(page.locator('app-scan-screen.priced')).toHaveCount(1);
  const before = await guideTop(page);
  const notices = await page.locator('.mat-mdc-snack-bar-container').count(); // other notices may be up; the failed read adds none
  await settle(page, 'fail');
  await page.waitForTimeout(400);
  expect(await guideTop(page)).toEqual(before);
  await expect(page.locator('app-scan-screen.priced')).toHaveCount(1); // the empty room stays until the scanner closes
  await expect(page.locator('app-scan-screen app-price-chip')).toHaveCount(0);
  await expect(page.locator('.mat-mdc-snack-bar-container')).toHaveCount(notices);
  await closeScan(page);
  await openScan(page, false);
  expect(await reads(page)).toBe(2);
  await settle(page, 'end');
  await showCard(page, A);
  await expect(page.locator('app-scan-screen .strip app-card-price a')).toHaveText(/\$5\.57/, { timeout: 30_000 });
});
