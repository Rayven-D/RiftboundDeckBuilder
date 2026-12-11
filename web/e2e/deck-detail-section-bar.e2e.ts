/**
 * H-440: SPEC-005 OWN-110 in a real browser (jsdom has no layout or smooth scrolling, so the unit tests in
 * deck-detail.spec.ts can't see this; H-390 was first checked by hand, Validation H-254 attempt 2).
 */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, scrollSettled, seedStorage, type Seed } from './fixtures';

const ZONES = ['legend', 'champion', 'main', 'battlefields', 'runes', 'sideboard'] as const;
/** `LAND_GAP` in deck-detail.ts: a jump lands the heading this far below the sticky bars. */
const LAND_GAP = 12;
const WIDTHS = [
  { name: 'desktop 1440', width: 1440, height: 900 },
  { name: 'phone 375', width: 375, height: 812 },
];

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

interface Geometry {
  headingTop: number;
  barBottom: number;
  scrollY: number;
  maxScroll: number;
  current: string[];
}

function geometry(page: Page, zone: string): Promise<Geometry> {
  return page.evaluate((zone) => {
    const heading = document.getElementById(`zone-${zone}`)!;
    const bar = document.querySelector('.deck-bar')!;
    return {
      headingTop: heading.getBoundingClientRect().top,
      barBottom: bar.getBoundingClientRect().bottom,
      scrollY,
      maxScroll: document.documentElement.scrollHeight - innerHeight,
      current: [...document.querySelectorAll('.section-nav a[aria-current="location"]')].map(
        (a) => (a as HTMLElement).dataset['zone']!,
      ),
    };
  }, zone);
}

async function openDeck(page: Page, width: number, height: number): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize({ width, height });
  await seedStorage(page, seed);
  await page.goto(`/decks/${OPEN_DECK_ID}`);
  await expect(page.locator('.section-nav a[data-zone]')).toHaveCount(6);
  for (const z of ZONES) await expect(page.locator(`#zone-${z}`)).toBeAttached();
  // The page is long enough that a jump is a real scroll.
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(500);
}

for (const { name, width, height } of WIDTHS) {
  test.describe(`OWN-110 section bar (${name})`, () => {
    test(`OWN-110: each of the six jump links lands its heading under the sticky bar and marks it current (${name})`, async ({
      page,
    }) => {
      await openDeck(page, width, height);
      // Every link once, then back to the first (a jump upwards too).
      for (const zone of [...ZONES, 'legend' as const]) {
        const link = page.locator(`.section-nav a[data-zone="${zone}"]`);
        await link.click();
        await scrollSettled(page);
        const g = await geometry(page, zone);
        const where = `${zone} at ${name}: heading ${g.headingTop.toFixed(1)}, bar ${g.barBottom.toFixed(1)}, y ${g.scrollY}/${g.maxScroll}`;
        // Under the sticky bar, never hidden behind it, and on screen.
        expect(g.headingTop, where).toBeGreaterThanOrEqual(g.barBottom - 1);
        expect(g.headingTop, where).toBeLessThan(height);
        // At the landing line, unless the page can't scroll that far (a section near the end, or the first one).
        const clamped = g.scrollY >= g.maxScroll - 1 || g.scrollY <= 0;
        if (!clamped) expect(Math.abs(g.headingTop - (g.barBottom + LAND_GAP)), where).toBeLessThanOrEqual(2);
        // Exactly this link is current, and it stays current once the scroll has ended.
        expect(g.current, where).toEqual([zone]);
        await expect(link).toHaveAttribute('aria-current', 'location');
        await expect(page.locator('#zone-' + zone)).toBeFocused();
      }
    });

    for (const motion of ['no-preference', 'reduce'] as const) {
      test(`OWN-110 / H-791: a jump to a late section keeps it current until the user scrolls by wheel, touch, keyboard or scrollbar drag (${name}, motion ${motion})`, async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: motion });
        await openDeck(page, width, height);
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
        const x = Math.round(width / 3);
        const y = Math.round(height / 2);
        const userScrolls: Record<string, () => Promise<unknown>> = {
          wheel: () => page.mouse.wheel(0, -400),
          touch: async () => {
            // A finger drag down the screen (scrolls the page up).
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: 250 }] });
            for (let dy = 25; dy <= 400; dy += 25) {
              await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 250 + dy }] });
            }
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          },
          keyboard: () => page.keyboard.press('PageUp'),
          // Headless Chromium has no scrollbar to drag; a drag reaches the page as scroll events only.
          'scrollbar drag': () => page.evaluate(() => scrollBy({ top: -400, behavior: 'instant' })),
        };
        for (const [how, scroll] of Object.entries(userScrolls)) {
          await page.locator('.section-nav a[data-zone="sideboard"]').click();
          await scrollSettled(page);
          const g = await geometry(page, 'sideboard');
          // The short page: the heading can't reach the landing line, and the section is current all the same.
          expect(g.headingTop, how).toBeGreaterThan(g.barBottom + LAND_GAP + 2);
          expect(g.scrollY, how).toBeGreaterThanOrEqual(g.maxScroll - 1);
          expect(g.current, how).toEqual(['sideboard']);
          // Scrolling further down at the end of the page moves nothing, so it stays current.
          await page.mouse.move(x, y);
          await page.mouse.wheel(0, 300);
          await scrollSettled(page);
          expect((await geometry(page, 'sideboard')).current, how).toEqual(['sideboard']);
          await scroll();
          await scrollSettled(page);
          const after = await geometry(page, 'sideboard');
          expect(after.scrollY, how).toBeLessThan(g.scrollY);
          expect(after.current, how).toHaveLength(1);
          expect(after.current, how).not.toEqual(['sideboard']);
        }
      });
    }

    test(`OWN-110 (e), (f) / H-1218: a long main-thread task during a smooth jump to a late section does not end it; it stays current on arrival (${name})`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await openDeck(page, width, height);
      // H-1218 (the race behind the flaky H-791 test): the page is busy for 250 ms once the smooth scroll is under way,
      // so the 150 ms quiet-moment timer runs before the scroll event of the still-moving page.
      await page.evaluate(() => {
        let n = 0;
        const onScroll = () => {
          if (++n !== 2) return;
          removeEventListener('scroll', onScroll);
          const end = performance.now() + 250;
          while (performance.now() < end) {
            // a long task
          }
        };
        addEventListener('scroll', onScroll);
        document.querySelector<HTMLElement>('.section-nav a[data-zone="sideboard"]')!.click();
      });
      await scrollSettled(page);
      const g = await geometry(page, 'sideboard');
      expect(g.scrollY).toBeGreaterThanOrEqual(g.maxScroll - 1);
      expect(g.current).toEqual(['sideboard']);
    });

    test(`OWN-110: aria-current follows a plain page scroll (${name})`, async ({ page }) => {
      await openDeck(page, width, height);
      for (const zone of ZONES) {
        // Scroll (no link) so this heading sits just past the landing line, as far as the page allows. The line is
        // measured from the bars' stuck position (header + bar height): before the scroll the bar may still be in flow.
        await page.evaluate(
          ({ zone, gap }) => {
            const heading = document.getElementById(`zone-${zone}`)!;
            const sticky =
              document.querySelector('.site-header')!.getBoundingClientRect().height +
              document.querySelector('.deck-bar')!.getBoundingClientRect().height;
            const top = scrollY + heading.getBoundingClientRect().top - sticky - gap + 4;
            scrollTo({ top: Math.max(0, top), behavior: 'instant' });
          },
          { zone, gap: LAND_GAP },
        );
        await scrollSettled(page, 250);
        // The expected section by OWN-110's rule: the last one whose heading has reached the line.
        const expected = await page.evaluate(
          ({ zones, gap }) => {
            const line = document.querySelector('.deck-bar')!.getBoundingClientRect().bottom + gap + 2;
            let current = zones[0];
            for (const z of zones) if (document.getElementById(`zone-${z}`)!.getBoundingClientRect().top <= line) current = z;
            return current;
          },
          { zones: [...ZONES], gap: LAND_GAP },
        );
        const g = await geometry(page, zone);
        // A section that can reach the line is the one marked; only the last ones may fall short at max scroll.
        if (g.scrollY < g.maxScroll - 1) expect(expected, `${zone} at ${name}`).toBe(zone);
        await expect
          .poll(async () => (await geometry(page, zone)).current, { message: `${zone} at ${name}` })
          .toEqual([expected]);
      }
      // And back to the top: the first section is current again.
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await scrollSettled(page, 250);
      await expect.poll(async () => (await geometry(page, 'legend')).current).toEqual(['legend']);
    });
  });
}
