/**
 * H-1608 (SPEC-020 AC 166 (c), SCAN-114): with nothing in view (an empty table), how much main-thread work the scan screen
 * does, on the fake camera. Report only (RJ gave no number); runs only when `H1608_SECONDS` is set, e.g. 300 for AC 166's
 * 5 minutes. `H1608_NOBITMAP=1` takes `createImageBitmap` away, so every look draws from the video itself (the way before
 * H-1600's copy), to compare the two on the same build.
 */
import { expect, test } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { installFakeCamera, installHeldReader, installScanCounters, countFrames, scanCounts, readerState } from './fake-camera';
import { buildRealSeed } from './real-cards';

const SECONDS = Number(process.env['H1608_SECONDS'] ?? 0);
const NO_BITMAP = process.env['H1608_NOBITMAP'] === '1';

let seed: Seed;
test.beforeAll(async () => {
  if (SECONDS) seed = await buildRealSeed();
});

test(`H-1608 / AC 166 (c), SCAN-114 (390, nothing in view, ${SECONDS} s${NO_BITMAP ? ', no createImageBitmap' : ''}): the main-thread time a second is reported`, async ({ page }) => {
  test.skip(!SECONDS, 'report only: set H1608_SECONDS');
  test.setTimeout(120_000 + SECONDS * 1000);
  await blockFirebase(page.context());
  if (NO_BITMAP) await page.addInitScript(() => Object.defineProperty(window, 'createImageBitmap', { value: undefined, configurable: true }));
  await installHeldReader(page, { hold: 'none', confidence: 90 });
  await installFakeCamera(page, { fixed: true });
  await installScanCounters(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await expect(page.locator('app-scan-screen .pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  await countFrames(page);
  await page.waitForTimeout(10_000); // settled
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const task = async () => ((await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration')?.value ?? 0) * 1000;
  const from = await page.evaluate(() => performance.now());
  const [t0, r0] = [await task(), (await readerState(page)).reads];
  await page.waitForTimeout(SECONDS * 1000);
  const [t1, r1] = [await task(), (await readerState(page)).reads];
  const c = await scanCounts(page, from);
  const s = (c.now - from) / 1000;
  if (process.env['H1608_PROFILE']) {
    // Where the main thread's time goes: a sampling profile, self time per function (the top 15).
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
    await cdp.send('Profiler.start');
    await page.waitForTimeout(30_000);
    const { profile } = await cdp.send('Profiler.stop');
    const self = new Map<string, number>();
    const byId = new Map(profile.nodes.map((n) => [n.id, n]));
    (profile.samples ?? []).forEach((id, i) => {
      const n = byId.get(id)!;
      const key = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber}`;
      self.set(key, (self.get(key) ?? 0) + (profile.timeDeltas?.[i] ?? 0) / 1000);
    });
    const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => `${(v / 30).toFixed(1)} ms/s ${k}`);
    console.log(`H-1608 profile${NO_BITMAP ? ' no-bitmap' : ''}:\n${top.join('\n')}`);
  }
  console.log(`H-1608 idle${NO_BITMAP ? ' no-bitmap' : ''}: main thread ${((t1 - t0) / s).toFixed(1)} ms/s over ${s.toFixed(0)} s; looks ${(c.grabs / s).toFixed(1)}/s, frames ${(c.frames / s).toFixed(1)}/s, reads ${r1 - r0}`);
  expect(r1 - r0, 'nothing in view: no reads').toBe(0);
});
