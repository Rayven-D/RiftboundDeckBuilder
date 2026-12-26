/**
 * SPEC-010 SYNC-162 (c) (H-972, H-1901, H-1905): touch drags on a notice, measured on its drawn box. Shared by
 * notice-dialog.e2e.ts and notice-top-bar-h1460.e2e.ts; both need `hasTouch`.
 */
import { expect, type Locator, type Page } from '@playwright/test';

/** A touch that is still down: `to` moves it to an offset from where it started, `release` lifts it there. */
export interface HeldTouch {
  to(dx: number, dy: number, ms: number, steps?: number): Promise<void>;
  release(): Promise<void>;
}

/**
 * Puts a real finger down (CDP touch events, so the browser makes `pointerType: 'touch'` pointer events) on the middle of
 * `target`, `startDx` px beside it.
 */
export async function touchHold(page: Page, target: Locator, startDx = 0): Promise<HeldTouch> {
  const box = (await target.boundingBox())!;
  const x = box.x + box.width / 2 + startDx;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const at = (type: 'touchStart' | 'touchMove' | 'touchEnd', px: number, py: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py, id: 1 }] });
  let now = { dx: 0, dy: 0 };
  await at('touchStart', x, y);
  return {
    async to(dx, dy, ms, steps = 8) {
      const from = now;
      for (let i = 1; i <= steps; i++) {
        now = { dx: from.dx + ((dx - from.dx) * i) / steps, dy: from.dy + ((dy - from.dy) * i) / steps };
        await at('touchMove', x + now.dx, y + now.dy);
        if (ms) await page.waitForTimeout(ms / steps);
      }
    },
    async release() {
      await at('touchEnd', x + now.dx, y + now.dy);
      await cdp.detach();
    },
  };
}

export interface Look { left: number; top: number; opacity: number }
/** Where the notice is drawn right now, with every running or filling animation counted. */
export const lookOf = (notice: Locator): Promise<Look> =>
  notice.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { left: r.left, top: r.top, opacity: Number(getComputedStyle(e).opacity) };
  });

/** The notice's place and width once it has opened, also while its entrance still scales or moves it (no transform counts). */
export const placeOf = (notice: Locator): Promise<{ rest: Look; width: number }> =>
  notice.evaluate((e) => {
    const pane = e.parentElement!.getBoundingClientRect();
    const s = getComputedStyle(e);
    return { rest: { left: pane.left + parseFloat(s.marginLeft), top: pane.top + parseFloat(s.marginTop), opacity: 1 }, width: (e as HTMLElement).offsetWidth };
  });

/** With the finger still down: the notice is `dx` px from its place, on the same line, and faded by the distance. */
export async function expectFollows(notice: Locator, rest: Look, width: number, dx: number): Promise<void> {
  await expect.poll(async () => Math.abs((await lookOf(notice)).left - rest.left - dx), { message: `the notice is ${dx} px from its place`, timeout: 2_000 }).toBeLessThanOrEqual(2);
  const held = await lookOf(notice);
  expect(Math.abs(held.top - rest.top)).toBeLessThanOrEqual(1);
  expect(held.opacity).toBeCloseTo(Math.max(0.4, 1 - Math.abs(dx) / width), 1);
}

/** Records the notice in every frame from now until it is gone, and the notice animations that start. */
export async function watchNotice(notice: Locator): Promise<() => Promise<{ frames: Look[]; animations: string[] }>> {
  await notice.evaluate((e) => {
    const seen = { frames: [] as Look[], animations: [] as string[] };
    (window as unknown as { h1901: typeof seen }).h1901 = seen;
    e.addEventListener('animationstart', (a) => {
      if (a.target === e) seen.animations.push((a as AnimationEvent).animationName);
    });
    const frame = () => {
      if (!e.isConnected) return;
      const r = e.getBoundingClientRect();
      seen.frames.push({ left: r.left, top: r.top, opacity: Number(getComputedStyle(e).opacity) });
      requestAnimationFrame(frame);
    };
    frame();
  });
  return () => notice.page().evaluate(() => (window as unknown as { h1901: { frames: Look[]; animations: string[] } }).h1901);
}

/** From now on a notice opens over 5 s, so a drag surely starts while its opening animation runs. */
export async function slowEntrance(page: Page): Promise<void> {
  await page.addStyleTag({ content: '.mat-mdc-snack-bar-container.mat-snack-bar-container-enter { animation-duration: 5s !important; }' });
}

/** AC 146: one touch on the notice's text, 60 px right and held, then on to 60 px left of the start and held. */
export async function expectFollowsBothWays(page: Page, notice: Locator, opening: boolean): Promise<void> {
  if (!opening) await page.waitForTimeout(2_000);
  const running = await notice.evaluate((e) => e.getAnimations().some((a) => a.playState === 'running'));
  expect(running, 'the opening animation runs').toBe(opening);
  const { rest, width } = await placeOf(notice);
  const touch = await touchHold(page, notice.locator('app-notice .mat-mdc-snack-bar-label'));
  for (const dx of [60, -60]) {
    await touch.to(dx, 0, 300);
    await expectFollows(notice, rest, width, dx);
    const centre = await notice.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return r.left + r.width / 2;
    });
    expect(Math.abs(centre - (rest.left + width / 2 + dx)), `the centre is ${dx} px from its place`).toBeLessThanOrEqual(2);
    await page.waitForTimeout(200); // held
    await expectFollows(notice, rest, width, dx);
  }
  await touch.release();
}

/**
 * AC 148: two drags that start on `button`. A short one, slowly back until it ends over the button again, leaves the
 * notice open; one past the threshold closes it by the swipe: it goes on to the left, with no exit animation.
 */
export async function dragsFromButton(page: Page, notice: Locator, button: Locator): Promise<void> {
  const { rest, width } = await placeOf(notice);
  const short = await touchHold(page, button);
  await short.to(-40, 0, 300);
  await expectFollows(notice, rest, width, -40);
  await short.to(-10, 0, 300);
  await expectFollows(notice, rest, width, -10);
  await short.release();
  await page.waitForTimeout(400); // the spring back, and longer than a press would take to close it
  await expect(notice).toBeVisible();
  await expectFollows(notice, rest, width, 0);

  const far = await touchHold(page, button);
  const dx = -Math.round(0.4 * width);
  await far.to(dx, 0, 300);
  await expectFollows(notice, rest, width, dx);
  const seen = await watchNotice(notice);
  await far.release();
  await expect(notice).toHaveCount(0);
  const { frames, animations } = await seen();
  expect(animations).toEqual([]);
  expect(Math.min(...frames.map((f) => f.left - rest.left))).toBeLessThan(-width);
}
