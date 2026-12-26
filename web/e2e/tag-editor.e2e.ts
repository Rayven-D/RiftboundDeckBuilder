/**
 * H-1029 (SPEC-007 0.28 section P, COLL-126 to COLL-130, ACs 62 to 72; RJ 2026-12-09: "Bring the tag editor only to
 * collection"): the Collection tag editor in a real browser on the Large test set, signed in locally (fixtures), at 1440
 * and 390. The account starts with no tags (the seed's tag record is replaced by an empty one). Screenshots for RJ's
 * review go to the test output folder, and to H1029_SHOTS when it is set.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { generateLargeSample } from '../src/app/shared/collection/sample-data';
import type { StoredTags, Tag } from '../src/app/shared/storage/records';
import { standInPictures } from './card-pictures';
import { OPEN_DECK_ID, blockFirebase, buildSeed, pressPauseOver, seedStorage, type Seed } from './fixtures';

const SHOTS = process.env['H1029_SHOTS'];

/**
 * Firebase is blocked, so a tag save (a tracked store) raises "Couldn't sync." at the top at an unpredictable moment;
 * it can sit over the header row. Dismiss it before an action it covers (it is not what these tests check).
 */
async function dismissSyncNotice(page: Page): Promise<void> {
  const notice = page.locator('mat-snack-bar-container', { hasText: "Couldn't sync" });
  await page.addLocatorHandler(notice, async () => {
    await notice.getByRole('button').first().click({ timeout: 2_000 }).catch(() => undefined);
  });
}

function watchErrors(page: Page): string[] {
  void dismissSyncNotice(page);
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

interface Owned {
  entry: string;
  name: string;
  count: number;
}

/** The Large set with the given tag record (default: none), and the first owned printings with their names. */
async function seeded(
  tags: (owned: Owned[]) => StoredTags | null = () => null,
  opts: { wishlist?: number } = {},
): Promise<{ seed: Seed; owned: Owned[] }> {
  const seed = await buildSeed(opts);
  const catalog = generateLargeSample(5000).catalog;
  const owned: Owned[] = Object.entries(seed.collection.cards)
    .map(([cardKey, rec]) => {
      const pid = Object.keys(rec.byPrinting).find((p) => rec.byPrinting[p] > 0 && !!catalog.printings[p]);
      return pid ? { entry: `p:${pid}`, name: catalog.cards[cardKey].name, count: rec.byPrinting[pid] } : null;
    })
    .filter((x): x is Owned => x !== null);
  const record: StoredTags = tags(owned) ?? { schemaVersion: 3, updatedAt: new Date().toISOString(), tags: [], assignments: {} };
  seed.entries[STORAGE_KEYS.tags] = JSON.stringify(record);
  return { seed, owned };
}

async function storedTags(page: Page): Promise<StoredTags> {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), STORAGE_KEYS.tags);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: test.info().outputPath(name) });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}` });
}

/** Waits until every animation on the page has finished (the dialog or bottom sheet has settled) before a review shot. */
async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
}

/** H-1037 (WCAG 2.4.6): one "Your tags" heading (the h2 title); the list's heading is "Tags" (no "New tag" eyebrow, COLL-C5). */
async function oneYourTagsHeading(dialog: Locator): Promise<void> {
  await expect(dialog.getByRole('heading', { name: 'Your tags', exact: true })).toHaveCount(1);
  await expect(dialog.getByRole('heading', { name: 'Your tags', exact: true, level: 2 })).toBeVisible();
  await expect(dialog.getByRole('heading', { level: 3 })).toHaveText(['Tags']);
  await expect(dialog.getByRole('region', { name: 'Tags', exact: true }).locator('li.row').first()).toBeVisible();
}

async function openCollection(page: Page, width: number, url = '/collection'): Promise<void> {
  await page.setViewportSize(width === 390 ? { width: 390, height: 844 } : { width, height: 900 });
  await page.goto(url);
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
}

test('COLL-126 COLL-127 COLL-130 COLL-082 AC 62, AC 63, AC 71 (H-1029, H-1037) 1440: Tags beside Export CSV, Your tags dialog, create and name rules', async ({
  page,
  context,
}) => {
  await blockFirebase(context);
  await standInPictures(context);
  const errors = watchErrors(page);
  const { seed } = await seeded();
  await seedStorage(page, seed);
  await openCollection(page, 1440);

  // AC 62: a text button "Tags" beside Export CSV.
  const tags = page.getByRole('button', { name: 'Tags', exact: true });
  const exportCsv = page.getByRole('button', { name: 'Export CSV' });
  await expect(tags).toBeVisible();
  await expect(tags).toHaveAttribute('aria-haspopup', 'dialog');
  const [t, e] = [await tags.boundingBox(), await exportCsv.boundingBox()];
  expect(Math.abs(t!.y - e!.y)).toBeLessThanOrEqual(2);
  expect(t!.x + t!.width).toBeLessThanOrEqual(e!.x);

  await tags.click();
  const dialog = page.getByRole('dialog', { name: 'Your tags' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('No tags yet.')).toBeVisible();
  const name = dialog.getByLabel('Tag name');
  // COLL-130 (b): focus on the first field.
  await expect(name).toBeFocused();

  // AC 63: create normalizes; stored with a t_ id, no colour, flag off; listed with "No copies".
  await name.fill('  Trade   Binder ');
  await dialog.getByRole('button', { name: 'Create tag' }).click();
  const row = dialog.locator('li.row', { hasText: 'Trade Binder' });
  await expect(row).toBeVisible();
  await expect(row).toContainText('No copies');
  await expect(dialog.getByText('No tags yet.')).toHaveCount(0);
  let stored = await storedTags(page);
  expect(stored.schemaVersion).toBe(3);
  expect(stored.tags).toHaveLength(1);
  expect(stored.tags[0]).toMatchObject({ label: 'Trade Binder', key: 'trade binder', colour: null, excludeFromDecks: false });
  expect(stored.tags[0].id).toMatch(/^t_[0-9A-Za-z]{6}$/);
  const firstUpdatedAt = stored.updatedAt;

  // AC 63: a duplicate (case-insensitive) is refused with the existing label; COLL-130 (c): alert, describedby, invalid.
  await name.fill('trade binder');
  await dialog.getByRole('button', { name: 'Create tag' }).click();
  const alert = dialog.getByRole('alert');
  await expect(alert).toHaveText('You already have a tag called “Trade Binder”.');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  const describedBy = await name.getAttribute('aria-describedby');
  expect(describedBy).toBe(await alert.getAttribute('id'));
  await name.fill('');
  await dialog.getByRole('button', { name: 'Create tag' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Enter a tag name.');
  await name.fill('x'.repeat(41));
  await dialog.getByRole('button', { name: 'Create tag' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('A tag name can be at most 40 characters.');
  stored = await storedTags(page);
  expect(stored.tags).toHaveLength(1);
  expect(stored.updatedAt).toBe(firstUpdatedAt);

  // A second tag, excluded from decks on creation: the row shows the marker with text (COLL-082, COLL-130 (d)).
  await name.fill('Collector');
  // COLL-082: the New tag toggle "Exclude from decks" carries the help text as its description.
  const newSwitch = dialog.getByRole('switch', { name: 'Exclude from decks' }).first();
  const help = "Doesn't count as owned in decks.";
  await expect(dialog.getByText(help)).toBeVisible();
  await expect(newSwitch).toHaveAccessibleDescription(help);
  await expect(newSwitch).toHaveAttribute('aria-checked', 'false');
  await newSwitch.click();
  await dialog.getByRole('button', { name: 'Create tag' }).click();
  const collector = dialog.locator('li.row', { hasText: 'Collector' });
  await expect(collector.getByText('Excluded from decks')).toHaveCount(0); // COLL-C6: no marker, the switch shows it
  // COLL-082: the tag manager row has its own switch (on for Collector, off for Trade Binder); the marker is text and an
  // icon, not colour alone, and only on the excluded tag.
  await expect(collector.getByRole('switch', { name: 'Exclude from decks' })).toHaveAttribute('aria-checked', 'true');
  const trade = dialog.locator('li.row', { hasText: 'Trade Binder' });
  await expect(trade.getByRole('switch', { name: 'Exclude from decks' })).toHaveAttribute('aria-checked', 'false');
  await expect(trade.getByText('Excluded from decks')).toHaveCount(0);
  // COLL-127 (b): sorted by key: Collector before Trade Binder.
  await expect(dialog.locator('li.row .tag-label')).toHaveText(['Collector', 'Trade Binder']);
  // AC 70: no merge, colour or bulk control.
  await expect(dialog.getByRole('button', { name: /merge|colou?r|bulk/i })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Rename tag Collector' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Delete tag Collector' })).toBeVisible();
  await name.fill('');
  await oneYourTagsHeading(dialog);
  await settled(page);
  await shot(page, 'H-1029-your-tags-1440.png');

  // AC 71: keyboard only: Tab reaches the field, switch and buttons; Escape closes and focus returns to Tags.
  await name.focus();
  const reached = new Set<string>();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    reached.add(await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim() ?? ''));
  }
  expect([...reached].join('|')).toMatch(/Rename tag Trade Binder/);
  expect([...reached].join('|')).toMatch(/Delete tag Trade Binder/);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(tags).toBeFocused();
  expect(realErrors(errors)).toEqual([]);
});

test('COLL-026 COLL-128 COLL-129 AC 64, AC 65, AC 70, AC 71 (H-1029) 1440: Tags section of the card dialog, type-ahead, create on the fly', async ({
  page,
  context,
}) => {
  await blockFirebase(context);
  await standInPictures(context);
  const errors = watchErrors(page);
  const { seed, owned } = await seeded(() => ({
    schemaVersion: 3,
    updatedAt: '2026-12-01T00:00:00.000Z',
    tags: [tag('t_trade1', 'Trade Binder')],
    assignments: {},
  }));
  await seedStorage(page, seed);
  await openCollection(page, 1440);
  const a = owned[0];
  const tile = page.locator(`[data-entry="${a.entry}"]`);
  const tileName = await tile.getAttribute('aria-label');
  await tile.click();
  const dialog = page.getByRole('dialog', { name: a.name });
  // Desktop: the dialog focuses Close once it has opened (CardSheet); type after that, as a person would.
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
  const section = dialog.locator('app-card-tags');
  await expect(section.getByRole('heading', { name: 'Tags' })).toBeVisible();
  await expect(section.getByText('No tags yet.')).toHaveCount(0); // COLL-C3

  // AC 64: type "tra" and pick Trade Binder.
  const combo = section.getByRole('combobox', { name: 'Add a tag' });
  await combo.fill('tra');
  await expect(combo).toHaveAttribute('aria-expanded', 'true');
  const option = section.getByRole('option', { name: 'Trade Binder' });
  await expect(option).toBeVisible();
  await option.click();
  await expect(section.locator('li.chip')).toHaveText(['Trade Binder']);
  await expect(section.getByRole('button', { name: 'Remove tag Trade Binder' })).toBeVisible();
  await expect(section.getByRole('status')).toHaveText('Added tag “Trade Binder”.');
  let stored = await storedTags(page);
  expect(stored.assignments).toEqual({ [a.entry]: ['t_trade1'] });

  // AC 65: create on the fly with the keyboard (ArrowDown to "Create “…”", Enter).
  await combo.fill('Wishlist keeps');
  await expect(section.getByRole('option', { name: 'Create “Wishlist keeps”' })).toBeVisible();
  await combo.press('ArrowDown');
  await expect(combo).toHaveAttribute('aria-activedescendant', /.+/);
  await combo.press('Enter');
  await expect(section.locator('li.chip')).toHaveText(['Trade Binder', 'Wishlist keeps']);
  stored = await storedTags(page);
  const wk = stored.tags.find((t) => t.label === 'Wishlist keeps')!;
  expect(wk).toMatchObject({ excludeFromDecks: false, colour: null });
  expect(stored.assignments[a.entry]).toEqual(['t_trade1', wk.id]);
  await shot(page, 'H-1029-card-tags-1440.png');

  // AC 64: the next entry has its own tags ("No tags yet."); a tag on one target never shows on another.
  await dialog.getByRole('button', { name: 'Next card' }).click();
  await expect(section.getByText('No tags yet.')).toHaveCount(0);
  // AC 65: typed text equal to an existing key reuses it with Enter (no error, no second tag).
  await combo.fill('wishlist KEEPS');
  await combo.press('Enter');
  await expect(section.locator('li.chip')).toHaveText(['Wishlist keeps']);
  stored = await storedTags(page);
  expect(stored.tags.filter((t) => t.key === 'wishlist keeps')).toHaveLength(1);
  await dialog.getByRole('button', { name: 'Previous card' }).click();
  await expect(section.locator('li.chip')).toHaveText(['Trade Binder', 'Wishlist keeps']);

  // AC 64: remove; the count is unchanged (COLL-128 (e)).
  await section.getByRole('button', { name: 'Remove tag Trade Binder' }).click();
  await expect(section.locator('li.chip')).toHaveText(['Wishlist keeps']);
  await expect(section.getByRole('status')).toHaveText('Removed tag “Trade Binder”.');
  stored = await storedTags(page);
  expect(stored.assignments[a.entry]).toEqual([wk.id]);
  const collection = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), STORAGE_KEYS.collection);
  expect(collection.cards).toEqual(seed.collection.cards);

  // Escape with the list open closes the list only; the next Escape closes the dialog.
  await combo.fill('t');
  await expect(combo).toHaveAttribute('aria-expanded', 'true');
  await combo.press('Escape');
  await expect(combo).toHaveAttribute('aria-expanded', 'false');
  await expect(dialog).toBeVisible();
  await combo.press('Escape');
  await expect(dialog).toHaveCount(0);

  // AC 70: tiles show no tag and their accessible name is unchanged.
  await expect(tile).not.toContainText('Wishlist keeps');
  expect(await tile.getAttribute('aria-label')).toBe(tileName);
  // AC 70 (v0.35): Select mode's bar has only Cancel, Hide, Tags… (COLL-027), Move to… and Remove from collection.
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await tile.click();
  const bar = page.locator('.selection-bar');
  await expect(bar).toBeVisible();
  await expect(bar.getByRole('button')).toHaveText(['Cancel', /Hide from friends|Show to friends/, 'Tags…', 'Move to…', 'Delete from collection…']);
  expect(realErrors(errors)).toEqual([]);
});

test('COLL-127 COLL-129 AC 66, AC 67, AC 68 (H-1029) 1440: rename keeps the id and the filter; exclude asks; delete drops the filter in Collection and the deck editor', async ({
  page,
  context,
}) => {
  await blockFirebase(context);
  await standInPictures(context);
  const errors = watchErrors(page);
  let target = '';
  const { seed } = await seeded((owned) => {
    // A printing with 2 or more copies, so the exclude confirmation names copies.
    const two = owned.find((o) => o.count >= 2) ?? owned[0];
    target = two.entry;
    return {
      schemaVersion: 3,
      updatedAt: '2026-12-01T00:00:00.000Z',
      tags: [tag('t_trade1', 'Trade Binder'), tag('t_wish01', 'Wishlist keeps')],
      assignments: { [two.entry]: ['t_trade1'] },
    };
  });
  await seedStorage(page, seed);
  await openCollection(page, 1440, '/collection?tag=t_trade1');
  await expect(page.locator('app-collection-tile')).toHaveCount(1);
  const search = page.locator('app-card-search');
  await expect(search.getByRole('button', { name: 'Remove filter: Tag: Trade Binder' })).toBeVisible();

  // The deck editor in a second tab with Trade Binder selected (AC 68).
  const editor = await context.newPage();
  const editorErrors = watchErrors(editor);
  await editor.setViewportSize({ width: 1440, height: 900 });
  await editor.goto(`/decks/${OPEN_DECK_ID}/edit`);
  await expect(editor.locator('app-editor-result').first()).toBeVisible();
  const ebar = editor.locator('app-card-search');
  await ebar.locator('.filter-button[data-group="more"]').click();
  await editor.locator('.mat-mdc-menu-panel').getByRole('menuitemcheckbox', { name: /^Trade Binder/ }).click();
  await editor.keyboard.press('Escape');
  await expect(ebar.getByRole('button', { name: 'Remove filter: Tag: Trade Binder' })).toBeVisible();

  await page.bringToFront();
  await page.getByRole('button', { name: 'Tags', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Your tags' });
  const row = dialog.locator('li.row[data-tag="t_trade1"]');
  await expect(row).toContainText(/\d+ cop(y|ies)/);

  // AC 66: rename keeps the id; the filter chip and the URL follow.
  await dialog.getByRole('button', { name: 'Rename tag Trade Binder' }).click();
  const field = row.getByLabel('Tag name');
  await expect(field).toBeFocused();
  await field.fill('wishlist keeps');
  await row.getByRole('button', { name: 'Save' }).click();
  await expect(row.getByRole('alert')).toHaveText('You already have a tag called “Wishlist keeps”.');
  await field.fill('Binder A');
  await row.getByRole('button', { name: 'Save' }).click();
  await expect(row.locator('.tag-label')).toHaveText('Binder A');
  await expect(dialog.getByRole('button', { name: 'Rename tag Binder A' })).toBeFocused();
  let stored = await storedTags(page);
  expect(stored.tags.find((t) => t.id === 't_trade1')).toMatchObject({ label: 'Binder A', excludeFromDecks: false });
  expect(stored.assignments[target]).toEqual(['t_trade1']);
  // The page behind the dialog is aria-hidden while it is open.
  await expect(search.getByRole('button', { name: 'Remove filter: Tag: Binder A', includeHidden: true })).toBeVisible();
  await expect(page).toHaveURL(/tag=t_trade1/);

  // AC 67: the switch asks first (focus on Cancel); Cancel leaves the flag; Turn on sets it.
  const sw = row.getByRole('switch', { name: 'Exclude from decks' });
  await sw.click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText(/copies? of 1 card will no longer count in your decks\./);
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  expect((await storedTags(page)).tags.find((t) => t.id === 't_trade1')!.excludeFromDecks).toBe(false);
  await pressPauseOver(page);
  await sw.click();
  await pressPauseOver(page);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Turn on' }).click();
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await expect(row.getByText('Excluded from decks')).toHaveCount(0); // COLL-C6
  // AC 67: the card dialog follows with no re-import (COLL-103 (e)). COLL-C4 (UI sweep 2026-12-13): the "n not counted
  // in your decks" line is gone; the Where row's "Not used for decks: tagged <tag>" says it.
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.locator(`[data-entry="${target}"]`).click();
  const card = page.getByRole('dialog').first();
  await expect(card.getByText(/Not used for decks: tagged /).first()).toBeVisible();
  await expect(card.getByText(/not counted in your decks/)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await page.getByRole('button', { name: 'Tags', exact: true }).click();
  // A tag on no copy flips with no question.
  const wish = dialog.locator('li.row[data-tag="t_wish01"]').getByRole('switch', { name: 'Exclude from decks' });
  await wish.click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(wish).toHaveAttribute('aria-checked', 'true');

  // AC 68: delete asks (danger, focus on Cancel), names the cards and copies and the Decks effect; no Undo.
  await dialog.getByRole('button', { name: 'Delete tag Binder A' }).click();
  const del = page.getByRole('alertdialog', { name: 'Delete the tag “Binder A”?' });
  await expect(del).toContainText('Removed from 1 card.'); // C17
  await expect(del).toContainText(/cop(y|ies) will count in your decks again\./);
  await expect(del.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await pressPauseOver(page);
  await del.getByRole('button', { name: 'Delete tag' }).click();
  await expect(page.getByText('Tag “Binder A” deleted.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await expect(dialog.locator('li.row[data-tag="t_trade1"]')).toHaveCount(0);
  stored = await storedTags(page);
  expect(stored.tags.map((t) => t.id)).toEqual(['t_wish01']);
  expect(Object.values(stored.assignments).flat()).not.toContain('t_trade1');
  const collection = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), STORAGE_KEYS.collection);
  expect(collection.cards).toEqual(seed.collection.cards);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  // The Collection filter and URL lose the id with the COLL-062 notice.
  await expect(page.getByText('Some link filters were ignored.')).toBeVisible();
  await expect(page).not.toHaveURL(/tag=/);
  await expect(search.getByRole('button', { name: /^Remove filter: Tag:/ })).toHaveCount(0);

  // The deck editor (other tab) drops the selection with the same notice.
  await editor.bringToFront();
  await expect(ebar.getByRole('button', { name: /^Remove filter: Tag:/ })).toHaveCount(0);
  await expect(editor.getByText('1 filter value not found and was ignored')).toBeVisible();
  expect(realErrors(errors)).toEqual([]);
  expect(realErrors(editorErrors)).toEqual([]);
});

test('COLL-126 COLL-128 COLL-082 AC 62 (H-1029, H-1037) 390: Tags icon button beside Export CSV; dialog with one Your tags heading and card Tags section on a phone', async ({
  page,
  context,
}) => {
  await blockFirebase(context);
  await standInPictures(context);
  const errors = watchErrors(page);
  const { seed, owned } = await seeded(() => ({
    schemaVersion: 3,
    updatedAt: '2026-12-01T00:00:00.000Z',
    tags: [tag('t_trade1', 'Trade Binder'), tag('t_coll01', 'Collector', true)],
    assignments: {},
  }));
  await seedStorage(page, seed);
  await openCollection(page, 390);
  const tags = page.getByRole('button', { name: 'Tags', exact: true });
  await expect(tags).toBeVisible();
  const exportCsv = page.getByRole('button', { name: 'Export CSV' });
  const [t, e] = [await tags.boundingBox(), await exportCsv.boundingBox()];
  expect(Math.abs(t!.y - e!.y)).toBeLessThanOrEqual(2);
  expect(t!.width).toBeGreaterThanOrEqual(44);
  expect(t!.height).toBeGreaterThanOrEqual(44);
  await tags.click();
  const dialog = page.getByRole('dialog', { name: 'Your tags' });
  await expect(dialog.locator('li.row')).toHaveCount(2);
  await oneYourTagsHeading(dialog);
  await settled(page);
  await shot(page, 'H-1029-your-tags-390.png');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(tags).toBeFocused();

  await page.locator(`[data-entry="${owned[0].entry}"]`).click();
  const card = page.getByRole('dialog', { name: owned[0].name });
  const section = card.locator('app-card-tags');
  await section.scrollIntoViewIfNeeded();
  const combo = section.getByRole('combobox', { name: 'Add a tag' });
  await combo.fill('col');
  await section.getByRole('option', { name: 'Collector' }).click();
  await expect(section.locator('li.chip')).toContainText(['Collector']);
  await expect(section.locator('li.chip').getByText('Excluded from decks')).toBeVisible();
  await combo.fill('tr');
  await section.getByRole('option').last().scrollIntoViewIfNeeded();
  await shot(page, 'H-1029-card-tags-390.png');
  expect(realErrors(errors)).toEqual([]);
});

test('COLL-126 (c) AC 62 (H-1029): no Tags button on the unreadable-store banner; shown on the empty collection', async ({
  page,
  context,
}) => {
  await blockFirebase(context);
  await standInPictures(context);
  const { seed } = await seeded();
  // The COLL-071 banner: an unreadable collection record (newer schema).
  await seedStorage(page, { ...seed, entries: { ...seed.entries, [STORAGE_KEYS.collection]: JSON.stringify({ schemaVersion: 99 }) } });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/collection');
  await expect(page.getByRole('heading', { name: 'Collection', level: 1 })).toBeVisible();
  await expect(page.getByText(/couldn.t be read|can.t be read|newer version/i).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tags', exact: true })).toHaveCount(0);

  // The empty collection: Tags shows (tags do not need cards).
  const empty = { ...seed.entries };
  delete empty[STORAGE_KEYS.collection];
  await seedStorage(page, { ...seed, entries: empty });
  await page.goto('/collection');
  await expect(page.getByRole('heading', { name: 'Your collection is empty' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tags', exact: true })).toBeVisible();

  // The COLL-090 card-data banner is covered by collection-page.spec.ts (the catalog is a stub there).
});

test('COLL-129 AC 72 (H-1029): a second tab follows without a reload; a failed save shows the notice and the stored state', async ({
  page,
  context,
}) => {
  await blockFirebase(context);
  await standInPictures(context);
  const errors = watchErrors(page);
  const { seed } = await seeded();
  await seedStorage(page, seed);
  await openCollection(page, 1440);
  const other = await context.newPage();
  await other.setViewportSize({ width: 1440, height: 900 });
  await other.goto('/collection');
  await expect(other.locator('app-collection-tile').first()).toBeVisible();
  await other.getByRole('button', { name: 'Tags', exact: true }).click();
  const otherDialog = other.getByRole('dialog', { name: 'Your tags' });
  await expect(otherDialog.getByText('No tags yet.')).toBeVisible();

  await page.bringToFront();
  await page.getByRole('button', { name: 'Tags', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Your tags' });
  await dialog.getByLabel('Tag name').fill('Trade Binder');
  await dialog.getByRole('button', { name: 'Create tag' }).click();
  await expect(dialog.locator('li.row')).toHaveCount(1);
  await expect(otherDialog.locator('li.row', { hasText: 'Trade Binder' })).toBeVisible();

  // A failed save: localStorage refuses the tags key.
  await page.evaluate((key) => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === key) throw new DOMException('full', 'QuotaExceededError');
      return set.call(this, k, v);
    };
  }, STORAGE_KEYS.tags);
  await dialog.getByLabel('Tag name').fill('Collector');
  await dialog.getByRole('button', { name: 'Create tag' }).click();
  await expect(page.getByText("Your tags couldn't be saved.")).toBeVisible();
  await expect(dialog.locator('li.row')).toHaveCount(1);
  await expect(dialog.locator('li.row', { hasText: 'Collector' })).toHaveCount(0);
  expect((await storedTags(page)).tags.map((t) => t.label)).toEqual(['Trade Binder']);
  expect(realErrors(errors)).toEqual([]);
});

test('COLL-126 (a), (b) AC 69 / SPEC-015 COPY-044 (H-1029, H-1035): no tag editor on Wishlist, the deck editor, Deck detail, Decks, Home, the Move dialog or the folder dialogs; no parameter opens it', async ({
  page,
  context,
}) => {
  await blockFirebase(context);
  await standInPictures(context);
  const errors = watchErrors(page);
  const { seed } = await seeded((owned) => ({
    schemaVersion: 3,
    updatedAt: '2026-12-01T00:00:00.000Z',
    tags: [tag('t_trade1', 'Trade bait'), tag('t_coll01', 'Collector')],
    assignments: { [owned[0].entry]: ['t_trade1', 't_coll01'], [owned[1].entry]: ['t_trade1'] },
  }), { wishlist: 5 });
  await seedStorage(page, seed);
  await page.setViewportSize({ width: 1440, height: 900 });
  const noEditor = async (where: string) => {
    await expect(page.getByRole('button', { name: 'Tags', exact: true }), where).toHaveCount(0);
    await expect(page.getByRole('combobox', { name: 'Add a tag' }), where).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Remove tag / }), where).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Your tags' }), where).toHaveCount(0);
    await expect(page.locator('app-card-tags, app-tags-dialog'), where).toHaveCount(0);
  };

  await page.goto('/wishlist');
  await expect(page.locator('app-card-search').first()).toBeVisible();
  await noEditor('Wishlist');
  await page.getByRole('button', { name: 'Add cards' }).first().click();
  await expect(page.getByRole('dialog', { name: 'Add cards' })).toBeVisible();
  await noEditor('Wishlist add mode');
  await page.keyboard.press('Escape');

  await page.goto(`/decks/${OPEN_DECK_ID}/edit`);
  await expect(page.locator('app-editor-result').first()).toBeVisible();
  await noEditor('deck editor');
  // The deck editor's card search keeps the Your tags filter (SEARCH-036).
  await page.locator('app-card-search .filter-button[data-group="more"]').click();
  await expect(page.locator('.mat-mdc-menu-panel').getByText('Your tags', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('app-editor-result').first().locator('img, .name').first().click();
  await expect(page.getByRole('dialog').first()).toBeVisible();
  await noEditor('deck editor card dialog');
  await page.keyboard.press('Escape');

  await page.goto(`/decks/${OPEN_DECK_ID}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await noEditor('Deck detail');
  await page.goto('/decks');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await noEditor('Decks');
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await noEditor('Home');

  // No URL parameter opens the dialog.
  for (const q of ['tags=1', 'tag-editor=1', 'yourTags=1']) {
    await page.goto(`/collection?${q}`);
    await expect(page.locator('app-collection-tile').first()).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Your tags' })).toHaveCount(0);
  }
  // The Move dialog (SPEC-015) has no tag control either.
  await page.goto('/collection?in=none');
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  await page.locator('app-collection-tile').first().click();
  const card = page.getByRole('dialog').first();
  await card.getByRole('button', { name: 'Move…' }).click();
  await expect(page.getByRole('dialog').last()).toBeVisible();
  await expect(page.getByRole('dialog').last().getByRole('combobox', { name: 'Add a tag' })).toHaveCount(0);
  await expect(page.getByRole('dialog').last().locator('app-card-tags')).toHaveCount(0);
  await expect(page.getByRole('dialog').last().getByRole('switch', { name: 'Exclude from decks' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // COPY-044: the folder dialog (New folder in the places rail) has no tag control.
  await page.getByRole('navigation', { name: 'Collection places' }).getByRole('button', { name: 'New folder' }).click();
  const folder = page.getByRole('dialog');
  await expect(folder.getByRole('heading', { name: 'New folder' })).toBeVisible();
  await expect(folder.getByRole('combobox', { name: 'Add a tag' })).toHaveCount(0);
  await expect(folder.getByRole('switch', { name: 'Exclude from decks' })).toHaveCount(0);
  await expect(folder.getByText(/\btags?\b/i)).toHaveCount(0);
  await expect(folder.locator('app-card-tags, app-tags-dialog')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(realErrors(errors)).toEqual([]);
});
