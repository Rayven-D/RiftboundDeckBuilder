/**
 * H-970, H-973, H-974, H-975 (RJ 2026-12-09, chat): desktop layout tweaks in a real browser.
 * - SPEC-007 COLL-118 (k), AC 58: on Collection above 40rem the Select / Done button sits under the Sort by dropdown,
 *   right edges equal (±1 px), in every place; phones keep it in the heading row.
 * - SPEC-007 COLL-094 (a), ACs 59, 60: the floating "Add to your collection" button ends on the content's right edge
 *   (the page header, Sort by and the grid) at every desktop width, sidebar open and collapsed.
 * - SPEC-014 SEARCH-041 / SEARCH-026, ACs 3b, 3c: on the /styleguide search (sample cards with Energy, Power and Might;
 *   the Large test data has none) the number groups offer no Unknown, and every number is centred in its button,
 *   selected or not, with one size and style.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

async function collection(page: Page, width: number, url = '/collection'): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await seedStorage(page, seed);
  await page.goto(url);
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  // "Couldn't sync." (blocked Firebase) covers the top of the page until OK.
  await page.getByRole('button', { name: 'OK', exact: true }).click({ timeout: 5_000 }).catch(() => undefined);
  await expect(page.locator('mat-snack-bar-container')).toHaveCount(0);
}

const right = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return b.x + b.width;
};

const PLACES = [
  { name: 'Master collection', url: '/collection' },
  { name: 'Card Inbox', url: '/collection?in=none' },
  { name: 'In decks', url: '/collection?in=decks' },
  { name: 'Generated Binder', url: '/collection?in=f_test01' },
];

for (const width of [1024, 1440, 1920]) {
  test(`COLL-118 (k) / SPEC-007 AC 58 (${width}): in every place Select sits directly under Sort by, right edges equal; it reads Done when pressed`, async ({ page, context }) => {
    await blockFirebase(context);
    for (const place of PLACES) {
      await collection(page, width, place.url);
      const select = page.locator('button.select-button');
      await expect(select, place.name).toHaveCount(1);
      await expect(select).toHaveText('Select');
      const sort = page.locator('app-card-search .sort-select');
      const s = (await sort.boundingBox())!;
      const b = (await select.boundingBox())!;
      expect(b.y, `${place.name}: Select top ${b.y} under Sort by bottom ${s.y + s.height}`).toBeGreaterThanOrEqual(s.y + s.height);
      expect(Math.abs(b.x + b.width - (s.x + s.width)), `${place.name}: right edges`).toBeLessThanOrEqual(1);
      await expect(page.locator('.page-header button.select-button, .place-head button.select-button')).toHaveCount(0);
      await select.click();
      await expect(select).toHaveText('Done');
      await expect(select).toHaveAttribute('aria-pressed', 'true');
      await select.click();
      await expect(select).toHaveText('Select');
    }
  });
}

test('COLL-118 (k) / SPEC-007 AC 58 (390): Select stays in the heading row (an icon button), not in the search bar', async ({ page, context }) => {
  await blockFirebase(context);
  for (const url of ['/collection', '/collection?in=none']) {
    await collection(page, 390, url);
    const select = page.locator('button.select-button');
    await expect(select).toHaveCount(1);
    await expect(page.locator('.page-header .phone-tools button.select-button')).toHaveCount(1);
    await expect(select).toHaveAttribute('aria-label', 'Select cards');
    await expect(page.locator('app-card-search .groups-end')).toHaveCount(0);
  }
});

for (const width of [1024, 1440, 1680, 1920, 2560]) {
  test(`COLL-094 (a) / SPEC-007 AC 59 (${width}): Add to your collection ends on the content's right edge, sidebar open and collapsed`, async ({ page, context }) => {
    await blockFirebase(context);
    await collection(page, width);
    const fab = page.getByRole('button', { name: 'Add to your collection' });
    const toggle = page.getByRole('button', { name: /^(Collapse|Expand) sidebar$/ });
    for (let i = 0; i < 2; i++) {
      await page.waitForTimeout(400); // the sidebar's width transition
      const edges = {
        header: await right(page.locator('.page-header')),
        sort: await right(page.locator('app-card-search .sort-select')),
        grid: await right(page.locator('.tiles, .grid, [role=list]').first()),
      };
      const f = await right(fab);
      const state = await toggle.getAttribute('aria-label');
      expect(Math.abs(edges.header - edges.sort), `${state}: header vs Sort by`).toBeLessThanOrEqual(1);
      expect(Math.abs(edges.header - edges.grid), `${state}: header vs grid`).toBeLessThanOrEqual(1);
      expect(Math.abs(f - edges.header), `${state}: FAB ${f} vs content ${edges.header}`).toBeLessThanOrEqual(1);
      if (width === 1680 && state === 'Collapse sidebar') expect(Math.round(f)).toBe(1638); // the board's measurement
      await toggle.click();
    }
  });
}

test('COLL-094 (a) / OWN-094, SPEC-007 AC 60: on Decks the add button ends on the content edge (desktop header button; phone floating button)', async ({ page, context }) => {
  await blockFirebase(context);
  await seedStorage(page, seed);
  for (const width of [1024, 1440, 1680, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/decks');
    const add = page.getByRole('button', { name: 'Add deck' });
    await expect(add).toBeVisible();
    await page.getByRole('button', { name: 'OK', exact: true }).click({ timeout: 5_000 }).catch(() => undefined);
    const toggle = page.getByRole('button', { name: /^(Collapse|Expand) sidebar$/ });
    for (let i = 0; i < 2; i++) {
      await page.waitForTimeout(400);
      const header = await right(page.locator('.page-header'));
      expect(Math.abs((await right(add)) - header), `${width} ${await toggle.getAttribute('aria-label')}`).toBeLessThanOrEqual(1);
      await toggle.click();
    }
  }
  // 390: the floating Add deck button keeps the phone rule (on the gutter, the content's right edge).
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/decks');
  const fab = page.locator('app-page-fab button');
  await expect(fab).toBeVisible();
  await page.waitForTimeout(800); // its arrival (from 92 %)
  expect(Math.abs((await right(fab)) - (await right(page.locator('.page-header'))))).toBeLessThanOrEqual(1);
});

// ---- SEARCH-041 / SEARCH-026 (H-974, H-975) on the /styleguide search sample (Energy 1, 3, 5, 8; Might 2, 3, 4, none)

async function styleguideSearch(page: Page, width: number): Promise<Locator> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/styleguide');
  const bar = page.locator('app-styleguide-search app-card-search');
  await bar.scrollIntoViewIfNeeded();
  return bar;
}

/** Each number button's box, its text's centre, and its look; `sel` finds the buttons. */
async function numbers(page: Page, sel: string) {
  return page.locator(sel).evaluateAll((els) =>
    els.map((e) => {
      const b = e.getBoundingClientRect();
      const px = (n: number) => Math.round(n);
      const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      let t: Node | null;
      let text = { x: NaN, y: NaN, s: '' };
      while ((t = walker.nextNode())) {
        if (!t.textContent?.trim()) continue;
        const r = document.createRange();
        r.selectNodeContents(t);
        const tr = r.getBoundingClientRect();
        text = { x: tr.left + tr.width / 2, y: tr.top + tr.height / 2, s: t.textContent.trim() };
        break;
      }
      const cs = getComputedStyle(e);
      const label = e.querySelector('.mat-mdc-menu-item-text') ?? e;
      return {
        text: text.s,
        on: e.getAttribute('aria-checked') === 'true',
        dx: text.x - (b.left + b.width / 2),
        dy: text.y - (b.top + b.height / 2),
        look: [px(b.width), px(b.height), getComputedStyle(label).fontSize, cs.borderTopWidth, cs.borderTopStyle, cs.borderTopLeftRadius].join(' '),
      };
    }),
  );
}

function expectCentred(list: Awaited<ReturnType<typeof numbers>>, where: string): void {
  expect(list.length, where).toBeGreaterThan(0);
  for (const n of list) {
    expect(Math.abs(n.dx), `${where} "${n.text}" ${n.on ? 'on' : 'off'} dx`).toBeLessThanOrEqual(1);
    expect(Math.abs(n.dy), `${where} "${n.text}" ${n.on ? 'on' : 'off'} dy`).toBeLessThanOrEqual(1);
  }
  expect(new Set(list.map((n) => n.look)).size, `${where}: one size and style ${JSON.stringify(list.map((n) => n.look))}`).toBe(1);
}

test('SEARCH-041 / SEARCH-026, SPEC-014 ACs 3b, 3c (1440 menu): Energy, Power and Might show only numbers; 2 and 7+ are centred unselected and selected; one style', async ({ page, context }) => {
  await blockFirebase(context);
  const bar = await styleguideSearch(page, 1440);
  const menu = page.locator('.mat-mdc-menu-panel');
  await bar.locator('.filter-button[data-group="cost"]').click();
  await expect(menu.locator('.num')).not.toHaveCount(0);
  await page.waitForTimeout(400); // the menu's open animation (it scales in)
  await expect(menu.getByText('Unknown')).toHaveCount(0);
  expectCentred(await numbers(page, '.mat-mdc-menu-panel .num'), 'Cost off');
  await menu.getByRole('menuitemcheckbox', { name: 'Energy 2' }).click();
  await menu.getByRole('menuitemcheckbox', { name: 'Energy 7+' }).click();
  await expect(menu.getByRole('menuitemcheckbox', { name: 'Energy 7+' })).toHaveAttribute('aria-checked', 'true');
  expectCentred(await numbers(page, '.mat-mdc-menu-panel .num'), 'Cost with 2 and 7+ on');
  await page.screenshot({ path: test.info().outputPath('numbers-1440-cost.png') });
  await page.keyboard.press('Escape');
  await bar.locator('.filter-button[data-group="might"]').click();
  await page.waitForTimeout(400);
  await expect(menu.getByText('Unknown')).toHaveCount(0); // a spell with no Might in the sample
  await menu.getByRole('menuitemcheckbox', { name: 'Might 2' }).click();
  expectCentred(await numbers(page, '.mat-mdc-menu-panel .num'), 'Might');
  await page.keyboard.press('Escape');
  await expect(bar.getByRole('button', { name: /Unknown/ })).toHaveCount(0);
});

test('SEARCH-041 / SEARCH-026, SPEC-014 ACs 3b, 3c (390 sheet): no Unknown in the number groups; every number centred, selected or not; one style', async ({ page, context }) => {
  await blockFirebase(context);
  const bar = await styleguideSearch(page, 390);
  await bar.locator('.filters-button').click();
  const sheet = page.locator('app-card-filters-sheet');
  await expect(sheet.getByRole('heading', { name: 'Filters' })).toBeVisible();
  await page.waitForTimeout(400);
  for (const name of ['Energy', 'Power', 'Might']) await expect(sheet.getByRole('checkbox', { name: new RegExp(`^Unknown ${name}`, 'i') })).toHaveCount(0);
  expectCentred(await numbers(page, 'app-card-filters-sheet .opt--num'), 'sheet off');
  await sheet.getByRole('checkbox', { name: 'Energy 2' }).click();
  await sheet.getByRole('checkbox', { name: 'Energy 7+' }).click();
  await sheet.getByRole('checkbox', { name: 'Might 4' }).click();
  // H-1014: read the numbers only once all three presses have applied (the last one could still be pending).
  for (const name of ['Energy 2', 'Energy 7+', 'Might 4']) await expect(sheet.getByRole('checkbox', { name })).toHaveAttribute('aria-checked', 'true');
  const on =await numbers(page, 'app-card-filters-sheet .opt--num');
  expect(on.filter((n) => n.on).map((n) => n.text)).toEqual(['2', '7+', '4']);
  expectCentred(on, 'sheet with 2, 7+ and Might 4 on');
  await page.screenshot({ path: test.info().outputPath('numbers-390-sheet.png') });
});
