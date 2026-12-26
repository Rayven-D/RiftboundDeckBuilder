/**
 * H-1641 (SPEC-020 0.7.0 SCAN-160 to SCAN-165, ACs 172 to 176; SPEC-003 0.39 IMP-084 (c), (d), AC 81; RJ Q63 to Q67): the
 * scan screen's Foil tab on the card strip, foil rows on the list with the FOIL chip, the kept list, and the review step's
 * FOIL row, in a real browser with the fake camera at 390 x 844 and 1440 x 900. Data: Wielder of Water `OGN-055/298` (base,
 * Normal and Foil in the document), Jinx `OGN-030a/298` (alt-art, Foil only). Prices are invented.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { COLLECTION_KEY, blockFirebase, pressPauseOver, seedStorage, type Seed } from './fixtures';
import { holdExtraCopy, installFakeCamera, installHeldReader, NEVER, SAME_CARD, setExtraCopy, showCard, type FakeCard } from './fake-camera';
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
  await holdExtraCopy(page); // SPEC-020 0.8.0: no read adds a copy; the extra copy is camera-scan-extra-h1780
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
const totals = (page: Page, desktop: boolean) => (desktop ? screen(page).locator('.panel-totals') : screen(page).locator('.tray-row .toggle-text'));
/** The list's rows as "<code>[ FOIL] xN", top to bottom. */
const rowTexts = (page: Page) =>
  rows(page).evaluateAll((rs) =>
    rs.map((r) => `${r.querySelector('.row-code')!.textContent!.trim().split(/\s/)[0]}${r.querySelector('app-card-art .ribbon')?.textContent?.trim() === 'FOIL' ? ' FOIL' : ''} x${(r.querySelector('.count, input') as HTMLInputElement | null)?.value ?? r.querySelector('.count')?.textContent?.trim()}`),
  );

for (const [label, size] of [['390', { width: 390, height: 844 }], ['1440', { width: 1440, height: 900 }]] as const) {
  const desktop = size.width > 900;
  test(`SCAN-160 to SCAN-163, SCAN-165 / SPEC-020 ACs 172, 173, 174, 176 and SPEC-003 AC 81 (${label}): the Foil tab on the strip, foil rows, the extra copy, the kept list after a reload, the review's FOIL row and the commit`, async ({ page }) => {
    test.setTimeout(240_000);
    await openScan(page, size);
    const guide0 = await rect(screen(page).locator('.guide'));
    const slot0 = await rect(screen(page).locator('.slot'));

    // AC 172 / SCAN-160 (a), (c): a base print with a Normal price: the tab is joined to the strip's top edge, unchecked.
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

    // AC 173 / SCAN-160 (b), (e): the fill is the strip's; a gradient border on top, left and right, none at the bottom;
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

    // AC 172 / SCAN-160 (d): checking moves the one copy to the foil row: FOIL chip on the strip and the row, Foil price.
    await box(page).check();
    await expect(box(page)).toBeChecked();
    await expect(live(page)).toHaveText(new RegExp(`^Foil\\. Wielder of Water, ${W.replace('/', '\\/')}, now 1 foil\\.`));
    await expect(strip(page).locator('app-card-art .ribbon')).toHaveText('FOIL');
    await expect(strip(page).locator('app-card-price a')).toHaveText('$1.50'); // SCAN-164: the Foil price
    await expect.poll(() => kept(page), { timeout: 15_000 }).toEqual([{ p: W, n: 1, f: 1 }]);
    await showList(page, desktop);
    if (!desktop) await expect(tab(page)).toHaveCount(0); // AC 174: the open list covers the strip: no tab
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first().locator('app-card-art .ribbon')).toHaveText('FOIL');
    await expect(rows(page).first().getByRole('button', { name: 'Remove Wielder of Water, foil' })).toBeVisible();
    await expect(rows(page).first().locator('app-card-price a')).toHaveText('$1.50');
    await page.screenshot({ path: test.info().outputPath(`list-foil-row-${label}.png`) });
    if (!desktop) await screen(page).locator('.tray-row .toggle').click();
    await expect(tab(page)).toBeVisible();

    // AC 172: unchecking moves it back; checked again for the rest.
    await box(page).uncheck();
    await expect(box(page)).not.toBeChecked();
    await expect.poll(() => kept(page), { timeout: 15_000 }).toEqual([{ p: W, n: 1 }]);
    await box(page).check();
    await page.screenshot({ path: test.info().outputPath(`tab-checked-${label}.png`) });

    // AC 173: the tab stays as the user left it with the card still in view, with no ring, line or counter in it.
    await expect(pill(page)).toHaveText(SAME_CARD, { timeout: 40_000 });
    if (desktop) await page.waitForTimeout(30_000);
    await expect(box(page)).toBeChecked();
    expect(await tab(page).locator('svg:not(.mdc-checkbox__checkmark), progress, .drain, [role="timer"], [role="progressbar"]').count()).toBe(0);

    // AC 172: SCAN-168's extra copy is unmarked: two rows, "2 copies of 1 card", the strip on the unmarked row, unchecked. The
    // real 2 s start with a new message, so after a pause and a resume (SCAN-169 (d)).
    await screen(page).locator('.round.pause').click();
    await expect(pill(page)).toHaveText('Scanning paused');
    await setExtraCopy(page, 2000);
    await screen(page).locator('.round.pause').click();
    await expect.poll(() => kept(page), { timeout: 15_000 }).toEqual([{ p: W, n: 1 }, { p: W, n: 1, f: 1 }]);
    await setExtraCopy(page, NEVER);
    await expect(totals(page, desktop)).toHaveText('2 copies of 1 card');
    await expect(box(page)).not.toBeChecked();
    await expect(strip(page).locator('app-card-art .ribbon')).toHaveCount(0);

    // AC 174: an alt-art print that is Foil only in the document has no tab.
    await lock(page, JINX, 'OGN-030a/298');
    await expect(tab(page)).toHaveCount(0);
    // AC 173: the next card's tab is for its printing, unchecked (base, no price entry: by kind).
    await lock(page, KAISA, 'OGN-247/298');
    await expect(tab(page)).toBeVisible();
    await expect(box(page)).not.toBeChecked();

    // AC 176 / SCAN-163 (a): the tab reloaded, both Wielder rows come back with their kinds.
    await page.reload();
    await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
    await page.locator('app-page-fab button').click();
    await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
    await expect(pill(page)).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
    await expect.poll(() => kept(page), { timeout: 15_000 }).toEqual(expect.arrayContaining([{ p: W, n: 1 }, { p: W, n: 1, f: 1 }]));
    await showList(page, desktop);
    expect(await rowTexts(page)).toEqual(expect.arrayContaining([`${W} x1`, `${W} FOIL x1`]));

    // AC 176, AC 81 / IMP-084 (c), (d): the review lists the foil row with the FOIL chip and ", foil"; Add writes the mark.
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
    await pressPauseOver(page);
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

test('SCAN-162 (f), SCAN-165 (a), (b) / SPEC-020 AC 175 (390): at 99 foil a Space press is refused with "You can add up to 99 copies…"; with room, Space checks the box and announces "Foil. <name>, <code>, now <n> foil."', async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(([k, w]) => sessionStorage.setItem(k, JSON.stringify({ v: 1, lines: [{ p: w, n: 99, f: 1 }] })), [KEPT_KEY, W] as const);
  await openScan(page, { width: 390, height: 844 });
  await lock(page, WIELDER, W);
  await expect(tab(page)).toBeVisible();
  await box(page).focus();
  await page.keyboard.press('Space');
  // SCAN-162 (f): the foil row is at 99: the box stays unchecked and the list is unchanged.
  await expect(box(page)).not.toBeChecked();
  await expect.poll(() => kept(page), { timeout: 15_000 }).toEqual(expect.arrayContaining([{ p: W, n: 99, f: 1 }, { p: W, n: 1 }]));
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
  await expect.poll(() => kept(page), { timeout: 15_000 }).toEqual([{ p: W, n: 99, f: 1 }]);
});

/** L-034: wait until every finite animation (the guide's and the strip's entrance, the tab's fade) has ended. */
async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running' || (a.effect?.getComputedTiming().iterations ?? 1) === Infinity),
  );
  await page.waitForTimeout(100);
}

// H-1651: SCAN-160 (c) (amended H-1656, corrected H-1658) measured at the four sizes it names.
for (const size of [
  { width: 320, height: 568 },
  { width: 390, height: 667 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const) {
  test(`SCAN-160 (c) / SPEC-020 (${size.width} x ${size.height}): the Foil tab overlaps the guide box's lower edge by at most 28 px, in the box's right third only (from 66 %, H-1658; never the left 60 %), and the strip, slot and guide do not move`, async ({ page }) => {
    test.setTimeout(150_000);
    // SCAN-160 (c) as amended by H-1656 and corrected by H-1658: the 40 px tab of (b) is kept and may overlap the guide
    // box's lower edge by up to 28 px, in the box's right third only (from 66 % of its width), never the left 60 %
    // (measured 27.0 px from 69.3 % at 320 x 568, 19.4 px from 78 % at 390 x 667, none at 390 x 844 and 1440 x 900;
    // Open question 49 (u)).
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
    expect(overlap).toBeLessThanOrEqual(28);
    // Right third only (H-1658): any overlap starts at or after 66 % of the box's width (so never in its left 60 %).
    if (overlap > 0) expect(t.x).toBeGreaterThanOrEqual(g.x + g.width * 0.66);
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

// ---------------------------------------------------------------- H-1652: the MUSTs and AC parts no test named or asserted

const KAISA_P = 'OGN-247/298';
/** The chip of the strip and of the list row of `code` (foil or not). */
const stripChip = (page: Page) => strip(page).locator('app-card-price a');
const rowOf = (page: Page, code: string, foil: boolean) =>
  rows(page).filter({ hasText: code }).filter(foil ? { has: page.locator('app-card-art .ribbon', { hasText: 'FOIL' }) } : { hasNot: page.locator('app-card-art .ribbon', { hasText: 'FOIL' }) });

test('SCAN-164 / SPEC-021 0.2.8 PRICE-033, PRICE-061 (1440): a scan\'s unmarked row is price(p) and its foil row the Foil price (Normal when the product has none), in the strip and the list, following the tab', async ({ page }) => {
  test.setTimeout(150_000);
  // Kai'Sa's entry has a Normal price only: its foil row falls back to it (PRICE-031).
  await openScan(page, { width: 1440, height: 900 }, 'dark', { doc: { ...DOC, p: { ...DOC.p, [KAISA_P]: { id: 900247, n: 0.3 } } } });
  await lock(page, WIELDER, W);
  // PRICE-061: the unmarked row is price(p), the Normal price.
  await expect(stripChip(page)).toHaveText('$0.25');
  await expect(rowOf(page, W, false).locator('app-card-price a')).toHaveText('$0.25');
  // SCAN-164: checked, the strip's and the row's chips are the Foil price; the chip's name says ", foil".
  await box(page).check();
  await expect(stripChip(page)).toHaveText('$1.50');
  await expect(stripChip(page)).toHaveAccessibleName(`Wielder of Water, ${W}, foil: $1.50 on TCGplayer, opens in a new tab`);
  await expect(rowOf(page, W, true).locator('app-card-price a')).toHaveText('$1.50');
  // SCAN-164: it updates when the tab is unchecked again.
  await box(page).uncheck();
  await expect(stripChip(page)).toHaveText('$0.25');
  await expect(rowOf(page, W, false).locator('app-card-price a')).toHaveText('$0.25');
  await expect(rowOf(page, W, true)).toHaveCount(0);
  // PRICE-031 fallback: a foil row of a product with no Foil price shows its Normal price.
  await lock(page, KAISA, KAISA_P);
  await expect(stripChip(page)).toHaveText('$0.30');
  await box(page).check();
  await expect(stripChip(page)).toHaveText('$0.30');
  await expect(rowOf(page, KAISA_P, true).locator('app-card-price a')).toHaveText('$0.30');
});

test('SCAN-166 / SPEC-020 (1440): no promo box, no per-row foil toggle in the list, and no foil control in the "Not right?" sheet, Change printing or the picker', async ({ page }) => {
  test.setTimeout(150_000);
  await openScan(page, { width: 1440, height: 900 });
  await lock(page, WIELDER, W);
  await box(page).check();
  await expect(rowOf(page, W, true)).toHaveCount(1);
  /** No checkbox, switch or radio at all, and no control named foil or promo. */
  const noFoilControl = async (where: Locator, label: string) => {
    for (const role of ['checkbox', 'switch', 'radio'] as const) await expect(where.getByRole(role), `${label}: ${role}`).toHaveCount(0);
    await expect(where.locator('[aria-pressed]'), `${label}: toggle button`).toHaveCount(0);
    await expect(where.getByRole('button', { name: /promo|^(un)?mark\b|^(not )?foil\b/i }), label).toHaveCount(0);
    await expect(where.getByRole('textbox', { name: /foil|promo/i }), label).toHaveCount(0);
  };
  // The screen: the tab is the one checkbox; nothing says promo; the foil row's controls are only its own four (SCAN-161 (a)).
  await expect(screen(page).getByRole('checkbox')).toHaveCount(1);
  await expect(screen(page)).not.toContainText(/promo/i);
  await noFoilControl(rows(page).first(), 'list row');
  expect(await rowOf(page, W, true).getByRole('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')))).toEqual([
    'Change printing of Wielder of Water, foil',
    'One fewer Wielder of Water, foil',
    'One more Wielder of Water, foil',
    'Remove Wielder of Water, foil',
  ]);
  // "Not right?" sheet.
  await strip(page).locator('.not-right').click();
  const sheet = page.getByRole('dialog', { name: 'Is this the right card?' });
  await expect(sheet).toBeVisible();
  await noFoilControl(sheet, '"Not right?" sheet');
  await expect(sheet).not.toContainText(/promo/i);
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  // Change printing of the foil row.
  await rowOf(page, W, true).locator('.row-change').click();
  const change = page.getByRole('dialog', { name: 'Change printing' });
  await expect(change).toBeVisible();
  await noFoilControl(change, 'Change printing');
  await expect(change).not.toContainText(/promo/i);
  await page.keyboard.press('Escape');
  await expect(change).toHaveCount(0);
  // The picker: a name with no code.
  await showCard(page, { code: null, name: ['Jinx', 'DEMOLITIONIST'] });
  const picker = page.getByRole('dialog', { name: 'Is this the right card?' });
  await expect(picker).toBeVisible({ timeout: 30_000 });
  await noFoilControl(picker, 'picker');
  await expect(picker).not.toContainText(/promo/i);
});

/** The tab's look: fill, the label's contrast on it, and its animations (the shimmer is on `::before`). */
async function tabLook(page: Page) {
  return tab(page).evaluate((el) => {
    const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const fill = rgb(getComputedStyle(el).backgroundColor);
    const label = rgb(getComputedStyle(el.querySelector('.mdc-label')!).color);
    // The fill is translucent over the video: the worst case is over a white frame.
    const a = fill[3] ?? 1;
    const over = fill.slice(0, 3).map((v) => v * a + 255 * (1 - a));
    const [l1, l2] = [lum(label), lum(over)].sort((x, y) => y - x);
    const mine = document.getAnimations().filter((x) => (x.effect as KeyframeEffect | null)?.target === el);
    return {
      fill: getComputedStyle(el).backgroundColor,
      stripFill: getComputedStyle(document.querySelector('app-scan-screen .strip')!).backgroundColor,
      label: getComputedStyle(el.querySelector('.mdc-label')!).color,
      contrast: (l1 + 0.05) / (l2 + 0.05),
      shimmer: mine.filter((x) => (x.effect as KeyframeEffect).pseudoElement === '::before' && (x as CSSAnimation).animationName.endsWith('foil-shimmer') && x.playState === 'running').length,
      position: getComputedStyle(el, '::before').backgroundPosition,
    };
  });
}

test('SPEC-020 AC 173 / SCAN-160 (b), SCAN-165 (a), (e) (390, light theme, motion on): the fill is the strip\'s, the label black or white at 4.5:1 or more, and the border\'s shimmer animates', async ({ page }) => {
  test.setTimeout(150_000);
  await openScan(page, { width: 390, height: 844 }, 'light', { motion: 'no-preference' });
  expect(await page.evaluate(() => matchMedia('(prefers-color-scheme: light)').matches)).toBe(true);
  // The tab's own animations as they start (not the shimmer on its ::before).
  await page.evaluate(() => {
    const w = window as unknown as { __tabAnims: string[] };
    w.__tabAnims = [];
    document.addEventListener('animationstart', (e) => {
      if ((e.target as Element).classList?.contains('foil-tab') && !e.pseudoElement) w.__tabAnims.push(e.animationName.replace(/^.*_/, ''));
    }, true);
  });
  const anims = () => page.evaluate(() => (window as unknown as { __tabAnims: string[] }).__tabAnims);
  await lock(page, WIELDER, W);
  await expect(tab(page)).toBeVisible();
  // SCAN-160 (h): it rises with the strip's entrance (its fade runs too, inside the entrance's own fade).
  await expect.poll(anims).toEqual(['foil-tab-fade', 'strip-in']);
  const a = await tabLook(page);
  expect(a.fill).toBe(a.stripFill);
  expect(['rgb(255, 255, 255)', 'rgb(0, 0, 0)']).toContain(a.label);
  expect(a.contrast).toBeGreaterThanOrEqual(4.5);
  // With motion on the border animates: one running foil-shimmer on the ring, and its colour band moves.
  expect(a.shimmer).toBe(1);
  await page.waitForTimeout(700);
  const b = await tabLook(page);
  expect(b.shimmer).toBe(1);
  expect(b.position).not.toBe(a.position);
  // The dark theme gives the label the same contrast (the camera chrome is dark in both themes).
  await page.emulateMedia({ colorScheme: 'dark' });
  const d = await tabLook(page);
  expect(d.contrast).toBeGreaterThanOrEqual(4.5);
  expect(d.fill).toBe(d.stripFill);

  // SCAN-165 (e), SCAN-160 (h) (H-1655: the fade is a CSS animation now): once the entrance is over nothing on the tab
  // plays again; when the tab comes back without a strip entrance (the phone's list closed) it fades in, 120 ms.
  await page.waitForTimeout(1000);
  expect(await anims()).toEqual(['foil-tab-fade', 'strip-in']); // nothing plays again when the entrance's class goes
  await page.evaluate(() => ((window as unknown as { __tabAnims: string[] }).__tabAnims = []));
  await screen(page).locator('.tray-row .toggle').click();
  await expect(tab(page)).toHaveCount(0);
  await screen(page).locator('.tray-row .toggle').click();
  await expect(tab(page)).toBeVisible();
  await expect.poll(anims).toEqual(['foil-tab-fade']);
  expect(await tab(page).evaluate((el) => getComputedStyle(el).animationDuration)).toBe('0.12s');
  await page.waitForTimeout(1000);
  expect(await anims()).toEqual(['foil-tab-fade']);
  expect(await tab(page).evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
});

for (const [label, opts] of [
  ['prices off', { pricesOff: true }],
  ['the document enabled: false', { doc: { ...DOC, enabled: false } }],
] as const) {
  test(`SPEC-020 AC 174 / SCAN-160 (a), COLL-140 (2) (390, ${label}): no tab on the alt-art OGN-030a/298, the tab on the base OGN-055/298 (by kind)`, async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page, { width: 390, height: 844 }, 'dark', opts);
    await lock(page, JINX, 'OGN-030a/298');
    await expect(strip(page).locator('app-card-price a')).toHaveCount(0); // prices are not shown
    await page.waitForTimeout(400);
    await expect(tab(page)).toHaveCount(0);
    await lock(page, WIELDER, W);
    await expect(tab(page)).toBeVisible();
    await expect(box(page)).not.toBeChecked();
  });
}

/** No Foil tab, and nothing named Foil that can take focus. */
async function noTab(page: Page): Promise<void> {
  await expect(tab(page)).toBeHidden();
  await expect(page.getByRole('checkbox', { name: 'Foil' })).toHaveCount(0);
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.foil-tab input')].filter((i) => i.checkVisibility() && !i.closest('[inert]')).length)).toBe(0);
}
const KEPT = [{ p: W, n: 1 }, { p: W, n: 1, f: 1 }];

test('SPEC-020 AC 174 / SCAN-160 (a) (390): with a kept list holding a foil row, no tab shows during the warm-up', async ({ page }) => {
  test.setTimeout(150_000);
  await openScan(page, { width: 390, height: 844 }, 'dark', { cam: { hang: true }, keptLines: KEPT });
  await expect(screen(page).locator('.loading-text')).toHaveText('Starting the camera…', { timeout: 30_000 });
  await noTab(page);
  await expect(screen(page).locator('.waiting-text')).toHaveText('Waiting for the camera. Allow access.', { timeout: 15_000 });
  await noTab(page);
  await expect.poll(() => kept(page), { timeout: 15_000 }).toEqual(KEPT); // the list is there; only the tab is not
});

test('SPEC-020 AC 174 / SCAN-160 (a) (390): no tab on a camera error with a kept foil row', async ({ page }) => {
  test.setTimeout(150_000);
  await openScan(page, { width: 390, height: 844 }, 'dark', { cam: { fail: 'NotAllowedError' }, keptLines: KEPT });
  await expect(screen(page).locator('.error-message')).toHaveText('Camera blocked. Allow it in browser settings.', { timeout: 30_000 });
  await noTab(page);
});

test('SPEC-020 AC 174 / SCAN-160 (a) (1440): no tab while the import review shows, and Tab never reaches one', async ({ page }) => {
  test.setTimeout(150_000);
  await openScan(page, { width: 1440, height: 900 });
  await lock(page, WIELDER, W);
  await expect(tab(page)).toBeVisible();
  await screen(page).getByRole('button', { name: /^Add 1 cop(y|ies)$/ }).click();
  const review = page.getByRole('dialog', { name: 'Add to your collection' });
  await expect(review.locator('.review-heading')).toHaveText('Check the cards');
  await noTab(page);
  // Tab through the review: focus never reaches a Foil box.
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('.foil-tab'))).toBe(false);
  }
});
