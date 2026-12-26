/**
 * H-728 (SPEC-016 WISH-001…007, 020…034, 080…085; SPEC-010 SYNC-191; Brief H-708 §10): the Wishlist page in a real
 * browser on the Large test set (signed-in look, Firebase blocked). Phone tabs (four and the account, no Events), desktop tabs, the
 * empty state and Add cards (AC 3, AC 19), the desktop sidebar, the tablet dialog and the phone sheet (AC 14), the
 * details order (AC 15), Remove with Undo (AC 12). No console errors.
 */
import { expect, test, type Page } from '@playwright/test';
import { standInPictures } from './card-pictures';
import { OPEN_DECK_ID, blockFirebase, buildSeed, pressPauseOver, seedStorage, type Seed } from './fixtures';
import { generateLargeSample } from '../src/app/shared/collection/sample-data';

let empty: Seed;
let three: Seed;
let one: Seed;
const cards = Object.values(generateLargeSample(5000).catalog.cards);

test.beforeAll(async () => {
  empty = await buildSeed();
  three = await buildSeed({ wishlist: 3 });
  one = await buildSeed({ wishlist: 1 });
});

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const snack = (page: Page) => page.locator('mat-snack-bar-container').last();
const tiles = (page: Page) => page.locator('app-wishlist-tile button.tile');

test('AC 1 (WISH-001, 002; SYNC-191 c, d): five equal phone tabs (Decks, Collection, Wishlist, Friends, Account), none truncated; no Events tab, /tournaments opens by URL; desktop tabs without Tournaments; footer Assets link', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  const errors = watchErrors(page);
  await seedStorage(page, three);
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 780 });
    await page.goto('/wishlist');
    const bar = page.locator('nav.tab-bar');
    const items = bar.locator('li, .tab-account');
    await expect(items).toHaveCount(5);
    // SYNC-150 v0.25 (H-789): the signed-in account tab has a label too, "Account" with no username.
    await expect(bar.locator('.tab-label')).toHaveText(['Decks', 'Collection', 'Wishlist', 'Friends', 'Account']);
    // Five equal cells, each at least 64 px wide and tall; no label cut with an ellipsis.
    const boxes = await items.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    for (const w of boxes) expect(Math.abs(w - boxes[0])).toBeLessThan(1);
    // 64 px each on a phone; a desktop browser's classic scrollbar takes 15 px of a 320 px window.
    const room = await bar.evaluate((b) => b.getBoundingClientRect().width);
    expect(boxes[0]).toBeGreaterThanOrEqual(Math.min(64, room / 5 - 0.5));
    const cut = await bar.locator('.tab-label').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).length);
    expect(cut, `labels truncated at ${width}`).toBe(0);
    // The active Wishlist tab: aria-current; the icon stays outlined (WISH-002).
    await expect(bar.getByRole('link', { name: 'Wishlist' })).toHaveAttribute('aria-current', 'page');
  }
  await expect(page.locator('nav.tab-bar').getByRole('link', { name: /Events|Tournaments/ })).toHaveCount(0);
  await page.goto('/tournaments');
  await expect(page).toHaveURL(/\/tournaments$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tournaments');

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/wishlist');
  // WISH-001 v0.1.12 / AC 1 (H-829, H-832, H-934): Friends sits right after Wishlist in the desktop sidebar; the phone bar has the same four and the account (SYNC-191).
  await expect(page.locator('nav.site-nav a')).toHaveText(['Decks', 'Collection', 'Wishlist', 'Friends']);
  await expect(page.locator('nav.site-nav').getByRole('link', { name: 'Wishlist' })).toHaveAttribute('aria-current', 'page');
  // SYNC-104 (e) / AC 117: the footer links, in order; Assets opens /styleguide in the same tab
  await expect(page.locator('footer .footer-links a')).toHaveText(['Privacy notice', "What's new", 'Assets']);
  await expect(page.locator('footer .footer-links a', { hasText: 'Assets' })).toHaveAttribute('href', '/styleguide');
  // blockFirebase aborts the Firebase requests on purpose (ERR_FAILED); nothing else may be logged.
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('AC 1 (WISH-001; SYNC-150 g, SYNC-156, SYNC-191 d; H-818): a 20-character username is ellipsized on the Account tab at 360, its name keeps it, the other four labels are not cut', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  const username = 'A'.repeat(20);
  await seedStorage(page, three);
  await setUsername(page, username);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/wishlist');
  const bar = page.locator('nav.tab-bar');
  await expect(bar.locator('li')).toHaveCount(4);
  const account = bar.locator('.tab-account');
  await expect(account.locator('.tab-label')).toHaveText(username);
  await expect(bar.getByRole('button', { name: `Account: ${username}`, exact: true })).toBeVisible();
  await expect(account.locator('button.account-tab')).toHaveAttribute('aria-label', `Account: ${username}`);
  const cut = await bar.locator('.tab-label').evaluateAll((els) => els.map((e) => e.scrollWidth > e.clientWidth));
  expect(cut, 'only the Account label is cut: Decks, Collection, Wishlist, Friends, Account').toEqual([false, false, false, false, true]);
});

/** Puts a username in the seeded sync log (SYNC-156); call it right after `seedStorage`, before the app starts. */
async function setUsername(page: Page, username: string): Promise<void> {
  await page.evaluate((name) => {
    const log = JSON.parse(localStorage.getItem('rift.syncLog')!);
    localStorage.setItem('rift.syncLog', JSON.stringify({ ...log, username: name }));
  }, username);
}
/** Text at 200 %: the browser's own font size setting, which every rem follows. */
const bigText = (page: Page) => page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
/** True when the tab's box is inside the list's visible box (within 1 px). */
const inView = (page: Page, path: string) =>
  page.locator(`nav.tab-bar a[href="${path}"]`).evaluate((a) => {
    const t = a.getBoundingClientRect();
    const l = a.closest('ul')!.getBoundingClientRect();
    return t.left >= l.left - 1 && t.right <= l.right + 1;
  });

test('SYNC-191 (b, d, e, f) / AC 141, AC 142: at 320 with text at 200 % only the four tabs scroll, the account tab stays put, and the open page and keyboard focus bring their tab into view', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  await seedStorage(page, three);
  await page.setViewportSize({ width: 320, height: 780 });
  const bar = page.locator('nav.tab-bar');
  const list = bar.locator('ul');
  const account = bar.locator('.tab-account');

  await page.goto('/friends');
  await expect(account.locator('button')).toBeVisible();
  await bigText(page);
  await expect(list).toHaveClass('more-before');
  await expect.poll(() => inView(page, '/friends')).toBe(true);
  await expect(bar.locator('[aria-current]')).toHaveCount(1);
  await expect(bar.locator('a[href="/friends"]')).toHaveAttribute('aria-current', 'page');

  const atEnd = (await account.boundingBox())!;
  const right = await bar.evaluate((b) => b.getBoundingClientRect().right);
  expect(Math.abs(atEnd.x + atEnd.width - right)).toBeLessThanOrEqual(1);
  await list.evaluate((l) => (l.scrollLeft = 0));
  await expect(list).toHaveClass('more-after');
  const atStart = (await account.boundingBox())!;
  expect(Math.abs(atStart.x - atEnd.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(atStart.width - atEnd.width)).toBeLessThanOrEqual(1);
  // No label cut, every tab at least 44 x 44, the page never scrolls sideways.
  for (const box of await bar.locator('a, button').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) {
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  expect(await bar.locator('.tab-label').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).length)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  // A tab opens its page and is then fully in view.
  await bar.locator('a[href="/decks"]').click();
  await page.waitForURL(/\/decks/);
  await expect.poll(() => inView(page, '/decks')).toBe(true);

  // Tab key: Decks, Collection, Wishlist, Friends, account; each one in view.
  await bar.locator('a[href="/decks"]').focus();
  for (const path of ['/collection', '/wishlist', '/friends']) {
    await page.keyboard.press('Tab');
    await expect(bar.locator(`a[href="${path}"]`)).toBeFocused();
    await expect.poll(() => inView(page, path), path).toBe(true);
  }
  await page.keyboard.press('Tab');
  await expect(account.locator('button')).toBeFocused();
});

test('SYNC-191 (d, f) / AC 141 (H-1893): Friends and Trades never scroll sideways with text at 200 %, signed in and out, at 390, 360 and 320', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  for (const signedIn of [false, true]) {
    if (signedIn) await seedStorage(page, three);
    for (const path of ['/friends', '/friends/trades'])
      for (const width of [390, 360, 320]) {
        await page.setViewportSize({ width, height: 780 });
        await page.goto(path);
        await expect(page.locator('.tab-account button')).toBeVisible();
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await bigText(page);
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(extra, `${path} at ${width}, signed ${signedIn ? 'in' : 'out'}`).toBeLessThanOrEqual(0);
      }
  }
});

test('SYNC-191 (d) / AC 141 (H-1893): the account tab shows its whole label, with the tail of the "g", at 100 % and 200 % text; the label sits where the others do', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/');
  const label = page.locator('.tab-account .tab-label');
  await expect(label).toHaveText('Sign in');
  // The line metrics of Segoe UI, Windows' font, where the tail was cut; a shallower font would hide the fault.
  await page.addStyleTag({
    content: `@font-face { font-family: 'Deep'; src: local('Segoe UI'), local('Liberation Sans'), local('Arial'), local('DejaVu Sans'); ascent-override: 108%; descent-override: 25%; line-gap-override: 0%; }
      :root { --font-sans: 'Deep' !important; } .tab-label { font-family: 'Deep' !important; }`,
  });
  for (const zoom of [100, 200]) {
    if (zoom === 200) await bigText(page);
    const m = await label.evaluate(async (e) => {
      const cs = getComputedStyle(e);
      const font = `${cs.fontWeight} ${cs.fontSize} 'Deep'`;
      const loaded = await document.fonts.load(font, e.textContent!);
      const range = document.createRange();
      range.selectNodeContents(e);
      const text = range.getBoundingClientRect(); // the font's own box: ascent above and descent below the baseline
      const c = document.createElement('canvas').getContext('2d')!;
      c.font = font;
      const ink = c.measureText(e.textContent!);
      const box = e.getBoundingClientRect(); // no border: what overflow: hidden leaves visible
      const other = document.querySelector('nav.tab-bar li .tab-label')!;
      const r2 = document.createRange();
      r2.selectNodeContents(other);
      return {
        fonts: loaded.length,
        inkBottom: text.bottom - ink.fontBoundingBoxDescent + ink.actualBoundingBoxDescent,
        inkTop: text.bottom - ink.fontBoundingBoxDescent - ink.actualBoundingBoxAscent,
        box: { top: box.top, bottom: box.bottom },
        beside: r2.getBoundingClientRect().bottom - text.bottom,
      };
    });
    console.log(`H-1893 label ${zoom} %`, JSON.stringify(m));
    expect(m.fonts).toBe(1);
    expect(m.inkBottom).toBeLessThanOrEqual(m.box.bottom);
    expect(m.inkTop).toBeGreaterThanOrEqual(m.box.top);
    expect(Math.abs(m.beside)).toBeLessThanOrEqual(1);
  }
});

test('SYNC-191 (d) / AC 143: at 320 a long username is cut and leaves every tab as wide as a short one, also with text at 200 %', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  await page.setViewportSize({ width: 320, height: 780 });
  const measured: Record<string, number[]> = {};
  for (const username of ['Al', 'W'.repeat(20)]) {
    await seedStorage(page, three);
    await setUsername(page, username);
    await page.goto('/wishlist');
    const cells = page.locator('nav.tab-bar').locator('li, .tab-account');
    const label = page.locator('.tab-account .tab-label');
    await expect(label).toHaveText(username);
    const widths = () => cells.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    measured[username] = await widths();
    await bigText(page);
    measured[username].push(...(await widths()));
    expect(await label.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(username !== 'Al');
  }
  const [short, long] = Object.values(measured);
  expect(short).toHaveLength(10);
  short.forEach((w, i) => expect(Math.abs(w - long[i])).toBeLessThanOrEqual(1));
});

test('AC 19 / AC 3 (WISH-080, 021, 023, 028, 004, 005, 013; v0.2, H-978): empty state, then Add cards "Add 1" adds 1 (×1, split overlay), then 2, to an Any entry', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedStorage(page, empty);
  await page.goto('/wishlist');
  await expect(page.getByRole('heading', { level: 2, name: 'Your wishlist is empty' })).toBeVisible();
  await expect(page.locator('#wish-count')).toHaveCount(0);
  await expect(page.locator('app-card-search')).toHaveCount(0);

  const card = cards[0];
  await page.getByRole('button', { name: 'Add cards' }).click();
  const dlg = page.getByRole('dialog', { name: 'Add cards' });
  await expect(dlg).toBeVisible();
  await dlg.getByRole('searchbox').or(dlg.getByRole('textbox')).first().fill(card.name);
  // v0.2: no Add button under the card; the overlay's "Add 1" (WISH-021, WISH-023).
  await expect(dlg.getByRole('button', { name: `Add ${card.name} to wishlist` })).toHaveCount(0);
  const result = dlg.locator('li.result').filter({ has: page.locator('.name', { hasText: new RegExp(`^${card.name}$`) }) });
  await result.getByRole('button', { name: `Add 1 ${card.name} to wishlist` }).click();
  await expect(dlg.locator('.tap-status')).toHaveText(`${card.name}: 1.`);
  await expect(result.locator('app-count-badge .badge')).toHaveText('×1');
  await expect(result.getByRole('button', { name: `Remove 1 ${card.name} from wishlist` })).toHaveCount(1);
  // Saved at once (RJ "Save on every tap"): the page behind already lists it.
  // The open dialog hides the page behind it from assistive tech, so the name is read from the attribute here.
  await expect(tiles(page).first()).toHaveAttribute('aria-label', /, want 1$/);
  await dlg.getByRole('button', { name: 'Close' }).click();
  await expect(dlg).toBeHidden();
  // Focus returns to Add cards (the title-row button now that the list has an entry).
  await expect(page.getByRole('button', { name: 'Add cards' })).toBeFocused();

  await expect(tiles(page)).toHaveCount(1);
  await expect(page.locator('app-wishlist-tile .name')).toHaveText(card.name);
  await expect(page.locator('app-wishlist-tile .badge')).toHaveCount(0); // no tag means 1 (H-1843)
  await expect(page.locator('#wish-count')).toHaveText('1 card, 1 copy wanted');
  await expect(tiles(page).first()).toHaveAccessibleName(new RegExp(`^${card.name}, any printing, want 1`));

  await page.getByRole('button', { name: 'Add cards' }).click();
  await dlg.getByRole('searchbox').or(dlg.getByRole('textbox')).first().fill(card.name);
  await result.getByRole('button', { name: `Add 1 ${card.name} to wishlist` }).click();
  await expect(result.locator('app-count-badge .badge')).toHaveText('×2');
  await page.keyboard.press('Escape');
  await expect(page.locator('app-wishlist-tile .art .badge')).toHaveText('×2');
  await expect(page.locator('#wish-count')).toHaveText('1 card, 2 copies wanted');
  // blockFirebase aborts the Firebase requests on purpose (ERR_FAILED); nothing else may be logged.
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('WISH-005 / COLL-125 (H-1843): the wanted count is the ×N tag at the bottom right of the card, from 2; no tile says "Want"; the name keeps "want n"; 1440 and 390', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  await seedStorage(page, three);
  for (const [width, height] of [[1440, 24], [390, 26]] as const) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/wishlist');
    await expect(tiles(page)).toHaveCount(3);
    const seen = await tiles(page).evaluateAll((els) =>
      els.map((el) => {
        const a = el.querySelector('.art')!.getBoundingClientRect();
        const b = el.querySelector('.art .badge')?.getBoundingClientRect();
        return {
          want: Number(/, want (\d+)/.exec(el.getAttribute('aria-label')!)![1]),
          tag: el.querySelector('.badge')?.textContent?.trim() ?? null,
          says: /want/i.test(el.textContent!),
          box: b ? [a.right - b.right, a.bottom - b.bottom, b.height].map(Math.round) : null,
        };
      }),
    );
    console.log(`wishlist ${width}`, JSON.stringify(seen));
    expect(seen.map((s) => s.want).sort()).toEqual([1, 2, 3]);
    for (const s of seen) expect(s).toEqual({ want: s.want, tag: s.want > 1 ? `×${s.want}` : null, says: false, box: s.want > 1 ? [4, 4, height] : null });
  }
});

test('AC 14 / AC 15 / AC 12 / WISH-005 AC 20 desktop 1440: 6 columns; first selected, ✕ hint, Enter focuses the sidebar, [ ] step, details order, Remove + Undo', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedStorage(page, three);
  await page.goto('/wishlist');
  await expect(tiles(page)).toHaveCount(3);
  await expect(page.locator('#wish-count')).toHaveText('3 cards, 6 copies wanted');
  // Recently added: the newest first (cards[0] was stamped now, the others earlier).
  await expect(tiles(page).first()).toHaveAttribute('aria-current', 'true');
  const side = page.getByRole('complementary', { name: 'Card details' });
  await expect(side.getByRole('heading', { level: 2 })).toHaveText(cards[0].name);
  // AC 15: the sections in the WISH-033 order.
  await expect(side.locator('h3')).toHaveText(['Want', 'Printing', /^You (own \d|don't own)/, 'Card']); // H-1056 (12); W6 (H-1423): no "Needed for" when no deck needs it
  await expect(side.getByRole('combobox', { name: 'Printing' })).toHaveValue('any');
  await expect(side.getByRole('button', { name: 'Remove from wishlist' })).toBeVisible();
  // WISH-005 / AC 20 (H-797, H-802): 6 columns beside the sidebar.
  const cols = await page.locator('ul.grid').evaluate((g) => getComputedStyle(g).gridTemplateColumns.split(' ').length);
  expect(cols).toBe(6);
  // No focus trap: Tab leaves the sidebar.
  // H-1050 (c): ✕ by keyboard moves focus to the tile that was selected.
  await side.getByRole('button', { name: 'Clear selection' }).focus();
  await page.keyboard.press('Enter');
  // W2 (H-1423): a blank panel, no hint; aria-hidden, so it is no longer a named complementary landmark.
  await expect(page.locator('aside[aria-label="Card details"] .blank')).toBeAttached();
  await expect(side).toHaveCount(0);
  await expect(page.locator('aside[aria-label="Card details"]')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('app-wishlist-tile button[aria-current]')).toHaveCount(0);
  await expect(tiles(page).first()).toBeFocused();

  // Enter on a tile moves focus to the sidebar heading; a click doesn't.
  await tiles(page).nth(1).focus();
  await page.keyboard.press('Enter');
  await expect(side.getByRole('heading', { level: 2 })).toBeFocused();
  await tiles(page).nth(2).click();
  await expect(tiles(page).nth(2)).toBeFocused();
  await expect(tiles(page).nth(2)).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('[');
  await expect(tiles(page).nth(1)).toHaveAttribute('aria-current', 'true');

  // Stepper: + then − (want 2 → 3 → 2).
  const name = await side.getByRole('heading', { level: 2 }).innerText();
  await side.getByRole('button', { name: 'Want one more' }).click();
  await expect(side.locator('app-wishlist-stepper .value')).toHaveText('Want 3');
  await side.getByRole('button', { name: 'Want one fewer' }).click();
  await expect(side.locator('app-wishlist-stepper .value')).toHaveText('Want 2');

  // AC 12: Remove, no confirmation; the notice with Undo puts it back.
  await side.getByRole('button', { name: 'Remove from wishlist' }).click();
  await expect(tiles(page)).toHaveCount(2);
  await expect(snack(page)).toContainText(`Removed ${name}.`);
  // H-1050 (a): focus goes to the next tile, never <body>.
  await expect(tiles(page).nth(1)).toBeFocused();
  await snack(page).getByRole('button', { name: 'Undo' }).focus();
  await page.keyboard.press('Enter');
  await expect(tiles(page)).toHaveCount(3);
  // H-1050 (b): the restored tile has focus.
  await expect(page.locator(`app-wishlist-tile button.tile[aria-label^="${name},"]`)).toBeFocused();
  // blockFirebase aborts the Firebase requests on purpose (ERR_FAILED); nothing else may be logged.
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('AC 14 tablet 768: a tile opens the centred dialog with Previous / Next; Escape returns focus', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 768, height: 1024 });
  await seedStorage(page, three);
  await page.goto('/wishlist');
  await expect(page.getByRole('complementary', { name: 'Card details' })).toHaveCount(0);
  await tiles(page).first().click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toHaveAccessibleName(cards[0].name);
  await expect(dlg.getByRole('button', { name: 'Next card' }).first()).toBeVisible();
  await expect(dlg.locator('h3')).toHaveText(['Want', 'Printing', /^You (own \d|don't own)/, 'Card']); // H-1056 (12); W6 (H-1423): no "Needed for" when no deck needs it
  // The blocked sync's "Couldn't sync" notice sits over the dialog head here, so step with `]` (WISH-034).
  await page.keyboard.press(']');
  await expect(dlg.getByRole('heading', { level: 2 })).toHaveText(cards[1].name);
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
  await expect(tiles(page).nth(1)).toBeFocused();
  // blockFirebase aborts the Firebase requests on purpose (ERR_FAILED); nothing else may be logged.
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('AC 14 phone 375: a tile opens the H-698 sheet (handle, step bar); Back closes it and the URL stays', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 375, height: 780 });
  await seedStorage(page, three);
  await page.goto('/wishlist');
  // Phone: Add cards is icon-only with its accessible name; 2 columns.
  await expect(page.getByRole('button', { name: 'Add cards' })).toBeVisible();
  const cols = await page.locator('ul.grid').evaluate((g) => getComputedStyle(g).gridTemplateColumns.split(' ').length);
  expect(cols).toBe(2);
  await tiles(page).first().click();
  const pane = page.locator('.card-sheet-panel');
  await expect(pane).toBeVisible();
  await expect(pane.locator('.sheet-handle')).toBeVisible();
  await expect(pane.locator('.step-bar')).toBeVisible();
  await page.goBack();
  await expect(pane).toHaveCount(0);
  await expect(page).toHaveURL(/\/wishlist$/);
  // blockFirebase aborts the Firebase requests on purpose (ERR_FAILED); nothing else may be logged.
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('SPEC-005 ACs 68, 69 / OWN-152 (H-729) / OWN-161 (a), (e) (H-800): Add to wishlist sits by Copy missing list at every width, inside the opened disclosure below 64rem, 44px; a press fills the Wishlist', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  const errors = watchErrors(page);
  await seedStorage(page, empty);
  const button = page.getByRole('button', { name: 'Add missing cards to wishlist' });
  const copy = page.locator('app-deck-missing .copy-main');
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/decks/${OPEN_DECK_ID}`);
    if (width >= 1024) await page.getByRole('tab', { name: 'Missing' }).click();
    else {
      // OWN-161: collapsed on open, so neither button is shown until Show is pressed.
      await expect(page.locator('[data-test="missing-toggle"]')).toHaveAttribute('aria-expanded', 'false');
      await expect(button).toBeHidden();
      await expect(copy).toBeHidden();
      await page.locator('[data-test="missing-toggle"]').click();
      await page.waitForTimeout(400);
    }
    await expect(button).toBeVisible();
    await expect(button).toHaveText('Add to wishlist');
    const b = (await button.boundingBox())!;
    const c = (await copy.boundingBox())!;
    expect(b.height, `height at ${width}`).toBeGreaterThanOrEqual(44);
    expect(c.height).toBeGreaterThanOrEqual(44);
    // Copy missing list first: on the same row to its left, or above it.
    expect(c.y < b.y - 1 || c.x < b.x, `order at ${width}`).toBe(true);
    // Stacked (a narrow row): the two end at the same right edge as the area.
    const area = (await page.locator('app-deck-missing .actions').boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(area.x + area.width + 0.5);
    if (c.y < b.y - 1) expect(Math.abs(b.x + b.width - (area.x + area.width))).toBeLessThan(1);
    await expect(page.locator('app-deck-missing .missing-head')).toHaveCount(width >= 1024 ? 1 : 0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `horizontal scroll at ${width}`).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/h729-${width}.png` });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/decks/${OPEN_DECK_ID}`);
  await page.getByRole('tab', { name: 'Missing' }).click();
  await button.click();
  await expect(snack(page)).toContainText(/^Added \d+ cards?\./) // W7 (H-1423);
  await expect(snack(page).getByRole('button', { name: 'Undo' })).toBeVisible();
  await expect(button).toBeFocused();
  await pressPauseOver(page); // H-2137: sooner it is the second half of a double press
  await button.click();
  await expect(snack(page)).toContainText('Already on your wishlist.');
  await page.goto('/wishlist');
  await expect(tiles(page).first()).toBeVisible();
  await expect(page.locator('app-wishlist-tile').first()).toContainText('Needed for');
  // H-1052 (WISH-060): at 1440 (112 px tiles) and 390 the chip shows at least "Genera" of the deck name, cut with an
  // ellipsis as a last resort. Wishlist finding 2 (H-1423): on the narrow tiles it may wrap to two lines so the whole
  // name shows (it is never taller than two lines).
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const chip = page.locator('app-wishlist-tile app-needed-for-chip').first();
    await expect(chip.locator('.rest')).toHaveText('Generated Open');
    const m = await chip.evaluate((c) => {
      const text = c.querySelector('.text') as HTMLElement;
      const node = c.querySelector('.rest')!.firstChild!;
      const r = document.createRange();
      r.setStart(node, 0);
      r.setEnd(node, 6);
      return {
        sixEnd: r.getBoundingClientRect().right,
        textEnd: text.getBoundingClientRect().right,
        ellipsis: getComputedStyle(text).textOverflow,
        height: (c.querySelector('.chip') as HTMLElement).getBoundingClientRect().height,
        clipped: text.scrollHeight > text.clientHeight + 1 || text.scrollWidth > text.clientWidth + 1,
      };
    });
    expect(m.sixEnd, `first 6 chars visible at ${width}`).toBeLessThanOrEqual(m.textEnd + 0.5);
    expect(m.ellipsis).toBe('ellipsis');
    expect(m.height).toBeLessThanOrEqual(40); // at most two lines
    expect(m.clipped, `"Generated Open" shows in full at ${width}`).toBe(false);
    await page.screenshot({ path: `test-results/h1052-${width}.png` });
  }
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('WISH-080 / WISH-042 / H-1050 (e), H-1066: removing the last entry (1440 sidebar, 390 sheet) puts focus on the empty-state Add cards, not <body>', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  const errors = watchErrors(page);
  const emptyAdd = page.locator('app-empty-state button.empty-add');
  const activeTag = () => page.evaluate(() => document.activeElement?.tagName);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await seedStorage(page, one);
    await page.goto('/wishlist');
    await expect(tiles(page)).toHaveCount(1);
    if (width === 1440) {
      const remove = page.getByRole('complementary', { name: 'Card details' }).getByRole('button', { name: 'Remove from wishlist' });
      await remove.focus();
      await page.keyboard.press('Enter');
    } else {
      await tiles(page).first().click();
      const pane = page.locator('.card-sheet-panel');
      await expect(pane).toBeVisible();
      await pane.getByRole('button', { name: 'Remove from wishlist' }).focus();
      await page.keyboard.press('Enter');
      await expect(pane).toHaveCount(0);
    }
    await expect(emptyAdd).toBeVisible();
    await expect(emptyAdd, `focus at ${width}`).toBeFocused();
    // It stays there (nothing re-renders it away or hands focus back to <body>).
    await page.waitForTimeout(1500);
    await expect(emptyAdd).toBeFocused();
    expect(await activeTag()).toBe('BUTTON');
  }
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});
