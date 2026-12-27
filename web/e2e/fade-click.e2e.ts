/**
 * H-814: SPEC-005 OWN-162, AC 87 to 89. A click during the Card / List, theme and Decks-list fades ends the fade and
 * reaches the control under it only when that control is the same node in the same place before and after the change
 * ("same control, same place"); otherwise nothing is activated. At 1440 x 900 the click is a mouse click, at 375 x 812
 * a tap (touch emulation).
 *
 * Per the ACs' header: each test waits until <html> has the fade's class and `document.getAnimations()` is not empty,
 * and clicks then; a test-only style stretches the view-transition animations to 3 s so the click is inside the fade
 * every run, and "the fade ends" is then the class going within 600 ms. Every click is also recorded where it arrives
 * (capture phase): it must have reached <html> while the class was on, i.e. it really fell inside the fade.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { OPEN_DECK_ID, blockFirebase, buildSeed, pressPauseOver, seedStorage, dismissNotice, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

interface ClickRec {
  root: boolean;
  cls: string[];
}

test.beforeEach(async ({ context }) => {
  await blockFirebase(context);
  await context.addInitScript(() => {
    const w = window as unknown as { __clicks: ClickRec[] };
    w.__clicks = [];
    addEventListener(
      'click',
      (e) => w.__clicks.push({ root: e.target === document.documentElement, cls: [...document.documentElement.classList] }),
      { capture: true },
    );
  });
});

const FADES = ['vt-view-swap', 'vt-theme', 'vt-list', 'vt-list-fade'];
const STRETCH =
  '::view-transition-group(*), ::view-transition-image-pair(*), ::view-transition-old(*), ::view-transition-new(*) ' +
  '{ animation-duration: 3s !important; }';

const VIEWPORTS = [
  { name: '1440', viewport: { width: 1440, height: 900 }, touch: false },
  { name: '375', viewport: { width: 375, height: 812 }, touch: true },
];

interface Pt {
  x: number;
  y: number;
}
const centre = (b: { x: number; y: number; width: number; height: number }): Pt => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** A mouse click at 1440, a tap at 375. */
async function hit(page: Page, touch: boolean, p: Pt): Promise<void> {
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

/** Presses `el` where it is now (Playwright's own click would scroll a sticky element first). */
async function press(page: Page, touch: boolean, el: Locator): Promise<void> {
  await hit(page, touch, centre((await el.boundingBox())!));
}

const fadeOn = (page: Page) =>
  page.evaluate((f) => f.find((c) => document.documentElement.classList.contains(c)) ?? null, FADES);

/**
 * Waits for the fade (its class on <html> and animations running) and clears the click record. Fails if none runs.
 * H-1008: the running animations must include the view transition's own (a `::view-transition-*` pseudo-element):
 * a pressed button's transitions also make `getAnimations()` non-empty, before the fade's DOM update has run, and a
 * click then came before the change (nothing recorded yet, so nothing landed).
 */
async function waitFade(page: Page, cls: string | string[]): Promise<void> {
  await page.waitForFunction(
    (names) =>
      names.some((c) => document.documentElement.classList.contains(c)) &&
      document
        .getAnimations()
        .some((a) => (a.effect as KeyframeEffect | null)?.pseudoElement?.startsWith('::view-transition') ?? false),
    [cls].flat(),
    { timeout: 5_000 },
  );
  await page.evaluate(() => ((window as unknown as { __clicks: ClickRec[] }).__clicks = []));
}

/** The click arrived on <html> during the fade, and the fade then ended at once (it would run 3 s on its own). */
async function expectClickEndedFade(page: Page): Promise<void> {
  const [first] = await page.evaluate(() => (window as unknown as { __clicks: ClickRec[] }).__clicks);
  expect(first, 'a click was recorded').toBeTruthy();
  expect(first.root, 'the click arrived on <html> (the fade covered the page)').toBe(true);
  expect(first.cls.some((c) => FADES.includes(c)), 'clicked mid-fade').toBe(true);
  await expect.poll(() => fadeOn(page), { timeout: 600 }).toBeNull();
}

async function settle(page: Page): Promise<void> {
  await expect.poll(() => fadeOn(page), { timeout: 5_000 }).toBeNull();
  await page.waitForTimeout(300);
}

const activeId = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null;
    return a ? `${a.tagName}#${a.id}.${a.className}:${a.getAttribute('aria-label') ?? a.textContent?.trim().slice(0, 20)}` : null;
  });

// ---------------------------------------------------------------------------------------------------------------- AC 87

async function openDeck(page: Page, touch: boolean): Promise<void> {
  await seedStorage(page, seed);
  await page.goto(`/decks/${OPEN_DECK_ID}`);
  await expect(page.locator('[data-card]').first()).toBeVisible();
  await page.waitForTimeout(400);
  await dismissNotice(page);
  await page.addStyleTag({ content: STRETCH });
  const card = page.locator('.view-toggle button', { hasText: 'Card view' });
  if ((await card.getAttribute('aria-pressed')) !== 'true') {
    await press(page, touch, card);
    await settle(page);
  }
}

const toggle = (page: Page, label: string) => page.locator('.view-toggle button', { hasText: label });

/** Redesign B rounds 4 and 6 (RB-05, the theme toggle at the foot of the sidebar): one toggle sits in the sidebar
 * footer and one in the phone header, both in the DOM and one hidden per width, so the visible one is pressed. */
const themeToggle = (page: Page) => page.locator('.theme-toggle:visible');
const toTop = async (page: Page) => {
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(200);
};

/** The card tiles or rows with their centre on screen below the sticky bars, in page order: points across the middle
 * of each (its centre first) and its card id. */
const cardsOnScreen = (page: Page) =>
  page.evaluate(() => {
    const below = document.querySelector('.deck-bar')!.getBoundingClientRect().bottom;
    return [...document.querySelectorAll<HTMLElement>('[data-card]')]
      .map((el) => ({ r: el.getBoundingClientRect(), id: el.dataset['card']! }))
      .filter(({ r }) => r.top + r.height / 2 > below + 4 && r.top + r.height / 2 < innerHeight - 4 && r.width > 0)
      // Redesign B round 7 (round 6 RB-13 put the guest banner below the deck header, and the 240 px sidebar narrows the
      // grid): at 1440 only the Legend tile is on the first screen and its middle row falls on the gap above the next
      // heading in List view, so points higher and lower on the tile are tried too (the middle row first, as before).
      .flatMap(({ r, id }) =>
        [0.5, 0.2, 0.8].flatMap((fy) =>
          [0.5, 0.15, 0.3, 0.7, 0.85].map((f) => ({ x: r.left + r.width * f, y: r.top + r.height * fy, id })),
        ),
      )
      .filter((p) => p.y > below + 4 && p.y < innerHeight - 4);
  });

/** The card id of the tile or row at `p`, or null. */
const cardAt = (page: Page, p: Pt) =>
  page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-card]')?.dataset['card'] ?? null, p);

const selectedCard = (page: Page) => page.locator('[data-card][aria-current="true"]').first().getAttribute('data-card');

for (const vp of VIEWPORTS) {
  test.describe(`AC 87 (${vp.name})`, () => {
    test.use({ viewport: vp.viewport, hasTouch: vp.touch });

    test(`SPEC-005 OWN-162 AC 87 (${vp.name}): a section bar click during the Card / List fade ends it and lands, both ways`, async ({ page }) => {
      await openDeck(page, vp.touch);
      for (const label of ['List view', 'Card view']) {
        await toTop(page);
        const link = page.locator('.section-nav a[data-zone="main"]');
        const at = centre((await link.boundingBox())!);
        await press(page, vp.touch, toggle(page, label));
        await waitFade(page, 'vt-view-swap');
        await hit(page, vp.touch, at);
        await expectClickEndedFade(page);
        await expect(link).toHaveAttribute('aria-current', 'location');
        await expect(page.locator('#zone-main')).toBeFocused();
        await page.waitForTimeout(1200);
        await expect(toggle(page, label)).toHaveAttribute('aria-pressed', 'true');
      }
    });

    test(`SPEC-005 OWN-162 AC 87 (${vp.name}): More ⋮ during the Card / List fade opens its menu (same node, same place)`, async ({ page }) => {
      await openDeck(page, vp.touch);
      await toTop(page);
      const more = page.locator('button.more[aria-label="More actions"]');
      const at = centre((await more.boundingBox())!);
      await press(page, vp.touch, toggle(page, 'List view'));
      await waitFade(page, 'vt-view-swap');
      await hit(page, vp.touch, at);
      await expectClickEndedFade(page);
      await expect(page.locator('.mat-mdc-menu-panel')).toBeVisible();
      await expect(toggle(page, 'List view')).toHaveAttribute('aria-pressed', 'true');
    });

    test(`SPEC-005 OWN-162 (e) AC 87 (${vp.name}): a card tile or row under the click never lands during the fade (a new node), and lands once settled`, async ({ page }) => {
      await openDeck(page, vp.touch);
      for (const [from, to] of [
        ['Card view', 'List view'],
        ['List view', 'Card view'],
      ]) {
        await expect(toggle(page, from)).toHaveAttribute('aria-pressed', 'true');
        const place = async () => {
          await toTop(page);
          if (!vp.touch) return;
          // At 375 the Legend heading is below the first screen: bring the first section under the sticky bars.
          await page.evaluate(() => {
            const h = document.getElementById('zone-legend')!;
            const bar = document.querySelector('.deck-bar')!.getBoundingClientRect().bottom;
            scrollTo({ top: scrollY + h.getBoundingClientRect().top - bar - 12, behavior: 'instant' });
          });
          await page.waitForTimeout(300);
        };
        await place();
        // P = a point on the first tile (row) on screen (its centre when it can be) that has a row (tile) under it
        // after the switch, so the check is not vacuous: at 1440 the first tile's centre has the next heading under it
        // in List view, and a row's centre a gap of the card grid. Found by a dry run of the same switch.
        const centres = await cardsOnScreen(page);
        expect(centres.length, 'card tiles or rows on screen').toBeGreaterThan(0);
        await press(page, vp.touch, toggle(page, to));
        await settle(page);
        const found: { p: Pt & { id: string }; under: string }[] = [];
        for (const c of centres) {
          const under = await cardAt(page, c);
          if (under) found.push({ p: c, under });
          if (found.length) break;
        }
        expect(found.length, 'a tile or row under one of the centres after the switch').toBeGreaterThan(0);
        const { p, under } = found[0];
        await press(page, vp.touch, toggle(page, from));
        await settle(page);
        let selected: string | null = null;
        if (!vp.touch) {
          // Select a card away from P, so a click on P that lands would change the panel. H-1008: the selection is
          // marked on the next render, so wait for the clicked card to carry it (reading at once saw the default
          // selection, the Legend, which is P at 1440).
          const away = page.locator('[data-card]').last();
          await away.scrollIntoViewIfNeeded();
          await away.click();
          await expect(away).toHaveAttribute('aria-current', 'true');
          selected = await selectedCard(page);
          expect(selected).toBe(await away.getAttribute('data-card'));
          expect(selected).not.toBe(p.id);
          expect(selected).not.toBe(under);
        }
        await place();
        expect(await cardAt(page, p), 'P is on the same tile (row) as in the dry run').toBe(p.id);
        await press(page, vp.touch, toggle(page, to));
        await waitFade(page, 'vt-view-swap');
        await hit(page, vp.touch, p);
        await expectClickEndedFade(page);
        await page.waitForTimeout(400);
        expect(await cardAt(page, p), 'the tile (row) of the new view is under P').toBe(under);
        await expect(page.locator('mat-dialog-container')).toHaveCount(0);
        if (!vp.touch) expect(await selectedCard(page)).toBe(selected);
        await expect(toggle(page, to)).toHaveAttribute('aria-pressed', 'true');
        // Once settled the control under P is activated as usual.
        await settle(page);
        await hit(page, vp.touch, p);
        if (vp.touch) {
          await expect(page.locator('mat-dialog-container')).toHaveCount(1);
          await page.keyboard.press('Escape');
          await expect(page.locator('mat-dialog-container')).toHaveCount(0);
          await page.waitForTimeout(300);
        } else await expect.poll(() => selectedCard(page)).toBe(under);
      }
    });

    test(`SPEC-005 OWN-162 AC 87 (${vp.name}): empty space or heading text ends the fade and activates nothing; Tab does not end it`, async ({ page }) => {
      await openDeck(page, vp.touch);
      await toTop(page);
      const heading = page.locator('#zone-legend');
      const hb = (await heading.boundingBox())!;
      const text = { x: hb.x + 8, y: hb.y + hb.height / 2 };
      await press(page, vp.touch, toggle(page, 'List view'));
      const focused = await activeId(page);
      await waitFade(page, 'vt-view-swap');
      await hit(page, vp.touch, text);
      await expectClickEndedFade(page);
      expect(await activeId(page), 'no focus change').toBe(focused);
      await expect(page.locator('mat-dialog-container, .mat-mdc-menu-panel')).toHaveCount(0);
      expect(new URL(page.url()).pathname).toBe(`/decks/${OPEN_DECK_ID}`);
      await settle(page);

      // A key press does not end the fade, and focus moves as usual.
      await press(page, vp.touch, toggle(page, 'Card view'));
      const before = await activeId(page);
      await waitFade(page, 'vt-view-swap');
      await page.keyboard.press('Tab');
      expect(await fadeOn(page), 'the fade still runs after Tab').toBe('vt-view-swap');
      expect(await activeId(page)).not.toBe(before);
    });

    if (!vp.touch) {
      test('SPEC-005 OWN-162 AC 87 (1440): the panel\'s Missing tab during the fade is selected', async ({ page }) => {
        await openDeck(page, false);
        await toTop(page);
        const tab = page.locator('#deck-tab-missing');
        await expect(tab).toHaveAttribute('aria-selected', 'false');
        const at = centre((await tab.boundingBox())!);
        await press(page, false, toggle(page, 'List view'));
        await waitFade(page, 'vt-view-swap');
        await hit(page, false, at);
        await expectClickEndedFade(page);
        await expect(tab).toHaveAttribute('aria-selected', 'true');
        await expect(tab).toBeFocused();
      });
    }

    test(`SPEC-005 OWN-162 (a) AC 87 (${vp.name}): under reduced motion no fade runs and the click lands as usual`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openDeck(page, vp.touch);
      await toTop(page);
      await press(page, vp.touch, toggle(page, 'List view'));
      expect(await fadeOn(page)).toBeNull();
      await press(page, vp.touch, page.locator('button.more'));
      await expect(page.locator('.mat-mdc-menu-panel')).toBeVisible();
    });
  });
}

// ---------------------------------------------------------------------------------------------------------- AC 88, 89

async function openDecks(page: Page, path = '/decks'): Promise<void> {
  await seedStorage(page, seed);
  await page.goto(path);
  await expect(page.locator('app-deck-tile').first()).toBeVisible();
  await page.waitForTimeout(400);
  // SYNC-162 (i): on phones the theme button, pressed next, lies under the notice's OK.
  if ((await dismissNotice(page)) && page.viewportSize()!.width < 640) await pressPauseOver(page);
  await page.addStyleTag({ content: STRETCH });
}

const tile = (page: Page, name: string) => page.locator('.deck-grid > li', { hasText: name }).locator('a.deck-tile');
const deckId = (page: Page, name: string) => page.locator('.deck-grid > li', { hasText: name }).getAttribute('data-deck');
const theme = (page: Page) => page.evaluate(() => document.documentElement.getAttribute('data-theme'));
const path = (page: Page) => new URL(page.url()).pathname;

for (const vp of VIEWPORTS) {
  test.describe(`AC 88 (${vp.name})`, () => {
    test.use({ viewport: vp.viewport, hasTouch: vp.touch, colorScheme: 'light' });

    test(`SPEC-005 OWN-162 AC 88 (${vp.name}): D1's tile during the theme fade opens D1 and the theme is dark`, async ({ page }) => {
      await openDecks(page);
      expect(await theme(page)).not.toBe('dark');
      const id = await deckId(page, 'Generated Locked A');
      const at = centre((await tile(page, 'Generated Locked A').boundingBox())!);
      await press(page, vp.touch, themeToggle(page));
      await waitFade(page, 'vt-theme');
      await hit(page, vp.touch, at);
      await expectClickEndedFade(page);
      await expect(page).toHaveURL(new RegExp(`/decks/${id}$`));
      expect(await theme(page)).toBe('dark');
    });

    test(`SPEC-005 OWN-162 AC 88 (${vp.name}): the theme toggle during its own fade toggles again, two clicks two toggles`, async ({ page }) => {
      await openDecks(page);
      const at = centre((await themeToggle(page).boundingBox())!);
      await hit(page, vp.touch, at);
      await waitFade(page, 'vt-theme');
      expect(await theme(page)).toBe('dark');
      await hit(page, vp.touch, at);
      await expectClickEndedFade(page);
      expect(await theme(page)).toBe('light');
      await page.waitForTimeout(800);
      expect(await theme(page)).toBe('light');
    });

    if (vp.touch) {
      test('SPEC-005 OWN-162 AC 88 (375): the Collection tab of the tab bar during the theme fade opens /collection', async ({ page }) => {
        await openDecks(page);
        const at = centre((await page.locator('nav.tab-bar a', { hasText: 'Collection' }).boundingBox())!);
        await press(page, true, themeToggle(page));
        await waitFade(page, 'vt-theme');
        await hit(page, true, at);
        await expectClickEndedFade(page);
        await expect(page).toHaveURL(/\/collection$/);
      });
    }

    test(`SPEC-005 OWN-162 (e) AC 88 (${vp.name}): after the page scrolled 10 px during the fade, a click 1 px inside D1's old bottom edge activates nothing`, async ({ page }) => {
      // 1440 x 600 scrolls only 7 px (validator's probe); a shorter window qualifies. The range is asserted first.
      if (!vp.touch) await page.setViewportSize({ width: 1440, height: 480 });
      await openDecks(page);
      await toTop(page);
      if (!vp.touch) {
        // Redesign B round 7 (round 6 RB-02: beside the open sidebar the Decks toolbar takes two rows up to 94rem), so D1
        // ends about 530 px down at 1440: the window is made just tall enough to show it, and the range is still asserted.
        const bottom = await tile(page, 'Generated Locked A').evaluate((el) => el.getBoundingClientRect().bottom);
        if (bottom > 480) {
          await page.setViewportSize({ width: 1440, height: Math.ceil(bottom) + 2 });
          await toTop(page);
        }
      }
      const range = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      expect(range, 'scroll range').toBeGreaterThanOrEqual(20);
      const b = (await tile(page, 'Generated Locked A').boundingBox())!;
      const vh = await page.evaluate(() => innerHeight);
      expect(b.y + b.height, "D1's bottom edge on screen").toBeLessThanOrEqual(vh);
      const p = { x: b.x + b.width / 2, y: b.y + b.height - 1 };
      await press(page, vp.touch, themeToggle(page));
      await waitFade(page, 'vt-theme');
      await page.evaluate(() => scrollBy({ top: 10, behavior: 'instant' }));
      await hit(page, vp.touch, p);
      await expectClickEndedFade(page);
      await page.waitForTimeout(400);
      expect(path(page)).toBe('/decks');
      expect(await theme(page)).toBe('dark');
    });

    test(`SPEC-005 OWN-162 (a) AC 88 (${vp.name}): under reduced motion no fade runs and the click lands as usual`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openDecks(page);
      const id = await deckId(page, 'Generated Locked A');
      await press(page, vp.touch, themeToggle(page));
      expect(await fadeOn(page)).toBeNull();
      await press(page, vp.touch, tile(page, 'Generated Locked A'));
      await expect(page).toHaveURL(new RegExp(`/decks/${id}$`));
      expect(await theme(page)).toBe('dark');
    });
  });
}

test.describe('AC 89 (1440)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  const chip = (page: Page, label: string) => page.locator('.own-chip', { hasText: label });

  test('SPEC-005 OWN-162 (d) (2), (e) AC 89 (1440): A\'s old place during the "Partly available" fade activates nothing (O moved in)', async ({ page }) => {
    await openDecks(page);
    const p = centre((await tile(page, 'Generated Locked A').boundingBox())!);
    await press(page, false, chip(page, 'Partly available'));
    await waitFade(page, 'vt-list');
    await hit(page, false, p);
    await expectClickEndedFade(page);
    await page.waitForTimeout(400);
    expect(path(page)).toBe('/decks');
    await expect(chip(page, 'Partly available')).toHaveAttribute('aria-checked', 'true');
  });

  test('SPEC-005 OWN-162 (c) AC 89 (1440): the Search decks field during the fade gets focus', async ({ page }) => {
    await openDecks(page);
    const search = page.getByRole('searchbox', { name: 'Search decks by name' });
    const at = centre((await search.boundingBox())!);
    await press(page, false, chip(page, 'Partly available'));
    await waitFade(page, 'vt-list');
    await hit(page, false, at);
    await expectClickEndedFade(page);
    await expect(search).toBeFocused();
  });

  test('SPEC-005 OWN-162 (d) AC 89 (1440): the "Ready to build" chip during the fade turns its filter on', async ({ page }) => {
    await openDecks(page);
    const at = centre((await chip(page, 'Ready to build').boundingBox())!);
    await press(page, false, chip(page, 'Partly available'));
    await waitFade(page, 'vt-list');
    await hit(page, false, at);
    await expectClickEndedFade(page);
    await expect(chip(page, 'Ready to build')).toHaveAttribute('aria-checked', 'true');
  });

  test('SPEC-005 OWN-162 (d), (e) AC 89 (1440): O\'s old place during the "Remove filter" fade activates nothing (A is a new tile there)', async ({ page }) => {
    await openDecks(page, '/decks?own=partial');
    await expect(page.locator('.deck-grid > li[data-deck]')).toHaveCount(1);
    const p = centre((await tile(page, 'Generated Open').boundingBox())!);
    await press(page, false, page.getByRole('button', { name: 'Remove filter: Partly available' }));
    await waitFade(page, ['vt-list', 'vt-list-fade']);
    await hit(page, false, p);
    await expectClickEndedFade(page);
    await page.waitForTimeout(400);
    expect(path(page)).toBe('/decks');
    await expect(page.locator('.deck-grid > li[data-deck]')).toHaveCount(3);
  });

  test('SPEC-005 OWN-162 (d) AC 89 (1440): "Clear filters" (inert, not recorded, before the change) never lands during the fade; it does once settled', async ({ page }) => {
    await openDecks(page, '/decks?own=partial');
    const clear = page.locator('.active-filters .text-button');
    const q = centre((await clear.boundingBox())!);
    await openDecks(page);
    await expect(page.locator('.active-filters-reveal')).toHaveAttribute('inert');
    await press(page, false, chip(page, 'Partly available'));
    await waitFade(page, 'vt-list');
    await hit(page, false, q);
    await expectClickEndedFade(page);
    await page.waitForTimeout(400);
    await expect(chip(page, 'Partly available')).toHaveAttribute('aria-checked', 'true');
    await settle(page);
    expect(centre((await clear.boundingBox())!)).toEqual(q);
    await hit(page, false, q);
    await expect(chip(page, 'All')).toHaveAttribute('aria-checked', 'true');
  });
});

test.describe('AC 89 (375)', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

  const filters = (page: Page) => page.locator('button[aria-label^="Filters"]:visible');

  /** Opens the Filters dialog, picks `radio` in `group` and presses Show; waits for the fade that follows. */
  async function applyFromDialog(page: Page, group: string, radio: RegExp): Promise<void> {
    await filters(page).tap();
    const dialog = page.locator('mat-dialog-container');
    await expect(dialog).toBeVisible();
    await dialog.locator('fieldset', { has: page.locator('legend', { hasText: group }) }).getByRole('radio', { name: radio }).tap();
    await dialog.getByRole('button', { name: /^Show \d+ decks?$/ }).tap();
    await waitFade(page, 'vt-list-fade'); // fails if the fade never appears (no vacuous pass)
  }

  test('SPEC-005 OWN-162 (d), (e) AC 89 (375): (i) A\'s old place after Show (Ownership "Partly available") activates nothing', async ({ page }) => {
    await openDecks(page);
    const p = centre((await tile(page, 'Generated Locked A').boundingBox())!);
    await applyFromDialog(page, 'Ownership', /^Partly available/);
    await hit(page, true, p);
    await expectClickEndedFade(page);
    await page.waitForTimeout(400);
    expect(path(page)).toBe('/decks');
    await expect(page.locator('.deck-grid > li[data-deck]')).toHaveCount(1);
    // H-1822: the router put the old address back when the filter came before the sheet's history entry was gone.
    expect(new URL(page.url()).search).toBe('?own=partial');
  });

  test('SPEC-005 OWN-162 (c) AC 89 (375): (ii) the Search decks field during the fade gets focus', async ({ page }) => {
    await openDecks(page);
    const search = page.getByRole('searchbox', { name: 'Search decks by name' });
    const at = centre((await search.boundingBox())!);
    await applyFromDialog(page, 'Ownership', /^Partly available/);
    await hit(page, true, at);
    await expectClickEndedFade(page);
    await expect(search).toBeFocused();
  });

  test('SPEC-005 OWN-162 (d) AC 89 (375): (iii) a tile that stays under the point (Lock "Locked") opens its deck', async ({ page }) => {
    // A's settled box with the Locked filter on, from a first run of the same change.
    await openDecks(page, '/decks?lock=locked');
    await expect(page.locator('.deck-grid > li[data-deck]')).toHaveCount(2);
    const after = (await tile(page, 'Generated Locked A').boundingBox())!;
    await openDecks(page);
    const id = await deckId(page, 'Generated Locked A');
    const before = (await tile(page, 'Generated Locked A').boundingBox())!;
    const top = Math.max(before.y, after.y);
    const bottom = Math.min(before.y + before.height, after.y + after.height);
    expect(bottom - top, 'A\'s before and after boxes overlap').toBeGreaterThan(4);
    const p = { x: before.x + before.width / 2, y: (top + bottom) / 2 };
    await applyFromDialog(page, 'Lock', /^Locked$/);
    await hit(page, true, p);
    await expectClickEndedFade(page);
    await expect(page).toHaveURL(new RegExp(`/decks/${id}$`));
  });

  test('SPEC-005 OWN-162 (d) AC 89 (375): (iv) the Filters button during the fade opens the Filters dialog', async ({ page }) => {
    await openDecks(page);
    const at = centre((await filters(page).boundingBox())!);
    await applyFromDialog(page, 'Ownership', /^Partly available/);
    await hit(page, true, at);
    await expectClickEndedFade(page);
    await expect(page.locator('mat-dialog-container')).toBeVisible();
  });
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test.describe(`H-1822 (375, motion ${reducedMotion})`, () => {
    test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

    test(`H-1822 / SPEC-005 OWN-105 (a) (375, motion ${reducedMotion}): Show keeps the filter in the address, and one Back leaves Decks`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await openDecks(page);
      await page.locator('button[aria-label^="Filters"]:visible').tap();
      const dialog = page.locator('mat-dialog-container');
      await dialog.locator('fieldset', { has: page.locator('legend', { hasText: 'Ownership' }) }).getByRole('radio', { name: /^Partly available/ }).tap();
      await dialog.getByRole('button', { name: /^Show \d+ decks?$/ }).tap();
      await expect(page.locator('.deck-grid > li[data-deck]')).toHaveCount(1);
      await page.waitForTimeout(500); // the router's own move back came up to 40 ms after the change
      expect(new URL(page.url()).search).toBe('?own=partial');
      await page.goBack();
      expect(path(page), 'the page before Decks').not.toBe('/decks');
    });
  });
}
