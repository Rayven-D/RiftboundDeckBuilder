/**
 * H-1915 (SPEC-020 SCAN-186 (b), Open question 54 (f)): how often one alt art in a shaking hand leaves a second row, that of its plain
 * print. A count, not a check, so it runs only with `A_SHAKE=1`; to compare two builds, run this same file on both. The card is the one of
 * `camera-scan-lost-a-h1920`: on GitHub's machines the adaptive filter loses its `a`. AC 61's cards have no `a` print and can't show this.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { attachScanLog, holdExtraCopy, installFakeCamera, installHeldReader, installScanLog, type FakeCard } from './fake-camera';
import { buildRealSeed } from './real-cards';

const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';
const YI: FakeCard = { code: 'UNL • 113a/219', name: ['Master Yi', 'TEMPERED'], light: true };
const [YI_ROW, PLAIN_ROW] = ['UNL-113a/219', 'UNL-113/219'];
const TRIES = 8;

test.skip(!process.env['A_SHAKE'], 'a count: A_SHAKE=1');

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});
test.afterEach(async ({ page }, info) => attachScanLog(page, info));

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Is this the right card?' });
const lines = (page: Page): Promise<Record<string, number>> =>
  page.evaluate((key) => {
    const ls = (JSON.parse(sessionStorage.getItem(key) ?? '{}') as { lines?: { p: string; n: number }[] }).lines ?? [];
    return Object.fromEntries(ls.map((l) => [l.p, l.n]));
  }, KEPT_KEY);
const lay = (page: Page, card: FakeCard | null) =>
  page.evaluate((c) => void ((window as unknown as { __cam: { card: unknown } }).__cam.card = c), card);

for (const shake of [0.01, 0.03])
  for (const [speed, o] of [
    ['normal speed', { confidence: 90 }],
    ['1.4 s a read, confidence 20', { readMs: 1400, confidence: 20 }],
  ] as const) {
    test(`H-1915 (390, ${speed}, a hand that shakes ${shake * 100} % of the box): ${TRIES} times one alt art, each time taken away again: how often a second row stays`, async ({ page }) => {
      test.setTimeout(420_000);
      await blockFirebase(page.context());
      await installHeldReader(page, { hold: 'none', ...o });
      await installFakeCamera(page, { fixed: true, shake });
      await holdExtraCopy(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
      await seedStorage(page, seed);
      await page.goto('/collection');
      await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
      await page.locator('app-page-fab button').click();
      await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
      await expect(page.locator('app-scan-screen .pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
      await installScanLog(page);

      const n = { right: 0, extraRow: 0, plainOnly: 0, alsoAsked: 0, nothing: 0, other: 0 };
      let was = await lines(page);
      for (let i = 0; i < TRIES; i++) {
        await lay(page, YI);
        let asked = false;
        for (let s = 0; s < 14; s++) {
          await page.waitForTimeout(1000);
          if (!(await sheet(page).count())) continue;
          asked = true;
          await sheet(page).getByRole('button', { name: 'Skip' }).click();
        }
        await lay(page, null);
        await page.waitForTimeout(2500);
        const now = await lines(page);
        const more = (row: string) => (now[row] ?? 0) - (was[row] ?? 0);
        const [alt, plain] = [more(YI_ROW), more(PLAIN_ROW)];
        if (alt === 1 && plain === 0) n.right++;
        else if (alt === 1 && plain === 1) n.extraRow++;
        else if (alt === 0 && plain === 1) n.plainOnly++;
        else if (alt === 0 && plain === 0) n.nothing++;
        else n.other++;
        if (asked) n.alsoAsked++;
        was = now;
      }
      console.log(`H-1915 shake ${shake}, ${speed}: ${TRIES} tries ${JSON.stringify(n)}; list ${JSON.stringify(was)}`);
      expect(Object.keys(was).filter((p) => p !== YI_ROW && p !== PLAIN_ROW), 'no other card').toEqual([]);
    });
  }
