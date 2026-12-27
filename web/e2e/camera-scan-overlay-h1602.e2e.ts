/**
 * H-1602 (SPEC-020 SCAN-157, AC 159; RJ 2026-12-16: "Treat the card list as an overlay, not affecting the scan box"): on a
 * phone the open list lies over the camera view. The guide box and the video keep their place and size whatever the list does.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { attachScanLog, holdExtraCopy, installFakeCamera, installHeldReader, installScanLog, showCard, type FakeCard } from './fake-camera';
import { buildRealSeed } from './real-cards';

const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';
const VIKTOR: FakeCard = { code: 'OGN • 265/298', name: ['Herald of the Arcane'] };
/** The guide box and the video as they were with the list closed before H-1602: x, y, width, height. */
const SIZES = [
  { size: { width: 390, height: 844 }, guide: [28.84375, 163.40625, 332.3125, 464.171875], video: [0, 0, 390, 779] },
  { size: { width: 360, height: 640 }, guide: [54, 117.5, 252, 352], video: [0, 0, 360, 575] },
  { size: { width: 320, height: 640 }, guide: [34, 117.5, 252, 352], video: [0, 0, 320, 575] },
];
const LANDSCAPE = { width: 844, height: 390 };
const IDS = ['OGN-247/298', 'OGN-030a/298', 'SFD-203/221', 'OGN-275/298', 'OGN-280/298', 'OGN-281/298', 'OGN-297/298', 'VEN-055/166', 'OGN-277/298', 'RAD-080/167', 'OGN-288/298', 'OGN-015/298'];

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});
test.afterEach(async ({ page }, info) => attachScanLog(page, info));

const screen = (page: Page) => page.locator('app-scan-screen');
const toggle = (page: Page) => screen(page).locator('.toggle');
type Rect = [x: number, y: number, w: number, h: number];
const rect = (page: Page, q: string): Promise<Rect> =>
  screen(page)
    .locator(q)
    .evaluate((e) => {
      const r = e.getBoundingClientRect();
      return [r.x, r.y, r.width, r.height];
    });
const overlap = (a: Rect, b: Rect) => Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));

/** Scan cards open, with `rows` cards kept from earlier (its banner shows until Start over). Every place the box and the video take is recorded. */
async function openScan(page: Page, size: { width: number; height: number }, rows: number): Promise<void> {
  await blockFirebase(page.context());
  await installHeldReader(page, { hold: 'none', confidence: 90 });
  await installFakeCamera(page, { fixed: true });
  await holdExtraCopy(page); // SPEC-020 0.8.0: no read adds a copy; the extra copy is camera-scan-extra-h1780
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  if (rows) await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [KEPT_KEY, JSON.stringify({ v: 1, lines: IDS.slice(0, rows).map((p) => ({ p, n: 2 })) })] as const);
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await expect(screen(page).locator('.pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  await installScanLog(page);
  if (rows) await expect(screen(page).locator('.kept')).toBeVisible();
  await page.evaluate(() => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const w = window as unknown as { ng: { getComponent(e: Element | null): Any }; __places: Record<string, string[]>; __moved: number };
    w.__places = { guide: [], video: [] };
    w.__moved = 0;
    const look = () => {
      for (const [k, q] of [['guide', '.guide'], ['video', 'video']]) {
        const r = document.querySelector(`app-scan-screen ${q}`)?.getBoundingClientRect();
        const v = r ? JSON.stringify([r.x, r.y, r.width, r.height]) : 'none';
        if (!w.__places[k].includes(v)) w.__places[k].push(v);
      }
      requestAnimationFrame(look);
    };
    look();
    const decider = w.ng.getComponent(document.querySelector('app-scan-screen'))['decider'] as Any;
    const moved = decider['guideMoved'] as (...a: unknown[]) => unknown;
    decider['guideMoved'] = function (this: unknown, ...a: unknown[]) {
      w.__moved++;
      return moved.apply(this, a);
    };
  });
}

const places = (page: Page) => page.evaluate(() => (window as unknown as { __places: Record<string, string[]> }).__places);
const setList = async (page: Page, open: boolean) => {
  if ((await toggle(page).getAttribute('aria-expanded')) !== String(open)) await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute('aria-expanded', String(open));
  await page.waitForTimeout(400);
};
const lock = async (page: Page, rows: number) => {
  await showCard(page, VIKTOR);
  await expect
    .poll(() => page.evaluate((k) => (JSON.parse(sessionStorage.getItem(k) ?? '{}') as { lines?: unknown[] }).lines?.length ?? 0, KEPT_KEY), { timeout: 20_000 })
    .toBe(rows + 1);
};

test.describe('SPEC-020 SCAN-157 the card list is an overlay (H-1602)', () => {
  for (const { size, guide, video } of SIZES)
    for (const rows of [0, 1, 3, 12])
      test(`AC 159 / SCAN-157 (${size.width} x ${size.height}, ${rows} rows): the box and the video never move or change size: list closed, open, the kept banner, a card added, a row removed, Undo, Start over`, async ({ page }) => {
        test.setTimeout(90_000);
        await openScan(page, size, rows);
        await page.waitForTimeout(400);
        for (const open of [true, false, true]) await setList(page, open);
        await expect(screen(page).locator('.row')).toHaveCount(rows);
        // A card added with the list open: its row, the newest, shows whole.
        await lock(page, rows);
        const wrap = await rect(page, '.rows-wrap');
        const row = await rect(page, '.row >> nth=0');
        await expect(screen(page).locator('.row').first()).toContainText('OGN-265/298');
        expect(row[1]).toBeGreaterThanOrEqual(wrap[1]);
        expect(row[1] + row[3]).toBeLessThanOrEqual(wrap[1] + wrap[3] + 0.5);
        // A row removed and put back by Undo, with the list open and closed.
        for (const open of [true, false]) {
          await setList(page, true);
          await screen(page).locator('.row').first().locator('.remove').click();
          await expect(screen(page).locator('.row')).toHaveCount(rows);
          await setList(page, open);
          await page.getByRole('button', { name: 'Undo' }).click();
          await setList(page, true);
          await expect(screen(page).locator('.row')).toHaveCount(rows + 1);
          await page.waitForTimeout(300);
        }
        await setList(page, false);
        if (rows) {
          await setList(page, true);
          await screen(page).locator('.start-over').click();
          await expect(screen(page).locator('.row')).toHaveCount(0);
          await page.waitForTimeout(300);
        }
        expect(await places(page)).toEqual({ guide: [JSON.stringify(guide)], video: [JSON.stringify(video)] });
        expect(await page.evaluate(() => (window as unknown as { __moved: number }).__moved), 'the scanner saw no move').toBe(0);
      });

  for (const { size } of [...SIZES, { size: LANDSCAPE }])
    test(`AC 159 / SCAN-157, SCAN-060 (${size.width} x ${size.height}): 12 rows scroll inside the open list, clear of the box and the pill; the last one is reached and used`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page, size, 12);
      await setList(page, true);
      const guide = await rect(page, '.guide');
      const pill = await rect(page, '.pill-row');
      const withBanner = await rect(page, '.tray');
      const rowsWithBanner = (await rect(page, '.rows-wrap'))[3];
      expect(rowsWithBanner).toBeGreaterThanOrEqual(89);
      expect(overlap(withBanner, pill)).toBe(0);
      if (size.height === 844) expect(overlap(withBanner, guide)).toBe(0);
      // The last row: scrolled to, whole, and its buttons work.
      const last = screen(page).locator('.row').last();
      await last.scrollIntoViewIfNeeded();
      const wrap = await rect(page, '.rows-wrap');
      const at = await rect(page, '.row >> nth=11');
      expect(at[1]).toBeGreaterThanOrEqual(wrap[1] - 0.5);
      expect(at[1] + at[3]).toBeLessThanOrEqual(wrap[1] + wrap[3] + 0.5);
      await last.locator('.more').click();
      await expect(last.locator('.count')).toHaveText('3');
      await last.locator('.remove').click();
      await expect(screen(page).locator('.row')).toHaveCount(11);
      // Without the banner it is clear of the box at every size.
      await page.evaluate(() => {
        type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
        const w = window as unknown as { ng: { getComponent(e: Element | null): Any; applyChanges(c: unknown): void } };
        const c = w.ng.getComponent(document.querySelector('app-scan-screen'));
        c['keptCards'].set(null);
        w.ng.applyChanges(c);
      });
      await expect(screen(page).locator('.kept')).toHaveCount(0);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const tray = await rect(page, '.tray');
      const shown = (await rect(page, '.rows-wrap'))[3];
      console.log(
        `AC 159 ${size.width}x${size.height}: box ${guide[1]} to ${guide[1] + guide[3]}; list from ${tray[1]}, ${(shown / 64).toFixed(2)} rows, covers ${overlap(tray, guide)} px; with the banner from ${withBanner[1]}, ${(rowsWithBanner / 64).toFixed(2)} rows, covers ${overlap(withBanner, guide)} px`,
      );
      expect(overlap(tray, guide)).toBe(0);
      expect(overlap(tray, pill)).toBe(0);
      expect(shown).toBeGreaterThanOrEqual(89);
    });

  for (const { size } of [...SIZES, { size: LANDSCAPE }])
    test(`AC 83, AC 159 / SCAN-117 (e), SCAN-157 (${size.width} x ${size.height}): with a kept list the hint shows whole, between the box and its banner`, async ({ page }) => {
      await openScan(page, size, 3);
      const hint = await rect(page, '.hint');
      await expect(screen(page).locator('.hint')).toBeVisible();
      expect(overlap(hint, await rect(page, '.tray'))).toBe(0);
      expect(overlap(hint, await rect(page, '.guide'))).toBe(0);
    });

  test('AC 159 / SCAN-157, SCAN-096 (a), SCAN-116 (390): with the list closed the kept banner never covers the card strip; with it open the strip is hidden, not focusable, and keeps its place', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, SIZES[0].size, 3);
    const kept = screen(page).locator('.kept');
    await lock(page, 3);
    const notRight = screen(page).locator('.not-right');
    await expect(notRight).toBeVisible();
    await expect(kept).toBeHidden();
    const strip = await rect(page, '.strip');
    expect(overlap(strip, await rect(page, '.tray'))).toBe(0);
    await setList(page, true);
    await expect(kept).toBeVisible();
    await expect(notRight).toBeHidden();
    await notRight.evaluate((e: HTMLElement) => e.focus());
    expect(await page.evaluate(() => document.activeElement?.classList.contains('not-right'))).toBe(false);
    expect(await rect(page, '.strip')).toEqual(strip);
    await setList(page, false);
    await expect(notRight).toBeVisible();
    await expect(kept).toBeHidden();
  });

  test('AC 159 / SCAN-157 (e) (390): Start over has the focus when a card is added: the focus moves to the list button, and the kept banner goes from over "Not right?"', async ({ page }) => {
    await openScan(page, SIZES[0].size, 3);
    await screen(page).locator('.start-over').focus();
    await lock(page, 3);
    await expect(screen(page).locator('.not-right')).toBeVisible();
    await expect(screen(page).locator('.kept')).toBeHidden();
    await expect(toggle(page)).toBeFocused();
  });
});
