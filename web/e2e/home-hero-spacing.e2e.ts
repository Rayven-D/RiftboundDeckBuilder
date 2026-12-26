/**
 * RJ, chat, 2026-12-14, verbatim: "Also you need to fix the first image on the home screen for mobile, it's spacing is
 * off". The hero visual (the fan with the deck-stack mark's frames behind it) must sit fully below the CTA row and fully
 * inside the hero section, above the divider before "How it works", with a gap of --space-6 (2rem, the hero's bottom
 * padding) on each side at phone widths. Measured values are logged; set HERO_SHOTS=<dir> to save screenshots.
 */
import { expect, test, type Page } from '@playwright/test';
import { standInPictures } from './card-pictures';
import { STATIC_PAGE, blockFirebase } from './fixtures';

const SHOTS = process.env['HERO_SHOTS'];
/** --space-6 (2rem): the hero's bottom padding, and the gap above the visual on phones (grid gap + margin). */
const GAP = 32;

async function open(page: Page, size: { width: number; height: number }, scheme: 'light' | 'dark'): Promise<void> {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
  await page.goto(STATIC_PAGE);
  await page.evaluate(() => localStorage.clear());
  await page.goto('/');
  await expect(page.locator('app-ownership-fan .fan')).toBeVisible();
}

async function measure(page: Page) {
  return page.evaluate(() => {
    const box = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
    const actions = box('app-home-page .hero-actions');
    const mark = box('app-home-page .hero-mark svg');
    const fan = box('app-home-page .hero-visual .fan');
    const hero = box('app-home-page section.hero');
    return {
      actionsBottom: Math.round(actions.bottom),
      markTop: Math.round(mark.top),
      markBottom: Math.round(mark.bottom),
      fanTop: Math.round(fan.top),
      fanBottom: Math.round(fan.bottom),
      heroBottom: Math.round(hero.bottom),
      top: mark.top - actions.bottom,
      bottom: hero.bottom - mark.bottom,
    };
  });
}

for (const size of [
  { width: 390, height: 844 },
  { width: 375, height: 812 },
  { width: 360, height: 780 },
]) {
  test(`HOME-010 / HOME-061 (RJ 2026-12-14): at ${size.width} the hero mark sits ${GAP}px below the CTA row and ${GAP}px inside the hero, both themes`, async ({ page }) => {
    for (const scheme of ['dark', 'light'] as const) {
      await open(page, size, scheme);
      const m = await measure(page);
      console.log(`hero ${size.width} ${scheme}`, JSON.stringify(m));
      if (SHOTS) await page.locator('section.hero').screenshot({ path: `${SHOTS}/hero-${size.width}-${scheme}.png` });
      expect(m.top).toBeGreaterThanOrEqual(GAP - 0.5);
      expect(m.bottom).toBeGreaterThanOrEqual(GAP - 0.5);
      // The fan cards lie inside the mark's box, so they clear the buttons and the divider too.
      expect(m.fanTop).toBeGreaterThanOrEqual(m.markTop);
      expect(m.fanBottom).toBeLessThanOrEqual(m.markBottom);
    }
  });
}

test('HOME-061 (RJ 2026-12-14): the phone fix leaves 1440 x 900 as it was (mark beside the copy, inside the hero)', async ({ page }) => {
  for (const scheme of ['dark', 'light'] as const) {
    await open(page, { width: 1440, height: 900 }, scheme);
    const m = await measure(page);
    console.log(`hero 1440 ${scheme}`, JSON.stringify(m));
    // Two columns: the visual is beside the copy, so it is centred on the hero rather than below the buttons.
    expect(m.markTop).toBeLessThan(m.actionsBottom);
    if (SHOTS) await page.locator('section.hero').screenshot({ path: `${SHOTS}/hero-1440-${scheme}.png` });
  }
});
