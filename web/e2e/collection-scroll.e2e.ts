/**
 * H-696: brain/04-UI/Scrolling Guidance H-173 on /collection with the Large (5,000) test set at 390 px:
 * no frame run over 100 ms while flicking, under about 400 card nodes at any position, CLS 0, and the scroll
 * position kept after opening a card and closing it again (the phone sheet adds a history entry; Back closes it).
 * The numbers are logged (`MEASURE ...`) for the PR / brain/04-UI/Collection Components.md.
 */
import { expect, test, type Page } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { blockFirebase, buildSeed, scrollSettled, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

const PHONE = { width: 390, height: 844 };
const STEP = Number(process.env['E2E_STEP'] ?? 100);
const nodes = (page: import('@playwright/test').Page) => page.locator('[data-entry]').count();

test.beforeEach(async ({ context }) => {
  await blockFirebase(context);
});

test('H-173: Large set at 390 px flicks without long frames, bounded DOM and CLS 0', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await seedStorage(page, seed);
  await page.addInitScript(() => {
    const w = window as unknown as { cls: number };
    w.cls = 0;
    new PerformanceObserver((l) => {
      for (const e of l.getEntries() as unknown as { value: number; hadRecentInput: boolean; startTime: number; sources: { node?: Element; previousRect: DOMRect; currentRect: DOMRect }[] }[]) {
        if (e.hadRecentInput) continue;
        // The page FAB collapsing to its icon while scrolling is its own designed width transition (H-733 S11): counted apart.
        const fab = e.sources.length > 0 && e.sources.every((x) => (x.node as Element | undefined)?.closest?.('.page-fab'));
        if (fab) (w as unknown as { fabCls: number }).fabCls = ((w as unknown as { fabCls?: number }).fabCls ?? 0) + e.value;
        else w.cls += e.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/collection');
  await expect(page.locator('[data-entry]').first()).toBeVisible();
  await scrollSettled(page);

  const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  expect(max).toBeGreaterThan(50_000);
  // Frame times while flicking down in 120 px wheel steps, then back up.
  await page.evaluate(() => {
    const w = window as unknown as { frames: number[]; rec: boolean };
    w.frames = [];
    w.rec = true;
    let last = performance.now();
    const tick = (t: number) => {
      w.frames.push(t - last);
      last = t;
      if (w.rec) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.mouse.move(PHONE.width / 2, PHONE.height / 2);
  let maxNodes = 0;
  for (let i = 0; i < 160; i++) {
    await page.mouse.wheel(0, i < 110 ? STEP : -STEP);
    await page.waitForTimeout(16);
    if (i % 10 === 0) maxNodes = Math.max(maxNodes, await nodes(page));
  }
  await scrollSettled(page);
  const stats = await page.evaluate(() => {
    const w = window as unknown as { frames: number[]; rec: boolean; cls: number };
    w.rec = false;
    const f = w.frames.slice(1).sort((a, b) => a - b);
    return { n: f.length, p50: f[Math.floor(f.length / 2)], p95: f[Math.floor(f.length * 0.95)], worst: f[f.length - 1], over100: f.filter((x) => x > 100).length, cls: w.cls };
  });
  // Positions at the start, middle and end.
  const counts: Record<string, number> = {};
  for (const [name, frac] of [['top', 0], ['middle', 0.5], ['end', 1]] as const) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), Math.round(max * frac));
    await scrollSettled(page);
    counts[name] = await nodes(page);
  }
  const fabCls = await page.evaluate(() => (window as unknown as { fabCls?: number }).fabCls ?? 0);
  console.log(`MEASURE frames ${JSON.stringify(stats)} fabCls ${fabCls} maxNodesWhileFlicking ${maxNodes} nodes ${JSON.stringify(counts)} scrollHeight ${max + PHONE.height}`);
  expect(stats.over100).toBe(0);
  expect(Math.max(maxNodes, ...Object.values(counts))).toBeLessThan(400);
  expect(stats.cls).toBe(0);
});

/** Loads /collection at 390 px with the processor slowed 3x; returns every layout shift until the list stands still. */
async function shiftsOfSlowLoad(page: Page, data: Seed): Promise<unknown[]> {
  await page.setViewportSize(PHONE);
  await seedStorage(page, data);
  await page.addInitScript(() => {
    const w = window as unknown as { moved: { value: number; nodes: string[] }[] };
    w.moved = [];
    new PerformanceObserver((l) => {
      for (const e of l.getEntries() as unknown as { value: number; sources: { node?: Element }[] }[])
        w.moved.push({ value: e.value, nodes: e.sources.map((x) => String(x.node?.className ?? x.node?.nodeName)) });
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 3 });
  await page.goto('/collection');
  await expect(page.locator('[data-entry]').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.banner--test')).toBeVisible();
  await scrollSettled(page);
  return page.evaluate(() => (window as unknown as { moved: unknown[] }).moved);
}

test('H-1749: a slow load (processor slowed 3x) of the Large set at 390 px moves nothing: the test-data banner is there from the first frame', async ({ page }) => {
  expect(await shiftsOfSlowLoad(page, seed)).toEqual([]);
});

test('H-1821 / COLL-119 / COPY-104: folders that cannot be read (a newer version) move nothing either when a slow load at 390 px ends without the location switcher', async ({ page }) => {
  const key = STORAGE_KEYS.folders;
  const newer = JSON.stringify({ ...JSON.parse(seed.entries[key]), schemaVersion: 2 });
  const moved = await shiftsOfSlowLoad(page, { ...seed, entries: { ...seed.entries, [key]: newer } });
  await expect(page.getByText("Folders couldn't be read.")).toBeVisible();
  await expect(page.locator('.place-switcher')).toHaveCount(0);
  expect(moved).toEqual([]);
});

test('COLL-093 e / H-173 5: opening a card and going Back on /collection at 390 px keeps the scroll position', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('[data-entry]').first()).toBeVisible();
  const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), Math.round(max / 2) + 60); // H-1187: the shorter footer moved the old midpoint onto a tile gap
  const before = await scrollSettled(page);
  expect(before).toBeGreaterThan(1000);
  // The tile under the middle of the viewport, so the click itself scrolls nothing.
  const id = await page.evaluate(
    ({ x, y }) => document.elementsFromPoint(x, y).find((e) => e.hasAttribute('data-entry'))?.getAttribute('data-entry') ?? null,
    { x: PHONE.width / 2, y: PHONE.height / 2 },
  );
  expect(id).toBeTruthy();
  await page.mouse.click(PHONE.width / 2, PHONE.height / 2);
  const sheet = page.locator('.cdk-overlay-pane.card-sheet-panel');
  await expect(sheet).toBeVisible();
  await page.waitForTimeout(350);
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  expect(await scrollSettled(page)).toBe(before);
  await expect(page.locator(`[data-entry="${id}"]`)).toBeVisible();
  // Close with the button too (a second open): the page does not move either.
  await page.mouse.click(PHONE.width / 2, PHONE.height / 2);
  await expect(sheet).toBeVisible();
  await page.waitForTimeout(350);
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  expect(await scrollSettled(page)).toBe(before);
});
