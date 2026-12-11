/**
 * H-743 (Brief H-733 S12, S13, S15): the three P3 motion items in a real browser, at 375 and 1440, with reduced motion
 * on and off (the unit tests in tooling/brief-checks.spec.ts only match source text). Like cold-load.e2e.ts does for S14.
 *
 *  - S12 (check 14): Collection sort fades the grid only (`--dur-fast`, `--ease-out`), nothing per tile or toolbar.
 *  - S13 (check 15): the deck notes' "Show more" animates the height over `--dur-med`; what is above stays still.
 *  - S15: a section bar jump over 1.5 viewports is an instant jump to one viewport short, then a smooth last screen;
 *    a short jump scrolls smoothly all the way.
 *
 * Under reduced motion none of them animates. Animations are recorded by wrapping `Element.animate` and
 * `window.scrollTo` (init script). Test data: fixtures.ts.
 */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, scrollSettled, seedStorage, type Seed } from './fixtures';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';

const VIEWPORTS = [
  { name: '375', width: 375, height: 812 },
  { name: '1440', width: 1440, height: 900 },
];
const MOTION = [
  { name: 'motion', reduce: false },
  { name: 'reduced motion', reduce: true },
];
const LONG_NOTES = 'A long note about this deck, its plan and the matchups it fears. '.repeat(8).trim();

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
  const key = `${STORAGE_KEYS.deckPrefix}${OPEN_DECK_ID}`;
  seed.entries[key] = JSON.stringify({ ...JSON.parse(seed.entries[key]), notes: LONG_NOTES });
});

interface AnimRec {
  target: string;
  keyframes: Record<string, unknown>[];
  duration: number;
  easing: string;
}
interface Scroll {
  top: number;
  behavior: string;
}
interface Rec {
  __anims: AnimRec[];
  __scrolls: Scroll[];
  __h: number[];
}

test.beforeEach(async ({ context }) => {
  await blockFirebase(context);
  await context.addInitScript(() => {
    const w = window as unknown as Rec;
    w.__anims = [];
    w.__scrolls = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (this: Element, kf: Keyframe[], opts?: KeyframeAnimationOptions | number) {
      const o = typeof opts === 'number' ? { duration: opts } : (opts ?? {});
      w.__anims.push({
        target: `${this.tagName.toLowerCase()}.${this.className}`,
        keyframes: (kf as unknown as Record<string, unknown>[]).map((k) => ({ ...k })),
        duration: Number(o.duration ?? 0),
        easing: String(o.easing ?? ''),
      });
      return animate.call(this, kf, opts);
    };
    const scrollTo = window.scrollTo.bind(window) as (...a: unknown[]) => void;
    window.scrollTo = ((...a: unknown[]) => {
      const o = (a[0] ?? {}) as ScrollToOptions;
      w.__scrolls.push({ top: Number(o.top), behavior: String(o.behavior) });
      scrollTo(...a);
    }) as typeof window.scrollTo;
  });
});

const token = (page: Page, name: string) =>
  page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
const ms = (v: string) => (v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000);

async function setup(page: Page, vp: (typeof VIEWPORTS)[number], reduce: boolean): Promise<void> {
  await page.emulateMedia({ reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await page.setViewportSize({ width: vp.width, height: vp.height });
  await seedStorage(page, seed);
}

/** A notice at the top (the sync notice of the blocked Firebase) would cover the sticky bars. */
async function dismissNotices(page: Page): Promise<void> {
  const ok = page.locator('mat-snack-bar-container button');
  if (await ok.count()) {
    await ok.first().click();
    await expect(page.locator('mat-snack-bar-container')).toHaveCount(0);
  }
}

for (const vp of VIEWPORTS) {
  for (const m of MOTION) {
    test(`H-733 check 14 / S12 (${vp.name}, ${m.name}): a Collection sort fades the grid only, over --dur-fast / --ease-out; none when reduced`, async ({ page }) => {
      await setup(page, vp, m.reduce);
      await page.goto('/collection');
      await expect(page.locator('app-collection-tile').first()).toBeVisible();
      await page.waitForTimeout(300);
      // COLL-115 v0.31 (H-1402) / COLL-123: a Collection tile shows no text (no name, no deck band); its accessible name says which card it is.
      const firstTile = page.locator('app-collection-tile button.tile').first();
      const firstBefore = (await firstTile.getAttribute('aria-label')) ?? '';
      expect(firstBefore).not.toBe('');
      await page.evaluate(() => (window as unknown as Rec).__anims = []);

      if (vp.width < 640) {
        await page.getByRole('button', { name: 'Sort by' }).click();
        await page.getByRole('menuitemradio', { name: 'Name' }).click();
      } else {
        await page.getByRole('combobox', { name: 'Sort by' }).click();
        await page.getByRole('option', { name: 'Name' }).click();
      }
      await expect(firstTile).not.toHaveAttribute('aria-label', firstBefore); // the order changed
      await page.waitForTimeout(400);

      const anims = await page.evaluate(() => (window as unknown as Rec).__anims);
      const fades = anims.filter((a) => a.keyframes.some((k) => k['opacity'] === 0));
      if (m.reduce) {
        expect(fades, 'no fade under reduced motion').toEqual([]);
        return;
      }
      expect(fades).toHaveLength(1);
      expect(fades[0].target).toContain('grid-host'); // the grid only: no toolbar, count line or tile
      expect(fades[0].keyframes.map((k) => k['opacity'])).toEqual([0, 1]);
      expect(fades[0].duration).toBe(ms(await token(page, '--dur-fast')));
      expect(fades[0].easing).toBe(await token(page, '--ease-out'));
      expect(anims.filter((a) => /app-collection-tile|toolbar|count/.test(a.target))).toEqual([]);
    });

    test(`H-733 check 15 / S13 (${vp.name}, ${m.name}): "Show more" on the deck notes grows the height over --dur-med / --ease-out, what is above stays still; instant when reduced`, async ({ page }) => {
      await setup(page, vp, m.reduce);
      await page.goto(`/decks/${OPEN_DECK_ID}`);
      const notes = page.locator('#deck-description');
      const toggle = page.locator('button[aria-controls="deck-description"]');
      await expect(toggle).toHaveText('Show more');
      await dismissNotices(page);
      await page.waitForTimeout(300);
      const h1 = page.locator('h1').first();
      const topBefore = (await h1.boundingBox())!.y;
      const collapsed = (await notes.boundingBox())!.height;
      await page.evaluate(() => (window as unknown as Rec).__anims = []);

      // Sample the notes' height each frame while it opens.
      await page.evaluate(() => {
        const el = document.getElementById('deck-description')!;
        const w = window as unknown as Rec;
        w.__h = [];
        const t0 = performance.now();
        const tick = () => {
          w.__h.push(el.getBoundingClientRect().height);
          if (performance.now() - t0 < 700) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await toggle.click();
      await expect(toggle).toHaveText('Show less');
      await page.waitForTimeout(800);
      const heights = await page.evaluate(() => (window as unknown as Rec).__h);
      const expanded = (await notes.boundingBox())!.height;
      expect(expanded).toBeGreaterThan(collapsed + 4);
      expect((await h1.boundingBox())!.y).toBeCloseTo(topBefore, 0); // above the toggle: still

      const between = heights.filter((h) => h > collapsed + 2 && h < expanded - 2);
      const grow = (await page.evaluate(() => (window as unknown as Rec).__anims)).filter((a) => a.keyframes.some((k) => 'height' in k));
      if (m.reduce) {
        expect(grow).toEqual([]);
        expect(between, 'the height jumps, no in-between frame').toEqual([]);
      } else {
        expect(grow).toHaveLength(1);
        expect(grow[0].duration).toBe(ms(await token(page, '--dur-med')));
        expect(grow[0].easing).toBe(await token(page, '--ease-out'));
        expect(parseFloat(String(grow[0].keyframes[0]['height']))).toBeCloseTo(collapsed, 0);
        expect(between.length, 'in-between heights were drawn').toBeGreaterThan(2);
      }

      // And closing again returns to the clamped height.
      await toggle.click();
      await expect(toggle).toHaveText('Show more');
      await page.waitForTimeout(800);
      expect((await notes.boundingBox())!.height).toBeCloseTo(collapsed, 0);
    });

    test(`H-733 S15 (${vp.name}, ${m.name}): a section bar jump over 1.5 screens is an instant jump to one screen short, then smooth; a short jump is smooth only`, async ({ page }) => {
      await setup(page, vp, m.reduce);
      await page.goto(`/decks/${OPEN_DECK_ID}`);
      await expect(page.locator('.section-nav a[data-zone]')).toHaveCount(6);
      await page.waitForTimeout(400);
      await dismissNotices(page);

      // Heading offsets (page y) and the viewport: pick the farthest section from the top.
      const geo = await page.evaluate(() => ({
        vh: innerHeight,
        zones: [...document.querySelectorAll<HTMLElement>('.section-nav a[data-zone]')].map((a) => {
          const z = a.dataset['zone']!;
          return { z, y: scrollY + document.getElementById(`zone-${z}`)!.getBoundingClientRect().top };
        }),
      }));
      const far = geo.zones.reduce((a, b) => (b.y > a.y ? b : a));
      expect(far.y, `the Open deck must be taller than 1.5 screens (${far.y} vs ${geo.vh})`).toBeGreaterThan(1.5 * geo.vh + 200);

      await page.locator(`.section-nav a[data-zone="${far.z}"]`).click();
      const end = await scrollSettled(page);
      const scrolls = await page.evaluate(() => (window as unknown as Rec).__scrolls);
      const last = scrolls[scrolls.length - 1];
      // H-789: with the compact grids the last section can sit less than a screen above the page end, so the browser
      // clamps the scroll there.
      const maxScroll = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      expect(Math.abs(end - Math.min(last.top, maxScroll)), 'it lands on the target').toBeLessThanOrEqual(2);
      if (m.reduce) {
        expect(scrolls.map((s) => s.behavior), 'one scroll, no animation').toEqual(['auto']);
      } else {
        expect(scrolls.map((s) => s.behavior)).toEqual(['instant', 'smooth']);
        expect(Math.abs(scrolls[0].top - (last.top - geo.vh)), 'one screen short of the target').toBeLessThanOrEqual(1);
      }

      // Back to the top, then a short jump: the nearest section below the first.
      await page.evaluate(() => {
        scrollTo({ top: 0, behavior: 'instant' });
      });
      await page.waitForTimeout(300);
      await page.evaluate(() => ((window as unknown as Rec).__scrolls = []));
      const near = geo.zones.filter((z) => z.y > 0 && z.y < 1.2 * geo.vh).sort((a, b) => b.y - a.y)[0];
      if (near) {
        await page.locator(`.section-nav a[data-zone="${near.z}"]`).click();
        await scrollSettled(page);
        const short = (await page.evaluate(() => (window as unknown as Rec).__scrolls)).map((s) => s.behavior);
        expect(short).toEqual([m.reduce ? 'auto' : 'smooth']);
      }
    });
  }
}
