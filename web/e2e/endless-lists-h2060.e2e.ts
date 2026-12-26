/**
 * H-2060 (SPEC-014 SEARCH-083, ACs 37 to 39; RJ 2026-12-25: "so the user doesn't have to keep pressing "show more cards"
 * every time"): card searches add cards before the user reaches the end, in a real browser at 390 and 1440. Wishlist's
 * Add cards (a sheet or dialog that scrolls inside itself) and the deck editor (the page at 1440, its sheet at 390) use
 * the generated Large set, about 1,700 cards. Generated cards have no domain, so the guide has nothing to offer from
 * them: it runs on the shipped card data with a plain picture in place of every card's.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, dismissNotice, pressInPlace, seedStorage, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

const SIZES = [
  { label: '390', width: 390, height: 844 },
  { label: '1440', width: 1440, height: 900 },
];
type Size = (typeof SIZES)[number];
const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 744 1039"><rect width="744" height="1039" fill="#456"/></svg>';

interface List {
  /** What scrolls: the page's <html>, or the sheet's or dialog's body. */
  readonly scroller: Locator;
  readonly items: Locator;
  readonly count: Locator;
  readonly bar: Locator;
  readonly more: Locator;
}

const listIn = (scope: Locator, scroller: Locator, items: string, countId: string): List => ({
  scroller,
  items: scope.locator(items),
  count: scope.locator(`#${countId}`),
  bar: scope.locator('app-card-search'),
  more: scope.getByRole('button', { name: 'Show more cards' }),
});

let large: Seed;
let real: Seed;
/** As `real`, with about 30 owned cards for the guide's Main Deck: more than fit on the screen, fewer than 60. */
let owned: Seed;
test.beforeAll(async () => {
  large = await buildSeed();
  real = await buildRealSeed();
  owned = await buildRealSeed({ units: 120 });
});

/** New deck with its Legend chosen, on the Main Deck step. */
async function openMainDeck(page: Page, seed: Seed): Promise<void> {
  page.on('dialog', (d) => void d.accept());
  await seedStorage(page, seed);
  await page.goto('/decks/new');
  await expect(page.locator('#guide-heading')).toContainText('Legend');
  await page.locator('[data-result="ninetailed fox"] button.card').click();
  await page.locator('button[data-step="main"]').click();
  await expect(page.locator('#guide-heading')).toContainText('Main Deck');
}

const PLACES: { name: string; open: (page: Page, size: Size) => Promise<List>; details?: string; add?: string }[] = [
  {
    name: 'Wishlist Add cards',
    add: 'button.half--add',
    open: async (page) => {
      await seedStorage(page, large);
      await page.goto('/wishlist');
      await page.getByRole('button', { name: 'Add cards' }).first().click();
      const dialog = page.getByRole('dialog', { name: 'Add cards' });
      return listIn(dialog, dialog.locator('.sheet-body'), 'li.result', 'wish-add-count');
    },
  },
  {
    name: 'deck editor',
    details: 'button.body',
    add: 'button.add',
    open: async (page, size) => {
      await seedStorage(page, large);
      await page.goto(`/decks/${OPEN_DECK_ID}/edit`);
      if (size.width > 1000) return listIn(page.locator('app-editor-search'), page.locator('html'), 'li[data-result]', 'editor-search-count');
      await page.getByRole('button', { name: 'Add cards' }).click();
      const sheet = page.locator('app-editor-search-sheet');
      return listIn(sheet, sheet.locator('.sheet-body'), 'li[data-result]', 'editor-search-count');
    },
  },
  {
    name: 'guide, Main Deck',
    details: 'button.corner',
    open: async (page) => {
      await openMainDeck(page, real);
      // All cards. Here, not on the Legend step: with no Legend owned the switch is off for good there (DECK-160 (b)).
      const mine = page.locator('button.mine');
      if ((await mine.getAttribute('aria-pressed')) === 'true') await mine.click();
      await expect(mine).toHaveAttribute('aria-pressed', 'false');
      return listIn(page.locator('app-guide-cards'), page.locator('html'), 'li[data-result]', 'editor-search-count');
    },
  },
];

async function prepare(page: Page, size: Size): Promise<void> {
  test.setTimeout(120_000);
  await blockFirebase(page.context());
  await page.context().route(/rgpub\.io/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // H-2160: the background load of two pages would count as something the list asked for.
  await page.addInitScript(() => Object.assign(window, { requestIdleCallback: () => 0 }));
}

async function start(page: Page, size: Size, place: (typeof PLACES)[number]): Promise<List> {
  await prepare(page, size);
  const list = await place.open(page, size);
  await expect(list.items).toHaveCount(60);
  await dismissNotice(page);
  await page.waitForTimeout(600); // the sheet has finished opening
  await expect(list.items).toHaveCount(60);
  return list;
}

/** The number of cards listed once it has stopped changing. */
async function settled(page: Page, list: List): Promise<number> {
  let n = -1;
  await expect
    .poll(async () => {
      const last = n;
      n = await list.items.count();
      return n === last;
    }, { intervals: [250] })
    .toBe(true);
  return n;
}

/** Goes to the end in one step, as a fast throw does. */
const toEnd = (list: List) => list.scroller.evaluate((e) => e.scrollTo({ top: e.scrollHeight, behavior: 'instant' }));
const topOf = (item: Locator) => item.evaluate((e) => e.getBoundingClientRect().top);

/** The last control of the last card listed gets focus from the keyboard: the end is then near. */
async function focusLastCard(page: Page, list: List): Promise<void> {
  await list.bar.locator('button').last().focus();
  await page.keyboard.press('Tab'); // from here on the browser counts focus as the keyboard's
  await list.items.last().locator('button').last().evaluate((b: HTMLElement) => b.focus());
}
const focusIsOnMore = (list: List) => list.more.evaluate((b) => b === document.activeElement);

/** A card whose `button` is fully in view, and not under the bar or the page's own bars. */
async function cardInView(list: List, button: string): Promise<number> {
  const at = await list.items.evaluateAll((all, sel) => {
    const free = (b: Element) => {
      const r = b.getBoundingClientRect();
      const points = [[r.left + r.width / 2, r.top + 3], [r.left + r.width / 2, r.top + r.height / 2], [r.left + r.width / 2, r.bottom - 3]];
      return points.every(([x, y]) => b.contains(document.elementFromPoint(x, y)));
    };
    return all.findIndex((li) => {
      const b = li.querySelector(sel);
      return !!b && free(b);
    });
  }, button);
  expect(at, 'a card in view').toBeGreaterThanOrEqual(0);
  return at;
}

/**
 * From now on: every text that comes up in a live region, and every request that isn't for a picture. Left out: the app's
 * notices and Firebase's own code, since blocked Firebase brings "Couldn't sync." at a moment of its own.
 */
async function watch(page: Page): Promise<{ said: () => Promise<string[]>; asked: string[] }> {
  const asked: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() !== 'image' && !/firebase/i.test(r.url())) asked.push(`${r.resourceType()} ${r.url()}`);
  });
  await page.evaluate(() => {
    const live = '[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"], [role="log"], output';
    const said: string[] = ((window as unknown as { said: string[] }).said = []);
    new MutationObserver((changes) => {
      for (const { target, addedNodes } of changes) {
        const at = target instanceof Element ? target : target.parentElement;
        const inside = [...addedNodes].filter((n) => n instanceof Element).flatMap((n) => [n, ...n.querySelectorAll('*')]).filter((n) => n.matches(live));
        for (const region of [at?.closest(live), ...inside]) {
          const text = region?.textContent?.trim();
          if (text && !region?.closest('mat-snack-bar-container')) said.push(text);
        }
      }
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });
  });
  return { said: () => page.evaluate(() => (window as unknown as { said: string[] }).said), asked };
}

for (const size of SIZES) {
  for (const place of PLACES) {
    test.describe(`${place.name} (${size.label})`, () => {
      test('SEARCH-083 (b), (d), (f) / AC 37: scrolling alone reaches every card; nothing in view moves, a jump to the end doesn\'t load everything, the count line stays, nothing is announced and only pictures are asked for', async ({ page }) => {
        const list = await start(page, size, place);
        const said = await list.count.textContent();
        const total = Number(/[\d,]+/.exec(said ?? '')![0].replace(/,/g, ''));
        expect(total).toBeGreaterThan(120);
        const seen = await watch(page);
        for (let shown = 60, round = 0; shown < total; round++) {
          expect(round).toBeLessThan(60);
          await expect(list.more).toHaveCSS('opacity', '0');
          // Read in the same step as the jump, so before anything was added.
          const last = list.items.nth(shown - 1);
          const before = await last.evaluate((li, inner) => {
            const scroller = inner ? li.closest('.sheet-body')! : document.documentElement;
            scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'instant' });
            return li.getBoundingClientRect().top;
          }, (await list.scroller.getAttribute('class'))?.includes('sheet-body') ?? false);
          await expect.poll(() => list.items.count()).toBeGreaterThan(shown);
          const now = await settled(page, list);
          expect(now - shown).toBeLessThanOrEqual(180);
          expect(Math.abs((await topOf(last)) - before)).toBeLessThanOrEqual(1);
          shown = now;
        }
        await expect(list.items).toHaveCount(total);
        await expect(list.more).toHaveCount(0);
        await expect(list.count).toHaveText(said!);
        expect(await seen.said(), 'announced').toEqual([]);
        expect(seen.asked, 'asked for, besides pictures').toEqual([]);
      });

      test('SEARCH-083 (c) / AC 38: a new search starts at the first 60, from the list\'s top, with focus still in the search box', async ({ page }) => {
        const list = await start(page, size, place);
        await toEnd(list);
        await expect.poll(() => list.items.count()).toBeGreaterThan(60);
        await settled(page, list);
        const open = list.bar.getByRole('button', { name: 'Search', exact: true });
        if (await open.count()) await open.click(); // the guide on a phone
        const field = list.bar.locator('input[type="search"]');
        await field.click();
        await page.keyboard.type('a');
        await expect(list.count).toContainText('Showing');
        expect(await settled(page, list)).toBeLessThanOrEqual(60);
        const bar = (await list.bar.boundingBox())!;
        const first = await topOf(list.items.first());
        expect(first).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
        expect(first).toBeLessThanOrEqual(bar.y + bar.height + 120);
        await expect(field).toBeFocused();
      });

      test('SEARCH-083 (e) / AC 39: Tab gets past the list; the button adds 60 for the keyboard, the wheel starts the adding again', async ({ page }) => {
        const list = await start(page, size, place);
        await focusLastCard(page, list);
        await expect(list.more).toHaveCSS('opacity', '1');
        expect((await list.more.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await page.keyboard.press('Tab');
        expect(await focusIsOnMore(list)).toBe(true);
        expect(await settled(page, list)).toBe(60);

        // Past the button: what has focus now stays where it is.
        await page.keyboard.press('Tab');
        expect(await focusIsOnMore(list)).toBe(false);
        await page.waitForTimeout(200);
        const at = () => page.evaluate(() => {
          const a = document.activeElement!;
          return { is: a.outerHTML.slice(0, 200), top: Math.round(a.getBoundingClientRect().top) };
        });
        const focused = await at();
        await page.waitForTimeout(800);
        expect(await at()).toEqual(focused);
        await expect(list.items).toHaveCount(60);

        await list.more.focus();
        await page.keyboard.press('Enter');
        await expect(list.items).toHaveCount(120);
        await expect.poll(() => list.items.nth(60).evaluate((li) => li.contains(document.activeElement))).toBe(true);
        expect(await settled(page, list)).toBe(120);
        await expect(list.items.nth(60).locator('button').first()).toBeInViewport();

        await page.mouse.move(size.width / 3, size.height / 2);
        await page.mouse.wheel(0, 100);
        await toEnd(list);
        await expect.poll(() => list.items.count()).toBeGreaterThan(120);
      });

      test('SEARCH-083 (e) / AC 39: a mouse press on the button adds cards, focus stays on it and adding goes on by itself', async ({ page }) => {
        const list = await start(page, size, place);
        await focusLastCard(page, list);
        await page.keyboard.press('Tab');
        expect(await focusIsOnMore(list)).toBe(true);
        await pressInPlace(page, list.more);
        await expect.poll(() => list.items.count()).toBeGreaterThanOrEqual(120);
        expect(await focusIsOnMore(list)).toBe(true);
        const shown = await settled(page, list);
        await toEnd(list);
        await expect.poll(() => list.items.count()).toBeGreaterThan(shown);
      });

      test('SEARCH-083 (c), (d) / AC 38: adding a card, and opening and closing its details, keep the place and the cards listed', async ({ page }) => {
        const list = await start(page, size, place);
        await toEnd(list);
        await expect.poll(() => list.items.count()).toBeGreaterThan(60);
        const shown = await settled(page, list);
        const buttons = [place.details, place.add].filter((b) => b !== undefined);
        for (const button of buttons) {
          const item = list.items.nth(await cardInView(list, button));
          const top = await topOf(item);
          await pressInPlace(page, item.locator(button));
          if (button === place.details) {
            const details = page.locator('app-editor-card-dialog');
            await expect(details).toBeVisible();
            await details.getByRole('button', { name: 'Close', exact: true }).click();
            await expect(details).toHaveCount(0);
          }
          await page.waitForTimeout(500);
          await expect(list.items).toHaveCount(shown);
          expect(Math.abs((await topOf(item)) - top), button).toBeLessThanOrEqual(1);
        }
      });
    });
  }
}

test('SEARCH-083 (c) / AC 38 (390): My cards on or off in the guide starts at the first cards, from the list\'s top', async ({ page }) => {
  const list = await start(page, SIZES[0], PLACES[2]);
  const mine = page.locator('button.mine');
  await toEnd(list);
  await expect.poll(() => list.items.count()).toBeGreaterThan(60);
  await settled(page, list);
  await mine.dispatchEvent('click'); // the row is above the screen now, and this leaves the page where it is
  await expect(mine).toHaveAttribute('aria-pressed', 'true');
  expect(await settled(page, list)).toBeLessThanOrEqual(60);
  await mine.dispatchEvent('click');
  await expect(mine).toHaveAttribute('aria-pressed', 'false');
  expect(await settled(page, list)).toBe(60);
  const bar = (await list.bar.boundingBox())!;
  expect(await topOf(list.items.first())).toBeLessThanOrEqual(bar.y + bar.height + 120);
});

for (const size of SIZES) {
  test(`DECK-160 (d), SEARCH-083 (c) (${size.label}): Show all cards at the end of My cards puts focus on the My cards switch, in view with its ring and clear of the step chain (H-2102)`, async ({ page }) => {
    await prepare(page, size);
    await openMainDeck(page, owned);
    const mine = page.locator('button.mine');
    await expect(mine).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('app-guide-cards li[data-result]').first()).toBeVisible();
    await dismissNotice(page);
    const all = page.getByRole('button', { name: 'Show all cards' });
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await all.focus();
    await expect(mine).not.toBeInViewport(); // the list is longer than the screen
    await page.keyboard.press('Enter');
    await expect(mine).toHaveAttribute('aria-pressed', 'false');
    await expect(all).toHaveCount(0);
    await expect(mine).toBeFocused();
    await page.waitForTimeout(300); // the browser has scrolled
    const at = await mine.evaluate((b) => {
      const r = b.getBoundingClientRect();
      const css = getComputedStyle(b);
      const ring = Number.parseFloat(css.outlineWidth) + Number.parseFloat(css.outlineOffset);
      const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
      const points = [[x, r.top + 3], [x, y], [x, r.bottom - 3], [r.left + 3, y], [r.right - 3, y]];
      return {
        keyboard: b.matches(':focus-visible'),
        style: css.outlineStyle,
        hit: points.map(([px, py]) => b.contains(document.elementFromPoint(px, py))),
        top: r.top - ring,
        bottom: r.bottom + ring,
        chain: document.querySelector('nav.chain')!.getBoundingClientRect().bottom,
        height: innerHeight,
      };
    });
    expect(at.keyboard).toBe(true);
    expect(at.style).not.toBe('none');
    expect(at.hit, 'nothing lies over the switch').toEqual([true, true, true, true, true]);
    expect(at.top, 'the ring starts below the chain').toBeGreaterThanOrEqual(at.chain);
    expect(at.bottom).toBeLessThanOrEqual(at.height);
    await expect(page.locator('app-guide-cards li[data-result]').first()).toBeInViewport(); // the list's top
  });
}
