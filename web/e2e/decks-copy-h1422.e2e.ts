/**
 * H-1422 (UI sweep 2026-12-13, RJ "Bugs + all copy as proposed"): the Decks pages after the copy and bug fixes, in a
 * real browser at 1440 and 390 on the Large test set (signed in locally, Firebase blocked). Exact accessible names for
 * the hidden-text changes (tile headings, the lock toggle's description, the Rule check "Show cards" buttons, the
 * history View buttons), no console errors on /decks, /decks/:id, /decks/:id/history, /decks/new, /decks/:id/edit and
 * the Import deck dialog. Set E2E_SHOTS to a folder to keep screenshots.
 */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

const SIZES = [
  { label: '1440', width: 1440, height: 900 },
  { label: '390', width: 390, height: 844 },
] as const;

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const shot = async (page: Page, name: string) => {
  const dir = process.env['E2E_SHOTS'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
};

/** blockFirebase aborts the Firebase requests on purpose (ERR_FAILED); nothing else may be logged. */
const real = (errors: string[]) => errors.filter((e) => !/ERR_FAILED/.test(e));

for (const size of SIZES) {
  test(`H-1422 (${size.label}): Decks list tile names are level-2 headings named by the deck; no lede, no locked hint`, async ({ page, context }) => {
    await blockFirebase(context);
    const errors = watchErrors(page);
    await page.setViewportSize({ width: size.width, height: size.height });
    await seedStorage(page, seed);
    await page.goto('/decks');
    await expect(page.locator('app-deck-tile').first()).toBeVisible({ timeout: 20_000 });
    const names = await page.locator('app-deck-tile .name-text').allTextContents();
    expect(names.length).toBeGreaterThan(0);
    // Decks finding 6: each tile name is exactly one h2 named by the deck (h1 → h2, no skip).
    for (const name of names) await expect(page.getByRole('heading', { level: 2, name: name.trim(), exact: true })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 3 })).toHaveCount(0);
    await expect(page.locator('.page-lede')).toHaveCount(0);
    await expect(page.getByText('Locked decks are under Locked.')).toHaveCount(0);
    await shot(page, `decks-${size.label}`);
    expect(real(errors)).toEqual([]);
  });

  test(`H-1422 (${size.label}): Deck detail: the lock toggle has no hidden description; Rule check "Show cards" buttons are named for their line`, async ({ page, context }) => {
    await blockFirebase(context);
    const errors = watchErrors(page);
    await page.setViewportSize({ width: size.width, height: size.height });
    await seedStorage(page, seed);
    await page.goto(`/decks/${OPEN_DECK_ID}`);
    const lock = page.locator('app-lock-actions button').first();
    await expect(lock).toBeVisible({ timeout: 20_000 });
    // DECK-C4 / Decks finding 1: the "Lock in needs every card available: n cards short" description is gone.
    await expect(lock).toHaveAccessibleName(/^(Lock|Unlock) deck$/);
    await expect(lock).toHaveAccessibleDescription('');
    await shot(page, `deck-detail-${size.label}`);
    await page.locator('.meta-line').getByRole('button', { name: 'Rule check' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // Decks finding 8: each toggle is "Show cards, <its line>", so no two share a name.
    const toggles = dialog.locator('button.toggle');
    const lines = await dialog.locator('app-not-checked-list > ul > li').evaluateAll((lis) =>
      lis.filter((li) => li.querySelector(':scope > button.toggle')).map((li) => (li.firstChild?.textContent ?? '').trim()),
    );
    expect(await toggles.count()).toBe(lines.length);
    for (let i = 0; i < lines.length; i++) await expect(toggles.nth(i)).toHaveAccessibleName(`Show cards, ${lines[i]}`);
    expect(new Set(lines).size).toBe(lines.length);
    await shot(page, `deck-detail-rule-check-${size.label}`);
    await page.keyboard.press('Escape');
    expect(real(errors)).toEqual([]);
  });

  test(`H-1422 (${size.label}): Version history: View buttons are "View version N"; no lede`, async ({ page, context }) => {
    await blockFirebase(context);
    const errors = watchErrors(page);
    await page.setViewportSize({ width: size.width, height: size.height });
    await seedStorage(page, seed);
    await page.goto(`/decks/${OPEN_DECK_ID}/history`);
    const rows = page.locator('li.version');
    await expect(rows.first()).toBeVisible({ timeout: 20_000 });
    const n = await rows.count();
    for (let i = 0; i < n; i++) {
      const version = n - i;
      await expect(rows.nth(i).getByRole('button', { name: `View version ${version}`, exact: true })).toHaveCount(1);
    }
    await expect(page.locator('header.history-header .lede')).toHaveCount(0);
    await shot(page, `history-${size.label}`);
    expect(real(errors)).toEqual([]);
  });

  test(`H-1422 (${size.label}): the editor (new and existing) and the Import deck dialog log no errors`, async ({ page, context }) => {
    await blockFirebase(context);
    const errors = watchErrors(page);
    await page.setViewportSize({ width: size.width, height: size.height });
    await seedStorage(page, seed);
    await page.goto('/decks/new?editor=full');
    await expect(page.locator('button.save')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.verdict')).toHaveCount(0); // Editor finding 3
    await shot(page, `editor-new-${size.label}`);
    await page.goto(`/decks/${OPEN_DECK_ID}/edit`);
    await expect(page.locator('button.save')).toBeVisible({ timeout: 20_000 });
    await shot(page, `editor-${size.label}`);
    await page.goto('/decks?import=1');
    const dialog = page.locator('mat-dialog-container');
    await expect(dialog.locator('h2')).toHaveText('Import deck', { timeout: 20_000 });
    await expect(dialog.locator('.lede')).toHaveText('Paste a deck list or upload a file.');
    await expect(dialog.locator('#import-format-hint')).toHaveCount(0);
    await dialog.locator('textarea').fill('Legend:\n1 Not A Real Legend\nMain Deck:\n3 Gust\nAshen Hauler 21');
    await expect(dialog.locator('.format-text')).toHaveText('Read as Section list.');
    await shot(page, `import-${size.label}`);
    await dialog.getByRole('button', { name: 'Continue' }).click();
    // Editor finding 7: the left-out note names the skipped line too (line 5 has no number).
    await expect(dialog.locator('.removed-note')).toContainText('line 5 (Ashen Hauler 21)', { timeout: 20_000 });
    await shot(page, `import-review-${size.label}`);
    expect(real(errors)).toEqual([]);
  });
}

for (const size of SIZES) {
  test(`H-1422 SHELL-C7 / OWN-066 (${size.label}): signed out, /decks/:id has no lede; the back link shows only at phone width`, async ({ page, context }) => {
    await blockFirebase(context);
    const errors = watchErrors(page);
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(`/decks/${OPEN_DECK_ID}`);
    await expect(page.locator('header.page-header h1')).toHaveText('Deck detail', { timeout: 20_000 });
    await expect(page.locator('header.page-header .page-lede')).toHaveCount(0);
    const back = page.locator('header.page-header app-back-link a.back-link');
    if (size.width < 640) await expect(back).toHaveAccessibleName('Back to Decks');
    else await expect(back).toBeHidden();
    await shot(page, `deck-detail-signed-out-${size.label}`);
    expect(real(errors)).toEqual([]);
  });
}
