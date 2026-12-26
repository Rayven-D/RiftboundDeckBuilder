/**
 * H-1191 (SPEC-014 SEARCH-066 to SEARCH-069, AC 25; RJ 2026-12-10: "the add cards dialog for collection doesn't look
 * the same for wishlist, spacing wise as well. i thought we would use the same reusable elemtn for both and for decks
 * too"; then "actually just keep the deck editor the same as it is now"): the shared Add cards element measured in a
 * real browser at 1440 and 390 (dark and light) in the Wishlist's Add cards (Large test set) and Collection's Search for
 * a card (the real card snapshot: the Add menu needs it, as add-menu-h1106.e2e.ts). The trade pickers use the same
 * element; they need two signed-in users (trades-two-user.emu.ts), so their unit tests cover them here. The "Couldn't sync" notice (Firebase is blocked) is dismissed first,
 * because a notice over a dialog caps its height (SYNC-161 (c)). Set E2E_SHOTS to a folder to keep screenshots.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, seedStorage, dismissNotice, pressInPlace, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

let seed: Seed;
let realSeed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
  realSeed = await buildRealSeed();
});

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const SHOTS = process.env['E2E_SHOTS'];
type Host = 'wishlist' | 'collection';

async function openHost(page: Page, host: Host, size: { width: number; height: number }, scheme: 'dark' | 'light' = 'dark'): Promise<string> {
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
  await seedStorage(page, host === 'collection' ? realSeed : seed);
  if (host === 'wishlist') {
    await page.goto('/wishlist');
    await page.getByRole('button', { name: 'Add cards' }).first().waitFor();
    await dismissNotice(page);
    await page.getByRole('button', { name: 'Add cards' }).first().click();
  } else {
    await page.goto('/collection');
    await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
    await dismissNotice(page);
    await page.locator('app-page-fab button').click();
    await page.getByRole('menuitem', { name: 'Search for a card' }).click();
  }
  await expect(page.locator('mat-dialog-container ul.results > li').nth(1)).toBeVisible();
  await page.waitForTimeout(600); // the dialog / sheet finishes opening
  return 'mat-dialog-container';
}

/** Positions relative to the dialog surface. */
function measure(page: Page, sel: string) {
  return page.evaluate((s) => {
    const root = document.querySelector(s)!;
    const frame = (root.querySelector('.mat-mdc-dialog-surface') ?? root) as HTMLElement;
    const f = frame.getBoundingClientRect();
    const rel = (e: Element | null | undefined) => {
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { l: Math.round(r.left - f.left), t: Math.round(r.top - f.top), r: Math.round(f.right - r.right), b: Math.round(f.bottom - r.bottom), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const tiles = Array.from(root.querySelectorAll('ul.results > li'));
    const top0 = tiles[0].getBoundingClientRect().top;
    const row = tiles.filter((t) => Math.abs(t.getBoundingClientRect().top - top0) < 2);
    const next = tiles.find((t) => t.getBoundingClientRect().top > top0 + 5);
    const bar = root.querySelector('app-card-search')!.getBoundingClientRect();
    const head = root.querySelector('.head');
    const foot = root.querySelector('.foot');
    return {
      frame: { w: Math.round(f.width), h: Math.round(f.height) },
      title: rel(root.querySelector('h2')),
      headPadTop: head ? getComputedStyle(head).paddingTop : null,
      close: rel(root.querySelector('.close-button')),
      handle: rel(root.querySelector('.sheet-handle')),
      input: rel(root.querySelector('app-card-search input[type="search"]')),
      bar: rel(root.querySelector('app-card-search')),
      first: rel(tiles[0]),
      last: rel(row[row.length - 1]),
      cols: row.length,
      colGap: Math.round(tiles[1].getBoundingClientRect().left - tiles[0].getBoundingClientRect().right),
      rowGap: next ? Math.round(next.getBoundingClientRect().top - tiles[0].getBoundingClientRect().bottom) : null,
      gridBelowBar: Math.round(top0 - bar.bottom),
      tileW: Math.round(tiles[0].getBoundingClientRect().width),
      foot: rel(foot),
      footPadTop: foot ? getComputedStyle(foot).paddingTop : null,
      footFirst: rel(foot?.querySelector('p, span, button')),
      bodyPadSides: (() => {
        const b = root.querySelector('.sheet-body');
        return b ? [getComputedStyle(b).paddingLeft, getComputedStyle(b).paddingRight] : null;
      })(),
      focus: document.activeElement?.matches('input[type="search"]') ? 'search' : document.activeElement?.tagName.toLowerCase(),
    };
  }, sel);
}

async function type(page: Page, sel: string, value: string): Promise<void> {
  await page.locator(`${sel} app-card-search input[type="search"]`).fill(value);
  await page.waitForTimeout(400);
}

test.describe('H-1191 one Add cards element (SPEC-014 SEARCH-066 to SEARCH-069, AC 25)', () => {
  for (const scheme of ['dark', 'light'] as const) {
    test(`AC 25a (1440, ${scheme}): Wishlist Add cards and Search for a card: 1024 x 810, 24 px insets, 16 px gaps, the same positions (±1)`, async ({ page }) => {
      const seen: Record<string, Awaited<ReturnType<typeof measure>>> = {};
      for (const host of ['wishlist', 'collection'] as const) {
        const sel = await openHost(page, host, DESKTOP, scheme);
        const m = await measure(page, sel);
        seen[host] = m;
        expect(m.frame).toEqual({ w: 1024, h: 810 });
        expect(m.title!.l).toBe(24);
        expect(m.headPadTop).toBe('24px');
        expect(m.input!.l).toBe(24);
        expect(m.first!.l).toBe(24);
        expect(m.last!.r).toBe(24);
        expect(m.gridBelowBar).toBe(16);
        expect(m.colGap).toBe(16);
        expect(m.rowGap).toBe(16);
        expect(m.tileW).toBeGreaterThanOrEqual(144);
        expect(m.focus).toBe('search'); // SEARCH-067 (d): above 40rem the box
        if (host === 'collection') {
          expect(m.footFirst!.l).toBe(24);
          expect(m.footPadTop).toBe('12px');
        } else expect(m.foot).toBeNull();
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/h1191-${host}-1440-${scheme}.png` });
        // The height stays while typing (H-1049).
        await type(page, sel, 'zzzz');
        expect((await page.locator('.mat-mdc-dialog-surface').boundingBox())!.height).toBe(810);
      }
      const keys = ['title', 'close', 'input', 'bar', 'first'] as const;
      for (const k of keys) {
        const a = seen['wishlist'][k]!;
        const b = seen['collection'][k]!;
        expect(Math.abs(a.l - b.l), k).toBeLessThanOrEqual(1);
        expect(Math.abs(a.t - b.t), k).toBeLessThanOrEqual(1);
        if (k !== 'title') expect(Math.abs(a.w - b.w), k).toBeLessThanOrEqual(1); // the titles' words differ
      }
      expect(seen['wishlist'].cols).toBe(seen['collection'].cols);
    });
  }

  for (const host of ['wishlist', 'collection'] as const) {
    test(`AC 25b (390): ${host}: the OWN-163 tall sheet, handle, title row, Close 44 x 44; 3 columns 8 px apart, 16 px sides; the bar flush under the head; the sheet has focus`, async ({ page }) => {
      test.setTimeout(150_000); // the whole list is scrolled through
      const sel = await openHost(page, host, PHONE);
      const m = await measure(page, sel);
      expect(m.handle!.w).toBe(36);
      expect(m.handle!.h).toBe(4);
      expect(m.close!.w).toBe(44);
      expect(m.close!.h).toBe(44);
      expect(m.cols).toBe(3);
      expect(m.colGap).toBe(8);
      expect(m.rowGap).toBe(8);
      expect(m.first!.l).toBe(16);
      expect(m.last!.r).toBe(16);
      expect(m.bodyPadSides).toEqual(['16px', '16px']);
      expect(m.focus).not.toBe('search'); // SEARCH-067 (d): the sheet, not the box (no keyboard)
      expect(await page.evaluate(() => !!document.activeElement?.closest('mat-dialog-container'))).toBe(true);
      // The sheet takes the shared tall-sheet height.
      expect(m.frame.h).toBeGreaterThan(800);
      if (host === 'collection') {
        expect(m.foot!.h).toBeGreaterThanOrEqual(56);
        expect(m.footPadTop).toBe('12px');
        expect(m.foot!.b).toBe(0);
      } else expect(m.foot).toBeNull();
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/h1191-${host}-390.png` });
      // The bar stays flush under the head while the results scroll; the last row scrolls fully above the footer.
      const headBottom = await page.locator(`${sel} .head`).evaluate((h) => h.getBoundingClientRect().bottom);
      await page.locator(`${sel} .sheet-body`).evaluate((b) => b.scrollTo(0, 600));
      await page.waitForTimeout(200);
      const barTop = await page.locator(`${sel} app-card-search`).evaluate((b) => b.getBoundingClientRect().top);
      expect(Math.abs(barTop - headBottom)).toBeLessThanOrEqual(1);
      // SEARCH-083: cards are added below while the end is near, so on to the end until all of them are listed.
      const body = page.locator(`${sel} .sheet-body`);
      const results = page.locator(`${sel} ul.results > li`);
      const more = page.locator(`${sel} app-endless-end`).getByRole('button', { name: 'Show more cards' });
      const toEnd = () => body.evaluate((b) => b.scrollTo(0, b.scrollHeight));
      await expect
        .poll(
          async () => {
            await toEnd();
            return more.count();
          },
          { timeout: 90_000, intervals: [100] },
        )
        .toBe(0);
      const said = (await page.locator(`${sel} app-card-search .count-line`).textContent())!.trim();
      expect(said).toMatch(/^[\d,]+ cards$/);
      const total = Number(said.replace(/\D/g, ''));
      expect(total).toBeGreaterThan(60);
      await expect(results).toHaveCount(total);
      await toEnd();
      await page.waitForTimeout(200);
      const last = results.last();
      const lastBottom = await last.evaluate((l) => l.getBoundingClientRect().bottom);
      const bodyBottom = await body.evaluate((b) => b.getBoundingClientRect().bottom);
      expect(lastBottom).toBeLessThanOrEqual(bodyBottom);
      if (host === 'collection') expect(lastBottom).toBeLessThanOrEqual(await page.locator(`${sel} .foot`).evaluate((f) => f.getBoundingClientRect().top));
      const barBottom = await page.locator(`${sel} app-card-search`).evaluate((b) => b.getBoundingClientRect().bottom);
      expect(await last.evaluate((l) => l.getBoundingClientRect().top)).toBeGreaterThanOrEqual(barBottom);
      // Its buttons can be pressed: nothing lies over their middle, before and after the first copy (Add 1, then Remove 1 too).
      const covered = () =>
        last.locator('button').evaluateAll((all) =>
          all.flatMap((b) => {
            const r = b.getBoundingClientRect();
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return b.contains(hit) ? [] : [`${b.className}: ${hit?.className}`];
          }),
        );
      await expect(last.locator('.half--remove')).toHaveCount(0);
      expect(await covered()).toEqual([]);
      await pressInPlace(page, last.locator('.half--add'));
      await expect(last.locator('.half--remove')).toBeVisible();
      expect(await covered()).toEqual([]);
    });
  }

  for (const [host, size] of [
    ['wishlist', DESKTOP],
    ['collection', DESKTOP],
    ['wishlist', PHONE],
    ['collection', PHONE],
  ] as const) {
    test(`AC 25d (${size.width}): ${host}: "No cards match “zzzz”." with Clear search 16 px below the bar; Clear search empties the box and focuses it`, async ({ page }) => {
      const sel = await openHost(page, host, size);
      await type(page, sel, 'zzzz');
      const empty = page.locator(`${sel} app-empty-state`);
      await expect(empty.locator('h2')).toHaveText('No cards match “zzzz”.');
      const gap = await page.evaluate((s) => {
        const root = document.querySelector(s)!;
        return Math.round(root.querySelector('app-empty-state')!.getBoundingClientRect().top - root.querySelector('app-card-search')!.getBoundingClientRect().bottom);
      }, sel);
      expect(gap).toBe(16);
      await empty.getByRole('button', { name: 'Clear search' }).click();
      const input = page.locator(`${sel} app-card-search input[type="search"]`);
      await expect(input).toHaveValue('');
      await expect(input).toBeFocused();
    });
  }

  test('AC 25e (1440): Search for a card sorts by Set & number: OGN-039 before OGN-039a; every host shows Name and Set & number', async ({ page }) => {
    const sel = await openHost(page, 'collection', DESKTOP);
    await type(page, sel, "kai'sa, survivor");
    await page.locator(`${sel} .sort-select`).click();
    await expect(page.getByRole('option')).toHaveText(['Name', 'Set & number']);
    await page.getByRole('option', { name: 'Set & number' }).click();
    await page.waitForTimeout(300);
    const labels = await page.locator(`${sel} li.result .printing`).allTextContents();
    expect(labels.map((l) => l.trim().split(' ')[0])).toEqual(['OGN-039/298', 'OGN-039a/298', 'VEN-SP1/006']);
    const s = await openHost(page, 'wishlist', DESKTOP);
    await page.locator(`${s} .sort-select`).click();
    await expect(page.getByRole('option')).toHaveText(['Name', 'Set & number']);
  });

  test('AC 25f (1440): Search for a card has the tap-to-add overlay with the ×N at the middle right and the list footer; the Wishlist the same overlay and no footer', async ({ page }) => {
    for (const host of ['wishlist', 'collection'] as const) {
      const sel = await openHost(page, host, DESKTOP);
      const li = page.locator(`${sel} ul.results > li`).first();
      await li.hover();
      await li.locator('.half--add').click();
      await expect(li.locator('.half--remove')).toBeVisible();
      const pos = await li.evaluate((el) => {
        const face = el.querySelector('.face')!.getBoundingClientRect();
        const b = el.querySelector('app-count-badge .badge')!.getBoundingClientRect();
        return { right: Math.round(face.right - b.right), mid: Math.round(b.top + b.height / 2 - (face.top + face.height / 2)) };
      });
      expect(pos.right).toBe(4);
      expect(Math.abs(pos.mid)).toBeLessThanOrEqual(1);
      await expect(page.locator(`${sel} .foot`)).toHaveCount(host === 'collection' ? 1 : 0);
    }
  });

});

for (const [at, size] of [['1440', DESKTOP], ['390', PHONE]] as const)
  for (const host of ['wishlist', 'collection'] as const)
    test(`H-1461 (${host}, ${at}): the ×N badge never covers the focus ring of Add 1 or Remove 1`, async ({ page }) => {
      const sel = await openHost(page, host, size);
      const tile = page.locator(`${sel} ul.results app-add-cards-tile`).first();
      await tile.locator('.half--add').focus();
      await page.keyboard.press('Enter');
      await expect(tile.locator('.half--remove')).toHaveCount(1);
      for (const half of ['.half--add', '.half--remove']) {
        await tile.locator(half).focus();
        const m = await tile.evaluate((t, h) => {
          const z = (q: string) => Number(getComputedStyle(t.querySelector(q)!).zIndex);
          const b = t.querySelector(h)!;
          return { ring: b.matches(':focus-visible') ? getComputedStyle(b).outlineWidth : 'none', above: z('.overlay') > z('.badge-slot') };
        }, half);
        expect(m, half).toEqual({ ring: '3px', above: true });
        if (SHOTS) await tile.screenshot({ path: `${SHOTS}/h1461-${host}-${at}${half}.png` });
      }
    });
