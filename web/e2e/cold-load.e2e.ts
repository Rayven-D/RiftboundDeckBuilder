/**
 * H-733 check 16 (S14): a cold load of a non-Home route fades the page in once, and `cold` is gone afterwards, also
 * when nothing animates (reduced motion).
 */
import { expect, test } from '@playwright/test';
import { standInPictures } from './card-pictures';
import { blockFirebase } from './fixtures';

test.beforeEach(async ({ context }) => {
  await blockFirebase(context);
  await standInPictures(context);
});

const routed = (page: import('@playwright/test').Page) => page.locator('main.site-main > router-outlet + *');

test('H-733 check 16: cold load of /tournaments runs the fade on the routed page, then drops `cold`', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __fade: boolean }).__fade = false;
    addEventListener('animationstart', (e) => {
      if ((e as AnimationEvent).animationName === 'fade-in' && (e.target as HTMLElement).parentElement?.matches('main.site-main'))
        (window as unknown as { __fade: boolean }).__fade = true;
    }, true);
  });
  await page.goto('/tournaments');
  await expect(routed(page)).toBeAttached();
  // H-1017: `animationstart` fires on the first frame after the routed page is attached, which can lag behind the
  // attach check under load, so wait for it instead of reading it once.
  await expect.poll(() => page.evaluate(() => (window as unknown as { __fade: boolean }).__fade)).toBe(true);
  await expect(page.locator('main.site-main')).not.toHaveClass(/cold/);
});

test('H-733 check 16: the cold fade is computed on the routed element while `cold` is set', async ({ page }) => {
  await page.goto('/tournaments');
  await expect(routed(page)).toBeAttached(); // H-1750: the router attaches the page after `load`
  const seen = await page.evaluate(() => {
    const main = document.querySelector('main.site-main')!;
    main.classList.add('cold');
    const el = main.querySelector(':scope > router-outlet + *')!;
    return getComputedStyle(el).animationName;
  });
  expect(seen).toBe('fade-in');
});

test('H-733 check 16 (reduced motion): no fade runs, and `cold` still clears', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tournaments');
  await expect(routed(page)).toBeAttached();
  await expect(page.locator('main.site-main')).not.toHaveClass(/cold/);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('H-733 check 16: Home has no cold fade and `cold` clears', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main.site-main')).not.toHaveClass(/cold/);
});
