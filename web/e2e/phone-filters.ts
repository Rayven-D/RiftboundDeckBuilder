/**
 * H-2177: what a filter chosen in the phone's Filters sheet has to hold after a search, a sort or an earlier filter. Used on your
 * own pages (phone-filters-h2177.e2e.ts) and on a friend's (friend-phone-filters-h2177.emu.ts). Both use the generated cards of
 * the Large test set: cards 1 to 50 have Units, Legends, Battlefields and Runes (no Spell or Gear), and of the ten named
 * "Gambit" among them seven are Units and three are Legends.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { generateLargeSample } from '../src/app/shared/collection/sample-data';
import { pressPauseOver } from './fixtures';

export const PHONE = { width: 390, height: 844 };
export const PRICE_KEY = 'riftPrices.tcgplayer';

/** Made-up prices for the generated cards: $0.40 and $5.57 in turn, so a lowest price of $1 takes half of any ten cards in a row. */
export const generatedPrices = (): string =>
  JSON.stringify({
    readAt: Date.now(),
    doc: {
      schemaVersion: 1,
      enabled: true,
      source: 'tcgcsv',
      categoryId: 89,
      currency: 'USD',
      buildAt: '2026-12-14T20:06:31+0000',
      syncedAt: '2026-12-14T21:00:00.000Z',
      p: Object.fromEntries(
        Object.values(generateLargeSample(5000).catalog.cards).map((c, i) => [c.defaultPrintingId, { id: 900000 + i, n: i % 2 ? 5.57 : 0.4 }]),
      ),
      stats: { linked: 0, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
    },
  });

export interface ListPage {
  /** In the test titles and the "WAIT" lines. */
  readonly name: string;
  readonly kind: 'cards' | 'decks';
  /** The address path, and the page that Back shows. */
  readonly path: string;
  readonly from: string;
  readonly tile: string;
  readonly count: string;
  /** Every tile is in the page (the Collections draw only the rows near the view). */
  readonly drawsAll: boolean;
  /** The sheet has the price filter. */
  readonly price: boolean;
  /** How many the text of `TYPED` finds, and how many of those the first filter keeps. */
  readonly typed: readonly [string, string];
}

type Params = Record<string, string>;
/** What the page has to show: the total the sheet's button promised, the filters on, and the address. */
interface Held {
  readonly total: string;
  readonly on: number;
  readonly address: Params;
}

const FILTERS = {
  cards: [
    { key: 'cat', value: 'unit', name: 'Unit' },
    { key: 'cat', value: 'legend', name: 'Legend' },
    { key: 'cat', value: 'battlefield', name: 'Battlefield' },
  ],
  decks: [
    { key: 'lock', value: 'locked', name: '' },
    { key: 'legality', value: 'legal', name: '' },
    { key: 'source', value: 'user', name: '' },
  ],
} as const;
/** FRND-057: a friend's decks carry no source, so there the third one is Ownership. */
const FRIEND_THIRD = { key: 'own', value: 'ready', name: '' } as const;
const SEARCH = { cards: 'Gambit', decks: 'Generated' } as const;
/** Typed right before the sheet opens; `EARLIER` is a search from before it, which the text replaces. */
const TYPED = { cards: 'Gambit', decks: 'Locked A' } as const;
const EARLIER = { cards: 'Warden', decks: 'Generated' } as const;

const dialog = (page: Page): Locator => page.locator('mat-dialog-container');
const filtersButton = (page: Page): Locator => page.getByRole('button', { name: /^Filters/ }).first();
const show = (page: Page): Locator => dialog(page).locator('.show');
const path = (page: Page): string => new URL(page.url()).pathname;
/** The query string; the values of one key are sorted, as their order means nothing. */
const params = (page: Page): Params =>
  Object.fromEntries([...new URL(page.url()).searchParams].map(([k, v]) => [k, v.split(',').sort().join()]));
const numberIn = (text: string): string => {
  const n = /[\d,]+/.exec(text)?.[0];
  if (!n) throw new Error(`no number in "${text}"`);
  return n;
};

/** The page is loaded and no notice covers it. Once per load. */
export async function listReady(page: Page, list: ListPage): Promise<void> {
  await expect(page.locator(list.count)).toHaveText(/\d/, { timeout: 30_000 }); // only once the list is there, also with no match
  if (page.viewportSize()!.width <= PHONE.width) await expect(filtersButton(page)).toBeEnabled(); // wider, each filter is a menu
  await page.addStyleTag({ content: 'mat-snack-bar-container { display: none !important; }' });
}

const field = (page: Page): Locator => page.locator('main input[type="search"]').first();

async function search(page: Page, list: ListPage, text: string = SEARCH[list.kind]): Promise<void> {
  const total = async () => numberIn(await page.locator(list.count).innerText());
  const before = await total();
  await field(page).fill(text);
  await expect.poll(() => params(page)).toEqual({ q: text });
  await expect.poll(total).not.toBe(before);
}

async function sort(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Sort by' }).first().click();
  await page.locator('[role="menuitemradio"][aria-checked="false"]').first().click();
  await expect.poll(() => Object.keys(params(page))).toEqual(['sort']);
  await expect(page.locator('[role="menuitemradio"]')).toHaveCount(0);
}

async function openSheet(page: Page): Promise<void> {
  await pressPauseOver(page);
  await filtersButton(page).click();
  await expect(show(page)).toBeVisible();
  await pressPauseOver(page); // the entrance
}

async function choose(page: Page, list: ListPage, nth: 0 | 1 | 2): Promise<Params> {
  const f = list.kind === 'decks' && nth === 2 && list.path.startsWith('/friends/') ? FRIEND_THIRD : FILTERS[list.kind][nth];
  if (list.kind === 'cards') {
    const option = dialog(page).getByRole('group', { name: 'Type', exact: true }).getByRole('checkbox', { name: f.name });
    await option.click();
    await expect(option).toHaveAttribute('aria-checked', 'true');
  } else {
    const option = dialog(page).locator(`input[name="${f.key}"]`).nth(1);
    await option.click();
    await expect(option).toBeChecked();
  }
  return { [f.key]: f.value };
}

/** Presses Show; `on` filters and `address` have to follow. Prints how long the old list stood there without the sheet. */
async function pressShow(page: Page, list: ListPage, on: number, address: Params): Promise<Held> {
  // The press before this one is drawn with the next frame: read earlier, the button still says the old number.
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  const total = numberIn(await show(page).innerText());
  const wait = page.evaluate(
    () =>
      new Promise<number>((done) => {
        const label = () => [...document.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? '').find((l) => l.startsWith('Filters'));
        const [old, start] = [label(), performance.now()];
        let gone = 0;
        const look = () => {
          const now = performance.now();
          if (!gone && !document.querySelector('mat-dialog-container')) gone = now;
          if (gone && label() !== old) done(now - gone);
          else if (now - start > 6000) done(-1);
          else requestAnimationFrame(look);
        };
        look();
      }),
  );
  await show(page).click();
  await expect(dialog(page)).toHaveCount(0);
  const ms = await wait;
  console.log(`WAIT ${list.name} ${ms < 0 ? 'never' : Math.round(ms)}`);
  return { total, on, address };
}

const label = (list: ListPage, on: number): string => (on ? `Filters, ${on} ${list.kind === 'cards' ? 'active' : 'on'}` : 'Filters');

/** The list, the count on the button and the address: now, once a late history step would be over, and after a reload. */
async function expectHeld(page: Page, list: ListPage, held: Held): Promise<void> {
  const check = async () => {
    await expect(filtersButton(page)).toHaveAttribute('aria-label', label(list, held.on));
    await expect(page.locator(list.count)).toHaveText(new RegExp(`^\\s*(Showing )?${held.total} `));
    if (list.drawsAll) await expect(page.locator(list.tile)).toHaveCount(Number(held.total.replace(/,/g, '')));
    await expect.poll(() => params(page)).toEqual(held.address);
    expect(path(page)).toBe(list.path);
  };
  await check();
  await page.waitForTimeout(700);
  await check();
  await page.reload();
  await listReady(page, list);
  await check();
}

/** One Back leaves the page, and the page before has no filter. */
async function backLeaves(page: Page, list: ListPage): Promise<void> {
  await page.goBack();
  await expect.poll(() => path(page)).toBe(list.from);
  await page.waitForTimeout(700); // time for a late write
  expect([path(page), params(page)]).toEqual([list.from, {}]);
}

/**
 * Types letter by letter and presses Filters `delay` ms after the last one, all inside the page, so nothing of Playwright's own
 * time counts. Returns the delay it really was.
 */
async function typeThenOpen(page: Page, list: ListPage, delay: number): Promise<number> {
  await pressPauseOver(page);
  const took = await page.evaluate(
    ([text, ms]) =>
      new Promise<number>((done) => {
        const input = document.querySelector<HTMLInputElement>('main input[type="search"]')!;
        const button = [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label')?.startsWith('Filters'))!;
        input.focus();
        let last = 0;
        for (let i = 1; i <= text.length; i++) {
          input.value = text.slice(0, i);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          last = performance.now();
        }
        const press = () => {
          const passed = performance.now() - last;
          if (passed < ms) return void setTimeout(press, ms - passed);
          button.click();
          done(passed);
        };
        press();
      }),
    [TYPED[list.kind], delay] as const,
  );
  await expect(show(page)).toBeVisible();
  await pressPauseOver(page); // the entrance, and the 150 ms are over
  return took;
}

/** After the sheet has gone, before any check, so a run without the fix gives the figures too. */
async function printTyped(page: Page, list: ListPage, delay: number, took: number, how: string): Promise<void> {
  await page.waitForTimeout(700);
  const query = decodeURIComponent(new URL(page.url()).search);
  console.log(`TYPED ${list.name} ${delay} text=${await field(page).inputValue()} address=${query} (${how}, pressed after ${Math.round(took)} ms)`);
}

const typedThenFilter = (delay: number, earlier: boolean): Scenario => ({
  title: `Filters opened ${delay} ms after the last letter${earlier ? ' of a second search' : ''}: the text and the filter both stay`,
  run: async (page, list) => {
    if (earlier) await search(page, list, EARLIER[list.kind]);
    const took = await typeThenOpen(page, list, delay);
    const promised = numberIn(await show(page).innerText());
    const chosen = await choose(page, list, 0);
    const held = await pressShow(page, list, 1, { q: TYPED[list.kind], ...chosen });
    await printTyped(page, list, delay, took, 'Show');
    expect(promised, 'the Show button counts the typed text').toBe(list.typed[0]);
    expect(held.total).toBe(list.typed[1]);
    await expect(field(page)).toHaveValue(TYPED[list.kind]);
    await expectHeld(page, list, held);
    await expect(field(page)).toHaveValue(TYPED[list.kind]); // after the reload
    await backLeaves(page, list);
  },
});

/** Without Show: the X, Escape and Back. */
const CLOSES: readonly [string, (page: Page) => Promise<unknown>][] = [
  ['Close', (page) => dialog(page).getByRole('button', { name: 'Close', exact: true }).click()],
  ['Escape', (page) => page.keyboard.press('Escape')],
  ['Back', (page) => page.goBack()],
];

export interface Scenario {
  readonly title: string;
  readonly prices?: true;
  readonly run: (page: Page, list: ListPage) => Promise<void>;
}

/** Each starts on the open page with nothing searched, sorted or filtered. */
export const SCENARIOS: readonly Scenario[] = [
  {
    title: 'a search, then a filter',
    run: async (page, list) => {
      await search(page, list);
      const before = numberIn(await page.locator(list.count).innerText());
      await openSheet(page);
      const held = await pressShow(page, list, 1, { ...params(page), ...(await choose(page, list, 0)) });
      expect(held.total, 'the filter takes some of the found ones off').not.toBe(before);
      await expectHeld(page, list, held);
      await backLeaves(page, list);
    },
  },
  {
    title: 'a sort, then a filter',
    run: async (page, list) => {
      await sort(page);
      await openSheet(page);
      await expectHeld(page, list, await pressShow(page, list, 1, { ...params(page), ...(await choose(page, list, 0)) }));
      await backLeaves(page, list);
    },
  },
  {
    title: 'two filters in a row',
    run: async (page, list) => {
      await openSheet(page);
      const first = await choose(page, list, 0);
      await pressShow(page, list, 1, first);
      await expect.poll(() => params(page)).toEqual(first);
      await openSheet(page);
      const second = await choose(page, list, 1);
      const both = list.kind === 'cards' ? { cat: 'legend,unit' } : { ...first, ...second };
      await expectHeld(page, list, await pressShow(page, list, 2, both));
      await backLeaves(page, list);
    },
  },
  {
    title: 'three filters in a row',
    run: async (page, list) => {
      let address: Params = {};
      for (const nth of [0, 1, 2] as const) {
        await openSheet(page);
        const chosen = await choose(page, list, nth);
        address = list.kind === 'cards' ? { cat: [address['cat'], chosen['cat']].filter(Boolean).join().split(',').sort().join() } : { ...address, ...chosen };
        const held = await pressShow(page, list, nth + 1, address);
        await expect(filtersButton(page)).toHaveAttribute('aria-label', label(list, nth + 1));
        await expect.poll(() => params(page)).toEqual(address);
        if (nth === 2) await expectHeld(page, list, held);
      }
      await backLeaves(page, list);
    },
  },
  {
    title: 'Clear all in the sheet after a search and a filter',
    run: async (page, list) => {
      await search(page, list);
      const searched = params(page);
      await openSheet(page);
      const filtered = { ...searched, ...(await choose(page, list, 0)) };
      await pressShow(page, list, 1, filtered);
      await expect.poll(() => params(page)).toEqual(filtered);
      await openSheet(page);
      await dialog(page).getByRole('button', { name: list.kind === 'cards' ? 'Clear all' : 'Clear filters', exact: true }).click();
      // In the sheet both keep the search: SEARCH-050 on the card lists, and on Decks as the search is on the toolbar.
      await expectHeld(page, list, await pressShow(page, list, 0, searched));
      await backLeaves(page, list);
    },
  },
  {
    title: 'a search, then a lowest price',
    prices: true,
    run: async (page, list) => {
      await search(page, list);
      const before = numberIn(await page.locator(list.count).innerText());
      await openSheet(page);
      const low = dialog(page).getByRole('slider', { name: 'Lowest price' });
      await low.scrollIntoViewIfNeeded();
      for (let i = 0; i < 4; i++) await low.press('ArrowRight');
      await expect(low).toHaveAttribute('aria-valuetext', '$1.00');
      const held = await pressShow(page, list, 1, { ...params(page), priceMin: '1' });
      expect(held.total, 'the price takes some of the found ones off').not.toBe(before);
      await expectHeld(page, list, held);
      await backLeaves(page, list);
    },
  },
  {
    title: 'Back right after Show leaves the page and takes no filter along',
    run: async (page, list) => {
      await search(page, list); // so the sheet's own step back starts a real navigation
      await openSheet(page);
      await choose(page, list, 0);
      // The person's Back comes the moment the sheet's own step back has arrived, while its navigation still runs.
      await page.evaluate(() => addEventListener('popstate', () => setTimeout(() => history.back(), 0), { once: true }));
      await show(page).click();
      await expect.poll(() => path(page)).toBe(list.from);
      await page.waitForTimeout(700);
      expect([path(page), params(page)]).toEqual([list.from, {}]);
    },
  },
  typedThenFilter(0, false),
  typedThenFilter(0, true),
  typedThenFilter(100, true),
  typedThenFilter(300, true),
  {
    title: 'Filters opened right after the last letter and closed without Show: the text stays',
    run: async (page, list) => {
      for (const [how, close] of CLOSES) {
        // From the whole list again: the last text and the earlier search find as many.
        await field(page).fill('');
        await expect.poll(() => params(page)).toEqual({});
        await expect(page.locator(list.count)).not.toHaveText(new RegExp(`^\\s*(Showing )?${list.typed[0]} `));
        await search(page, list, EARLIER[list.kind]);
        const took = await typeThenOpen(page, list, 0);
        await close(page);
        await expect(dialog(page)).toHaveCount(0);
        await printTyped(page, list, 0, took, how);
        await expect(field(page)).toHaveValue(TYPED[list.kind]);
        await expectHeld(page, list, { total: list.typed[0], on: 0, address: { q: TYPED[list.kind] } });
        await expect(field(page)).toHaveValue(TYPED[list.kind]); // after the reload
      }
    },
  },
];
