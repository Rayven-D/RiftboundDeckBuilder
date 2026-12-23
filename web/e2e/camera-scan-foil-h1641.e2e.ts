/**
 * H-1641 (SPEC-020 0.7.0 SCAN-160 to SCAN-165, ACs 168 to 172; SPEC-003 0.38 IMP-084 (c), (d), AC 81; RJ Q59 to Q63): the
 * scan screen's Foil tab on the card strip, foil rows on the list with the FOIL chip, the kept list, and the review step's
 * FOIL row, in a real browser with the fake camera at 390 x 844 and 1440 x 900. Data: Wielder of Water `OGN-055/298` (base,
 * Normal and Foil in the document), Jinx `OGN-030a/298` (alt-art, Foil only). Prices are invented.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { COLLECTION_KEY, blockFirebase, seedStorage, type Seed } from './fixtures';
import { installFakeCamera, installHeldReader, showCard, type FakeCard } from './fake-camera';
import { buildRealSeed } from './real-cards';

const WIELDER: FakeCard = { code: 'OGN • 055/298', name: ['Wielder of Water'] };
const JINX: FakeCard = { code: 'OGN • 030a/298', name: ['Jinx', 'DEMOLITIONIST'] };
const W = 'OGN-055/298';
const DOC = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: '2026-12-22T20:06:31+0000',
  syncedAt: '2026-12-22T21:00:00.000Z',
  p: { [W]: { id: 900055, n: 0.25, f: 1.5 }, 'OGN-030a/298': { id: 900030, f: 5.57 } },
  stats: { linked: 2, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
};
const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

const screen = (page: Page) => page.locator('app-scan-screen');
const strip = (page: Page) => screen(page).locator('.strip');
const tab = (page: Page) => screen(page).locator('.foil-tab');
const box = (page: Page) => tab(page).getByRole('checkbox', { name: 'Foil' });
const pill = (page: Page) => screen(page).locator('.pill');
const rows = (page: Page) => screen(page).locator('.row');
const kept = (page: Page) =>
  page.evaluate((k) => (JSON.parse(sessionStorage.getItem(k) ?? '{}') as { lines?: unknown[] }).lines ?? [], KEPT_KEY);
const rect = async (l: Locator) => (await l.boundingBox())!;

async function openScan(
  page: Page,
  size: { width: number; height: number },
  scheme: 'dark' | 'light' = 'dark',
  opts: {
    motion?: 'reduce' | 'no-preference';
    doc?: object | null;
    /** The user's price switch off (the sync log's `showPrices`, SYNC-187 (c)). */
    pricesOff?: boolean;
    /** The fake camera's failure (`fail`, `hang`); then the screen is not waited for. */
    cam?: { fail?: string; hang?: boolean };
    /** A list kept from an earlier visit (SCAN-063), put in session storage before the app loads. */
    keptLines?: object[];
  } = {},
): Promise<void> {
  await blockFirebase(page.context());
  await page.context().route('https://www.tcgplayer.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>TCGplayer</title>' }));
  await installHeldReader(page, { hold: 'none', confidence: 90 });
  await installFakeCamera(page, { fixed: true, ...opts.cam });
  if (opts.keptLines) await page.addInitScript(([k, lines]) => sessionStorage.setItem(k, JSON.stringify({ v: 1, lines })), [KEPT_KEY, opts.keptLines] as const);
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: opts.motion ?? 'reduce' });
  await seedStorage(page, seed);
  const doc = opts.doc === undefined ? DOC : opts.doc;
  if (doc) await page.evaluate((v) => localStorage.setItem('riftPrices.tcgplayer', v), JSON.stringify({ readAt: Date.now(), doc }));
  if (opts.pricesOff) {
    await page.evaluate(() => {
      const log = JSON.parse(localStorage.getItem('rift.syncLog')!);
      localStorage.setItem('rift.syncLog', JSON.stringify({ ...log, showPrices: false }));
    });
  }
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  if (opts.cam) return;
  await expect(pill(page)).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  await page.waitForTimeout(400);
}
async function lock(page: Page, card: FakeCard, code: string): Promise<void> {
  await showCard(page, card);
  await expect(strip(page).locator('.strip-code')).toHaveText(new RegExp(`^${code}`), { timeout: 30_000 });
}
async function showList(page: Page, desktop: boolean): Promise<void> {
  if (desktop) return;
  const toggle = screen(page).locator('.tray-row .toggle');
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
}

const KAISA: FakeCard = { code: 'OGN • 247/298', name: ['Daughter of the Void'] };
const live = (page: Page) => screen(page).locator('p[role="status"]');
const anyway = (page: Page) => screen(page).locator('.anyway');
const totals = (page: Page, desktop: boolean) => (desktop ? screen(page).locator('.panel-totals') : screen(page).locator('.tray-row .toggle-text'));
/** The list's rows as "<code>[ FOIL] xN", top to bottom. */
const rowTexts = (page: Page) =>
  rows(page).evaluateAll((rs) =>
    rs.map((r) => `${r.querySelector('.row-code')!.textContent!.trim().split(/\s/)[0]}${r.querySelector('app-card-art .ribbon')?.textContent?.trim() === 'FOIL' ? ' FOIL' : ''} x${(r.querySelector('.count, input') as HTMLInputElement | null)?.value ?? r.querySelector('.count')?.textContent?.trim()}`),
  );

for (const [label, size] of [['390', { width: 390, height: 844 }], ['1440', { width: 1440, height: 900 }]] as const) {
  const desktop = size.width > 900;
  test(`SCAN-160 to SCAN-163, SCAN-165 / SPEC-020 ACs 168, 169, 170, 172 and SPEC-003 AC 81 (${label}): the Foil tab on the strip, foil rows, Scan anyway, the kept list after a reload, the review's FOIL row and the commit`, async ({ page }) => {
    test.setTimeout(240_000);
    await openScan(page, size);
    const guide0 = await rect(screen(page).locator('.guide'));
    const slot0 = await rect(screen(page).locator('.slot'));

    // AC 168 / SCAN-160 (a), (c): a base print with a Normal price: the tab is joined to the strip's top edge, unchecked.
    await lock(page, WIELDER, W);
    await expect(strip(page).locator('.strip-name')).toHaveText('Wielder of Water');
    await expect(tab(page)).toBeVisible();
    await expect(box(page)).not.toBeChecked();
    await expect(box(page)).toHaveAccessibleDescription(`Mark Wielder of Water, ${W} as foil`);
    await expect(totals(page, desktop)).toHaveText('1 copy of 1 card');
    const t = await rect(tab(page));
    const s = await rect(strip(page));
    expect(t.height).toBeCloseTo(40, 0);
    expect(Math.abs(t.y + t.height - s.y)).toBeLessThanOrEqual(1.5); // joined to the strip's top edge
    expect(s.x + s.width - (t.x + t.width)).toBeGreaterThanOrEqual(10); // at its right end, on the straight edge
    expect(t.x + t.width).toBeGreaterThan(s.x + s.width / 2);
    for (const [a, b] of [[guide0, await rect(screen(page).locator('.guide'))], [slot0, await rect(screen(page).locator('.slot'))]] as const) {
      for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(a[k] - b[k])).toBeLessThanOrEqual(1);
    }

    // AC 169 / SCAN-160 (b), (e): the fill is the strip's; a gradient border on top, left and right, none at the bottom;
    // under reduced motion nothing on the tab animates.
    const look = await tab(page).evaluate((el) => {
      const strip = document.querySelector('app-scan-screen .strip')!;
      const ring = getComputedStyle(el, '::before');
      return {
        fill: getComputedStyle(el).backgroundColor,
        stripFill: getComputedStyle(strip).backgroundColor,
        ring: ring.backgroundImage,
        pad: [ring.paddingTop, ring.paddingLeft, ring.paddingRight, ring.paddingBottom],
        animations: document.getAnimations().filter((a) => {
          const t = (a.effect as KeyframeEffect | null)?.target;
          return t === el || (t instanceof Element && el.contains(t));
        }).length,
        label: getComputedStyle(el.querySelector('.mdc-label')!).color,
      };
    });
    expect(look.fill).toBe(look.stripFill);
    expect((look.ring.match(/rgb/g) ?? []).length).toBeGreaterThanOrEqual(4);
    expect(look.pad).toEqual(['2px', '2px', '2px', '0px']);
    expect(look.animations).toBe(0);
    expect(look.label).toBe('rgb(255, 255, 255)');
    await page.screenshot({ path: test.info().outputPath(`tab-unchecked-${label}.png`) });

    // AC 168 / SCAN-160 (d): checking moves the one copy to the foil row: FOIL chip on the strip and the row, Foil price.
    await box(page).check();
    await expect(box(page)).toBeChecked();
    await expect(live(page)).toHaveText(new RegExp(`^Foil\\. Wielder of Water, ${W.replace('/', '\\/')}, now 1 foil\\.`));
    await expect(strip(page).locator('app-card-art .ribbon')).toHaveText('FOIL');
    await expect(strip(page).locator('app-card-price a')).toHaveText('$1.50'); // SCAN-164: the Foil price
    expect(await kept(page)).toEqual([{ p: W, n: 1, f: 1 }]);
    await showList(page, desktop);
    if (!desktop) await expect(tab(page)).toHaveCount(0); // AC 170: the open list covers the strip: no tab
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first().locator('app-card-art .ribbon')).toHaveText('FOIL');
    await expect(rows(page).first().getByRole('button', { name: 'Remove Wielder of Water, foil' })).toBeVisible();
    await expect(rows(page).first().locator('app-card-price a')).toHaveText('$1.50');
    await page.screenshot({ path: test.info().outputPath(`list-foil-row-${label}.png`) });
    if (!desktop) await screen(page).locator('.tray-row .toggle').click();
    await expect(tab(page)).toBeVisible();

    // AC 168: unchecking moves it back; checked again for the rest.
    await box(page).uncheck();
    await expect(box(page)).not.toBeChecked();
    expect(await kept(page)).toEqual([{ p: W, n: 1 }]);
    await box(page).check();
    await page.screenshot({ path: test.info().outputPath(`tab-checked-${label}.png`) });

    // AC 169: the tab stays as the user left it with the card still in view, with no ring, line or counter in it.
    await expect(anyway(page)).toBeVisible({ timeout: 40_000 });
    if (desktop) await page.waitForTimeout(30_000);
    await expect(box(page)).toBeChecked();
    expect(await tab(page).locator('svg:not(.mdc-checkbox__checkmark), progress, .drain, [role="timer"], [role="progressbar"]').count()).toBe(0);

    // AC 168: "Scan anyway" adds an unmarked copy: two rows, "2 copies of 1 card", the strip on the unmarked row, unchecked.
    await anyway(page).click();
    await expect.poll(() => kept(page), { timeout: 15_000 }).toEqual([{ p: W, n: 1 }, { p: W, n: 1, f: 1 }]);
    await expect(totals(page, desktop)).toHaveText('2 copies of 1 card');
    await expect(box(page)).not.toBeChecked();
    await expect(strip(page).locator('app-card-art .ribbon')).toHaveCount(0);

    // AC 170: an alt-art print that is Foil only in the document has no tab.
    await lock(page, JINX, 'OGN-030a/298');
    await expect(tab(page)).toHaveCount(0);
    // AC 169: the next card's tab is for its printing, unchecked (base, no price entry: by kind).
    await lock(page, KAISA, 'OGN-247/298');
    await expect(tab(page)).toBeVisible();
    await expect(box(page)).not.toBeChecked();

    // AC 172 / SCAN-163 (a): the tab reloaded, both Wielder rows come back with their kinds.
    await page.reload();
    await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
    await page.locator('app-page-fab button').click();
    await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
    await expect(pill(page)).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
    expect(await kept(page)).toEqual(expect.arrayContaining([{ p: W, n: 1 }, { p: W, n: 1, f: 1 }]));
    await showList(page, desktop);
    expect(await rowTexts(page)).toEqual(expect.arrayContaining([`${W} x1`, `${W} FOIL x1`]));

    // AC 172, AC 81 / IMP-084 (c), (d): the review lists the foil row with the FOIL chip and ", foil"; Add writes the mark.
    const before = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null')?.cards?.['wielder of water'] ?? null, COLLECTION_KEY);
    await screen(page).getByRole('button', { name: /^Add \d+ copies$/ }).click();
    const review = page.getByRole('dialog', { name: 'Add to your collection' });
    await expect(review.locator('.review-heading')).toHaveText('Check the cards');
    const wRows = review.locator('.scanned-row', { hasText: W });
    await expect(wRows).toHaveCount(2);
    await expect(wRows.nth(0)).toHaveAttribute('aria-label', `Wielder of Water, ${W}, 1 copy`);
    await expect(wRows.nth(1)).toHaveAttribute('aria-label', `Wielder of Water, ${W}, 1 copy, foil`);
    await expect(wRows.nth(1).locator('.foil-chip')).toHaveText('FOIL');
    await page.screenshot({ path: test.info().outputPath(`review-foil-${label}.png`) });
    await review.getByRole('button', { name: 'Add cards' }).click();
    await expect(review).toBeHidden({ timeout: 20_000 });
    await expect(page.locator('mat-snack-bar-container').last()).toContainText('Added 4 copies of 3 cards.');
    await expect
      .poll(async () => (await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null')?.cards?.['wielder of water'], COLLECTION_KEY)))
      .toMatchObject({
        quantity: (before?.quantity ?? 0) + 2,
        byPrinting: expect.objectContaining({ [W]: (before?.byPrinting?.[W] ?? 0) + 2 }),
        marks: expect.objectContaining({ [W]: { f: (before?.marks?.[W]?.f ?? 0) + 1 } }),
      });
  });
}

test('SCAN-162 (f), SCAN-165 (a), (b) / SPEC-020 AC 171 (390): at 99 foil a Space press is refused with "You can add up to 99 copies…"; with room, Space checks the box and announces "Foil. <name>, <code>, now <n> foil."', async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(([k, w]) => sessionStorage.setItem(k, JSON.stringify({ v: 1, lines: [{ p: w, n: 99, f: 1 }] })), [KEPT_KEY, W] as const);
  await openScan(page, { width: 390, height: 844 });
  await lock(page, WIELDER, W);
  await expect(tab(page)).toBeVisible();
  await box(page).focus();
  await page.keyboard.press('Space');
  // SCAN-162 (f): the foil row is at 99: the box stays unchecked and the list is unchanged.
  await expect(box(page)).not.toBeChecked();
  expect(await kept(page)).toEqual(expect.arrayContaining([{ p: W, n: 99, f: 1 }, { p: W, n: 1 }]));
  const live = screen(page).locator('p[role="status"]');
  await expect(live).toHaveText(/^You can add up to 99 copies of one printing at once\./);
  // With room on the foil row (one fewer), Space checks the box: the copy moves and the move is announced.
  await screen(page).locator('.tray-row .toggle').click();
  await screen(page).getByRole('button', { name: 'One fewer Wielder of Water, foil' }).click();
  await screen(page).locator('.tray-row .toggle').click();
  await box(page).focus();
  await page.keyboard.press('Space');
  await expect(box(page)).toBeChecked();
  await expect(live).toHaveText(new RegExp(`^Foil\\. Wielder of Water, ${W.replace('/', '\\/')}, now 99 foil\\.`));
  expect(await kept(page)).toEqual([{ p: W, n: 99, f: 1 }]);
});

/** L-034: wait until every finite animation (the guide's and the strip's entrance, the tab's fade) has ended. */
async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running' || (a.effect?.getComputedTiming().iterations ?? 1) === Infinity),
  );
  await page.waitForTimeout(100);
}

// H-1651: SCAN-160 (c) measured at the four sizes it names.
for (const size of [
  { width: 320, height: 568 },
  { width: 390, height: 667 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const) {
  test(`SCAN-160 (c) / SPEC-020 (${size.width} x ${size.height}): the Foil tab overlaps the guide box's lower edge by at most 16 px, never in the box's left 60 %, and the strip, slot and guide do not move`, async ({ page }) => {
    test.setTimeout(150_000);
    // H-1651: SCAN-160 (b)'s 40 px drawn tab cannot meet (c)'s 16 px here: the guide box ends 12 px (320 x 568) and
    // 19.6 px (390 x 667) above the strip, not the 24 px the brief assumed (brief H-1640 1.2). Measured 27.0 px and
    // 19.4 px. Kept failing on purpose, the limit unchanged, until the spec settles which rule gives (spec-writer row).
    test.fail(size.height < 700, 'SCAN-160 (b) 40 px drawn vs (c) at most 16 px: spec conflict, H-1651');
    await openScan(page, size);
    await settled(page);
    const guide0 = await rect(screen(page).locator('.guide'));
    const slot0 = await rect(screen(page).locator('.slot'));
    await lock(page, WIELDER, W);
    await expect(tab(page)).toBeVisible();
    await settled(page);
    const s0 = await rect(strip(page));
    const g = await rect(screen(page).locator('.guide'));
    const t = await rect(tab(page));
    const overlap = Math.max(0, g.y + g.height - t.y);
    const leftShare = (t.x - g.x) / g.width;
    test.info().annotations.push({ type: 'SCAN-160 (c)', description: `overlap ${overlap.toFixed(1)} px, from ${(leftShare * 100).toFixed(0)} % of the box` });
    expect(overlap).toBeLessThanOrEqual(16);
    if (overlap > 0) expect(t.x).toBeGreaterThanOrEqual(g.x + g.width * 0.6);
    // The tab takes no room: the strip, slot and guide are where they were (within 1 px).
    await box(page).check();
    await settled(page);
    for (const [a, b] of [
      [guide0, await rect(screen(page).locator('.guide'))],
      [slot0, await rect(screen(page).locator('.slot'))],
      [s0, await rect(strip(page))],
    ] as const) {
      for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(a[k] - b[k])).toBeLessThanOrEqual(1);
    }
  });
}
