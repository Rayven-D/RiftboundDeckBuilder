/**
 * H-1144 (SPEC-007 0.35 COLL-027, ACs 84 to 87; RJ 2026-12-10: "let's start the bulk tagging now"; the rest *default,
 * proposed*, Open question 24): Select mode's Tags… and the bulk Tags dialog in a real browser on the Large test set,
 * signed in locally (fixtures), at 1440 and 390. Screenshots for RJ's review go to the test output folder, and to
 * H1144_SHOTS when it is set.
 */
import { expect, test, type Page } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import type { StoredTags, Tag } from '../src/app/shared/storage/records';
import { blockFirebase, buildSeed, noticeSettled, pressPauseOver, seedStorage } from './fixtures';

const SHOTS = process.env['H1144_SHOTS'];

/** Firebase is blocked, so a tag save raises "Couldn't sync." at the top at an unpredictable moment: dismiss it. */
function watchErrors(page: Page): string[] {
  const notice = page.locator('mat-snack-bar-container', { hasText: "Couldn't sync" });
  void page.addLocatorHandler(notice, async () => {
    await notice.getByRole('button').first().click({ timeout: 2_000 }).catch(() => undefined);
  });
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}
const realErrors = (errors: string[]) => errors.filter((e) => !/ERR_FAILED/.test(e));

const tag = (id: string, label: string, excludeFromDecks = false): Tag => ({
  id,
  label,
  key: label.toLowerCase(),
  colour: null,
  excludeFromDecks,
  createdAt: '2026-12-01T00:00:00.000Z',
});

async function open(page: Page, width: 1440 | 390, tags: StoredTags | null = null): Promise<void> {
  const seed = await buildSeed();
  seed.entries[STORAGE_KEYS.tags] = JSON.stringify(tags ?? { schemaVersion: 3, updatedAt: new Date().toISOString(), tags: [], assignments: {} });
  await seedStorage(page, seed);
  await page.setViewportSize(width === 390 ? { width: 390, height: 844 } : { width: 1440, height: 900 });
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
}

async function storedTags(page: Page): Promise<StoredTags> {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), STORAGE_KEYS.tags);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
  await page.screenshot({ path: test.info().outputPath(name) });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}` });
}

/**
 * Select mode on, the first two tiles selected; returns their entry ids (the tag targets). H-1174: each step waits on the
 * app's state (the tiles are checkboxes, each press checks its tile, the count line says 2), not on timing.
 */
async function selectTwo(page: Page, phone = false): Promise<string[]> {
  await page.getByRole('button', { name: phone ? 'Select cards' : 'Select', exact: true }).click();
  const tiles = page.locator('[data-entry]');
  const entries = [(await tiles.nth(0).getAttribute('data-entry'))!, (await tiles.nth(1).getAttribute('data-entry'))!];
  for (const [i, entry] of entries.entries()) {
    const tile = page.locator(`app-collection-tile button.tile[data-entry="${entry}"]`);
    await expect(tile).toHaveAttribute('aria-checked', 'false');
    await tile.click();
    await expect(tile).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('.selection-count')).toHaveText(new RegExp(`^${i + 1} (cards? )?selected`));
  }
  return entries;
}

test('COLL-027 AC 84, AC 87 (H-1144) 1440: Tags… in the bar, the dialog, Create “trade bait”, one write, notice with Undo, Select mode kept; keyboard', async ({
  page,
  context,
}) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await open(page, 1440);
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  const bar = page.locator('.selection-bar');
  // AC 84: the order, and the four actions aria-disabled with the reason at n = 0.
  await expect(bar.getByRole('button')).toHaveText(['Cancel', /Hide from friends|Show to friends/, 'Tags…', 'Move to…', 'Delete from collection…']);
  const tagsAction = bar.getByRole('button', { name: 'Tags…' });
  await expect(tagsAction).toHaveAttribute('aria-disabled', 'true');
  await expect(tagsAction).toHaveAccessibleDescription('Select at least one card.');
  await expect(tagsAction).toHaveAttribute('aria-haspopup', 'dialog');
  await page.getByRole('button', { name: 'Done', exact: true }).click();

  const entries = await selectTwo(page);
  await expect(page.locator('.selection-count')).toHaveText(/^2 cards selected, \d+ copies$/);
  const count = (await page.locator('.selection-count').textContent())!.trim();
  await expect(tagsAction).not.toHaveAttribute('aria-disabled', 'true');
  await tagsAction.click();

  const dialog = page.getByRole('dialog', { name: 'Tags for 2 cards' });
  await expect(dialog).toBeVisible();
  // COLL-130 (b): focus on the first field (the checked radio) once the dialog has opened.
  await expect(dialog.getByRole('radio', { name: 'Add' })).toBeFocused();
  await expect(dialog).not.toContainText('A tag goes on each printing'); // C17: the title says it
  await expect(dialog.getByRole('radio', { name: 'Add' })).toBeChecked();
  await expect(dialog.getByRole('radio', { name: 'Remove' })).not.toBeChecked();
  const combo = dialog.getByRole('combobox', { name: 'Tag' });
  const primary = dialog.getByRole('button', { name: 'Add to 2 cards' });
  await expect(primary).toHaveAttribute('aria-disabled', 'true');
  await expect(primary).toHaveAccessibleDescription('Pick a tag.');
  await combo.fill('trade bait');
  await expect(dialog.getByRole('option')).toHaveText(['Create “trade bait”']);
  await dialog.getByRole('option', { name: 'Create “trade bait”' }).click();
  await expect(dialog.locator('.chip-label')).toHaveText('trade bait');
  await expect(dialog.getByText('On 0 of 2 selected cards.')).toBeVisible();
  await expect(primary).not.toHaveAttribute('aria-disabled', 'true');
  expect((await storedTags(page)).tags).toEqual([]); // choosing writes nothing
  await shot(page, 'H-1144-bulk-tags-1440.png');

  await primary.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('mat-snack-bar-container', { hasText: 'Tag “trade bait” added to 2 cards.' })).toBeVisible();
  const stored = await storedTags(page);
  expect(stored.schemaVersion).toBe(3);
  expect(stored.tags).toHaveLength(1);
  expect(stored.tags[0]).toMatchObject({ label: 'trade bait', excludeFromDecks: false, colour: null });
  expect(stored.tags[0].id).toMatch(/^t_[0-9A-Za-z]{6}$/);
  expect(stored.assignments).toEqual({ [entries[0]]: [stored.tags[0].id], [entries[1]]: [stored.tags[0].id] });
  // COLL-027 (h): Select mode stays on with the same selection; focus on Tags….
  await expect(page.locator('.selection-count')).toHaveText(count);
  await expect(tagsAction).toBeFocused();
  // (j): no tile shows a tag.
  await expect(page.locator('app-collection-tile', { hasText: 'trade bait' })).toHaveCount(0);

  await noticeSettled(page);
  await page.locator('mat-snack-bar-container', { hasText: 'trade bait' }).getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await storedTags(page)).tags.length).toBe(0);
  expect((await storedTags(page)).assignments).toEqual({});

  // AC 87 keyboard: Tab reaches the radios, the combobox, the clear button and both buttons; Escape returns to Tags….
  await tagsAction.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('radio', { name: 'Add' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(dialog.getByRole('radio', { name: 'Remove' })).toBeChecked();
  await page.keyboard.press('ArrowUp');
  await expect(dialog.getByRole('radio', { name: 'Add' })).toBeChecked();
  // H-1750: the radio is checked before the Tag field is back (Remove has none); a Tab in between goes to Cancel.
  await expect(combo).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(combo).toBeFocused();
  await page.keyboard.type('x');
  await page.keyboard.press('Enter');
  // H-1174: Tab only once the pick's chip (and its Clear tag button) is in the dialog.
  await expect(dialog.locator('.chip-label')).toHaveText('x');
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Clear tag' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(primary).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(tagsAction).toBeFocused();
  expect(realErrors(errors)).toEqual([]);
});

test('COLL-027 AC 85, AC 86, AC 87 (H-1144) 1440: Remove lists in key order; the 20-tag skip; an excluded tag asks first', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  // Discover the first two entries, then seed tags on them.
  await open(page, 1440);
  const tiles = page.locator('[data-entry]');
  const [a, b] = [(await tiles.nth(0).getAttribute('data-entry'))!, (await tiles.nth(1).getAttribute('data-entry'))!];
  const fill = Array.from({ length: 20 }, (_, i) => tag(`t_f${String(i).padStart(5, '0')}`, `fill ${String(i).padStart(2, '0')}`));
  await open(page, 1440, {
    schemaVersion: 3,
    updatedAt: '2026-12-01T00:00:00.000Z',
    tags: [...fill, tag('t_sell00', 'Sell', true), tag('t_trade0', 'Trade bait')],
    assignments: { [a]: [fill[0].id, 't_trade0'], [b]: fill.map((t) => t.id) },
  });
  await selectTwo(page);
  const tagsAction = page.locator('.selection-bar').getByRole('button', { name: 'Tags…' });
  await tagsAction.click();
  const dialog = page.getByRole('dialog', { name: 'Tags for 2 cards' });

  // AC 85: Remove lists the carried tags in key order with "on k of n cards".
  await dialog.getByRole('radio', { name: 'Remove' }).check();
  await expect(dialog.locator('label[data-tag]').first()).toContainText('fill 00, On 2 of 2 cards');
  await expect(dialog.locator('label[data-tag]').last()).toContainText('Trade bait, On 1 of 2 cards');
  await expect(dialog.getByRole('button', { name: 'Remove from 2 cards' })).toHaveAttribute('aria-disabled', 'true');

  // AC 86 + AC 87: add the excluded Sell: b is at 20 and skipped; a changes, so it asks first.
  await dialog.getByRole('radio', { name: 'Add' }).check();
  await dialog.getByRole('combobox', { name: 'Tag' }).fill('sel');
  await dialog.getByRole('option', { name: 'Sell' }).click();
  await expect(dialog.getByText('Excluded from decks')).toBeVisible();
  await dialog.getByRole('button', { name: 'Add to 2 cards' }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText(/\d+ cop(y|ies) of 1 card will no longer count in your decks\./);
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await pressPauseOver(page);
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirm).toHaveCount(0);
  await expect(dialog).toBeVisible();
  expect((await storedTags(page)).assignments[a]).not.toContain('t_sell00');
  await pressPauseOver(page);
  await dialog.getByRole('button', { name: 'Add to 2 cards' }).click();
  await pressPauseOver(page);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Add tag' }).click();
  await expect(page.locator('mat-snack-bar-container', { hasText: 'Tag “Sell” added to 1 card. 1 already has 20 tags.' })).toBeVisible();
  const stored = await storedTags(page);
  expect(stored.assignments[a]).toContain('t_sell00');
  expect(stored.assignments[b]).toHaveLength(20);
  expect(stored.assignments[b]).not.toContain('t_sell00');
  expect(realErrors(errors)).toEqual([]);
});

test('COLL-027 AC 84 (H-1144) 390: Tags… is a 44 px icon button in the one row of bar buttons; the dialog is a bottom sheet with no label cut', async ({
  page,
  context,
}) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await open(page, 390);
  const entries = await selectTwo(page, true);
  const bar = page.locator('.selection-bar');
  const tagsAction = bar.getByRole('button', { name: 'Tags…' });
  await expect(tagsAction).toBeVisible();
  const box = (await tagsAction.boundingBox())!;
  expect(Math.round(box.width)).toBeGreaterThanOrEqual(44);
  expect(Math.round(box.height)).toBeGreaterThanOrEqual(44);
  // One row: every bar button shares a vertical centre (±2 px), stays on screen, and no text label is cut.
  // H-2182: Select all sits in the row above, beside the count.
  const rows = await bar.locator('.selection-actions').getByRole('button').evaluateAll((bs) =>
    bs.map((b) => {
      const r = b.getBoundingClientRect();
      return { mid: r.top + r.height / 2, right: r.right, cut: !b.classList.contains('bar-icon') && b.scrollWidth > b.clientWidth + 1 ? b.textContent?.trim() : false };
    }),
  );
  expect(rows).toHaveLength(5);
  for (const r of rows) {
    expect(Math.abs(r.mid - rows[0].mid)).toBeLessThanOrEqual(2);
    expect(r.cut).toBe(false);
    expect(r.right).toBeLessThanOrEqual(390);
  }
  await shot(page, 'H-1144-bar-390.png');

  await tagsAction.click();
  const dialog = page.getByRole('dialog', { name: 'Tags for 2 cards' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('radio', { name: 'Add' })).toBeFocused();
  await dialog.getByRole('combobox', { name: 'Tag' }).fill('trade bait');
  await pressPauseOver(page); // the option may lie where Tags… was pressed; fill() sends no key press
  await dialog.getByRole('option', { name: 'Create “trade bait”' }).click();
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
  // A bottom sheet: full width, flush with the bottom of the viewport.
  const sheet = (await page.locator('mat-dialog-container').boundingBox())!;
  expect(Math.round(sheet.y + sheet.height)).toBeGreaterThanOrEqual(843);
  expect(sheet.width).toBeGreaterThanOrEqual(370);
  const cut = await dialog.locator('button, label, h2, p').evaluateAll((els) =>
    els.filter((e) => !!e.textContent?.trim() && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent?.trim()),
  );
  expect(cut).toEqual([]);
  await shot(page, 'H-1144-bulk-tags-390.png');
  await dialog.getByRole('button', { name: 'Add to 2 cards' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('mat-snack-bar-container', { hasText: 'Tag “trade bait” added to 2 cards.' })).toBeVisible();
  const stored = await storedTags(page);
  expect(Object.keys(stored.assignments).sort()).toEqual([...entries].sort());
  await expect(tagsAction).toBeFocused();
  expect(realErrors(errors)).toEqual([]);
});
