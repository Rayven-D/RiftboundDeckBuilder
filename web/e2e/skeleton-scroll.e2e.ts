/**
 * H-798 (R-06 "reserve their sizes so nothing jumps"; Brief H-786 §2.3) in a real browser: a user who scrolls while the
 * Collection skeleton shows stays there when the cards arrive. The page used to collapse for one layout between the
 * skeleton's removal and the virtual grid's first measured spacer, which clamped the scroll to 0.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, scrollSettled, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ extraDecks: 24, wishlist: 60 });
});

interface Probe {
  /** Scroll position reached while the skeleton showed. */
  at?: number;
  skeletonHeight?: number;
  /** Lowest page height and scroll position seen at any layout from then on. */
  minHeight?: number;
  minY?: number;
}

/** Scrolls to the bottom in the first frame that holds the skeleton, then records every frame and DOM change. */
async function scrollDuringSkeleton(page: Page, path: string): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { probe: Probe };
    w.probe = {};
    let armed = false;
    const sample = () => {
      if (w.probe.at === undefined) return;
      w.probe.minHeight = Math.min(w.probe.minHeight!, document.documentElement.scrollHeight);
      w.probe.minY = Math.min(w.probe.minY!, scrollY);
    };
    new MutationObserver(() => {
      sample();
      if (armed || !document.querySelector('.skeleton')) return;
      armed = true;
      requestAnimationFrame(() => {
        if (!document.querySelector('.skeleton')) return;
        const height = document.documentElement.scrollHeight;
        scrollTo({ top: height, behavior: 'instant' });
        w.probe = { at: scrollY, skeletonHeight: height, minHeight: height, minY: scrollY };
        const frame = () => {
          sample();
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      });
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(path);
}

// The throttled case is a slow phone: there the short page was also painted, so the user stayed at the top.
for (const [path, item, vp, cpu = 1] of [
  ['/collection', '[data-entry]', { width: 375, height: 812 }],
  ['/collection', '[data-entry]', { width: 375, height: 812 }, 6],
  ['/collection', '[data-entry]', { width: 1440, height: 480 }],
  ['/decks', 'a.deck-tile', { width: 375, height: 812 }],
  ['/wishlist', 'ul.grid > li', { width: 375, height: 812 }],
] as [string, string, { width: number; height: number }, number?][]) {
  test(`R-06 (H-798): ${path} at ${vp.width} x ${vp.height}, CPU / ${cpu}, keeps its scroll position from the skeleton to the cards`, async ({ page, context }) => {
    test.setTimeout(cpu > 1 ? 150_000 : 60_000);
    await blockFirebase(context);
    await page.setViewportSize(vp);
    await seedStorage(page, seed);
    if (cpu > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await scrollDuringSkeleton(page, path);
    // H-1712: at CPU / 6 the dev build takes 10 s or more to bring the cards; what is measured is the scroll position, not how fast.
    await expect(page.locator(item).first()).toBeAttached({ timeout: cpu > 1 ? 60_000 : 10_000 });
    const end = await scrollSettled(page);
    const probe = await page.evaluate(() => (window as unknown as { probe: Probe }).probe);
    console.log(`H-798 ${path} ${vp.width}`, JSON.stringify(probe), 'end', end);
    expect(probe.at).toBeGreaterThan(50);
    expect(probe.minY).toBe(probe.at);
    expect(end).toBe(probe.at);
  });
}
