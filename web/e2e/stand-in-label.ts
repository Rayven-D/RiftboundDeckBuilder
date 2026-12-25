/**
 * H-1810 (SPEC-001 CARD-086): what the stand-in label's browser tests share: `stand-in-label-h1810.e2e.ts` (blocked
 * Firebase) and `stand-in-label-h1810.emu.ts` (two accounts on the emulators).
 */
import { expect, test, type Locator, type Page } from '@playwright/test';

export const SENTENCE = 'Stand-in picture. This printing may look different.';
export const SIZES = [['1440', { width: 1440, height: 900 }], ['390', { width: 390, height: 844 }]] as const;
export const SCHEMES = ['dark', 'light'] as const;

/** A card-shaped picture drawn here, in place of Riot's. */
export const ART = `<svg xmlns="http://www.w3.org/2000/svg" width="630" height="880"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#e8b04a"/><stop offset=".5" stop-color="#a8332a"/><stop offset="1" stop-color="#1d1420"/></linearGradient></defs><rect width="630" height="880" fill="url(#g)"/></svg>`;

export const chipIn = (host: Locator) => host.locator('app-stand-in-chip');

/** The chip's place in the art, whether its text is whole, its contrast, and the marks of the tile that meet it or each other. */
const measure = (host: Locator) =>
  host.evaluate((el) => {
    const chip = el.querySelector('app-stand-in-chip')!;
    const c = chip.getBoundingClientRect();
    const a = el.querySelector('app-card-art')!.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(chip);
    const text = range.getBoundingClientRect();
    const parts = ['app-stand-in-chip', '.ribbon', 'app-count-badge .badge', '.hidden-dot', '.check', 'app-price-chip .chip'].flatMap((s) => {
      const e = el.querySelector(s);
      return e ? [{ s, r: e.getBoundingClientRect() }] : [];
    });
    const meet: string[] = [];
    parts.forEach((p, i) =>
      parts.slice(i + 1).forEach((q) => {
        if (p.r.left < q.r.right && q.r.left < p.r.right && p.r.top < q.r.bottom && q.r.top < p.r.bottom) meet.push(`${p.s} / ${q.s}`);
      }),
    );
    const lum = (css: string) => {
      const [r, g, b] = css.match(/[\d.]+/g)!.slice(0, 3).map((x) => Number(x) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const s = getComputedStyle(chip);
    const [hi, lo] = [lum(s.color), lum(s.backgroundColor)].sort((x, y) => y - x);
    return {
      top: c.top - a.top,
      right: a.right - c.right,
      height: c.height,
      width: c.width,
      whole: text.width > 0 && text.left >= c.left && text.right <= c.right && c.left >= a.left,
      seen: parts.map((p) => p.s),
      meet,
      contrast: (hi + 0.05) / (lo + 0.05),
      edge: [s.borderTopWidth, s.borderTopStyle, s.borderTopColor !== s.backgroundColor],
    };
  });

/** CARD-086 (c), COLL-145: 4 px in from the top and right, 18 to 20 px tall, whole, readable, an edge, and it meets nothing. */
export async function chipFits(host: Locator, seen: string[], what: string) {
  await expect(chipIn(host)).toHaveText('Stand-in');
  await expect(chipIn(host)).toHaveAttribute('aria-hidden', 'true');
  const m = await measure(host);
  test.info().annotations.push({ type: 'chip', description: `${what}: ${JSON.stringify(m)}` });
  expect(m.seen, what).toEqual(['app-stand-in-chip', ...seen]);
  expect(m.meet, what).toEqual([]);
  expect(Math.abs(m.top - 4), what).toBeLessThanOrEqual(1);
  expect(Math.abs(m.right - 4), what).toBeLessThanOrEqual(1);
  expect(m.height, what).toBeGreaterThanOrEqual(17.5);
  expect(m.height, what).toBeLessThanOrEqual(20.5);
  expect(m.whole, what).toBe(true);
  expect(m.contrast, what).toBeGreaterThanOrEqual(4.5);
  expect(m.edge, what).toEqual(['1px', 'solid', true]);
}

/** The sentence is under the picture, with nothing between them. */
export async function sentenceUnder(root: Locator, art: string) {
  const note = root.locator('.stand-in-note');
  await expect(note).toHaveText(SENTENCE);
  await expect(note).toBeVisible();
  const [a, n] = [(await root.locator(art).first().boundingBox())!, (await note.boundingBox())!];
  expect(n.y).toBeGreaterThanOrEqual(a.y + a.height - 1);
  expect(n.y - (a.y + a.height)).toBeLessThanOrEqual(24);
}

export const dialog = (page: Page) => page.locator('mat-dialog-container');
export async function closeDialog(page: Page, close: () => Promise<void> = () => page.keyboard.press('Escape')) {
  await close();
  await expect(dialog(page)).toHaveCount(0);
  // A closed dialog takes its own history entry off with history.back() (dialog-history.ts).
  await expect.poll(() => page.evaluate(() => history.state?.riftDialog ?? null)).toBeNull();
}

export const noSideScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

/** The contrast of a text with the first opaque background behind it. */
export const contrast = (text: Locator): Promise<number> =>
  text.evaluate((el) => {
    let bg = 'rgb(255, 255, 255)';
    for (let n: Element | null = el; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (c !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(c)) {
        bg = c;
        break;
      }
    }
    const lum = (css: string) => {
      const [r, g, b] = css.match(/[\d.]+/g)!.slice(0, 3).map((x) => Number(x) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [hi, lo] = [lum(getComputedStyle(el).color), lum(bg)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  });
