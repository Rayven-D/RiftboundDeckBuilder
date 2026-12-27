/**
 * H-789 (Brief H-786 §3.8; SPEC-005 OWN-157, OWN-158; SPEC-006 DECK-146, DECK-147; SPEC-007 COLL-121…123; SPEC-004
 * CAT-080; SPEC-010 SYNC-150 v0.25; review R-03, R-11, R-20, R-21, R-27, R-32, R-53) in a real browser: jsdom has no
 * layout, so tile widths, the sticky search row, the menu / sheet, the band's one line and the tab label's ellipsis are
 * checked here on the Large test set (fixtures.ts, SPEC-013). Measured values are logged.
 * Set H789_SHOTS=<dir> to also save screenshots (prefix h789-).
 */
import { expect, test, type Page } from '@playwright/test';
import { standInPictures } from './card-pictures';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

const SHOTS = process.env['H789_SHOTS'];
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 375, height: 812 };
const SMALL = { width: 320, height: 700 };
const SCHEMES = ['dark', 'light'] as const;

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ extraDecks: 2 });
});

async function open(
  page: Page,
  path: string,
  size = DESKTOP,
  scheme: 'light' | 'dark' = 'dark',
  opts: { username?: string; signedOut?: boolean } = {},
): Promise<void> {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: scheme });
  await seedStorage(page, seed);
  if (opts.username || opts.signedOut) {
    await page.evaluate(
      ({ username, signedOut }) => {
        const key = 'rift.syncLog';
        if (signedOut) return localStorage.removeItem(key);
        const log = JSON.parse(localStorage.getItem(key)!);
        localStorage.setItem(key, JSON.stringify({ ...log, username }));
      },
      { username: opts.username ?? null, signedOut: !!opts.signedOut },
    );
  }
  await page.goto(path);
}

async function shot(page: Page, name: string, fullPage = false): Promise<void> {
  if (!SHOTS) return;
  // The blocked Firebase raises a "Couldn't sync" notice over the header; hide it for the picture only.
  await page.addStyleTag({ content: '.mat-mdc-snack-bar-container { visibility: hidden !important; }' });
  await page.screenshot({ path: `${SHOTS}/h789-${name}.png`, fullPage });
}

/**
 * Widths of the first `n` items matched by `sel`, how many share the first one's top (= columns), and the compact
 * tile's expected width: (grid width - 2 x 8 px gap) / 3. Desktop Chrome keeps a classic 15 px scrollbar, so the page
 * is 360 px wide at a 375 px window (104 px tiles); a phone's overlay scrollbar gives 343 px and 109 px tiles.
 */
const grid = (page: Page, sel: string, n = 6) =>
  page.evaluate(
    ({ sel, n }) => {
      const els = Array.from(document.querySelectorAll<HTMLElement>(sel)).slice(0, n);
      const rects = els.map((e) => e.getBoundingClientRect());
      return {
        widths: rects.map((r) => Math.round(r.width * 10) / 10),
        heights: rects.map((r) => Math.round(r.height)),
        across: rects.filter((r) => Math.abs(r.top - rects[0].top) < 2).length,
        // The grid's own width (the page's content box, or the editor sheet's), less two 8 px gaps, over 3.
        expected: Math.round(((els[0].closest('ul, .grid-row')!.clientWidth - 16) / 3) * 10) / 10,
      };
    },
    { sel, n },
  );

test('R-03 OWN-158 / SPEC-005 AC 82: Deck detail Card view is three compact tiles across on phones (about 109 px at 375, 91 px at 320); one tap target each; full face at 1440', async ({ page }) => {
  test.setTimeout(180_000);
  for (const [size, scheme] of [[PHONE, 'dark'], [PHONE, 'light'], [SMALL, 'dark']] as const) {
    await open(page, `/decks/${OPEN_DECK_ID}`, size, scheme);
    await expect(page.locator('#zone-main')).toBeVisible();
    const g = await grid(page, '#section-main ul.grid > li app-deck-card-tile button.tile');
    const face = await page.evaluate(() => {
      const t = document.querySelector<HTMLElement>('#section-main ul.grid app-deck-card-tile')!;
      const shown = (s: string) => {
        const e = t.querySelector<HTMLElement>(s);
        return e ? getComputedStyle(e).display !== 'none' : null;
      };
      return { name: shown('.name'), chip: shown('.compact-chip'), chipText: t.querySelector('.compact-chip')?.textContent?.trim() };
    });
    console.log(`OWN-158 ${size.width} ${scheme}`, JSON.stringify(g), JSON.stringify(face));
    expect(g.across).toBe(3);
    for (const w of g.widths) expect(Math.abs(w - g.expected)).toBeLessThanOrEqual(2);
    for (const h of g.heights) expect(h).toBeGreaterThanOrEqual(44);
    expect(face.name).toBe(false);
    expect(face.chip).toBe(true);
    expect(face.chipText).toMatch(/^\d+ of \d+$/);
    await page.locator('#zone-main').scrollIntoViewIfNeeded();
    await shot(page, `deck-detail-${size.width}-${scheme}`);
  }
  await open(page, `/decks/${OPEN_DECK_ID}`, DESKTOP);
  await expect(page.locator('#zone-main')).toBeVisible();
  const face = await page.evaluate(() => {
    const t = document.querySelector<HTMLElement>('#section-main ul.grid app-deck-card-tile')!;
    return { name: getComputedStyle(t.querySelector('.name')!).display, chip: getComputedStyle(t.querySelector('.compact-chip')!).display };
  });
  expect(face.name).not.toBe('none');
  expect(face.chip).toBe('none');
});

test('R-03 / R-20 / R-21 COLL-121, COLL-122, COLL-123, COLL-115 / SPEC-007 ACs 52, 53, 82: Collection on phones: three tiles across, the switcher heading row, first tile top, a pinned search row and no deck band (the deck stays in the accessible name)', async ({ page }) => {
  test.setTimeout(180_000);
  for (const [size, scheme] of [[PHONE, 'dark'], [PHONE, 'light'], [SMALL, 'dark']] as const) {
    await open(page, '/collection', size, scheme);
    await expect(page.locator('app-collection-tile').first()).toBeVisible();
    const g = await grid(page, 'app-collection-tile button.tile');
    const head = await page.evaluate(() => {
      const sw = document.querySelector<HTMLElement>('.place-switcher')!;
      const cs = getComputedStyle(sw);
      const row = document.querySelector('.page-title-row')!.getBoundingClientRect();
      const exp = document.querySelector('.page-title-row button[aria-label="Export CSV"]')!.getBoundingClientRect();
      return {
        name: sw.getAttribute('aria-label'),
        font: cs.fontFamily.split(',')[0].replace(/["']/g, ''),
        size: cs.fontSize,
        weight: cs.fontWeight,
        height: Math.round(sw.getBoundingClientRect().height),
        exportInRow: exp.top >= row.top - 1 && exp.bottom <= row.bottom + 1,
        firstTile: Math.round(document.querySelector('app-collection-tile')!.getBoundingClientRect().top),
        // SPEC-013 TEST-010: the seeded test data adds its banner above the list; a real collection has none.
        testBanner: (() => {
          const b = document.querySelector('.banner--test');
          return b ? Math.round(b.getBoundingClientRect().height + parseFloat(getComputedStyle(b).marginBottom)) : 0;
        })(),
        sideScroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    console.log(`COLL-121/123 ${size.width} ${scheme}`, JSON.stringify(g), JSON.stringify(head));
    expect(g.across).toBe(3);
    for (const w of g.widths) expect(Math.abs(w - g.expected)).toBeLessThanOrEqual(2);
    // Redesign B (round 1 headline type, kept through round 6): Archivo at weight 700, was 800.
    expect(head).toMatchObject({ name: 'Location: Master collection', font: 'Archivo Variable', size: '20px', weight: '700', exportInRow: true });
    // COLL-121 v0.42 (H-1421, bug 7): the name may wrap to a second line, so the switcher is 44 px or taller.
    expect(head.height).toBeGreaterThanOrEqual(44);
    expect(head.sideScroll).toBeLessThanOrEqual(0);
    // Brief target (SHOULD): first tile top <= 240 px at 375 x 812.
    if (size === PHONE) expect(head.firstTile - head.testBanner).toBeLessThanOrEqual(240);
    // COLL-115 v0.31 (H-1402) / ACs 52, 53, 82: no Collection tile draws a deck band; a deck-held tile keeps ", n in <deck>" in its accessible name.
    await expect(page.locator('app-collection-tile .band')).toHaveCount(0);
    const inDeck = await page.locator('app-collection-tile button.tile').evaluateAll((bs) => bs.filter((b) => /, \d+ in /.test(b.getAttribute('aria-label') ?? '')).length);
    console.log(`COLL-115 deck-held tiles without a band ${size.width}`, inDeck);
    expect(inDeck).toBeGreaterThan(0);
    await shot(page, `collection-${size.width}-${scheme}`);
    if (size === PHONE && scheme === 'dark') {
      await page.mouse.wheel(0, 2000);
      await page.waitForTimeout(600);
      const pinned = await page.evaluate(() => {
        const bar = document.querySelector('app-card-search')!.getBoundingClientRect();
        const header = document.querySelector('.site-header')!.getBoundingClientRect();
        return { scrollY: Math.round(scrollY), bar: Math.round(bar.top), header: Math.round(header.bottom) };
      });
      console.log('COLL-121 (c) pinned search row', JSON.stringify(pinned));
      expect(pinned.scrollY).toBeGreaterThan(1500);
      expect(Math.abs(pinned.bar - pinned.header)).toBeLessThanOrEqual(1);
      await shot(page, 'collection-375-dark-scrolled');
    }
  }
  // COLL-115 v0.31 / AC 82 at 1440 too: no deck band on a Collection tile.
  await open(page, '/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  await expect(page.locator('app-collection-tile .band')).toHaveCount(0);
  const cols = await grid(page, 'app-collection-tile button.tile', 12);
  console.log('COLL-123 1440', JSON.stringify(cols));
  expect(cols.across).toBeGreaterThan(3);
  await shot(page, 'collection-1440-dark');
});

test('R-11 OWN-157 / SPEC-005 AC 81: Decks 1440 has one Add deck button with a two-item menu and no floating button; 375 has the Add deck FAB and its sheet (New deck first); focus returns to Add deck', async ({ page }) => {
  test.setTimeout(180_000);
  for (const scheme of SCHEMES) {
    await open(page, '/decks', DESKTOP, scheme);
    await expect(page.locator('a.deck-tile').first()).toBeVisible();
    await expect(page.locator('app-page-fab')).toHaveCount(0);
    const add = page.getByRole('button', { name: 'Add deck' });
    await expect(add).toHaveCount(1);
    await expect(add).toHaveAttribute('aria-haspopup', 'menu');
    await add.click();
    const items = page.getByRole('menuitem');
    await expect(items).toHaveText(['New deck', 'Import deck']);
    // The panel scales in; poll until it has settled.
    await expect
      .poll(async () => Math.min(...(await items.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height))))))
      .toBeGreaterThanOrEqual(48);
    await shot(page, `decks-1440-${scheme}-menu`);
    await page.getByRole('menuitem', { name: 'Import deck' }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Import deck' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(add).toBeFocused();
  }
  for (const scheme of SCHEMES) {
    await open(page, '/decks', PHONE, scheme);
    await expect(page.locator('a.deck-tile').first()).toBeVisible();
    await expect(page.locator('button.add-deck')).toHaveCount(0);
    const fab = page.locator('app-page-fab button');
    await expect(fab).toHaveAccessibleName('Add deck');
    await expect(fab).toHaveAttribute('aria-haspopup', 'dialog');
    await fab.click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByRole('heading', { name: 'Add deck' })).toBeVisible();
    const rows = sheet.locator('button.option');
    await expect(rows.locator('.option-label')).toHaveText(['New deck', 'Import deck']);
    await expect
      .poll(async () => Math.min(...(await rows.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height))))))
      .toBeGreaterThanOrEqual(44);
    await page.waitForTimeout(400);
    await shot(page, `decks-375-${scheme}-sheet`);
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await expect(fab).toBeFocused();
    await shot(page, `decks-375-${scheme}`);
  }
  // New deck from the sheet.
  await page.locator('app-page-fab button').click();
  await page.getByRole('dialog').locator('button.option[data-choice="new"]').click();
  await expect(page).toHaveURL(/\/decks\/new$/);
});

test('R-53 / R-03 DECK-146, DECK-147 / SPEC-006 ACs 63, 65: editor results in full colour with an "In deck" badge apart from ×n; three compact tiles with a 44 px Add on phones', async ({ page }) => {
  test.setTimeout(180_000);
  const deck = seed.decks.find((d) => d.id === OPEN_DECK_ID)!;
  const inDeck = deck.main[0];
  const inDeckName = inDeck.name;
  const inDeckResult = `li[data-result="${inDeck.cardKey}"]`;
  for (const scheme of SCHEMES) {
    await open(page, `/decks/${OPEN_DECK_ID}/edit`, DESKTOP, scheme);
    const search = page.locator('app-editor-search input[type="search"]');
    await expect(search).toBeVisible();
    await search.fill(inDeckName);
    const result = page.locator(`app-editor-search ${inDeckResult}`);
    await expect(result.locator('.in-deck')).toHaveText('In deck');
    await expect(result.locator('.art .badge')).toHaveText(/^×\d+$/);
    const m = await result.evaluate((li) => {
      const art = li.querySelector('.art')!.getBoundingClientRect();
      const b = li.querySelector('.in-deck')!.getBoundingClientRect();
      const filters = Array.from(li.querySelectorAll<HTMLElement>('app-card-art *'))
        .filter((e) => getComputedStyle(e).display !== 'none')
        .map((e) => getComputedStyle(e).filter)
        .filter((f) => f !== 'none');
      const dimmedShown = Array.from(li.querySelectorAll<HTMLElement>('app-card-art .dimmed')).some((e) => getComputedStyle(e).display !== 'none');
      return { left: Math.round(b.left - art.left), bottom: Math.round(art.bottom - b.bottom), height: Math.round(b.height), filters, dimmedShown, name: li.querySelector('button.body')!.getAttribute('aria-label') };
    });
    console.log(`DECK-146 1440 ${scheme}`, JSON.stringify(m));
    expect(m).toMatchObject({ left: 4, bottom: 4, height: 20, filters: [], dimmedShown: false });
    expect(m.name).toMatch(/, in deck$/);
    // No result art is darker than its neighbours: no filter and no dimmed layer on any result.
    await search.fill('');
    await expect(page.locator('app-editor-search li[data-result]').first()).toBeVisible();
    const dark = await page.locator('app-editor-search li[data-result] app-card-art').evaluateAll((els) =>
      els.filter((e) => Array.from(e.querySelectorAll<HTMLElement>('.dimmed')).some((d) => getComputedStyle(d).display !== 'none')).length,
    );
    expect(dark).toBe(0);
    await shot(page, `editor-1440-${scheme}`);
  }
  for (const [size, scheme] of [[PHONE, 'dark'], [PHONE, 'light'], [SMALL, 'dark']] as const) {
    await open(page, `/decks/${OPEN_DECK_ID}/edit`, size, scheme);
    await page.getByRole('button', { name: 'Add cards' }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.locator('li[data-result]').first()).toBeVisible();
    const g = await grid(page, 'app-editor-search li[data-result]');
    const add = await page.locator('app-editor-search li[data-result] button.add').first().evaluate((b) => {
      const r = b.getBoundingClientRect();
      const art = b.closest('li')!.querySelector('button.body')!.getBoundingClientRect();
      return { height: Math.round(r.height), width: Math.round(r.width), below: r.top >= art.bottom - 0.5, label: b.getAttribute('aria-label'), text: (b as HTMLElement).innerText.trim() };
    });
    const hidden = await page.locator('app-editor-search li[data-result]').first().evaluate((li) => ({
      name: getComputedStyle(li.querySelector('.name')!).display,
      own: getComputedStyle(li.querySelector('.own')!).display,
    }));
    console.log(`DECK-147 ${size.width} ${scheme}`, JSON.stringify(g), JSON.stringify(add), JSON.stringify(hidden));
    expect(g.across).toBe(3);
    for (const w of g.widths) expect(Math.abs(w - g.expected)).toBeLessThanOrEqual(2);
    expect(add.height).toBe(44);
    expect(add.below).toBe(true);
    expect(add.text).toBe('');
    expect(add.label).toMatch(/^Add .+ to /);
    expect(hidden).toEqual({ name: 'none', own: 'none' });
    await sheet.locator('input[type="search"]').fill(inDeckName);
    await expect(sheet.locator(`${inDeckResult} .in-deck`)).toBeVisible();
    await page.waitForTimeout(300);
    await shot(page, `editor-${size.width}-${scheme}-sheet`);
  }
});

test('R-27 CAT-080 / H-1420 H10 H11: Tournaments shows the real Top 8 panel (labelled Real results) with no lede or line above it, signed in and out, with no tab stop inside', async ({ page }) => {
  test.setTimeout(180_000);
  for (const signedOut of [false, true]) {
    for (const [size, scheme] of [[DESKTOP, 'dark'], [DESKTOP, 'light'], [PHONE, 'dark'], [PHONE, 'light']] as const) {
      await open(page, '/tournaments', size, scheme, { signedOut });
      await expect(page.getByText('Winning decks will appear here.')).toHaveCount(0);
      const figure = page.locator('main figure.panel');
      await expect(figure.locator('.panel-caption')).toHaveText('Rift Builder / Tournaments, Real results');
      await expect(figure.locator('.panel-body')).toHaveAttribute('inert', '');
      const w = await figure.evaluate((f) => Math.round(f.getBoundingClientRect().width));
      expect(w).toBeLessThanOrEqual(736);
      await expect(page.locator('main app-empty-state')).toHaveCount(0);
      // Tab from the h1: focus never lands inside the panel. (No click: the "Couldn't sync" notice of the blocked
      // Firebase can sit over the h1.)
      await page.locator('main h1').evaluate((h) => {
        h.setAttribute('tabindex', '-1');
        h.focus();
      });
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => !!document.activeElement?.closest('figure.panel'))).toBe(false);
      }
      await shot(page, `tournaments-${size.width}-${scheme}${signedOut ? '-signed-out' : ''}`);
    }
  }
});

test('R-32 SYNC-150 (g) v0.25 / SPEC-010 AC 100: the phone account tab shows the username under a 28 px avatar, on the other labels\' baseline, ellipsized at 320', async ({ page }) => {
  test.setTimeout(180_000);
  for (const [size, scheme, username] of [
    [PHONE, 'dark', 'Rayven'],
    [PHONE, 'light', 'Rayven'],
    [SMALL, 'dark', 'RJ Testing Long Name'],
    [PHONE, 'dark', undefined],
  ] as const) {
    await open(page, '/decks', size, scheme, username ? { username } : {});
    const tab = page.locator('.tab-account button.account-tab');
    await expect(tab).toBeVisible();
    const m = await page.evaluate(() => {
      const tab = document.querySelector<HTMLElement>('.tab-account button.account-tab')!;
      const label = tab.querySelector<HTMLElement>('.tab-label')!;
      const other = document.querySelector<HTMLElement>('.tab-bar a .tab-label')!;
      const avatar = tab.querySelector<HTMLElement>('.avatar--tab')!.getBoundingClientRect();
      const ls = getComputedStyle(label);
      const os = getComputedStyle(other);
      // The text's own box, not the label's: that one has room below for the tail of a "g" (H-1893).
      const textBottom = (e: Element) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        return r.getBoundingClientRect().bottom;
      };
      return {
        aria: tab.getAttribute('aria-label'),
        label: label.textContent!.trim(),
        avatar: [Math.round(avatar.width), Math.round(avatar.height)],
        baseline: Math.round(textBottom(label) - textBottom(other)),
        style: [ls.fontSize, ls.fontWeight] .join(' ') === [os.fontSize, os.fontWeight].join(' '),
        overflow: ls.textOverflow,
        cut: label.scrollWidth > label.clientWidth,
      };
    });
    console.log(`SYNC-150 ${size.width} ${scheme} ${username ?? '(none)'}`, JSON.stringify(m));
    expect(m.aria).toBe(username ? `Account: ${username}` : 'Account');
    expect(m.label).toBe(username ?? 'Account');
    expect(m.avatar).toEqual([28, 28]);
    expect(Math.abs(m.baseline)).toBeLessThanOrEqual(1);
    expect(m.style).toBe(true);
    expect(m.overflow).toBe('ellipsis');
    if (size === SMALL) expect(m.cut).toBe(true);
    await shot(page, `tabbar-${size.width}-${scheme}${username ? '' : '-no-username'}`);
  }
});
