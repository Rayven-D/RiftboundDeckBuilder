/**
 * UI Sweep 2026-12-09 (Wishlist findings 1, 2, 3d, 7, 9, 10, 16, 17) in a real browser on the Large test set (signed-in
 * look, Firebase blocked):
 * - H-1049: the Add cards dialog at 1440 never scrolls sideways, keeps its height while typing, and keeps its title and
 *   Close in view while the results scroll (light and dark); the phone sheet still does all three.
 * - H-1050 (d): the empty state's Clear search, by keyboard, leaves focus on the dialog's search field.
 * - H-1054 (WISH-085): at 390 the sheet's Show more cards and the shared sign-in panel's Sign in are 44 px high
 *   (Wishlist, Collection and Decks gates).
 * - H-1056 (10), (16), (17): natural Name sort; one id per Sort by label; the 99-limit help does not make its row taller.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { generateLargeSample } from '../src/app/shared/collection/sample-data';
import { blockFirebase, buildSeed, seedStorage, STATIC_PAGE, type Seed } from './fixtures';

let seed: Seed;
let seed99: Seed;
let name99: string;
test.beforeAll(async () => {
  seed = await buildSeed();
  seed99 = await buildSeed({ wishlist: 99 }); // the 99th entry is at Want 99
  name99 = Object.values(generateLargeSample(5000).catalog.cards)[98].name;
});

const DESKTOP = { width: 1440, height: 900 };
/** Set E2E_SHOTS to a folder to keep screenshots for review. */
const SHOTS = process.env['E2E_SHOTS'];
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/h1049-${name}.png` });
};
const PHONE = { width: 390, height: 844 };

async function openAdd(page: Page, s: Seed = seed): Promise<Locator> {
  await seedStorage(page, s);
  await page.goto('/wishlist');
  await page.getByRole('button', { name: 'Add cards' }).first().click();
  const dlg = page.getByRole('dialog', { name: 'Add cards' });
  await expect(dlg.locator('li.result').nth(1)).toBeVisible();
  await page.waitForTimeout(600); // the dialog / sheet finishes opening
  return dlg;
}

const surfaceWidths = (page: Page) =>
  page.locator('.mat-mdc-dialog-surface').evaluate((s) => {
    const body = s.querySelector('.sheet-body')!;
    // H-1191: the dialog's host is `display: contents`; the shared Add cards shell is the box that keeps the height.
    const host = s.querySelector('app-wishlist-add-dialog app-add-cards-shell')!;
    return {
      surface: [s.scrollWidth, s.clientWidth],
      body: [body.scrollWidth, body.clientWidth],
      // The surface never scrolls itself (only the body does), so the head stays and nothing is cut off.
      surfaceV: [s.scrollHeight, s.clientHeight],
      host: Math.round(host.getBoundingClientRect().height),
    };
  });

/** True when the element's centre is on screen and the topmost element there is it (or inside it). */
const inView = (l: Locator) =>
  l.evaluate((e) => {
    const r = e.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) return false;
    const hit = document.elementFromPoint(x, y);
    return !!hit && (hit === e || e.contains(hit));
  });

async function typeInSearch(page: Page, dlg: Locator, value: string): Promise<void> {
  const field = dlg.locator('app-card-search input[type="search"]');
  await field.click();
  await field.pressSequentially(value);
  await page.waitForTimeout(500); // 150 ms debounce, then layout
}

for (const scheme of ['light', 'dark'] as const) {
  test(`H-1049 (${scheme}): at 1440 the Add cards dialog has no sideways scroll, keeps its height while typing, and keeps title and Close in view while the results scroll`, async ({
    page,
  }) => {
    await blockFirebase(page.context());
    await page.setViewportSize(DESKTOP);
    await page.emulateMedia({ colorScheme: scheme });
    const dlg = await openAdd(page);
    const field = dlg.locator('app-card-search input[type="search"]');

    await shot(page, `1440-${scheme}-default`);
    const widths = await surfaceWidths(page);
    console.log(`H-1049 ${scheme} widths`, JSON.stringify(widths));
    expect(widths.surface[0]).toBe(widths.surface[1]);
    expect(widths.body[0]).toBe(widths.body[1]);
    expect(widths.surfaceV[0]).toBe(widths.surfaceV[1]);
    expect(widths.host).toBe(widths.surfaceV[1]);

    const before = (await field.boundingBox())!;
    const surfaceBefore = (await page.locator('.mat-mdc-dialog-surface').boundingBox())!;
    await typeInSearch(page, dlg, 'zzzz');
    await expect(dlg.getByText('No cards match “zzzz”.')).toBeVisible();
    const after = (await field.boundingBox())!;
    const surfaceAfter = (await page.locator('.mat-mdc-dialog-surface').boundingBox())!;
    console.log(`H-1049 ${scheme} field top ${before.y} -> ${after.y}; surface h ${surfaceBefore.height} -> ${surfaceAfter.height}`);
    expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(2);
    expect(surfaceAfter.height).toBe(surfaceBefore.height);

    // Back to every card, then scroll the results 900 px: the head stays.
    await field.fill('');
    await page.waitForTimeout(400);
    const body = dlg.locator('.sheet-body');
    await body.evaluate((b) => (b.scrollTop = 900));
    await page.waitForTimeout(200);
    expect(await body.evaluate((b) => b.scrollTop)).toBe(900);
    const title = dlg.getByRole('heading', { name: 'Add cards' });
    const close = dlg.getByRole('button', { name: 'Close' });
    expect(await inView(title)).toBe(true);
    expect(await inView(close)).toBe(true);
    await shot(page, `1440-${scheme}-scrolled`);
    console.log(`H-1049 ${scheme} after 900px scroll: title y ${(await title.boundingBox())!.y}, close y ${(await close.boundingBox())!.y}`);
    // The search bar stays stuck under the head.
    expect(await inView(field)).toBe(true);
    expect((await surfaceWidths(page)).surface).toEqual(widths.surface);
  });
}

test('H-1049: the phone sheet still keeps its head while the results scroll and has no sideways scroll', async ({ page }) => {
  await blockFirebase(page.context());
  await page.setViewportSize(PHONE);
  const dlg = await openAdd(page);
  await shot(page, '390-sheet');
  const widths = await surfaceWidths(page);
  console.log('H-1049 phone widths', JSON.stringify(widths));
  expect(widths.surface[0]).toBe(widths.surface[1]);
  expect(widths.body[0]).toBe(widths.body[1]);
  await dlg.locator('.sheet-body').evaluate((b) => (b.scrollTop = 900));
  await page.waitForTimeout(200);
  expect(await inView(dlg.getByRole('heading', { name: 'Add cards' }))).toBe(true);
  expect(await inView(dlg.getByRole('button', { name: 'Close' }))).toBe(true);
});

test('H-1050 (d): Add cards, search "zzzz", Clear search by keyboard leaves focus on the dialog\'s search field', async ({ page }) => {
  await blockFirebase(page.context());
  await page.setViewportSize(DESKTOP);
  const dlg = await openAdd(page);
  await typeInSearch(page, dlg, 'zzzz');
  const clear = dlg.locator('app-empty-state').getByRole('button', { name: 'Clear search' });
  await clear.focus();
  await page.keyboard.press('Enter');
  await expect(dlg.locator('li.result').first()).toBeVisible();
  const focus = await page.evaluate(() => {
    const a = document.activeElement as HTMLInputElement | null;
    return { tag: a?.tagName, type: a?.type, inDialog: !!a?.closest('app-wishlist-add-dialog'), value: a?.value };
  });
  console.log('H-1050 (d) focus', JSON.stringify(focus));
  expect(focus).toEqual({ tag: 'INPUT', type: 'search', inDialog: true, value: '' });
});

for (const size of [DESKTOP, PHONE])
  test(`SEARCH-052 (a), SEARCH-068 (e) / H-2152 (${size.width}): Add cards: Clear all under "No cards match these filters.", with a click and with Enter, puts the focus in the search box; the text stays`, async ({ page }) => {
    await blockFirebase(page.context());
    await page.setViewportSize(size);
    const dlg = await openAdd(page);
    const clear = dlg.locator('app-empty-state').getByRole('button', { name: 'Clear all' });
    const field = dlg.locator('app-card-search input[type="search"]');
    for (const how of ['click', 'Enter'] as const) {
      // The filter first: with a text that matches nothing the phone sheet's Show does nothing.
      await field.fill('');
      await expect(dlg.locator('li.result').nth(1)).toBeVisible();
      if (size === PHONE) {
        await dlg.getByRole('button', { name: 'Filters', exact: true }).click();
        const sheet = page.locator('app-card-filters-sheet');
        await sheet.getByRole('group', { name: 'Type', exact: true }).getByRole('checkbox', { name: 'Unit' }).click();
        await sheet.locator('.footer .show').click();
        await expect(sheet).toHaveCount(0);
      } else {
        await dlg.locator('.filter-button[data-group="cat"]').click();
        await page.locator('.search-menu').getByRole('menuitemcheckbox', { name: 'Unit' }).click();
        await page.keyboard.press('Escape');
        await expect(page.locator('.search-menu')).toHaveCount(0);
      }
      await expect(dlg.locator('app-card-search .chip')).toHaveCount(1);
      await field.fill('zzzz');
      await expect(clear).toBeVisible();
      if (how === 'click') await clear.click();
      else await clear.press('Enter');
      await expect(clear).toHaveCount(0);
      await expect(field, how).toBeFocused();
      await expect(field).toHaveValue('zzzz');
    }
  });

test('H-1056 (10), (16): natural Name sort in Add cards; no duplicate ids and the Sort combobox names itself from its own label', async ({ page }) => {
  await blockFirebase(page.context());
  await page.setViewportSize(DESKTOP);
  const dlg = await openAdd(page, seed99); // a wishlist with entries: the page shows its own search bar under the dialog
  const ids = await page.evaluate(() => {
    const all = Array.from(document.querySelectorAll('[id]')).map((e) => e.id);
    return all.filter((id, i) => all.indexOf(id) !== i);
  });
  expect(ids).toEqual([]);
  const combo = dlg.getByRole('combobox', { name: /Sort by/ });
  const labelledBy = (await combo.getAttribute('aria-labelledby'))!.split(/\s+/);
  const ownLabel = await dlg.locator('.sort-label').getAttribute('id');
  expect(labelledBy).toContain(ownLabel);
  expect(await page.locator('main .sort-label').count()).toBeGreaterThan(0);
  expect(await page.locator('main .sort-label').first().getAttribute('id')).not.toBe(ownLabel);

  // Every generated name ends in its number; one word pair shared by many cards shows the order.
  const first = await dlg.locator('li.result .name').first().innerText();
  const stem = first.replace(/\s+\d+$/, '');
  await typeInSearch(page, dlg, stem);
  const names = await dlg.locator('li.result .name').allInnerTexts();
  expect(names.length).toBeGreaterThan(2);
  const natural = [...names].sort(new Intl.Collator('en', { sensitivity: 'base', numeric: true }).compare);
  console.log('H-1056 (10) names', names.slice(0, 8).join(' | '));
  expect(names).toEqual(natural);
});

test('H-1056 (17): the 99-limit help sits on the card and does not make its grid row taller', async ({ page }) => {
  await blockFirebase(page.context());
  await page.setViewportSize(DESKTOP);
  const dlg = await openAdd(page, seed99);
  // The Want 99 card (its "Add 1" is aria-disabled with the help), among others of its name stem.
  await typeInSearch(page, dlg, name99.replace(/\s+\d+$/, ''));
  const blocked = dlg.locator('li.result').filter({ has: page.locator('.name', { hasText: new RegExp(`^${name99}$`) }) });
  await expect(blocked.locator('button.half--add')).toHaveAttribute('aria-disabled', 'true');
  await expect(blocked.locator('.help')).toHaveText('Max 99.');
  const m = await blocked.evaluate((li) => {
    const box = (s: string) => li.querySelector(s)!.getBoundingClientRect();
    const items = Array.from(li.parentElement!.children) as HTMLElement[];
    const top = li.getBoundingClientRect().top;
    const row = items.filter((e) => Math.abs(e.getBoundingClientRect().top - top) < 1);
    return {
      face: box('.face').toJSON(),
      help: box('.help').toJSON(),
      li: li.getBoundingClientRect().height,
      faceName: box('.face').height + box('.name').height,
      rowHeights: row.map((e) => e.getBoundingClientRect().height),
    };
  });
  console.log('H-1056 (17)', JSON.stringify({ li: m.li, faceName: m.faceName, rowHeights: m.rowHeights }));
  expect(m.help.top).toBeGreaterThanOrEqual(m.face.top);
  expect(m.help.bottom).toBeLessThanOrEqual(m.face.bottom + 0.5);
  // The li is the face, the 4 px gap and the name: the help adds nothing.
  expect(m.li).toBeLessThanOrEqual(m.faceName + 4.5);
  // At rest the help shows; on hover the overlay replaces it.
  await page.mouse.move(5, 5);
  await blocked.scrollIntoViewIfNeeded();
  await shot(page, '1440-want99');
  await expect.poll(() => blocked.locator('.help').evaluate((e) => Number(getComputedStyle(e).opacity))).toBe(1);
  await blocked.locator('.face').hover();
  await expect.poll(() => blocked.locator('.help').evaluate((e) => Number(getComputedStyle(e).opacity))).toBe(0);
});

test('H-1054 / WISH-085 / SEARCH-083 (e): at 390 the Add cards sheet\'s Show more cards is at least 44 px high', async ({ page }) => {
  await blockFirebase(page.context());
  await page.setViewportSize(PHONE);
  const dlg = await openAdd(page);
  const more = dlg.getByRole('button', { name: 'Show more cards' });
  // Not scrolled to: near the end the list adds cards by itself and the button moves on.
  const box = (await more.boundingBox())!;
  console.log(`H-1054 Show more cards ${box.width}x${box.height}`);
  expect(box.height).toBeGreaterThanOrEqual(44);
});

for (const path of ['/wishlist', '/collection', '/decks']) {
  test(`H-1054 / WISH-085: at 390 the signed-out gate's Sign in on ${path} is at least 44 px high (and 40 at 1440)`, async ({ page }) => {
    await blockFirebase(page.context());
    await page.setViewportSize(PHONE);
    await page.goto(STATIC_PAGE);
    await page.evaluate(() => localStorage.clear());
    await page.goto(path);
    const signIn = page.locator('app-sign-in-panel').getByRole('button', { name: 'Sign in', exact: true });
    await expect(signIn).toBeVisible();
    const box = (await signIn.boundingBox())!;
    console.log(`H-1054 ${path} Sign in ${box.width}x${box.height}`);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await page.setViewportSize(DESKTOP);
    await expect.poll(async () => (await signIn.boundingBox())!.height).toBe(40);
  });
}
