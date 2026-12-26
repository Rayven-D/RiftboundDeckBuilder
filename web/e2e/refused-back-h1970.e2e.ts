/**
 * H-1970 (SPEC-006 DECK-120, DECK-165 (c), AC 90): "Keep editing" after a browser Back or Forward out of the deck editor
 * leaves the history as it was. Signed in locally (fixtures); every page is opened inside the app, because a Back to
 * another document never reaches the app's question. REFUSED_BACK_OFF=1 takes the browser's Navigation API away, which
 * switches shared/refused-back.ts off: the first test must then fail.
 */
import { expect, test, type Page } from '@playwright/test';
import { REFUSED, watchErrors } from './console-errors';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

const DECK = new RegExp(`/decks/${OPEN_DECK_ID}$`);
const EDIT = new RegExp(`/decks/${OPEN_DECK_ID}/edit(\\?.*)?$`);
const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];

const question = (page: Page) => page.getByRole('alertdialog');
const unsaved = (page: Page) => page.locator('.unsaved').filter({ visible: true });
/** `by` entries in the history, as the browser's Back and Forward (a long press lists more than one). */
const move = (page: Page, by: number) => page.evaluate((n) => history.go(n), by);
/** Also waits out the way back to the editor, which the browser does a moment after the answer. */
async function keepEditing(page: Page, at: RegExp): Promise<void> {
  await expect(question(page)).toContainText('Discard changes?');
  await question(page).getByRole('button', { name: 'Keep editing' }).click();
  await expect(question(page)).toHaveCount(0);
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(at);
}
async function discard(page: Page): Promise<void> {
  await expect(question(page)).toContainText('Discard changes?');
  await question(page).getByRole('button', { name: 'Discard changes' }).click();
  await expect(question(page)).toHaveCount(0);
}

async function open(page: Page, size: { width: number; height: number }, path: string, seed?: Seed): Promise<void> {
  await blockFirebase(page.context());
  if (process.env['REFUSED_BACK_OFF']) await page.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined, configurable: true }));
  await page.setViewportSize(size);
  await seedStorage(page, seed ?? (await buildSeed()));
  await page.goto(path);
}

/** From Decks (already on screen) to the deck's page, its full editor, and one card more. */
async function toEditor(page: Page): Promise<void> {
  await page.locator(`a.deck-tile[href="/decks/${OPEN_DECK_ID}"]`).click();
  await expect(page).toHaveURL(DECK);
  await page.getByRole('button', { name: 'Edit cards' }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(EDIT);
  await change(page);
}
async function change(page: Page): Promise<void> {
  const add = page.getByRole('button', { name: 'Add cards' }).filter({ visible: true });
  const phone = page.viewportSize()!.width < 640;
  if (phone) await add.click();
  await page.locator('app-editor-result button.add').first().click();
  if (phone) await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(unsaved(page)).toHaveText('Unsaved');
  await page.waitForTimeout(300); // the sheet's own history entry is gone
}

const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 744 1039"><rect width="744" height="1039" fill="#456"/></svg>';

/** The page's scroll position, the number of cards listed, and the first card fully below the bars with its distance from the top. */
const placeIn = (page: Page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll<HTMLElement>('li[data-result]')];
    const card = all.find((li) => li.getBoundingClientRect().top >= 150);
    return { y: scrollY, count: all.length, card: card?.dataset['result'] ?? null, top: card?.getBoundingClientRect().top ?? 0 };
  });

/** Scrolls to the end twice, so more than the first 60 cards are listed (SEARCH-083), and answers where that is once it holds still. */
async function goDeep(page: Page): Promise<Awaited<ReturnType<typeof placeIn>>> {
  for (const more of [60, 120]) {
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await expect.poll(async () => (await placeIn(page)).count).toBeGreaterThan(more);
  }
  let last = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify(await placeIn(page));
      const same = now === last;
      last = now;
      return same;
    }, { intervals: [300] })
    .toBe(true);
  const place = await placeIn(page);
  expect(place.y).toBeGreaterThan(2000);
  expect(place.card).not.toBeNull();
  return place;
}

/** The same card stands at the same spot, with as many cards listed. */
async function samePlace(page: Page, before: Awaited<ReturnType<typeof placeIn>>): Promise<void> {
  await page.waitForTimeout(500); // whatever would still scroll or add cards has done so
  const now = await placeIn(page);
  expect({ card: now.card, count: now.count }).toEqual({ card: before.card, count: before.count });
  expect(Math.abs(now.top - before.top)).toBeLessThanOrEqual(1);
  expect(Math.abs(now.y - before.y)).toBeLessThanOrEqual(1);
}

for (const size of SIZES) {
  test(`DECK-120, SEARCH-083 (c) / SPEC-006 AC 90 (${size.width}): Back out of New deck from deep in the Main Deck's cards, then Keep editing: the same place and the same number of cards`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.context().route(/rgpub\.io/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
    await open(page, size, '/decks', await buildRealSeed());
    await page.getByRole('button', { name: 'Add deck' }).filter({ visible: true }).first().click();
    if (size.width < 640) await page.getByRole('dialog').locator('button.option[data-choice="new"]').click();
    else await page.getByRole('menuitem', { name: 'New deck' }).click();
    await expect(page.locator('#guide-heading')).toContainText('Legend');
    await page.locator('[data-result="ninetailed fox"] button.card').click();
    await page.locator('button[data-step="main"]').click();
    await expect(page).toHaveURL(/step=main$/);
    const mine = page.locator('button.mine');
    if ((await mine.getAttribute('aria-pressed')) === 'true') await mine.click();
    await expect(mine).toHaveAttribute('aria-pressed', 'false');
    const before = await goDeep(page);
    await move(page, -2); // over the Legend step, out of the guide
    await keepEditing(page, /step=main$/);
    await samePlace(page, before);
  });
}

test('DECK-120, SEARCH-083 (c) / SPEC-006 AC 90 (1440): Back out of the full editor from deep in its cards, then Keep editing: the same place and the same number of cards', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, SIZES[1], '/decks');
  await toEditor(page);
  const before = await goDeep(page);
  await move(page, -1);
  await keepEditing(page, EDIT);
  await expect(unsaved(page)).toHaveText('Unsaved');
  await samePlace(page, before);
});

for (const size of SIZES) {
  test(`DECK-120 / SPEC-006 AC 90 (${size.width}): Back, Keep editing, Back asks again; Discard changes lands on the deck's page, and Back from there on Decks`, async ({ page }) => {
    const errors = watchErrors(page, REFUSED);
    await open(page, size, '/decks');
    await toEditor(page);
    const length = await page.evaluate(() => history.length);
    for (let i = 0; i < 2; i++) {
      await move(page, -1);
      await keepEditing(page, EDIT);
      await expect(unsaved(page)).toHaveText('Unsaved');
    }
    expect(await page.evaluate(() => history.length)).toBe(length);
    await move(page, -1);
    await discard(page);
    await expect(page).toHaveURL(DECK);
    await expect(page.getByRole('button', { name: 'Edit cards' }).filter({ visible: true }).first()).toBeVisible();
    await move(page, -1);
    await expect(page).toHaveURL(/\/decks$/);
    await expect(page.locator('app-deck-tile').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test(`DECK-165 (c) / SPEC-006 AC 90 (${size.width}): New deck, Back out of its first step, Keep editing, then Save: Back shows Decks, never a step`, async ({ page }) => {
    await open(page, size, '/decks', await buildRealSeed());
    await page.getByRole('button', { name: 'Add deck' }).filter({ visible: true }).first().click();
    if (size.width < 640) await page.getByRole('dialog').locator('button.option[data-choice="new"]').click();
    else await page.getByRole('menuitem', { name: 'New deck' }).click();
    await expect(page.locator('#guide-heading')).toContainText('Legend');
    const mine = page.locator('button.mine');
    if ((await mine.getAttribute('aria-pressed')) === 'true') await mine.click();
    await page.locator('[data-result="ninetailed fox"] button.card').click();
    await expect(page).toHaveURL(/\/decks\/new\?step=legend$/);
    const length = await page.evaluate(() => history.length);
    await move(page, -1);
    await keepEditing(page, /\/decks\/new\?step=legend$/);
    for (const [i, id] of ['champion', 'main', 'review'].entries()) {
      await page.locator(`button[data-step="${id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`step=${id}$`));
      // Each step comes after the one before. Were the entry before the guide overwritten, the first step would take the
      // place of the old one. On a phone only this shows it: the Add deck sheet leaves a second /decks entry below.
      expect(await page.evaluate(() => history.length)).toBe(length + i + 1);
    }
    await move(page, -1); // one step back, with no question
    await expect(page).toHaveURL(/step=main$/);
    await expect(question(page)).toHaveCount(0);
    await page.locator('button[data-step="review"]').click();
    await expect(page).toHaveURL(/step=review$/);
    await page.locator('app-guide-review .save').click();
    await expect(page).toHaveURL(/\/decks\/[0-9a-f-]{36}$/);
    await expect(page.locator('app-guide')).toHaveCount(0);
    await move(page, -1);
    await expect(page).toHaveURL(/\/decks$/);
    await expect(page.locator('app-deck-tile').first()).toBeVisible();
    await expect(page.locator('app-guide')).toHaveCount(0);
  });
}

test('DECK-120 / SPEC-006 AC 90 (1440): a page that writes its search in the address itself (Collection) is still there after Keep editing', async ({ page }) => {
  await open(page, SIZES[1], '/collection');
  await expect(page.locator('[data-entry]').first()).toBeVisible();
  const search = page.locator('app-card-search input[type="search"]').first();
  const name = await page.locator('[data-entry]').first().getAttribute('aria-label');
  const word = name!.split(/[ ,]/)[0];
  await search.fill(word);
  await expect(page).toHaveURL(/\/collection\?q=/);
  const address = page.url();
  await page.locator('a[href="/decks"]:visible').first().click();
  await toEditor(page);
  for (let i = 0; i < 2; i++) {
    await move(page, -3); // over the deck and Decks
    await keepEditing(page, EDIT);
  }
  await move(page, -3);
  await discard(page);
  await expect(page).toHaveURL(address);
  await expect(search).toHaveValue(word);
  await expect(page.locator('[data-entry]').first()).toBeVisible();
});

test('DECK-120 / SPEC-006 AC 90 (1440): two quick Backs ask, and Keep editing goes back to the editor with the whole history', async ({ page }) => {
  await open(page, SIZES[1], '/decks');
  await toEditor(page);
  await page.evaluate(() => {
    history.back();
    setTimeout(() => history.back(), 80);
  });
  await expect(page).toHaveURL(/\/decks$/);
  await page.waitForTimeout(600); // the second Back closes the first question and asks again
  await expect(question(page)).toHaveCount(1);
  await keepEditing(page, EDIT);
  await expect(unsaved(page)).toHaveText('Unsaved');
  await move(page, -1);
  await discard(page);
  await expect(page).toHaveURL(DECK);
  await move(page, -1);
  await expect(page).toHaveURL(/\/decks$/);
});

test('DECK-120 / SPEC-006 AC 90 (1440): Forward out of the editor asks, Keep editing keeps the page after it, and Discard changes reaches it', async ({ page }) => {
  await open(page, SIZES[1], '/decks');
  await toEditor(page);
  await page.locator('a[href="/collection"]:visible').first().click();
  await discard(page);
  await expect(page).toHaveURL(/\/collection$/);
  await expect(page.locator('[data-entry]').first()).toBeVisible();
  await move(page, -1);
  await expect(page).toHaveURL(EDIT);
  await change(page); // its dialog is not used at this width, so the page after the editor stays
  await move(page, 1);
  await keepEditing(page, EDIT);
  await expect(unsaved(page)).toHaveText('Unsaved');
  await move(page, 1);
  await discard(page);
  await expect(page).toHaveURL(/\/collection$/);
  await expect(page.locator('[data-entry]').first()).toBeVisible();
});

const watch = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { scrollLog: string[] };
    w.scrollLog = [];
    const t0 = performance.now();
    const note = (what: string) =>
      w.scrollLog.push(`${Math.round(performance.now() - t0)} ${what} y=${Math.round(scrollY)} tall=${document.documentElement.scrollHeight} pinned=${document.documentElement.style.top || '-'} entry=${navigation.currentEntry?.index} of ${navigation.entries().length} ${location.pathname}${location.search} ${history.scrollRestoration} ${JSON.stringify(history.state)}`);
    note('start');
    addEventListener('scroll', () => note('scroll'));
    addEventListener('popstate', () => (note('popstate'), setTimeout(() => note('after popstate'), 0)));
    navigation.addEventListener('currententrychange', (e) => note(`entrychange ${e.navigationType}`));
  });
async function report(page: Page, name: string, before: Awaited<ReturnType<typeof placeIn>>): Promise<void> {
  await page.waitForTimeout(500);
  const now = await placeIn(page);
  const log = await page.evaluate(() => (window as unknown as { scrollLog: string[] }).scrollLog);
  console.log(`SCROLLLOG ${name} before ${JSON.stringify(before)} now ${JSON.stringify(now)}\n${log.join('\n')}`);
  expect(Math.abs(now.y - before.y)).toBeLessThanOrEqual(1);
}

for (const [from, at] of [[SIZES[0], SIZES[0]], [SIZES[0], SIZES[1]], [SIZES[1], SIZES[0]], [SIZES[1], SIZES[1]]]) {
  test(`variant: New deck opened at ${from.width}, used at ${at.width}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.context().route(/rgpub\.io/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
    await open(page, from, '/decks', await buildRealSeed());
    await page.getByRole('button', { name: 'Add deck' }).filter({ visible: true }).first().click();
    if (from.width < 640) await page.getByRole('dialog').locator('button.option[data-choice="new"]').click();
    else await page.getByRole('menuitem', { name: 'New deck' }).click();
    await expect(page.locator('#guide-heading')).toContainText('Legend');
    await page.setViewportSize(at);
    await page.locator('[data-result="ninetailed fox"] button.card').click();
    await page.locator('button[data-step="main"]').click();
    await expect(page).toHaveURL(/step=main$/);
    const mine = page.locator('button.mine');
    if ((await mine.getAttribute('aria-pressed')) === 'true') await mine.click();
    await expect(mine).toHaveAttribute('aria-pressed', 'false');
    const before = await goDeep(page);
    await watch(page);
    await move(page, -2);
    await keepEditing(page, /step=main$/);
    await report(page, `${from.width} to ${at.width}`, before);
  });
}

test('variant: full editor at 390, its page scrolled to the end', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, SIZES[0], '/decks');
  await toEditor(page);
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await page.waitForTimeout(500);
  const before = await placeIn(page);
  expect(before.y).toBeGreaterThan(100);
  await watch(page);
  await move(page, -1);
  await keepEditing(page, EDIT);
  await report(page, 'full editor 390', before);
});
