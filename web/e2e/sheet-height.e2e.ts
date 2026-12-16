/**
 * H-1300 (SPEC-005 OWN-163, AC 92; RJ 2026-12-09 "Same cap, fit content"): one phone sheet height for every dialog.
 * At 390 x 844 every tall sheet (Add cards, Decks Filters, Import deck, Add to your collection, Search for a card,
 * New folder, a card dialog) has the same top (12 px) and its bottom on 844; a content-height dialog (Delete deck, the place sheet) has its
 * top at or below that and is exactly as tall as its content. At 1440 x 900 the dialogs keep their OWN-154 sizes.
 * The 47 px notch clause can't be emulated in Chromium (env(safe-area-inset-top) is 0); the shared token that carries
 * it is checked in src/tooling/sheet-height.spec.ts. Screenshots go to test-results/H-1300/.
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

const TOP = 12;
const H = 844;
const SHOTS = resolve(process.cwd(), 'test-results', 'H-1300');

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
  mkdirSync(SHOTS, { recursive: true });
});

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

interface Box {
  top: number;
  bottom: number;
  height: number;
  /** Surface padding + its children's heights (the handle and the dialog's own element). */
  content: number;
  scrolls: boolean;
}

/** The topmost dialog pane, once its slide has settled (two equal reads 150 ms apart). */
async function topPane(page: Page): Promise<Box> {
  const read = () =>
    page.evaluate(() => {
      const panes = [...document.querySelectorAll<HTMLElement>('.cdk-overlay-pane')].filter((p) => p.querySelector('.mat-mdc-dialog-surface'));
      const pane = panes[panes.length - 1]!;
      const r = pane.getBoundingClientRect();
      const surface = pane.querySelector<HTMLElement>('.mat-mdc-dialog-surface')!;
      const cs = getComputedStyle(surface);
      // The surface's own children, looking through `display: contents` wrappers (Material's component host).
      const kidsOf = (el: Element): Element[] =>
        [...el.children].flatMap((c) => (getComputedStyle(c).display === 'contents' ? kidsOf(c) : [c]));
      const kids = kidsOf(surface).reduce((n, c) => n + c.getBoundingClientRect().height, 0);
      const content = kids + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      // Something inside scrolls (the dialog content, or a sheet's own scroll body).
      const scrolls = [...pane.querySelectorAll<HTMLElement>('*')].some(
        (e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1,
      );
      return {
        top: r.top,
        bottom: r.bottom,
        height: r.height,
        content,
        scrolls,
      };
    });
  let last = await read();
  await expect
    .poll(async () => {
      await page.waitForTimeout(150);
      const now = await read();
      const same = Math.abs(now.top - last.top) < 0.5 && Math.abs(now.height - last.height) < 0.5;
      last = now;
      return same;
    })
    .toBe(true);
  return last;
}

async function expectTall(page: Page, name: string): Promise<number> {
  const b = await topPane(page);
  expect(Math.abs(b.top - TOP), `${name} top ${b.top}`).toBeLessThanOrEqual(1);
  expect(Math.abs(b.bottom - H), `${name} bottom ${b.bottom}`).toBeLessThanOrEqual(1);
  return b.top;
}

async function expectFitsContent(page: Page, name: string): Promise<void> {
  const b = await topPane(page);
  expect(b.top, `${name} top ${b.top}`).toBeGreaterThanOrEqual(TOP - 1);
  expect(Math.abs(b.bottom - H), `${name} bottom ${b.bottom}`).toBeLessThanOrEqual(1);
  expect(Math.abs(b.height - b.content), `${name} height ${b.height} vs content ${b.content}`).toBeLessThanOrEqual(1);
}

/** The blocked sync's "Couldn't sync" notice (blockFirebase) sits over a sheet's head: dismiss it before a screenshot. */
async function dismissNotice(page: Page): Promise<void> {
  const ok = page.locator('mat-snack-bar-container').getByRole('button', { name: 'OK' });
  if ((await ok.count()) === 0) return;
  await ok.first().click();
  await expect(page.locator('mat-snack-bar-container')).toHaveCount(0);
  await page.waitForTimeout(300);
}

const shot = async (page: Page, name: string) => {
  await dismissNotice(page);
  await page.screenshot({ path: resolve(SHOTS, `${name}.png`) });
};

/** The location button opens the "Show" sheet (keyboard: the blocked sync's notice can sit over the heading row). */
async function openShow(page: Page): Promise<void> {
  await expect(async () => {
    await page.getByRole('button', { name: /^Location: / }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Show' })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
}

async function closeAll(page: Page): Promise<void> {
  for (let i = 0; i < 3 && (await page.locator('mat-dialog-container').count()) > 0; i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
  await expect(page.locator('mat-dialog-container')).toHaveCount(0);
}

test('OWN-163 (a) / SPEC-005 AC 92 / SEARCH-065 (a): at 390 x 844 every tall sheet (Search for a card included) has the same top (12 px) and its bottom on 844', async ({ page, context }) => {
  test.setTimeout(180_000);
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 390, height: H });
  await seedStorage(page, seed);
  const tops: Record<string, number> = {};

  // Add cards in a new deck's editor, then a card's details over it (EditorCardDialog).
  await page.goto('/decks/new');
  await page.getByRole('button', { name: 'Add cards' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.locator('app-editor-result').first()).toBeVisible();
  tops['Add cards'] = await expectTall(page, 'Add cards');
  await shot(page, 'add-cards-sheet');
  await sheet.locator('app-editor-result button.body').first().click();
  await expect(page.getByRole('dialog')).toHaveCount(2);
  tops['Editor card dialog'] = await expectTall(page, 'Editor card dialog');
  await shot(page, 'editor-card-dialog');
  await closeAll(page);

  // Decks Filters (OWN-105 (a)).
  await page.goto('/decks');
  await expect(page.locator('a.deck-tile').first()).toBeVisible();
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Filters' })).toBeVisible();
  tops['Decks Filters'] = await expectTall(page, 'Decks Filters');
  await shot(page, 'decks-filters');
  await closeAll(page);

  // Import deck (DECK-103), from the Add deck sheet.
  await page.locator('app-page-fab button').click();
  await page.getByRole('dialog').locator('button.option', { hasText: 'Import deck' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Import deck' })).toBeVisible();
  tops['Import deck'] = await expectTall(page, 'Import deck');
  await expect(page.locator('.import-deck-panel .dialog-sheet-handle')).toHaveCount(0); // OWN-153 (f): no handle
  await shot(page, 'import-deck');
  await closeAll(page);

  // Collection: a card dialog, Add to your collection (COLL-094 (k)), New folder (COLL-114).
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  await page.locator('app-collection-tile button').first().click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Where your copies are' })).toBeVisible();
  tops['Collection card dialog'] = await expectTall(page, 'Collection card dialog');
  await shot(page, 'collection-card-dialog');
  await closeAll(page);

  // New folder, from the "Show" sheet (keyboard: the blocked sync's notice can sit over the heading row).
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  await openShow(page);
  await page.getByRole('dialog').getByRole('button', { name: 'New folder' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'New folder' })).toBeVisible();
  tops['New folder'] = await expectTall(page, 'New folder');
  // The form fills the tall sheet: its actions sit at the sheet's bottom, with no empty band under them.
  const actions = await page.locator('.tall-sheet-panel .mat-mdc-dialog-actions').boundingBox();
  expect(H - (actions!.y + actions!.height)).toBeLessThanOrEqual(1);
  await shot(page, 'new-folder');
  await closeAll(page);

  // Add to your collection (COLL-094 (k)): the test data asks to be removed first, so the signed-in look with no cards.
  const signedInOnly = { [STORAGE_KEYS.syncLog]: seed.entries[STORAGE_KEYS.syncLog]! };
  await seedStorage(page, { ...seed, entries: signedInOnly });
  // H-1112: the button opens the Add menu (SPEC-007 COLL-131); its Paste item opens the dialog (COLL-134 (a)).
  await page.goto('/collection');
  await page.getByRole('button', { name: 'Add to your collection' }).first().click();
  // H-1421 (COPY-094 v0.8: no migration notice without decks): the offline "Couldn't sync" snackbar can sit over the menu
  // at 390, so the item is picked with the keyboard; this test measures the sheet, not the menu.
  await page.getByRole('menuitem', { name: 'Paste' }).press('Enter');
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Add to your collection' })).toBeVisible();
  tops['Add to your collection'] = await expectTall(page, 'Add to your collection');
  await expect(page.locator('.import-deck-panel .dialog-sheet-handle')).toHaveCount(0);
  await shot(page, 'add-to-your-collection');
  await closeAll(page);

  // Search for a card (SPEC-014 SEARCH-065 (a), COLL-134 (c)): also an OWN-163 (a) tall sheet, from the menu's last item.
  await page.getByRole('button', { name: 'Add to your collection' }).first().click();
  await page.getByRole('menuitem', { name: 'Search for a card' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Search for a card' })).toBeVisible();
  tops['Search for a card'] = await expectTall(page, 'Search for a card');
  await shot(page, 'search-for-a-card');
  await closeAll(page);

  const values = Object.values(tops);
  expect(Math.max(...values) - Math.min(...values), JSON.stringify(tops)).toBeLessThanOrEqual(1);
  expect(Math.min(...values)).toBeGreaterThan(0); // none edge to edge
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('OWN-163 (b), (d) / SPEC-005 AC 92: at 390 x 844 Delete deck and the place sheet fit their content, top at or below 12 px', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 390, height: H });
  await seedStorage(page, seed);

  await page.goto(`/decks/${OPEN_DECK_ID}`);
  await page.getByRole('button', { name: 'More actions' }).first().click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expectFitsContent(page, 'Delete deck');
  await shot(page, 'delete-confirm');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('mat-dialog-container')).toHaveCount(0);

  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  await openShow(page);
  await expectFitsContent(page, 'Place sheet');
  await shot(page, 'place-sheet');
  await closeAll(page);
  expect(errors.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('OWN-163 (b) / SPEC-005 AC 92: a content taller than the cap scrolls inside with the top still at 12 px', async ({ page, context }) => {
  await blockFirebase(context);
  await page.setViewportSize({ width: 390, height: 340 });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  await openShow(page);
  const b = await topPane(page);
  // The place sheet at 340 px: taller content than the cap, so it stops at the 12 px top and scrolls inside.
  expect(Math.abs(b.top - TOP)).toBeLessThanOrEqual(1);
  expect(Math.abs(b.bottom - 340)).toBeLessThanOrEqual(1);
  expect(b.scrolls).toBe(true);
});

test('OWN-163 (g) / SPEC-005 AC 92: at 1440 x 900 the Delete deck confirmation keeps its OWN-154 small width (28rem)', async ({ page, context }) => {
  await blockFirebase(context);
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedStorage(page, seed);
  await page.goto(`/decks/${OPEN_DECK_ID}`);
  await page.getByRole('button', { name: 'More actions' }).first().click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  const b = await topPane(page);
  const w = await page.evaluate(() => document.querySelector('.cdk-overlay-pane:has(.mat-mdc-dialog-surface)')!.getBoundingClientRect().width);
  expect(w).toBe(448);
  expect(b.top).toBeGreaterThan(TOP + 50); // centred, not a sheet
  expect(await page.locator('.dialog-sheet-panel, .tall-sheet-panel .dialog-sheet-handle').count()).toBe(0);
});
