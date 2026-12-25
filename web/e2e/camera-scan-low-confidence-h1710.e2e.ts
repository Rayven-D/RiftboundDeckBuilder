/**
 * H-1710 (SPEC-020 SCAN-052 (e), AC 170, Open question 34 (h)): a full code that only one filter reads, every read below
 * confidence 60, and no name, on the fake camera with the real reader. Before 0.6.4 such a card never ended in a lock or a
 * question; now "Is this the right card?" opens 2.5 s after the sharp stretch began, nothing is added until a choice, and a
 * skipped card is not asked about again while it lies there.
 *
 * The fake card prints dark text, which only the Otsu filter reads (`otsu` and `flip` are one filter, SCAN-022); the AC's
 * example is a card only `adapt` reads, which the fake camera cannot draw. The rule is the same for either filter (the unit
 * tests in `scan-decider.spec.ts` use `adapt`). The card has no name lines, so no name is ever read.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { attachScanLog, holdExtraCopy, installFakeCamera, installHeldReader, installScanLog, pageNow, type FakeCard } from './fake-camera';
import { buildRealSeed } from './real-cards';

const PHONE = { width: 390, height: 844 };
const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';
const ROW = 'VEN-177/166';
/** Renekton, Brute (overnumbered), with no name printed: its code is all there is to read. */
const CARD: FakeCard = { code: 'VEN • 177/166' };
const REASON = 'Read with low confidence (VEN-177/166). Tap the right card.';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});
test.afterEach(async ({ page }, info) => attachScanLog(page, info));

const screen = (page: Page) => page.locator('app-scan-screen');
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Is this the right card?' });
const lines = (page: Page): Promise<Record<string, number>> =>
  page.evaluate((key) => {
    const ls = (JSON.parse(sessionStorage.getItem(key) ?? '{}') as { lines?: { p: string; n: number }[] }).lines ?? [];
    return Object.fromEntries(ls.map((l) => [l.p, l.n]));
  }, KEPT_KEY);
const lay = (page: Page, card: FakeCard | null): Promise<number> =>
  page.evaluate((c) => {
    (window as unknown as { __cam: { card: unknown } }).__cam.card = c;
    return performance.now();
  }, card);

async function openScan(page: Page, confidence: number): Promise<void> {
  await blockFirebase(page.context());
  await installHeldReader(page, { hold: 'none', confidence });
  await installFakeCamera(page, { fixed: true, shake: 0 });
  await holdExtraCopy(page); // SPEC-020 0.8.0: no read adds a copy; the extra copy is camera-scan-extra-h1780
  await page.setViewportSize(PHONE);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await expect(screen(page).locator('.pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  await installScanLog(page);
}

test.describe('H-1710 the picker for a full code read only in one filter, below confidence 60, with no name', () => {
  test('AC 170 / SCAN-052 (e), Open question 34 (h) (390): every read at confidence 45, one filter, no name: nothing is added, "Is this the right card?" opens with VEN-177/166 first and the low-confidence reason, not before 2.5 s; Skip adds nothing and it is not asked again while the card lies there; shown again after it left, a choice adds one copy', async ({ page }) => {
    test.setTimeout(180_000);
    await openScan(page, 45);
    await lay(page, null);
    await page.waitForTimeout(1500);
    const laid = await lay(page, CARD);
    await expect(sheet(page)).toBeVisible({ timeout: 30_000 });
    const opened = await pageNow(page);
    expect(opened - laid, 'SCAN-052 (e): not before 2.5 s of sharp frames').toBeGreaterThanOrEqual(2500);
    await expect(sheet(page).locator('.reason')).toHaveText(REASON);
    await expect(sheet(page).locator('.opt-best .code')).toHaveText(/^VEN-177\/166/);
    expect(await lines(page), 'nothing is on the list until a choice').toEqual({});
    // Scanning waits for the answer, as for every picker (SCAN-121 (f)).
    await expect(screen(page).locator('.pill')).not.toHaveText(/^(Looking for a card|Hold the card steady)$/);

    // Skip: nothing added, and the card still lying there is not asked about again (Open question 34 (h), SCAN-028).
    await sheet(page).getByRole('button', { name: 'Skip' }).click();
    await expect(sheet(page)).toHaveCount(0);
    const from = await pageNow(page);
    while ((await pageNow(page)) - from < 12_000) {
      expect(await sheet(page).count(), 'asked again while it lies there').toBe(0);
      await page.waitForTimeout(100);
    }
    expect(await lines(page)).toEqual({});

    // Taken away and shown again: asked again; the choice adds one copy.
    await lay(page, null);
    await page.waitForTimeout(1500);
    await lay(page, CARD);
    await expect(sheet(page)).toBeVisible({ timeout: 30_000 });
    await sheet(page).locator('.opt-best').click();
    await expect(sheet(page)).toHaveCount(0);
    await expect.poll(() => lines(page)).toEqual({ [ROW]: 1 });
  });

  test('AC 170 / SCAN-021 (390): the same card read at confidence 90 is added at once by its code, and no picker opens', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, 90);
    await lay(page, null);
    await page.waitForTimeout(1500);
    await lay(page, CARD);
    await expect.poll(() => lines(page), { timeout: 30_000 }).toEqual({ [ROW]: 1 });
    const from = await pageNow(page);
    while ((await pageNow(page)) - from < 6000) {
      expect(await sheet(page).count(), 'no picker for a confident read').toBe(0);
      await page.waitForTimeout(100);
    }
  });
});
