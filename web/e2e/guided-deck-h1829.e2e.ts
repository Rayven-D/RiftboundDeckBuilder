/**
 * H-1829 (SPEC-006 P2, DECK-151 to DECK-168; SPEC-014 SEARCH-074): the guided New deck in a real browser with the shipped
 * card data, signed in locally (fixtures). Phone and desktop: the whole path from the Legend to a saved legal deck, the
 * limits, browser Back, a reload that keeps the draft, Edit cards at the unfinished step, the full editor with the same
 * draft, and no sideways scroll at 320. Set E2E_SHOTS to a folder to keep screenshots.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, dismissNotice, pressInPlace, seedStorage } from './fixtures';
import { buildRealSeed } from './real-cards';

const LEGEND = 'ninetailed fox';
const SIZES = [
  { label: '390', width: 390, height: 844 },
  { label: '1440', width: 1440, height: 900 },
];

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}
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
const plus = (page: Page, key: string) => page.locator(`[data-result="${key}"] .plus`);
const next = (page: Page) => page.locator('.bar .forward');
const noSidewaysScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth <= w) return [];
      const wide = Array.from(document.querySelectorAll('main *')).filter((e) => e.getBoundingClientRect().right > w);
      return ['too wide', ...wide.map((e) => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().right)}`)];
    }),
  ).toEqual([]);

async function open(page: Page, size: { width: number; height: number }): Promise<void> {
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await seedStorage(page, await buildRealSeed());
  // A reload with an unsaved deck asks first (beforeunload).
  page.on('dialog', (d) => void d.accept());
  await page.goto('/decks/new');
  await expect(heading(page)).toContainText('Legend');
}

async function chooseLegend(page: Page): Promise<void> {
  const all = page.locator('.switch button', { hasText: 'All cards' });
  if ((await all.count()) && (await all.getAttribute('aria-pressed')) !== 'true') await all.click();
  await plus(page, LEGEND).click();
  await expect(plus(page, LEGEND)).toHaveText('Chosen');
}

/** Presses the open + buttons until the step is complete. */
async function fillStep(page: Page, id: 'main' | 'battlefields'): Promise<void> {
  const free = page.locator('app-editor-result .plus:not([aria-disabled="true"]):not(.act--on)');
  for (let i = 0; i < 100; i++) {
    const label = (await step(page, id).getAttribute('aria-label')) ?? '';
    if (/complete$/.test(label)) break;
    await free.first().click();
    await expect(step(page, id)).not.toHaveAttribute('aria-label', label); // counted, so the next look sees "Max" or "Full"
  }
  await expect(step(page, id)).toHaveAttribute('aria-label', /complete$/);
}

for (const size of SIZES) {
  test(`DECK-151 to DECK-165 AC 71, 73, 75, 80 (${size.label}): from the Legend to a saved legal deck, with the limits on the way`, async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, size);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('New deck');
    await expect(page.locator('.bar .back')).toHaveCount(0);
    await next(page).click({ force: true }); // aria-disabled, still pressable
    await expect(page.locator('mat-snack-bar-container', { hasText: 'Choose a Legend first.' })).toBeVisible();
    await dismissNotice(page);
    await shot(page, `guide-legend-${size.label}`);
    await chooseLegend(page);
    await expect(page.locator('app-guide .line', { hasText: 'Runes added: 6 Calm, 6 Mind' })).toBeVisible();

    await next(page).click();
    await expect(page).toHaveURL(/\/decks\/new\?step=champion$/);
    await expect(heading(page)).toBeFocused();
    await expect(page.locator('app-card-search')).toHaveCount(0);
    for (const name of await page.locator('app-editor-result button.body').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label') ?? ''))) expect(name).toMatch(/^Ahri, /);
    await page.locator('app-editor-result .plus').first().click();
    await shot(page, `guide-champion-${size.label}`);

    await next(page).click();
    await expect(heading(page)).toContainText('Main Deck');
    const all = page.locator('.switch button', { hasText: 'All cards' });
    if ((await all.getAttribute('aria-pressed')) !== 'true') await all.click();
    // A card stops at three copies, and says why.
    const first = page.locator('[data-result]').first();
    const key = (await first.getAttribute('data-result'))!;
    for (let i = 0; i < 3; i++) await plus(page, key).click();
    await expect(plus(page, key)).toHaveText('Max');
    await expect(plus(page, key)).toBeFocused();
    await plus(page, key).click({ force: true });
    await expect(page.locator('mat-snack-bar-container', { hasText: '3 copies is the limit.' })).toBeVisible();
    await dismissNotice(page);
    await fillStep(page, 'main');
    await expect(page.locator('app-editor-result .plus[aria-disabled="true"]', { hasText: 'Full' }).first()).toBeVisible();
    await shot(page, `guide-main-${size.label}`);

    await next(page).click();
    await expect(heading(page)).toContainText('Battlefields');
    await fillStep(page, 'battlefields');
    await next(page).click();
    await expect(heading(page)).toContainText('Sideboard');
    await next(page).click();
    await expect(heading(page)).toContainText('Review');
    await expect(page.locator('app-guide .verdict')).toContainText('Legal in Standard');
    await expect(page.getByText('Guided deck')).toHaveCount(0);
    await noSidewaysScroll(page);
    await shot(page, `guide-review-${size.label}`);
    await page.locator('#guide-deck-name').fill('Fox fire');
    await page.locator('#guide-deck-name').blur();
    await page.locator('.bar .save').click();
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

  test(`DECK-152 DECK-153 DECK-165 DECK-166 AC 72, 81, 82 (${size.label}): browser Back, a reload, the full editor, Save half way and Edit cards`, async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, size);
    await chooseLegend(page);
    await next(page).click();
    await page.locator('app-editor-result .plus').first().click();
    await next(page).click();
    await expect(heading(page)).toContainText('Main Deck');
    // Browser Back and Forward walk the steps with no question.
    await page.goBack();
    await expect(heading(page)).toContainText('Chosen Champion');
    await page.goForward();
    await expect(heading(page)).toContainText('Main Deck');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);

    await page.reload();
    await expect(page.locator('app-guide .line', { hasText: 'Earlier deck kept.' })).toBeVisible();
    await expect(heading(page)).toContainText('Main Deck');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ahri, Nine-Tailed Fox');
    await expect(step(page, 'champion')).toHaveAttribute('aria-label', 'Step 2, Chosen Champion, complete');

    const all = page.locator('.switch button', { hasText: 'All cards' });
    if ((await all.getAttribute('aria-pressed')) !== 'true') await all.click();
    await page.locator('app-editor-result .plus').first().click();
    await expect(page.locator('app-guide .line', { hasText: 'Earlier deck kept.' })).toHaveCount(0);
    const added = (await page.locator('[data-result]').first().getAttribute('data-result'))!;
    await page.locator('button.switch-editor').click();
    await expect(page).toHaveURL(/\/decks\/new\?editor=full$/);
    await expect(page.locator(`[data-row="main|${added}"]`)).toBeVisible();
    await expect(page.locator('button.switch-editor')).toBeFocused();
    await expect(page.locator('button.switch-editor')).toHaveText('Back to steps');
    await shot(page, `guide-full-editor-${size.label}`);
    await page.locator('button.switch-editor').click();
    await expect(heading(page)).toContainText('Main Deck');

    await page.locator('.actions button.save').click();
    await expect(page.getByText('Deck saved.')).toBeVisible();
    await page.getByRole('button', { name: 'Edit cards' }).first().click();
    await expect(heading(page)).toContainText('Main Deck');
    // Leaving with a change asks.
    await plus(page, added).click();
    await page.locator('app-back-link a').click();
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
  await page.locator('.switch button', { hasText: 'All cards' }).click();
  await page.locator(`[data-result="${LEGEND}"] button.body`).click();
  const dialog = page.locator('mat-dialog-container');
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
  for (const press of ['.bar .forward', 'button.switch-editor']) {
    await pressBoth(press, 'app-editor-result button.body');
    await expect(dialog).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  }
  await expect(page).toHaveURL(/editor=full$/);
});

/** What lies on the middle of each button of the bar, where it isn't the button itself. */
const covered = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('.bar button')).flatMap((b) => {
      const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return hit && b.contains(hit) ? [] : [`${b.textContent?.trim()} at ${Math.round(r.top)} of ${innerHeight}: ${hit ? `${hit.tagName}.${hit.className}` : 'outside the window'}`];
    }),
  );

for (const size of [{ label: '320', width: 320, height: 640 }, { label: '768', width: 768, height: 1024 }, { label: '1024', width: 1024, height: 768 }, ...SIZES]) {
  test(`DECK-155 (a) DECK-168 (${size.label}): on every step, at the top and at the end of the page, nothing lies on Back, Deck and Next`, async ({ page }) => {
    await open(page, size);
    const check = async (id: string) => {
      for (const end of [false, true]) {
        await page.evaluate((e) => scrollTo({ top: e ? document.documentElement.scrollHeight : 0, behavior: 'instant' }), end);
        await expect.poll(() => covered(page), { message: `${id}, ${end ? 'end' : 'top'}` }).toEqual([]);
      }
      await noSidewaysScroll(page);
      // At the end of the page the last tile's buttons are free of the bar; focus alone brings them there too.
      const last = page.locator('app-editor-result .plus').last();
      if (!(await last.count())) return;
      const free = () => last.evaluate((b) => document.querySelector('.bar')!.getBoundingClientRect().top - b.getBoundingClientRect().bottom);
      await expect.poll(free, { message: `${id}, last tile` }).toBeGreaterThanOrEqual(0);
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await last.focus();
      await expect.poll(free, { message: `${id}, last tile focused` }).toBeGreaterThanOrEqual(0);
    };
    await check('legend, nothing chosen');
    await chooseLegend(page);
    for (const id of ['legend', 'champion', 'main', 'battlefields', 'sideboard', 'review']) {
      await step(page, id).click();
      await expect(step(page, id)).toHaveAttribute('aria-current', 'step');
      await check(id);
      const all = page.locator('.switch button', { hasText: 'All cards' });
      if (!(await all.count())) continue;
      await all.click(); // the long list
      await check(`${id}, all cards`);
      await page.locator('.switch button', { hasText: 'My cards' }).click(); // the short one
      await check(`${id}, my cards`);
    }
    // The full editor's own bar on phones is sticky in the page too.
    await page.locator('button.switch-editor').click();
    await expect(page).toHaveURL(/editor=full$/);
    if (size.width > 640) return;
    for (const end of [false, true]) {
      await page.evaluate((e) => scrollTo({ top: e ? document.documentElement.scrollHeight : 0, behavior: 'instant' }), end);
      await expect
        .poll(() =>
          page.evaluate(() => {
            const r = document.querySelector('.phone-bar .add-cards')!.getBoundingClientRect();
            return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.add-cards');
          }),
        )
        .toBe(true);
    }
  });
}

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
    return Array.from(document.querySelectorAll<HTMLElement>('nav.steps button, #guide-heading, .switch button, .bar button, app-guide .line, app-editor-result .plus, app-editor-result .name')).flatMap((e) => {
      if (!e.offsetWidth || !e.textContent?.trim() || e.matches('[aria-disabled="true"], :disabled')) return [];
      const back: string[] = [];
      for (let p: HTMLElement | null = e; p; p = p.parentElement) back.unshift(getComputedStyle(p).backgroundColor);
      const under = paint(back);
      const over = paint([...back, getComputedStyle(e).color]);
      const ratio = (Math.max(under, over) + 0.05) / (Math.min(under, over) + 0.05);
      return ratio >= 4.5 ? [] : [`${e.tagName}.${e.className} "${e.textContent.trim()}" ${ratio.toFixed(2)}`];
    });
  });

for (const width of [320, 768, 1440])
  for (const colorScheme of ['dark', 'light'] as const)
    test(`DECK-168 AC 83 (${width}, ${colorScheme}, reduced motion): every step changes at once, readable, with nothing on the bar`, async ({ page }) => {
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
        await step(page, id).click();
        await expect(step(page, id)).toHaveAttribute('aria-current', 'step');
        expect(await page.locator('.step-body').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
        await noSidewaysScroll(page);
        await expect.poll(() => covered(page), { message: id }).toEqual([]);
        await expect.poll(() => lowContrast(page), { message: id }).toEqual([]); // a hover colour may still be fading
      }
    });

for (const width of [320, 390])
  test(`DECK-155 (g) (${width}): the Deck sheet shows every Ahri by name, and closing it keeps the place in the list`, async ({ page }) => {
    await open(page, { width, height: width === 320 ? 640 : 844 });
    await chooseLegend(page);
    await step(page, 'champion').click(); // without one the guide stops at 39 (DECK-158 (a))
    await expect(heading(page)).toContainText('Chosen Champion');
    await page.locator('app-editor-result .plus').first().click();
    await step(page, 'main').click();
    await expect(heading(page)).toContainText('Main Deck');
    await page.locator('.switch button', { hasText: 'All cards' }).click();
    await fillStep(page, 'main');
    await page.evaluate(() => scrollTo({ top: 500, behavior: 'instant' }));
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(500);
    for (const b of await page.locator('.bar button').all()) {
      await b.focus(); // the bar is always in view: no scroll
      expect(await page.evaluate(() => scrollY)).toBe(500);
    }
    for (const close of ['button', 'Escape', 'Back', 'outside']) {
      expect(await page.evaluate(() => scrollY), `${close}: before the press`).toBe(500);
      await pressInPlace(page, page.locator('.bar .deck'));
      const sheet = page.getByRole('dialog');
      await expect(sheet.locator('.zone')).toHaveCount(6);
      // Opening moves nothing either: the page is held where it was.
      expect(await page.evaluate(() => document.documentElement.style.top), `${close}: opened`).toBe('-500px');
      const names = sheet.locator('[data-row^="main|"] .name', { hasText: /^Ahri, / });
      expect(await names.count()).toBeGreaterThan(1);
      for (const n of await names.all()) expect(await n.evaluate((e) => [e.textContent, e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth])).toEqual([await n.textContent(), true]);
      expect(await sheet.evaluate((e) => Array.from(e.querySelectorAll('app-editor-row')).filter((r) => r.scrollWidth > r.clientWidth).length)).toBe(0);
      if (close === 'button') await sheet.getByRole('button', { name: 'Close', exact: true }).click();
      else if (close === 'Escape') await page.keyboard.press('Escape');
      else if (close === 'Back') await page.goBack();
      else await page.mouse.click(width / 2, 4); // above the sheet
      await expect(sheet).toHaveCount(0);
      await expect(page.locator('.bar .deck')).toBeFocused();
      await expect.poll(() => page.evaluate(() => scrollY), { message: close }).toBe(500);
      await expect(page).toHaveURL(/step=main$/);
    }
  });

for (const mode of ['steps', 'full'])
  test(`DECK-126 (1440, ${mode}): the search bar ends before the deck panel`, async ({ page }) => {
    await open(page, SIZES[1]);
    await chooseLegend(page);
    if (mode === 'full') await page.locator('button.switch-editor').click();
    await expect(page.locator('app-editor-search')).toBeVisible();
    const [bar, panel] = await page.evaluate(() => {
      const col = document.querySelector('app-editor-search')!.getBoundingClientRect();
      return [document.querySelector('app-editor-search app-card-search')!.getBoundingClientRect().right, col.right];
    });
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
  const FREE = 'app-editor-result .plus:not([aria-disabled="true"]):not(.act--on)';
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
    const all = page.locator('.switch button', { hasText: 'All cards' });
    if ((await all.getAttribute('aria-pressed')) !== 'true') {
      await tabTo('.switch button[aria-pressed="false"]');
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
  await tabTo('.bar .save');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/decks\/[0-9a-f-]{36}$/);
});

test('DECK-155 DECK-168 (320): every step fits with no sideways scroll, the bottom bar sits on the tab bar and its buttons are at least 44 px', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, { width: 320, height: 640 });
  await chooseLegend(page);
  for (const id of ['legend', 'champion', 'main', 'battlefields', 'sideboard', 'review']) {
    await step(page, id).click();
    await expect(step(page, id)).toHaveAttribute('aria-current', 'step');
    if (id === 'main') await page.locator('app-editor-result .plus').first().click(); // − and + side by side
    await noSidewaysScroll(page);
    // Short steps too: from the top of the page the bar ends where the tab bar begins.
    const gap = await page.evaluate(() => {
      scrollTo({ top: 0, behavior: 'instant' });
      const root = getComputedStyle(document.documentElement);
      const tabs = parseFloat(root.getPropertyValue('--tabbar-height')) * (root.getPropertyValue('--tabbar-height').includes('rem') ? parseFloat(root.fontSize) : 1);
      return innerHeight - document.querySelector('.bar')!.getBoundingClientRect().bottom - tabs;
    });
    expect(Math.abs(gap)).toBeLessThanOrEqual(2);
    for (const b of await page.locator('.bar button, nav.steps button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await shot(page, `guide-${id}-320`);
  }
  await page.locator('.bar .deck').click();
  await expect(page.getByRole('dialog').locator('.zone')).toHaveCount(6);
  await noSidewaysScroll(page);
  expect(errors).toEqual([]);
});
