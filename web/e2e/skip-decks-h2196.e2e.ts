/**
 * H-2196 (RJ: "When bulk moving, if some decks contain the cards you're moving, allow a button to move all but the ones in
 * decks alongside the current options of all or cancel"): Cancel, Skip cards in decks and Move all in the question of Select mode's
 * Move to… at 1440 and 390. Invented cards with drawn pictures, Firebase blocked. Set E2E_SHOTS to a folder to keep
 * screenshots of the question. Also H-2190: one Escape closes what is open and not Select mode with it.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { generateLargeSample, sampleDeck } from '../src/app/shared/collection/sample-data';
import { testMarker } from '../src/app/shared/collection/test-data';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { standInPictures } from './card-pictures';
import { middleOf, pressBoth } from './double-press';
import { SEEN_RELEASE, blockFirebase, dismissNotice, noticeSettled, pressPauseOver, seedStorage, type Seed } from './fixtures';
import { PRICES } from './scan-stand-ins';
import { BINDER, BOX, LOCKED_A, LOCKED_B, OPEN, placesNow, stateOf, type Places } from './select-all-seed';

const SHOTS = process.env['E2E_SHOTS'];
const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

/** The entries of the generated catalog; its first four cards are used, one printing each. */
const ENTRIES = 150;
const catalog = generateLargeSample(ENTRIES).catalog;
const [A, B, C, D] = Object.values(catalog.cards)
  .slice(0, 4)
  .map((c) => ({ key: c.cardKey, name: c.name, printing: c.defaultPrintingId }));
type Card = typeof A;
const at = (place: string, c: Card) => `${place}|${c.key}|${c.printing}`;

/** Where every copy is before anything is pressed. A, B and C are selected, D never is. */
const START: Places = {
  [at('inbox', A)]: 1,
  [at(BINDER, A)]: 2,
  [at(OPEN, A)]: 1,
  [at(LOCKED_A, A)]: 1,
  [at(BINDER, B)]: 2,
  [at('inbox', C)]: 1,
  [at(OPEN, C)]: 1,
  [at('inbox', D)]: 2,
  [at(LOCKED_B, D)]: 1,
};
/** All of A and C and one B to Generated Box: Skip cards in decks leaves both decks' copies, Move all only the locked one. */
const SKIPPED: Places = {
  [at(BOX, A)]: 3,
  [at(OPEN, A)]: 1,
  [at(LOCKED_A, A)]: 1,
  [at(BINDER, B)]: 1,
  [at(BOX, B)]: 1,
  [at(BOX, C)]: 1,
  [at(OPEN, C)]: 1,
  [at('inbox', D)]: 2,
  [at(LOCKED_B, D)]: 1,
};
const MOVED: Places = {
  [at(BOX, A)]: 4,
  [at(LOCKED_A, A)]: 1,
  [at(BINDER, B)]: 1,
  [at(BOX, B)]: 1,
  [at(BOX, C)]: 2,
  [at('inbox', D)]: 2,
  [at(LOCKED_B, D)]: 1,
};

async function smallSeed(): Promise<Seed> {
  const backend = new MemoryBackend();
  const now = Date.now();
  const iso = new Date(now).toISOString();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  const held = (place: string) =>
    Object.fromEntries([A, B, C, D].filter((c) => START[at(place, c)]).map((c) => [c.key, { [c.printing]: START[at(place, c)] }]));
  const owned = (c: Card) => ['inbox', BINDER, OPEN, LOCKED_A, LOCKED_B].reduce((n, place) => n + (START[at(place, c)] ?? 0), 0);
  // Each deck needs just the copies it holds, so nothing is missing or free to fill.
  const deck = (i: number, id: string, name: string) => {
    const main = [A, B, C, D].filter((c) => START[at(id, c)]).map((c) => ({ cardKey: c.key, name: c.name, qty: START[at(id, c)] }));
    return { ...sampleDeck(i, name, main), catalogVersion: testMarker(ENTRIES), copies: held(id) };
  };
  await stores.decks.create(deck(1, LOCKED_A, 'Generated Locked A'));
  await stores.decks.create(deck(2, LOCKED_B, 'Generated Locked B'));
  await stores.decks.create(deck(3, OPEN, 'Generated Open'));
  const collection = {
    schemaVersion: 1 as const,
    updatedAt: iso,
    catalogVersion: testMarker(ENTRIES),
    cards: Object.fromEntries([A, B, C, D].map((c) => [c.key, { quantity: owned(c), byPrinting: { [c.printing]: owned(c) } }])),
  };
  await stores.collection.save(collection, { replace: true });
  await stores.locks.save({ schemaVersion: 3, updatedAt: iso, locks: [LOCKED_A, LOCKED_B].map((deckId) => ({ deckId, lockedAt: iso })) });
  const folder = (id: string, name: string, icon: 'binder' | 'box') => ({ id, name, icon, useForDecks: true, createdAt: iso, updatedAt: iso });
  await stores.folders.save({
    schemaVersion: 1,
    updatedAt: iso,
    folders: [folder(BINDER, 'Generated Binder', 'binder'), folder(BOX, 'Generated Box', 'box')],
    placements: { [BINDER]: held(BINDER) },
    copiesMigratedAt: iso,
  });
  return { entries: Object.fromEntries(backend.data), collection, decks: await stores.decks.list() };
}

let seed: Seed;
test.beforeAll(async () => {
  seed = await smallSeed();
});

const bar = (page: Page) => page.locator('.selection-bar');
const count = (page: Page) => page.locator('.selection-count');
const dialogs = (page: Page) => page.locator('mat-dialog-container');
const moveDialog = (page: Page) => page.locator('app-move-dialog');
const question = (page: Page) => page.locator('app-confirm-dialog');
const buttons = (page: Page) => question(page).locator('mat-dialog-actions button');
const press = (page: Page, name: string) => question(page).getByRole('button', { name, exact: true });
const notice = (page: Page) => page.locator('mat-snack-bar-container');
const tile = (page: Page, c: Card) => page.locator(`app-collection-tile button.tile[aria-label*="${c.name},"]`);
const isPhone = (page: Page) => page.viewportSize()!.width < 640;
const selected = (page: Page) => (isPhone(page) ? '3 selected, 9 copies' : '3 cards selected, 9 copies');
const deckRecords = async (page: Page) => Object.fromEntries((await stateOf(page)).decks.map((d) => [d.id, d]));

interface Look {
  colorScheme?: 'light' | 'dark';
  reducedMotion?: 'reduce' | 'no-preference';
  /** Prices are on, so the toolbar has the Price filter. */
  prices?: boolean;
}
async function open(page: Page, size: { width: number; height: number }, { colorScheme = 'dark', reducedMotion = 'reduce', prices = false }: Look = {}): Promise<void> {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion, colorScheme });
  await seedStorage(page, seed);
  if (prices) await page.evaluate((cached) => localStorage.setItem('riftPrices.tcgplayer', cached), JSON.stringify({ readAt: Date.now(), doc: PRICES }));
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile')).toHaveCount(4, { timeout: 20_000 });
  await expect(notice(page)).toContainText("Couldn't sync."); // Firebase is blocked
  await dismissNotice(page);
}

/** A, B and C selected. */
async function select(page: Page): Promise<void> {
  await page.getByRole('button', { name: isPhone(page) ? 'Select cards' : 'Select', exact: true }).click();
  await expect(bar(page)).toBeVisible();
  for (const c of [A, B, C]) {
    await tile(page, c).click();
    await expect(tile(page, c)).toHaveAttribute('aria-checked', 'true');
  }
  await expect(count(page)).toHaveText(selected(page));
}

/** Move to… Generated Box with B lowered to 1, up to the question. */
async function ask(page: Page): Promise<void> {
  await bar(page).getByRole('button', { name: 'Move to…', exact: true }).click();
  const row = moveDialog(page).locator('.items li', { hasText: B.name });
  await pressPauseOver(page); // on phones the dialog lies where Move to… was pressed
  await row.getByRole('button', { name: 'Fewer copies' }).click();
  await expect(row.locator('.num')).toHaveText('1');
  await moveDialog(page).locator('.dest', { hasText: 'Generated Box' }).click();
  const move = moveDialog(page).locator('mat-dialog-actions button').last();
  await expect(move).not.toHaveAttribute('aria-disabled', 'true');
  await move.click();
  await expect(question(page).getByRole('heading')).toHaveText('Some decks contain these cards you are about to move. Proceed?');
  await expect(press(page, 'Cancel')).toBeFocused();
  await pressPauseOver(page); // the question's buttons lie where Move was pressed
}

for (const size of SIZES) {
  test(`COLL-118 (h) / SPEC-007 AC 56 / H-2196 (${size.width}): the question has Cancel, Skip cards in decks and Move all in this order, also for Tab, with focus on Cancel; Cancel, Escape and Back move nothing and keep the selection`, async ({ page }) => {
    await open(page, size);
    expect(await placesNow(page)).toEqual(START);
    await select(page);
    const before = await stateOf(page);
    for (const leave of ['Cancel', 'Escape', 'Back']) {
      await ask(page);
      await expect(question(page)).toContainText('Some cards are in locked decks and will be ignored.');
      await expect(buttons(page)).toHaveText(['Cancel', 'Skip cards in decks', 'Move all']);
      if (leave === 'Cancel') {
        await page.keyboard.press('Tab');
        await expect(press(page, 'Skip cards in decks')).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(press(page, 'Move all')).toBeFocused();
        await press(page, 'Cancel').click();
      } else if (leave === 'Escape') await page.keyboard.press('Escape');
      else await page.goBack();
      await expect(dialogs(page), leave).toHaveCount(0);
      await expect(count(page), leave).toHaveText(selected(page));
      await expect(page.locator('app-collection-tile button.tile[aria-checked="true"]'), leave).toHaveCount(3);
      await pressPauseOver(page); // time enough for a write
      expect(await stateOf(page), leave).toEqual(before);
      await expect(notice(page).filter({ hasText: 'Moved' }), leave).toHaveCount(0);
    }
    await expect(page).toHaveURL(/\/collection$/);
  });

  test(`COLL-118 (h) / COPY-024 (a) / SPEC-007 AC 56 / H-2196 (${size.width}): Skip cards in decks moves only the copies outside decks and counts them, leaves every deck as it was and ends Select mode; Undo puts the copies back`, async ({ page }) => {
    await open(page, size);
    const decks = await deckRecords(page);
    await select(page);
    await ask(page);
    await press(page, 'Skip cards in decks').click();
    await expect(notice(page)).toContainText('Moved 5 copies to Generated Box.');
    await expect(bar(page)).toHaveCount(0);
    await expect(dialogs(page)).toHaveCount(0);
    expect(await placesNow(page)).toEqual(SKIPPED);
    expect(await deckRecords(page)).toEqual(decks);

    await noticeSettled(page);
    await notice(page).getByRole('button', { name: 'Undo', exact: true }).click();
    await expect.poll(() => placesNow(page)).toEqual(START);
    expect(await deckRecords(page)).toEqual(decks);
  });

  test(`COLL-118 (h) / SPEC-007 AC 56 / H-2196 (${size.width}): Skip cards in decks pressed twice moves once, with one notice, and opens nothing under the closed question; In decks still shows every deck copy`, async ({ page }) => {
    await open(page, size);
    const decks = await deckRecords(page);
    await select(page);
    await ask(page);
    await page.evaluate((key) => {
      const w = window as unknown as { __moves: number; __notices: Set<Node> };
      w.__moves = 0;
      w.__notices = new Set();
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (this: Storage, k: string, v: string) {
        if (k === key) w.__moves++;
        return set.call(this, k, v);
      };
      new MutationObserver(() => document.querySelectorAll('mat-snack-bar-container').forEach((n) => w.__notices.add(n))).observe(document.body, { childList: true, subtree: true });
    }, STORAGE_KEYS.folders);
    await pressBoth(page, await middleOf(press(page, 'Skip cards in decks')));
    await expect(notice(page)).toContainText('Moved 5 copies to Generated Box.');
    await pressPauseOver(page); // time enough for the second press to do something
    await expect(dialogs(page)).toHaveCount(0);
    await expect(bar(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/collection$/);
    expect(await page.evaluate(() => (window as unknown as { __moves: number }).__moves)).toBe(1);
    expect(await page.evaluate(() => [...(window as unknown as { __notices: Set<Node> }).__notices].filter((n) => n.textContent!.includes('Moved')).length)).toBe(1);
    expect(await placesNow(page)).toEqual(SKIPPED);
    expect(await deckRecords(page)).toEqual(decks);

    await page.goto('/collection?in=decks');
    await expect(page.locator('app-collection-tile')).toHaveCount(3);
    for (const [c, n] of [[A, '2 copies'], [C, '1 copy'], [D, '1 copy']] as const) await expect(tile(page, c)).toHaveAttribute('aria-label', new RegExp(`, ${n}`));
    await page.goto(`/collection?in=${BOX}`);
    await expect(page.locator('app-collection-tile')).toHaveCount(3);
    for (const [c, n] of [[A, '3 copies'], [B, '1 copy'], [C, '1 copy']] as const) await expect(tile(page, c)).toHaveAttribute('aria-label', new RegExp(`, ${n}`));
  });

  test(`COLL-118 (h) / SPEC-007 AC 56 / H-2196 (${size.width}): Move all moves the copies in unlocked decks too`, async ({ page }) => {
    await open(page, size);
    await select(page);
    await ask(page);
    await press(page, 'Move all').click();
    await expect(notice(page)).toContainText('Moved 7 copies to Generated Box.');
    await expect(bar(page)).toHaveCount(0);
    expect(await placesNow(page)).toEqual(MOVED);
  });
}

for (const reducedMotion of ['reduce', 'no-preference'] as const)
  test(`COLL-118 (c) / H-2190 (1440, motion ${reducedMotion}): Escape in the Type menu, Sort, the Price panel and the question of Move to… closes only that and keeps the selection; a second Escape ends Select mode`, async ({ page }) => {
    await open(page, SIZES[0], { reducedMotion, prices: true });
    const toolbar = page.locator('app-card-search');
    const type = toolbar.locator('.filter-button[data-group="cat"]');
    const sort = toolbar.getByRole('combobox', { name: 'Sort by' });
    const price = toolbar.locator('.price-button');
    const menu = page.locator('.mat-mdc-menu-panel');
    const options = page.getByRole('listbox');
    const panel = page.locator('.price-panel');
    /** Escape closes `opened` and gives `back` the focus; the same three cards stay selected until the next Escape. */
    const twice = async (what: string, opened: Locator, back: Locator) => {
      await page.keyboard.press('Escape');
      await expect(opened, what).toHaveCount(0);
      await expect(back, what).toBeFocused();
      await expect(count(page), what).toHaveText(selected(page));
      for (const c of [A, B, C]) await expect(tile(page, c), what).toHaveAttribute('aria-checked', 'true');
      await expect(tile(page, D), what).toHaveAttribute('aria-checked', 'false');
      await page.keyboard.press('Escape');
      await expect(bar(page), what).toHaveCount(0);
      await expect(page.locator('app-collection-tile button.tile[aria-checked]'), what).toHaveCount(0);
    };

    await select(page);
    await type.press('Enter');
    await expect(menu.locator(':focus')).toHaveCount(1);
    await twice('Type', menu, type);

    await select(page);
    await sort.press('Enter');
    await expect(options).toBeVisible();
    await twice('Sort by', options, sort);

    await select(page);
    await price.press('Enter');
    await expect(panel).toBeFocused();
    await twice('Price', panel, price);

    await select(page);
    await ask(page);
    await twice('the question', dialogs(page), bar(page).getByRole('button', { name: 'Move to…', exact: true }));
    expect(await placesNow(page)).toEqual(START);
  });

/** How far the page can scroll sideways. */
const pageSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const setText = (page: Page, text: string) => page.evaluate((s) => document.documentElement.style.setProperty('font-size', s, 'important'), text);

for (const width of [320, 390, 1440])
  test(`COLL-118 (h) / SPEC-007 AC 56 / H-2196 (${width}): at 100 % and 200 % text the three buttons are 44 px high with whole labels, in order, and nothing scrolls sideways or lies over another`, async ({ page }) => {
    await open(page, { width, height: 844 });
    await select(page);
    await ask(page);
    const withQuestion: Record<string, number> = {};
    for (const text of ['100%', '200%']) {
      await setText(page, text);
      for (const name of ['Cancel', 'Skip cards in decks', 'Move all']) await expect(press(page, name)).toHaveCSS('font-size', text === '200%' ? '28px' : '14px');
      const m = await dialogs(page).evaluate((dialog) => {
        const box = (e: Element | Range) => {
          const { left, right, top, bottom } = e.getBoundingClientRect();
          return { left, right, top, bottom };
        };
        const bar = dialog.querySelector('mat-dialog-actions')!;
        const [edge, style] = [box(bar), getComputedStyle(bar)];
        return {
          sideways: [dialog, ...dialog.querySelectorAll('.mat-mdc-dialog-surface, mat-dialog-content, mat-dialog-actions')].map((e) => e.scrollWidth - e.clientWidth),
          inner: { left: edge.left + parseFloat(style.paddingLeft), right: edge.right - parseFloat(style.paddingRight) },
          buttons: [...dialog.querySelectorAll<HTMLElement>('mat-dialog-actions button')].map((b) => {
            const range = document.createRange();
            range.selectNodeContents(b.querySelector('.mdc-button__label')!); // not Material's touch target, 48 px high
            return { ...box(b), font: parseFloat(getComputedStyle(b).fontSize), label: box(range) };
          }),
        };
      });
      withQuestion[text] = await pageSideways(page);
      // Between one button and the next: across in a row, down in the stack.
      const gaps = m.buttons.slice(1).map((b, i) => Math.max(b.left - m.buttons[i].right, b.top - m.buttons[i].bottom));
      console.log(`MEASURE ${width} px, ${text} text: gaps ${gaps.join(' and ')} px; ${JSON.stringify(m)}`);
      expect(m.buttons).toHaveLength(3);
      expect(Math.max(...m.sideways), `${text}: sideways scroll`).toBeLessThanOrEqual(0);
      for (const [i, b] of m.buttons.entries()) {
        expect(b.bottom - b.top, `${text}: height of button ${i}`).toBeGreaterThanOrEqual(43.5);
        expect(b.left).toBeGreaterThanOrEqual(0);
        expect(b.right).toBeLessThanOrEqual(width);
        expect(b.bottom).toBeLessThanOrEqual(844);
        expect(b.label.left, `${text}: label ${i} inside its button`).toBeGreaterThanOrEqual(b.left);
        expect(b.label.right).toBeLessThanOrEqual(b.right);
        expect(b.label.top).toBeGreaterThanOrEqual(b.top - 1);
        expect(b.label.bottom).toBeLessThanOrEqual(b.bottom + 1);
        const next = m.buttons[i + 1];
        // The next one is below, or to the right in the same row: never over this one, never before it.
        if (next) expect(next.top >= b.bottom - 0.5 || (next.left >= b.right - 0.5 && Math.abs(next.top - b.top) < 2), `${text}: button ${i + 1} after ${i}`).toBe(true);
      }
      if (width === 1440) expect(Math.abs(m.buttons[0].left - m.inner.left), `${text}: Cancel at the far left`).toBeLessThanOrEqual(1);
      if (width === 1440 && text === '100%') {
        expect(new Set(m.buttons.map((b) => Math.round(b.top))).size, 'the three buttons are in one row').toBe(1);
        expect(Math.abs(m.buttons[2].right - m.inner.right), 'Move all at the far right').toBeLessThanOrEqual(1);
        expect(gaps[0], 'Cancel stands apart').toBeGreaterThanOrEqual(3 * gaps[1]);
      }
      if (width < 640) {
        expect(gaps[0], `${text}: Cancel stands apart`).toBeGreaterThanOrEqual(20);
        expect(gaps[0], `${text}: Cancel stands apart`).toBeGreaterThanOrEqual(2 * gaps[1]);
      }
      if (text === '200%') expect(m.buttons[0].font, 'the text did grow').toBeGreaterThan(20);
      if (width < 640) expect(withQuestion[text], `${text}: the page's sideways scroll`).toBeLessThanOrEqual(0);
    }
    // At 1440 the page itself is wider than the window with large text; the question adds nothing to that.
    await press(page, 'Cancel').click();
    await expect(dialogs(page)).toHaveCount(0);
    for (const text of ['200%', '100%']) {
      await setText(page, text);
      await expect(page.locator('html')).toHaveCSS('font-size', text === '200%' ? '32px' : '16px');
      const without = await pageSideways(page);
      console.log(`MEASURE ${width} px, ${text} text: the page scrolls ${withQuestion[text]} px sideways with the question, ${without} px without it`);
      expect(withQuestion[text], `${text}: sideways scroll of the page with the question`).toBeLessThanOrEqual(without);
    }
  });

if (SHOTS)
  for (const size of SIZES)
    for (const scheme of ['light', 'dark'] as const)
      test(`H-2196 (${size.width}, ${scheme}): a picture of the question`, async ({ page }) => {
        await open(page, size, { colorScheme: scheme });
        await select(page);
        await ask(page);
        await page.screenshot({ path: `${SHOTS}/H-2196-skip-decks-${size.width}-${scheme}.png` });
      });
