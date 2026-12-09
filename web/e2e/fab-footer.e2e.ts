/**
 * H-1004 (RJ 2026-12-09: "the add to collections FAB is colliding into the footer with cards in the collections list on
 * mobile"). At 390 px, scrolled to the very bottom, the floating button's box intersects neither the footer nor any
 * card or deck tile, on Collection ("Add to your collection") and on Decks ("Add deck"). Checked twice: as the test
 * browser lays out, and as phone browsers do once the URL bar hides (<html>.clientHeight stays the small viewport, 56 px
 * shorter here, while fixed elements sit at the visible bottom). The second case is the one the old dock missed.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, seedStorage } from './fixtures';

const SHOTS = process.env['H1004_SHOTS'];

interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const overlaps = (a: Box, b: Box) => a.top < b.bottom && b.top < a.bottom && a.left < b.right && b.left < a.right;

async function smallViewportHtml(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const real = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')!;
    Object.defineProperty(Element.prototype, 'clientHeight', {
      configurable: true,
      get(this: Element) {
        const v = real.get!.call(this) as number;
        return this === document.documentElement ? v - 56 : v;
      },
    });
  });
}

async function toBottom(page: Page): Promise<void> {
  const ok = page.getByRole('button', { name: 'OK', exact: true });
  if (await ok.isVisible().catch(() => false)) await ok.click(); // the blocked-sync notice, not under test
  // The list renders as it scrolls (virtual rows), so the page grows: scroll to the end until it stops growing.
  let last = -1;
  for (let i = 0; i < 12; i++) {
    const h = await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      return document.documentElement.scrollHeight;
    });
    await page.waitForTimeout(300);
    if (h === last) break;
    last = h;
  }
  await page.waitForTimeout(300); // the dock is applied on the next frame
}

async function boxes(page: Page, tiles: string) {
  return page.evaluate((sel) => {
    const box = (e: Element): Box => {
      const r = e.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    };
    return {
      fab: box(document.querySelector('.page-fab')!),
      footer: box(document.querySelector('.site-footer')!),
      tiles: [...document.querySelectorAll(sel)].map(box).filter((b) => b.bottom > 0 && b.top < innerHeight),
    };
  }, tiles);
}

const cases = [
  { page: '/collection', tiles: 'app-collection-tile', name: 'Collection' },
  { page: '/decks', tiles: 'app-deck-tile', name: 'Decks' },
];

for (const c of cases) {
  for (const urlBar of [false, true]) {
    test(`H-1004 phone 390 ${c.name}${urlBar ? ', URL bar hidden' : ''}: at the bottom the FAB covers neither the footer nor a tile`, async ({
      page,
    }) => {
      await blockFirebase(page.context());
      await page.setViewportSize({ width: 390, height: 844 });
      await seedStorage(page, await buildSeed({ extraDecks: 7 }));
      if (urlBar) await smallViewportHtml(page);
      await page.goto(c.page);
      await expect(page.locator(c.tiles).first()).toBeVisible();
      await expect(page.locator('.page-fab')).toBeVisible();
      await toBottom(page);
      const b = await boxes(page, c.tiles);
      expect(b.tiles.length).toBeGreaterThan(0);
      expect(overlaps(b.fab, b.footer), `fab ${JSON.stringify(b.fab)} footer ${JSON.stringify(b.footer)}`).toBe(false);
      expect(b.fab.bottom).toBeLessThanOrEqual(b.footer.top - 14); // docked 16 px above the footer (sub-pixel slack)
      for (const t of b.tiles) expect(overlaps(b.fab, t), `fab ${JSON.stringify(b.fab)} tile ${JSON.stringify(t)}`).toBe(false);
      if (SHOTS && c.name === 'Collection' && urlBar) await page.screenshot({ path: `${SHOTS}/H-1004-after-390.png` });
    });
  }
}
