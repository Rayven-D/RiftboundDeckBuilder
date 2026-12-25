/**
 * H-1471 (SPEC-007 0.43 COLL-136, ACs 89 to 91; SPEC-005 0.45 OWN-171, AC 95; RJ 2026-12-14): Previous card / Next
 * card in the Collection card dialog and the phone sheet over the tiles shown (sort, search, place), and the card art
 * in full colour in every deck card details view. Real browser on the Large test set (signed-in look, Firebase
 * blocked; fixtures.ts). The friend pages (SPEC-018 FRND-071, ACs 26 to 28) are in friends-two-user.emu.ts.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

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
const realErrors = (errors: string[]) => errors.filter((e) => !/ERR_FAILED|Couldn't sync/.test(e));

async function start(page: Page, path: string, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await seedStorage(page, seed);
  await page.goto(path);
  // Firebase is blocked: "Couldn't sync." can show at any moment over the dialog's head; it is not what is checked here.
  await page.addStyleTag({ content: 'mat-snack-bar-container { display: none !important; }' });
}

const tiles = (page: Page) => page.locator('app-collection-tile button[data-entry]');
const dialog = (page: Page) => page.locator('app-card-dialog');
const title = (page: Page) => dialog(page).locator('h2.title');
const head = (page: Page, name: string) => dialog(page).locator('.head-actions').getByRole('button', { name, exact: true });
const bar = (page: Page, name: string) => dialog(page).locator('.step-bar').getByRole('button', { name, exact: true });

/** The tiles' names in grid order (the accessible name starts with the card name and a comma). */
async function tileNames(page: Page, n: number): Promise<string[]> {
  const labels = await tiles(page).evaluateAll((bs, n) => bs.slice(0, n).map((b) => b.getAttribute('aria-label') ?? ''), n);
  return labels;
}
const startsWithName = (label: string, name: string) => label === name || label.startsWith(`${name},`);

async function expectTitleOf(page: Page, label: string): Promise<void> {
  await expect.poll(async () => startsWithName(label, ((await title(page).textContent()) ?? '').trim())).toBe(true);
}

test('COLL-136 AC 89: desktop 1440, Previous / Next step through the tiles shown in place, the ends disabled, `[` / `]`, focus on the tile last shown', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await start(page, '/collection', { width: 1440, height: 900 });
  await expect(tiles(page).first()).toBeVisible();
  const labels = await tileNames(page, 4);
  const ids = await tiles(page).evaluateAll((bs) => bs.slice(0, 4).map((b) => b.getAttribute('data-entry')));
  await tiles(page).first().click();
  await expect(dialog(page)).toBeVisible();
  await expectTitleOf(page, labels[0]);
  await expect(head(page, 'Previous card')).toBeDisabled();
  await expect(head(page, 'Next card')).toBeEnabled();
  const before = await page.evaluate(() => history.length);
  // Scroll the body, step: the same dialog (no history entry) shows the next tile from its top.
  await dialog(page).locator('.sheet-body').evaluate((el) => (el.scrollTop = 200));
  await head(page, 'Next card').click();
  await expectTitleOf(page, labels[1]);
  expect(await page.evaluate(() => history.length)).toBe(before);
  await expect(page.locator('app-card-dialog')).toHaveCount(1);
  await page.keyboard.press(']');
  await expectTitleOf(page, labels[2]);
  await page.keyboard.press('[');
  await expectTitleOf(page, labels[1]);
  await page.keyboard.press(']');
  await page.keyboard.press(']');
  await expectTitleOf(page, labels[3]);
  // COLL-136 (g): Escape returns focus to the tile of the card last shown, not the tile first pressed.
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator(`app-collection-tile button[data-entry="${ids[3]}"]`)).toBeFocused();
  expect(realErrors(errors)).toEqual([]);
});

test('COLL-136 AC 89: the sequence follows the sort and the search; with one tile shown both buttons are disabled', async ({ page, context }) => {
  await blockFirebase(context);
  await start(page, '/collection?sort=name', { width: 1440, height: 900 });
  await expect(tiles(page).first()).toBeVisible();
  const byName = await tileNames(page, 3);
  await tiles(page).first().click();
  await expectTitleOf(page, byName[0]);
  // The printing code ("GEN-012"): a search for it leaves a few tiles (the grid is virtual, so a short list is used).
  const code = await dialog(page).locator('p.printing').evaluate((p) => (p.firstChild?.textContent ?? '').trim().split(' ')[0]);
  await expect(head(page, 'Previous card')).toBeDisabled();
  await head(page, 'Next card').click();
  await expectTitleOf(page, byName[1]);
  await head(page, 'Next card').click();
  await expectTitleOf(page, byName[2]);
  await page.keyboard.press('Escape');

  // A search: only the tiles it leaves are stepped through; on the last one Next is disabled (no wrap); with one tile
  // both are disabled.
  await page.goto(`/collection?q=${encodeURIComponent(code)}`);
  await page.addStyleTag({ content: 'mat-snack-bar-container { display: none !important; }' });
  await expect(tiles(page).first()).toBeVisible();
  await expect(page.locator('#count-line')).toContainText('Showing');
  const count = await tiles(page).count();
  // The count line counts distinct cards, not printings (UI sweep 2026-12-13 Collection finding 3, H-1421), so a code
  // with an alt-art printing ("GNA-081" and "GNA-081a") shows "Showing 1" over two tiles.
  const cards = Number(/Showing (\d+)/.exec((await page.locator('#count-line').textContent()) ?? '')?.[1]);
  expect(cards).toBeGreaterThanOrEqual(1);
  expect(cards).toBeLessThanOrEqual(count);
  const shown = await tileNames(page, count);
  await tiles(page).last().click();
  await expectTitleOf(page, shown[count - 1]);
  await expect(head(page, 'Next card')).toBeDisabled();
  if (count === 1) {
    await expect(head(page, 'Previous card')).toBeDisabled();
  } else {
    await head(page, 'Previous card').click();
    await expectTitleOf(page, shown[count - 2]);
  }
});

test('COLL-136 AC 90: in a place (a folder) the sequence is that place\'s tiles only', async ({ page, context }) => {
  await blockFirebase(context);
  await start(page, '/collection', { width: 1440, height: 900 });
  await expect(tiles(page).first()).toBeVisible();
  await page.getByRole('navigation', { name: 'Collection places' }).getByRole('link', { name: /^Generated Binder, / }).click();
  await expect(page).toHaveURL(/in=/);
  await expect(page.getByRole('heading', { level: 2, name: 'Generated Binder', exact: true })).toBeVisible();
  const count = await tiles(page).count();
  expect(count).toBeGreaterThan(1);
  const labels = await tileNames(page, count);
  await tiles(page).first().click();
  await expectTitleOf(page, labels[0]);
  await expect(head(page, 'Previous card')).toBeDisabled();
  for (let i = 1; i < Math.min(count, 4); i++) {
    await head(page, 'Next card').click();
    await expectTitleOf(page, labels[i]);
  }
  await page.keyboard.press('Escape');
  await tiles(page).last().click();
  await expectTitleOf(page, labels[count - 1]);
  await expect(head(page, 'Next card')).toBeDisabled();
});

test('COLL-136 AC 91: a live change: the open card leaves the place, the dialog stays with both buttons disabled; Escape focuses the nearest tile', async ({ page, context }) => {
  await blockFirebase(context);
  await start(page, '/collection', { width: 1440, height: 900 });
  await expect(tiles(page).first()).toBeVisible();
  await page.getByRole('navigation', { name: 'Collection places' }).getByRole('link', { name: /^Generated Binder, / }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Generated Binder', exact: true })).toBeVisible();
  const count = await tiles(page).count();
  const labels = await tileNames(page, count);
  await tiles(page).nth(1).click();
  await expectTitleOf(page, labels[1]);
  await expect(head(page, 'Previous card')).toBeEnabled();
  // Remove every copy of it from the folder (they go to Card Inbox): still owned, no longer a tile here.
  await dialog(page).getByRole('button', { name: 'Remove from folder' }).click();
  const panel = dialog(page).getByRole('group', { name: 'Remove how many?' });
  // Several copies here: "Remove how many?" first (it may take a frame to show); one copy: removed at once.
  await expect.poll(async () => (await panel.isVisible()) || (await tiles(page).count()) === count - 1).toBe(true);
  if (await panel.isVisible()) {
    const of = Number(/of (\d+)/.exec((await panel.textContent()) ?? '')?.[1] ?? '1');
    for (let i = 1; i < of; i++) await panel.getByRole('button', { name: 'More copies' }).click();
    await expect(panel.getByRole('button', { name: 'More copies' })).toBeDisabled();
    await panel.getByRole('button', { name: 'Remove', exact: true }).click({ timeout: 5_000 });
  }
  await expect(tiles(page)).toHaveCount(count - 1);
  await expect(dialog(page)).toBeVisible();
  await expectTitleOf(page, labels[1]);
  await expect(head(page, 'Previous card')).toBeDisabled();
  await expect(head(page, 'Next card')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('app-collection-tile'))).toBe(true);
});

test('COLL-136 AC 91: phone 390, the sheet has the step bar (44 px, last in tab order, no Previous / Next in the head); keys; the Tags field keeps `[`', async ({ page, context }) => {
  await blockFirebase(context);
  const errors = watchErrors(page);
  await start(page, '/collection', { width: 390, height: 844 });
  await expect(tiles(page).first()).toBeVisible();
  const labels = await tileNames(page, 3);
  const ids = await tiles(page).evaluateAll((bs) => bs.slice(0, 3).map((b) => b.getAttribute('data-entry')));
  await tiles(page).first().click();
  const sheet = page.locator('.cdk-overlay-pane.card-sheet-panel');
  await expect(sheet).toBeVisible();
  await expectTitleOf(page, labels[0]);
  await expect.poll(() => sheet.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)).toBe(0);
  await expect(head(page, 'Previous card')).toBeHidden();
  await expect(head(page, 'Next card')).toBeHidden();
  const prev = bar(page, 'Previous card');
  const next = bar(page, 'Next card');
  await expect(prev).toBeVisible();
  await expect(prev).toHaveText(/Previous/);
  await expect(next).toHaveText(/Next/);
  await expect(prev).toBeDisabled();
  // 44 px targets (subpixel layout can give 43.999).
  for (const b of [prev, next]) expect(Math.round((await b.boundingBox())!.height)).toBeGreaterThanOrEqual(44);
  // The bar sits at the bottom of the sheet.
  const paneBox = (await sheet.boundingBox())!;
  const barBox = (await dialog(page).locator('.step-bar').boundingBox())!;
  expect(Math.round(barBox.y + barBox.height)).toBe(Math.round(paneBox.y + paneBox.height));
  // Last in the tab order: the last two focusable elements of the dialog.
  const order = await dialog(page).evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>('button, a[href], input, select, [tabindex]:not([tabindex="-1"])')]
      .filter((e) => e.checkVisibility() && !(e as HTMLButtonElement).disabled)
      .map((e) => e.getAttribute('aria-label') ?? e.textContent?.trim()),
  );
  expect(order.at(-1)).toBe('Next card');
  // Measure once the slide-in is over (no running animation on the pane).
  await expect.poll(() => sheet.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)).toBe(0);
  const top = await sheet.boundingBox();
  await next.click();
  await expectTitleOf(page, labels[1]);
  expect(await sheet.boundingBox()).toEqual(top); // the sheet itself did not move
  expect(await dialog(page).locator('.sheet-body').evaluate((el) => el.scrollTop)).toBe(0);
  await expect(prev).toBeEnabled();
  // A physical keyboard: `]` from the sheet steps.
  await dialog(page).locator('mat-dialog-container, .sheet-body').first().focus().catch(() => undefined);
  await page.keyboard.press(']');
  await expectTitleOf(page, labels[2]);
  // COLL-136 (e): `[` typed in the Tags field is entered, no step.
  const combo = dialog(page).getByRole('combobox').first();
  await combo.scrollIntoViewIfNeeded();
  await combo.click();
  await page.keyboard.type('[');
  await expect(combo).toHaveValue('[');
  await expectTitleOf(page, labels[2]);
  await combo.fill('');
  // Close returns focus to the tile of the card last shown.
  await dialog(page).locator('.close-button').click();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator(`app-collection-tile button[data-entry="${ids[2]}"]`)).toBeFocused();
  await page.screenshot({ path: test.info().outputPath('coll-136-390.png') });
  expect(realErrors(errors)).toEqual([]);
});

/** OWN-171 (b): the art at full strength: the full state, the dimmed copy not shown, `filter: none`, opacity 1. */
async function expectFullArt(art: Locator): Promise<void> {
  const r = await art.evaluate((host) => {
    const a = host.querySelector('.art')!;
    const img = host.querySelector<HTMLElement>('.card-image:not(.dimmed)');
    const dim = host.querySelector<HTMLElement>('.dimmed');
    const frame = host.closest('.art-frame');
    return {
      cls: [...a.classList].filter((c) => /^art--(full|partial|none)$/.test(c)),
      dimShown: dim ? getComputedStyle(dim).display !== 'none' : false,
      filter: img ? getComputedStyle(img).filter : 'none',
      opacity: img ? getComputedStyle(img).opacity : '1',
      frameDim: frame ? frame.classList.contains('art-frame--dim') : false,
    };
  });
  expect(r).toEqual({ cls: ['art--full'], dimShown: false, filter: 'none', opacity: '1', frameDim: false });
}

for (const size of [
  { width: 1440, height: 900, where: 'the desktop Card tab' },
  { width: 900, height: 800, where: 'the card dialog' },
  { width: 390, height: 844, where: 'the sheet' },
]) {
  test(`OWN-171 AC 95 (${size.width}): ${size.where} shows a partly held or missing card in full colour; its tile keeps the fill`, async ({ page, context }) => {
    await blockFirebase(context);
    const errors = watchErrors(page);
    await start(page, `/decks/${OPEN_DECK_ID}`, size);
    const tile = page.locator('app-deck-card-tile button.tile');
    await expect(tile.first()).toBeVisible();
    // A tile with a fill (partial or none): its frame is dimmed.
    const dimIndex = await tile.evaluateAll((bs) => bs.findIndex((b) => b.querySelector('.frame--dim')));
    expect(dimIndex).toBeGreaterThanOrEqual(0);
    const pressed = tile.nth(dimIndex);
    await pressed.scrollIntoViewIfNeeded();
    const tileState = await pressed.locator('app-card-art .art').evaluate((a) => [...a.classList].find((c) => /^art--(partial|none)$/.test(c)));
    expect(tileState).toBeTruthy();
    await pressed.click();
    const details = size.width >= 1024 ? page.locator('app-deck-card-content').first() : page.locator('app-deck-card-dialog app-deck-card-content');
    await expect(details).toBeVisible();
    // The details' art is full colour; the count label still reads "n of m available".
    await expect.poll(() => details.locator('.lead').first().textContent()).toMatch(/\d+ of \d+ (available|locked in)/);
    await expectFullArt(details.locator('app-card-art').first());
    // The tile behind keeps its fill.
    expect(await pressed.locator('app-card-art .art').evaluate((a) => [...a.classList].find((c) => /^art--(partial|none)$/.test(c)))).toBe(tileState);
    if (size.width < 1024) {
      // Step through with Next card: full colour on every card, also after a step.
      const step = page.locator('app-deck-card-dialog').getByRole('button', { name: 'Next card', exact: true }).locator('visible=true');
      for (let i = 0; i < 3 && (await step.isEnabled()); i++) {
        await step.click();
        await expectFullArt(page.locator('app-deck-card-dialog app-deck-card-content app-card-art').first());
      }
    }
    await page.screenshot({ path: test.info().outputPath(`own-171-${size.width}.png`) });
    expect(realErrors(errors)).toEqual([]);
  });
}

/**
 * SPEC-005 0.47.2 OWN-112 (h), AC 96 (RJ, chat, 2026-12-14: "On decks card details, still having the keywords
 * descriptions will help too. Revert that back"): the card details of the user's own deck show the Keywords section
 * after the Card block, with no source line, for a card with keywords, and no Keywords heading for a card without.
 * Desktop 1440 (the Card tab of the panel) and phone 390 (the sheet, stepped with Next card). Real cards
 * (real-cards.ts): the generated test set has no keywords.
 */
for (const size of [
  { width: 1440, height: 900, where: 'the desktop Card tab' },
  { width: 390, height: 844, where: 'the sheet' },
]) {
  test(`OWN-112 (h) AC 96 (${size.width}): ${size.where} of an own deck shows Keywords for a card with keywords, none for a card without`, async ({ page, context }) => {
    await blockFirebase(context);
    const errors = watchErrors(page);
    const real = await buildRealSeed();
    await page.setViewportSize(size);
    await seedStorage(page, real);
    await page.goto(`/decks/${real.decks[0].id}`);
    await page.addStyleTag({ content: 'mat-snack-bar-container { display: none !important; }' });
    const tile = page.locator('app-deck-card-tile button.tile');
    await expect(tile.first()).toBeVisible();
    const phone = size.width < 1024;
    const details = phone ? page.locator('app-deck-card-dialog app-deck-card-content') : page.locator('app-deck-card-content').first();
    const next = page.locator('app-deck-card-dialog').getByRole('button', { name: 'Next card', exact: true }).locator('visible=true');
    let withKw = false;
    let withoutKw = false;
    const count = Math.min(await tile.count(), 40);
    if (phone) await tile.first().click();
    for (let i = 0; i < count && !(withKw && withoutKw); i++) {
      if (!phone) {
        await tile.nth(i).scrollIntoViewIfNeeded();
        await tile.nth(i).click();
        // The Card tab shows the selected tile's card: wait for the selection, or the previous card is read.
        await expect(tile.nth(i)).toHaveAttribute('aria-current', 'true');
      } else if (i > 0) {
        if (!(await next.isEnabled())) break;
        // The card symbols load with the first card and change the text (SPEC-022): wait for them, or that ends the poll.
        await expect(details.locator('app-card-facts svg').first()).toBeVisible();
        const shown = await details.innerText();
        await next.click();
        // The sheet shows the next card: wait for the swap, or the previous card's sections are read (H-1618).
        await expect.poll(() => details.innerText()).not.toBe(shown);
      }
      await expect(details.locator('app-card-facts')).toBeVisible();
      const headings = (await details.locator('h3').allTextContents()).map((t) => t.trim());
      const section = details.locator('section', { has: page.getByRole('heading', { name: 'Keywords', exact: true }) });
      if (headings.includes('Keywords')) {
        withKw = true;
        // After the Card block, the same rows as the Collection dialog, and no "Source:" line (K1).
        expect(headings.indexOf('Keywords')).toBeGreaterThan(headings.indexOf('Card'));
        await expect(section.locator('app-keyword-list li').first().locator('.chip')).not.toBeEmpty();
        await expect(section.locator('app-keyword-list li').first().locator('.definition')).not.toBeEmpty();
        await expect(section.locator('.source')).toHaveCount(0);
        await expect(section).not.toContainText('Source:');
        if (phone) await page.screenshot({ path: test.info().outputPath(`own-112h-${size.width}.png`) });
      } else {
        withoutKw = true;
        await expect(details.locator('app-keyword-list')).toHaveCount(0);
      }
    }
    expect(withKw).toBe(true);
    expect(withoutKw).toBe(true);
    if (!phone) await page.screenshot({ path: test.info().outputPath(`own-112h-${size.width}.png`) });
    expect(realErrors(errors)).toEqual([]);
  });
}
