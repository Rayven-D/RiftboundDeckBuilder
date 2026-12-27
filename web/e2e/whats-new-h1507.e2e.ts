/**
 * H-1507 (SPEC-012 v0.3.0 section H, ACs 14 to 23): the What's new dialog in a real browser at 1440 and 390 wide.
 *
 * The session is a seeded sync log (signed in, first sync done) with Firebase blocked, so the session restore cannot
 * run and the dialog decides from the cached `lastSeenRelease` (LOG-084 (b): "if that read fails or the device is
 * offline, the cached value is used"); a dismissal is recorded in the sync log and stays pending (LOG-089). The cloud
 * side (the create, the one `update()`) is in the unit tests and `e2e/whats-new-h1507.emu.ts`.
 *
 * Data: the bundled `changelog.json`; the accounts are one or more releases behind its newest dated one, whichever that
 * is, with features or without (their own tests: `whats-new-h1980.e2e.ts`). The spec's exact data (0.0.7
 * `Price lists`) is in the unit tests (`whats-new-prompt.spec.ts`).
 *
 * Screenshots for the brain (both themes, 1440 and 390): set WHATS_NEW_SHOTS=1.
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { standInPictures } from './card-pictures';
import { CHANGELOG, SEEN_RELEASE, STATIC_PAGE, blockFirebase, dismissNotice } from './fixtures';
import { touchHold } from './notice-swipe';

const SHOTS = resolve(__dirname, '../../brain/04-UI/screenshots/whats-new-2026-12-14');
const shots = !!process.env['WHATS_NEW_SHOTS'];

interface Entry { version: string; date: string | null; title: string }
const DATED = (CHANGELOG as Entry[]).filter((e) => e.date !== null);
const NEWEST = DATED[0];
const vNum = (v: string) => Number(v.split('.')[2]);
const older = (n: number) => `0.0.${vNum(NEWEST.version) - n}`;

async function seed(page: Page, lastSeen: string | null | undefined, theme: 'light' | 'dark' = 'dark'): Promise<void> {
  const backend = new MemoryBackend();
  const now = Date.now();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({
    ...emptySyncLog(),
    uid: 'e2e-whats-new-user',
    sessionExpected: true,
    lastFullSyncAt: now,
    lastSyncAt: now,
    ...(lastSeen === undefined ? {} : { lastSeenRelease: lastSeen }),
  });
  await page.goto(STATIC_PAGE);
  await page.evaluate(
    ({ entries, theme }) => {
      localStorage.clear();
      for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
      localStorage.setItem('device-theme', theme);
    },
    { entries: Object.fromEntries(backend.data), theme },
  );
}

const dialog = (page: Page) => page.getByRole('dialog', { name: "What's new" });
const ok = (page: Page) => dialog(page).getByRole('button', { name: 'Oh, cool!' });

async function storedSeen(page: Page): Promise<{ value: string | null; pending: boolean }> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    const log = raw ? JSON.parse(raw) : {};
    return { value: log.lastSeenRelease ?? null, pending: !!log.lastSeenReleasePending };
  }, STORAGE_KEYS.syncLog);
}

async function opened(page: Page, path = '/decks'): Promise<void> {
  await page.goto(path);
  await expect(dialog(page)).toBeVisible();
  await expect(ok(page)).toBeFocused();
}

/** The slide or fade has ended: two reads of the pane's box 150 ms apart are equal. */
async function settled(page: Page): Promise<void> {
  const box = async () => JSON.stringify(await page.locator('.cdk-overlay-pane:has(mat-dialog-container)').last().boundingBox());
  let last = await box();
  await expect
    .poll(async () => {
      await page.waitForTimeout(150);
      const now = await box();
      const same = now === last;
      last = now;
      return same;
    })
    .toBe(true);
}

async function noDialogFor(page: Page, ms = 1500): Promise<void> {
  await page.waitForTimeout(ms);
  await expect(dialog(page)).toHaveCount(0);
}

/** SPEC-012 AC 24: signed in with an older release, /changelog opens the dialog over the page, the page is unchanged. */
async function ac24(page: Page, tap: boolean): Promise<void> {
  const pageTitles = () => page.locator('app-changelog-page ol[app-changelog-entries] h2.entry-title').allTextContents();
  const fileTitles = (CHANGELOG as Entry[]).map((e) => e.title);
  await seed(page, older(1));
  await opened(page, '/changelog');
  // The dialog is over the page: the page's heading and all its entries (including the undated one) are in the document.
  await expect(page.locator('app-changelog-page h1')).toHaveText("What's new");
  expect(await pageTitles()).toEqual(fileTitles);
  await expect(dialog(page).getByRole('heading', { level: 3 })).toHaveText([NEWEST.title]);
  expect(new URL(page.url()).pathname).toBe('/changelog');
  // H-1583: being on the page records nothing (LOG-093); only closing the dialog does.
  expect(await storedSeen(page)).toEqual({ value: older(1), pending: false });
  if (tap) await ok(page).tap();
  else await ok(page).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/changelog');
  expect(await pageTitles()).toEqual(fileTitles);
  await expect.poll(() => storedSeen(page)).toEqual({ value: NEWEST.version, pending: true });
  await page.reload();
  await expect(page.locator('app-changelog-page h1')).toBeVisible();
  await noDialogFor(page);
}

test.beforeAll(() => {
  if (shots) mkdirSync(SHOTS, { recursive: true });
});

test.beforeEach(async ({ context }) => {
  await blockFirebase(context);
  await standInPictures(context);
});

test.describe('1440 wide', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("AC 14 / LOG-080 older release: one role=dialog named What's new, one entry (h3, date in <time>, bullets), no version, no undated entry, one button Oh, cool! with focus", async ({ page }) => {
    await seed(page, older(1));
    await opened(page);
    const d = dialog(page);
    await expect(d).toHaveAttribute('role', 'dialog');
    await expect(d).toHaveAttribute('aria-modal', 'true');
    await expect(d.getByRole('heading', { level: 2 })).toHaveText("What's new");
    await expect(d.getByRole('heading', { level: 3 })).toHaveText([NEWEST.title]);
    await expect(d.locator('time')).toHaveAttribute('datetime', NEWEST.date!);
    await expect(d.locator('ul > li').first()).toBeVisible();
    await expect(d).not.toContainText(/0\.0\.\d/);
    await expect(d).not.toContainText('Coming soon');
    await expect(d.getByRole('button')).toHaveCount(1);
    await expect(d.getByRole('link')).toHaveCount(0);
  });


  test("LOG-087 one filled button reading exactly Oh, cool!: no Cancel, no second button, no close icon; it closes the dialog", async ({ page }) => {
    await seed(page, older(1));
    await opened(page);
    const d = dialog(page);
    await expect(d.getByRole('button')).toHaveCount(1);
    await expect(d.getByRole('button')).toHaveText('Oh, cool!');
    await expect(d.getByRole('button', { name: /cancel|close|✕|×/i })).toHaveCount(0);
    await expect(d.locator('.mat-mdc-dialog-actions button')).toHaveCount(1);
    await expect(ok(page)).toHaveClass(/mat-mdc-unelevated-button/); // matButton="filled"
    await ok(page).click();
    await expect(d).toHaveCount(0);
  });

  test('AC 24 / LOG-093 /changelog at 1440: the dialog opens over the page, the page entries are unchanged, and Oh, cool! closes it and records the release', async ({ page }) => {
    await ac24(page, false);
  });

  test('AC 15 same release: no dialog', async ({ page }) => {
    await seed(page, NEWEST.version);
    await page.goto('/decks');
    await noDialogFor(page);
    expect(await storedSeen(page)).toEqual({ value: NEWEST.version, pending: false });
  });

  test('AC 15 a newer release stored (another device runs a newer build): no dialog and the value is kept', async ({ page }) => {
    await seed(page, '0.0.99');
    await page.goto('/decks');
    await noDialogFor(page);
    expect((await storedSeen(page)).value).toBe('0.0.99');
  });

  test('AC 17 / LOG-093 / LOG-082 signed out with empty storage: no dialog on /, /tournaments or /changelog, no storage key added, no Firebase request', async ({ page }) => {
    const firebase: string[] = [];
    page.on('request', (r) => {
      if (/firebase|googleapis|:9099|:8080/.test(r.url())) firebase.push(r.url());
    });
    await page.goto(STATIC_PAGE);
    await page.evaluate(() => localStorage.clear());
    for (const path of ['/', '/tournaments', '/changelog']) {
      await page.goto(path);
      await noDialogFor(page, 800);
    }
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys.filter((k) => /seen|whats|release/i.test(k))).toEqual([]);
    expect(keys.filter((k) => k.startsWith('rift.syncLog'))).toEqual([]);
    expect(firebase).toEqual([]);
  });

  for (const [way, close] of [
    ['(i) Oh, cool!', (page: Page) => ok(page).click()],
    ['(ii) Escape', (page: Page) => page.keyboard.press('Escape')],
    ['(iii) a backdrop click', (page: Page) => page.mouse.click(20, 450)],
  ] as const) {
    test(`AC 18 / LOG-088 ${way} closes it, records the release (pending for the next push) and a reload opens no dialog`, async ({ page }) => {
      await seed(page, older(1));
      await opened(page);
      await close(page);
      await expect(dialog(page)).toHaveCount(0);
      await expect.poll(() => storedSeen(page)).toEqual({ value: NEWEST.version, pending: true });
      await page.reload();
      await noDialogFor(page);
    });
  }

  test("AC 18 (iv) / LOG-088 the browser's Back closes it, the URL stays /decks, and one more Back leaves the page", async ({ page }) => {
    await seed(page, older(1));
    await opened(page);
    await page.goBack();
    await expect(dialog(page)).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe('/decks');
    await expect.poll(async () => (await storedSeen(page)).value).toBe(NEWEST.version);
    await page.goBack();
    await expect.poll(() => new URL(page.url()).pathname).toBe(STATIC_PAGE);
  });

  test('AC 19 three missed releases show together, newest first, nothing older', async ({ page }) => {
    await seed(page, older(3));
    await opened(page);
    await expect(dialog(page).getByRole('heading', { level: 3 })).toHaveText(DATED.slice(0, 3).map((e) => e.title));
  });

  test('AC 19 an account with no lastSeenRelease sees the newest dated release only', async ({ page }) => {
    await seed(page, undefined);
    await opened(page);
    await expect(dialog(page).getByRole('heading', { level: 3 })).toHaveText([NEWEST.title]);
  });

  test('AC 21 / LOG-090 1440 x 900 one entry: centred, 32rem wide, fits its content with no scroll bar (and no extra tab stop)', async ({ page }) => {
    await seed(page, older(1));
    await opened(page);
    await settled(page);
    const box = (await page.locator('.cdk-overlay-pane:has(mat-dialog-container)').boundingBox())!;
    expect(Math.round(box.width)).toBe(512);
    // Centred in the overlay (the window keeps its scrollbar gutter beside it, H-095).
    const wrapper = (await page.locator('.cdk-global-overlay-wrapper:has(mat-dialog-container)').boundingBox())!;
    expect(Math.abs(box.x + box.width / 2 - (wrapper.x + wrapper.width / 2))).toBeLessThanOrEqual(1);
    const region = dialog(page).locator('.mat-mdc-dialog-content');
    expect(await region.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    await expect(region).not.toHaveAttribute('tabindex', /.*/);
    for (const theme of ['dark', 'light'] as const) {
      if (!shots) break;
      await seed(page, older(1), theme);
      await opened(page);
      await settled(page);
      await page.screenshot({ path: resolve(SHOTS, `whats-new-1440-one-${theme}.png`) });
    }
  });
});

test.describe('1440 x 800', () => {
  test.use({ viewport: { width: 1440, height: 800 } });

  test('AC 21 / LOG-090 / LOG-092 (d) an entry list taller than the cap: title and Oh, cool! stay visible, the content scrolls, and the keyboard reaches and scrolls it', async ({ page }) => {
    await seed(page, older(5));
    await opened(page);
    await settled(page);
    const pane = (await page.locator('.cdk-overlay-pane:has(mat-dialog-container)').boundingBox())!;
    expect(Math.round(pane.width)).toBe(512);
    expect(pane.height).toBeLessThanOrEqual(800 - 64 + 1); // the shared cap, calc(100svh - 4rem)
    const surface = (await page.locator('.mat-mdc-dialog-surface').last().boundingBox())!;
    expect(surface.y).toBeGreaterThanOrEqual(0);
    expect(surface.y + surface.height).toBeLessThanOrEqual(800);
    const d = dialog(page);
    await expect(d.getByRole('heading', { level: 2 })).toBeInViewport();
    await expect(ok(page)).toBeInViewport();
    const region = d.getByRole('region', { name: "What's new entries" });
    await expect(region).toHaveAttribute('tabindex', '0');
    expect(await region.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    // LOG-092 (d): Tab moves between the region, the feature rows (if any entry has them) and the button only.
    const rows = await d.locator('summary').all();
    await page.keyboard.press('Tab');
    await expect(region).toBeFocused();
    for (const row of [...rows, ok(page)]) {
      await page.keyboard.press('Tab');
      await expect(row).toBeFocused();
    }
    for (const row of [...rows.reverse(), region]) {
      await page.keyboard.press('Shift+Tab');
      await expect(row).toBeFocused();
    }
    // Moving over the rows may have scrolled the region: start the scroll keys from its top.
    await region.evaluate((el) => el.scrollTo({ top: 0 }));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await page.keyboard.press('End');
    await expect
      .poll(() => region.evaluate((el) => Math.abs(el.scrollHeight - el.clientHeight - el.scrollTop) <= 1))
      .toBe(true);
    await expect(ok(page)).toBeInViewport();
    for (const theme of ['dark', 'light'] as const) {
      if (!shots) break;
      await seed(page, older(5), theme);
      await opened(page);
      await settled(page);
      await page.screenshot({ path: resolve(SHOTS, `whats-new-1440-scroll-${theme}.png`) });
    }
  });

  test('AC 23 dismissed once: moving between pages does not open it again', async ({ page }) => {
    await seed(page, older(1));
    await opened(page);
    await ok(page).click();
    await expect(dialog(page)).toHaveCount(0);
    for (const name of ['Collection', 'Wishlist', 'Decks']) {
      await page.getByRole('navigation').getByRole('link', { name, exact: true }).first().click();
      await noDialogFor(page, 600);
    }
  });
});

test.describe('390 wide', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('AC 20 / LOG-091 phone: the bottom sheet with the handle; Oh, cool! is last, full width of the action bar, at least 44 px, stays in view while the entries scroll; no taller than the cap', async ({ page }) => {
    await seed(page, older(3));
    await opened(page);
    await settled(page);
    const pane = page.locator('.cdk-overlay-pane:has(mat-dialog-container)');
    await expect(pane).toHaveClass(/dialog-sheet-panel/);
    await expect(pane.locator('.dialog-sheet-handle')).toHaveCount(1);
    const m = await pane.evaluate((p) => {
      const r = (el: Element) => el.getBoundingClientRect();
      const actions = p.querySelector<HTMLElement>('.mat-mdc-dialog-actions')!;
      const content = p.querySelector<HTMLElement>('.mat-mdc-dialog-content')!;
      const button = p.querySelector<HTMLElement>('.whats-new-ok')!;
      const cs = getComputedStyle(actions);
      const ccs = getComputedStyle(content);
      const surface = p.querySelector<HTMLElement>('.mat-mdc-dialog-surface')!;
      const focusables = [...surface.querySelectorAll<HTMLElement>('button, a, [tabindex]')];
      return {
        pane: { top: r(p).top, bottom: r(p).bottom, height: r(p).height },
        button: { left: r(button).left, right: r(button).right, width: r(button).width, height: r(button).height, bottom: r(button).bottom },
        actionsInner: r(actions).width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
        actionsLeft: r(actions).left + parseFloat(cs.paddingLeft),
        contentInner: r(content).width - parseFloat(ccs.paddingLeft) - parseFloat(ccs.paddingRight),
        actionsBottom: r(actions).bottom,
        surfaceBottom: r(surface).bottom,
        lastControl: focusables[focusables.length - 1] === button,
        scrolls: content.scrollHeight > content.clientHeight,
      };
    });
    expect(Math.abs(m.button.width - m.actionsInner)).toBeLessThanOrEqual(1);
    expect(Math.abs(m.button.width - m.contentInner)).toBeLessThanOrEqual(1);
    expect(Math.abs(m.button.left - m.actionsLeft)).toBeLessThanOrEqual(1);
    expect(m.button.height).toBeGreaterThanOrEqual(44);
    expect(m.lastControl).toBe(true);
    expect(Math.abs(m.pane.bottom - 844)).toBeLessThanOrEqual(1); // at the very bottom of the screen
    expect(m.pane.height).toBeLessThanOrEqual(844 - 12 + 1); // the shared --sheet-height cap
    expect(m.scrolls).toBe(true); // three entries are taller than the space left
    const region = dialog(page).getByRole('region', { name: "What's new entries" });
    await region.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
    await expect(ok(page)).toBeInViewport({ ratio: 1 });
    await region.evaluate((el) => el.scrollTo({ top: 0 }));
    await expect(ok(page)).toBeInViewport({ ratio: 1 });
    for (const theme of ['dark', 'light'] as const) {
      if (!shots) break;
      await seed(page, older(3), theme);
      await opened(page);
      await settled(page);
      await page.screenshot({ path: resolve(SHOTS, `whats-new-390-${theme}.png`) });
      await seed(page, older(1), theme);
      await opened(page);
      await settled(page);
      await page.screenshot({ path: resolve(SHOTS, `whats-new-390-one-${theme}.png`) });
    }
  });

  test('AC 24 / LOG-093 /changelog at 390: the dialog opens over the page, the page entries are unchanged, and Oh, cool! closes it and records the release', async ({ page }) => {
    await ac24(page, true);
  });

  test('AC 18 (v) / LOG-088 at 390 a swipe down on the handle closes it and records the release; a reload opens no dialog', async ({ page }) => {
    await seed(page, older(1));
    await opened(page);
    // The blocked Firebase raises "Couldn't sync." at the top. On phones it lies over a tall sheet (SYNC-161 (h)), here over its
    // handle, so it is closed first, as a user would.
    await expect(page.locator('mat-snack-bar-container')).toContainText("Couldn't sync.");
    await dismissNotice(page);
    await expect(dialog(page)).toBeVisible();
    await settled(page);
    const handle = (await page.locator('.dialog-sheet-handle').boundingBox())!;
    const x = handle.x + handle.width / 2;
    const y = handle.y + handle.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(x, y + i * 40);
    await page.mouse.up();
    await expect(dialog(page)).toHaveCount(0);
    await expect.poll(() => storedSeen(page)).toEqual({ value: NEWEST.version, pending: true });
    await page.reload();
    await noDialogFor(page);
  });

  test.describe('a finger drag on the entries', () => {
    const notice = (page: Page) => page.locator('mat-snack-bar-container');
    const sheet = (page: Page) => page.locator('.dialog-sheet-panel');
    const content = (page: Page) => dialog(page).locator('.mat-mdc-dialog-content');
    const top = (page: Page) => content(page).evaluate((el) => el.scrollTop);

    /** The newest release on top of two older ones: more than the sheet holds. The sync notice is closed. */
    async function openLong(page: Page): Promise<void> {
      await seed(page, older(3));
      await opened(page);
      await expect(notice(page)).toContainText("Couldn't sync.");
      await dismissNotice(page);
      await settled(page);
      await expect(dialog(page).getByRole('heading', { level: 3 }).first()).toHaveText(NEWEST.title);
      expect(await content(page).evaluate((el) => el.scrollHeight - el.clientHeight), 'the entries scroll').toBeGreaterThan(0);
      expect(await top(page)).toBe(0);
    }

    /** Down from the middle of the entries, which are at their top: the sheet follows the finger, then closes. */
    async function dragCloses(page: Page, held?: () => Promise<void>): Promise<void> {
      const finger = await touchHold(page, content(page));
      await finger.to(0, 100, 200);
      await expect.poll(() => sheet(page).evaluate((el) => (el as HTMLElement).style.transform)).toMatch(/^translateY\((9\d|10\d)(\.\d+)?px\)$/);
      await held?.();
      await finger.to(0, 300, 300);
      await finger.release();
      await expect(dialog(page)).toHaveCount(0);
      await expect.poll(() => storedSeen(page)).toEqual({ value: NEWEST.version, pending: true });
    }

    test('AC 18 (v) / LOG-088 at 390 a drag down from the entries at their top closes the sheet and records the release; a reload opens no dialog', async ({ page }) => {
      await openLong(page);
      await dragCloses(page);
      await page.reload();
      await noDialogFor(page);
    });

    test('AC 18 (v) / LOG-088 / LOG-091 at 390 the same drag with the entries scrolled down scrolls them and leaves the sheet open; back at the top it closes it', async ({ page }) => {
      await openLong(page);
      await content(page).evaluate((el) => el.scrollTo({ top: 250 }));
      const from = await top(page);
      expect(from).toBeGreaterThan(150);
      const finger = await touchHold(page, content(page));
      await finger.to(0, 100, 800, 20);
      await finger.to(0, 100, 200, 4); // held still, so nothing goes on scrolling after it
      await finger.release();
      await settled(page);
      await expect(dialog(page)).toBeVisible();
      expect(await sheet(page).evaluate((el) => getComputedStyle(el).transform)).toBe('none');
      expect(await top(page)).toBeLessThan(from);
      expect(await top(page)).toBeGreaterThan(0);
      expect(await storedSeen(page)).toEqual({ value: older(3), pending: false });

      await content(page).evaluate((el) => el.scrollTo({ top: 0 }));
      await expect.poll(() => top(page)).toBe(0);
      await dragCloses(page);
    });

    /**
     * A sheet with more than it holds starts 12 px from the top, so its handle is above the notice (SYNC-161 (h)). A lower one,
     * here the newest release alone, can have its handle under it: the window gets the height at which it does.
     */
    test("AC 18 (v) / LOG-088 / SYNC-161 (h) at 390 with the sync notice over the sheet's handle a drag down from the entries still closes the sheet", async ({ page }) => {
      await seed(page, older(1));
      await opened(page);
      await expect(notice(page)).toContainText("Couldn't sync.");
      await settled(page);
      await expect(dialog(page).getByRole('heading', { level: 3 })).toHaveText([NEWEST.title]);
      const middle = async (selector: string) => {
        const b = (await page.locator(selector).boundingBox())!;
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      };
      const lower = (await middle('mat-snack-bar-container')).y - (await middle('.dialog-sheet-handle')).y;
      await page.setViewportSize({ width: 390, height: Math.round(844 + lower) });
      await settled(page);
      const handle = await middle('.dialog-sheet-handle');
      const covered = () => page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('mat-snack-bar-container'), handle);
      expect(await covered(), "the notice lies at the handle's middle").toBe(true);
      expect(await top(page)).toBe(0);
      await dragCloses(page, () => expect(notice(page)).toBeVisible());
    });
  });

  test('AC 18 (i) / LOG-088 at 390 Oh, cool! closes the sheet and records the release', async ({ page }) => {
    await seed(page, older(1));
    await opened(page);
    await ok(page).tap();
    await expect(dialog(page)).toHaveCount(0);
    await expect.poll(async () => (await storedSeen(page)).value).toBe(NEWEST.version);
  });

  test('LOG-092 (f) no horizontal scroll at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await seed(page, older(3));
    await opened(page);
    await settled(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const content = dialog(page).locator('.mat-mdc-dialog-content');
    expect(await content.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  });
});

test('fixture: SEEN_RELEASE is the newest dated release, so other e2e seeds open no What\'s new', () => {
  expect(SEEN_RELEASE).toBe(NEWEST.version);
});
