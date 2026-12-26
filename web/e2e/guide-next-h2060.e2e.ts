/**
 * H-2060 (SPEC-006 DECK-173, DECK-168, DECK-169, ACs 91 to 93; RJ 2026-12-25: "have it float on the bottom right, like
 * the add to collections button so it's quickly reachable"): the floating Next of the guided New deck in a real browser,
 * at 390 and 1440 and where it matters at 320, 768 and 1024. The shipped card data with a plain picture in place of every
 * card's; the price document is invented, so the page has its price line. Colours, folding and focus rules without a
 * layout are in `page-fab.spec.ts` and `guided-deck-page.spec.ts`. Set E2E_SHOTS to a folder to keep screenshots.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { catalogFromSnapshot, type CardSnapshotFile } from '../src/app/core/cards/card-snapshot';
import { COLLECTION_KEY, blockFirebase, dismissNotice, pressInPlace, seedStorage, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

const LEGEND = 'ninetailed fox';
const PHONE = { label: '390', width: 390, height: 844 };
const DESKTOP = { label: '1440', width: 1440, height: 900 };
const SIZES = [PHONE, DESKTOP];
const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 744 1039"><rect width="744" height="1039" fill="#456"/></svg>';
const PRICES = JSON.stringify({
  readAt: Date.now() - 60 * 60 * 1000,
  doc: {
    schemaVersion: 1,
    enabled: true,
    source: 'tcgcsv',
    categoryId: 89,
    currency: 'USD',
    buildAt: '2026-12-14T20:06:31+0000',
    syncedAt: '2026-12-14T21:00:00.000Z',
    p: { 'OGN-007/298': { id: 900007, n: 0.4, f: 1.1 } },
    stats: { linked: 1, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
  },
});
/** The steps with a Next, and its words on them. */
const WORDS = { legend: 'Next: Champion', champion: 'Next: Main Deck', main: 'Next: Battlefields', battlefields: 'Next: Sideboard', sideboard: 'Next: Review' } as const;
type Step = keyof typeof WORDS;
const STEPS = Object.keys(WORDS) as Step[];

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

const next = (page: Page) => page.locator('button.page-fab');
const heading = (page: Page) => page.locator('#guide-heading');
const tag = (page: Page, id: string) => page.locator(`button[data-step="${id}"]`);
const items = (page: Page) => page.locator('li[data-result]');
const art = (item: Locator) => item.locator('button.card');
const corner = (item: Locator) => item.locator('button.corner');
const chosen = (page: Page) => page.locator(`[data-result="${LEGEND}"]`);

const shot = async (page: Page, name: string) => {
  const dir = process.env['E2E_SHOTS'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
};

interface Size {
  width: number;
  height: number;
}

async function prepare(page: Page, size: Size, data = seed): Promise<void> {
  await blockFirebase(page.context());
  await page.context().route(/rgpub\.io/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
  await page.setViewportSize(size);
  await seedStorage(page, data);
  await page.evaluate((v) => localStorage.setItem('riftPrices.tcgplayer', v), PRICES);
  page.on('dialog', (d) => void d.accept());
}

/**
 * The page itself gets `width` px. The root keeps room for a scrollbar (`scrollbar-gutter: stable`), also in a headless
 * browser, which hides the bar and counts that room in `clientWidth`; so the root's own box is measured.
 */
async function fit(page: Page, size: Size): Promise<void> {
  await page.waitForTimeout(700); // the page's styles, its own thin scrollbar with them, are there
  await dismissNotice(page);
  const width = () => page.evaluate(() => document.documentElement.getBoundingClientRect().width);
  const bar = (await page.evaluate(() => innerWidth)) - (await width());
  if (bar > 0) await page.setViewportSize({ width: size.width + bar, height: size.height });
  await page.waitForTimeout(200);
  expect(await width()).toBe(size.width);
}

async function openGuide(page: Page, size: Size): Promise<void> {
  await page.goto('/decks/new');
  await expect(heading(page)).toContainText('Legend');
  await expect(items(page).first()).toBeVisible();
  await fit(page, size);
}

async function open(page: Page, size: Size, data = seed): Promise<void> {
  await prepare(page, size, data);
  await openGuide(page, size);
}

/** Next has arrived too: until then it is drawn smaller. */
async function chooseLegend(page: Page): Promise<void> {
  await art(chosen(page)).click();
  await expect(art(chosen(page))).toHaveAttribute('aria-pressed', 'true');
  await still(page);
}

async function go(page: Page, id: string): Promise<void> {
  if ((await tag(page, id).getAttribute('aria-current')) === 'step') return;
  await tag(page, id).click();
  await expect(tag(page, id)).toHaveAttribute('aria-current', 'step');
  await expect(heading(page)).toBeFocused();
  await still(page);
}

const allCards = async (page: Page) => {
  const mine = page.locator('button.mine');
  if ((await mine.count()) && (await mine.getAttribute('aria-pressed')) === 'true') await mine.click();
  if (await mine.count()) await expect(mine).toHaveAttribute('aria-pressed', 'false');
};

/** Waits until the page has stopped scrolling, growing and moving. */
const still = async (page: Page) => {
  let last = '';
  await expect
    .poll(async () => {
      const now = await page.evaluate(() => `${scrollY} ${document.documentElement.scrollHeight} ${document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity).length}`);
      const same = now === last && now.endsWith(' 0');
      last = now;
      return same;
    })
    .toBe(true);
};

/** To the end of the step with every card listed (SEARCH-083). */
async function toEnd(page: Page): Promise<void> {
  await expect
    .poll(
      async () => {
        await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
        return page.locator('app-endless-end button').count();
      },
      { timeout: 60_000, intervals: [100] },
    )
    .toBe(0);
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await still(page);
}

/** Of these, what lies under Next, on screen or behind the page's other bars. Something with no size isn't there. */
const underNext = (page: Page, selectors: string[]) =>
  page.evaluate((all) => {
    const n = document.querySelector('.page-fab')!.getBoundingClientRect();
    return all.flatMap((s) => {
      const found = [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
      if (!found.length) return [`${s}: not there`];
      return found.filter((r) => r.left < n.right && n.left < r.right && r.top < n.bottom && n.top < r.bottom).map((r) => `${s} at ${Math.round(r.left)}, ${Math.round(r.top)}`);
    });
  }, selectors);

/** How far the page is wider than its own box. Not `clientWidth`: that counts the room kept for the scrollbar (see `fit`). */
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.getBoundingClientRect().width);
const box = async (l: Locator) => (await l.boundingBox())!;
const wheel = async (page: Page, y: number) => {
  await page.mouse.move(page.viewportSize()!.width / 2, page.viewportSize()!.height / 2);
  await page.mouse.wheel(0, y);
  await still(page);
};

for (const size of SIZES)
  for (const colorScheme of ['dark', 'light'] as const)
    test(`DECK-173 (a) to (d) AC 84, 91 (${size.label}, ${colorScheme}): no Next without a Legend; then one at the bottom right on every step with its words, outlined or filled on its own colour, the same size; none on Review`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await open(page, size);
      await expect(next(page)).toHaveCount(0);
      await expect(page.locator('button.skip')).toHaveCount(0);
      await chooseLegend(page);
      /** The colours that aren't these tokens': fill, words, edge. */
      const wrong = (tokens: string[]) =>
        next(page).evaluate((b, all) => {
          const probe = b.parentElement!.appendChild(document.createElement('i'));
          const s = getComputedStyle(b);
          const now = [s.backgroundColor, s.color, s.borderTopColor];
          const out = all.flatMap((name, i) => {
            probe.style.color = `var(${name})`;
            return getComputedStyle(probe).color === now[i] ? [] : [`${name}: ${now[i]}`];
          });
          probe.remove();
          return s.borderTopWidth === '1px' ? out : [...out, s.borderTopWidth];
        }, tokens);
      const FILLED = ['--color-accent', '--color-accent-contrast', '--color-accent'];
      const OUTLINED = ['--color-surface', '--color-text', '--color-border-strong'];
      for (const id of STEPS) {
        await expect(tag(page, id)).toHaveAttribute('aria-current', 'step');
        await expect(next(page)).toHaveCount(1);
        await expect(next(page)).toHaveAccessibleName(WORDS[id]);
        await expect(page.getByRole('button', { name: /^Next:/ })).toHaveCount(1);
        await page.mouse.move(2, size.height / 2); // off the button: hover has its own colour
        await still(page);
        await expect.poll(() => wrong(id === 'legend' || id === 'sideboard' ? FILLED : OUTLINED), { message: id }).toEqual([]);
        const b = await box(next(page));
        expect(b.height, id).toBe(56);
        // As on Collection: 1rem over the tab bar (4rem and its 1px edge) or 1.5rem from the bottom; 16px over the footer on a short page.
        const footer = (await box(page.locator('.site-footer'))).y;
        const bottom = Math.min(size.width === 390 ? 844 - 65 - 16 : 900 - 24, footer - 16);
        expect(Math.abs(b.y + b.height - bottom), id).toBeLessThanOrEqual(1);
        if (size.width === 390) {
          expect(Math.abs(b.x + b.width - (390 - 16)), id).toBeLessThanOrEqual(1);
          const column = await page.locator('.main-col').evaluate((e) => e.getBoundingClientRect().right);
          expect(Math.abs(b.x + b.width - column), `${id}: the cards column's edge`).toBeLessThanOrEqual(1);
        }
        await shot(page, `next-${id}-${size.label}-${colorScheme}`);
        if (id === 'champion') {
          // Turning filled changes the colours, never the size.
          await art(items(page).first()).click();
          await expect(next(page)).not.toHaveClass(/outlined/);
          await page.mouse.move(2, size.height / 2);
          await still(page);
          await expect.poll(() => wrong(FILLED)).toEqual([]);
          expect(await box(next(page))).toEqual(b);
        }
        await pressInPlace(page, next(page));
        await expect(heading(page)).toBeFocused();
        expect(await page.evaluate(() => scrollY)).toBe(0);
      }
      await expect(tag(page, 'review')).toHaveAttribute('aria-current', 'step');
      await expect(next(page)).toHaveCount(0);
    });

test('DECK-173 (a) AC 91 (390): Next has its right and bottom edge where Collection has those of its Add to your collection button', async ({ page }) => {
  await prepare(page, PHONE);
  /** The floating button's edges at the top of the page, with the footer too far down to lift it. */
  const edges = async () => {
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await expect(next(page)).not.toHaveClass(/arriving|collapsed/);
    await still(page);
    expect((await box(page.locator('.site-footer'))).y, 'the footer is below the screen').toBeGreaterThan(PHONE.height);
    const b = await box(next(page));
    return { right: b.x + b.width, bottom: b.y + b.height };
  };
  await page.goto('/collection');
  await expect(next(page)).toHaveAccessibleName('Add to your collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  await fit(page, PHONE);
  const add = await edges();
  await openGuide(page, PHONE);
  await chooseLegend(page);
  await expect(next(page)).toHaveAccessibleName(WORDS.legend);
  const step = await edges();
  expect(Math.abs(step.right - add.right), 'right').toBeLessThanOrEqual(1);
  expect(Math.abs(step.bottom - add.bottom), 'bottom').toBeLessThanOrEqual(1);
});

for (const size of [{ label: '1024', width: 1024, height: 768 }, DESKTOP])
  test(`DECK-173 (a), (d) AC 92 (${size.label}): Next ends where the cards do and touches nothing of the deck list, sidebar open and closed; it stays in place while the page scrolls and never folds`, async ({ page }) => {
    await open(page, size);
    await chooseLegend(page);
    await go(page, 'main');
    await allCards(page);
    const toggle = page.getByRole('button', { name: /^(Collapse|Expand) sidebar$/ });
    for (let i = 0; i < 2; i++) {
      await page.waitForTimeout(400); // the sidebar's width transition
      const state = await toggle.getAttribute('aria-label');
      const right = (s: string) => page.locator(s).evaluate((e) => e.getBoundingClientRect().right);
      expect(Math.abs((await right('.page-fab')) - (await right('.main-col'))), state!).toBeLessThanOrEqual(1);
      expect(await underNext(page, ['aside.deck-panel', '.names']), state!).toEqual([]);
      const rest = await box(next(page));
      await wheel(page, 700);
      expect(await page.evaluate(() => scrollY)).toBeGreaterThan(300);
      await expect(next(page)).not.toHaveClass(/collapsed/);
      expect(await box(next(page))).toEqual(rest);
      await shot(page, `next-main-${size.label}-${i}`);
      await wheel(page, -5000);
      await toggle.click();
    }
  });

for (const size of SIZES)
  test(`DECK-173 (d) DECK-168 (e) AC 92 (${size.label}): Next stays where it is while a step slides in, and doesn't arrive again`, async ({ page }) => {
    await open(page, size);
    await chooseLegend(page);
    await go(page, 'main');
    await allCards(page); // long steps, so the footer moves nothing
    await still(page);
    const seen = await page.evaluate(
      () =>
        new Promise<{ places: string[]; slid: boolean; arrived: number; same: boolean }>((done) => {
          const b = document.querySelector<HTMLElement>('.page-fab')!;
          const places = new Set<string>();
          let [slid, arrived] = [false, 0];
          b.addEventListener('animationstart', () => arrived++);
          b.click();
          const until = performance.now() + 900;
          const look = () => {
            const r = b.getBoundingClientRect();
            places.add(`${Math.round(r.right)} ${Math.round(r.bottom)}`);
            slid ||= [...document.querySelectorAll('.main-col > section')].some((s) => s.getAnimations().length > 0);
            if (performance.now() < until) requestAnimationFrame(look);
            else done({ places: [...places], slid, arrived, same: b.isConnected });
          };
          look();
        }),
    );
    await expect(tag(page, 'battlefields')).toHaveAttribute('aria-current', 'step');
    expect(seen).toEqual({ places: [expect.any(String)], slid: true, arrived: 0, same: true });
  });

for (const size of [{ label: '320', width: 320, height: 640 }, PHONE, { label: '768', width: 768, height: 1024 }, DESKTOP])
  test(`DECK-173 (g) AC 91 (${size.label}): at the end of every step the last card's buttons, the price line and the footer are clear of Next`, async ({ page }) => {
    test.setTimeout(180_000);
    await open(page, size);
    await chooseLegend(page);
    for (const id of STEPS) {
      await go(page, id);
      await allCards(page);
      await toEnd(page);
      const last = items(page).last();
      if (id === 'main') {
        await art(last).click(); // a count tag in the corner; its panel opens
        await expect(corner(last).locator('app-count-badge')).toContainText('×1');
        await page.keyboard.press('Escape');
        await expect(page.locator('#guide-panel')).toHaveCount(0);
        await toEnd(page);
      }
      const key = (await last.getAttribute('data-result'))!;
      const card = `[data-result="${key}"]`;
      expect(await underNext(page, [`${card} button.card`, `${card} button.corner`, 'app-price-attribution', '.site-footer']), id).toEqual([]);
      await shot(page, `next-end-${id}-${size.label}`);
    }
  });

for (const size of SIZES)
  test(`DECK-169 (c) DECK-173 (g) AC 91 (${size.label}): a panel opened in the lowest row, in the middle of the list and at its end, ends above Next with its card still in view`, async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, size);
    await chooseLegend(page);
    await go(page, 'main');
    await allCards(page);
    const panel = page.locator('#guide-panel');
    const check = async (item: Locator, what: string) => {
      await expect(panel).toBeVisible();
      await still(page);
      const top = (await box(next(page))).y;
      for (const b of await panel.locator('button').all()) {
        const r = await box(b);
        expect(r.y + r.height, what).toBeLessThanOrEqual(top);
      }
      const chain = await box(page.locator('nav.chain'));
      expect((await box(item)).y, what).toBeGreaterThanOrEqual(chain.y + chain.height - 1);
    };
    // Opened by the first copy, on a card whose picture ends right above Next.
    const middle = page.locator(`[data-result="${await items(page).nth(20).getAttribute('data-result')}"]`);
    await middle.evaluate((e) => {
      const b = e.querySelector('button.corner')!.getBoundingClientRect();
      scrollBy({ top: b.bottom - (document.querySelector('.page-fab')!.getBoundingClientRect().top - 6), behavior: 'instant' });
    });
    await still(page);
    await pressInPlace(page, art(middle));
    await check(middle, 'by itself');
    await shot(page, `next-panel-${size.label}`);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    // Escape is the keyboard's, with focus back on the tag, so the list waits (SEARCH-083 (e)) until the wheel turns.
    await wheel(page, 200);
    // Opened by the count tag, on the last card.
    await toEnd(page);
    const last = page.locator(`[data-result="${await items(page).last().getAttribute('data-result')}"]`);
    await pressInPlace(page, art(last));
    await expect(corner(last).locator('app-count-badge')).toContainText('×1');
    await expect(panel).toHaveCount(0);
    await pressInPlace(page, corner(last));
    await check(last, 'the last card');
  });

test('DECK-169 (c) DECK-173 (e) (390) / H-2115: in a window 450 px high Next folds beside an open panel and covers none of its buttons; at 844 px it keeps its words', async ({ page }) => {
  await open(page, PHONE);
  await chooseLegend(page);
  await go(page, 'main');
  await allCards(page);
  const panel = page.locator('#guide-panel');
  const item = page.locator(`[data-result="${await items(page).nth(4).getAttribute('data-result')}"]`);
  await art(item).click();
  await expect(panel).toBeVisible();
  await wheel(page, -5000); // the top, where only an open panel could fold it
  await expect(next(page)).not.toHaveClass(/collapsed/);
  expect(await panel.evaluate((e) => getComputedStyle(e).paddingRight)).toBe('4px');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  await page.setViewportSize({ width: page.viewportSize()!.width, height: 450 });
  await wheel(page, -5000);
  await expect(next(page)).not.toHaveClass(/collapsed/);
  await corner(item).click();
  await expect(panel).toBeVisible();
  await still(page);
  await expect(next(page)).toHaveClass(/collapsed/);
  await expect(next(page)).toHaveAccessibleName(WORDS.main);
  expect((await box(next(page))).width).toBe(56);
  await shot(page, 'next-panel-390x450');
  await expect(corner(item)).toBeFocused();
  const header = await box(page.locator('.site-header'));
  expect((await box(corner(item))).y, 'the focused corner is below the header').toBeGreaterThanOrEqual(header.y + header.height);
  // On screen as it opened, with nothing over it. The buttons are round, so the points lie on their middle lines: near a
  // corner of the box they would be outside the button.
  for (const name of ['.minus', '.plus'])
    expect(
      await panel.locator(name).evaluate((b) => {
        const r = b.getBoundingClientRect();
        const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
        return [
          [r.left + 2, y],
          [r.right - 2, y],
          [x, r.top + 2],
          [x, r.bottom - 2],
        ].map(([px, py]) => b.contains(document.elementFromPoint(px, py)));
      }),
      name,
    ).toEqual([true, true, true, true]);
  // Wherever the page stands, Next is beside them.
  const n = await box(next(page));
  for (const b of await panel.locator('button').all()) {
    const r = await box(b);
    expect(r.x + r.width).toBeLessThanOrEqual(n.x);
  }
  expect(await sideways(page)).toBe(0);
  await pressInPlace(page, panel.locator('.plus'));
  await expect(panel.locator('.qty')).toHaveText('2');
  await wheel(page, -5000);
  await expect(next(page)).toHaveClass(/collapsed/);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await wheel(page, -5000);
  await expect(next(page)).not.toHaveClass(/collapsed/);
});

test('DECK-173 (b), (e) AC 91 (390): a Legend low in the list brings Next with its words and no scroll; it folds on scrolling down, unfolds on scrolling up and when the step becomes complete, and is folded while the search field has focus', async ({ page }) => {
  await open(page, PHONE);
  await toEnd(page);
  const last = items(page).last();
  await pressInPlace(page, art(last));
  await expect(next(page)).toHaveAccessibleName('Next: Champion');
  await expect(art(last)).toBeFocused();
  await still(page);
  await expect(next(page)).not.toHaveClass(/collapsed|outlined/);
  await expect(next(page)).toBeInViewport({ ratio: 1 });

  await go(page, 'battlefields');
  await allCards(page);
  const words = await box(next(page));
  expect(words.width).toBeGreaterThan(150);
  for (let i = 0; i < 2; i++) await art(items(page).nth(i)).click();
  await wheel(page, 500);
  await expect(next(page)).toHaveClass(/collapsed/);
  await expect(next(page)).toHaveAccessibleName('Next: Sideboard');
  const small = await box(next(page));
  expect([small.width, small.height]).toEqual([56, 56]);
  expect([Math.round(small.x + small.width), Math.round(small.y + small.height)]).toEqual([Math.round(words.x + words.width), Math.round(words.y + words.height)]);
  await shot(page, 'next-folded-390');
  await wheel(page, -100);
  await expect(next(page)).not.toHaveClass(/collapsed/);
  await wheel(page, 300);
  await expect(next(page)).toHaveClass(/collapsed/);
  // The third battlefield, one in the middle of the screen: no scroll in between.
  const key = await items(page).evaluateAll((all) =>
    all
      .find((li) => {
        const b = li.querySelector('button.card')!;
        const r = b.getBoundingClientRect();
        return r.top > 200 && b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) && !b.getAttribute('aria-label')!.startsWith('Remove');
      })!
      .getAttribute('data-result'),
  );
  await pressInPlace(page, art(page.locator(`[data-result="${key}"]`)));
  await expect(tag(page, 'battlefields')).toHaveAttribute('aria-label', /complete$/);
  await expect(next(page)).not.toHaveClass(/collapsed|outlined/);
  await wheel(page, 200);
  await expect(next(page)).toHaveClass(/collapsed/);
  await wheel(page, -5000);
  await expect(next(page)).not.toHaveClass(/collapsed/);

  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.locator('app-card-search input')).toBeFocused();
  await expect(next(page)).toHaveClass(/collapsed/);
  await expect(next(page)).toHaveAccessibleName('Next: Sideboard');
  await page.keyboard.press('Escape');
  await expect(next(page)).not.toHaveClass(/collapsed/);
});

/** The test data with one copy of the Legend, so the guide has "Runes added" to say on the Legend step. */
function withLegend(): Seed {
  const { cards } = catalogFromSnapshot(JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as CardSnapshotFile)!;
  const collection = JSON.parse(seed.entries[COLLECTION_KEY]) as { cards: Record<string, unknown> };
  collection.cards[LEGEND] = { quantity: 1, byPrinting: { [cards[LEGEND].defaultPrintingId]: 1 } };
  return { ...seed, entries: { ...seed.entries, [COLLECTION_KEY]: JSON.stringify(collection) } };
}

test('DECK-173 (b), (e) AC 91 (390): with a Legend owned, the "Runes added" line that comes in above doesn\'t fold Next as it arrives; a real scroll down does', async ({ page }) => {
  await open(page, PHONE, withLegend());
  await allCards(page);
  await toEnd(page);
  const last = page.locator(`[data-result="${await items(page).last().getAttribute('data-result')}"]`);
  const line = page.locator('app-guide .line:has(#guide-status)'); // not the price line's
  await expect(line).toHaveCount(0);
  const place = () => last.evaluate((e) => ({ inPage: e.getBoundingClientRect().top + scrollY, scrollY }));
  const before = await place();
  await pressInPlace(page, art(last));
  await expect(line).toContainText('Runes added:');
  await still(page);
  const after = await place();
  expect(after.inPage - before.inPage, 'the line pushed the cards down').toBeGreaterThan(8);
  test.info().annotations.push({ type: 'the browser scrolled along by', description: `${after.scrollY - before.scrollY} px` });
  await expect(next(page)).toHaveAccessibleName('Next: Champion');
  await expect(next(page)).not.toHaveClass(/collapsed/);
  await expect(next(page)).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await still(page);
  await wheel(page, 400);
  await expect(next(page)).toHaveClass(/collapsed/);
});

test('DECK-173 (e) AC 91 (390): when the browser itself scrolls to hold the cards in place, Next stays unfolded, before and after the step is complete; the user scrolling on folds it', async ({ page }) => {
  await open(page, PHONE);
  await chooseLegend(page);
  await go(page, 'battlefields');
  await allCards(page);
  for (const complete of [false, true]) {
    if (complete) {
      await wheel(page, -5000);
      for (let i = 0; i < 3; i++) await art(items(page).nth(i)).click();
      await expect(tag(page, 'battlefields')).toHaveAttribute('aria-label', /complete$/);
    }
    await wheel(page, 700);
    await wheel(page, -100);
    await expect(next(page)).not.toHaveClass(/collapsed/);
    const y = () => page.evaluate(() => scrollY);
    const before = await y();
    // Content that appears above what is on screen.
    await page.evaluate(() => {
      const block = document.createElement('div');
      block.style.height = '60px';
      document.querySelector('.main-col')!.before(block);
    });
    await expect.poll(y, { message: 'the browser scrolled along' }).toBeGreaterThan(before + 40);
    await still(page);
    await expect(next(page)).not.toHaveClass(/collapsed/);
    await wheel(page, 100);
    await expect(next(page)).toHaveClass(/collapsed/);
  }
});

test('DECK-173 (e) AC 91 (390) / H-2078: when the browser does so before its own frame, because something asked for the layout, Next stays unfolded, before and after the step is complete; the user scrolling on folds it', async ({ page }) => {
  await open(page, PHONE);
  await chooseLegend(page);
  await go(page, 'battlefields');
  await allCards(page);
  for (const complete of [false, true]) {
    if (complete) {
      await wheel(page, -5000);
      for (let i = 0; i < 3; i++) await art(items(page).nth(i)).click();
      await expect(tag(page, 'battlefields')).toHaveAttribute('aria-label', /complete$/);
    }
    await wheel(page, 700);
    await wheel(page, -100);
    await expect(next(page)).not.toHaveClass(/collapsed/);
    const y = () => page.evaluate(() => scrollY);
    const before = await y();
    // Content that appears above what is on screen.
    await page.evaluate(() => {
      const block = document.createElement('div');
      block.style.height = '60px';
      document.querySelector('.main-col')!.before(block);
      return document.documentElement.scrollHeight; // the layout runs now, so the scroll event comes before the ResizeObserver
    });
    await expect.poll(y, { message: 'the browser scrolled along' }).toBeGreaterThan(before + 40);
    await still(page);
    await expect(next(page)).not.toHaveClass(/collapsed/);
    await wheel(page, 100);
    await expect(next(page)).toHaveClass(/collapsed/);
  }
});

for (const size of SIZES)
  test(`DECK-173 (f) DECK-168 (a), (f) AC 93 (${size.label}): Tab goes name line, Next, chain, tools, cards; Skip to Next before the cards moves back to Next, and Enter opens the next step`, async ({ page }) => {
    await open(page, size);
    await chooseLegend(page);
    await page.getByRole('button', { name: 'Deck options' }).focus();
    await page.keyboard.press('Tab');
    await expect(next(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(tag(page, 'legend')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await expect(tag(page, 'champion')).toHaveAttribute('aria-current', 'step');
    await expect(heading(page)).toBeFocused();
    await go(page, 'main');
    const order: string[] = [];
    for (let i = 0; i < 12 && !order.includes('skip'); i++) {
      await page.keyboard.press('Tab');
      order.push(await page.evaluate(() => (document.activeElement!.matches('.skip') ? 'skip' : document.activeElement!.closest('li[data-result]') ? 'card' : 'tool')));
    }
    expect(order.at(-1)).toBe('skip');
    expect(order.slice(0, -1).every((x) => x === 'tool')).toBe(true);
    await expect(page.locator('button.skip')).toBeVisible();
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement!.closest('li[data-result]'))).toBe(true);
    await page.keyboard.press('Shift+Tab');
    const at = await page.evaluate(() => scrollY);
    await page.keyboard.press('Enter');
    await expect(next(page)).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(at);
    await page.keyboard.press('Enter');
    await expect(tag(page, 'battlefields')).toHaveAttribute('aria-current', 'step');
    await expect(heading(page)).toBeFocused();
  });

/** Words of the button broken over two lines or outside a box that clips them, and the number of its lines when over two. */
const unreadable = (button: Locator) =>
  button.evaluate((b) => {
    const label = b.querySelector('.label')!.getBoundingClientRect();
    const holder = b.querySelector('.label-text')!;
    const node = holder.firstChild!;
    const out: string[] = [];
    const tops = new Set<number>();
    for (const m of node.textContent!.matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      const rects = [...range.getClientRects()].filter((r) => r.width > 0);
      for (const r of rects) tops.add(Math.round(r.top));
      if (rects.length !== 1) out.push(`"${m[0]}" on ${rects.length} lines`);
      // The font's box is a little taller than its letters.
      else if (rects[0].left < label.left - 1 || rects[0].right > label.right + 1 || rects[0].top < label.top - 4 || rects[0].bottom > label.bottom + 4) out.push(`"${m[0]}" cut`);
    }
    return tops.size > 2 ? [...out, `${tops.size} lines`] : out;
  });

for (const width of [320, 390])
  test(`DECK-173 (h) AC 93 (${width}, 200 % text): the words are whole on at most two lines, the button is inside the page and folds to 56 x 56, and nothing scrolls sideways`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = '200%')));
    await open(page, { width, height: 844 });
    await chooseLegend(page);
    for (const id of STEPS) {
      await go(page, id);
      await expect(next(page)).toHaveAccessibleName(WORDS[id]);
      expect.soft(await unreadable(next(page)), id).toEqual([]);
      const b = await box(next(page));
      expect.soft(b.height, id).toBeGreaterThanOrEqual(56);
      expect.soft(b.x, id).toBeGreaterThanOrEqual(0);
      expect.soft(b.x + b.width, id).toBeLessThanOrEqual(width);
      expect.soft(await sideways(page), id).toBeLessThanOrEqual(0);
      await shot(page, `next-${id}-${width}-200`);
    }
    await go(page, 'main');
    await allCards(page);
    await wheel(page, 600);
    const small = await box(next(page));
    expect([small.width, small.height]).toEqual([56, 56]);
    await toEnd(page);
    await page.evaluate(() => scrollBy({ top: -12, behavior: 'instant' })); // the words are back, over all the room kept
    await expect(next(page)).not.toHaveClass(/collapsed/);
    await still(page);
    const key = (await items(page).last().getAttribute('data-result'))!;
    expect(await underNext(page, [`[data-result="${key}"] button.corner`, '.site-footer'])).toEqual([]);
  });

for (const width of [320, 390])
  for (const text of ['100%', '200%'])
    test(`DECK-173 (g) ${text === '100%' ? 'AC 91' : 'AC 93'} (${width}, ${text} text): with Tab through the cards what has focus always stops clear of Next, folded or with its words, and above the tab bar`, async ({ page }) => {
      test.setTimeout(150_000);
      if (text !== '100%') await page.addInitScript((t) => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = t)), text);
      await open(page, { width, height: 844 });
      await chooseLegend(page);
      await go(page, 'main');
      await allCards(page);
      await still(page);
      const full = await next(page).evaluate((e) => {
        const r = e.getBoundingClientRect();
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      });
      expect(full.right - full.left).toBeGreaterThan(150);
      for (const state of ['folded', 'words'] as const) {
        await art(items(page).nth(39)).focus();
        await still(page);
        await wheel(page, state === 'folded' ? 60 : -60);
        if (state === 'folded') await expect(next(page)).toHaveClass(/collapsed/);
        else await expect(next(page)).not.toHaveClass(/collapsed/);
        for (let i = 1; i <= 24; i++) {
          await page.keyboard.press('Tab');
          await still(page);
          // Against Next as it is now and with all its words: Tab scrolls down, which folds it, and any scroll up brings them back.
          const at = await page.evaluate((words) => {
            const e = document.activeElement!;
            const r = e.getBoundingClientRect();
            const now = document.querySelector('.page-fab')!.getBoundingClientRect();
            const under = [now, words].map((n) => r.left < n.right && n.left < r.right && r.top < n.bottom && n.top < r.bottom);
            return { card: !!e.closest('li[data-result]'), under, bottom: r.bottom, tabs: document.querySelector('nav.tab-bar')!.getBoundingClientRect().top };
          }, full);
          expect(at.card, `${state}, Tab ${i}`).toBe(true);
          expect(at.under, `${state}, Tab ${i}`).toEqual([false, false]);
          expect(at.bottom, `${state}, Tab ${i}`).toBeLessThanOrEqual(at.tabs);
        }
      }
    });

for (const size of SIZES)
  test(`DECK-173 (d) (${size.label}): with reduced motion Next doesn't animate in; in forced colours it has a 1 px edge in both states`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
    await open(page, size);
    await chooseLegend(page);
    const look = () =>
      next(page).evaluate((b) => {
        const s = getComputedStyle(b);
        return { edge: `${s.borderTopStyle} ${s.borderTopWidth}`, seen: s.borderTopColor !== s.backgroundColor, animation: s.animationName, moves: /transform|padding|gap/.test(s.transitionProperty) };
      });
    const plain = { edge: 'solid 1px', seen: true, animation: 'none', moves: false };
    await expect.poll(look).toEqual(plain);
    await go(page, 'champion');
    await expect(next(page)).toHaveClass(/outlined/);
    await expect.poll(look).toEqual(plain);
  });
