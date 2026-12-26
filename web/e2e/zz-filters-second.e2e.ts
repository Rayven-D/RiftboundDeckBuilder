/**
 * Measuring only, never merge (H-2177): what a second change in the phone's Filters sheet loses, and a first one after a search or
 * a sort. 390, the Large test set, signed in locally, Firebase blocked. Prints lines that start with "MEASURE"; asserts nothing
 * about the filters.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ wishlist: 40 });
});

const PAGES = {
  collection: { path: '/collection', tile: 'app-collection-tile', from: '/decks', fromTile: 'app-deck-tile' },
  wishlist: { path: '/wishlist', tile: 'app-wishlist-tile', from: '/decks', fromTile: 'app-deck-tile' },
  decks: { path: '/decks', tile: 'app-deck-tile', from: '/wishlist', fromTile: 'app-wishlist-tile' },
} as const;
type Name = keyof typeof PAGES;

const button = (page: Page) => page.getByRole('button', { name: /^Filters/ }).first();
/** What a person sees and what the address says. */
async function now(page: Page): Promise<string> {
  const u = new URL(page.url());
  const label = await button(page).getAttribute('aria-label', { timeout: 3000 }).catch(() => 'no button');
  return `[${label} | ${u.pathname}${decodeURIComponent(u.search)}]`;
}

async function open(page: Page, name: Name): Promise<void> {
  const p = PAGES[name];
  await blockFirebase(page.context());
  await page.setViewportSize({ width: 390, height: 844 });
  await seedStorage(page, seed);
  await page.goto(p.from);
  await expect(page.locator(p.fromTile).first()).toBeVisible({ timeout: 30_000 });
  await page.goto(p.path);
  await expect(page.locator(p.tile).first()).toBeVisible({ timeout: 30_000 });
  await page.addStyleTag({ content: 'mat-snack-bar-container { display: none !important; }' });
}

/** Opens the sheet, sets one more filter, presses Show. `nth` picks another filter each time. */
async function filter(page: Page, name: Name, nth: number): Promise<string> {
  await page.waitForTimeout(700);
  await button(page).click();
  const show = page.locator('mat-dialog-container .show');
  await expect(show).toBeVisible();
  await page.waitForTimeout(500);
  let what: string;
  if (name === 'decks') {
    what = ['lock', 'legality', 'source'][nth];
    await page.locator(`mat-dialog-container input[name="${what}"]`).nth(1).click();
  } else {
    what = ['Unit', 'Spell', 'Gear'][nth];
    await page.locator('app-card-filters-sheet').getByRole('group', { name: 'Type', exact: true }).getByRole('checkbox', { name: what }).click();
  }
  await page.waitForTimeout(200);
  const label = (await show.innerText()).trim();
  await show.click();
  await expect(page.locator('mat-dialog-container')).toHaveCount(0);
  const soon = await now(page);
  await page.waitForTimeout(1200);
  return `${what} ("${label}") soon ${soon} later ${await now(page)}`;
}

/** Reload, then Back and Forward. */
async function after(page: Page, name: Name, tag: string): Promise<void> {
  await page.reload();
  await expect(button(page)).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  console.log(`${tag} reload ${await now(page)}`);
  await page.goBack();
  await page.waitForTimeout(1500);
  console.log(`${tag} back ${new URL(page.url()).pathname}`);
  await page.goForward();
  await page.waitForTimeout(2000);
  console.log(`${tag} forward ${await now(page)}`);
}

for (const name of Object.keys(PAGES) as Name[])
  for (const round of [1, 2, 3]) {
    test(`measure ${name} ${round}: three filters in a row`, async ({ page }) => {
      test.setTimeout(120_000);
      const tag = `MEASURE ${name} A${round}`;
      await open(page, name);
      for (const n of [0, 1, 1, 2]) {
        // The second one is tried twice: does it hold when a person sets it again?
        if (n === 1 && (await now(page)).includes('Filters, 2')) continue;
        console.log(`${tag} filter ${await filter(page, name, n)}`);
      }
      await after(page, name, tag);
    });

    test(`measure ${name} ${round}: a search, then one filter`, async ({ page }) => {
      test.setTimeout(120_000);
      const tag = `MEASURE ${name} B${round}`;
      await open(page, name);
      const field = page.locator('main input[type="search"], main input[type="text"]').first();
      if (!(await field.isVisible())) await page.getByRole('button', { name: 'Search', exact: true }).first().click();
      await field.fill('a');
      await page.waitForTimeout(700);
      console.log(`${tag} searched ${await now(page)}`);
      console.log(`${tag} filter ${await filter(page, name, 0)}`);
      console.log(`${tag} text now "${await field.inputValue().catch(() => 'hidden')}"`);
      await after(page, name, tag);
    });

    test(`measure ${name} ${round}: a sort, then one filter`, async ({ page }) => {
      test.setTimeout(120_000);
      const tag = `MEASURE ${name} C${round}`;
      await open(page, name);
      await page.waitForTimeout(500);
      await page.getByRole('button', { name: 'Sort by' }).first().click();
      const other = page.locator('[role="menuitemradio"][aria-checked="false"]').first();
      const words = (await other.innerText()).trim();
      await other.click();
      await page.waitForTimeout(700);
      console.log(`${tag} sorted by ${words} ${await now(page)}`);
      console.log(`${tag} filter ${await filter(page, name, 0)}`);
      await after(page, name, tag);
    });
  }
