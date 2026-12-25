/**
 * H-1200 (RJ 2026-12-09: "slightly bigger", then "Move it to the bottom right"; SPEC-007 COLL-125 / AC 73, SPEC-005 OWN-040 / OWN-158 /
 * AC 91, SPEC-006 DECK-125 / DECK-146 / DECK-147 / AC 68): the `×N` copy-count badge on every host, measured in a real
 * browser (jsdom has no layout) on the REAL card snapshot (`real-cards.ts`), so portrait and battlefield art both show.
 * Measured values are logged. Sizes are COLL-125's *default, proposed* numbers.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { blockFirebase, seedStorage } from './fixtures';
import { buildRealSeed } from './real-cards';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 375, height: 812 };
/** A window whose three-across tiles are about 96 px wide (Desktop Chrome keeps a 15 px scrollbar). */
const NARROW = { width: 351, height: 760 };

let seed: Awaited<ReturnType<typeof buildRealSeed>>;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

async function open(page: Page, path: string, size = DESKTOP, scheme: 'dark' | 'light' = 'dark'): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: scheme });
  await seedStorage(page, seed);
  await page.goto(path);
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
interface Measure {
  art: Box;
  badge: Box & { text: string; fontSize: string; fontWeight: string; transform: string; contrast: number; border: string; fill: string };
  /** Other overlays on the art (band, chip, pill, ban label, select check, hidden dot), by name. */
  overlays: Record<string, Box>;
}

/** The badge, the art box and the tile's other overlays, relative to the art's bottom-left corner (y up). */
function measure(tile: Locator, artSel: string, overlaySels: Record<string, string>): Promise<Measure> {
  return tile.evaluate(
    (el, { artSel, overlaySels }) => {
      const art = el.querySelector(artSel)!.getBoundingClientRect();
      const rel = (r: DOMRect): Box => ({
        left: Math.round((r.left - art.left) * 10) / 10,
        right: Math.round((r.right - art.left) * 10) / 10,
        top: Math.round((art.bottom - r.top) * 10) / 10,
        bottom: Math.round((art.bottom - r.bottom) * 10) / 10,
      });
      const b = el.querySelector<HTMLElement>('app-count-badge .badge')!;
      const cs = getComputedStyle(b);
      const rgb = (c: string) => c.match(/[\d.]+/g)!.slice(0, 3).map(Number);
      const lum = (c: string) => {
        const [r, g, bl] = rgb(c).map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
      };
      const fill = getComputedStyle(b, '::before').backgroundColor; // the green; the badge's own white is the edge (H-1843)
      const [l1, l2] = [lum(cs.color), lum(fill)].sort((x, y) => y - x);
      const overlays: Record<string, Box> = {};
      for (const [name, sel] of Object.entries(overlaySels)) {
        const o = el.querySelector<HTMLElement>(sel);
        if (o && getComputedStyle(o).display !== 'none' && o.getBoundingClientRect().height > 0) overlays[name] = rel(o.getBoundingClientRect());
      }
      return {
        art: rel(art),
        badge: {
          ...rel(b.getBoundingClientRect()),
          text: b.textContent!.trim(),
          fontSize: cs.fontSize,
          fontWeight: cs.fontWeight,
          transform: cs.transform,
          contrast: Math.round(((l1 + 0.05) / (l2 + 0.05)) * 10) / 10,
          border: cs.borderTopColor,
          fill,
        },
        overlays,
      };
    },
    { artSel, overlaySels },
  );
}

const intersects = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.bottom < b.top && b.bottom < a.top;

/** COLL-125 (a)–(d): right edge 4 px in from the art's (±1 px), inside the art, in its lower half, the size, 4 px above `lift`, no overlap. */
function expectPlaced(m: Measure, opts: { height: number; lift: number }, label: string): void {
  console.log(label, JSON.stringify(m));
  const width = m.art.right - m.art.left;
  const artHeight = m.art.top - m.art.bottom;
  expect(Math.abs(width - m.badge.right - 4), `${label}: right edge 4 px in`).toBeLessThanOrEqual(1);
  expect(Math.round(m.badge.top - m.badge.bottom), `${label}: height`).toBe(opts.height);
  expect(m.badge.right - m.badge.left, `${label}: min width`).toBeGreaterThanOrEqual(36 - 0.5);
  expect(Math.abs(m.badge.bottom - (opts.lift + 4)), `${label}: bottom offset`).toBeLessThanOrEqual(0.6);
  expect(m.badge.left, `${label}: inside the art (left)`).toBeGreaterThanOrEqual(0);
  expect(m.badge.right, `${label}: inside the art (right)`).toBeLessThanOrEqual(width);
  expect(m.badge.top, `${label}: not in the art's top half`).toBeLessThan(artHeight / 2);
  expect(m.badge.fontSize).toBe('14px');
  expect(m.badge.fontWeight).toBe('700');
  for (const [name, o] of Object.entries(m.overlays)) expect(intersects(m.badge, o), `${label}: badge vs ${name}`).toBe(false);
}

test('COLL-125 / COLL-016 / COLL-123 / COLL-115 / SPEC-007 AC 73, AC 82: Collection ×N at the bottom right, 24 px (26 px on phones), 4 px above the art (no deck band on Collection tiles, also on deck-held printings), on portrait and battlefield art, clear of every overlay', async ({ page }) => {
  test.setTimeout(180_000);
  const overlays = { band: '.band', check: '.check', hidden: '.hidden-dot' };
  for (const [size, height] of [[DESKTOP, 24], [PHONE, 26], [NARROW, 26]] as const) {
    await open(page, '/collection', size);
    await expect(page.locator('app-collection-tile').first()).toBeVisible();
    const tiles = page.locator('app-collection-tile');
    let plain = 0;
    let inDecks = 0;
    let landscape = 0;
    let single = 0;
    // The grid is virtual: measure the rendered tiles, scroll a screen, repeat until the end (each entry once).
    const seen = new Set<string>();
    for (let pass = 0; pass < 40; pass++) {
      const ids = await tiles.locator('button.tile').evaluateAll((bs) => bs.map((b) => b.getAttribute('data-entry')!));
      for (const id of ids) {
        if (seen.has(id)) continue;
        seen.add(id);
        const t = page.locator('app-collection-tile', { has: page.locator(`button[data-entry="${id}"]`) });
        if ((await t.locator('app-count-badge .badge').count()) === 0) {
          // COLL-016: no badge at 1 copy.
          const label = (await t.locator('button.tile').getAttribute('aria-label')) ?? '';
          if (/, 1 copy(,|$)/.test(label)) single++;
          continue;
        }
        const m = await measure(t, '.frame', overlays);
        const isLandscape = (await t.locator('.art--landscape').count()) > 0;
        // COLL-115 v0.31 (H-1402) / AC 82: a Collection tile draws no deck band, so the badge is always 4 px above the art.
        expect(m.overlays['band'], `collection ${size.width} ${id}: no deck band`).toBeUndefined();
        expectPlaced(m, { height, lift: 0 }, `collection ${size.width} ${id}${isLandscape ? ' landscape' : ''}`);
        expect(m.badge.text).toMatch(/^×\d+$/);
        // AC 82: a printing that decks hold keeps ", n in <deck>" in its accessible name, with nothing drawn.
        const name = (await t.locator('button.tile').getAttribute('aria-label')) ?? '';
        if (/, \d+ in /.test(name)) inDecks++;
        else plain++;
        if (isLandscape) landscape++;
      }
      const atEnd = await page.evaluate(() => innerHeight + scrollY >= document.documentElement.scrollHeight - 2);
      if (atEnd) break;
      await page.evaluate(() => scrollBy(0, innerHeight * 0.8));
      await page.waitForTimeout(250);
    }
    console.log(`collection ${size.width}: ${plain} plain, ${inDecks} held by decks (no band), ${landscape} landscape, ${single} single-copy tiles`);
    expect(plain).toBeGreaterThan(0);
    expect(inDecks).toBeGreaterThan(0);
    expect(single).toBeGreaterThan(0);
    expect(landscape).toBeGreaterThan(0);
    if (size === NARROW) {
      const w = await tiles.first().evaluate((e) => e.querySelector('.frame')!.getBoundingClientRect().width);
      console.log(`collection narrow tile width ${w}`);
      expect(w).toBeGreaterThanOrEqual(90);
      expect(w).toBeLessThanOrEqual(100);
    }
  }
});

test('COLL-125 (d) / SPEC-007 AC 73: the badge text measures at least 4.5:1 on its opaque fill in the dark and light themes', async ({ page }) => {
  for (const scheme of ['dark', 'light'] as const) {
    await open(page, '/collection', DESKTOP, scheme);
    const t = page.locator('app-collection-tile', { has: page.locator('app-count-badge .badge') }).first();
    await expect(t).toBeVisible();
    const m = await measure(t, '.frame', {});
    console.log(`contrast ${scheme}`, m.badge.contrast, m.badge.fill);
    expect(m.badge.contrast).toBeGreaterThanOrEqual(4.5);
    expect(m.badge.fill).toBe('rgb(11, 131, 107)');
  }
});

test('COLL-125 (c) / SPEC-007 AC 73 (H-1843): on a 96 px wide card the tag holds its figures up to ×999, at 100 % and 200 % text, and never touches the variant ribbon', async ({ page }) => {
  for (const [size, zoom] of [[DESKTOP, 100], [DESKTOP, 200], [PHONE, 100], [PHONE, 200]] as const) {
    await open(page, '/styleguide', size);
    await page.addStyleTag({ content: `html { font-size: ${zoom}% !important; } .collection-preview .frame { width: 96px !important; }` });
    await expect(page.locator('.collection-preview .frame app-count-badge .badge').first()).toBeVisible();
    const seen = await page.locator('.collection-preview .frame:has(app-count-badge .badge)').evaluateAll((els) =>
      els.map((el) => {
        const badge = el.querySelector('app-count-badge .badge')!;
        const [art, b] = [el.getBoundingClientRect(), badge.getBoundingClientRect()];
        const range = document.createRange();
        range.selectNodeContents(badge);
        const t = range.getBoundingClientRect();
        const ribbon = el.querySelector('.ribbon')?.getBoundingClientRect();
        return { text: badge.textContent!.trim(), left: b.left - art.left, height: b.height, sides: [t.left - b.left, b.right - t.right], room: b.height - t.height, ribbonGap: ribbon ? b.top - ribbon.bottom : null };
      }),
    );
    console.log(`tag ${size.width} ${zoom} %`, JSON.stringify(seen));
    expect(seen.map((s) => s.text)).toEqual(expect.arrayContaining(['×2', '×12', '×999']));
    expect(seen.some((s) => s.ribbonGap !== null)).toBe(true);
    for (const s of seen) {
      expect(s.left, s.text).toBeGreaterThanOrEqual(3.5); // 4 px clear, as at the right
      expect(s.height).toBeCloseTo(((size === PHONE ? 26 : 24) * zoom) / 100, 0);
      expect(Math.min(...s.sides), `${s.text}: figures clear of the slanted ends`).toBeGreaterThanOrEqual(7);
      expect(s.room, `${s.text}: figures not taller than the tag`).toBeGreaterThanOrEqual(0);
      if (s.ribbonGap !== null) expect(s.ribbonGap).toBeCloseTo(4, 0);
    }
  }
});

test('COLL-125 (d) (H-1843): in forced colors the tag is a plain box with a border, and the number shows', async ({ page }) => {
  await open(page, '/styleguide', DESKTOP);
  await page.emulateMedia({ forcedColors: 'active' });
  const badge = page.locator('.collection-preview .frame app-count-badge .badge').first();
  await expect(badge).toBeVisible();
  const s = await badge.evaluate((e) => {
    const c = getComputedStyle(e);
    return { clip: c.clipPath, border: c.borderTopWidth, before: getComputedStyle(e, '::before').display, differs: c.color !== c.backgroundColor };
  });
  expect(s).toEqual({ clip: 'none', border: '1px', before: 'none', differs: true });
});

test('COLL-125 (b) / SPEC-007 AC 73: on the styleguide sample tiles the badge stacks 4 px above the older two-line lock band, whatever its height', async ({ page }) => {
  await open(page, '/styleguide', DESKTOP);
  const tiles = page.locator('[aria-label="Sample tiles"] app-collection-tile', { has: page.locator('.band') });
  await expect(tiles.first()).toBeVisible();
  let checked = 0;
  for (let i = 0; i < (await tiles.count()); i++) {
    const t = tiles.nth(i);
    if ((await t.locator('app-count-badge .badge').count()) === 0) continue;
    const m = await measure(t, '.frame', { band: '.band' });
    expectPlaced(m, { height: 24, lift: m.overlays['band'].top }, `styleguide #${i}`);
    checked++;
  }
  expect(checked).toBeGreaterThan(0);
});

test('OWN-040 / OWN-158 / SPEC-005 AC 91: Deck detail ×N at the bottom right, 28 px up over the compact chip on phones (chip unmoved, ban label clear), 4 px up at 1440 with nothing at the top right', async ({ page }) => {
  test.setTimeout(180_000);
  const deck = seed.decks.find((d) => d.name === 'Draven Midrange')!;
  const overlays = { chip: '.compact-chip', ban: '.compact-ban' };
  for (const [size, height, lift] of [[DESKTOP, 24, 0], [PHONE, 26, 24], [NARROW, 26, 24]] as const) {
    await open(page, `/decks/${deck.id}`, size);
    await expect(page.locator('#section-main app-deck-card-tile').first()).toBeVisible();
    const tiles = page.locator('#section-main app-deck-card-tile');
    for (let i = 0; i < (await tiles.count()); i++) {
      const t = tiles.nth(i);
      await t.scrollIntoViewIfNeeded();
      const m = await measure(t, '.frame', overlays);
      expectPlaced(m, { height, lift }, `deck detail ${size.width} #${i}`);
      if (lift) {
        // OWN-158 (b): the chip stays bottom-left, 20 px, 4 px in: y 4 to 24; the badge 4 px above it.
        const chip = m.overlays['chip'];
        expect(chip).toMatchObject({ left: 4, bottom: 4, top: 24 });
      } else {
        expect(m.overlays['chip']).toBeUndefined();
      }
    }
  }
});

test('DECK-125 / DECK-146 / DECK-147 / SPEC-006 AC 68: editor results show ×n from 1 copy at the bottom right, 28 px up over the "In deck" pill (pill unmoved), inside the art above Add, and the bump plays in place inside the art', async ({ page }) => {
  test.setTimeout(180_000);
  const deck = seed.decks.find((d) => d.name === 'Draven Midrange')!;
  const card = deck.main[0];
  const overlays = { pill: '.in-deck' };
  for (const [size, height] of [[DESKTOP, 24], [PHONE, 26], [NARROW, 26]] as const) {
    await open(page, `/decks/${deck.id}/edit`, size);
    let scope: Locator = page.locator('app-editor-search');
    if (size.width < 640) {
      await page.getByRole('button', { name: 'Add cards' }).click();
      scope = page.getByRole('dialog');
    }
    await scope.locator('input[type="search"]').fill(card.name);
    const result = scope.locator(`li[data-result="${card.cardKey}"]`);
    await expect(result.locator('.in-deck')).toBeVisible();
    const m = await measure(result, '.art', overlays);
    expectPlaced(m, { height, lift: 24 }, `editor ${size.width}`);
    expect(m.overlays['pill']).toMatchObject({ left: 4, bottom: 4, top: 24 });
    expect(m.badge.text).toBe(`×${card.qty}`);
    // DECK-147: the Add button lies wholly under the art, so the badge (inside the art) never touches it.
    const add = await result.locator('button.add').evaluate((b) => b.getBoundingClientRect().top);
    const art = await result.locator('span.art').evaluate((a) => a.getBoundingClientRect().bottom);
    expect(add).toBeGreaterThanOrEqual(art - 0.5);
    if (size !== DESKTOP) continue;
    // AC 68: a press on Add bumps the count; sample the badge every frame while the scale runs.
    const samples = result.evaluate(
      (li) =>
        new Promise<{ maxOff: number; maxScale: number; minInset: number; text: string }>((done) => {
          const art = li.querySelector('.art')!;
          let maxOff = 0;
          let minInset = Infinity;
          let maxScale = 1;
          const start = performance.now();
          const tick = () => {
            const b = li.querySelector('app-count-badge .badge');
            if (b) {
              const a = art.getBoundingClientRect();
              const r = b.getBoundingClientRect();
              // The scale grows from the centre: the centre stays put and the right edge stays inside the art.
              maxOff = Math.max(maxOff, Math.abs((r.left + r.right) / 2 - (a.right - 4 - (b as HTMLElement).offsetWidth / 2)));
              minInset = Math.min(minInset, a.right - r.right);
              maxScale = Math.max(maxScale, r.height / (b as HTMLElement).offsetHeight);
            }
            if (performance.now() - start < 600) requestAnimationFrame(tick);
            else done({ maxOff, maxScale, minInset, text: b?.textContent?.trim() ?? '' });
          };
          requestAnimationFrame(tick);
        }),
    );
    await result.locator('button.add').click();
    const s = await samples;
    console.log('editor bump', JSON.stringify(s));
    expect(s.text).toBe(`×${card.qty + 1}`);
    expect(s.maxScale).toBeGreaterThan(1.05);
    expect(s.maxOff).toBeLessThanOrEqual(1);
    expect(s.minInset).toBeGreaterThan(0);
    // AC 68: a card at 0 in the draft shows no pill and no badge; at 1 the pill and ×1 show together (28 px up).
    const inDeck = new Set([...deck.main, ...deck.sideboard, ...deck.battlefields, ...deck.runes].map((c) => c.cardKey));
    const other = Object.values(seed.catalog.cards).find((c) => c.category === 'unit' && !inDeck.has(c.cardKey))!;
    const search = page.locator('app-editor-search input[type="search"]');
    await search.fill(other.name);
    const fresh = page.locator(`app-editor-search li[data-result="${other.cardKey}"]`);
    await expect(fresh).toBeVisible();
    await expect(fresh.locator('.in-deck')).toHaveCount(0);
    await expect(fresh.locator('app-count-badge .badge')).toHaveCount(0);
    await fresh.locator('button.add').click();
    await expect(fresh.locator('app-count-badge .badge')).toHaveText('×1');
    await page.waitForTimeout(400);
    expectPlaced(await measure(fresh, '.art', overlays), { height, lift: 24 }, 'editor 1440 ×1');
  }
});
