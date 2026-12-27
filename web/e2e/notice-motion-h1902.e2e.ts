/**
 * H-1902 (Brief H-733 S7, check 9): a notice plays the app's own animations, not Material's zoom, and closes with them.
 * Reduced motion makes both instant, and a swipe (H-1901) still wins over the closing animation.
 */
import { expect, test } from '@playwright/test';
import { blockFirebase, buildSeed, seedStorage } from './fixtures';
import { placeOf, touchHold, watchNotice } from './notice-swipe';

for (const vp of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`H-733 check 9 / H-1902 (${vp.width}): a notice opens with notice-in, straight down to its place with no zoom, and closes with notice-out`, async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize(vp);
    await seedStorage(page, await buildSeed());
    // From before the notice exists: every animation it starts, and its width in every frame.
    await page.addInitScript(() => {
      const seen = { started: [] as string[], widths: [] as number[] };
      (window as unknown as { h1902: typeof seen }).h1902 = seen;
      document.addEventListener('animationstart', (e) => {
        if ((e.target as Element).matches('mat-snack-bar-container')) seen.started.push(e.animationName);
      });
      const frame = () => {
        const n = document.querySelector<HTMLElement>('mat-snack-bar-container');
        if (n) seen.widths.push(n.getBoundingClientRect().width / n.offsetWidth);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    await page.goto('/collection');
    const notice = page.locator('mat-snack-bar-container');
    await expect(notice).toContainText("Couldn't sync");
    await expect.poll(() => notice.evaluate((e) => e.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
    expect(await notice.evaluate((e) => getComputedStyle(e).animationName)).toBe('notice-in');
    expect(await notice.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
    await notice.getByRole('button', { name: 'OK' }).click();
    await expect(notice).toHaveCount(0);
    const { started, widths } = await page.evaluate(() => (window as unknown as { h1902: { started: string[]; widths: number[] } }).h1902);
    expect(started).toEqual(['notice-in', 'notice-out']);
    expect(widths.length).toBeGreaterThan(0);
    for (const w of widths) expect(w).toBeCloseTo(1, 2);
  });
}

test('H-733 check 9 / H-1902 (390, reduced motion): a notice opens and closes at once', async ({ page, context }) => {
  await blockFirebase(context);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await seedStorage(page, await buildSeed());
  await page.addInitScript(() => {
    const longest = { ms: 0 };
    (window as unknown as { h1902: typeof longest }).h1902 = longest;
    document.addEventListener('animationstart', (e) => {
      const n = e.target as Element;
      if (!n.matches('mat-snack-bar-container')) return;
      for (const a of n.getAnimations()) longest.ms = Math.max(longest.ms, Number(a.effect?.getComputedTiming().duration ?? 0));
    });
  });
  await page.goto('/collection');
  const notice = page.locator('mat-snack-bar-container');
  await expect(notice).toContainText("Couldn't sync");
  expect(await notice.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  await notice.getByRole('button', { name: 'OK' }).click();
  await expect(notice).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { h1902: { ms: number } }).h1902.ms)).toBeLessThanOrEqual(1);
});


test.describe('touch', () => {
  test.use({ hasTouch: true });

  test('SYNC-162 (c) AC 148 / H-1902 (390): OK plays only notice-out; a swipe slides the notice out with no closing animation', async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize({ width: 390, height: 844 });
    await seedStorage(page, await buildSeed());
    const notice = page.locator('mat-snack-bar-container');
    await page.goto('/collection');
    await expect(notice).toContainText("Couldn't sync");
    const pressed = await watchNotice(notice);
    await notice.getByRole('button', { name: 'OK' }).tap();
    await expect(notice).toHaveCount(0);
    expect((await pressed()).animations.at(-1)).toBe('notice-out');

    await page.reload();
    await expect(notice).toContainText("Couldn't sync");
    await expect.poll(() => notice.evaluate((e) => e.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
    const { rest, width } = await placeOf(notice);
    const touch = await touchHold(page, notice.locator('app-notice .mat-mdc-snack-bar-label'));
    await touch.to(-Math.round(0.5 * width), 0, 200);
    const swiped = await watchNotice(notice);
    await touch.release();
    await expect(notice).toHaveCount(0);
    const { frames, animations } = await swiped();
    expect(animations).toEqual([]);
    expect(Math.min(...frames.map((f) => f.left - rest.left))).toBeLessThan(-width);
  });
});
