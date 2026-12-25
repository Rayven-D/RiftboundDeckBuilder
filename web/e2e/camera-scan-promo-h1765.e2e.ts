/**
 * H-1765 part 2 (SPEC-020 0.9.0 SCAN-173 to SCAN-176, ACs 208, 209, 216; RJ: "add a promo control beside the foil one"): the scan
 * strip's tab with Foil and Promo, on the fake camera. The rules of the rows are in `scan-promo.spec.ts`.
 */
import { expect, test } from '@playwright/test';
import type { FakeCard } from './fake-camera';
import type { Seed } from './fixtures';
import { buildRealSeed } from './real-cards';
import { JA, JINX, KAISA, LIST, W, WIELDER, box, cardOf, guide, kept, live, lock, openScan, rect, rows, sameRect, screen, settled, showList, strip, tab } from './scan-stand-ins';

const PHONE = { width: 390, height: 844 };
let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

test('SPEC-020 AC 208 / SCAN-173, SCAN-174 (a), (b), (e) (390): Foil left and Promo right; Promo alone with a still border; none for a stand-in', async ({ page }) => {
  test.setTimeout(150_000);
  await openScan(page, seed, PHONE, { reads: { from: '171/', to: '171*/' }, motion: 'no-preference' });
  const border = () => tab(page).evaluate((el) => getComputedStyle(el, '::before').animationName);
  await lock(page, WIELDER, W);
  await expect(tab(page).getByRole('checkbox')).toHaveCount(2);
  await expect(box(page, 'Foil')).not.toBeChecked();
  await expect(box(page, 'Promo')).not.toBeChecked();
  await expect(box(page, 'Promo')).toHaveAccessibleDescription(`Mark Wielder of Water, ${W} as promo`);
  expect((await rect(tab(page).locator('.promo-check'))).x).toBeGreaterThan((await rect(tab(page).locator('.foil-check').first())).x);
  expect(await border()).toContain('foil-shimmer');
  await expect(live(page)).toContainText('Foil and Promo boxes available.');
  await lock(page, JINX, JA);
  await expect(tab(page).getByRole('checkbox')).toHaveCount(1);
  await expect(box(page, 'Promo')).toBeVisible();
  expect(await border()).toBe('none');
  await lock(page, { code: 'RAD • 171/167', name: ['Lady of Clockwork'] }, 'RAD-171*/167');
  await expect(box(page, 'Promo')).toHaveCount(0);
});

for (const [what, list] of [['an empty promo list', { ...LIST, promo: [] }], ['the list off', { ...LIST, enabled: false }]] as const)
  test(`SPEC-020 AC 208 / SCAN-173 (c) (390, ${what}): Foil alone, and no tab for a print that is Foil only`, async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, seed, PHONE, { list });
    await lock(page, WIELDER, W);
    await expect(box(page, 'Foil')).toBeVisible();
    await expect(box(page, 'Promo')).toHaveCount(0);
    await lock(page, JINX, JA);
    await expect(tab(page)).toHaveCount(0);
  });

test('SPEC-020 AC 209 / SCAN-175, SCAN-176 (b), SPEC-003 IMP-084 (390): a copy marked Foil then Promo makes the fourth kind; the list, the review and the collection have all four', async ({ page }) => {
  test.setTimeout(150_000);
  await openScan(page, seed, PHONE, { keptLines: [{ p: W, n: 1 }, { p: W, n: 1, f: 1 }, { p: W, n: 1, pr: 1 }] });
  const before = await cardOf(page, 'wielder of water');
  await lock(page, WIELDER, W);
  await box(page, 'Foil').check();
  await box(page, 'Promo').check();
  await expect(live(page)).toHaveText(new RegExp(`^Promo\\. Wielder of Water, ${W}, now 1 promo`));
  await expect(strip(page).locator('app-card-art .ribbon')).toHaveText('PROMO');
  await expect(strip(page).locator('app-card-price a')).toHaveText('$1.50'); // SCAN-176 (c): the Foil price
  await expect.poll(() => kept(page), { timeout: 15_000 }).toHaveLength(4);
  await expect(screen(page).locator('.tray-row .toggle-text')).toHaveText('4 copies of 1 card');
  await showList(page);
  const names = await rows(page).locator('.row-change').evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')!.replace('Change printing of Wielder of Water', '')));
  expect([...names].sort()).toEqual(['', ', foil', ', promo', ', promo foil']);
  const both = rows(page).filter({ has: page.getByRole('button', { name: 'Remove Wielder of Water, promo foil' }) });
  await expect(both.locator('app-card-art .ribbon')).toHaveText('PROMO');
  await expect(both.locator('.row-code')).toHaveText(new RegExp(`^${W}\\s+Foil$`));
  await screen(page).getByRole('button', { name: 'Add 4 copies' }).click();
  const review = page.getByRole('dialog', { name: 'Add to your collection' });
  const labels = await review.locator('.scanned-row').evaluateAll((all) => all.map((r) => r.getAttribute('aria-label')!));
  expect([...labels].sort()).toEqual(['', ', foil', ', promo', ', promo foil'].map((end) => `Wielder of Water, ${W}, 1 copy${end}`));
  await review.getByRole('button', { name: 'Add cards' }).click();
  await expect(review).toBeHidden({ timeout: 20_000 });
  const was = (before?.marks as Record<string, Record<string, number>> | undefined)?.[W];
  await expect
    .poll(() => cardOf(page, 'wielder of water'))
    .toMatchObject({
      quantity: (before?.quantity ?? 0) + 4,
      byPrinting: { [W]: (before?.byPrinting[W] ?? 0) + 4 },
      marks: { [W]: { f: (was?.['f'] ?? 0) + 1, p: (was?.['p'] ?? 0) + 1, fp: (was?.['fp'] ?? 0) + 1 } },
    });
});

for (const size of [
  { width: 320, height: 568 },
  { width: 320, height: 640 },
  { width: 360, height: 640 },
  { width: 390, height: 667 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1440, height: 900 },
])
  test(`SPEC-020 AC 216 / SCAN-174 (a), (c), (d), (f) (${size.width} x ${size.height}): the tab fits in all three forms, each cell's corners press only that box, and nothing moves`, async ({ page }) => {
    test.setTimeout(180_000);
    await openScan(page, seed, size);
    const forms: { form: string; card: FakeCard; code: string; names: ('Foil' | 'Promo')[] }[] = [
      { form: 'Foil and Promo', card: WIELDER, code: W, names: ['Foil', 'Promo'] },
      { form: 'Promo alone', card: JINX, code: JA, names: ['Promo'] },
      { form: 'Foil alone', card: KAISA, code: 'OGN-247/298', names: ['Foil'] },
    ];
    for (const { form, card, code, names } of forms) {
      await lock(page, card, code);
      await expect(tab(page).getByRole('checkbox')).toHaveCount(names.length);
      await settled(page);
      const [t, g, s] = [await rect(tab(page)), await rect(guide(page)), await rect(strip(page))];
      expect(t.width, form).toBeCloseTo(92, 0);
      const clear = t.x >= g.x + g.width || t.x + t.width <= g.x || t.y >= g.y + g.height || t.y + t.height <= g.y;
      const overlap = clear ? 0 : g.y + g.height - t.y;
      test.info().annotations.push({ type: 'SCAN-174 (c)', description: `${form}: overlap ${overlap.toFixed(1)} px, from ${(((t.x - g.x) / g.width) * 100).toFixed(0)} % of the box` });
      expect(overlap, form).toBeLessThanOrEqual(28);
      if (!clear) expect(t.x, form).toBeGreaterThanOrEqual(g.x + g.width * 0.66);

      const still = async (what: string) => {
        await settled(page);
        sameRect(s, await rect(strip(page)), `${form}, ${what}: strip`);
        sameRect(g, await rect(guide(page)), `${form}, ${what}: guide`);
      };
      const state = async (): Promise<Record<string, boolean>> => Object.fromEntries(await Promise.all(names.map(async (n) => [n, await box(page, n).isChecked()] as const)));
      for (const name of names) {
        // The cell's target is its label's ::after (SCAN-174 (d)).
        const cell = await box(page, name).evaluate((input) => {
          const label = input.closest('.mdc-form-field')!;
          const host = input.closest('.foil-check')!.getBoundingClientRect();
          const a = getComputedStyle(label, '::after');
          return { x: host.x + parseFloat(a.left), y: host.y + parseFloat(a.top), width: parseFloat(a.width), height: parseFloat(a.height) };
        });
        expect(cell.width, `${form}: ${name}`).toBeGreaterThanOrEqual(44);
        expect(cell.height, `${form}: ${name}`).toBeGreaterThanOrEqual(44);
        for (const [x, y] of [
          [cell.x + 1, cell.y + 1],
          [cell.x + cell.width - 1, cell.y + 1],
          [cell.x + 1, cell.y + cell.height - 1],
          [cell.x + cell.width - 1, cell.y + cell.height - 1],
        ]) {
          const was = await state();
          await page.mouse.click(x, y);
          await expect.poll(state, `${form}: ${name} at ${x}, ${y}`).toEqual({ ...was, [name]: !was[name] });
        }
        await box(page, name).check();
        await still(`${name} ticked`);
      }
      if (names.length === 2) {
        await box(page, 'Foil').uncheck();
        await still('Promo only ticked');
      }
      // SCAN-174 (b), (f): reduced motion: nothing moves in the tab.
      expect(await tab(page).evaluate((el) => getComputedStyle(el, '::before').animationName), form).toBe('none');
    }
  });
