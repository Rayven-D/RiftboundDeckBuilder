/**
 * H-1777 (SPEC-020 0.9.0 SCAN-177 to SCAN-181, ACs 197, 200, 205, 217): the scanner matches stand-ins, in a real browser on the
 * fake camera with the real reader. The rules on text are in `scan-stand-ins.spec.ts`. Lists and prices: `scan-stand-ins.ts`.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { showCard, type FakeCard } from './fake-camera';
import type { Seed } from './fixtures';
import { buildRealSeed } from './real-cards';
import { BLOOM, FURY_RUNE, LIST, W, WIELDER, addAll, cardOf, guide, kept, lock, openScan, rect, rows, sameRect, screen, settled, showList, strip } from './scan-stand-ins';

const LABEL = 'Stand-in picture';
const PHONE = { width: 390, height: 844 };
const picker = (page: Page) => page.getByRole('dialog', { name: 'Is this the right card?' });

let seed: Seed;
let furyDefault: string;
test.beforeAll(async () => {
  seed = await buildRealSeed();
  const snap = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as { cards: { cardKey: string; defaultPrintingId: string }[] };
  furyDefault = snap.cards.find((c) => c.cardKey === 'fury rune')!.defaultPrintingId;
});

test('SPEC-020 AC 197 / SCAN-177, SCAN-181, SCAN-176 (390): a Fury Rune with the stand-in code UNL • R01 locks, says "Stand-in picture" with its own price, and Add writes UNL-R01', async ({ page }) => {
  test.setTimeout(120_000);
  const before = await openScan(page, seed, PHONE).then(() => cardOf(page, 'fury rune'));
  await lock(page, FURY_RUNE, 'UNL-R01');
  await expect(strip(page).locator('.strip-name')).toHaveText('Fury Rune');
  await expect(strip(page).locator('.strip-stand-in')).toHaveText(LABEL);
  await expect(strip(page).locator('.not-right')).toHaveAccessibleName(/^Not right\? Fury Rune, UNL-R01.*, stand-in picture$/);
  await expect(strip(page).locator('app-card-price')).toContainText('$0.20');
  await expect.poll(() => kept(page), { timeout: 15_000 }).toEqual([{ p: 'UNL-R01', n: 1 }]);
  await showList(page);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).locator('.row-stand-in')).toHaveText(LABEL);
  await expect(rows(page).locator('.row-change')).toHaveAccessibleName('Change printing of Fury Rune, stand-in picture');
  await addAll(page);
  await expect
    .poll(() => cardOf(page, 'fury rune'))
    .toMatchObject({ quantity: (before?.quantity ?? 0) + 1, byPrinting: { ...before?.byPrinting, 'UNL-R01': 1 } });
  // Card Inbox: no folder holds it.
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /folder/i.test(k) && localStorage.getItem(k)!.includes('UNL-R01')))).toEqual([]);
});

for (const choice of ['Jarvan IV', 'Skip'] as const)
  test(`SPEC-020 AC 200 / SCAN-178 (b) (2) (390, ${choice}): one code on two cards and no name: the app asks, and never adds by itself`, async ({ page }) => {
    test.setTimeout(120_000);
    // The `*` is put into the read; the card shows no name.
    await openScan(page, seed, PHONE, { reads: { from: '179/', to: '179*/' } });
    const card: FakeCard = { code: 'RAD • 179/167' };
    await showCard(page, card);
    await expect(picker(page)).toBeVisible({ timeout: 40_000 });
    await expect(picker(page).locator('.reason')).toHaveText('Two cards have this code (RAD 179*/167). Tap the right one.');
    const options = picker(page).locator('.opt');
    await expect(options.nth(0)).toHaveAccessibleName(/^Aphelios, Exalted, RAD-179\*\/167.*, stand-in picture, best guess$/);
    await expect(options.nth(1)).toHaveAccessibleName(/Exemplar of Demacia, RAD-179\*\/167.*, stand-in picture$/);
    expect(await kept(page)).toEqual([]);
    if (choice === 'Skip') await picker(page).getByRole('button', { name: 'Skip' }).click();
    else await options.nth(1).click();
    await expect(picker(page)).toHaveCount(0);
    const list = choice === 'Skip' ? [] : [{ p: 'RAD-179*/167!exemplar of demacia', n: 1 }];
    await expect.poll(() => kept(page)).toEqual(list);
    // It doesn't ask again while the card lies there.
    await page.waitForTimeout(8000);
    await expect(picker(page)).toHaveCount(0);
    expect(await kept(page)).toEqual(list);
  });

test('SPEC-020 AC 205 / SCAN-180 (b), CARD-091 (390): the list off: a kept UNL-R01 shows the default Riot printing with no label and no price, and Add keeps its id', async ({ page }) => {
  test.setTimeout(120_000);
  await openScan(page, seed, PHONE, { list: { ...LIST, enabled: false }, keptLines: [{ p: 'UNL-R01', n: 2 }] });
  const before = await cardOf(page, 'fury rune');
  await showList(page);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).locator('.row-name')).toHaveText('Fury Rune');
  await expect(rows(page).locator('.row-code')).toContainText(furyDefault);
  await expect(rows(page).locator('.count')).toHaveText('2');
  await expect(rows(page).locator('.row-stand-in')).toHaveCount(0);
  await expect(rows(page).locator('app-card-price')).toContainText('No Price Info');
  await addAll(page);
  await expect.poll(() => cardOf(page, 'fury rune')).toMatchObject({ quantity: (before?.quantity ?? 0) + 2, byPrinting: { ...before?.byPrinting, 'UNL-R01': 2 } });
});

test('SPEC-020 AC 205 / SCAN-180 (b) (390): the list off: the camera reading UNL R01 adds no stand-in', async ({ page }) => {
  test.setTimeout(120_000);
  await openScan(page, seed, PHONE, { list: { ...LIST, enabled: false } });
  await showCard(page, { code: FURY_RUNE.code });
  await page.waitForTimeout(6000);
  expect((await kept(page)).filter((l) => l.p === 'UNL-R01')).toEqual([]);
  await expect(screen(page).locator('.strip-stand-in')).toHaveCount(0);
});

for (const width of [390, 360, 320])
  for (const [prices, card, code, chip] of [
    ['a price', FURY_RUNE, 'UNL-R01', '$0.20'],
    ['"No Price Info"', BLOOM, 'SGN-001/003', 'No Price Info'],
    ['prices off', FURY_RUNE, 'UNL-R01', null],
  ] as const)
    test(`SPEC-020 AC 217 / SCAN-181 (a) (${width}, ${prices}): the strip with the label is the strip without it, and the label is whole and clear`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page, seed, { width, height: width === 320 ? 568 : 844 }, { pricesOff: chip === null });
      await lock(page, card, code);
      if (chip) await expect(strip(page).locator('app-card-price')).toContainText(chip);
      else await expect(strip(page).locator('app-card-price .chip')).toHaveCount(0);
      await settled(page);
      const label = strip(page).locator('.strip-stand-in');
      const parts = { strip: strip(page), name: strip(page).locator('.strip-name'), code: strip(page).locator('.strip-code'), price: strip(page).locator('.strip-price'), button: strip(page).locator('.not-right'), guide: guide(page) };
      const measure = async () => Object.fromEntries(await Promise.all(Object.entries(parts).map(async ([k, l]) => [k, (await l.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 }] as const)));
      const withLabel = await measure();
      const s = withLabel['strip'];
      const b = withLabel['button'];
      const l = await rect(label);
      test.info().annotations.push({ type: 'SCAN-181', description: JSON.stringify({ strip: s, button: b, label: l }) });
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(l.y).toBeGreaterThanOrEqual(b.y + b.height - 0.5); // clear of the button
      expect(l.y + l.height).toBeLessThanOrEqual(s.y + s.height - 2); // and of the 2 px timer bar at the strip's bottom
      expect(l.x).toBeGreaterThanOrEqual(s.x);
      expect(l.x + l.width).toBeLessThanOrEqual(s.x + s.width);
      const c = withLabel['code'];
      expect(l.x < c.x + c.width && c.x < l.x + l.width && l.y < c.y + c.height && c.y < l.y + l.height, 'the label on the code').toBe(false);
      expect(await label.evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && getComputedStyle(e).textOverflow === 'clip')).toBe(true);
      await label.evaluate((e) => ((e as HTMLElement).style.display = 'none'));
      const without = await measure();
      for (const k of Object.keys(parts)) sameRect(withLabel[k], without[k], k, 0.5);
    });

for (const width of [390, 360])
  test(`SPEC-020 AC 217 / SCAN-181 (b) (${width}): in the list only the stand-in's row is taller, by its label`, async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, seed, { width, height: 844 }, { keptLines: [{ p: W, n: 1 }] });
    await lock(page, FURY_RUNE, 'UNL-R01');
    await showList(page);
    const standIn = rows(page).filter({ hasText: 'UNL-R01' });
    const plain = await rect(rows(page).filter({ hasText: W }));
    await expect(standIn.locator('.row-stand-in')).toHaveText(LABEL);
    await expect(page.locator('app-scan-screen .row-stand-in')).toHaveCount(1);
    expect((await rect(standIn)).height).toBeGreaterThan(plain.height);
    await standIn.locator('.row-stand-in').evaluate((e) => ((e as HTMLElement).style.display = 'none'));
    expect((await rect(standIn)).height).toBeCloseTo(plain.height, 0);
  });

test('SPEC-020 AC 217 / SCAN-181 (b), (c) (320): in the list only the stand-in\'s row is taller; the picker and the search step never cut the label', async ({ page }) => {
  test.setTimeout(120_000);
  await openScan(page, seed, { width: 320, height: 640 }, { keptLines: [{ p: W, n: 1 }] });
  await lock(page, FURY_RUNE, 'UNL-R01');
  await showList(page);
  const standIn = rows(page).filter({ hasText: 'UNL-R01' });
  const riot = rows(page).filter({ hasText: W });
  const [tall, plain] = [await rect(standIn), await rect(riot)];
  expect(tall.height).toBeGreaterThan(plain.height);
  await standIn.locator('.row-stand-in').evaluate((e) => ((e as HTMLElement).style.display = 'none'));
  expect((await rect(standIn)).height).toBeCloseTo(plain.height, 0);

  /** Every label in the open sheet is whole: not clipped by itself or by its option. */
  const whole = (page: Page) =>
    page.locator('app-scan-picker .stand-in').evaluateAll((all) =>
      all.map((e) => {
        const [a, o] = [e.getBoundingClientRect(), e.closest('.opt')!.getBoundingClientRect()];
        return e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1 && a.left >= o.left && a.right <= o.right && a.bottom <= o.bottom;
      }),
    );
  await standIn.locator('.row-change').click();
  const change = page.getByRole('dialog', { name: 'Change printing' });
  await expect(change.locator('.opt').first()).toHaveAccessibleName(/^Fury Rune, UNL-R01.*, stand-in picture$/);
  await expect(change.locator('.stand-in').first()).toHaveText(LABEL);
  const inPicker = await whole(page);
  expect(inPicker.length).toBeGreaterThanOrEqual(3); // UNL-R01, SFD-R01, OGN-007b/298
  expect(inPicker.every(Boolean)).toBe(true);
  await change.locator('button.none').click();
  await change.locator('#scan-picker-search').fill('SFD-R01');
  await expect(change.locator('.opt', { hasText: 'SFD-R01' })).toHaveAccessibleName(/^Fury Rune, SFD-R01.*, stand-in picture$/);
  const inSearch = await whole(page);
  expect(inSearch.length).toBeGreaterThanOrEqual(1);
  expect(inSearch.every(Boolean)).toBe(true);
});

test('SPEC-020 AC 198 / SCAN-178 (a) (390): a Riot card beside the list has no label anywhere', async ({ page }) => {
  test.setTimeout(120_000);
  await openScan(page, seed, PHONE);
  await lock(page, WIELDER, W);
  await expect(strip(page)).not.toContainText(LABEL);
  await expect(strip(page).locator('.not-right')).toHaveAccessibleName(/^Not right\? Wielder of Water, OGN-055\/298$/);
});
