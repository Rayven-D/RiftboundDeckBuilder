/**
 * H-1765 part 2 (SPEC-020 0.9.0 SCAN-173 to SCAN-176, ACs 208, 209, 216; RJ: "add a promo control beside the foil one"): the scan
 * strip's tab with Foil and Promo, on the fake camera. The rules of the rows are in `scan-promo.spec.ts`.
 */
import { expect, test, type Locator } from '@playwright/test';
import type { FakeCard } from './fake-camera';
import { pressPauseOver, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';
import { JA, JINX, KAISA, LIST, W, WIELDER, box, cardOf, guide, kept, live, lock, openScan, rect, rows, sameRect, screen, settled, showList, strip, tab } from './scan-stand-ins';

const PHONE = { width: 390, height: 844 };
let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

/** The focus ring of a box's cell: its look, how far it reaches past the cell, and whether it is clear of the tab's 2 px border. */
const ringOf = (input: Locator) =>
  input.evaluate((e) => {
    const cell = e.closest('.foil-check')!;
    const s = getComputedStyle(cell);
    const beyondCell = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
    const [c, t] = [cell.getBoundingClientRect(), e.closest('.foil-tab')!.getBoundingClientRect()];
    return {
      style: [s.outlineStyle, s.outlineWidth, s.outlineColor],
      beyondCell,
      clearOfBorder: c.left - beyondCell >= t.left + 1.9 && c.right + beyondCell <= t.right - 1.9 && c.top - beyondCell >= t.top + 1.9,
    };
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
  await expect(strip(page).locator('app-card-price .chip')).toHaveText('$1.50'); // SCAN-176 (c): the Foil price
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
  await pressPauseOver(page);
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

test('SPEC-020 SCAN-174 (d), (e), SCAN-165 (a) (390): Tab goes from Foil to Promo; the focus ring is 2 px white and inside the focused cell, never on the border', async ({ page }) => {
  test.setTimeout(120_000);
  await openScan(page, seed, PHONE);
  await lock(page, WIELDER, W);
  await settled(page);
  await box(page, 'Foil').focus();
  for (const [key, on, off] of [['Tab', 'Promo', 'Foil'], ['Shift+Tab', 'Foil', 'Promo']] as const) {
    await page.keyboard.press(key);
    await expect(box(page, on)).toBeFocused();
    await settled(page); // reduced motion still runs a 0.01 ms transition: the first frame has the outline's starting width
    const ring = await ringOf(box(page, on));
    expect(ring.style, on).toEqual(['solid', '2px', 'rgb(255, 255, 255)']);
    expect(ring.beyondCell, on).toBeLessThanOrEqual(0);
    expect(ring.clearOfBorder, on).toBe(true);
    expect((await ringOf(box(page, off))).style[0], off).toBe('none');
  }
});

test('SPEC-020 SCAN-174 (d), SCAN-160 (b) (390): forced colours: a 1 px border on three edges in both forms, boxes and ticks that can be seen, and the ring in Highlight', async ({ page }) => {
  test.setTimeout(120_000);
  await openScan(page, seed, PHONE);
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  /** The tab's edges and fill, the box's outline and the tick, and the system colours they are held against. */
  const look = () =>
    tab(page).evaluate((el) => {
      // A new element for each colour, read as the ring is (an outline), so no transition and no text colour rule gets in between.
      const system = (name: string) => {
        const probe = document.body.appendChild(document.createElement('span'));
        probe.style.cssText = `transition: none !important; outline: 2px solid ${name}`;
        const colour = getComputedStyle(probe).outlineColor;
        probe.remove();
        return colour;
      };
      const t = getComputedStyle(el);
      const out = {
        canvas: system('Canvas'),
        text: system('CanvasText'),
        highlight: system('Highlight'),
        edges: [t.borderTopWidth, t.borderLeftWidth, t.borderRightWidth, t.borderBottomWidth],
        edge: [t.borderTopColor, t.borderLeftColor, t.borderRightColor],
        fill: t.backgroundColor,
        ring: getComputedStyle(el, '::before').display,
        boxes: [...el.querySelectorAll('.mdc-checkbox')].map((b) => {
          const s = getComputedStyle(b.querySelector('.mdc-checkbox__background')!);
          return { width: parseFloat(s.borderTopWidth), style: s.borderTopStyle, colour: s.borderTopColor, fill: s.backgroundColor, tick: getComputedStyle(b.querySelector('.mdc-checkbox__checkmark')!).color };
        }),
        labels: [...el.querySelectorAll('.mdc-label')].map((l) => getComputedStyle(l).color),
      };
      return out;
    });
  for (const [card, code, names] of [[WIELDER, W, ['Foil', 'Promo']], [JINX, JA, ['Promo']]] as const) {
    await lock(page, card, code);
    await expect(tab(page).getByRole('checkbox')).toHaveCount(names.length);
    await settled(page);
    const l = await look();
    expect(l.edges, code).toEqual(['1px', '1px', '1px', '0px']);
    expect(l.edge, code).toEqual([l.text, l.text, l.text]);
    expect([l.fill, l.ring], code).toEqual([l.canvas, 'none']);
    for (const c of l.labels) expect(c, code).not.toBe(l.canvas);
    for (const b of l.boxes) {
      expect(b.width, code).toBeGreaterThanOrEqual(1);
      expect(b.style, code).toBe('solid');
      expect(b.colour, code).not.toBe(l.canvas);
    }
    // Ticked, the tick stands out from the box's fill.
    await box(page, 'Promo').check();
    await settled(page);
    const ticked = (await look()).boxes[names.length - 1];
    expect(ticked.tick, code).not.toBe(ticked.fill);
    // The ring: focus by the keyboard.
    await box(page, 'Promo').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(box(page, 'Promo')).toBeFocused();
    await settled(page);
    expect(l.highlight, code).not.toBe(l.text);
    expect((await ringOf(box(page, 'Promo'))).style, code).toEqual(['solid', '2px', l.highlight]);
  }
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
