/** Throwaway probe for H-2060, never committed: what measures or scrolls the page while the skeleton gives way to the cards. */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, scrollSettled, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ extraDecks: 24, wishlist: 80 });
});

/** `fake`: a style read of <html> gets a constant font size, so it can't make the browser lay the page out. Nothing else changes. */
async function probe(page: Page, fake: boolean): Promise<void> {
  await page.addInitScript((faked) => {
    const w = window as unknown as { calls: string[]; scrollDuring: boolean };
    w.calls = [];
    // Only the gap: a rows element that has no height yet, or neither skeleton nor rows. Reads no layout itself.
    const note = (what: string, after?: number) => {
      if (!location.pathname.startsWith('/collection') || document.querySelector('.skeleton')) return;
      const host = document.querySelector<HTMLElement>('.grid-host');
      const h = host ? host.style.minHeight || 'none' : 'no host';
      if (h !== 'none' && h !== 'no host' && !what.startsWith('scrollTo')) return;
      const at = (new Error().stack ?? '').split('\n').slice(3, 8).map((l) => l.trim().replace(/https?:\/\/[^/]+\//, '')).join(' < ');
      if (w.calls.length < 60) w.calls.push(`${what} | min-height ${h} | scrollY after ${after ?? '-'} | ${at}`);
    };
    const style = window.getComputedStyle.bind(window);
    window.getComputedStyle = ((el: Element, pseudo?: string) => {
      const root = el === document.documentElement;
      note(`getComputedStyle(${root ? 'html' : el.tagName})`);
      if (faked && root) return { fontSize: '16px', scrollPaddingBottom: '0px', getPropertyValue: () => '' } as unknown as CSSStyleDeclaration;
      return style(el, pseudo);
    }) as typeof window.getComputedStyle;
    const rect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () {
      const r = rect.call(this);
      note(`rect(${this.tagName}.${this.className})`, scrollY); // the layout is done already
      return r;
    };
    const to = window.scrollTo.bind(window) as (...a: unknown[]) => void;
    window.scrollTo = ((...a: unknown[]) => {
      note(`scrollTo(${JSON.stringify(a)})`);
      to(...a);
    }) as typeof window.scrollTo;
  }, fake);
}
const dump = async (page: Page, name: string, end: number) => {
  const calls = await page.evaluate(() => (window as unknown as { calls: string[] }).calls);
  console.log(`PROBE ${name} end ${end}\n` + calls.map((c) => `PROBE   ${c}`).join('\n'));
};

for (const fake of [false, true]) {
  test(`probe slow phone, html style read ${fake ? 'faked' : 'real'}`, async ({ page, context }) => {
    test.setTimeout(150_000);
    await blockFirebase(context);
    await page.setViewportSize({ width: 375, height: 812 });
    await seedStorage(page, seed);
    await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await probe(page, fake);
    await page.addInitScript(() => {
      let armed = false;
      new MutationObserver(() => {
        if (armed || !document.querySelector('.skeleton')) return;
        armed = true;
        requestAnimationFrame(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto('/collection');
    await expect(page.locator('[data-entry]').first()).toBeAttached({ timeout: 60_000 });
    const end = await scrollSettled(page);
    await dump(page, `slow ${fake ? 'faked' : 'real'}`, end);
    expect(end).toBeGreaterThan(300);
  });

  test(`probe tab switch, html style read ${fake ? 'faked' : 'real'}`, async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize({ width: 390, height: 844 });
    await seedStorage(page, seed);
    await probe(page, fake);
    const tab = (name: string) => page.locator(`nav.tab-bar a[href="/${name}"]`);
    const down = async () => {
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(300);
      await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
      return scrollSettled(page);
    };
    await page.goto(`/decks/${OPEN_DECK_ID}`);
    await expect(page.locator('[data-card]').first()).toBeVisible();
    for (const name of ['wishlist', 'decks', 'collection', 'decks', 'wishlist']) {
      await tab(name).click();
      await page.waitForURL(new RegExp(`/${name}([?].*)?$`));
      if (name !== 'collection') await down();
      else await scrollSettled(page);
    }
    await page.evaluate(() => ((window as unknown as { calls: string[] }).calls = []));
    await tab('collection').click();
    await page.waitForURL(/\/collection([?].*)?$/);
    const end = await down();
    await dump(page, `tab ${fake ? 'faked' : 'real'}`, end);
    expect(end).toBeGreaterThan(300);
  });
}
