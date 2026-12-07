/**
 * SYNC-161 (c), H-901 / H-933 / H-936: a notice stays above an open dialog (H-189, RJ) but never covers any of the
 * dialog's controls: header (Previous card, Next card, Close), action buttons and body controls, also when one has
 * keyboard focus or the body is scrolled. The blocked Firebase raises the "Couldn't sync." notice
 * (an error notice: it stays until OK), which is still showing when the card dialog opens.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, seedStorage } from './fixtures';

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

for (const vp of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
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
    // The phone sheet on Collection has no stepping (Close only); at 1440 the head has Previous card and Next card.
    if (vp.width > 600) {
      await expect(visible('Next card')).toBeEnabled();
      await visible('Next card').click();
      await visible('Previous card').click();
    }
    await visible('Close').click();
    await expect(dialog).toBeHidden();
  });
}

/** Every focusable control in the dialog that is on screen: its box and whether the topmost element at its centre is it. */
async function controlsUnder(page: Page, notice: Box): Promise<string[]> {
  return page.evaluate((n) => {
    const d = Array.from(document.querySelectorAll('mat-dialog-container')).pop()!;
    const bad: string[] = [];
    for (const el of Array.from(d.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))) {
      const r = el.getBoundingClientRect();
      // Shown at all: on screen and not scrolled out of a clipping ancestor (the sheet's scrolling body).
      let top = Math.max(r.top, 0);
      let bottom = Math.min(r.bottom, innerHeight);
      for (let a = el.parentElement; a && a !== d.parentElement; a = a.parentElement) {
        if (getComputedStyle(a).overflowY === 'visible') continue;
        const c = a.getBoundingClientRect();
        top = Math.max(top, c.top);
        bottom = Math.min(bottom, c.bottom);
      }
      if (r.height === 0 || bottom - top < 1) continue;
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const overlap = r.left < n.x + n.width && n.x < r.right && r.top < n.y + n.height && n.y < r.bottom;
      if (overlap || hit?.closest('mat-snack-bar-container')) bad.push(`${el.textContent?.trim() || el.getAttribute('aria-label')} @${Math.round(r.top)}`);
    }
    return bad;
  }, notice);
}

test(`SYNC-161 (c) (390): with "Couldn't sync." showing, Tab / Shift+Tab and scrolling the card sheet never put a control under the notice`, async ({ page, context }) => {
  await blockFirebase(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await seedStorage(page, await buildSeed());
  await page.goto('/collection');
  const notice = page.locator('mat-snack-bar-container');
  await expect(notice).toContainText("Couldn't sync");
  await page.locator('app-collection-tile button').first().click();
  const dialog = await opened(page);
  const box = (await notice.boundingBox())!;
  // Tab forward and back through the dialog: each focused control (with its 2 px focus ring) is clear of the notice.
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press(key);
      const f = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el?.closest('mat-dialog-container')) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left - 3, y: r.top - 3, width: r.width + 6, height: r.height + 6, name: el.textContent?.trim() || el.getAttribute('aria-label') };
      });
      if (!f) continue;
      expect(overlaps(box, f), `${key} focused "${f.name}" ${JSON.stringify(f)} under the notice ${JSON.stringify(box)}`).toBe(false);
    }
  }
  // Move… (a body control) focused: its centre is Move… itself, not the notice.
  const move = dialog.getByRole('button', { name: 'Move…' });
  await move.focus();
  const m = (await move.boundingBox())!;
  expect(overlaps(box, m)).toBe(false);
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.textContent?.trim(), { x: m.x + m.width / 2, y: m.y + m.height / 2 })).toBe('Move…');
  // Scroll the body through every position: no control on screen is under the notice.
  const body = dialog.locator('.sheet-body');
  const max = await body.evaluate((b) => b.scrollHeight - b.clientHeight);
  for (let y = 0; y <= max + 40; y += 40) {
    await body.evaluate((b, top) => b.scrollTo({ top }), y);
    expect(await controlsUnder(page, box), `scrollTop ${y}`).toEqual([]);
  }
  await dialog.getByRole('button', { name: 'Close' }).filter({ visible: true }).first().click();
  await expect(dialog).toBeHidden();
});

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

test('SYNC-161 (c) (390): a notice that arrives while the card sheet is open pushes the sheet down below it (default, proposed)', async ({ page, context }) => {
  await blockFirebase(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await seedStorage(page, await buildSeed());
  await page.goto('/collection');
  const notice = page.locator('mat-snack-bar-container');
  await expect(notice).toContainText("Couldn't sync");
  await notice.getByRole('button', { name: 'OK' }).click();
  await expect(notice).toHaveCount(0);
  await page.locator('app-collection-tile button').first().click();
  const dialog = await opened(page);
  const surface = dialog.locator('.mat-mdc-dialog-surface');
  expect(Math.round((await surface.boundingBox())!.y)).toBe(12); // no notice: the sheet's usual 12 px strip
  await dialog.getByRole('button', { name: 'Hide from friends' }).click();
  await expect(notice).toContainText('Hidden from friends.');
  await page.waitForTimeout(400); // the notice's enter animation
  const n = (await notice.boundingBox())!;
  await expect.poll(async () => (await surface.boundingBox())!.y).toBeGreaterThanOrEqual(n.y + n.height);
  expect(await controlsUnder(page, n)).toEqual([]);
});
