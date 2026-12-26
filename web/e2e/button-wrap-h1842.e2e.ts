/**
 * H-1842: at 200 % text a button whose text wraps grows with it, on every page at 390, 360 and 320; at 100 % every
 * one-line button keeps its height and the place of its text.
 */
import { expect, test, type Page } from '@playwright/test';
import { TEST_FOLDER_IDS } from '../src/app/shared/collection/test-ids';
import { standInPictures } from './card-pictures';
import { OPEN_DECK_ID, STATIC_PAGE, blockFirebase, buildSeed, dismissNotice, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ wishlist: 3 });
});

/**
 * Every button on screen whose wrapped text shows over its top or bottom edge, as `name: over by n px (lines)`. Only what
 * is seen counts: not the lines a box in the button cuts off (a name held to two lines), nor text hidden by eye.
 */
const overruns = (page: Page) =>
  page.evaluate(() => {
    const out = new Set<string>();
    for (const b of document.querySelectorAll<HTMLElement>('button, a.button, a.mdc-button')) {
      const box = b.getBoundingClientRect();
      if (!box.height || getComputedStyle(b).visibility === 'hidden') continue;
      const walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const holder = n.parentElement!;
        if (!n.textContent?.trim() || holder.closest('.visually-hidden, svg, app-card-art, app-count-badge')) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        let [top, bottom] = [-Infinity, Infinity];
        for (let e: HTMLElement | null = holder; e && e !== b; e = e.parentElement) {
          if (getComputedStyle(e).overflowY === 'visible') continue;
          const clip = e.getBoundingClientRect();
          [top, bottom] = [Math.max(top, clip.top), Math.min(bottom, clip.bottom)];
        }
        const lines = [...range.getClientRects()]
          .map((r) => ({ width: r.width, top: Math.max(r.top, top), bottom: Math.min(r.bottom, bottom) }))
          .filter((r) => r.width > 0 && r.bottom - r.top > 1);
        if (lines.length < 2) continue;
        const over = Math.max(box.top - Math.min(...lines.map((r) => r.top)), Math.max(...lines.map((r) => r.bottom)) - box.bottom);
        if (over > 1) out.add(`${b.className.split(' ').slice(0, 3).join('.')} "${n.textContent.trim().slice(0, 40)}": over by ${Math.round(over)} px (${lines.length} lines)`);
      }
    }
    return [...out];
  });

/** Text in a button that is broken into letters: more than two lines for each of its words, cut off or not. */
const broken = (page: Page) =>
  page.evaluate(() => {
    const out = new Set<string>();
    for (const b of document.querySelectorAll<HTMLElement>('button, a.button, a.mdc-button')) {
      if (!b.offsetHeight || getComputedStyle(b).visibility === 'hidden') continue;
      const walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const text = n.textContent!.trim();
        const holder = n.parentElement!;
        // A box of 1 px is text for screen readers only.
        if (!text || holder.closest('.visually-hidden, svg') || holder.offsetWidth === 1) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const lines = [...range.getClientRects()].filter((r) => r.width > 0).length;
        if (lines > 2 * text.split(/\s+/).length) out.add(`${holder.className || holder.tagName} "${text.slice(0, 40)}": ${lines} lines in ${holder.offsetWidth} px`);
      }
    }
    return [...out];
  });

const PAGES: [string, string][] = [
  ['Home', '/'],
  ['Collection', '/collection'],
  ['Collection, add', '/collection?add=1'],
  ['Decks', '/decks'],
  ['Decks, import', '/decks?import=1'],
  ['Deck', `/decks/${OPEN_DECK_ID}`],
  ['Deck history', `/decks/${OPEN_DECK_ID}/history`],
  ['Deck editor', `/decks/${OPEN_DECK_ID}/edit`],
  ['Wishlist', '/wishlist'],
  ['Friends', '/friends'],
  ['Trades', '/friends/trades'],
  ['Tournaments', '/tournaments'],
  ["What's new", '/changelog'],
  ['Privacy', '/privacy'],
  ['Style guide', '/styleguide'],
];

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.locator('main h1, main h2, mat-dialog-container').first()).toBeAttached();
  await page.waitForTimeout(700);
  await dismissNotice(page);
}

for (const width of [390, 360, 320]) {
  test(`H-1842: at ${width} px and 200 % text no button's text runs over its edge, on every page`, async ({ page }) => {
    test.setTimeout(240_000);
    await blockFirebase(page.context());
    await standInPictures(page.context());
    await page.setViewportSize({ width, height: 844 });
    await seedStorage(page, seed);
    for (const [name, path] of PAGES) {
      await open(page, path);
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await page.waitForTimeout(300);
      expect.soft(await overruns(page), `${name} at ${width}`).toEqual([]);
      expect.soft(await broken(page), `${name} at ${width}: broken into letters`).toEqual([]);
      if (path === '/collection') {
        const cut = await page.locator('.place-switcher-name').evaluate((e) => e.scrollHeight - e.clientHeight);
        expect.soft(cut, `the whole place name at ${width}`).toBeLessThanOrEqual(1);
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `Collection at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
      }
    }
    // Signed out, as the row was seen: Home's "Add to your collection" takes two lines and the button holds them.
    await page.goto(STATIC_PAGE);
    await page.evaluate(() => localStorage.clear());
    await open(page, '/');
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await page.waitForTimeout(300);
    expect.soft(await overruns(page), `Home, signed out, at ${width}`).toEqual([]);
    expect.soft(await broken(page), `Home, signed out, at ${width}: broken into letters`).toEqual([]);
    const add = page.locator('.hero-actions a').first();
    const lines = await add.locator('.mdc-button__label').evaluate((l) => l.getBoundingClientRect().height / parseFloat(getComputedStyle(l).lineHeight));
    console.log(`Home at ${width}: ${Math.round(lines)} lines, ${(await add.boundingBox())!.height} px tall`);
    if (width === 390) expect(Math.round(lines)).toBeGreaterThan(1);
  });
}

for (const width of [1440, 390]) {
  test(`H-1842: at ${width} px and 100 % text every one-line button keeps its height and text place`, async ({ page }) => {
    test.setTimeout(180_000);
    await blockFirebase(page.context());
    await standInPictures(page.context());
    await page.setViewportSize({ width, height: 900 });
    await seedStorage(page, seed);
    let seen = 0;
    for (const [name, path] of PAGES) {
      await open(page, path);
      // The same page with and without the H-1842 rules: every one-line button, icon buttons too, same box, same text place.
      const r = await page.evaluate(() => {
        const buttons = [...document.querySelectorAll<HTMLElement>('button, a.button, a.mdc-button')].filter((b) => b.offsetHeight);
        const place = (b: HTMLElement) => {
          const text = b.querySelector('.mdc-button__label, mat-icon, svg') ?? b;
          return [b.offsetHeight, Math.round((text.getBoundingClientRect().top - b.getBoundingClientRect().top) * 10) / 10];
        };
        const lines = (b: HTMLElement) => {
          const l = b.querySelector<HTMLElement>('.mdc-button__label');
          return l ? Math.round(l.getBoundingClientRect().height / (parseFloat(getComputedStyle(l).lineHeight) || 20)) : 1;
        };
        const oneLine = buttons.filter((b) => lines(b) <= 1);
        const now = oneLine.map(place);
        let removed = 0;
        const drop = (rules: CSSStyleSheet | CSSGroupingRule) => {
          for (let i = rules.cssRules.length - 1; i >= 0; i--) {
            const rule = rules.cssRules[i];
            const ours = (s: CSSStyleRule) => s.selectorText.startsWith(':where(.mdc-button.mat-mdc-') || (s.selectorText.includes(':where(.mat-mdc-button-base)') && s.style.height === 'auto');
            if (rule instanceof CSSStyleRule && ours(rule)) {
              rules.deleteRule(i);
              removed++;
            } else if (rule instanceof CSSGroupingRule && !(rule instanceof CSSStyleRule)) drop(rule);
          }
        };
        for (const sheet of document.styleSheets) if (!sheet.href || sheet.href.startsWith(location.origin)) drop(sheet);
        return { removed, buttons: oneLine.map((b, i) => ({ text: (b.textContent!.trim() || b.className).slice(0, 40), now: now[i], before: place(b) })) };
      });
      expect(r.removed, `${name}: the H-1842 rules found`).toBe(4);
      seen += r.buttons.length;
      expect.soft(r.buttons.filter((b) => String(b.now) !== String(b.before)), `${name} at ${width}`).toEqual([]);
    }
    expect(seen).toBeGreaterThan(20);
  });
}

test('H-1842: at 320 px and 200 % text the filter sheet\'s "Clear all" and "Show" buttons stay inside it', async ({ page }) => {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize({ width: 320, height: 844 });
  await seedStorage(page, seed);
  await open(page, '/collection');
  await page.locator('button.filters-button').click();
  const footer = page.locator('app-card-filters-sheet .footer');
  await expect(footer).toBeVisible();
  const row = () => footer.locator('button').evaluateAll((bs: HTMLElement[]) => bs.map((b) => Math.round(b.getBoundingClientRect().top + b.offsetHeight / 2)));
  const normal = await row();
  expect(Math.abs(normal[0] - normal[1]), 'one row at normal text').toBeLessThanOrEqual(1);
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await page.waitForTimeout(300);
  const out = await footer.evaluate((f) => {
    const box = f.getBoundingClientRect();
    return [...f.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().left < box.left || b.getBoundingClientRect().right > box.right).map((b) => b.textContent!.trim());
  });
  expect(out).toEqual([]);
  expect(await overruns(page)).toEqual([]);
});

test('H-1842 / COLL-121: at normal text the tools stay beside the place name; a folder\'s four tools go under it at 320 px, where the name reads in full', async ({ page }) => {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await seedStorage(page, seed);
  for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ['/collection', `/collection?in=${TEST_FOLDER_IDS[0]}`]) {
      await open(page, path);
      const [name, tools] = [(await page.locator('.place-switcher').boundingBox())!, (await page.locator('.phone-tools').boundingBox())!];
      if (width === 320 && path !== '/collection') {
        // Beside four tools only 22 px would be left for the words.
        expect.soft(tools.y, `${path} at ${width}: under the name`).toBeGreaterThanOrEqual(name.y + name.height);
        const cut = await page.locator('.place-switcher-name').evaluate((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth);
        expect.soft(cut, `${path} at ${width}: the name is cut`).toBe(false);
        continue;
      }
      expect.soft(tools.x, `${path} at ${width}: beside the name`).toBeGreaterThanOrEqual(name.x + name.width);
      expect.soft(tools.y, `${path} at ${width}: on its row`).toBeLessThan(name.y + name.height);
    }
  }
});
