/**
 * H-1943, H-1944, H-1954: text on phones at 200 % (the floating button, the footer links, the search row, the deck tile),
 * the Collection place row at normal text, and Material's text buttons: icons level with their text and a focused or
 * pressed filled button's contrast. Sample cards only. Widths are the page's own: the test browser's scrollbar is added.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { TEST_FOLDER_IDS } from '../src/app/shared/collection/test-ids';
import type { StoredFolders } from '../src/app/shared/storage/records';
import { standInPictures } from './card-pictures';
import { OPEN_DECK_ID, STATIC_PAGE, blockFirebase, buildSeed, dismissNotice, seedStorage, type Seed } from './fixtures';

const WIDTHS = [390, 360, 320] as const;
const FAB_NAMES = { '/collection': 'Add to your collection', '/decks': 'Add deck' } as const;

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ wishlist: 3, extraDecks: 5 });
  // One deck from a tournament: its source has two lines (OWN-003).
  const key = STORAGE_KEYS.deckPrefix + OPEN_DECK_ID;
  const deck = JSON.parse(seed.entries[key]) as Record<string, unknown>;
  deck['source'] = {
    kind: 'tournament',
    eventId: 'e2e-event',
    eventName: 'Sample Regional Championship: Europe',
    eventStartDate: '2026-11-06',
    eventEndDate: '2026-11-08',
    region: 'Europe',
    decklistId: 'e2e-list',
    publishedRank: 1,
    placingLabel: '1st',
    pilot: 'E2E Pilot',
    sourceUrl: 'https://example.com/e2e',
    addedAt: '2026-11-10T00:00:00.000Z',
  };
  seed = { ...seed, entries: { ...seed.entries, [key]: JSON.stringify(deck) } };
});

/** Opens the page with `width` px for the page itself: a scrollbar the browser draws in the page comes on top. */
async function open(page: Page, path: string, width: number, height = 844): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(path);
  await expect(page.locator('main h1, main h2').first()).toBeAttached();
  await page.waitForTimeout(700);
  await dismissNotice(page);
  const bar = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
  if (bar > 0) await page.setViewportSize({ width: width + bar, height });
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => document.documentElement.clientWidth)).toBe(width);
}

async function largeText(page: Page): Promise<void> {
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await page.waitForTimeout(500);
}

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/**
 * What can't be read in this element's visible text: words broken over two lines, and text outside a box that clips it or
 * outside the screen's sides. Empty = all of it reads.
 */
const unreadable = (root: Locator) =>
  root.evaluate((el) => {
    const out: string[] = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const holder = n.parentElement!;
      if (!n.textContent?.trim() || holder.closest('.visually-hidden, svg')) continue;
      let clip = { left: 0, right: document.documentElement.clientWidth, top: -Infinity, bottom: Infinity };
      for (let e: HTMLElement | null = holder; e && e !== el.parentElement; e = e.parentElement) {
        if (getComputedStyle(e).overflowX === 'visible') continue;
        const b = e.getBoundingClientRect();
        clip = { left: Math.max(clip.left, b.left), right: Math.min(clip.right, b.right), top: Math.max(clip.top, b.top), bottom: Math.min(clip.bottom, b.bottom) };
      }
      for (const m of n.textContent.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(n, m.index);
        range.setEnd(n, m.index + m[0].length);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0);
        if (new Set(rects.map((r) => Math.round(r.top))).size !== 1) out.push(`"${m[0]}" on ${rects.length} lines`);
        // The font's box is a little taller than its letters, so 4px over the top or bottom edge cuts nothing.
        else if (rects.some((r) => r.left < clip.left - 1 || r.right > clip.right + 1 || r.top < clip.top - 4 || r.bottom > clip.bottom + 4)) out.push(`"${m[0]}" cut`);
      }
    }
    return out;
  });

async function toBottom(page: Page): Promise<void> {
  let last = -1;
  for (let i = 0; i < 15; i++) {
    const h = await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      return document.documentElement.scrollHeight;
    });
    await page.waitForTimeout(300);
    if (h === last) break;
    last = h;
  }
}

test.beforeEach(async ({ page }) => {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await seedStorage(page, seed);
});

for (const width of WIDTHS) {
  test(`COLL-094 (l), OWN-094 / SPEC-007 AC 117 (H-1943) ${width}: at 200 % text the floating button's label reads in full; collapsed it is 56 x 56 with the same name; at the end it covers no row and no footer`, async ({ page }) => {
    test.setTimeout(150_000);
    for (const [path, name] of Object.entries(FAB_NAMES)) {
      await open(page, path, width);
      const fab = page.locator('button.page-fab');
      await expect(fab).toBeVisible();
      const normal = (await fab.boundingBox())!;
      expect.soft(normal.height, `${path}: one line at normal text`).toBe(56);
      await largeText(page);
      const large = (await fab.boundingBox())!;
      console.log(`fab ${path} ${width}`, JSON.stringify({ normal, large }));
      expect.soft(await unreadable(fab), path).toEqual([]);
      expect.soft(large.height, path).toBeGreaterThanOrEqual(56);
      // At its rest position: 1rem over the tab bar, which is 4rem and its 1px edge.
      expect.soft(large.y + large.height, `${path}: bottom`).toBeCloseTo(844 - 129 - 32, 0);
      expect.soft(large.x, path).toBeGreaterThanOrEqual(0);
      expect.soft(await sideways(page), path).toBeLessThanOrEqual(0);
      await expect(fab).toHaveAccessibleName(name);

      // Collapsing: never taller than it was, and the text's lines stay as they are.
      const heights = await page.evaluate(
        () =>
          new Promise<{ button: number; text: number }[]>((resolve) => {
            const b = document.querySelector<HTMLElement>('.page-fab')!;
            const t = b.querySelector<HTMLElement>('.label-text')!;
            const out: { button: number; text: number }[] = [];
            const t0 = performance.now();
            scrollTo(0, 300);
            const tick = () => {
              out.push({ button: b.offsetHeight, text: t.offsetHeight });
              if (performance.now() - t0 < 900) requestAnimationFrame(tick);
              else resolve(out);
            };
            tick();
          }),
      );
      await expect(fab).toHaveClass(/collapsed/);
      expect.soft(Math.max(...heights.map((h) => h.button)), `${path}: collapsing`).toBeLessThanOrEqual(Math.round(large.height));
      expect.soft(new Set(heights.map((h) => h.text)).size, `${path}: its lines while collapsing`).toBe(1);
      const small = (await fab.boundingBox())!;
      expect.soft([small.width, small.height], `${path}: collapsed`).toEqual([56, 56]);
      await expect(fab).toHaveAccessibleName(name);

      await toBottom(page);
      await page.evaluate(() => scrollBy(0, -12)); // up a little: the label is back
      await expect(fab).not.toHaveClass(/collapsed/);
      await page.waitForTimeout(400);
      const end = await page.evaluate(() => {
        const box = (e: Element) => e.getBoundingClientRect();
        const rows = [...document.querySelectorAll('app-collection-tile, app-deck-tile')].map((e) => box(e).bottom);
        return { top: box(document.querySelector('.page-fab')!).top, bottom: box(document.querySelector('.page-fab')!).bottom, footer: box(document.querySelector('.site-footer')!).top, lastRow: Math.max(...rows) };
      });
      expect.soft(end.top, `${path}: the last row is clear`).toBeGreaterThanOrEqual(end.lastRow);
      expect.soft(end.bottom, `${path}: the footer is clear`).toBeLessThanOrEqual(end.footer);
    }
  });

  test(`COLL-131 (b) (H-1943) ${width}: at 200 % text the Add menu's x is 56 x 56 at the tall button's bottom right`, async ({ page }) => {
    await open(page, '/collection', width);
    await largeText(page);
    const fab = page.locator('button.page-fab');
    const at = (await fab.boundingBox())!;
    await fab.click();
    const x = page.locator('app-add-menu .twin');
    await expect(x).toBeVisible();
    await page.waitForTimeout(400);
    const box = (await x.boundingBox())!;
    expect([box.width, box.height]).toEqual([56, 56]);
    expect(Math.abs(box.x + box.width - (at.x + at.width))).toBeLessThanOrEqual(1);
    expect(Math.abs(box.y + box.height - (at.y + at.height))).toBeLessThanOrEqual(1);
  });

  test(`SYNC-104 (e) / SPEC-010 AC 150 (H-1943) ${width}: the footer links at 100 % share a line; at 200 % each is whole and no text or 44 px target overlaps another's`, async ({ page }) => {
    await open(page, '/decks', width);
    const links = () =>
      page.locator('.site-footer a').evaluateAll((as) =>
        as.map((a) => {
          const r = document.createRange();
          r.selectNodeContents(a);
          const box = ({ left, right, top, bottom }: DOMRect) => ({ left, right, top, bottom });
          return { name: a.textContent!.trim(), hit: box(a.getBoundingClientRect()), text: box(r.getBoundingClientRect()), footer: !!a.closest('.footer-links') };
        }),
      );
    const normal = (await links()).filter((l) => l.footer);
    expect(normal).toHaveLength(3);
    expect(new Set(normal.map((l) => l.hit.top)).size, 'one line at normal text').toBe(1);
    for (const l of normal) expect(l.hit.bottom - l.hit.top).toBe(44);
    await largeText(page);
    const large = await links();
    for (const [i, a] of large.entries()) {
      expect.soft(a.hit.bottom - a.hit.top, a.name).toBeGreaterThanOrEqual(44);
      expect.soft(a.text.left, a.name).toBeGreaterThanOrEqual(0);
      expect.soft(a.text.right, a.name).toBeLessThanOrEqual(width);
      for (const b of large.slice(i + 1))
        for (const k of ['hit', 'text'] as const) {
          const over = Math.min(a[k].right, b[k].right) - Math.max(a[k].left, b[k].left) > 0.5 && Math.min(a[k].bottom, b[k].bottom) - Math.max(a[k].top, b[k].top) > 0.5;
          expect.soft(over, `${k}: ${a.name} and ${b.name}`).toBe(false);
        }
    }
    for (const l of await page.locator('.footer-links a').all()) expect.soft(await unreadable(l)).toEqual([]);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });

  test(`SEARCH-053 / SPEC-014 AC 35 (H-1943) ${width}: "Search" reads in full in its field at 200 %, its buttons together, under it at the right where they don't fit beside it; at 100 % the field and its buttons share a line`, async ({ page }) => {
    for (const path of ['/wishlist', '/collection']) {
      await open(page, path, width);
      const row = () =>
        page.locator('.row--field').evaluate((e) => {
          const input = e.querySelector('input')!;
          const cs = getComputedStyle(input);
          const pen = document.createElement('canvas').getContext('2d')!;
          pen.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
          const box = input.getBoundingClientRect();
          const buttons = [...e.querySelectorAll('.icon-button')].map((b) => b.getBoundingClientRect());
          return {
            word: input.placeholder,
            need: pen.measureText(input.placeholder).width,
            room: box.width - [cs.paddingLeft, cs.paddingRight, cs.borderLeftWidth, cs.borderRightWidth].reduce((sum, v) => sum + parseFloat(v), 0),
            field: { bottom: box.bottom, right: box.right },
            tops: buttons.map((b) => b.top),
            last: buttons.at(-1)!.right,
            left: Math.min(...buttons.map((b) => b.left)),
            end: e.getBoundingClientRect().right,
          };
        });
      const normal = await row();
      expect.soft(normal.word, path).toBe('Search');
      expect.soft(normal.left, `${path}: beside its buttons`).toBeGreaterThanOrEqual(normal.field.right);
      for (const t of normal.tops) expect.soft(t, path).toBeLessThan(normal.field.bottom);
      await largeText(page);
      const large = await row();
      console.log(`search ${path} ${width}`, JSON.stringify(large));
      expect.soft(large.room, `${path}: room for "Search"`).toBeGreaterThanOrEqual(large.need);
      expect.soft(new Set(large.tops).size, `${path}: the buttons share a line`).toBe(1);
      const under = large.tops.every((t) => t >= large.field.bottom);
      expect.soft(under || large.left >= large.field.right, `${path}: all under the field or all beside it`).toBe(true);
      expect.soft(Math.abs(large.last - large.end), `${path}: the last button ends at the row's right edge`).toBeLessThanOrEqual(1);
      expect.soft(await sideways(page), path).toBeLessThanOrEqual(0);
    }
  });

  test(`OWN-002 / SPEC-005 AC 106 (H-1943) ${width}: a deck tile's words are beside the art at 100 % and under it at 200 %, each word whole, on Decks`, async ({ page }) => {
    const tiles = () =>
      page.locator('app-deck-tile').evaluateAll((ts) =>
        ts.map((t) => {
          const [art, body] = [t.querySelector('.art-col')!.getBoundingClientRect(), t.querySelector('.body')!.getBoundingClientRect()];
          return { beside: body.left >= art.right && body.top < art.bottom, under: body.top >= art.bottom && body.left <= art.left + 1 };
        }),
      );
    for (const path of ['/decks']) {
      await open(page, path, width);
      await expect(page.locator('app-deck-tile').first()).toBeVisible();
      for (const t of await tiles()) expect.soft(t.beside, `${path}: beside at normal text`).toBe(true);
      await largeText(page);
      const all = page.locator('app-deck-tile');
      for (let i = 0; i < (await all.count()); i++) {
        await all.nth(i).scrollIntoViewIfNeeded(); // a skipped tile (content-visibility) isn't laid out
        await page.waitForTimeout(80);
        expect.soft((await tiles())[i].under, `${path}, tile ${i}: under at 200 %`).toBe(true);
        expect.soft(await unreadable(all.nth(i).locator('.body')), `${path}, tile ${i}`).toEqual([]);
      }
      expect.soft(await sideways(page), path).toBeLessThanOrEqual(0);
    }
  });
}

// ---- COLL-121 / SPEC-007 AC 118 (H-1944)
const place = (page: Page) =>
  page.evaluate(() => {
    const [name, tools] = ['.place-switcher', '.phone-tools'].map((s) => document.querySelector(s)!.getBoundingClientRect());
    const label = document.querySelector('.place-switcher-name')!;
    return {
      under: tools.top >= name.bottom,
      beside: tools.left >= name.right && tools.top < name.bottom,
      cut: label.scrollHeight > label.clientHeight + 1 || label.scrollWidth > label.clientWidth + 1,
    };
  });

/** The sample folder under another name. */
function folderNamed(name: string): Seed {
  const stored = JSON.parse(seed.entries[STORAGE_KEYS.folders]) as StoredFolders;
  const folders = stored.folders.map((f) => (f.id === TEST_FOLDER_IDS[0] ? { ...f, name } : f));
  return { ...seed, entries: { ...seed.entries, [STORAGE_KEYS.folders]: JSON.stringify({ ...stored, folders }) } };
}

const FOLDER = `/collection?in=${TEST_FOLDER_IDS[0]}`;
const ROWS = {
  390: { master: 'beside', binder: 'either' },
  360: { master: 'beside', binder: 'under' },
  320: { master: 'under', binder: 'under' },
} as const;

for (const width of WIDTHS)
  test(`COLL-121 / SPEC-007 AC 118 (H-1944) ${width}: the place name reads whole at 100 %, its buttons beside it or under it; at 200 % they are under it`, async ({ page }) => {
    test.setTimeout(120_000);
    for (const [path, want] of [['/collection', ROWS[width].master], [FOLDER, ROWS[width].binder]] as const) {
      await open(page, path, width);
      const got = await place(page);
      console.log(`place ${path} ${width}`, JSON.stringify(got));
      expect.soft(got.under || got.beside, path).toBe(true);
      if (want !== 'either') expect.soft(got[want], `${path}: ${want}`).toBe(true);
      expect.soft(got.cut, `${path}: "…"`).toBe(false);
      expect.soft(await unreadable(page.locator('.place-switcher-name')), path).toEqual([]);
      expect.soft(await sideways(page), path).toBeLessThanOrEqual(0);
      await largeText(page);
      expect.soft((await place(page)).under, `${path}: under at 200 %`).toBe(true);
      expect.soft(await unreadable(page.locator('.place-switcher-name')), `${path} at 200 %`).toEqual([]);
      expect.soft(await sideways(page), `${path} at 200 %`).toBeLessThanOrEqual(0);
    }
  });

test('COLL-121 / SPEC-007 AC 118 (H-1944): a longer name gets its own row at 360; a short one stays beside; one 40-letter word breaks inside the row', async ({ page }) => {
  await seedStorage(page, folderNamed('Trade with Sam'));
  await open(page, FOLDER, 360);
  expect(await place(page)).toEqual({ under: true, beside: false, cut: false });
  await seedStorage(page, folderNamed('Rares'));
  await open(page, FOLDER, 360);
  expect(await place(page)).toEqual({ under: false, beside: true, cut: false });
  await largeText(page);
  expect((await place(page)).under).toBe(true);
  await seedStorage(page, folderNamed('W'.repeat(40)));
  for (const width of WIDTHS) {
    await open(page, FOLDER, width);
    expect.soft((await place(page)).under, `${width}`).toBe(true);
    const name = (await page.locator('.place-switcher').boundingBox())!;
    expect.soft(name.x + name.width, `${width}: inside the page`).toBeLessThanOrEqual(width);
    expect.soft(await sideways(page), `${width}`).toBeLessThanOrEqual(0);
  }
});

// ---- Design Direction, buttons (H-1954)
/** Places that hold a button H-1954 changed: the same words in two of them are two buttons. */
const PLACES = ['li.version', 'aside.panel', 'app-version-dialog', '.selection-bar', 'app-place-rail', 'app-place-sheet', 'app-lock-actions'];

/** Each text button on screen with an icon and one line of text: how far the icon's middle is from the text's. */
const iconOffsets = (page: Page) =>
  page.evaluate((places) => {
    const out: { text: string; at: string | undefined; off: number }[] = [];
    for (const b of document.querySelectorAll<HTMLElement>('button.mdc-button, a.mdc-button')) {
      if (!b.offsetHeight || getComputedStyle(b).visibility === 'hidden') continue;
      const icons = [...b.querySelectorAll('app-icon svg')].map((i) => i.getBoundingClientRect()).filter((r) => r.height > 0);
      const lines: DOMRect[] = [];
      const walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.textContent?.trim() || n.parentElement!.closest('.visually-hidden, svg') || n.parentElement!.offsetWidth === 1) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        lines.push(...[...range.getClientRects()].filter((r) => r.width > 0));
      }
      if (!icons.length || new Set(lines.map((l) => Math.round(l.top))).size !== 1) continue;
      const middle = (r: DOMRect) => (r.top + r.bottom) / 2;
      for (const i of icons) out.push({ text: b.textContent!.trim(), at: places.find((p) => b.closest(p)), off: Math.round((middle(i) - middle(lines[0])) * 10) / 10 });
    }
    return out;
  }, PLACES);

for (const width of [1440, 390] as const) {
  test(`Design Direction, buttons (H-1954) ${width}: every text button's icon is level with its text`, async ({ page }) => {
    test.setTimeout(180_000);
    const phone = width === 390;
    const seen = new Set<string>();
    const check = async (what: string) => {
      await page.waitForTimeout(500);
      const all = await iconOffsets(page);
      all.forEach((b) => seen.add(b.at ? `${b.at}: ${b.text}` : b.text));
      expect.soft(all.filter((b) => Math.abs(b.off) > 1), `${what} at ${width}`).toEqual([]);
    };
    await page.setViewportSize({ width: 1440, height: 900 });
    // A second version, so the history has "New deck from this" (saved at 1440: the phone editor has its search in a sheet).
    await page.goto(`/decks/${OPEN_DECK_ID}/edit`);
    await page.locator('app-editor-result').first().locator('button.add').click();
    await page.locator('button.save').click();
    await expect(page).toHaveURL(new RegExp(`/decks/${OPEN_DECK_ID}$`));
    await page.setViewportSize({ width, height: 900 });

    for (const path of ['/', '/decks', `/decks/${OPEN_DECK_ID}`, '/wishlist', '/friends', '/friends/trades', '/styleguide']) {
      await page.goto(path);
      await expect(page.locator('main h1, main h2').first()).toBeAttached();
      await dismissNotice(page);
      await check(path);
    }

    await page.goto(`/decks/${OPEN_DECK_ID}/history`);
    await expect(page.locator('li.version')).toHaveCount(2);
    await check('Version history');
    await page.locator('li.version').nth(1).getByRole('button', { name: 'View version 1', exact: true }).click();
    await expect(page.locator(phone ? 'app-version-dialog' : 'aside.panel').getByRole('heading', { name: 'Version 1', exact: true })).toBeVisible(); // in the list too
    await check('Version 1');

    await page.goto('/collection');
    await expect(page.locator('[data-entry]').first()).toBeVisible();
    await dismissNotice(page);
    await check('Collection');
    if (phone) {
      await page.locator('.place-switcher').click();
      await expect(page.locator('app-place-sheet')).toBeVisible();
      await check('Places');
      await page.keyboard.press('Escape');
      await expect(page.locator('app-place-sheet')).toHaveCount(0);
    }
    await page.getByRole('button', { name: phone ? 'Select cards' : 'Select', exact: true }).click();
    await expect(page.locator('.selection-bar')).toBeVisible();
    await check('Select mode');

    // A card's details: on phones a sheet with Previous and Next in a bar at its bottom. At 1440 the deck and the Wishlist
    // show them in their side panel, never in a dialog (OWN-038, OWN-113, WISH-030); Collection has its dialog.
    for (const [path, tile, dialog, panel] of [
      ['/collection', '[data-entry]', 'app-card-dialog', null],
      [`/decks/${OPEN_DECK_ID}`, '[data-card]', 'app-deck-card-dialog', 'aside.panel app-deck-card-content'],
      ['/wishlist', 'app-wishlist-tile button.tile', 'app-wishlist-dialog', 'aside.sidebar app-wishlist-details'],
    ] as const) {
      await page.goto(path);
      const card = page.locator(tile).nth(1);
      await expect(card).toBeVisible();
      await dismissNotice(page);
      await card.click();
      if (panel && !phone) {
        await expect(card).toHaveAttribute('aria-current', 'true');
        await expect(page.locator(panel)).toBeVisible();
        await expect(page.locator(dialog)).toHaveCount(0);
      } else await expect(page.locator(dialog)).toBeVisible();
      await check(`a card on ${path}`);
      if (phone) await expect.soft(page.locator(`${dialog} .step-label:visible`), dialog).toHaveCount(2);
    }

    // Every changed button there is at this width. Sign in shows its icon only in the rail, without its words: below.
    const want = [
      'li.version: New deck from this',
      'app-lock-actions: Lock in',
      'app-lock-actions: Unlock',
      ...(phone
        ? ['app-version-dialog: New deck from this', 'app-place-sheet: New folder', 'Previous', 'Next']
        : [
            'aside.panel: New deck from this',
            'app-place-rail: New folder',
            '.selection-bar: Hide from friends',
            '.selection-bar: Tags…',
            '.selection-bar: Delete from collection…',
            'Select',
          ]),
    ];
    expect(want.filter((w) => !seen.has(w)), 'buttons looked at').toEqual([]);
  });

  if (width === 1440)
    test('Design Direction, buttons (H-1954) 1440: signed out, the icon of Sign in is in the middle of its button in the rail', async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(STATIC_PAGE);
      await page.evaluate(() => localStorage.clear());
      await page.goto('/');
      await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
      const button = page.locator('button.header-account.rail');
      await expect(button).toHaveAccessibleName('Sign in');
      await expect(button.locator('app-icon svg')).toBeVisible();
      await page.waitForTimeout(500);
      const [b, i] = [(await button.boundingBox())!, (await button.locator('app-icon svg').boundingBox())!];
      expect.soft(Math.abs(b.x + b.width / 2 - (i.x + i.width / 2)), 'across').toBeLessThanOrEqual(1);
      expect.soft(Math.abs(b.y + b.height / 2 - (i.y + i.height / 2)), 'down').toBeLessThanOrEqual(1);
    });

  for (const scheme of ['light', 'dark'] as const)
    test(`Design Direction, buttons (H-1954) ${width} ${scheme}: a filled button's label is 4.5:1 or more at rest, with the focus on it and pressed`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/styleguide');
      // Marked, as the second pass gives this same button the class `danger`.
      await page
        .locator('main .mat-mdc-unelevated-button:not(.danger):not([disabled])', { hasText: 'Import' })
        .first()
        .evaluate((b) => b.setAttribute('data-measured', ''));
      const button = page.locator('[data-measured]');
      await expect(button).toBeVisible();
      await dismissNotice(page);
      /** The label against the fill with Material's state layer and, when pressed, its ripple over it, as painted. */
      const ratio = (ripple: boolean) =>
        button.evaluate((b, withRipple) => {
          const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')!;
          const paint = (color: string, alpha = 1) => {
            pen.globalAlpha = alpha;
            pen.fillStyle = color;
            pen.fillRect(0, 0, 1, 1);
            return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3);
          };
          const lum = (c: number[]) => {
            const [r, g, bl] = c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
            return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
          };
          const label = lum(paint(getComputedStyle(b).color));
          paint(getComputedStyle(b).backgroundColor);
          const layer = getComputedStyle(b.querySelector('.mat-mdc-button-persistent-ripple')!, '::before');
          let fill = paint(layer.backgroundColor, Number(layer.opacity));
          if (withRipple) {
            const wave = b.appendChild(Object.assign(document.createElement('span'), { className: 'mat-ripple-element' }));
            fill = paint(getComputedStyle(wave).backgroundColor);
            wave.remove();
          }
          const [hi, lo] = [label, lum(fill)].sort((x, y) => y - x);
          return { ratio: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100, layer: Number(layer.opacity) };
        }, ripple);
      for (const danger of [false, true]) {
        await button.evaluate((b, on) => b.classList.toggle('danger', on), danger);
        await page.mouse.move(0, 0);
        await page.waitForTimeout(300);
        const rest = await ratio(false);
        await button.focus(); // Material shows the layer for a focus from code as for Tab
        await page.waitForTimeout(300);
        const focus = await ratio(false);
        await button.hover();
        await page.mouse.down();
        await page.waitForTimeout(300);
        const pressed = await ratio(true);
        await page.mouse.move(0, 0); // let go outside it: no click
        await page.mouse.up();
        await button.blur();
        console.log(`filled ${width} ${scheme}${danger ? ' danger' : ''}`, JSON.stringify({ rest, focus, pressed }));
        expect(focus.layer, 'the focus layer shows').toBeGreaterThan(0);
        for (const [state, r] of Object.entries({ rest, focus, pressed })) expect.soft(r.ratio, `${state}${danger ? ', danger' : ''}`).toBeGreaterThanOrEqual(4.5);
      }
    });
}
