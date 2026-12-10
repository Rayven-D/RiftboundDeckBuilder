/**
 * H-978 (SPEC-016 v0.2 WISH-021…028, ACs 21…27; Note H-977 ACs 1…10): the Add cards overlay in a real browser on the
 * Large test set (signed-in look, Firebase blocked). Desktop 1440 with a mouse: the overlay hides at rest and shows on
 * hover and on keyboard focus, the ×N badge always shows; Tab order, Enter and Space, focus after split and merge.
 * Phone 390 (touch, no hover; WISH-025 v0.2.4): hidden until a card is tapped, the first tap only reveals, halves ≥ 44 px, label contrast over a white card in both
 * themes, the focus ring, two taps on the "Add 1" label give ×2. Reduced motion: no fade. No console errors.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

let empty: Seed;
test.beforeAll(async () => {
  empty = await buildSeed();
});

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function openAdd(page: Page): Promise<Locator> {
  await seedStorage(page, empty);
  await page.goto('/wishlist');
  await page.getByRole('button', { name: 'Add cards' }).first().click();
  const dlg = page.getByRole('dialog', { name: 'Add cards' });
  await expect(dlg.locator('li.result').nth(1)).toBeVisible();
  await page.waitForTimeout(600); // the sheet / dialog finishes opening
  return dlg;
}

const opacity = (l: Locator) => l.evaluate((e) => Number(getComputedStyle(e).opacity));
const nameOf = (r: Locator) => r.locator('.name').innerText();

/** WCAG relative luminance contrast of the label colour over the half's scrim composited on pure white art. */
async function labelContrastOverWhite(half: Locator): Promise<number> {
  return half.evaluate((b) => {
    const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const [fr, fg, fb] = parse(getComputedStyle(b).color);
    const [sr, sg, sb, sa = 1] = parse(getComputedStyle(b).backgroundColor);
    const over = (s: number) => s * sa + 255 * (1 - sa);
    const lum = (r: number, g: number, bl: number) => {
      const ch = (v: number) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(bl);
    };
    const a = lum(fr, fg, fb);
    const bg = lum(over(sr), over(sg), over(sb));
    return (Math.max(a, bg) + 0.05) / (Math.min(a, bg) + 0.05);
  });
}

test.describe('desktop 1440, mouse', () => {
  test('SPEC-016 AC 21, AC 22 / WISH-021, 023, 024, 025 / Note H-977 AC 1, 2, 3, 5, 6, 10: hidden at rest, shown on hover and on Tab; Enter splits (focus kept), Space on Remove 1 merges (focus on Add 1); badge always shows', async ({
    page,
    context,
  }) => {
    await blockFirebase(context);
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    const dlg = await openAdd(page);
    // AC 21: no button below any card; every result has the overlay; the name stays under the art.
    const results = dlg.locator('li.result');
    const count = await results.count();
    expect(count).toBeGreaterThan(2);
    expect(await dlg.locator('li.result > button').count()).toBe(0);
    expect(await dlg.locator('li.result .overlay button.half--add').count()).toBe(count);
    expect(await dlg.locator('li.result .face + .name').count()).toBe(count);

    const first = results.nth(0);
    const second = results.nth(1);
    const name = await nameOf(first);
    const add = first.getByRole('button', { name: `Add 1 ${name} to wishlist`, exact: true });
    await page.mouse.move(5, 5);
    // At rest: hidden (opacity only, still in the tab order), no badge at 0, a single "Add 1".
    await expect.poll(() => opacity(first.locator('.overlay'))).toBe(0);
    await expect(first.locator('app-count-badge .badge')).toHaveCount(0);
    await expect(first.locator('button.half--remove')).toHaveCount(0);
    // Hover shows it.
    await first.locator('.face').hover();
    await expect.poll(() => opacity(first.locator('.overlay'))).toBe(1);
    await page.mouse.move(5, 5);
    await expect.poll(() => opacity(first.locator('.overlay'))).toBe(0);

    // Keyboard: Tab from the search field reaches the first card's Add 1 and reveals it.
    await dlg.getByRole('searchbox').focus();
    for (let i = 0; i < 40 && !(await add.evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(add).toBeFocused();
    await expect.poll(() => opacity(first.locator('.overlay'))).toBe(1);
    // The focus ring: 3 px white, inset.
    const ring = await add.evaluate((b) => ({ w: getComputedStyle(b).outlineWidth, c: getComputedStyle(b).outlineColor, s: getComputedStyle(b).outlineStyle }));
    expect(ring).toEqual({ w: '3px', c: 'rgb(255, 255, 255)', s: 'solid' });

    // Enter: ×1, split, focus stays on the same Add 1 (top half); status.
    await page.keyboard.press('Enter');
    await expect(first.locator('app-count-badge .badge')).toHaveText('×1');
    await expect(first).toHaveClass(/result--split/);
    await expect(add).toBeFocused();
    await expect(dlg.locator('.tap-status')).toHaveText(`${name}: 1 on your wishlist.`);
    const remove = first.getByRole('button', { name: `Remove 1 ${name} from wishlist`, exact: true });
    const [top, bottom] = [await add.boundingBox(), await remove.boundingBox()];
    expect(top!.y + top!.height).toBeLessThanOrEqual(bottom!.y + 0.5);
    // Note H-977 AC 10: the badge never covers a label.
    const badge = await first.locator('app-count-badge .badge').boundingBox();
    const inner = await add.locator('.label').evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const b = r.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    });
    const overlaps = badge!.x < inner.x + inner.w && inner.x < badge!.x + badge!.width && badge!.y < inner.y + inner.h && inner.y < badge!.y + badge!.height;
    expect(overlaps).toBe(false);

    // AC 6: Tab order is Add 1, then Remove 1, then the next card's Add 1.
    await page.keyboard.press('Tab');
    await expect(remove).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(second.locator('button.half--add')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(remove).toBeFocused();

    // Space on Remove 1 at ×1: badge gone, single Add 1, focus on that Add 1.
    await page.keyboard.press('Space');
    await expect(first.locator('button.half--remove')).toHaveCount(0);
    await expect(first.locator('app-count-badge .badge')).toHaveCount(0);
    await expect(add).toBeFocused();
    await expect(dlg.locator('.tap-status')).toHaveText(`${name} removed from your wishlist.`);

    // Space on Add 1 works too; then with the mouse away and focus elsewhere the badge still shows (×1), the controls don't.
    await page.keyboard.press('Space');
    await expect(first.locator('app-count-badge .badge')).toHaveText('×1');
    await dlg.getByRole('searchbox').focus();
    await page.mouse.move(5, 5);
    await expect.poll(() => opacity(first.locator('.overlay'))).toBe(0);
    await expect(first.locator('app-count-badge .badge')).toBeVisible();
    expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
  });

  test('SPEC-016 AC 23, AC 24 / WISH-024, 028: many cards and copies in one visit, saved on every tap; Close just closes and the page lists them', async ({
    page,
    context,
  }) => {
    await blockFirebase(context);
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    const dlg = await openAdd(page);
    const [a, b] = [dlg.locator('li.result').nth(0), dlg.locator('li.result').nth(1)];
    const [na, nb] = [await nameOf(a), await nameOf(b)];
    for (let i = 0; i < 3; i++) {
      await a.locator('.face').hover();
      await a.locator('button.half--add').click();
      await expect(a.locator('app-count-badge .badge')).toHaveText(`×${i + 1}`);
    }
    await b.locator('.face').hover();
    await b.locator('button.half--add').click();
    await expect(b.locator('app-count-badge .badge')).toHaveText('×1');
    await expect(dlg.getByRole('button', { name: /^Add \d+ cards?$/ })).toHaveCount(0);
    await dlg.getByRole('button', { name: 'Close' }).click();
    await expect(dlg).toBeHidden();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.locator('#wish-count')).toHaveText('2 cards · 4 copies wanted');
    const wants = await page.locator('app-wishlist-tile').evaluateAll((els) =>
      els.map((e) => [e.querySelector('.name')?.textContent?.trim(), e.querySelector('.want')?.textContent?.trim()]),
    );
    expect(wants).toEqual(expect.arrayContaining([[na, 'Want 3'], [nb, 'Want 1']]));
    expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
  });
});

test.describe('phone 390, touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  for (const scheme of ['light', 'dark'] as const) {
    test(`SPEC-016 AC 22, AC 27 / WISH-025, 085 / Note H-977 AC 2, 4, 7 (${scheme}): hidden until tapped (the first tap only reveals), halves ≥ 44 px, label ≥ 4.5:1 over white art, two label taps give ×2`, async ({
      page,
      context,
    }) => {
      await blockFirebase(context);
      const errors = watchErrors(page);
      await page.emulateMedia({ colorScheme: scheme });
      const dlg = await openAdd(page);
      expect(await page.evaluate(() => matchMedia('(hover: none)').matches)).toBe(true);
      const first = dlg.locator('li.result').nth(0);
      const name = await nameOf(first);
      // WISH-025 v0.2.4 / AC 31: hidden at rest; the first tap on the card reveals it and adds nothing.
      await expect.poll(() => opacity(first.locator('.overlay'))).toBe(0);
      const faceBox = (await first.locator('.face').boundingBox())!;
      await page.touchscreen.tap(faceBox.x + faceBox.width / 2, faceBox.y + faceBox.height / 4);
      await expect.poll(() => opacity(first.locator('.overlay'))).toBe(1);
      await expect(first.locator('app-count-badge .badge')).toHaveCount(0);
      const add = first.locator('button.half--add');
      expect(await labelContrastOverWhite(add)).toBeGreaterThanOrEqual(4.5);

      // Note H-977 AC 4: tap the "Add 1" label twice; the second tap (after the split) still adds.
      const label = add.locator('.label');
      const box1 = (await label.boundingBox())!;
      await page.touchscreen.tap(box1.x + box1.width / 2, box1.y + box1.height / 2);
      await expect(first.locator('app-count-badge .badge')).toHaveText('×1');
      await page.touchscreen.tap(box1.x + box1.width / 2, box1.y + box1.height / 2);
      await expect(first.locator('app-count-badge .badge')).toHaveText('×2');
      await expect(dlg.locator('.tap-status')).toHaveText(`${name}: 2 on your wishlist.`);

      // AC 27: names, and each half at least 44 px high (measured).
      const remove = first.locator('button.half--remove');
      await expect(add).toHaveAccessibleName(`Add 1 ${name} to wishlist`);
      await expect(remove).toHaveAccessibleName(`Remove 1 ${name} from wishlist`);
      for (const half of [add, remove]) {
        const b = (await half.boundingBox())!;
        expect(b.height).toBeGreaterThanOrEqual(44);
        expect(await labelContrastOverWhite(half)).toBeGreaterThanOrEqual(4.5);
      }
      // The focus ring is visible on both halves (keyboard focus).
      for (const half of [add, remove]) {
        await half.focus();
        await page.keyboard.press('Shift');
        const w = await half.evaluate((b) => (b.matches(':focus-visible') ? getComputedStyle(b).outlineWidth : 'none'));
        expect(w).toBe('3px');
      }
      await remove.tap();
      await expect(dlg.locator('.tap-status')).toHaveText(`${name}: 1 on your wishlist.`);
      await remove.tap();
      await expect(dlg.locator('.tap-status')).toHaveText(`${name} removed from your wishlist.`);
      await expect(first.locator('app-count-badge .badge')).toHaveCount(0);
      expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
    });
  }

  test('WISH-024 / SPEC-016 AC 30 (RJ "Put it on the middle right"): the ×N badge is vertically centred at the right edge, covers neither label, and both halves still take a tap under and beside it', async ({
    page,
    context,
  }) => {
    await blockFirebase(context);
    const errors = watchErrors(page);
    const dlg = await openAdd(page);
    const first = dlg.locator('li.result').nth(0);
    const name = await nameOf(first);
    const add = first.locator('button.half--add');
    const remove = first.locator('button.half--remove');
    await first.locator('.face').tap(); // WISH-025 v0.2.4: the first tap only reveals
    await add.tap();
    const badgeEl = first.locator('app-count-badge .badge');
    await expect(badgeEl).toHaveText('×1');
    await expect(remove).toBeVisible();
    await page.waitForTimeout(300); // the Remove 1 label fades in
    const face = (await first.locator('.face').boundingBox())!;
    const badge = (await badgeEl.boundingBox())!;
    // Middle right: centred on the art (±1 px), right edge 4 px in.
    expect(Math.abs(badge.y + badge.height / 2 - (face.y + face.height / 2))).toBeLessThanOrEqual(1);
    expect(Math.abs(face.x + face.width - (badge.x + badge.width) - 4)).toBeLessThanOrEqual(1);
    // It never covers a label ("Add 1" or "Remove 1").
    for (const half of [add, remove]) {
      const inner = await half.locator('.label').evaluate((el) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        const b = r.getBoundingClientRect();
        return { x: b.x, y: b.y, w: b.width, h: b.height };
      });
      const overlaps = badge.x < inner.x + inner.w && inner.x < badge.x + badge.width && badge.y < inner.y + inner.h && inner.y < badge.y + badge.height;
      expect(overlaps).toBe(false);
    }
    // It never takes a tap: a tap on its upper half lands on "Add 1", on its lower half on "Remove 1".
    expect(await badgeEl.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
    const cx = badge.x + badge.width / 2;
    await page.touchscreen.tap(cx, badge.y + 3);
    await expect(badgeEl).toHaveText('×2');
    await page.touchscreen.tap(cx, badge.y + badge.height - 3);
    await expect(badgeEl).toHaveText('×1');
    await expect(dlg.locator('.tap-status')).toHaveText(`${name}: 1 on your wishlist.`);
    expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
  });

  test('WISH-025 v0.2.4 / SPEC-016 AC 31 (RJ "On the phone, it only shows the overlay when that card is in focus (the user taps the card). It goes away once focus is lost"): one card at a time, another card moves it, a tap outside the cards hides it, the count stays at rest', async ({
    page,
    context,
  }) => {
    await blockFirebase(context);
    const errors = watchErrors(page);
    const dlg = await openAdd(page);
    const [first, second] = [dlg.locator('li.result').nth(0), dlg.locator('li.result').nth(1)];
    const shownCount = () => dlg.locator('li.result .overlay').evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity === '1').length);
    await expect.poll(shownCount).toBe(0);
    // Reveal, add 1, then tap the second card: the overlay moves, nothing is added there, the first card's ×1 stays.
    await first.locator('.face').tap();
    await first.locator('button.half--add').tap();
    await expect(first.locator('app-count-badge .badge')).toHaveText('×1');
    await second.locator('.face').tap();
    await expect.poll(() => opacity(second.locator('.overlay'))).toBe(1);
    await expect.poll(() => opacity(first.locator('.overlay'))).toBe(0);
    await expect(second.locator('app-count-badge .badge')).toHaveCount(0);
    await expect(first.locator('app-count-badge .badge')).toBeVisible();
    // A tap outside the cards (the count line) hides it.
    await dlg.locator('#wish-add-count').tap();
    await expect.poll(shownCount).toBe(0);
    await expect(first.locator('app-count-badge .badge')).toHaveText('×1');
    // A touch scroll that starts on a card reveals nothing (a scroll is no tap).
    const box = (await second.locator('.face').boundingBox())!;
    const before = await dlg.locator('.sheet-body').evaluate((e) => e.scrollTop);
    const cdp = await context.newCDPSession(page);
    const [x, y0] = [box.x + box.width / 2, box.y + box.height / 2];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
    for (let d = 10; d <= 200; d += 10) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - d }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => dlg.locator('.sheet-body').evaluate((e) => e.scrollTop)).toBeGreaterThan(before);
    await page.waitForTimeout(300);
    expect(await shownCount()).toBe(0);
    expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
  });
});

test('Note H-977 AC 9 / WISH-085 / H-982 / SYNC-161 (c): reduced motion: no fade or transition on reveal, split or merge; the dialog holds still with a notice showing', async ({ page, context }) => {
  await blockFirebase(context);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  const dlg = await openAdd(page);
  const first = dlg.locator('li.result').nth(0);
  // Mouse: the hover reveal (H-982 fixed the dialog jumping under reduced motion while a notice shows, which kept
  // hover() from settling).
  await first.locator('.face').hover();
  await first.locator('button.half--add').click();
  await expect(first.locator('button.half--remove')).toHaveCount(1);
  // H-982 / SYNC-161 (c): with the notice of that tap showing, the dialog holds still (a result's box is the same over
  // 2 s) and a hover on another result settles.
  const second = dlg.locator('li.result').nth(1);
  const boxAt = async () => (await second.boundingBox())!.y;
  const y0 = await boxAt();
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(250);
    expect(await boxAt()).toBe(y0);
  }
  await second.locator('.face').hover({ timeout: 5000 });
  const motion = await first.evaluate((li) => {
    const ms = (v: string) => Math.max(...v.split(',').map((t) => parseFloat(t) * (t.trim().endsWith('ms') ? 1 : 1000)));
    const s = (sel: string) => getComputedStyle(li.querySelector(sel)!);
    return {
      overlay: ms(s('.overlay').transitionDuration),
      add: ms(s('.half--add').transitionDuration),
      label: s('.half--remove .label').animationName === 'none' ? 0 : ms(s('.half--remove .label').animationDuration),
    };
  });
  expect(motion.overlay).toBeLessThanOrEqual(0.01);
  expect(motion.add).toBeLessThanOrEqual(0.01);
  expect(motion.label).toBeLessThanOrEqual(0.01);
});
