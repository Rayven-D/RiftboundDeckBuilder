/**
 * H-1842: at 200 % text a button whose text wraps grows with it, on every page at 390, 360 and 320; at 100 % every
 * Material button keeps the height its page gives it.
 */
import { expect, test, type Page } from '@playwright/test';
import { OPEN_DECK_ID, STATIC_PAGE, blockFirebase, buildSeed, dismissNotice, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ wishlist: 3 });
});

/** Every button on screen whose own text runs over its top or bottom edge, as `name: over by n px (lines)`. */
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
        const lines = [...range.getClientRects()].filter((r) => r.width > 0);
        if (!lines.length) continue;
        const over = Math.max(box.top - Math.min(...lines.map((r) => r.top)), Math.max(...lines.map((r) => r.bottom)) - box.bottom);
        if (over > 1) out.add(`${b.className.split(' ').slice(0, 3).join('.')} "${n.textContent.trim().slice(0, 40)}": over by ${Math.round(over)} px (${lines.length} lines)`);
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
    await page.setViewportSize({ width, height: 844 });
    await seedStorage(page, seed);
    for (const [name, path] of PAGES) {
      await open(page, path);
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await page.waitForTimeout(300);
      expect.soft(await overruns(page), `${name} at ${width}`).toEqual([]);
    }
    // Signed out, as the row was seen: Home's "Add to your collection" takes two lines and the button holds them.
    await page.goto(STATIC_PAGE);
    await page.evaluate(() => localStorage.clear());
    await open(page, '/');
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await page.waitForTimeout(300);
    expect.soft(await overruns(page), `Home, signed out, at ${width}`).toEqual([]);
    const add = page.locator('.hero-actions a').first();
    const lines = await add.locator('.mdc-button__label').evaluate((l) => l.getBoundingClientRect().height / parseFloat(getComputedStyle(l).lineHeight));
    console.log(`Home at ${width}: ${Math.round(lines)} lines, ${(await add.boundingBox())!.height} px tall`);
    if (width === 390) expect(Math.round(lines)).toBeGreaterThan(1);
  });
}

for (const width of [1440, 390]) {
  test(`H-1842: at ${width} px and 100 % text every Material button keeps its height`, async ({ page }) => {
    test.setTimeout(180_000);
    await blockFirebase(page.context());
    await page.setViewportSize({ width, height: 900 });
    await seedStorage(page, seed);
    let seen = 0;
    for (const [name, path] of PAGES) {
      await open(page, path);
      // With and without the rule: the height Material set before H-1842 is the least height now.
      const r = await page.evaluate(() => {
        const buttons = [...document.querySelectorAll<HTMLElement>('.mdc-button.mat-mdc-button-base')].filter((b) => b.offsetHeight);
        const now = buttons.map((b) => b.offsetHeight);
        for (const b of buttons) b.style.setProperty('height', getComputedStyle(b).minHeight, 'important');
        for (const b of buttons) b.style.setProperty('padding-block', '0', 'important');
        return buttons.map((b, i) => ({ text: b.textContent!.trim().slice(0, 40), now: now[i], before: b.offsetHeight }));
      });
      seen += r.length;
      expect.soft(r.filter((b) => b.now !== b.before), `${name} at ${width}`).toEqual([]);
    }
    expect(seen).toBeGreaterThan(20);
  });
}
