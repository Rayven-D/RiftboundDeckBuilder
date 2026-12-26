/**
 * H-2160 (SPEC-012 LOG-001, SPEC-010 SYNC-104 (a)): once the app has loaded, What's new and Privacy notice open offline from the
 * footer, though they were never opened: their code comes in the background, after the first page. A footer page that isn't
 * loaded that way says "You're offline." (H-2147). Signed out, Firebase blocked.
 */
import { expect, test } from '@playwright/test';
import { STATIC_PAGE, blockFirebase, dismissNotice } from './fixtures';

const PAGES = ['app-privacy-page', 'app-changelog-page'];

for (const [width, height] of [
  [390, 844],
  [1440, 900],
] as const)
  test(`LOG-001, SYNC-104 (a), SYNC-081 / H-2160 (${width}): from Home, then offline: Privacy notice and What's new open from the footer, Assets says "You're offline."; their code was asked for only after Home showed`, async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize({ width, height });
    await page.goto(STATIC_PAGE);
    await page.evaluate(() => localStorage.clear());
    await page.addInitScript(() => {
      performance.setResourceTimingBufferSize(5000);
      const seen = new MutationObserver(() => {
        if (!document.querySelector('app-home-page > section')) return;
        seen.disconnect();
        (window as unknown as { homeAt: number }).homeAt = performance.now();
      });
      seen.observe(document, { subtree: true, childList: true });
    });
    /** The page's own tag → the script that has its code, once that has arrived. */
    const code = new Map<string, string>();
    page.on('response', (r) => {
      if (r.request().resourceType() !== 'script') return;
      r.text().then(
        (text) => PAGES.filter((tag) => text.includes(tag)).forEach((tag) => code.set(tag, r.url())),
        () => undefined,
      );
    });

    await page.goto('/');
    await expect(page.locator('app-home-page > section').first()).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => [...code.keys()].sort(), { timeout: 30_000 }).toEqual([...PAGES].sort());
    await page.waitForLoadState('networkidle');
    const at = await page.evaluate(
      (urls) => ({
        home: (window as unknown as { homeAt: number }).homeAt,
        pages: urls.map((url) => performance.getEntriesByName(url)[0]?.startTime ?? -1),
      }),
      [...code.values()],
    );
    expect(at.home).toBeGreaterThan(0);
    for (const start of at.pages) expect(start).toBeGreaterThan(at.home);

    await dismissNotice(page);
    await context.setOffline(true);
    const footer = page.getByRole('navigation', { name: 'Footer' });
    const notice = page.locator('mat-snack-bar-container');
    await footer.getByRole('link', { name: 'Privacy notice' }).click();
    await expect(page.locator('app-privacy-page h1')).toBeVisible();
    await expect(page).toHaveURL(/\/privacy$/);
    await footer.getByRole('link', { name: "What's new" }).click();
    await expect(page.locator('app-changelog-page h1')).toBeVisible();
    await expect(page).toHaveURL(/\/changelog$/);
    await expect(notice).toHaveCount(0);

    await footer.getByRole('link', { name: 'Assets' }).click();
    await expect(notice).toHaveCount(1);
    await expect(notice).toContainText("You're offline.");
    await expect(page).toHaveURL(/\/changelog$/);
  });
