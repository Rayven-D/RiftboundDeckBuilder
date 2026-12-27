/**
 * H-1919 (SPEC-020 SCAN-150): a hand that shakes by 3 % of the guide box (and once by 5 %, H-2032), 1.4 s a read and a reader that is never sure. Every shake used to
 * count as a card being laid, which dropped the reads that ran, so the card was often never added. The card is the one of
 * `camera-scan-lost-a-h1920`. `SHAKE_TRACE=1` prints the reads and movements of each lay.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { attachScanLog, holdExtraCopy, installFakeCamera, installHeldReader, installScanLog, type FakeCard } from './fake-camera';
import { buildRealSeed } from './real-cards';

const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';
const YI: FakeCard = { code: 'UNL • 113a/219', name: ['Master Yi', 'TEMPERED'], light: true };
const [YI_ROW, PLAIN_ROW] = ['UNL-113a/219', 'UNL-113/219'];
const LAYS = 6;
const TRACE = !!process.env['SHAKE_TRACE'];

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});
test.afterEach(async ({ page }, info) => attachScanLog(page, info));

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Is this the right card?' });
const rows = (page: Page): Promise<Record<string, number>> =>
  page.evaluate((key) => {
    const ls = (JSON.parse(sessionStorage.getItem(key) ?? '{}') as { lines?: { p: string; n: number }[] }).lines ?? [];
    return Object.fromEntries(ls.map((l) => [l.p, l.n]));
  }, KEPT_KEY);
const lay = (page: Page, card: FakeCard | null) =>
  page.evaluate((c) => {
    (window as unknown as { __cam: { card: unknown } }).__cam.card = c;
    return Math.round(performance.now());
  }, card);

interface Entry { t: number; m: string; read?: { raw: string; o: string; bin: string; conf: number }; frame?: number; text?: string; picture?: string; lock?: string; rule?: string }

/** The reads and movements since `from`, in ms after it. */
const trace = (page: Page, from: number) =>
  page.evaluate((t0) => ((window as unknown as { __scanLog: Entry[] }).__scanLog ?? []).filter((e) => e.t >= t0 && e.m !== 'handle').map((e) => ({ ...e, t: e.t - t0, ...(e.frame !== undefined && { frame: e.frame - t0 }) })), from);
const line = (e: Entry) =>
  e.m === 'picture' ? `${e.t} MOVE` : e.m === 'noteCode' ? `${e.t} code ${e.read?.o} ${e.read?.bin} (frame ${e.frame}) "${e.read?.raw.replace(/\s+/g, ' ').trim()}"` : e.m === 'noteName' ? `${e.t} name "${e.text?.replace(/\s+/g, ' ').trim()}"` : `${e.t} ${e.m} ${e.lock ?? ''} ${e.rule ?? ''}`;

for (const { shake, again, least } of [
  { shake: 3, again: '1 of 2', least: LAYS - 1 },
  { shake: 3, again: '2 of 2', least: LAYS - 1 },
  { shake: 5, again: '1 of 1', least: 0 }, // H-2034; the count is only printed, unit test AC 257 holds the gain
])
  test(`SPEC-020 / AC 254, SCAN-150 (H-1919) (390, a hand that shakes ${shake} % of the box, 1.4 s a read, confidence 20), ${again}: ${LAYS} times one alt art, taken away in between: ${least ? 'added or asked about, and no other card' : 'no other card (5 % is not solved: 2 of 18 added before 0.12.0, 8 of 18 with it)'}`, async ({ page }) => {
    test.setTimeout(240_000);
    await blockFirebase(page.context());
    await installHeldReader(page, { hold: 'none', readMs: 1400, confidence: 20 });
    await installFakeCamera(page, { fixed: true, shake: shake / 100 });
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

    let done = 0;
    let was = await rows(page);
    for (let i = 0; i < LAYS; i++) {
      const from = await lay(page, YI);
      let asked = false;
      let now = was;
      const settled = () => asked || JSON.stringify(now) !== JSON.stringify(was);
      for (let s = 0; s < 28 && !settled(); s++) {
        await page.waitForTimeout(500);
        asked = (await sheet(page).count()) > 0;
        now = await rows(page);
      }
      if (settled()) done++;
      if (TRACE) console.log(`H-1919 lay ${shake} % ${again} no. ${i + 1}: ${asked ? 'asked' : JSON.stringify(now)}\n${(await trace(page, from)).map((e) => line(e as Entry)).join('\n')}`);
      if (asked) await sheet(page).getByRole('button', { name: 'Skip' }).click();
      await lay(page, null);
      await page.waitForTimeout(2500);
      was = await rows(page);
    }
    console.log(`H-1919 ${shake} %, ${again}: ${done} of ${LAYS} added or asked about; list ${JSON.stringify(was)}`);
    expect(Object.keys(was).filter((p) => p !== YI_ROW && p !== PLAIN_ROW), 'no other card').toEqual([]);
    expect(done).toBeGreaterThanOrEqual(least);
  });
