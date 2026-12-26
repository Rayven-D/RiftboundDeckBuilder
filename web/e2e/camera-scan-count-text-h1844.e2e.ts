/**
 * H-1844 (SPEC-020 SCAN-123 (b), (d), AC 242): the number in the strip's count tag grows with large text as far as the tag has room;
 * the tag keeps its height and covers nothing, also at ×99 and ×999. (A row holds 99 at most; ×999 is written into the tag here.)
 */
import { expect, test, type Page } from '@playwright/test';
import type { Seed } from './fixtures';
import { buildRealSeed } from './real-cards';
import { JA, JINX, lock, openScan, rect, screen, settled, strip } from './scan-stand-ins';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

interface Box { x: number; y: number; width: number; height: number }
const overlaps = (a: Box, b: Box) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

/** The tag, its font size, and how far the figures stay inside it at each side. */
const tag = (page: Page) =>
  strip(page).locator('.badge').evaluate((e) => {
    const range = document.createRange();
    range.selectNodeContents(e);
    const [b, t] = [e.getBoundingClientRect(), range.getBoundingClientRect()];
    return { font: parseFloat(getComputedStyle(e).fontSize), height: b.height, left: t.left - b.left, right: b.right - t.right, above: t.top - b.top, below: b.bottom - t.bottom };
  });

for (const [width, height, tall] of [[1440, 900, 24], [390, 844, 26], [320, 640, 26]])
  test(`SPEC-020 AC 242 / SCAN-123 (b), (d) (${width}): at 200 % text the number of the strip's tag is larger, whole, and the tag covers nothing, at ×99 and ×999`, async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, seed, { width, height }, { keptLines: [{ p: JA, n: 98 }] });
    await lock(page, JINX, JA);
    await expect(strip(page).locator('.badge')).toHaveText('×99');
    await settled(page);
    for (const text of ['×99', '×999']) {
      await strip(page).locator('.badge').evaluate((e, t) => (e.firstChild!.textContent = t), text);
      const fonts: number[] = [];
      for (const size of ['100%', '150%', '200%']) {
        await page.evaluate((s) => (document.documentElement.style.fontSize = s), size);
        await page.waitForTimeout(150);
        const what = `${text} at ${size}`;
        const t = await tag(page);
        fonts.push(t.font);
        const badge = await rect(strip(page).locator('.badge'));
        console.log(width, what, JSON.stringify({ t, badge }));
        expect(t.height, what).toBeCloseTo(tall, 0);
        // Clear of the slanted sides (6 px, half of it at the figures' middle).
        for (const side of [t.left, t.right]) expect(side, what).toBeGreaterThanOrEqual(3);
        for (const side of [t.above, t.below]) expect(side, what).toBeGreaterThanOrEqual(1);
        for (const [name, other] of [
          ['the variant chip', strip(page).locator('.strip-art .ribbon')],
          ['the name and code', strip(page).locator('.strip-text')],
          ['the button', screen(page).locator('.not-right')],
        ] as const)
          expect(overlaps(badge, await rect(other)), `${what}: the tag over ${name}`).toBe(false);
      }
      expect(fonts[0], text).toBe(14);
      expect(fonts[1], text).toBeGreaterThan(14);
      expect(fonts[2], text).toBeGreaterThan(14);
    }
  });
