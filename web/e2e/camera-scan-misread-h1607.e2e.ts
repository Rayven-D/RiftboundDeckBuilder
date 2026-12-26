/**
 * H-1607 (SPEC-020 SCAN-028 (c) to (e), SCAN-052 (c), SCAN-152, AC 157, AC 168): an alt art whose small `a` is misread as a digit (`UNL 132/21`
 * for UNL-113a/219), on the fake camera with the real reader. It is added, then every read of it comes back misread while it lies
 * still: no question may open that could add it again (by a pick or by Skip); a different card laid on it is still added or asked
 * about. With the misread printed on the card from the start it is never added (a question for an unreadable card, as before).
 * H-1754: the cards print white on dark (`light`), as real cards do, so both filters read them. With the default dark print
 * GitHub's machines read some codes in one filter only and a name now and then: at 1.4 s a read a card could take longer than the 15 s
 * waited here, and the alt art was often asked about instead of added, which left nothing to check.
 * The adaptive filter often loses the fake card's small `a` (`UNL 113/219`): then the scanner adds the plain print, as RJ chose (Q61;
 * whether to look twice is H-1852). That is not this test's subject, so the reader here gives the `a` back, and "read wrong" is
 * always UNL 132/21, in both filters.
 * `H1607_TRIES` sets the tries per speed (6 by default; the board's measurement used 40).
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { attachScanLog, holdExtraCopy, installFakeCamera, installHeldReader, installScanLog, pageNow, type FakeCard } from './fake-camera';
import { buildRealSeed } from './real-cards';

const PHONE = { width: 390, height: 844 };
const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';
const TRIES = Number(process.env['H1607_TRIES'] ?? 6);
const YI_ROW = 'UNL-113a/219';
const YI: FakeCard = { code: 'UNL • 113a/219', name: ['Master Yi', 'TEMPERED'], light: true };
const MISREAD = { from: '113a/219', to: '132/21', missed: '113/219' };
/** Different cards laid on it, in turn. */
const OTHERS: readonly FakeCard[] = [
  { code: 'OGN • 247/298', name: ['Daughter of the Void'], light: true },
  { code: 'VEN • 055/166', name: ['Applied Researchers'], light: true },
  { code: 'RAD • 080/167', name: ['Bloodscent Swarm'], light: true },
  { code: 'OGN • 015/298', name: ['Captain Farron'], light: true },
  { code: 'SFD • 137/221', name: ['Harpoon Squad'], light: true },
];
const rowOf = (c: FakeCard) => c.code!.replace(' • ', '-');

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
const misreading = (page: Page, on: boolean) =>
  page.evaluate((on) => void ((window as unknown as { __reader: { misread: boolean } }).__reader.misread = on), on);
const lay = (page: Page, card: FakeCard | null, under: FakeCard | null): Promise<number> =>
  page.evaluate((c) => {
    (window as unknown as { __cam: { card: unknown } }).__cam.card = c;
    return performance.now();
  }, card && under ? { ...card, under } : card);

async function openScan(page: Page, o: { confidence?: number; readMs?: number }): Promise<void> {
  await blockFirebase(page.context());
  await installHeldReader(page, { hold: 'none', confidence: o.confidence ?? 90, readMs: o.readMs, misread: MISREAD });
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

/** What each question said, for the log. */
const asked: string[] = [];
/** Waits up to `ms` for the row `row` to reach `n` copies or for a question; Skip closes a question. */
async function wait(page: Page, row: string, n: number, ms: number): Promise<'added' | 'asked' | 'none'> {
  const from = await pageNow(page);
  while ((await pageNow(page)) - from < ms) {
    if (((await lines(page))[row] ?? 0) >= n) return 'added';
    if (await sheet(page).count()) {
      asked.push((await sheet(page).innerText()).replace(/\s+/g, ' ').slice(0, 160));
      await sheet(page).getByRole('button', { name: 'Skip' }).click();
      await expect(sheet(page)).toHaveCount(0);
      return 'asked';
    }
    await page.waitForTimeout(30);
  }
  return 'none';
}

test.describe('H-1607 no question over a card already added and still lying there', () => {
  for (const [speed, o] of [
    ['normal speed', {}],
    ['1.4 s a read, confidence 20', { readMs: 1400, confidence: 20 }],
  ] as const)
    test(`AC 168 / H-1607 / SCAN-028 (c) to (e), SCAN-052 (c), AC 157 (390, on a stand, ${speed}): ${TRIES} times the alt art, added, then read as UNL 132/21, lies 8 s after its add: no question, never a second copy; the card laid on it is added or asked about`, async ({ page }) => {
      test.setTimeout(60_000 + TRIES * 50_000);
      await openScan(page, o);
      const n = { yiAdded: 0, askedBefore: 0, askedOver: 0, yiMissed: 0, otherAdded: 0, otherAsked: 0, otherMissed: 0 };
      const want: Record<string, number> = {};
      for (let i = 0; i < TRIES; i++) {
        // The table cleared first: only its own code shows (a card of the pile under it is AC 152's case, not this one's).
        await lay(page, null, null);
        await page.waitForTimeout(1500);
        await lay(page, YI, null);
        const got = await wait(page, YI_ROW, (want[YI_ROW] ?? 0) + 1, 15_000);
        if (got === 'added') {
          n.yiAdded++;
          want[YI_ROW] = (want[YI_ROW] ?? 0) + 1;
          // It lies there through the countdown and 5 s more, read wrong from now on.
          await misreading(page, true);
          if ((await wait(page, YI_ROW, want[YI_ROW] + 1, 8000)) !== 'none') n.askedOver++;
          await misreading(page, false);
        } else if (got === 'asked') n.askedBefore++;
        else n.yiMissed++;
        const other = OTHERS[i % OTHERS.length];
        const row = rowOf(other);
        await lay(page, other, YI);
        const r = await wait(page, row, (want[row] ?? 0) + 1, 15_000);
        if (r === 'added') want[row] = (want[row] ?? 0) + 1;
        n[r === 'added' ? 'otherAdded' : r === 'asked' ? 'otherAsked' : 'otherMissed']++;
        // The next try starts after this card's countdown.
        await page.waitForTimeout(3500);
      }
      await page.waitForTimeout(3000);
      const got = await lines(page);
      console.log(`H-1607 ${speed}: ${TRIES} tries ${JSON.stringify(n)}; list ${JSON.stringify(got)}; questions ${JSON.stringify(asked)}`);
      expect(got, 'no wrong card, no copy beyond those added').toEqual(want);
      expect(n.yiAdded, 'the alt art was added at least once, else nothing was checked').toBeGreaterThan(0);
      expect(n.askedOver, 'a question over the added card still lying there').toBe(0);
      expect(n.otherMissed, 'a card laid on it neither added nor asked about').toBe(0);
    });
});
