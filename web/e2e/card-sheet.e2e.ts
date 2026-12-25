/**
 * H-699 (Brief H-698, RJ 2026-11-28): the card dialogs on phones are a bottom sheet; the system Back closes it and
 * stays on the page; a swipe down on its head closes it. Real-browser checks named by the brief's acceptance check
 * numbers (AC n). Test data and the sign-in gate: fixtures.ts.
 */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ extraDecks: 2 });
});

const PHONE = { width: 375, height: 812 };
const sheet = (page: Page) => page.locator('.cdk-overlay-pane.card-sheet-panel');
const anyDialog = (page: Page) => page.locator('mat-dialog-container');
const historyLength = (page: Page) => page.evaluate(() => history.length);

/** Starts on /decks and goes to `path` by a router navigation, so Back from `path` has an app page to return to. */
async function start(page: Page, path: string, size = PHONE): Promise<void> {
  await page.setViewportSize(size);
  await seedStorage(page, seed);
  await page.goto('/decks');
  await expect(page.locator('app-deck-tile').first()).toBeVisible();
  // The app nav link (header or tab bar): a router navigation, without Playwright scrolling anything.
  await page.locator(`a[href="${path}"]:visible`).first().dispatchEvent('click');
  await page.waitForURL((u) => u.pathname === path.split('?')[0]);
  // These tests measure the sheet's own geometry and drags. The unreachable sync raises "Couldn't sync." at an
  // unpredictable moment, and since SYNC-161 (c) / H-936 an open sheet moves below a notice, so notices are hidden
  // here (a hidden notice has no box, so nothing moves); notice-dialog.e2e.ts covers the sheet with a notice.
  await page.addStyleTag({ content: 'mat-snack-bar-container { display: none !important; }' });
}

async function openCollectionCard(page: Page, nth = 4): Promise<string> {
  const tile = page.locator('[data-entry]').nth(nth);
  const id = (await tile.getAttribute('data-entry'))!;
  await tile.click();
  await expect(sheet(page)).toBeVisible();
  await slideInDone(page);
  return id;
}

/**
 * H-817: waits for the slide-in to be over instead of a fixed 350 ms. The pane is visible on its first frame, but the
 * CSS animation can start late when the main thread is busy (shown: the pane measured 13 to 812 px from the top at
 * 350 ms). Done = no running animation on the pane and its top unchanged over three frames.
 */
async function slideInDone(page: Page): Promise<void> {
  await expect
    .poll(async () =>
      sheet(page).evaluate(async (el) => {
        if (el.getAnimations().length > 0) return false;
        const tops: number[] = [];
        for (let i = 0; i < 3; i++) {
          await new Promise((r) => requestAnimationFrame(() => r(null)));
          tops.push(el.getBoundingClientRect().top);
        }
        return tops.every((t) => t === tops[0]);
      }),
    )
    .toBe(true);
}

/** Drags the sheet head down by `dy` px with the mouse (pointer events), over `ms` milliseconds. */
async function dragHead(page: Page, selector: string, dy: number, steps: number): Promise<void> {
  const box = (await page.locator(selector).boundingBox())!;
  const x = box.x + box.width / 3;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x, y + (dy * i) / steps);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
}

test.beforeEach(async ({ context }) => {
  await blockFirebase(context);
});

test('AC 1 / AC 2 / AC 3 / AC 7 / AC 16: Collection on a phone opens a bottom sheet with a handle, title and Close only', async ({ page }) => {
  await start(page, '/collection');
  await openCollectionCard(page);
  const m = await page.evaluate(() => {
    const pane = document.querySelector('.card-sheet-panel')!.getBoundingClientRect();
    const surface = getComputedStyle(document.querySelector('.card-sheet-panel .mat-mdc-dialog-surface')!);
    const handle = document.querySelector('app-card-dialog .sheet-handle')!;
    const h = handle.getBoundingClientRect();
    const head = document.querySelector('app-card-dialog .head')!;
    const lead = getComputedStyle(document.querySelector('app-card-dialog .printing')!);
    const h3 = document.querySelector('app-card-dialog h3');
    return {
      top: Math.round(pane.top),
      bottom: Math.round(pane.bottom),
      radius: surface.borderRadius,
      handle: [Math.round(h.top - pane.top), h.width, h.height, handle.getAttribute('aria-hidden')],
      // COLL-136 (d) (H-1471): Previous / Next are in the head's DOM but hidden on phones (the step bar has them).
      headButtons: Array.from(head.querySelectorAll('button')).filter((b) => b.checkVisibility()).map((b) => b.getAttribute('aria-label')),
      headHeight: head.getBoundingClientRect().height,
      lead: [lead.fontSize, lead.fontWeight],
      h3: h3 ? [getComputedStyle(h3).fontSize, getComputedStyle(h3).fontWeight] : null,
      art: Math.round(document.querySelector('app-card-dialog .art-frame')!.getBoundingClientRect().width),
      active: document.activeElement?.tagName,
      overscroll: getComputedStyle(document.querySelector('app-card-dialog .sheet-body')!).overscrollBehaviorY,
    };
  });
  expect(m.top).toBe(12); // no top inset in the test browser: the 12 px strip
  expect(m.bottom).toBe(PHONE.height);
  // Redesign B round 2 (option C roundness, kept in round 6): the sheet's top corners are --radius-xl, 20 px (was 8 px).
  expect(m.radius).toBe('20px 20px 0px 0px');
  expect(m.handle).toEqual([8, 36, 4, 'true']);
  expect(m.headButtons).toEqual(['Close']);
  expect(m.headHeight).toBeGreaterThanOrEqual(60);
  expect(m.lead).toEqual(['16px', '600']);
  expect(m.h3).toEqual(['14px', '600']);
  expect(m.art).toBe(225);
  expect(m.overscroll).toBe('contain'); // AC 18
  // AC 16: focus is on the dialog container (no ring on Close); one Tab reaches Close.
  expect(m.active).toBe('MAT-DIALOG-CONTAINER');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Close');
});

test('AC 4: the head stays put while the body scrolls, and its divider shows only when scrolled', async ({ page }) => {
  await start(page, '/collection');
  await openCollectionCard(page);
  const read = () =>
    page.evaluate(() => {
      const pane = document.querySelector('.card-sheet-panel')!.getBoundingClientRect();
      const head = document.querySelector('app-card-dialog .head')!;
      return { offset: Math.round(head.getBoundingClientRect().top - pane.top), divider: getComputedStyle(head, '::after').opacity };
    });
  expect(await read()).toEqual({ offset: 0, divider: '0' });
  await page.locator('app-card-dialog .sheet-body').evaluate((el) => el.scrollTo({ top: 99999 }));
  await page.waitForTimeout(250);
  expect(await read()).toEqual({ offset: 0, divider: '1' });
  await page.locator('app-card-dialog .sheet-body').evaluate((el) => el.scrollTo({ top: 0 }));
  await page.waitForTimeout(250);
  expect((await read()).divider).toBe('0');
});

test('AC 12 / AC 15: Back closes the sheet, the URL and the page scroll stay, focus returns to the tile', async ({ page }) => {
  await start(page, '/collection');
  // H-796: the skeleton page (R-06, H-788) is too short to scroll to 1500; scroll once the cards are there.
  await expect(page.locator('[data-entry]').first()).toBeVisible();
  await page.evaluate(() => scrollTo({ top: 1500, behavior: 'instant' }));
  await page.waitForTimeout(300);
  const url = page.url();
  const y = await page.evaluate(() => scrollY);
  expect(y).toBe(1500);
  const length = await historyLength(page);
  // The tile under the middle of the viewport, so the click scrolls nothing.
  const id = await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('[data-entry]')?.getAttribute('data-entry'));
  expect(id).toBeTruthy();
  await page.mouse.click(PHONE.width / 2, PHONE.height / 2);
  await expect(sheet(page)).toBeVisible();
  await page.waitForTimeout(350);
  expect(await historyLength(page)).toBe(length + 1);
  await page.goBack();
  await expect(anyDialog(page)).toHaveCount(0);
  expect(page.url()).toBe(url);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  expect(await page.evaluate(() => document.activeElement?.getAttribute('data-entry'))).toBe(id);
  // The entry is used up: the next Back leaves the page.
  await page.goBack();
  await page.waitForURL(/\/decks$/);
});

for (const how of ['Close', 'Escape', 'backdrop', 'swipe'] as const) {
  test(`AC 13 / AC 15: closed by ${how}, then one Back goes to the previous page`, async ({ page }) => {
    await start(page, '/collection');
    const length = await historyLength(page);
    const id = await openCollectionCard(page);
    if (how === 'Close') await page.locator('app-card-dialog .close-button').click();
    else if (how === 'Escape') await page.keyboard.press('Escape');
    else if (how === 'backdrop') await page.mouse.click(PHONE.width / 2, 4);
    else await dragHead(page, 'app-card-dialog .head', 220, 8);
    await expect(anyDialog(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-entry'))).toBe(id);
    await expect.poll(() => historyLength(page)).toBe(length + 1); // the entry stays in the list but is not current
    await page.waitForTimeout(100);
    expect(new URL(page.url()).pathname).toBe('/collection');
    await page.goBack();
    await page.waitForURL(/\/decks$/);
  });
}

test('AC 11: a short slow drag snaps back; a quick flick closes; a drag in the body never closes', async ({ page }) => {
  await start(page, '/collection');
  await openCollectionCard(page);
  await dragHead(page, 'app-card-dialog .head', 60, 10);
  await page.waitForTimeout(400);
  await expect(sheet(page)).toBeVisible();
  expect(await sheet(page).evaluate((el) => getComputedStyle(el).transform)).toBe('none');

  // A drag in the body: scrolls it (or nothing), never closes.
  await dragHead(page, 'app-card-dialog .sheet-body', 250, 8);
  await page.waitForTimeout(400);
  await expect(sheet(page)).toBeVisible();

  // A quick flick (short distance, fast).
  await dragHead(page, 'app-card-dialog .head', 70, 2);
  await expect(anyDialog(page)).toHaveCount(0);
});

test('AC 9 / AC 3: deck dialog step bar: Previous / Next at the bottom, stepping adds no history and resets the body', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await seedStorage(page, seed);
  await page.goto(`/decks/${OPEN_DECK_ID}`);
  await page.locator('[data-card]').nth(2).click();
  await expect(sheet(page)).toBeVisible();
  await slideInDone(page); // H-1550: the sheet also opens from 98 % size, so a 44 px button measures 43.1 to 43.99 px until then
  const length = await historyLength(page);
  const visibleHead = await page
    .locator('app-deck-card-dialog .head button:visible')
    .evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')));
  expect(visibleHead).toEqual(['Close']);
  const bar = page.locator('app-deck-card-dialog .step-bar');
  const next = bar.getByRole('button', { name: 'Next card' });
  const prev = bar.getByRole('button', { name: 'Previous card' });
  for (const b of [prev, next]) {
    const box = (await b.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(96);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  const barBox = (await bar.boundingBox())!;
  expect(Math.round(barBox.y + barBox.height)).toBe(PHONE.height);
  const title = page.locator('app-deck-card-dialog h2');
  const before = await title.innerText();
  await page.locator('app-deck-card-dialog .sheet-body').evaluate((el) => el.scrollTo({ top: 300 }));
  const paneTop = (await sheet(page).boundingBox())!.y;
  await next.click();
  await expect(title).not.toHaveText(before);
  expect(await page.locator('app-deck-card-dialog .sheet-body').evaluate((el) => el.scrollTop)).toBe(0);
  expect((await sheet(page).boundingBox())!.y).toBe(paneTop);
  await next.click();
  await prev.click();
  expect(await historyLength(page)).toBe(length);
});

test('AC 14 (RJ 2026-11-28): a deck row in the sheet opens that deck; Back reopens the sheet on the first deck, Back closes it, Back leaves', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await seedStorage(page, seed);
  await page.goto('/decks');
  await expect(page.locator('app-deck-tile').first()).toBeVisible();
  await page.locator(`a.deck-tile[href="/decks/${OPEN_DECK_ID}"]`).click();
  await page.waitForURL(new RegExp(`/decks/${OPEN_DECK_ID}$`));
  await page.locator('[data-card]').nth(2).click();
  await expect(sheet(page)).toBeVisible();
  const other = page.locator('app-deck-card-dialog a[href^="/decks/"]').first();
  const href = (await other.getAttribute('href'))!;
  await other.click();
  await page.waitForURL((u) => u.pathname === href);
  await expect(anyDialog(page)).toHaveCount(0);
  await page.goBack();
  await page.waitForURL(new RegExp(`/decks/${OPEN_DECK_ID}$`));
  await expect(sheet(page)).toBeVisible(); // the dialog is part of the history stack
  await page.goBack();
  await expect(anyDialog(page)).toHaveCount(0);
  expect(page.url()).toMatch(new RegExp(`/decks/${OPEN_DECK_ID}$`));
  await page.goBack();
  await page.waitForURL(/\/decks$/);
});

test('AC 20 / S7: at 1440 the Collection dialog is the centred dialog as before (Previous / Next in the head); Back closes it too', async ({ page }) => {
  await start(page, '/collection', { width: 1440, height: 900 });
  const length = await historyLength(page);
  await page.locator('[data-entry]').nth(4).click();
  const pane = page.locator('.cdk-overlay-pane.card-dialog-panel');
  await expect(pane).toBeVisible();
  await expect(sheet(page)).toHaveCount(0);
  // The pane shows a frame before the dialog's content renders, so the head buttons are polled for.
  const head = page.locator('app-card-dialog .head button:visible');
  await expect.poll(() => head.evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')))).toEqual(['Previous card', 'Next card', 'Close']);
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Close');
  const box = (await pane.boundingBox())!;
  // Centred in the viewport minus the page scrollbar. Redesign B (round 1 "thin and quiet" scrollbars, checked in round 7):
  // the scrollbar is 10 px, not 15, so the overlay is 1430 px and the centre 715, not 712.5; read from the overlay.
  const room = await pane.evaluate((p) => p.parentElement!.getBoundingClientRect().width);
  expect(Math.abs(box.x + box.width / 2 - room / 2)).toBeLessThanOrEqual(1);
  expect(room).toBeLessThan(1440);
  await page.goBack();
  await expect(anyDialog(page)).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/collection');
  expect(await historyLength(page)).toBe(length + 1);
});

test('AC 17: reduced motion: no slide on open or close, a short drag snaps back at once, dragging still follows', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, '/collection');
  await page.locator('[data-entry]').nth(4).click();
  await expect(sheet(page)).toBeVisible();
  expect(await sheet(page).evaluate((el) => parseFloat(getComputedStyle(el).animationDuration) * 1000)).toBeLessThan(1);
  // Dragging follows the finger (direct manipulation), then snaps back with no visible transition.
  const box = (await page.locator('app-card-dialog .head').boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 30);
  await page.mouse.down();
  // H-1750: at a set, slow pace. Sent without waits, the moves can be faster than SWIPE_CLOSE_VELOCITY (0.5 px per ms): a flick, which closes.
  for (let dy = 5; dy <= 50; dy += 5) {
    await page.mouse.move(box.x + 100, box.y + 30 + dy);
    await page.waitForTimeout(30);
  }
  expect(await sheet(page).evaluate((el) => el.style.transform)).toBe('translateY(50px)');
  await page.mouse.up();
  await page.waitForTimeout(30);
  expect(await sheet(page).evaluate((el) => getComputedStyle(el).transform)).toBe('none');
  const t0 = Date.now();
  await page.locator('app-card-dialog .close-button').click();
  await expect(anyDialog(page)).toHaveCount(0, { timeout: 500 });
  expect(Date.now() - t0).toBeLessThan(500);
});

test('S7 (RJ 2026-11-28, every width): at 768 the deck card dialog closes on Back and the deck page stays', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await seedStorage(page, seed);
  await page.goto('/decks');
  await expect(page.locator('app-deck-tile').first()).toBeVisible();
  await page.locator(`a.deck-tile[href="/decks/${OPEN_DECK_ID}"]`).click();
  await page.waitForURL(new RegExp(`/decks/${OPEN_DECK_ID}$`));
  await page.locator('[data-card]').nth(2).click();
  await expect(anyDialog(page)).toBeVisible();
  await expect(sheet(page)).toHaveCount(0);
  await page.locator('app-deck-card-dialog .head').getByRole('button', { name: 'Next card' }).click();
  await page.goBack();
  await expect(anyDialog(page)).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe(`/decks/${OPEN_DECK_ID}`);
  await page.goBack();
  await page.waitForURL(/\/decks$/);
});

test.describe('S6 swipe down from the body (RJ 2026-11-28), real touch', () => {
  test.use({ hasTouch: true, isMobile: true });

  /** A one-finger touch drag through Chromium's input pipeline (native scrolling included), `pause` before lifting. */
  async function touch(page: Page, x: number, ys: number[], stepMs = 16) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: ys[0] }] });
    let read: string | null = null;
    for (const y of ys.slice(1)) {
      if (Number.isNaN(y)) {
        read = await sheet(page).evaluate((el) => (el as HTMLElement).style.transform).catch(() => null);
        continue;
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
      await page.waitForTimeout(stepMs);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    return read;
  }
  const steps = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => Math.round(from + ((to - from) * i) / n));
  const bodyTop = (page: Page) => page.locator('app-card-dialog .sheet-body').evaluate((el) => el.scrollTop);

  test('(a) body at its top: a slow downward drag in the body follows the finger and closes the sheet', async ({ page }) => {
    await start(page, '/collection');
    await openCollectionCard(page);
    expect(await bodyTop(page)).toBe(0);
    const mid = await touch(page, 180, [...steps(300, 400, 10), NaN, ...steps(400, 560, 10)], 20);
    expect(mid).toMatch(/^translateY\((9\d|10\d)(\.\d+)?px\)$/); // about 100 px after 100 px of travel
    await expect(anyDialog(page)).toHaveCount(0);
  });

  test('(b) mid-scroll: the body scrolls to its top, then the same drag moves the sheet from there (no jump) and closes it', async ({ page }) => {
    await start(page, '/collection');
    await openCollectionCard(page);
    await page.locator('app-card-dialog .sheet-body').evaluate((el) => el.scrollTo({ top: 150 }));
    await page.waitForTimeout(100);
    const mid = await touch(page, 180, [...steps(250, 450, 20), NaN, ...steps(450, 650, 12)], 20);
    // 200 px of travel, 150 of them scrolled the body: the sheet sits about 50 px down, not 200.
    const px = Number(/translateY\(([\d.]+)px\)/.exec(mid ?? '')?.[1] ?? NaN);
    expect(px).toBeGreaterThan(20);
    expect(px).toBeLessThan(90);
    await expect(anyDialog(page)).toHaveCount(0);
  });

  test('mid-scroll drag that ends before the top only scrolls the body; the sheet stays', async ({ page }) => {
    await start(page, '/collection');
    await openCollectionCard(page);
    await page.locator('app-card-dialog .sheet-body').evaluate((el) => el.scrollTo({ top: 99999 }));
    await page.waitForTimeout(100);
    const from = await bodyTop(page);
    expect(from).toBeGreaterThan(150);
    // Down by less than the scrolled distance, slowly (no fling), then hold before lifting.
    await touch(page, 180, [...steps(250, 250 + from - 80, 20), 250 + from - 80, 250 + from - 80], 40);
    await page.waitForTimeout(400);
    await expect(sheet(page)).toBeVisible();
    expect(await sheet(page).evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    const top = await bodyTop(page);
    expect(top).toBeGreaterThan(0);
    expect(top).toBeLessThan(from);
  });

  test('upward and sideways drags in the body never move the sheet; a tap on a row still works', async ({ page }) => {
    await start(page, '/collection');
    await openCollectionCard(page);
    // The setup drags hold still before lifting, so no fling is left running: Chromium can use the next tap to stop one
    // (no click). In H-755 the sideways drag was the one that lost taps.
    await touch(page, 180, [...steps(600, 300, 10), 300, 300], 40); // upward: scrolls
    await page.locator('app-card-dialog .sheet-body').evaluate((el) => el.scrollTo({ top: 0 }));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 60, y: 400 }] });
    for (const [x, y] of [[90, 405], [140, 410], [220, 420], [300, 430], [300, 430], [300, 430]]) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
      await page.waitForTimeout(40);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    await page.waitForTimeout(300);
    await expect(sheet(page)).toBeVisible();
    expect(await sheet(page).evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    // A tap on another printing switches the dialog to it (Collection rows switch in place).
    const row = page.locator('app-card-dialog .printings .link').first();
    const before = await page.locator('app-card-dialog .printing').innerText();
    await row.tap();
    await expect(page.locator('app-card-dialog .printing')).not.toHaveText(before);
    await expect(sheet(page)).toBeVisible();
  });
});
