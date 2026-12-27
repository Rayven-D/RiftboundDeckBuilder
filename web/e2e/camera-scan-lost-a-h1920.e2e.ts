/**
 * H-1920, H-1853 (SPEC-020 SCAN-155 (b), SCAN-025, SCAN-186 (b), AC 243): an alt art whose small `a` one filter loses. The card prints
 * white on dark (`light`), as real cards do: on GitHub's machines the adaptive filter reads `UNL 113/219` from it and Otsu `UNL 113a/219`.
 * On a machine where no filter loses the `a` the test proves less, so it logs how many reads of each filter lost it.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { attachScanLog, holdExtraCopy, installFakeCamera, installHeldReader, installScanLog, type FakeCard } from './fake-camera';
import { buildRealSeed } from './real-cards';

const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';
const YI: FakeCard = { code: 'UNL • 113a/219', name: ['Master Yi', 'TEMPERED'], light: true };
const KAISA: FakeCard = { code: 'OGN • 247/298', name: ['Daughter of the Void'], light: true };
const [YI_ROW, PLAIN_ROW, KAISA_ROW] = ['UNL-113a/219', 'UNL-113/219', 'OGN-247/298'];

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
const lay = (page: Page, card: FakeCard | null, under?: FakeCard) =>
  page.evaluate((c) => void ((window as unknown as { __cam: { card: unknown } }).__cam.card = c), card && under ? { ...card, under } : card);

async function openScan(page: Page, o: { confidence: number; readMs?: number }): Promise<void> {
  await blockFirebase(page.context());
  await installHeldReader(page, { hold: 'none', ...o });
  await installFakeCamera(page, { fixed: true, shake: 0 });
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
}

/** The code reads so far, and those of the plain number, by filter; and whether the plain print was added first and put right later. */
const reads = (page: Page) =>
  page.evaluate((plain) => {
    const log = (window as unknown as { __scanLog?: { m: string; lock?: string; read?: { bin: string; p: string | null; raw: string } }[] }).__scanLog ?? [];
    const out: Record<string, number> = { plainAddedFirst: log.filter((e) => e.m === 'lock' && e.lock === plain).length };
    for (const e of log)
      if (e.m === 'noteCode' && e.read?.p?.startsWith('UNL-113')) {
        const key = `${e.read.bin} ${e.read.p === plain ? 'lost the a' : 'saw the a'}`;
        out[key] = (out[key] ?? 0) + 1;
      }
    return out;
  }, PLAIN_ROW);

/** Lies there until the list has it and through the question's time (the 3 s countdown and 6 s more): the list is right, nothing is asked. */
async function rests(page: Page, want: Record<string, number>, what: string): Promise<void> {
  const total = Object.values(want).reduce((a, b) => a + b, 0);
  await expect.poll(async () => Object.values(await lines(page)).reduce((a, b) => a + b, 0) + (await sheet(page).count()), { message: `${what}: added or asked about`, timeout: 20_000 }).toBeGreaterThanOrEqual(total);
  await page.waitForTimeout(11_000);
  const got = await lines(page);
  console.log(`H-1920 ${what}: list ${JSON.stringify(got)}; reads ${JSON.stringify(await reads(page))}`);
  await expect(sheet(page), `${what}: no question`).toHaveCount(0);
  expect(got, what).toEqual(want);
}

for (const [speed, o] of [
  ['normal speed', { confidence: 90 }],
  ['1.4 s a read, confidence 20', { readMs: 1400, confidence: 20 }],
] as const) {
  test(`SPEC-020 AC 243 / H-1920 / SCAN-155 (b), SCAN-025, SCAN-186 (b) (390, on a stand, ${speed}): an alt art whose \`a\` one filter loses is on the list once, the plain card not at all, and nothing is asked`, async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page, o);
    await lay(page, YI);
    await rests(page, { [YI_ROW]: 1 }, `${speed}, on a fresh table`);
  });

  // Run 7's logs: the last read of the pile was Otsu's, then the adaptive filter read twice in a row.
  test(`SPEC-020 AC 243 / H-1920 / SCAN-155 (b), SCAN-025, SCAN-186 (b) (390, on a stand, ${speed}): laid again after another card lay on it, the alt art counts once more, never as the plain card`, async ({ page }) => {
    test.setTimeout(180_000);
    await openScan(page, o);
    await lay(page, YI);
    await rests(page, { [YI_ROW]: 1 }, `${speed}, first`);
    await lay(page, KAISA, YI);
    // The card on it is added or asked about, as in camera-scan-misread-h1607: not what is tested here.
    await expect.poll(async () => ((await lines(page))[KAISA_ROW] ?? 0) + (await sheet(page).count()), { timeout: 20_000 }).toBeGreaterThan(0);
    if (await sheet(page).count()) await sheet(page).getByRole('button', { name: 'Skip' }).click();
    await page.waitForTimeout(3500);
    const before = await lines(page);
    expect(before, 'the card under it').toEqual({ ...before, [YI_ROW]: 1 });
    await lay(page, null);
    await page.waitForTimeout(1500);
    await lay(page, YI);
    await rests(page, { ...before, [YI_ROW]: 2 }, `${speed}, laid again`);
    expect(Object.keys(before), 'the plain card').not.toContain(PLAIN_ROW);
  });
}
