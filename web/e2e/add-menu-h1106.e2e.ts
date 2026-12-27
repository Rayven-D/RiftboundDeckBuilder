/**
 * H-1106 (RJ 2026-12-09: "Let's allow something like this instead of immediately opening a dialog. Each "option" will be
 * Paste, Import (csv or txt file, or Search for a card, which pulls up the same dialog llto add a card to wishlist";
 * "Per printing"; "Build a list first"): the Collection Add menu (SPEC-007 COLL-131 to COLL-134, ACs 74 to 80), its
 * three ways in (SPEC-003 IMP-082, ACs 58, 59, 61, 62) and the add search (SPEC-014 SEARCH-065, AC 23), in a real
 * browser on the REAL card snapshot (`real-cards.ts`: no test marker, so imports are allowed and the app reads
 * `data/cards.json`). Kai'Sa, Survivor has three printings there: OGN-039/298, OGN-039a/298 (Alt Art) and
 * VEN-SP1/006; no seed deck uses it, so a list of it is written at once (no fill step). The fill step, a failed write
 * and the 99 limit are unit tests (collection-add-dialog.spec.ts). Screenshots go to brain/07-Loop.
 */
import { resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import type { StoredCollection } from '../src/app/shared/storage/records';
import { blockFirebase, pressPauseOver, seedStorage, dismissNotice, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 375, height: 812 };
const PHONE_390 = { width: 390, height: 844 };
const SHOTS = resolve(__dirname, '../../brain/07-Loop');

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

async function open(page: Page, path = '/collection', size = DESKTOP, s: Seed = seed): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, s);
  await page.goto(path);
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
}

/** Screenshots only: the "Couldn't sync" notice (Firebase is blocked here) is dismissed and the visible art is loaded. */
async function readyForShot(page: Page): Promise<void> {
  await dismissNotice(page);
  await page
    .waitForFunction(() => Array.from(document.images).every((i) => i.complete || i.getBoundingClientRect().bottom < 0 || i.getBoundingClientRect().top > innerHeight), null, { timeout: 15_000 })
    .catch(() => undefined);
}

const fab = (page: Page) => page.locator('app-page-fab button');
const menu = (page: Page) => page.getByRole('menu');
const pills = (page: Page) => page.getByRole('menuitem');
const twin = (page: Page) => page.locator('app-add-menu .twin');
/** The overlay's computed opacity (WISH-025: 0 hidden, 1 shown; reduced motion, so no fade in between). */
const opacityOf = (l: Locator) => l.evaluate((e) => Number(getComputedStyle(e).opacity));
const stored = (page: Page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null') as StoredCollection | null, STORAGE_KEYS.collection);

test.describe('H-1106 Collection Add menu (SPEC-007 COLL-131 to COLL-134)', () => {
  test('COLL-131 / AC 74 (1440): the button opens the menu, not the dialog: Paste, Import, Search for a card above an x, the whole page dimmed', async ({ page }) => {
    await open(page);
    const before = await stored(page);
    await fab(page).click();
    await expect(menu(page)).toBeVisible();
    await expect(page.locator('mat-dialog-container h2', { hasText: 'Add to your collection' })).toHaveCount(0);
    await expect(pills(page)).toHaveText(['Paste', 'Import', 'Search for a card', 'Set checklist', 'Scan cards']); // H-1229 COLL-131 (a): Chromium has a camera API
    // The button: an x, no label, name unchanged, expanded; drawn 56 x 56 in the floating button's own place.
    const x = page.getByRole('button', { name: 'Add to your collection' });
    await expect(x).toHaveCount(1);
    await expect(x).toHaveAttribute('aria-expanded', 'true');
    await expect(x).toHaveAttribute('aria-haspopup', 'menu');
    await expect(x).toHaveText('');
    const xBox = (await x.boundingBox())!;
    expect(Math.round(xBox.width)).toBe(56);
    expect(Math.round(xBox.height)).toBe(56);
    const fabBox = await fab(page).evaluate((b) => b.getBoundingClientRect().toJSON() as DOMRect);
    expect(Math.abs(xBox.x + xBox.width - fabBox.right)).toBeLessThanOrEqual(1);
    expect(Math.abs(xBox.y + xBox.height - fabBox.bottom)).toBeLessThanOrEqual(1);
    // Pills stacked above it, top to bottom, right edges on the button's right edge, at least 48 px high.
    let prevBottom = -Infinity;
    for (const pill of await pills(page).all()) {
      const b = (await pill.boundingBox())!;
      expect(b.y).toBeGreaterThanOrEqual(prevBottom);
      expect(b.height).toBeGreaterThanOrEqual(48);
      expect(Math.abs(b.x + b.width - (xBox.x + xBox.width))).toBeLessThanOrEqual(1);
      expect(b.y + b.height).toBeLessThanOrEqual(xBox.y);
      prevBottom = b.y + b.height;
    }
    // The scrim covers the whole viewport, sidebar and header included; the page does not scroll.
    const scrim = await page.locator('.cdk-overlay-backdrop').last().boundingBox();
    expect(scrim).toEqual({ x: 0, y: 0, width: expect.any(Number), height: DESKTOP.height });
    expect(scrim!.width).toBeGreaterThanOrEqual(DESKTOP.width - 20);
    const y0 = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => scrollY)).toBe(y0);
    // Opened by a pointer: focus stays on the x (COLL-133 (b)).
    await expect(x).toBeFocused();
    expect(await stored(page)).toEqual(before);
    await page.keyboard.press('Escape');
    await readyForShot(page);
    await fab(page).click();
    await expect(menu(page)).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/H-1106-menu-1440.png` });
  });

  test('COLL-131 (b), (d) / AC 74 (375): the stack sits above the tab bar, no label is cut, pills 48 px high, the x 56 x 56', async ({ page }) => {
    await open(page, '/collection', PHONE);
    await fab(page).click();
    await expect(menu(page)).toBeVisible();
    const tabTop = await page.locator('.tab-bar').evaluate((t) => t.getBoundingClientRect().top);
    const xBox = (await twin(page).boundingBox())!;
    expect(Math.round(xBox.width)).toBe(56);
    expect(Math.round(xBox.height)).toBe(56);
    expect(xBox.y + xBox.height).toBeLessThanOrEqual(tabTop);
    for (const pill of await pills(page).all()) {
      const b = (await pill.boundingBox())!;
      expect(b.height).toBeGreaterThanOrEqual(48);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(await pill.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
  });

  test('COLL-133 (a) / AC 75: the x, the scrim and Escape close it with nothing written, focus on the button; a press on the scrim reaches no tile', async ({ page }) => {
    await open(page);
    const before = await stored(page);
    await fab(page).click();
    await pressPauseOver(page);
    await twin(page).click();
    await expect(menu(page)).toHaveCount(0);
    await expect(page.locator('mat-dialog-container')).toHaveCount(0);
    await expect(fab(page)).toBeFocused();
    await expect(fab(page)).toHaveAttribute('aria-expanded', 'false');

    // The scrim over a tile: the menu closes and the tile's card dialog does not open.
    await pressPauseOver(page);
    await fab(page).click();
    await expect(menu(page)).toBeVisible();
    const first = page.locator('app-collection-tile').first();
    await expect(first).toBeVisible();
    // The scroll block can re-render the virtual list once; measure when the tile is back.
    await expect.poll(async () => (await first.boundingBox()) !== null).toBe(true);
    const tile = (await first.boundingBox())!;
    await page.mouse.click(tile.x + tile.width / 2, tile.y + tile.height / 2);
    await expect(menu(page)).toHaveCount(0);
    await page.waitForTimeout(300);
    await expect(page.locator('mat-dialog-container')).toHaveCount(0);

    await pressPauseOver(page);
    await fab(page).click();
    await page.keyboard.press('Escape');
    await expect(menu(page)).toHaveCount(0);
    await expect(fab(page)).toBeFocused();
    // Reopening shows the same pills in the same order.
    await pressPauseOver(page);
    await fab(page).click();
    await expect(pills(page)).toHaveText(['Paste', 'Import', 'Search for a card', 'Set checklist', 'Scan cards']); // H-1229 COLL-131 (a): Chromium has a camera API
    await page.keyboard.press('Escape');
    expect(await stored(page)).toEqual(before);
  });

  test('COLL-133 (a) / AC 75 (375): the system Back closes the menu and stays on /collection', async ({ page }) => {
    await open(page, '/collection', PHONE);
    await fab(page).click();
    await expect(menu(page)).toBeVisible();
    await page.goBack();
    await expect(menu(page)).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe('/collection');
    await expect(page.locator('app-collection-tile').first()).toBeVisible();
  });

  test('COLL-133 (b), (c) / AC 76: keyboard: Enter opens on Paste; arrows, Tab, Home / End wrap through the pills and the x; Escape returns to the button', async ({ page }) => {
    await open(page);
    await fab(page).focus();
    await page.keyboard.press('Enter');
    const paste = page.getByRole('menuitem', { name: 'Paste' });
    const search = page.getByRole('menuitem', { name: 'Search for a card' });
    const scan = page.getByRole('menuitem', { name: 'Scan cards' }); // H-1229 COLL-134 (g): the fifth pill
    await expect(paste).toBeFocused();
    await expect(menu(page)).toHaveAttribute('aria-labelledby', 'add-menu-button');
    await expect(pills(page)).toHaveCount(5);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(search).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitem', { name: 'Set checklist' })).toBeFocused(); // H-1101 COLL-134 (h)
    await page.keyboard.press('ArrowDown');
    await expect(scan).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(twin(page)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(paste).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(twin(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(paste).toBeFocused();
    await page.keyboard.press('End');
    await expect(scan).toBeFocused();
    await page.keyboard.press('Home');
    await expect(paste).toBeFocused();
    // Nothing behind the menu takes focus: ten Tabs stay inside it.
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('app-add-menu'))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(menu(page)).toHaveCount(0);
    await expect(fab(page)).toBeFocused();
  });

  test('COLL-132 (b), (d) / AC 77: the empty state button opens the same menu above it, right-aligned; Escape returns to it; a dropped file opens the dialog, not the menu', async ({ page }) => {
    const empty: Seed = { ...seed, entries: { ...seed.entries } };
    delete empty.entries[STORAGE_KEYS.collection];
    await blockFirebase(page.context());
    await page.setViewportSize(DESKTOP);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedStorage(page, empty);
    await page.goto('/collection');
    const button = page.locator('app-empty-state button', { hasText: 'Add to your collection' });
    await expect(button).toBeVisible({ timeout: 20_000 });
    await expect(button).toHaveAttribute('aria-haspopup', 'menu');
    await expect(fab(page)).toHaveCount(0);
    const btnBox = (await button.boundingBox())!;
    await button.click();
    await expect(menu(page)).toBeVisible();
    const drawn = page.getByRole('button', { name: 'Add to your collection' });
    await expect(drawn).toHaveAttribute('aria-expanded', 'true');
    const drawnBox = (await drawn.boundingBox())!;
    expect(Math.abs(drawnBox.x - btnBox.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(drawnBox.y - btnBox.y)).toBeLessThanOrEqual(1);
    const last = (await pills(page).last().boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(drawnBox.y);
    expect(Math.abs(last.x + last.width - (btnBox.x + btnBox.width))).toBeLessThanOrEqual(1);
    await page.keyboard.press('Escape');
    await expect(menu(page)).toHaveCount(0);
    await expect(button).toBeFocused();

    // COLL-094 (i): a drop still opens the dialog with the file loaded; the menu never opens.
    await page.evaluate(() => {
      const dt = new DataTransfer();
      dt.items.add(new File(['3 Gust\n'], 'cards.txt', { type: 'text/plain' }));
      for (const type of ['dragenter', 'dragover', 'drop'])
        window.dispatchEvent(new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }));
    });
    await expect(page.locator('mat-dialog-container h2', { hasText: 'Add to your collection' })).toBeVisible();
    await expect(page.locator('mat-dialog-container textarea')).toHaveValue(/3 Gust/);
    await expect(menu(page)).toHaveCount(0);
  });

  test('COLL-132 (c) / AC 77: /collection?add=1 opens the menu once, focus on Paste, the address becomes /collection; a reload opens nothing', async ({ page }) => {
    await open(page, '/collection?add=1');
    await expect(menu(page)).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Paste' })).toBeFocused();
    expect(new URL(page.url()).search).toBe('');
    await page.keyboard.press('Escape');
    await expect(menu(page)).toHaveCount(0);
    // Closing pops the dialog's history entry (a client navigation); let it land before the reload.
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(300);
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe('/collection');
    await page.reload();
    await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(500);
    await expect(menu(page)).toHaveCount(0);
  });

  test('COLL-134 (a) / AC 78 / SPEC-003 AC 58: Paste opens the dialog on an empty, focused text box; Continue reviews as before; Cancel returns to the button', async ({ page }) => {
    await open(page);
    await fab(page).click();
    await page.getByRole('menuitem', { name: 'Paste' }).click();
    await expect(menu(page)).toHaveCount(0);
    const dialog = page.locator('mat-dialog-container');
    await expect(dialog.locator('h2')).toHaveText('Add to your collection');
    const box = dialog.locator('textarea');
    await expect(box).toHaveValue('');
    await expect(box).toBeFocused();
    await box.fill('3 Gust');
    await dialog.getByRole('button', { name: 'Continue' }).click();
    await expect(dialog.getByText('3 cards ready.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    // Sweep finding 14: a typed list asks "Discard your list?" first.
    await pressPauseOver(page);
    await page.getByRole('alertdialog', { name: 'Discard your list?' }).getByRole('button', { name: 'Discard' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(fab(page)).toBeFocused();
  });

  test('COLL-134 (b) / AC 79 / SPEC-003 AC 59: Import opens the picker (.csv, .txt, .xlsx); a .txt goes into the dialog; a .png opens it with its message; a cancel opens nothing', async ({ page }) => {
    await open(page);
    const before = await stored(page);
    await fab(page).click();
    let chooser = page.waitForEvent('filechooser');
    await page.getByRole('menuitem', { name: 'Import' }).click();
    let fc = await chooser;
    expect(await fc.element().getAttribute('accept')).toContain('.csv,.txt,.xlsx');
    await fc.setFiles({ name: 'binder.txt', mimeType: 'text/plain', buffer: Buffer.from("3 Gust\n1 Kai'Sa, Survivor") });
    const dialog = page.locator('mat-dialog-container');
    await expect(dialog.locator('h2')).toHaveText('Add to your collection');
    await expect(dialog.locator('textarea')).toHaveValue("3 Gust\n1 Kai'Sa, Survivor");
    await expect(dialog.getByText('binder.txt')).toBeVisible();
    await dialog.getByRole('button', { name: 'Continue' }).click();
    await expect(dialog.getByText('4 cards ready.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await pressPauseOver(page);
    await page.getByRole('alertdialog', { name: 'Discard your list?' }).getByRole('button', { name: 'Discard' }).click();
    await expect(dialog).toHaveCount(0);

    await fab(page).click();
    chooser = page.waitForEvent('filechooser');
    await page.getByRole('menuitem', { name: 'Import' }).click();
    fc = await chooser;
    await fc.setFiles({ name: 'scan.png', mimeType: 'image/png', buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]) });
    await expect(dialog.getByText("scan.png can't be imported. Use a .txt, .csv or .xlsx file.")).toBeVisible();
    await expect(dialog.locator('textarea')).toHaveValue('');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);

    // A cancelled picker: nothing opens, nothing is written, focus is on the floating button.
    await fab(page).click();
    chooser = page.waitForEvent('filechooser');
    await page.getByRole('menuitem', { name: 'Import' }).click();
    await chooser;
    await page.locator('input.add-file').dispatchEvent('cancel');
    await page.waitForTimeout(300);
    await expect(page.locator('mat-dialog-container')).toHaveCount(0);
    await expect(fab(page)).toBeFocused();
    expect(await stored(page)).toEqual(before);
  });
});

test.describe('H-1106 the add search (SPEC-014 SEARCH-065, AC 23; SPEC-007 AC 80; SPEC-003 AC 61, 63)', () => {
  async function openSearch(page: Page, size = DESKTOP): Promise<void> {
    await open(page, '/collection', size);
    await fab(page).click();
    await page.getByRole('menuitem', { name: 'Search for a card' }).click();
    await expect(page.locator('app-collection-add-dialog h2')).toHaveText('Search for a card');
  }
  const dlg = (page: Page) => page.locator('app-collection-add-dialog');
  const result = (page: Page, printingId: string) => dlg(page).locator(`li.result[data-printing="${printingId}"]`);

  test('COLL-134 (c) / AC 80 / SEARCH-065 AC 23a-23c (v0.6, AC 25e): per printing, full colour, focus in the search box, Domain / Type / Set / Variant, the Name / Set & number sort, nothing written', async ({ page }) => {
    await openSearch(page);
    const before = await stored(page);
    const box = dlg(page).getByRole('searchbox', { name: 'Search' });
    await expect(box).toBeFocused();
    await box.fill('kai\'sa, survivor');
    await expect(dlg(page).locator('li.result')).toHaveCount(3);
    await expect(dlg(page).locator('li.result .printing')).toHaveText(['OGN-039/298', 'OGN-039a/298 Alt Art', 'VEN-SP1/006 Special Alt']);
    await expect(dlg(page).locator('li.result .name').first()).toHaveText("Kai'Sa, Survivor");
    // 23b: the card number lands on that printing.
    await box.fill('OGN-039a');
    await expect(dlg(page).locator('li.result')).toHaveCount(1);
    await expect(result(page, 'OGN-039a/298')).toBeVisible();
    // 23a: cleared, the whole catalog, 60 results; more come by scrolling (SEARCH-083), so Show more cards is there but not seen.
    await box.fill('');
    await expect(dlg(page).locator('li.result')).toHaveCount(60);
    await expect(dlg(page).getByRole('button', { name: 'Show more cards' })).toHaveCSS('opacity', '0');
    // 23c: groups.
    await expect(dlg(page).locator('.row--groups .filter-button')).toHaveText([/Domain/, /Type/, /Set/, /Variant/, /More/]);
    await expect(dlg(page).locator('.sort-select')).toHaveText('Name'); // SEARCH-065 (c) v0.6
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe('/collection');
    expect(await stored(page)).toEqual(before);
  });

  test('SEARCH-065 AC 23d-23g / SPEC-003 AC 61, 63: the list is built first (badge, footer, Show list, steppers, Remove line), discard asks, Add <c> copies writes once with the printing kept', async ({ page }) => {
    await openSearch(page);
    const before = await stored(page);
    const box = dlg(page).getByRole('searchbox', { name: 'Search' });
    await box.fill("kai'sa, survivor");
    const base = result(page, 'OGN-039/298');
    const alt = result(page, 'OGN-039a/298');
    const footer = dlg(page).locator('.foot');
    await expect(footer.locator('.totals')).toHaveText('No cards yet');
    await expect(footer.locator('.commit')).toHaveText('Add 1 copy');
    await expect(footer.locator('.commit')).toBeDisabled();

    // 23j (1440, hover-capable pointer): hidden at rest, shown on hover and on keyboard focus of a result.
    await page.mouse.move(0, 0);
    await expect.poll(() => opacityOf(base.locator('.overlay'))).toBe(0);
    await base.hover();
    await expect.poll(() => opacityOf(base.locator('.overlay'))).toBe(1);
    await page.mouse.move(0, 0);
    await expect.poll(() => opacityOf(base.locator('.overlay'))).toBe(0);
    await base.locator('.half--add').focus();
    await expect.poll(() => opacityOf(base.locator('.overlay'))).toBe(1);
    await box.focus();
    await expect.poll(() => opacityOf(base.locator('.overlay'))).toBe(0);

    // 23d
    await base.hover();
    await base.locator('.half--add').click();
    await expect(base.locator('app-count-badge')).toHaveText('×1');
    await expectMiddleRight(base);
    await expect(base.locator('.half--remove')).toBeVisible();
    await expect(footer.locator('.totals')).toHaveText('1 copy of 1 card');
    await expect(footer.locator('.commit')).toHaveText('Add 1 copy');
    expect(await stored(page)).toEqual(before);
    await base.locator('.half--add').click();
    await base.locator('.half--add').click();
    await expect(base.locator('app-count-badge')).toHaveText('×3');
    await expect(footer.locator('.totals')).toHaveText('3 copies of 1 card');
    await expect(footer.locator('.commit')).toHaveText('Add 3 copies');
    await alt.hover();
    await alt.locator('.half--add').click();
    // Two printings of one card are one card (the import notice counts the same way).
    await expect(footer.locator('.totals')).toHaveText('4 copies of 1 card');
    await expect(footer.locator('.commit')).toHaveText('Add 4 copies');
    await base.hover();
    await base.locator('.half--remove').click();
    await expect(base.locator('app-count-badge')).toHaveText('×2');
    await expect(footer.locator('.totals')).toHaveText('3 copies of 1 card');

    // 23e
    await footer.getByRole('button', { name: 'Show list' }).click();
    const rows = footer.locator('.list-row .row-text');
    await expect(rows).toHaveText(["Kai'Sa, Survivor, OGN-039/298", "Kai'Sa, Survivor, OGN-039a/298"]);
    await expect(footer.locator('.list-row .row-count')).toHaveText(['2', '1']); // H-1212 B3: the count sits between the steppers
    await footer.locator('.list-row').first().locator('.step--up').click();
    await expect(base.locator('app-count-badge')).toHaveText('×3');
    await expect(footer.locator('.totals')).toHaveText('4 copies of 1 card');
    await footer.locator('.list-row').nth(1).getByRole('button', { name: 'Remove line' }).click();
    await expect(rows).toHaveText(["Kai'Sa, Survivor, OGN-039/298"]);
    await expect(footer.locator('.list-row .row-count')).toHaveText(['3']);
    await expect(alt.locator('app-count-badge .badge')).toHaveCount(0);
    await alt.hover();
    await alt.locator('.half--add').click();
    await expect(footer.locator('.totals')).toHaveText('4 copies of 1 card');
    await readyForShot(page);
    await page.mouse.move(0, 0);
    await page.screenshot({ path: `${SHOTS}/H-1106-search-1440.png` });

    // 23g: Close with a list asks first; Keep adding keeps everything.
    await footer.getByRole('button', { name: 'Close' }).click();
    const confirm = page.getByRole('alertdialog');
    await expect(confirm.locator('h2')).toHaveText('Discard your list?');
    await expect(confirm.getByText("4 copies of 1 card won't be added.")).toBeVisible();
    await expect(confirm.getByRole('button', { name: 'Keep adding' })).toBeFocused();
    await confirm.getByRole('button', { name: 'Keep adding' }).click();
    await expect(confirm).toHaveCount(0);
    await expect(footer.locator('.totals')).toHaveText('4 copies of 1 card');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await pressPauseOver(page);
    await page.getByRole('alertdialog').getByRole('button', { name: 'Keep adding' }).click();
    expect(await stored(page)).toEqual(before);

    // 23h / SPEC-003 AC 61, 63: one write, an Add, each copy under its printing; the notice with Undo; focus on the button.
    await footer.getByRole('button', { name: 'Add 4 copies' }).click();
    await expect(dlg(page)).toHaveCount(0);
    await expect(page.getByText('Added 4 copies of 1 card.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/collection');
    await expect(fab(page)).toBeFocused();
    const after = await stored(page);
    expect(after!.cards['kaisa survivor']).toEqual({ quantity: 4, byPrinting: { 'OGN-039/298': 3, 'OGN-039a/298': 1 } });
    // Everything else is unchanged.
    const rest = (c: StoredCollection | null) => Object.fromEntries(Object.entries(c!.cards).filter(([k]) => k !== 'kaisa survivor'));
    expect(rest(after)).toEqual(rest(before));
  });

  test('SEARCH-065 AC 23f, 23g: "You own <n>" under a printing you own; an empty list closes at once', async ({ page }) => {
    await openSearch(page);
    const before = await stored(page);
    const [owned] = Object.entries(before!.cards).flatMap(([, c]) => Object.entries(c.byPrinting).filter(([, n]) => n > 0));
    const box = dlg(page).getByRole('searchbox', { name: 'Search' });
    const code = owned[0].split('/')[0];
    await box.fill(code);
    await expect(result(page, owned[0]).locator('.owned')).toHaveText(`You own ${owned[1]}`);
    await result(page, owned[0]).hover();
    await result(page, owned[0]).locator('.half--add').click();
    await expect(result(page, owned[0]).locator('.owned')).toHaveText(`You own ${owned[1]}`);
    await result(page, owned[0]).locator('.half--remove').click();
    await dlg(page).getByRole('button', { name: 'Close' }).last().click();
    await expect(dlg(page)).toHaveCount(0);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(fab(page)).toBeFocused();
  });

  test('SEARCH-065 (e) / AC 23g (375): the system Back with a list asks first; Keep adding keeps the sheet, and Back asks again; Discard closes it, still on /collection', async ({ page }) => {
    await openSearch(page, PHONE);
    await dlg(page).getByRole('searchbox', { name: 'Search' }).fill("kai'sa, survivor");
    await result(page, 'OGN-039/298').locator('.half--add').click();
    await page.goBack();
    const confirm = page.getByRole('alertdialog');
    await expect(confirm.locator('h2')).toHaveText('Discard your list?');
    await confirm.getByRole('button', { name: 'Keep adding' }).click();
    await expect(confirm).toHaveCount(0);
    await expect(dlg(page)).toBeVisible();
    await expect(dlg(page).locator('.foot .totals')).toHaveText('1 copy of 1 card');
    await page.goBack();
    await expect(page.getByRole('alertdialog').locator('h2')).toHaveText('Discard your list?');
    await pressPauseOver(page);
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard' }).click();
    await expect(dlg(page)).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe('/collection');
  });

  /** SEARCH-065 AC 23d (WISH-024, as Wishlist AC 30): middle right, 4 px in, over the line between the halves, no tap. */
  async function expectMiddleRight(r: Locator): Promise<void> {
    const badge = r.locator('app-count-badge .badge');
    await expect(badge).toBeVisible();
    const face = (await r.locator('.face').boundingBox())!;
    const b = (await badge.boundingBox())!;
    expect(Math.abs(b.y + b.height / 2 - (face.y + face.height / 2))).toBeLessThanOrEqual(1);
    expect(Math.abs(face.x + face.width - (b.x + b.width) - 4)).toBeLessThanOrEqual(1);
    expect(await badge.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
    for (const half of [r.locator('.half--add .label'), r.locator('.half--remove .label')]) {
      const l = await half.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const x = range.getBoundingClientRect();
        return { x: x.x, y: x.y, w: x.width, h: x.height };
      });
      expect(b.x < l.x + l.w && l.x < b.x + b.width && b.y < l.y + l.h && l.y < b.y + b.height).toBe(false);
    }
  }

  test('SEARCH-065 / H-2125 (390): Show list, a short and a long name: the count buttons and Remove line stand under the name, in the same place on both lines', async ({ page }) => {
    await openSearch(page, PHONE_390);
    for (const [name, printingId] of [['Adaptatron', 'OGN-056/298'], ['Mask of Foresight', 'OGN-060/298']]) {
      await dlg(page).getByRole('searchbox', { name: 'Search' }).fill(name);
      await result(page, printingId).hover();
      await result(page, printingId).locator('.half--add').click();
      await expect(result(page, printingId).locator('app-count-badge')).toHaveText('×1');
    }
    await dlg(page).getByRole('button', { name: 'Show list' }).click();
    const lines = dlg(page).locator('.list-row');
    await expect(lines).toHaveCount(2);
    const places = await lines.evaluateAll((all) =>
      all.map((line) => {
        const top = line.getBoundingClientRect().top;
        const name = line.querySelector('.row-text')!.getBoundingClientRect();
        const buttons = [...line.querySelectorAll('.steppers button')].map((b) => b.getBoundingClientRect());
        return { below: buttons.every((b) => b.top >= name.bottom), at: buttons.map((b) => [Math.round(b.left), Math.round(b.top - top)]), inside: line.scrollWidth <= line.clientWidth };
      }),
    );
    expect(places.map((p) => [p.below, p.inside, p.at.length])).toEqual([[true, true, 3], [true, true, 3]]);
    // The second line has a border of 1 px above it.
    places[0].at.forEach(([left, top], i) => {
      expect(places[1].at[i][0]).toBe(left);
      expect(Math.abs(places[1].at[i][1] - top)).toBeLessThanOrEqual(1);
    });
  });

  test.describe('H-1109 on touch at 390 (SEARCH-065 v0.5.1, WISH-025 v0.2.4)', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: PHONE_390 });

    test('SEARCH-065 AC 23j (RJ on the Wishlist: "On the phone, it only shows the overlay when that card is in focus (the user taps the card). It goes away once focus is lost"): hidden at rest with the ×1 badge showing; the first tap only reveals; Add 1 adds and it stays; another card moves it; a tap outside or a scroll that starts on a card shows none; Tab still reveals', async ({ page }) => {
      await openSearch(page, PHONE_390);
      expect(await page.evaluate(() => matchMedia('(hover: none)').matches)).toBe(true);
      const before = await stored(page);
      const box = dlg(page).getByRole('searchbox', { name: 'Search' });
      await box.fill("kai'sa, survivor");
      const [base, alt] = [result(page, 'OGN-039/298'), result(page, 'OGN-039a/298')];
      const footer = dlg(page).locator('.foot');
      const shown = () => dlg(page).locator('li.result .overlay').evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity === '1').length);
      await box.blur();
      // Given: OGN-039a on the list at 1 (reveal, then Add 1), then a tap outside the cards.
      await alt.locator('.face').tap();
      await alt.locator('.half--add').tap();
      await expect(alt.locator('app-count-badge .badge')).toHaveText('×1');
      await footer.locator('.totals').tap();
      await expect.poll(shown).toBe(0);
      await expect(alt.locator('app-count-badge .badge')).toBeVisible();
      // The first tap on OGN-039 only reveals: nothing added, the footer unchanged.
      await base.locator('.face').tap();
      await expect.poll(() => opacityOf(base.locator('.overlay'))).toBe(1);
      await expect(base.locator('app-count-badge .badge')).toHaveCount(0);
      await expect(footer.locator('.totals')).toHaveText('1 copy of 1 card');
      // Add 1 on it: ×1, the overlay stays.
      await base.locator('.half--add').tap();
      await expect(base.locator('app-count-badge .badge')).toHaveText('×1');
      await expect(footer.locator('.totals')).toHaveText('2 copies of 1 card');
      await expect.poll(() => opacityOf(base.locator('.overlay'))).toBe(1);
      await expectMiddleRight(base);
      // A tap on OGN-039a moves the overlay there; nothing is added there; OGN-039 keeps ×1.
      await alt.locator('.face').tap();
      await expect.poll(() => opacityOf(alt.locator('.overlay'))).toBe(1);
      await expect.poll(() => opacityOf(base.locator('.overlay'))).toBe(0);
      await expect(alt.locator('app-count-badge .badge')).toHaveText('×1');
      await expect(base.locator('app-count-badge .badge')).toHaveText('×1');
      // A tap outside the cards hides it.
      await footer.locator('.totals').tap();
      await expect.poll(shown).toBe(0);
      // Keyboard (WISH-025 (e)): focus on Add 1 still reveals the card.
      await base.locator('.half--add').focus();
      await expect.poll(() => opacityOf(base.locator('.overlay'))).toBe(1);
      await footer.locator('.totals').tap();
      await box.blur();
      await expect.poll(shown).toBe(0);
      // A touch scroll that starts on a card reveals nothing (a scroll is no tap): the whole catalog scrolls.
      await box.fill('');
      await box.blur();
      await expect(dlg(page).locator('li.result')).toHaveCount(60);
      const first = dlg(page).locator('li.result').nth(1);
      const fb = (await first.locator('.face').boundingBox())!;
      const scrollTop = () => dlg(page).locator('.sheet-body').evaluate((e) => e.scrollTop);
      const top0 = await scrollTop();
      const cdp = await page.context().newCDPSession(page);
      const [x, y0] = [fb.x + fb.width / 2, fb.y + fb.height / 2];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
      for (let d = 10; d <= 200; d += 10) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - d }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(scrollTop).toBeGreaterThan(top0);
      await page.waitForTimeout(300);
      expect(await shown()).toBe(0);
      await expect(footer.locator('.totals')).toHaveText('2 copies of 1 card');
      expect(await stored(page)).toEqual(before);
    });

    test('H-1106 / H-1109 screenshots (390): the open menu and the search with a list, a tapped card showing its overlay', async ({ page }) => {
      await open(page, '/collection', PHONE_390);
      await readyForShot(page);
      await fab(page).click();
      await expect(menu(page)).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/H-1106-menu-390.png` });
      await page.getByRole('menuitem', { name: 'Search for a card' }).click();
      const box = dlg(page).getByRole('searchbox', { name: 'Search' });
      await box.fill("kai'sa, survivor");
      await box.blur();
      const base = result(page, 'OGN-039/298');
      const alt = result(page, 'OGN-039a/298');
      await base.locator('.face').tap();
      await base.locator('.half--add').tap();
      await base.locator('.half--add').tap();
      await alt.locator('.face').tap();
      await alt.locator('.half--add').tap();
      await dlg(page).getByRole('button', { name: 'Show list' }).tap();
      await expect(dlg(page).locator('.list-row')).toHaveCount(2);
      // SEARCH-065 AC 23j: the tapped card shows its overlay; the other keeps only its ×2.
      await base.locator('.face').tap();
      await expect.poll(() => opacityOf(base.locator('.overlay'))).toBe(1);
      await expect.poll(() => opacityOf(alt.locator('.overlay'))).toBe(0);
      await readyForShot(page);
      await page.screenshot({ path: `${SHOTS}/H-1106-search-390.png` });
    });
  });
});
