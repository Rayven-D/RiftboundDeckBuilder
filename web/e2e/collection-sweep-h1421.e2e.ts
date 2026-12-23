/**
 * H-1421 (UI sweep 2026-12-13, Collection findings): the fixes a real browser has to show, on the Large test set
 * (signed-in look, Firebase blocked). Desktop 1440: the card dialog head stays put while its body scrolls (Dialog
 * Conventions §8, finding 4); focus returns to the folder ⋮ after Rename / Delete folder is cancelled (finding 1); the
 * Edit folder dialog leaves room above its footer rule (finding 10); the filtered count line counts cards (finding 3);
 * the folder card dialog says "Delete from collection…" (finding 12). Phone 390: the place name is readable (finding 7)
 * and the test-data banner buttons are 44 px (finding 8).
 */
import { expect, test, type Page } from '@playwright/test';
import { TEST_FOLDER_IDS } from '../src/app/shared/collection/test-ids';
import { blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

const BINDER = TEST_FOLDER_IDS[0]; // "Generated Binder"

async function open(page: Page, path: string, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await seedStorage(page, seed);
  await page.goto(path);
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
}

test('finding 4: desktop card dialog: title, Previous, Next and Close stay at the top while the body scrolls', async ({ page, context }) => {
  await blockFirebase(context);
  await open(page, '/collection', { width: 1440, height: 700 });
  await page.locator('app-collection-tile button').first().click();
  const dialog = page.locator('app-card-dialog');
  await expect(dialog).toBeVisible();
  const surface = page.locator('.card-dialog-panel .mat-mdc-dialog-surface');
  const head = dialog.locator('.head');
  await expect(head).not.toHaveClass(/head--scrolled/);
  const scrollable = await surface.evaluate((s) => s.scrollHeight > s.clientHeight + 50);
  expect(scrollable).toBe(true); // 700 px tall: the dialog has to scroll
  await surface.evaluate((s) => s.scrollTo({ top: s.scrollHeight }));
  await expect(head).toHaveClass(/head--scrolled/);
  // The dialog's opening move has to be over, or `top` is read on the way (H-1513: 35 px instead of 130).
  await page.locator('.card-dialog-panel').evaluate((p) => Promise.allSettled(p.getAnimations({ subtree: true }).map((a) => a.finished)));
  const top = (await surface.boundingBox())!.y;
  for (const name of ['Previous card', 'Next card', 'Close']) {
    const box = (await dialog.getByRole('button', { name, exact: true }).boundingBox())!;
    expect([name, box.y >= top - 1 && box.y < top + 80]).toEqual([name, true]);
  }
  const title = (await dialog.getByRole('heading', { level: 2 }).boundingBox())!;
  expect(title.y >= top - 1 && title.y < top + 80).toBe(true);
  // Nothing of the body shows through the head: its background is the surface colour.
  const bg = await head.evaluate((h) => getComputedStyle(h).backgroundColor);
  expect(bg).not.toBe('rgba(0, 0, 0, 0)');
});

test('finding 1: folder ⋮ → Rename → Escape, and → Delete folder → Cancel, return focus to "Folder actions for Generated Binder"', async ({ page, context }) => {
  await blockFirebase(context);
  await open(page, `/collection?in=${BINDER}`, { width: 1440, height: 900 });
  const more = page.getByRole('button', { name: 'Folder actions for Generated Binder', exact: true });
  await more.click();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(more).toBeFocused();

  await more.press('Enter');
  await page.getByRole('menuitem', { name: 'Delete folder' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(more).toBeFocused();
});

test('finding 10: the Edit folder dialog leaves room between its last line and the footer rule', async ({ page, context }) => {
  await blockFirebase(context);
  await open(page, `/collection?in=${BINDER}`, { width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Folder actions for Generated Binder', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  const dlg = page.locator('app-folder-dialog');
  await expect(dlg).toBeVisible();
  const gap = await dlg.evaluate((d) => {
    const form = d.querySelector('.form')!;
    const last = form.lastElementChild!.getBoundingClientRect().bottom;
    const actions = d.querySelector('.mat-mdc-dialog-actions')!.getBoundingClientRect().top;
    return actions - last;
  });
  expect(gap).toBeGreaterThanOrEqual(12); // it was 0 to 4 px before
});

test('findings 3 and 12: the filtered count line counts cards; the folder card dialog says "Delete from collection…"', async ({ page, context }) => {
  await blockFirebase(context);
  await open(page, `/collection?in=${BINDER}`, { width: 1440, height: 900 });
  await page.locator('app-collection-tile button').first().click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Delete from collection…', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto('/collection');
  await expect(page.locator('#count-line')).toHaveText(/ copies of 1,667 cards$/);
  await page.getByRole('searchbox').fill('Ashen Warden 1');
  // "Ashen Warden 1", "… 10", "… 100" … are several cards with three printings each: tiles never count.
  await expect(page.locator('#count-line')).toHaveText(/^Showing \d+ of 1,667 cards$/);
});

test('findings 7 and 8: phone 390: the place name reads in full ("Master collection", "Generated Binder"); banner buttons are 44 px', async ({
  page,
  context,
}) => {
  await blockFirebase(context);
  await open(page, '/collection', { width: 390, height: 844 });
  for (const [path, name] of [
    ['/collection', 'Master collection'],
    [`/collection?in=${BINDER}`, 'Generated Binder'],
  ] as const) {
    await page.goto(path);
    const switcher = page.getByRole('button', { name: `Location: ${name}`, exact: true });
    await expect(switcher).toBeVisible();
    const label = switcher.locator('.place-switcher-name');
    await expect(label).toHaveText(name);
    // Not cut: the whole name fits its box (it may wrap to a second line).
    const cut = await label.evaluate((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1);
    expect([name, cut]).toEqual([name, false]);
  }
  for (const name of ['Change set', 'Remove test data']) {
    const box = (await page.locator('.banner--test').getByRole('button', { name, exact: true }).boundingBox())!;
    expect([name, box.height >= 44]).toEqual([name, true]);
  }
});
