/**
 * SYNC-161 (c), H-901 / H-933 / H-936: above 40rem a notice stays above an open dialog (H-189, RJ) but never covers any
 * of the dialog's controls: header (Previous card, Next card, Close), action buttons and body controls, also when one
 * has keyboard focus or the body is scrolled. The blocked Firebase raises the "Couldn't sync." notice
 * (an error notice: it stays until OK), which is still showing when the card dialog opens.
 *
 * SYNC-161 (h) / SYNC-162 (c) v0.29 (H-971, H-972; RJ 2026-12-09): on phones (390) the notice overlays and the dialog or
 * sheet keeps the same box with or without it; a touch swipe dismisses it there only (Brief H-972).
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage } from './fixtures';
import { dragsFromButton, expectFollows, lookOf, placeOf, slowEntrance, touchHold, watchNotice } from './notice-swipe';

type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Waits until the topmost dialog has finished its open animation (Material drops `mdc-dialog--opening`). */
async function opened(page: Page): Promise<Locator> {
  const dialog = page.locator('mat-dialog-container').last();
  await expect(dialog).toHaveClass(/mdc-dialog--open/);
  await expect(dialog).not.toHaveClass(/mdc-dialog--opening/);
  await page.waitForTimeout(250); // a notice placed after the animation settles (one frame is enough; this is margin)
  return dialog;
}

async function controls(dialog: Locator): Promise<Box[]> {
  const buttons = dialog.locator('.head button, .mat-mdc-dialog-title, .app-dialog-close, .mat-mdc-dialog-actions button');
  const named = dialog.getByRole('button', { name: /^(Previous card|Next card|Close)$/ }).filter({ visible: true });
  const out: Box[] = [];
  for (const b of [...(await buttons.all()), ...(await named.all())]) {
    const box = await b.boundingBox();
    if (box && box.height > 0) out.push(box);
  }
  return out;
}

for (const vp of [{ width: 1440, height: 900 }]) {
  test(`SYNC-161 (c) / H-933 (${vp.width}): with "Couldn't sync." showing, the card dialog's header controls stay clear and take real clicks`, async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize(vp);
    await seedStorage(page, await buildSeed());
    await page.goto('/collection');
    const notice = page.locator('mat-snack-bar-container');
    await expect(notice).toContainText("Couldn't sync");
    await page.locator('app-collection-tile button').first().click();
    const dialog = await opened(page);
    const box = (await notice.boundingBox())!;
    const guarded = await controls(dialog);
    expect(guarded.length).toBeGreaterThan(0);
    for (const c of guarded) expect(overlaps(box, c), `notice ${JSON.stringify(box)} over ${JSON.stringify(c)}`).toBe(false);
    // H-189: the notice is still shown above the dialog (the topmost element at its centre is the notice).
    const onTop = await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('mat-snack-bar-container'), {
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
    });
    expect(onTop).toBe(true);
    const visible = (name: string) => dialog.getByRole('button', { name, exact: true }).filter({ visible: true }).first();
    await expect(visible('Next card')).toBeEnabled();
    await visible('Next card').click();
    await visible('Previous card').click();
    await visible('Close').click();
    await expect(dialog).toBeHidden();
  });
}

for (const vp of [
  { width: 1024, height: 700 },
  { width: 1440, height: 800 },
]) {
  test(`SYNC-161 (c) (${vp.width}x${vp.height}): with "Couldn't sync." showing, the card dialog fits below the notice and Tab reaches its last control on screen`, async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize(vp);
    await seedStorage(page, await buildSeed());
    await page.goto('/collection');
    const notice = page.locator('mat-snack-bar-container');
    await expect(notice).toContainText("Couldn't sync");
    await page.locator('app-collection-tile button').first().click();
    const dialog = await opened(page);
    const box = (await notice.boundingBox())!;
    // The dialog box starts below the notice and ends on screen; its body scrolls inside it.
    const surface = (await dialog.locator('.mat-mdc-dialog-surface').boundingBox())!;
    expect(surface.y).toBeGreaterThanOrEqual(box.y + box.height);
    expect(surface.y + surface.height).toBeLessThanOrEqual(vp.height);
    // Tab until the dialog's last focusable control has focus: it is fully on screen, clear of the notice, and on top.
    const lastName = await dialog.evaluate((d) => {
      const all = Array.from(d.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'));
      const last = all.filter((el) => el.getClientRects().length > 0).pop()!;
      last.setAttribute('data-h938-last', '');
      return last.textContent?.trim() || last.getAttribute('aria-label');
    });
    let reached = false;
    for (let i = 0; i < 80 && !reached; i++) {
      await page.keyboard.press('Tab');
      reached = await page.evaluate(() => document.activeElement?.hasAttribute('data-h938-last') ?? false);
    }
    expect(reached, `Tab reaches "${lastName}"`).toBe(true);
    const last = dialog.locator('[data-h938-last]');
    const r = (await last.boundingBox())!;
    expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.y + r.height).toBeLessThanOrEqual(vp.height);
    expect(overlaps(box, r)).toBe(false);
    expect(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[data-h938-last]'), { x: r.x + r.width / 2, y: r.y + r.height / 2 })).toBe(true);
  });
}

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

// ---- Phones: SYNC-161 (h), SYNC-162 (c) v0.29 (H-971, H-972; Brief H-972 ACs 1 to 13) ----

type Rect = { top: number; left: number; width: number; height: number };
const rectOf = (l: Locator): Promise<Rect> =>
  l.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { top: r.top, left: r.left, width: r.width, height: r.height };
  });
function expectSameBox(a: Rect, b: Rect, what: string): void {
  for (const k of ['top', 'left', 'width', 'height'] as const) expect(Math.abs(a[k] - b[k]), `${what} ${k}: ${a[k]} vs ${b[k]}`).toBeLessThanOrEqual(1);
}

/** A whole touch drag: down, move, up. */
async function touchDrag(page: Page, target: Locator, dx: number, dy: number, ms: number, steps = 8): Promise<void> {
  const touch = await touchHold(page, target);
  await touch.to(dx, dy, ms, steps);
  await touch.release();
}

async function collectionWithNotice(page: Page, vp: { width: number; height: number }): Promise<Locator> {
  await page.setViewportSize(vp);
  await seedStorage(page, await buildSeed());
  await page.goto('/collection');
  const notice = page.locator('mat-snack-bar-container');
  await expect(notice).toContainText("Couldn't sync");
  await page.waitForTimeout(400); // the notice's enter animation
  return notice;
}

test.describe('phones (touch)', () => {
  test.use({ hasTouch: true });

  test('SYNC-161 (h) / AC 111 (390): the card sheet and the Move sheet keep the same box with and without the notice; the notice moves from the top bar to its place under the header (H-1460), on top', async ({ page, context }) => {
    await blockFirebase(context);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const notice = await collectionWithNotice(page, { width: 390, height: 844 });
    const alone = await rectOf(notice);
    await page.locator('app-collection-tile button').first().click();
    const dialog = await opened(page);
    const surface = dialog.locator('.mat-mdc-dialog-surface');
    const pane = page.locator('.cdk-overlay-pane:has(mat-dialog-container)').last();
    const withNotice = { surface: await rectOf(surface), pane: await rectOf(pane) };
    expect(Math.round(withNotice.surface.top)).toBe(12); // the sheet's usual 12 px strip, notice or not
    // SYNC-161 (i) (H-1460): over the top bar with no dialog, at the (f) offset (56 + 8 px) with one; the same size.
    expect(alone.top + alone.height).toBeLessThanOrEqual(56);
    expectSameBox(await rectOf(notice), { ...alone, top: 64 }, 'notice (Brief AC 2)');
    const n = (await notice.boundingBox())!;
    expect(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('mat-snack-bar-container'), { x: n.x + n.width / 2, y: n.y + n.height / 2 })).toBe(true);
    await expect(page.locator('.cdk-global-overlay-wrapper.notice-clear')).toHaveCount(0);

    // The Move bottom sheet, opened over the card sheet while the notice shows.
    await dialog.getByRole('button', { name: 'Move…' }).click();
    const move = await opened(page);
    const moveWith = await rectOf(move.locator('.mat-mdc-dialog-surface'));
    await notice.getByRole('button', { name: 'OK' }).click();
    await expect(notice).toHaveCount(0);
    await page.waitForTimeout(300);
    expectSameBox(await rectOf(move.locator('.mat-mdc-dialog-surface')), moveWith, 'Move sheet');
    await page.keyboard.press('Escape');
    await expect(page.locator('mat-dialog-container')).toHaveCount(1);
    expectSameBox(await rectOf(surface), withNotice.surface, 'card sheet');
    expectSameBox(await rectOf(pane), withNotice.pane, 'card sheet pane');

    // A notice that arrives while the sheet is open never moves or resizes it, and its closing never scrolls it.
    await dialog.getByRole('button', { name: 'Hide from friends' }).click();
    await expect(notice).toContainText('Hidden from friends.');
    await page.waitForTimeout(400);
    expectSameBox(await rectOf(surface), withNotice.surface, 'card sheet after a new notice');
    const body = dialog.locator('.sheet-body');
    const scroll = await body.evaluate((b) => b.scrollTop);
    await page.waitForTimeout(6_500); // the 6 s hide notice closes itself (FRND-046)
    await expect(notice).toHaveCount(0);
    expectSameBox(await rectOf(surface), withNotice.surface, 'card sheet after the notice closed');
    expect(await body.evaluate((b) => b.scrollTop)).toBe(scroll);
    expect(errors).toEqual([]);
  });

  test('SYNC-162 (c) / AC 112 (390): a touch swipe of 40 % left or right closes the notice like OK; Undo is not run; focus stays in the dialog', async ({ page, context }) => {
    await blockFirebase(context);
    const notice = await collectionWithNotice(page, { width: 390, height: 844 });
    await page.locator('app-collection-tile button').first().click();
    const dialog = await opened(page);
    const w = (await notice.boundingBox())!.width;
    await touchDrag(page, notice, -0.4 * w, 0, 300);
    await expect(notice).toHaveCount(0);
    expect(await page.evaluate(() => !!document.activeElement?.closest('mat-dialog-container'))).toBe(true); // Brief AC 13

    // The Undo notice: a swipe to the right closes it and the card stays hidden.
    await dialog.getByRole('button', { name: 'Hide from friends' }).click();
    await expect(notice).toContainText('Hidden from friends.');
    await expect(notice.getByRole('button', { name: 'Undo' })).toBeVisible();
    await page.waitForTimeout(400);
    await dialog.getByRole('button', { name: 'Show to friends' }).focus(); // Hide was replaced, so focus a control again
    await touchDrag(page, notice.locator('app-notice .mat-mdc-snack-bar-label'), 0.4 * w, 0, 300);
    await expect(notice).toHaveCount(0);
    await page.waitForTimeout(300);
    await expect(dialog.getByRole('button', { name: 'Show to friends' })).toBeVisible(); // nothing was undone
    await expect(dialog.getByRole('button', { name: 'Show to friends' })).toBeFocused();
  });

  test('SYNC-162 (c) / AC 112 (390): a slow 15 % drag snaps back; a mostly vertical drag neither moves nor closes it', async ({ page, context }) => {
    await blockFirebase(context);
    const notice = await collectionWithNotice(page, { width: 390, height: 844 });
    const w = (await notice.boundingBox())!.width;
    const look = async () => ({ ...(await lookOf(notice)), drag: await notice.evaluate((e) => e.style.transform) });
    const rest = await look();
    await touchDrag(page, notice.locator('app-notice .mat-mdc-snack-bar-label'), 0.15 * w, 0, 800);
    await page.waitForTimeout(300); // the spring back (--dur-fast)
    await expect(notice).toBeVisible();
    expect(await look()).toEqual(rest); // back in place, opacity 1, no drag transform left
    expect(rest.opacity).toBe(1);
    await touchDrag(page, notice.locator('app-notice .mat-mdc-snack-bar-label'), 10, 60, 300);
    await page.waitForTimeout(300);
    await expect(notice).toBeVisible();
    expect(await look()).toEqual(rest);
  });

  test('SYNC-162 (c) / AC 112 (390, reduced motion): a passing swipe closes the notice with no slide', async ({ page, context }) => {
    await blockFirebase(context);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const notice = await collectionWithNotice(page, { width: 390, height: 844 });
    const w = (await notice.boundingBox())!.width;
    await touchDrag(page, notice.locator('app-notice .mat-mdc-snack-bar-label'), -0.5 * w, 0, 300);
    await expect(notice).toHaveCount(0);
  });

  // H-1901 (RJ 2026-12-25: "when the user swipes, the notice should follow the swipe"): what is drawn while the finger is
  // down and while the notice leaves, with the real CSS animations on. The tests above only look after the release.
  for (const side of [-1, 1] as const) {
    test(`SYNC-162 (c) / AC 146, AC 147 / H-1901 (390): a swipe to the ${side < 0 ? 'left' : 'right'} moves the notice with the finger, and it leaves that way without coming back to the centre`, async ({ page, context }) => {
      await blockFirebase(context);
      const notice = await collectionWithNotice(page, { width: 390, height: 844 });
      const w = (await notice.boundingBox())!.width;
      const rest = await lookOf(notice);
      const touch = await touchHold(page, notice.locator('app-notice .mat-mdc-snack-bar-label'));
      await touch.to(side * 40, 0, 200);
      await expectFollows(notice, rest, w, side * 40);
      const dx = side * Math.round(0.4 * w);
      await touch.to(dx, 0, 200);
      await expectFollows(notice, rest, w, dx);
      const held = await lookOf(notice);
      const seen = await watchNotice(notice);
      await touch.release();
      await expect(notice).toHaveCount(0);
      const { frames, animations } = await seen();
      const travelled = frames.map((f) => side * (f.left - rest.left));
      for (let i = 0; i < frames.length; i++) {
        expect(travelled[i], `frame ${i} never goes back`).toBeGreaterThanOrEqual((i ? travelled[i - 1] : Math.abs(dx)) - 2);
        expect(frames[i].opacity, `frame ${i} never brightens`).toBeLessThanOrEqual((i ? frames[i - 1].opacity : held.opacity) + 0.01);
      }
      expect(Math.max(...travelled)).toBeGreaterThan(w);
      expect(frames[frames.length - 1].opacity).toBeLessThan(0.05);
      expect(animations).toEqual([]); // no exit animation on top
    });
  }

  test('SYNC-162 (c) / AC 146, AC 147 / H-1901 (390): a short drag moves the notice and springs back; the entrance does not replay, and OK still plays the normal exit', async ({ page, context }) => {
    await blockFirebase(context);
    const notice = await collectionWithNotice(page, { width: 390, height: 844 });
    const w = (await notice.boundingBox())!.width;
    const rest = await lookOf(notice);
    const label = notice.locator('app-notice .mat-mdc-snack-bar-label');
    const dx = Math.round(0.15 * w);
    for (const side of [1, -1]) {
      const touch = await touchHold(page, label);
      await touch.to(side * dx, 0, 600);
      await expectFollows(notice, rest, w, side * dx);
      const held = await lookOf(notice);
      const seen = await watchNotice(notice);
      await touch.release();
      await page.waitForTimeout(500); // the spring back (--dur-fast), and longer than an entrance would take
      const { frames, animations } = await seen();
      expect(animations).toEqual([]);
      expect(Math.min(...frames.map((f) => f.opacity))).toBeGreaterThanOrEqual(held.opacity - 0.01);
      for (const f of frames) expect(Math.abs(f.top - rest.top)).toBeLessThanOrEqual(1);
      expect(await lookOf(notice)).toEqual(rest);
      expect(rest.opacity).toBe(1);
    }
    const seen = await watchNotice(notice);
    await notice.getByRole('button', { name: 'OK' }).tap();
    await expect(notice).toHaveCount(0);
    expect((await seen()).animations).toEqual(['notice-out']);
  });

  test('SYNC-162 (c) / AC 146, AC 148 / H-1901 (390): the Undo notice, dragged during its entrance and by its Undo button, follows the finger and is never undone; a real tap on Undo still works', async ({ page, context }) => {
    await blockFirebase(context);
    const notice = await collectionWithNotice(page, { width: 390, height: 844 });
    await notice.getByRole('button', { name: 'OK' }).tap();
    await expect(notice).toHaveCount(0);
    await page.locator('app-collection-tile button').first().click();
    const dialog = await opened(page);
    await slowEntrance(page); // so the drag surely starts while it opens
    await dialog.getByRole('button', { name: 'Hide from friends' }).click();
    await expect(notice).toContainText('Hidden from friends.');
    const { rest, width: w } = await placeOf(notice);
    expect(rest.top).toBeCloseTo(64, 0); // with a dialog open (SYNC-161 (i) (2))
    expect((await lookOf(notice)).opacity).toBeLessThan(1); // still opening
    const undo = notice.getByRole('button', { name: 'Undo' });
    const hidden = dialog.getByRole('button', { name: 'Show to friends' });
    const early = await touchHold(page, undo);
    await early.to(-60, 0, 300);
    await expectFollows(notice, rest, w, -60);
    await early.to(0, 0, 300); // slowly back to the start, so the finger lifts over Undo
    await expectFollows(notice, rest, w, 0);
    await early.release();
    await page.waitForTimeout(200);
    const back = await lookOf(notice);
    for (const k of ['left', 'top'] as const) expect(back[k], k).toBeCloseTo(rest[k], 0);
    expect(back.opacity).toBe(1);
    await expect(hidden).toBeVisible(); // nothing was undone

    // From the text to the button: released over where Undo was.
    const onto = await touchHold(page, undo, -50);
    await onto.to(50, 0, 250);
    await expectFollows(notice, rest, w, 50);
    await onto.release();
    await page.waitForTimeout(200);
    await expect(notice).toContainText('Hidden from friends.');
    await expect(hidden).toBeVisible();

    await undo.tap();
    await expect(dialog.getByRole('button', { name: 'Hide from friends' })).toBeVisible();
  });

  test('SYNC-162 (c) / AC 148 / H-1901 (390): a drag that starts on OK presses nothing: a short one leaves the notice open, one past the threshold closes it by the swipe', async ({ page, context }) => {
    await blockFirebase(context);
    const notice = await collectionWithNotice(page, { width: 390, height: 844 });
    await dragsFromButton(page, notice, notice.getByRole('button', { name: 'OK', exact: true }));
  });

  // No notice says "View deck" any more (H-1422); "Deck duplicated." has the same kind of action, named Open.
  test('SYNC-162 (c) / AC 148 / H-1901 (390): a drag that starts on the notice\'s action to view a deck (Open) opens nothing, short or past the threshold', async ({ page, context }) => {
    await blockFirebase(context);
    await page.setViewportSize({ width: 390, height: 844 });
    await seedStorage(page, await buildSeed());
    await page.goto(`/decks/${OPEN_DECK_ID}`);
    const notice = page.locator('mat-snack-bar-container');
    await expect(notice).toContainText("Couldn't sync");
    await notice.getByRole('button', { name: 'OK' }).tap();
    await expect(notice).toHaveCount(0);
    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Duplicate' }).click();
    await expect(notice).toContainText('Deck duplicated.');
    await page.waitForTimeout(400); // the notice's enter animation
    await dragsFromButton(page, notice, notice.getByRole('button', { name: 'Open', exact: true }));
    await page.waitForTimeout(300);
    expect(new URL(page.url()).pathname).toBe(`/decks/${OPEN_DECK_ID}`);
  });

  test('SYNC-162 (c) / AC 149 / H-1901 (390, reduced motion): the notice follows the finger; it returns and leaves at once, with nothing in between', async ({ page, context }) => {
    await blockFirebase(context);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const notice = await collectionWithNotice(page, { width: 390, height: 844 });
    const w = (await notice.boundingBox())!.width;
    const rest = await lookOf(notice);
    const label = notice.locator('app-notice .mat-mdc-snack-bar-label');
    for (const share of [0.15, 0.5]) {
      const dx = -Math.round(share * w);
      const touch = await touchHold(page, label);
      await touch.to(dx, 0, 600);
      await expectFollows(notice, rest, w, dx);
      const seen = await watchNotice(notice);
      await touch.release();
      if (share < 0.3) {
        await page.waitForTimeout(300);
        expect(await lookOf(notice)).toEqual(rest);
      } else {
        await expect(notice).toHaveCount(0);
      }
      // Every visible frame is under the finger or, after the short drag only, back in its place.
      const places = share < 0.3 ? [dx, 0] : [dx];
      for (const f of (await seen()).frames) {
        if (f.opacity > 0) expect(Math.min(...places.map((p) => Math.abs(f.left - rest.left - p)))).toBeLessThanOrEqual(2);
      }
    }
  });

  for (const vp of [
    { width: 1024, height: 800 },
    { width: 1440, height: 900 },
  ]) {
    test(`SYNC-162 (c) / AC 112, AC 113, AC 149 (${vp.width}): a touch drag of 60 % does nothing; OK (44 x 44, named OK) closes it with Enter`, async ({ page, context }) => {
      await blockFirebase(context);
      const notice = await collectionWithNotice(page, vp);
      const w = (await notice.boundingBox())!.width;
      const before = await rectOf(notice);
      await touchDrag(page, notice.locator('app-notice .mat-mdc-snack-bar-label'), -0.6 * w, 0, 300);
      await page.waitForTimeout(300);
      await expect(notice).toBeVisible();
      expectSameBox(await rectOf(notice), before, 'notice');
      const ok = notice.getByRole('button', { name: 'OK', exact: true });
      const b = (await ok.boundingBox())!;
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
      await ok.focus();
      await page.keyboard.press('Enter');
      await expect(notice).toHaveCount(0);
    });
  }
});

test('SYNC-162 (c) / AC 113 (390, mouse): a mouse drag never moves the notice; OK shows (44 x 44) and Space on it closes it', async ({ page, context }) => {
  await blockFirebase(context);
  const notice = await collectionWithNotice(page, { width: 390, height: 844 });
  const label = (await notice.locator('app-notice .mat-mdc-snack-bar-label').boundingBox())!;
  const before = await rectOf(notice);
  await page.mouse.move(label.x + label.width / 2, label.y + label.height / 2);
  await page.mouse.down();
  await page.mouse.move(label.x + label.width / 2 - 250, label.y + label.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  expectSameBox(await rectOf(notice), before, 'notice');
  const ok = notice.getByRole('button', { name: 'OK', exact: true });
  const b = (await ok.boundingBox())!;
  expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
  await ok.focus();
  await page.keyboard.press('Space');
  await expect(notice).toHaveCount(0);
});
