/**
 * H-1829 (SPEC-006 P2, DECK-151 to DECK-172; SPEC-014 SEARCH-074): the guided New deck in a real browser with the shipped
 * card data, signed in locally (fixtures). Phone and desktop: the whole path from the Legend to a saved legal deck, the
 * limits, browser Back, a reload that keeps the draft, Edit cards at the unfinished step, the full editor with the same
 * draft, the chain's widths, the panel under a card, 200 % text and no sideways scroll at 320. Set E2E_SHOTS to a folder to keep screenshots.
 */
import { expect, test, type Page } from '@playwright/test';
import { REFUSED, watchErrors } from './console-errors';
import { blockFirebase, dismissNotice, pressInPlace, pressPauseOver, seedStorage } from './fixtures';
import { buildRealSeed } from './real-cards';
import { expectFollows, placeOf, touchHold } from './notice-swipe';

const LEGEND = 'ninetailed fox';
const SIZES = [
  { label: '390', width: 390, height: 844 },
  { label: '1440', width: 1440, height: 900 },
];

const shot = async (page: Page, name: string) => {
  const dir = process.env['E2E_SHOTS'];
  if (!dir) return;
  // After the step's transition and the cards in view, so the picture shows what a person sees.
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${dir}/${name}.png` });
};
const step = (page: Page, id: string) => page.locator(`button[data-step="${id}"]`);
const heading = (page: Page) => page.locator('#guide-heading');
const art = (page: Page, key: string) => page.locator(`[data-result="${key}"] button.card`);
const corner = (page: Page, key: string) => page.locator(`[data-result="${key}"] button.corner`);
const cards = (page: Page) => page.locator('app-guide-card button.card');
const next = (page: Page) => page.locator('button.page-fab');
const mine = (page: Page) => page.locator('button.mine');
const showAll = async (page: Page) => {
  if ((await mine(page).getAttribute('aria-pressed')) === 'true') await mine(page).click();
  await expect(mine(page)).toHaveAttribute('aria-pressed', 'false');
};
const deckOption = async (page: Page, name: string) => {
  await page.getByRole('button', { name: 'Deck options' }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
};
/** Waits until the page has stopped scrolling and moving. */
const still = async (page: Page) => {
  let last = '';
  await expect
    .poll(async () => {
      const now = await page.evaluate(() => `${scrollY} ${document.documentElement.scrollHeight} ${document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity).length}`);
      const same = now === last && now.endsWith(' 0'); // nothing is moving any more
      last = now;
      return same;
    })
    .toBe(true);
};
const noSidewaysScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth <= w) return [];
      const wide = Array.from(document.querySelectorAll('main *')).filter((e) => e.getBoundingClientRect().right > w);
      return ['too wide', ...wide.map((e) => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().right)}`)];
    }),
  ).toEqual([]);

async function open(page: Page, size: { width: number; height: number }, units?: number): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await seedStorage(page, await buildRealSeed({ units }));
  // A reload with an unsaved deck asks first (beforeunload).
  page.on('dialog', (d) => void d.accept());
  await page.goto('/decks/new');
  await expect(heading(page)).toContainText('Legend');
}

async function chooseLegend(page: Page): Promise<void> {
  await showAll(page);
  await art(page, LEGEND).click();
  await expect(art(page, LEGEND)).toHaveAttribute('aria-pressed', 'true');
}

/** Count tags whose text comes closer than 4 px to the tag's sides, or that leave their card. */
const cutTags = (page: Page) =>
  page.locator('app-guide-card app-count-badge .badge').evaluateAll((all) =>
    all.flatMap((b) => {
      const words = document.createRange();
      words.selectNodeContents(b);
      const [t, w, art] = [b.getBoundingClientRect(), words.getBoundingClientRect(), b.closest('app-guide-card')!.querySelector('.art')!.getBoundingClientRect()];
      return w.left < t.left + 4 || w.right > t.right - 4 || t.left < art.left || t.right > art.right || t.top < art.top ? [`${b.textContent} ${Math.round(w.width)} in ${Math.round(t.width)}`] : [];
    }),
  );

/** Cards with a count tag whose middle is not the card's own: a press there would open the panel instead of adding a copy. */
const coveredCards = async (page: Page) => {
  await page.locator('app-guide-card app-count-badge .badge').first().evaluate((e) => e.closest('app-guide-card')!.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await still(page);
  return page.locator('app-guide-card:has(app-count-badge) button.card').first().evaluate((card) => {
    return [card, card.querySelector('.art')!].flatMap((e) => {
      const r = e.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return hit && card.contains(hit) ? [] : [`${e.className}: ${hit?.className}`];
    });
  });
};

/** Presses cards that still fit until the step is complete. */
async function fillStep(page: Page, id: 'main' | 'battlefields'): Promise<void> {
  const free = page.locator('app-guide-card button.card[aria-label^="Add "]:not([aria-disabled="true"])');
  for (let i = 0; i < 100; i++) {
    const label = (await step(page, id).getAttribute('aria-label')) ?? '';
    if (/complete$/.test(label)) break;
    await free.first().click();
    await expect(step(page, id)).not.toHaveAttribute('aria-label', label); // counted, so the next look sees a limit
  }
  await expect(step(page, id)).toHaveAttribute('aria-label', /complete$/);
}

for (const size of SIZES) {
  test(`DECK-151 to DECK-165 AC 71, 73, 75, 80 (${size.label}): from the Legend to a saved legal deck, with the limits on the way`, async ({ page }) => {
    const errors = watchErrors(page, REFUSED);
    await open(page, size);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('New deck');
    await expect(page.locator('app-back-link, button.save, button.discard')).toHaveCount(0);
    await expect(next(page)).toHaveCount(0); // DECK-173 (b)
    await step(page, 'champion').click({ force: true }); // aria-disabled, still pressable
    await expect(page.locator('mat-snack-bar-container', { hasText: 'Choose a Legend first.' })).toBeVisible();
    await dismissNotice(page);
    await shot(page, `guide-legend-${size.label}`);
    await chooseLegend(page);
    // A long Legend name leaves the tools on one row.
    const tool = async (name: string) => (await page.getByRole('button', { name, exact: true }).boundingBox())!.y;
    expect(Math.abs((await tool('Filter and sort')) - (await tool('My cards')))).toBeLessThan(8);
    // The account owns no Legend: that line comes first here (DECK-154), the runes on the next step.
    await expect(page.locator('app-guide .line')).toHaveText("You don't own any legends yet. Showing all.");
    await next(page).click();
    await expect(page.locator('app-guide .line')).toHaveText('Runes added: 6 Calm, 6 Mind');
    await expect(page).toHaveURL(/\/decks\/new\?step=champion$/);
    await expect(heading(page)).toBeFocused();
    await expect(page.locator('app-card-search')).toHaveCount(0);
    for (const name of await cards(page).evaluateAll((b) => b.map((x) => x.getAttribute('aria-label') ?? ''))) expect(name).toMatch(/^Choose Ahri, /);
    await cards(page).first().click();
    await shot(page, `guide-champion-${size.label}`);

    await next(page).click();
    await expect(heading(page)).toContainText('Main Deck');
    await showAll(page);
    // AC 84: the cards start high on the screen.
    await still(page);
    expect((await cards(page).first().boundingBox())!.y).toBeLessThanOrEqual(size.width === 390 ? 212 : 185);
    // A card stops at three copies, and says why.
    const key = (await page.locator('[data-result]').first().getAttribute('data-result'))!;
    for (let i = 0; i < 3; i++) await art(page, key).click();
    await expect(corner(page, key).locator('app-count-badge')).toContainText('×3');
    await expect(corner(page, key).locator('small')).toHaveText('Max');
    await expect(corner(page, key).locator('small')).toBeVisible();
    await still(page); // the tag bumps on every copy while the panel is open (COLL-125 (e)), so it is measured at rest
    expect(await cutTags(page)).toEqual([]);
    await expect(page.locator('#guide-panel .plus')).toHaveText('Max'); // it opened by itself on the first copy
    await shot(page, `guide-panel-${size.label}`);
    await expect(art(page, key)).toBeFocused();
    await art(page, key).click({ force: true });
    const notice = page.locator('mat-snack-bar-container', { hasText: '3 copies is the limit.' });
    await expect(notice).toBeVisible();
    await still(page);
    // SYNC-161 (j): a notice covers no step.
    const [under, chain] = [(await notice.boundingBox())!, (await page.locator('nav.chain').boundingBox())!];
    expect(under.y + under.height).toBeLessThanOrEqual(chain.y + 1);
    await dismissNotice(page);
    await fillStep(page, 'main');
    await expect(heading(page)).toContainText('Full');
    await shot(page, `guide-main-${size.label}`);

    await next(page).click();
    await expect(heading(page)).toContainText('Battlefields');
    await fillStep(page, 'battlefields');
    await shot(page, `guide-battlefields-${size.label}`);
    await next(page).click();
    await expect(heading(page)).toContainText('Sideboard');
    await shot(page, `guide-sideboard-${size.label}`);
    await next(page).click();
    await expect(heading(page)).toContainText('Review');
    await expect(page.locator('app-guide .verdict')).toContainText('Legal in Standard');
    // The Sideboard is empty, and nothing says that something is missing.
    await expect(page.locator('app-guide-review .problems')).toHaveCount(0);
    await expect(page.locator('app-guide-review [data-part="sideboard"] h3')).toHaveText(/^\s*Sideboard\s+Optional\s*$/);
    await expect(step(page, 'sideboard')).toHaveClass(/tag--done/);
    await expect(page.getByText('Guided deck')).toHaveCount(0);
    await noSidewaysScroll(page);
    // Review ends where the chain ends, once the step has slid in.
    await still(page);
    const right = async (selector: string) => page.locator(selector).evaluate((e) => e.getBoundingClientRect().right);
    expect(Math.abs((await right('app-guide-review')) - (await right('nav.chain')))).toBeLessThanOrEqual(1);
    await shot(page, `guide-review-${size.label}`);
    await page.locator('#guide-deck-name').fill('Fox fire');
    await page.locator('#guide-deck-name').blur();
    await page.locator('app-guide-review .save').click();
    await expect(page).toHaveURL(/\/decks\/[0-9a-f-]{36}$/);
    await expect(page.getByText('Deck saved.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Fox fire');
    expect(await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('rift.new-deck.')))).toEqual([]);
    // DECK-152: finished, so Edit cards is the full editor.
    await page.getByRole('button', { name: 'Edit cards' }).first().click();
    await expect(page.locator('button.save')).toBeVisible();
    await expect(page.locator('app-guide')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test(`DECK-152 DECK-153 DECK-165 DECK-166 DECK-169 AC 72, 81, 82, 86 (${size.label}): browser Back, a reload, the full editor, Save half way and Edit cards`, async ({ page }) => {
    const errors = watchErrors(page, REFUSED);
    await open(page, size);
    await chooseLegend(page);
    await next(page).click();
    await cards(page).first().click();
    await next(page).click();
    await expect(heading(page)).toContainText('Main Deck');
    // Browser Back and Forward walk the steps with no question. Each page change ends first: Angular logs a cut-off one.
    await still(page);
    await page.goBack();
    await expect(heading(page)).toContainText('Chosen Champion');
    await still(page);
    await page.goForward();
    await expect(heading(page)).toContainText('Main Deck');
    await still(page);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);

    // DECK-169: the panel opens by itself once per visit, which leaves nothing in session storage.
    const stored = () => page.evaluate(() => Object.keys(sessionStorage).sort());
    const before = await stored();
    await showAll(page);
    await cards(page).first().click();
    await expect(page.locator('#guide-panel')).toBeVisible();
    expect(await stored()).toEqual(before);
    await page.reload();
    await expect(page.locator('app-guide .line', { hasText: 'Earlier deck kept.' })).toBeVisible();
    await expect(heading(page)).toContainText('Main Deck');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ahri, Nine-Tailed Fox');
    await expect(step(page, 'champion')).toHaveAttribute('aria-label', 'Step 2, Chosen Champion, complete');

    await expect(page.locator('#guide-panel')).toHaveCount(0);
    await showAll(page);
    await cards(page).first().click();
    await expect(page.locator('#guide-panel')).toBeVisible(); // once more after a reload
    await expect(page.locator('app-guide .line', { hasText: 'Earlier deck kept.' })).toHaveCount(0);
    const added = (await page.locator('[data-result]').first().getAttribute('data-result'))!;
    await deckOption(page, 'Full editor');
    await expect(page).toHaveURL(/\/decks\/new\?editor=full$/);
    await expect(page.locator(`[data-row="main|${added}"]`)).toBeVisible();
    await expect(page.locator('button.switch-editor')).toBeFocused();
    await expect(page.locator('button.switch-editor')).toHaveText('Back to steps');
    await shot(page, `guide-full-editor-${size.label}`);
    await page.locator('button.switch-editor').click();
    await expect(heading(page)).toContainText('Main Deck');

    await expect(page.getByRole('button', { name: 'Deck options' })).toBeFocused();
    await deckOption(page, 'Save');
    await expect(page.getByText('Deck saved.')).toBeVisible();
    await page.getByRole('button', { name: 'Edit cards' }).first().click();
    await expect(heading(page)).toContainText('Main Deck');
    // Leaving with a change asks.
    await showAll(page);
    await art(page, added).click();
    await page.getByRole('link', { name: 'Decks', exact: true }).first().click();
    await expect(page.getByRole('alertdialog').getByRole('heading')).toHaveText('Discard changes?');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Keep editing' }).click();
    await expect(heading(page)).toContainText('Main Deck');
    expect(errors).toEqual([]);
  });
}

test('DECK-165 (c) AC 81: a Legend chosen in Card details leaves no extra step: Back closes nothing twice and asks "Discard changes?"', async ({ page }) => {
  await open(page, SIZES[1]);
  await page.goto('/decks');
  await page.locator('.head button.add-deck').click();
  await page.getByRole('menuitem', { name: 'New deck' }).click();
  await expect(heading(page)).toContainText('Legend');
  await showAll(page);
  await corner(page, LEGEND).click();
  const dialog = page.locator('mat-dialog-container');
  await pressPauseOver(page);
  await dialog.getByRole('button', { name: 'Add to Legend' }).click();
  await dialog.getByRole('button', { name: 'Close' }).first().click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/decks\/new\?step=legend$/);
  await expect(heading(page)).toContainText('Legend');
  await page.goBack();
  await expect(page.getByRole('alertdialog', { name: 'Discard changes?' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(heading(page)).toContainText('Legend');
});

test('DECK-153 (c) DECK-155 (f): a dialog asked for in the same moment as a step change or Full editor opens after it, once, and the tab lives', async ({ page }) => {
  await open(page, SIZES[1]);
  await chooseLegend(page);
  // Presses without waiting for the page, as a keyboard can.
  const pressBoth = (a: string, b: string) =>
    page.evaluate(
      ([x, y]) =>
        new Promise<void>((done) => {
          document.querySelector<HTMLElement>(x)!.click();
          const until = Date.now() + 400;
          const again = () => {
            if (Date.now() > until || document.querySelector('mat-dialog-container')) return done();
            document.querySelector<HTMLElement>(y)?.click();
            requestAnimationFrame(again);
          };
          again();
        }),
      [a, b],
    );
  const dialog = page.locator('mat-dialog-container');
  await pressBoth('button.page-fab', 'app-guide-card button.corner');
  await expect(dialog).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Deck options' }).click();
  await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[mat-menu-item]')].find((b) => b.textContent?.trim() === 'Full editor')!.setAttribute('data-e2e', 'full'));
  await pressBoth('[data-e2e="full"]', 'app-guide-card button.corner, app-editor-result button.body');
  await expect(dialog).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/editor=full$/);
});

const go = async (page: Page, id: string) => {
  await step(page, id).click();
  await expect(step(page, id)).toHaveAttribute('aria-current', 'step');
};
const STEPS = ['legend', 'champion', 'main', 'battlefields', 'sideboard', 'review'];

/** Buttons of the guide smaller than 44 x 44 px. */
const small = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('app-guide button')].flatMap((b) => {
      const r = b.getBoundingClientRect();
      return !b.offsetWidth || b.matches('.skip') || (r.width >= 43.9 && r.height >= 43.9) ? [] : [`${b.className} ${b.textContent?.trim()} ${Math.round(r.width)} x ${Math.round(r.height)}`];
    }),
  );

for (const size of [{ label: '320', width: 320, height: 640 }, { label: '768', width: 768, height: 1024 }, { label: '1024', width: 1024, height: 768 }, ...SIZES]) {
  test(`DECK-154 DECK-168 DECK-170 AC 83 AC 84 (${size.label}): the chain fills its line and sticks, names as wide as they fit, every button 44 px, no sideways scroll`, async ({ page }) => {
    await open(page, size);
    await chooseLegend(page);
    for (const id of STEPS) {
      await go(page, id);
      if (id === 'main') await cards(page).first().click(); // a count tag, and the panel
      await noSidewaysScroll(page);
      expect(await small(page), id).toEqual([]);
      const chain = await page.evaluate(() => {
        const col = document.querySelector('.main-col')!.getBoundingClientRect();
        const tags = [...document.querySelectorAll<HTMLElement>('button[data-step]')].map((b) => b.getBoundingClientRect());
        return {
          rem: col.width / parseFloat(getComputedStyle(document.documentElement).fontSize),
          names: [...document.querySelectorAll<HTMLElement>('.step-name')].filter((n) => n.offsetWidth).map((n) => n.textContent),
          cut: [...document.querySelectorAll<HTMLElement>('.step-name')].filter((n) => n.offsetWidth && n.scrollWidth > n.clientWidth + 1).length,
          edges: [Math.abs(Math.round(tags[0].left - col.left)), Math.abs(Math.round(col.right - tags[5].right))],
          narrowest: Math.min(...tags.map((t) => t.width)),
          shares: [...new Set([...document.querySelectorAll('.chain li')].map((li) => getComputedStyle(li).flexGrow))],
        };
      });
      expect(chain.names.length, id).toBe(chain.rem >= 44 ? 6 : chain.rem >= 21.75 ? 1 : 0);
      expect([chain.cut, chain.edges]).toEqual([0, [0, 0]]);
      expect(chain.shares, 'the room left over is shared evenly by all six tags').toEqual(['1']);
      if (chain.names.length === 0) expect(chain.narrowest).toBeGreaterThanOrEqual(44);
      if (chain.names.length === 1) expect(chain.narrowest).toBeGreaterThanOrEqual(53.9);
      await shot(page, `guide-${id}-${size.label}-start`);
    }
    await go(page, 'main');
    await showAll(page);
    await page.evaluate(() => scrollTo({ top: 900, behavior: 'instant' }));
    const [below, header] = await page.evaluate(() => [document.querySelector('.chain')!.getBoundingClientRect().top, document.querySelector('.site-header')!.getBoundingClientRect().bottom]);
    expect(Math.abs(below - header)).toBeLessThanOrEqual(1);
    await expect(page.locator('.chain--stuck')).toHaveCount(1);
    // What gets focus is never under the chain, the tab bar or the floating Next. The card by its key: more may be added after it.
    const last = (await page.locator('[data-result]').last().getAttribute('data-result'))!;
    for (const b of [art(page, last), next(page)]) {
      await b.focus();
      await expect
        .poll(() => b.evaluate((e) => {
          const [r, n] = [e, document.querySelector('.page-fab') ?? e].map((x) => x.getBoundingClientRect());
          return document.activeElement === e && (!document.querySelector('.page-fab:not(:focus)') || r.right <= n.left || n.right <= r.left || r.bottom <= n.top || n.bottom <= r.top);
        }))
        .toBe(true);
      await expect
        .poll(() => b.evaluate((e) => {
          const r = e.getBoundingClientRect();
          const y = Math.min(r.bottom - 4, innerHeight - 1);
          return e.contains(document.elementFromPoint(r.left + r.width / 2, y)) || !!document.elementFromPoint(r.left + r.width / 2, y)?.closest('[data-result]');
        }))
        .toBe(true);
    }
  });

  test(`DECK-169 AC 86 (${size.label}): the panel opens under its card's row, wholly on screen, and closing or changing it moves no pressed card`, async ({ page }) => {
    await open(page, size);
    await chooseLegend(page);
    await go(page, 'main');
    await showAll(page);
    await still(page);
    const key = async (n: number) => (await page.locator('[data-result]').nth(n).getAttribute('data-result'))!;
    const [first, later] = [await key(1), await key(9)];
    await art(page, first).click();
    const panel = page.locator('#guide-panel');
    await expect(panel).toBeVisible();
    await still(page);
    const at = await panel.evaluate((p, k) => {
      const [r, card, list] = [p, document.querySelector(`[data-result="${k}"]`)!, p.parentElement!].map((e) => e.getBoundingClientRect());
      const tabs = document.querySelector('app-tab-bar, .tab-bar')?.getBoundingClientRect().top || innerHeight;
      const row = [...document.querySelectorAll('[data-result]')].map((e) => e.getBoundingClientRect()).filter((x) => Math.abs(x.top - card.top) < 2);
      return { wide: Math.abs(Math.round(r.width - list.width)), under: r.top >= Math.max(...row.map((x) => x.bottom)), seen: r.bottom <= Math.min(tabs, innerHeight) + 1, card: card.top >= 0, first: row[0].left - list.left < 2 };
    }, first);
    expect(at).toEqual({ wide: 0, under: true, seen: true, card: true, first: true });
    // Another card's tag: the pressed one stays where it is.
    await art(page, later).click();
    await expect(corner(page, later)).toHaveAttribute('aria-expanded', 'false');
    await corner(page, later).evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); // clear of the floating Next
    await still(page);
    await pressInPlace(page, corner(page, later));
    await expect(corner(page, later)).toHaveAttribute('aria-expanded', 'true');
    await expect(corner(page, first)).toHaveAttribute('aria-expanded', 'false');
    await still(page);
    const before = (await corner(page, later).boundingBox())!.y;
    await pressInPlace(page, corner(page, later));
    await expect(panel).toHaveCount(0);
    expect(Math.abs((await corner(page, later).boundingBox())!.y - before)).toBeLessThanOrEqual(1);
    await corner(page, later).press('Enter');
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(corner(page, later)).toBeFocused();
    if (size.width < 1024) return;
    // From four to three columns with the panel open: it stays under its card's row.
    await corner(page, later).press('Enter');
    for (const [width, columns] of [[1440, 4], [640, 3]]) {
      await page.setViewportSize({ width, height: size.height });
      await expect(panel).toBeVisible();
      await expect.poll(() => page.locator('ul.cards, .cards').first().evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ').length)).toBe(columns);
      await still(page);
      const gap = await panel.evaluate((p, k) => {
        const card = document.querySelector(`[data-result="${k}"]`)!.getBoundingClientRect();
        const row = [...document.querySelectorAll('[data-result]')].map((e) => e.getBoundingClientRect()).filter((x) => Math.abs(x.top - card.top) < 2);
        return p.getBoundingClientRect().top - Math.max(...row.map((x) => x.bottom));
      }, later);
      expect(gap, `${width}`).toBeGreaterThanOrEqual(0);
      expect(gap, `${width}`).toBeLessThan(40);
    }
  });
}

for (const width of [320, 390])
  test(`DECK-168 DECK-170 AC 84, 85 (${width}, 200 % text): marks only, the tools row names the step, nothing is cut or wider than the page`, async ({ page }) => {
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = '200%')));
    await open(page, { width, height: 844 });
    await chooseLegend(page);
    for (const id of STEPS) {
      await go(page, id);
      if (id === 'main') {
        await expect(page.locator('#guide-heading .title')).toHaveCSS('position', 'static');
        for (let i = 0; i < 3; i++) await cards(page).first().click();
        // The number stays whole in its tag; "Max" gives way.
        await expect(page.locator('app-guide-card app-count-badge').first()).toContainText('×3');
        await still(page);
        expect(await cutTags(page)).toEqual([]);
        expect(await coveredCards(page)).toEqual([]);
      }
      await noSidewaysScroll(page);
      await expect(page.locator('.step-name:visible')).toHaveCount(0);
    }
    // DECK-164: on phones the problems come right after the verdict, then Save.
    await go(page, 'review');
    expect((await page.locator('app-guide-review .problems').boundingBox())!.y).toBeLessThan((await page.locator('app-guide-review .save').boundingBox())!.y);
    // DECK-172 (a): the deck list keeps every name whole and inside its row.
    await page.locator('.open-deck').click();
    const rows = page.getByRole('dialog').locator('.row');
    await expect(rows.first()).toBeVisible();
    await still(page);
    expect(
      await rows.evaluateAll((all) =>
        all.flatMap((row) => {
          const name = row.querySelector<HTMLElement>('.name')!;
          const [box, right] = [name.getBoundingClientRect(), row.getBoundingClientRect().right];
          const out = [...row.children].some((e) => e.getBoundingClientRect().right > right + 1);
          return box.width < 40 || name.scrollWidth > name.clientWidth || name.scrollHeight > name.clientHeight + 1 || out ? [`${name.textContent} ${Math.round(box.width)}`] : [];
        }),
      ),
    ).toEqual([]);
  });

test('DECK-171 AC 87: Deck options opens again after Escape, with the entries for a deck with a Legend', async ({ page }) => {
  await open(page, SIZES[1]);
  const options = page.getByRole('button', { name: 'Deck options' });
  const entries = page.getByRole('menuitem');
  await options.click();
  await expect(entries).toHaveText(['Rename deck', 'Full editor', 'Discard']);
  await page.keyboard.press('Escape');
  await expect(entries).toHaveCount(0);
  await expect(options).toBeFocused();
  await chooseLegend(page);
  await options.click();
  await expect(entries).toHaveText(['Rename deck', 'Full editor', 'Save', 'Start over', 'Discard']);
  // Rename: the name can be typed at once.
  await entries.first().click();
  await expect(page.locator('#deck-name-field')).toBeFocused();
  await page.keyboard.type('Fox fire');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fox fire');
  await expect(options).toBeFocused();
});

for (const size of SIZES)
  test(`DECK-171 DECK-120 (${size.label}) / H-2112: after "Discard changes?" from Start over or Discard is taken back, focus is on Deck options again, with mouse and keyboard`, async ({ page }) => {
    await open(page, size);
    await chooseLegend(page);
    const options = page.getByRole('button', { name: 'Deck options' });
    const question = page.getByRole('alertdialog', { name: 'Discard changes?' });
    for (const entry of ['Start over', 'Discard'])
      for (const way of ['mouse', 'keyboard'])
        // Back on Discard's question is a step or a new question: the next test.
        for (const back of entry === 'Discard' ? ['Escape', 'Keep editing'] : ['Escape', 'Keep editing', 'Back']) {
          if (way === 'mouse') await deckOption(page, entry);
          else {
            await options.focus();
            await page.keyboard.press('Enter');
            const item = page.getByRole('menuitem', { name: entry, exact: true });
            await expect(page.getByRole('menuitem').first()).toBeFocused();
            await page.keyboard.press('End');
            if (entry === 'Start over') await page.keyboard.press('ArrowUp');
            await expect(item).toBeFocused();
            await page.keyboard.press('Enter');
          }
          await expect(question).toBeVisible();
          await still(page);
          await pressPauseOver(page);
          if (back === 'Escape') await page.keyboard.press('Escape');
          else if (back === 'Back') await page.goBack();
          else if (way === 'mouse') await question.getByRole('button', { name: back }).click();
          else {
            await expect(question.getByRole('button', { name: back })).toBeFocused();
            await page.keyboard.press('Enter');
          }
          await expect(question).toHaveCount(0);
          await still(page);
          await expect(options, `${entry}, ${way}, ${back}`).toBeFocused();
          await expect(art(page, LEGEND)).toHaveAttribute('aria-pressed', 'true');
        }
    // Taken up, it goes to the first step's heading as before.
    await deckOption(page, 'Start over');
    await pressPauseOver(page);
    await question.getByRole('button', { name: 'Discard changes' }).click();
    await expect(heading(page)).toContainText('Choose a Legend');
    await expect(heading(page)).toBeFocused();
  });

test('DECK-171 DECK-120 (1440) / H-2112: browser Back on the question of Discard asks again, and after Escape focus is on Deck options', async ({ page }) => {
  await open(page, SIZES[1]);
  await page.goto('/decks');
  await page.locator('.head button.add-deck').click();
  await page.getByRole('menuitem', { name: 'New deck' }).click();
  await expect(heading(page)).toContainText('Legend');
  await chooseLegend(page);
  await still(page);
  await deckOption(page, 'Discard');
  const question = page.getByRole('alertdialog', { name: 'Discard changes?' });
  await expect(question).toBeVisible();
  await still(page);
  await page.goBack();
  await page.waitForTimeout(500); // the first question goes, the one of Back comes
  await expect(question).toHaveCount(1);
  await still(page);
  await page.keyboard.press('Escape');
  await expect(question).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Deck options' })).toBeFocused();
  await expect(art(page, LEGEND)).toHaveAttribute('aria-pressed', 'true');
});

for (const size of SIZES)
  test(`DECK-171 (c) (${size.label}) / H-2116: Rename deck moves nothing, with and without "Unsaved", whose words the field's focus ring doesn't touch`, async ({ page }) => {
    await open(page, size);
    /** The name line's height, and where what follows it starts. */
    const places = () =>
      page.evaluate(() => {
        const top = (s: string) => Math.round(document.querySelector(s)!.getBoundingClientRect().top + scrollY);
        return [Math.round(document.querySelector('.name-line')!.getBoundingClientRect().height), top('nav.chain'), top('[data-result]'), document.querySelector('aside.deck-panel') ? top('aside.deck-panel') : null];
      });
    for (const unsaved of [false, true]) {
      if (unsaved) await chooseLegend(page);
      await expect(page.locator('.name-line .unsaved')).toHaveCount(unsaved ? 1 : 0);
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await still(page);
      const before = await places();
      await deckOption(page, 'Rename deck');
      const field = page.locator('#deck-name-field');
      await expect(field).toBeFocused();
      await still(page);
      expect(await places(), `Unsaved: ${unsaved}`).toEqual(before);
      if (unsaved) {
        await expect(page.locator('.name-line .unsaved')).toBeVisible();
        const gap = await field.evaluate((f) => {
          const s = getComputedStyle(f);
          const ring = s.outlineStyle === 'none' ? 0 : Number.parseFloat(s.outlineWidth) + Number.parseFloat(s.outlineOffset);
          const [a, b] = [f, document.querySelector('.name-line .unsaved')!].map((e) => e.getBoundingClientRect());
          return { ring, clear: Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom) - ring };
        });
        expect(gap.ring).toBeGreaterThan(0);
        expect(gap.clear).toBeGreaterThanOrEqual(2);
        expect((await field.boundingBox())!.width).toBeGreaterThan(100);
        await shot(page, `guide-rename-${size.label}`);
      }
      await page.keyboard.press('Escape');
      await expect(field).toHaveCount(0);
    }
  });

for (const size of SIZES)
  test(`DECK-169 (a) (${size.label}) / H-2114: the panel's point stays under its card when My cards or Show all cards moves the card to another column`, async ({ page }) => {
    await open(page, size, 80); // enough own cards that some stand elsewhere among all cards
    await chooseLegend(page);
    await go(page, 'main');
    /** The left edge of each listed card, by key. */
    const columns = () => page.locator('[data-result]').evaluateAll((all) => Object.fromEntries(all.map((e) => [e.getAttribute('data-result')!, Math.round(e.getBoundingClientRect().left)])));
    await expect(mine(page)).toHaveAttribute('aria-pressed', 'true');
    await still(page);
    const own = await columns();
    await showAll(page);
    await still(page);
    const all = await columns();
    const moves = Object.keys(own).find((k) => k in all && Math.abs(all[k] - own[k]) > 20)!;
    expect(moves, 'a card in both lists, in another column').toBeTruthy();
    await art(page, moves).click();
    await expect(page.locator('#guide-panel')).toBeVisible();
    /** From the point's middle to the card's. */
    const off = () =>
      page.evaluate((k) => {
        const panel = document.querySelector('#guide-panel')!;
        const card = document.querySelector(`[data-result="${k}"]`)!.getBoundingClientRect();
        const point = panel.getBoundingClientRect().left + panel.clientLeft + Number.parseFloat(getComputedStyle(panel, '::before').left) + 6;
        return Math.abs(point - (card.left + card.width / 2));
      }, moves);
    const left = async () => (await art(page, moves).boundingBox())!.x;
    await expect.poll(off, { message: 'opened' }).toBeLessThanOrEqual(2);
    for (const what of ['My cards', 'all cards']) {
      const before = await left();
      await mine(page).click();
      await expect.poll(async () => Math.abs((await left()) - before), { message: `${what}: the card changed column` }).toBeGreaterThan(20);
      await expect(page.locator('#guide-panel')).toBeVisible();
      await expect.poll(off, { message: what }).toBeLessThanOrEqual(2);
    }
  });

test('SEARCH-074 (f), (g) AC 28 (390, 1440): search and Filter and sort', async ({ page }) => {
  for (const size of SIZES) {
    await (size.width === 390 ? open(page, size) : page.setViewportSize(size));
    if (size.width === 390) await chooseLegend(page);
    await go(page, 'main');
    await showAll(page);
    if (size.width === 390) await page.getByRole('button', { name: 'Search', exact: true }).click();
    const field = page.locator('app-card-search input');
    await field.fill('ahri');
    await expect(page.locator('.count-line')).toBeVisible();
    await shot(page, `guide-search-${size.label}`);
    await field.fill('');
    const button = page.getByRole('button', { name: 'Filter and sort' });
    await button.click();
    const sheet = page.getByRole('dialog', { name: 'Filter and sort' });
    await expect(sheet).toBeVisible();
    await still(page);
    await shot(page, `guide-filter-${size.label}`);
    const order = () => cards(page).evaluateAll((b) => b.slice(0, 12).map((x) => x.getAttribute('aria-label')).join());
    const before = await order();
    await sheet.getByRole('radio', { name: size.width === 390 ? 'Set & number' : 'Name', exact: true }).click(); // 1440 starts with the first one's choice
    await sheet.getByRole('button', { name: /^Show/ }).click();
    await expect(sheet).toHaveCount(0);
    await expect.poll(order).not.toBe(before); // the sort is applied
    await expect(button).toBeFocused();
    await noSidewaysScroll(page);
    // H-1832: on Battlefields the one thing More held shows by itself.
    await go(page, 'battlefields');
    await button.click();
    await still(page);
    await expect(sheet.getByRole('checkbox', { name: 'Include rules text' })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'More', exact: true })).toHaveCount(0);
    await shot(page, `guide-filter-battlefields-${size.label}`);
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toHaveCount(0);
  }
});

/** Text that can be pressed or read in the guide with a contrast below 4.5 : 1 (a greyed-out button is exempt). */
const lowContrast = (page: Page) =>
  page.evaluate(() => {
    const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
    const paint = (colors: string[]) => {
      ctx.clearRect(0, 0, 1, 1);
      for (const c of colors) {
        ctx.fillStyle = c;
        ctx.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return Array.from(document.querySelectorAll<HTMLElement>('#guide-heading .value, #guide-heading .note, app-guide .line, .end button, .page-fab, .name-line h1, .open-deck, app-guide-card .name, app-guide-card .fact, app-guide-card .tag, app-guide-panel p, app-guide-panel button, app-guide-deck-list .row span, button[data-step] .number, button[data-step] .step-name')).flatMap((e) => {
      if (!e.offsetWidth || !e.textContent?.trim() || e.closest('[aria-disabled="true"], :disabled')) return [];
      const back: string[] = [];
      for (let p: HTMLElement | null = e; p; p = p.parentElement) back.unshift(getComputedStyle(p).backgroundColor);
      // A tag's green or the chain's fill lies in a pseudo-element under the text.
      const shape = e.closest('button[data-step]')?.querySelector('.shape');
      if (shape) back.push(getComputedStyle(shape, '::after').backgroundColor);
      if (e.matches('.tag')) back.push(getComputedStyle(e, '::before').backgroundColor);
      const under = paint(back);
      const over = paint([...back, getComputedStyle(e).color]);
      const ratio = (Math.max(under, over) + 0.05) / (Math.min(under, over) + 0.05);
      return ratio >= 4.5 ? [] : [`${e.tagName}.${e.className} "${e.textContent.trim()}" ${ratio.toFixed(2)}`];
    });
  });

for (const width of [320, 768, 1440])
  for (const colorScheme of ['dark', 'light'] as const)
    test(`DECK-168 AC 83 (${width}, ${colorScheme}, reduced motion): every step changes at once and is readable`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await open(page, { width, height: width === 320 ? 640 : 900 });
      await chooseLegend(page);
      const dark = await page.evaluate(() => {
        const c = document.createElement('canvas').getContext('2d')!;
        c.fillStyle = getComputedStyle(document.body).backgroundColor;
        c.fillRect(0, 0, 1, 1);
        return c.getImageData(0, 0, 1, 1).data[0] < 128;
      });
      expect(dark).toBe(colorScheme === 'dark');
      for (const id of ['champion', 'main', 'battlefields', 'sideboard', 'review', 'legend']) {
        await go(page, id);
        expect(await page.locator('.main-col > section').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
        await noSidewaysScroll(page);
        await expect.poll(() => lowContrast(page), { message: id }).toEqual([]); // a hover colour may still be fading
      }
    });

test.describe('notices under a finger', () => {
  test.use({ hasTouch: true });

  for (const size of SIZES)
    test(`SYNC-161 (j) SYNC-162 (c) (${size.label}): a notice over the top bar follows the finger and a swipe closes it on a phone; on a wide screen it stays`, async ({ page }) => {
      await open(page, size);
      await still(page);
      await step(page, 'champion').click({ force: true }); // off without a Legend: it answers with a notice
      const notice = page.locator('.mat-mdc-snack-bar-container', { hasText: 'Choose a Legend first.' });
      await expect(notice).toBeVisible();
      await still(page);
      const { rest, width } = await placeOf(notice);
      const [box, chain] = [(await notice.boundingBox())!, (await page.locator('nav.chain').boundingBox())!];
      expect(box.y + box.height).toBeLessThanOrEqual(chain.y + 1);
      const phone = size.width <= 640;
      const touch = await touchHold(page, notice.locator('app-notice .mat-mdc-snack-bar-label'));
      const dx = -Math.round(0.4 * width);
      await touch.to(dx, 0, 300);
      await expectFollows(notice, rest, width, phone ? dx : 0);
      await touch.release();
      if (phone) await expect(notice).toHaveCount(0);
      else {
        await page.waitForTimeout(400);
        await expect(notice).toBeVisible();
        await notice.getByRole('button', { name: 'OK' }).click();
        await expect(notice).toHaveCount(0);
      }
      await expect(heading(page)).toContainText('Legend'); // the swipe pressed no step
    });
});

for (const width of [390, 1440])
  test(`DECK-168 (d) AC 83 (${width}, forced colors): every step has an edge, the current one a thicker one, and focus shows on it too`, async ({ page }) => {
    await open(page, { width, height: 844 });
    await chooseLegend(page);
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    await still(page);
    const looks = () =>
      page.locator('button[data-step]').evaluateAll((all) =>
        all.map((b) => {
          const s = getComputedStyle(b);
          return { edge: `${s.borderTopStyle} ${s.borderTopWidth}`, ring: s.outlineStyle, shape: getComputedStyle(b.querySelector('.shape')!).display, readable: s.color !== s.backgroundColor };
        }),
      );
    const plain = { edge: 'solid 1px', ring: 'none', shape: 'none', readable: true };
    const now = { ...plain, edge: 'solid 3px' };
    expect(await looks()).toEqual([now, plain, plain, plain, plain, plain]);
    await step(page, 'champion').focus();
    await page.keyboard.press('Shift+Tab'); // the keyboard, so the ring shows
    await expect(step(page, 'legend')).toBeFocused();
    expect((await looks())[0]).toEqual({ ...now, ring: 'solid' });
    await page.keyboard.press('Tab');
    expect((await looks()).map((x) => x.ring)).toEqual(['none', 'solid', 'none', 'none', 'none', 'none']);
  });

for (const width of [320, 390])
  test(`DECK-155 (g) (${width}): the Deck sheet shows every Ahri by name, and closing it keeps the place in the list`, async ({ page }) => {
    await open(page, { width, height: width === 320 ? 640 : 844 });
    await chooseLegend(page);
    await step(page, 'champion').click(); // without one the guide stops at 39 (DECK-158 (a))
    await expect(heading(page)).toContainText('Chosen Champion');
    await cards(page).first().click();
    await step(page, 'main').click();
    await expect(heading(page)).toContainText('Main Deck');
    await showAll(page);
    await fillStep(page, 'main');
    // The Deck button is in the name line at the top: the furthest place it can still be pressed.
    const PLACE = await page.locator('.open-deck').evaluate((b) => Math.floor(b.getBoundingClientRect().top + scrollY - document.querySelector('.site-header')!.getBoundingClientRect().height));
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), PLACE);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(PLACE);
    for (const close of ['button', 'Escape', 'Back', 'outside']) {
      expect(await page.evaluate(() => scrollY), `${close}: before the press`).toBe(PLACE);
      await pressPauseOver(page);
      await pressInPlace(page, page.locator('.open-deck'));
      const sheet = page.getByRole('dialog');
      await expect(sheet.locator('.zone')).toHaveCount(6);
      // Opening moves nothing either: the page is held where it was.
      expect(await page.evaluate(() => document.documentElement.style.top), `${close}: opened`).toBe(PLACE ? `-${PLACE}px` : '');
      const names = sheet.locator('[data-row^="main|"] .name', { hasText: /^Ahri, / });
      expect(await names.count()).toBeGreaterThan(1);
      for (const n of await names.all()) expect(await n.evaluate((e) => [e.textContent, e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth])).toEqual([await n.textContent(), true]);
      expect(await sheet.evaluate((e) => Array.from(e.querySelectorAll('.row')).filter((r) => r.scrollWidth > r.clientWidth).length)).toBe(0);
      if (close === 'button') await sheet.getByRole('button', { name: 'Close', exact: true }).click();
      else if (close === 'Escape') await page.keyboard.press('Escape');
      else if (close === 'Back') await page.goBack();
      else await page.mouse.click(width / 2, 4); // above the sheet
      await expect(sheet).toHaveCount(0);
      await expect(page.locator('.open-deck')).toBeFocused();
      await expect.poll(() => page.evaluate(() => scrollY), { message: close }).toBe(PLACE);
      await expect(page).toHaveURL(/step=main$/);
    }
  });

for (const mode of ['steps', 'full'])
  test(`DECK-126 (1440, ${mode}): the search bar ends before the deck panel`, async ({ page }) => {
    await open(page, SIZES[1]);
    await chooseLegend(page);
    if (mode === 'full') await deckOption(page, 'Full editor');
    const host = mode === 'full' ? 'app-editor-search' : 'app-guide-cards';
    await expect(page.locator(host)).toBeVisible();
    const [bar, panel] = await page.evaluate((h) => {
      const col = document.querySelector(h)!.getBoundingClientRect();
      return [document.querySelector(`${h} app-card-search`)!.getBoundingClientRect().right, col.right];
    }, host);
    expect(bar).toBeLessThanOrEqual(panel + 0.5);
  });

test('DECK-168 (1440): a whole legal deck with the keyboard only', async ({ page }) => {
  await open(page, SIZES[1]);
  /** Tab (or Shift+Tab) until the focused element matches. */
  const tabTo = async (selector: string, key = 'Tab', most = 80) => {
    for (let i = 0; i < most; i++) {
      await page.keyboard.press(key);
      if (await page.evaluate((s) => !!document.activeElement?.matches(s), selector)) return;
    }
    throw new Error(`${selector} not reached with ${key}`);
  };
  const FREE = 'app-guide-card button.card:not([aria-disabled="true"]):not([aria-pressed="true"]):not([aria-label^="Remove "])';
  const skip = async (key?: string) => {
    await tabTo('button.skip', key);
    await page.keyboard.press('Enter');
    await expect(next(page)).toBeFocused();
    await page.keyboard.press('Enter');
  };
  await tabTo(FREE);
  await page.keyboard.press('Enter');
  await expect(step(page, 'legend')).toHaveAttribute('aria-label', /complete$/);
  await skip('Shift+Tab');
  await expect(heading(page)).toBeFocused();
  await expect(heading(page)).toContainText('Chosen Champion');
  await tabTo(FREE);
  await page.keyboard.press('Enter');
  await skip('Shift+Tab');
  for (const [id, name] of [['main', 'Main Deck'], ['battlefields', 'Battlefields']] as const) {
    await expect(heading(page)).toBeFocused();
    await expect(heading(page)).toContainText(name);
    if ((await mine(page).getAttribute('aria-pressed')) === 'true') {
      await tabTo('button.mine');
      await page.keyboard.press('Enter');
    }
    for (let i = 0; i < 60; i++) {
      const label = (await step(page, id).getAttribute('aria-label')) ?? '';
      if (/complete$/.test(label)) break;
      if (!(await page.evaluate((s) => !!document.activeElement?.matches(s), FREE))) await tabTo(FREE);
      await page.keyboard.press('Enter');
      await expect(step(page, id)).not.toHaveAttribute('aria-label', label);
    }
    await expect(step(page, id)).toHaveAttribute('aria-label', /complete$/);
    await skip('Shift+Tab');
  }
  await expect(heading(page)).toContainText('Sideboard');
  await skip();
  await expect(heading(page)).toContainText('Review');
  await expect(page.locator('app-guide .verdict')).toContainText('Legal in Standard');
  await tabTo('app-guide-review .save');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/decks\/[0-9a-f-]{36}$/);
});
