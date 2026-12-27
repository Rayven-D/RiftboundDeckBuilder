/**
 * H-1104 "I own this deck" on Deck detail in a real browser at 390 and 1440 (SPEC-005 OWN-174 to OWN-177, ACs 100, 102,
 * 103, 105): where the button sits, the review and its tiles, lowering, the write with its notice and Undo, the ways out,
 * focus, and no sideways scroll. Real card data (`real-cards.ts`: no test marker, so adding is allowed); card pictures are
 * blocked, so nothing is fetched from Riot's host, and no screenshot is saved. Saving, failing and changing states are
 * unit tests (own-deck-dialog.spec.ts, deck-detail.spec.ts).
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { displayName } from '../src/app/core/cards/display-names';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { sampleDeckId } from '../src/app/shared/collection/sample-data';
import type { StoredCollection, UserDeck } from '../src/app/shared/storage/records';
import { blockFirebase, dismissNotice, noticeSettled, pressPauseOver, seedStorage, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
const DECK_ID = sampleDeckId(104);

let seed: Seed;
/** Needs 3, one free copy: 2 to add. */
let first: { cardKey: string; name: string };
/** Needs 2, none owned: 2 to add. */
let second: { cardKey: string; name: string };

test.beforeAll(async () => {
  const real = await buildRealSeed();
  const unowned = Object.values(real.catalog.cards).filter((c) => c.category === 'unit' && !real.collection.cards[c.cardKey]);
  if (unowned.length < 2) throw new Error('the seed owns every card');
  [first, second] = unowned.map((c) => ({ cardKey: c.cardKey, name: displayName(c) })); // as the tiles write it
  const collection: StoredCollection = { ...real.collection, cards: { ...real.collection.cards, [first.cardKey]: { quantity: 1, byPrinting: {} } } };
  const at = new Date().toISOString();
  const deck: UserDeck = {
    ...real.decks[0],
    id: DECK_ID,
    name: 'E2E My Deck',
    createdAt: at,
    updatedAt: at,
    copies: undefined,
    history: undefined,
    legend: null,
    champion: null,
    main: [
      { cardKey: first.cardKey, name: first.name, qty: 3 },
      { cardKey: second.cardKey, name: second.name, qty: 2 },
    ],
    sideboard: [],
    runes: [],
    battlefields: [],
  };
  seed = {
    entries: {
      ...real.entries,
      [STORAGE_KEYS.collection]: JSON.stringify(collection),
      [`${STORAGE_KEYS.deckPrefix}${DECK_ID}`]: JSON.stringify(deck),
    },
    collection,
    decks: [...real.decks, deck],
  };
});

const own = (page: Page) => page.locator('[data-test="own-deck"]');
const dlg = (page: Page) => page.locator('app-own-deck-dialog');
const tile = (page: Page, card: { cardKey: string }) => dlg(page).locator(`li[data-own="${card.cardKey}"]`);
const heading = (page: Page) => page.locator('app-deck-missing .missing-title');
const stored = (page: Page) => page.evaluate((k) => (JSON.parse(localStorage.getItem(k) ?? 'null') as StoredCollection | null)?.cards ?? null, STORAGE_KEYS.collection);
const storedDeck = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null') as UserDeck | null, `${STORAGE_KEYS.deckPrefix}${DECK_ID}`);
const sideways = (l: Locator) => l.evaluate((e) => e.scrollWidth - e.clientWidth);

/** Deck detail with the Missing area open. */
async function open(page: Page, size: { width: number; height: number }): Promise<void> {
  await blockFirebase(page.context());
  await page.context().route(/rgpub\.io/, (r) => r.abort());
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto(`/decks/${DECK_ID}`);
  await expect(page.locator('h1')).toHaveText('E2E My Deck', { timeout: 20_000 });
  if (size.width >= 1024) {
    await page.getByRole('tab', { name: 'Missing' }).click();
  } else {
    await expect(own(page)).toBeHidden(); // OWN-161: collapsed on open
    await page.locator('[data-test="missing-toggle"]').click();
  }
  await expect(own(page)).toBeVisible();
  await dismissNotice(page);
}

for (const size of SIZES) {
  test.describe(`H-1104 I own this deck (${size.width})`, () => {
    test('OWN-174 (a), (b) AC 100: the first control of the Missing area, full width, 44 px high, the only filled button', async ({ page }) => {
      await open(page, size);
      const box = (await own(page).boundingBox())!;
      const area = (await page.locator('app-deck-missing').boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(Math.abs(box.width - area.width)).toBeLessThanOrEqual(1);
      expect(box.y).toBeGreaterThan((await heading(page).boundingBox())!.y);
      for (const later of ['.copy-main', '.lines']) expect(box.y).toBeLessThan((await page.locator(`app-deck-missing ${later}`).first().boundingBox())!.y);
      await expect(page.locator('app-deck-missing .mat-mdc-unelevated-button')).toHaveCount(1);
      expect(await sideways(page.locator('html'))).toBeLessThanOrEqual(0);
    });

    test('OWN-175, OWN-177 AC 102, 105: the review, its names and tab order, lowering to 0 and back', async ({ page }) => {
      await open(page, size);
      await own(page).click();
      const primary = dlg(page).locator('.own-deck-confirm');
      await expect(dlg(page).locator('h2')).toHaveText('I own this deck');
      await expect(dlg(page).locator('.lede')).toHaveText('These go into your collection and this deck. 1 free copy goes in too.');
      await expect(dlg(page).locator('app-card-count-tile')).toHaveCount(2);
      await expect(primary).toHaveText('Add 4 copies');
      await expect(primary).toBeFocused();

      const add = tile(page, first).getByRole('button', { name: `Add 1 ${first.name}`, exact: true });
      const minus = tile(page, first).getByRole('button', { name: `Remove 1 ${first.name}`, exact: true });
      await expect(add).toHaveAttribute('aria-disabled', 'true');
      const target = (await minus.boundingBox())!;
      expect(Math.min(target.width, target.height)).toBeGreaterThanOrEqual(44);
      expect(await tile(page, first).ariaSnapshot()).toContain(`${first.name}, 2 copies`);

      await add.focus();
      await page.keyboard.press('Tab');
      await expect(minus).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(dlg(page).locator('.count-status')).toHaveText(`${first.name}: 1.`);
      await page.keyboard.press('Enter');
      await expect(minus).toHaveAttribute('aria-disabled', 'true');
      await expect(minus).toBeFocused();
      await expect(tile(page, first).locator('.badge.slate')).toBeVisible();
      await expect(primary).toHaveText('Add 2 copies');
      await add.click();
      await add.click();
      await add.click({ force: true }); // aria-disabled at 2
      await expect(primary).toHaveText('Add 4 copies');

      await tile(page, second).getByRole('button', { name: `Remove 1 ${second.name}`, exact: true }).focus();
      await page.keyboard.press('Tab');
      await expect(dlg(page).locator('.own-deck-cancel')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(primary).toBeFocused();
      expect(await sideways(dlg(page).locator('mat-dialog-content'))).toBeLessThanOrEqual(0);
      expect(await sideways(page.locator('html'))).toBeLessThanOrEqual(0);
    });

    test('OWN-176 (e) AC 103: Escape, Back, Cancel and the backdrop write nothing and return focus to the button', async ({ page }) => {
      await open(page, size);
      const before = await stored(page);
      const outs: (() => Promise<unknown>)[] = [
        () => page.keyboard.press('Escape'),
        () => page.goBack(),
        () => dlg(page).locator('.own-deck-cancel').click(),
        () => page.locator('.cdk-overlay-backdrop').last().click({ position: { x: 5, y: 5 } }),
      ];
      for (const out of outs) {
        await pressPauseOver(page);
        await own(page).click();
        await expect(dlg(page).locator('.own-deck-confirm')).toBeFocused();
        await out();
        await expect(page.locator('mat-dialog-container')).toHaveCount(0);
        await expect(own(page)).toBeFocused();
      }
      expect(new URL(page.url()).pathname).toBe(`/decks/${DECK_ID}`);
      expect(await stored(page)).toEqual(before);
    });

    test('OWN-176 (a) AC 103 / IMP-085 (g): the lowered numbers are added, the notice has Undo, focus is on the Missing heading; Undo puts everything back', async ({ page }) => {
      await open(page, size);
      const before = await stored(page);
      await own(page).click();
      await tile(page, second).getByRole('button', { name: `Remove 1 ${second.name}`, exact: true }).click();
      await dlg(page).getByRole('button', { name: 'Add 3 copies' }).click();
      await expect(dlg(page)).toHaveCount(0);
      const notice = page.locator('mat-snack-bar-container');
      await expect(notice).toContainText('Added 3 copies of 2 cards.');
      await expect(heading(page)).toBeFocused();
      const after = (await stored(page))!;
      expect([after[first.cardKey].quantity, after[second.cardKey].quantity]).toEqual([3, 1]);
      const held = (await storedDeck(page))!.copies ?? {};
      const sum = (key: string) => Object.values(held[key] ?? {}).reduce((a, n) => a + n, 0);
      expect([sum(first.cardKey), sum(second.cardKey)]).toEqual([3, 1]);
      await noticeSettled(page);
      await notice.getByRole('button', { name: 'Undo' }).click();
      await expect.poll(() => stored(page)).toEqual(before);
      await expect(own(page)).toBeVisible();
    });
  });
}

/** A label that wraps stays inside its button. */
async function labelInside(button: Locator): Promise<void> {
  const [outer, label] = [(await button.boundingBox())!, (await button.locator('.mdc-button__label').boundingBox())!];
  expect(label.y).toBeGreaterThanOrEqual(outer.y - 1);
  expect(label.y + label.height).toBeLessThanOrEqual(outer.y + outer.height + 1);
}

for (const width of [390, 320]) {
  test(`OWN-175, OWN-177 (${width}, 200 % text): names wrap whole, both buttons can be pressed, nothing is wider than the page`, async ({ page }) => {
    await open(page, { width, height: 844 });
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('32px');
    expect(await sideways(page.locator('html'))).toBeLessThanOrEqual(0);
    await labelInside(own(page));
    await own(page).click();
    await expect(dlg(page).locator('.own-deck-confirm')).toBeFocused();
    expect(await sideways(page.locator('html'))).toBeLessThanOrEqual(0);
    expect(await sideways(dlg(page).locator('mat-dialog-content'))).toBeLessThanOrEqual(0);
    for (const name of await dlg(page).locator('app-card-count-tile .name').all()) {
      const cut = await name.evaluate((e) => {
        const s = getComputedStyle(e);
        return { whiteSpace: s.whiteSpace, overflow: s.overflow, over: e.scrollWidth - e.clientWidth };
      });
      expect(cut).toEqual({ whiteSpace: 'normal', overflow: 'visible', over: 0 });
    }
    // A trial click passes only when the button can be scrolled to and nothing lies over it.
    for (const sel of ['.own-deck-cancel', '.own-deck-confirm']) {
      const button = dlg(page).locator(sel);
      await button.click({ trial: true });
      await labelInside(button);
      const box = (await button.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(844);
    }
    await tile(page, second).getByRole('button', { name: `Remove 1 ${second.name}`, exact: true }).click();
    await expect(dlg(page).locator('.own-deck-confirm')).toHaveText('Add 3 copies');
  });
}

for (const width of [390, 1440]) {
  test(`OWN-174 (b) (${width}): the icons in the Missing area's buttons are level with their text`, async ({ page }) => {
    await open(page, { width, height: 844 });
    for (const button of [own(page), page.locator('app-deck-missing .copy-main')]) {
      await button.scrollIntoViewIfNeeded();
      const [icon, label] = await button.evaluate((b) =>
        ['app-icon', '.mdc-button__label'].map((sel) => {
          const r = b.querySelector(sel)!.getBoundingClientRect();
          return r.top + r.height / 2;
        }),
      );
      expect(Math.abs(icon - label)).toBeLessThanOrEqual(1.5);
    }
  });
}

test('OWN-176 (e) AC 103 (390): a swipe down on the handle closes, writes nothing and returns focus to the button', async ({ page }) => {
  await open(page, { width: 390, height: 844 });
  const before = await stored(page);
  await own(page).click();
  await expect(dlg(page).locator('.own-deck-confirm')).toBeFocused();
  await dismissNotice(page); // it can lie over the handle
  const handle = (await page.locator('.dialog-sheet-handle').boundingBox())!;
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x, y + i * 40);
  await page.mouse.up();
  await expect(page.locator('mat-dialog-container')).toHaveCount(0);
  await expect(own(page)).toBeFocused();
  expect(await stored(page)).toEqual(before);
});
