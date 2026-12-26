/**
 * H-1980 (SPEC-012 LOG-026 to LOG-029, LOG-086 (a), LOG-092, LOG-095; ACs 26 to 32 and 34 to 37): features in What's new
 * and the line under the dialog's title, for what needs a real layout, at 1440, 390 and 320 wide.
 *
 * Data: the dialog never shows an undated entry, so these tests give the app their own entries. `useChangelog` replaces
 * the bundled array in the script that defines it (as `card-symbols-h1792.e2e.ts` does for its art) and every test that
 * uses it checks that the replacement happened. Entry 0.0.10 is read from changelog.json and dated here when it is not
 * yet, so nothing changes on release day.
 *
 * Page tests run signed out; dialog tests use a seeded session with Firebase blocked, as in `whats-new-h1507.e2e.ts`.
 * Screenshots (both themes, 1440 and 390): set WHATS_NEW_SHOTS=1.
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import type { ChangelogEntry } from '../src/app/shared/changelog/changelog';
import { FEATURE_DATA, SPEC_WHATS_NEW_DATA } from '../src/app/shared/changelog/testing/whats-new-data';
import { CHANGELOG, STATIC_PAGE, WHATS_NEW_LEAD, blockFirebase } from './fixtures';

const SHOTS = resolve(__dirname, '../../brain/04-UI/screenshots/whats-new-h1980');
const shots = !!process.env['WHATS_NEW_SHOTS'];
const THEMES = ['dark', 'light'] as const;
type Theme = (typeof THEMES)[number];

/** changelog.json from 0.0.10 down, with 0.0.10 dated. */
const FILE = CHANGELOG as ChangelogEntry[];
const FROM_10 = FILE.slice(FILE.findIndex((e) => e.version === '0.0.10'));
const DATED_10: ChangelogEntry[] = [{ ...FROM_10[0], date: FROM_10[0].date ?? '2026-12-30' }, ...FROM_10.slice(1)];
const ENTRY_10 = DATED_10[0];

/** The app then has `data` as its changelog. Call it before the page opens; `replaced()` says whether it worked. */
async function useChangelog(page: Page, data: readonly ChangelogEntry[]): Promise<{ replaced: () => boolean }> {
  let replaced = false;
  await page.route(
    (url) => /\.js$/.test(url.pathname) && !/firebase/i.test(url.pathname),
    async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      const next = body.replace(/\b(?:var|let|const) (changelog_default\d*) = (?=\[)/, (_all, name: string) => {
        replaced = true;
        return `var ${name} = ${JSON.stringify(data)};\nvar replacedChangelog = `;
      });
      await route.fulfill({ response, body: next });
    },
  );
  return { replaced: () => replaced };
}

/** Fresh storage with this theme, and a session last on `seen` when given; nothing of the app runs yet. */
async function seed(page: Page, theme: Theme, seen?: string): Promise<void> {
  const backend = new MemoryBackend();
  if (seen) {
    const now = Date.now();
    const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
    await stores.log.save({ ...emptySyncLog(), uid: 'e2e-whats-new-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: seen });
  }
  await page.goto(STATIC_PAGE);
  await page.evaluate(
    ({ entries, theme }) => {
      localStorage.clear();
      for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
      localStorage.setItem('device-theme', theme);
    },
    { entries: Object.fromEntries(backend.data), theme },
  );
}

const dialog = (page: Page) => page.getByRole('dialog', { name: "What's new", exact: true });
const lead = (page: Page) => dialog(page).locator('.whats-new-lead');
const ok = (page: Page) => dialog(page).getByRole('button', { name: 'Oh, cool!' });
const region = (page: Page) => dialog(page).locator('.mat-mdc-dialog-content');
const changelogPage = (page: Page) => page.locator('app-changelog-page');

/** No entrance, slide or row is still moving. */
async function rest(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity),
  );
}

/** Opens the page signed out with this data. */
async function openPage(page: Page, data: readonly ChangelogEntry[], theme: Theme = 'dark'): Promise<Locator> {
  const app = await useChangelog(page, data);
  await seed(page, theme);
  await page.goto('/changelog');
  await expect(changelogPage(page).locator('.entry-title')).toHaveText(data.map((e) => e.title));
  expect(app.replaced()).toBe(true);
  await rest(page);
  return changelogPage(page);
}

/** Opens the dialog with this data for an account last on `seen`; `percent` is the text size. */
async function openDialog(page: Page, data: readonly ChangelogEntry[], seen: string, theme: Theme = 'dark', percent = 100): Promise<Locator> {
  const app = await useChangelog(page, data);
  await seed(page, theme, seen);
  await page.goto('/decks');
  // The "Couldn't sync." notice of the blocked Firebase would lie over the dialog.
  await page.addStyleTag({ content: `html { font-size: ${percent}% !important; } mat-snack-bar-container { display: none !important; }` });
  await expect(dialog(page)).toBeVisible();
  await expect(ok(page)).toBeFocused();
  expect(app.replaced()).toBe(true);
  await rest(page);
  return dialog(page);
}

async function openAll(page: Page, root: Locator): Promise<void> {
  for (const row of await root.locator('summary').all()) await row.click();
  await expect(root.locator('details[open]')).toHaveCount(await root.locator('details').count());
  await rest(page);
}

/** Size, weight and colour of an element, and whether the colour is the theme's muted or normal text colour. */
const look = (el: Locator) =>
  el.evaluate((e) => {
    const cs = getComputedStyle(e);
    const token = (name: string) => {
      const probe = document.createElement('i');
      probe.style.color = `var(${name})`;
      e.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    };
    const muted = token('--color-text-muted');
    return { size: cs.fontSize, weight: cs.fontWeight, color: cs.color === muted ? 'muted' : cs.color === token('--color-text') ? 'text' : cs.color };
  });

/** What Chrome itself tells a screen reader about a feature row. */
async function spoken(page: Page, index: number): Promise<{ name: string; expanded: unknown }> {
  const cdp = await page.context().newCDPSession(page);
  const { result } = await cdp.send('Runtime.evaluate', { expression: `document.querySelectorAll('summary.feature-summary')[${index}]` });
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false });
  await cdp.detach();
  const name = String(nodes[0].name?.value ?? '').replace(/\s+/g, ' ').trim();
  return { name, expanded: nodes[0].properties?.find((p) => p.name === 'expanded')?.value.value };
}

/** Where an element's text starts, without its padding. */
const textLeft = (el: Locator) =>
  el.evaluate((e) => {
    const range = document.createRange();
    range.selectNodeContents(e);
    return range.getBoundingClientRect().left;
  });
const top = async (el: Locator) => (await el.boundingBox())!.y;
/** Each element starts below the end of the one before it. */
async function expectStacked(els: Locator[]): Promise<void> {
  for (let i = 1; i < els.length; i++) {
    const above = (await els[i - 1].boundingBox())!;
    expect(await top(els[i]), `element ${i}`).toBeGreaterThanOrEqual(above.y + above.height - 1);
  }
}

/** The page's full width. Not compared with `innerWidth`: a phone's grows with content that is too wide. */
const pageWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);
/** The texts that are wider than their box; should be empty. */
const cutOff = (root: Locator) =>
  root.locator('h2, h3, h4, .whats-new-lead, .feature-short, li').evaluateAll((els) =>
    els
      .filter((e) => e.getClientRects().length > 0 && e.scrollWidth > e.clientWidth + 1)
      .map((e) => e.textContent),
  );
const rowHeights = (root: Locator) => root.locator('summary').evaluateAll((rows) => rows.map((r) => r.getBoundingClientRect().height));

async function shot(page: Page, name: string): Promise<void> {
  if (shots) await page.screenshot({ path: resolve(SHOTS, `${name}.png`) });
}

test.beforeAll(() => {
  if (shots) mkdirSync(SHOTS, { recursive: true });
});

test.beforeEach(async ({ context }) => {
  await blockFirebase(context);
});

for (const size of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test.describe(`${size.width} wide`, () => {
    test.use({ viewport: size });

    test('LOG-026 / LOG-027 / AC 26 / AC 27 page: closed rows show headline and short line only, Other small things last with the bullets in it; each opens and closes on its own; a reload closes them; no storage key, same URL', async ({ page }) => {
      const p = await openPage(page, FEATURE_DATA);
      const entry = p.locator('li.entry').first();
      const [f1, f2, other] = await entry.locator('details').all();
      const short = f1.getByText('By deck or by set');
      const bullet = other.locator('.feature-lines > li');
      const keys = () => page.evaluate(() => Object.keys(localStorage).sort());
      const [keysBefore, url] = [await keys(), page.url()];

      // AC 26
      await expectStacked([entry.locator('h2'), entry.locator('time'), f1, f2, other]);
      await expect(entry.locator('details')).toHaveCount(3);
      await expect(other.locator('summary')).toHaveText('Other small things');
      await expect(entry.locator('.bullets')).toHaveCount(0);
      await expect(short).toBeVisible();
      for (const line of await entry.locator('.feature-lines > li').all()) await expect(line).toBeHidden();
      await expect(entry.locator('summary app-icon svg')).toHaveCount(3);

      // AC 27
      await f1.locator('summary').click();
      await expect(f1.locator('.feature-lines > li')).toHaveText(['First line.', 'Second line.']);
      for (const line of await f1.locator('.feature-lines > li').all()) await expect(line).toBeVisible();
      await expect(short).toBeHidden();
      await expect(f2.locator('.feature-lines > li')).toBeHidden();
      await expect(bullet).toBeHidden();
      await f2.locator('summary').click();
      await expect(f2.getByText('Only line.')).toBeVisible();
      await expect(f1.getByText('First line.')).toBeVisible();
      await f1.locator('summary').click();
      await expect(f1.getByText('First line.')).toBeHidden();
      await expect(short).toBeVisible();
      await expect(f2.getByText('Only line.')).toBeVisible();
      await other.locator('summary').click();
      await expect(bullet).toHaveText(['General app improvements and bug fixes']);
      await expect(bullet).toBeVisible();
      await expect(f1).not.toHaveAttribute('open');
      await expect(f2).toHaveAttribute('open');
      expect(await keys()).toEqual(keysBefore);
      expect(page.url()).toBe(url);
      await page.reload();
      await expect(p.locator('details')).toHaveCount(3);
      await expect(p.locator('details[open]')).toHaveCount(0);
    });

    for (const theme of THEMES) {
      test(`LOG-029 / AC 26 / AC 34 look, ${theme}: headline 16 px at 600; short line, lines and the bullets under Other small things 14 px muted, at most 60ch, no rule under the last row; the same on the page and in the dialog`, async ({ page }) => {
        const check = async (root: Locator) => {
          expect(await look(root.locator('.feature-title').first())).toEqual({ size: '16px', weight: '600', color: 'text' });
          expect((await look(root.locator('.feature-short').first())).size).toBe('14px');
          expect((await look(root.locator('.feature-short').first())).color).toBe('muted');
          // A thin rule between the rows, none under the last one.
          const rules = await root.locator('.feature').evaluateAll((rows) => rows.map((e) => getComputedStyle(e).borderBottomWidth));
          expect(rules).toEqual([...ENTRY_10.features!.map(() => '1px'), '0px']);
          await openAll(page, root);
          await page.mouse.move(0, 0);
          const lines = root.locator('.feature-lines > li');
          await expect(lines.last()).toHaveText(ENTRY_10.bullets[ENTRY_10.bullets.length - 1]);
          for (const el of [lines.first(), lines.last()]) {
            const l = await look(el);
            expect([l.size, l.color]).toEqual(['14px', 'muted']);
            const width = await el.evaluate((e) => [e.getBoundingClientRect().width, parseFloat(getComputedStyle(e).maxWidth)]);
            expect(width[0]).toBeLessThanOrEqual(width[1] + 0.5);
          }
        };
        const p = await openPage(page, [ENTRY_10], theme);
        await shot(page, `page-${size.width}-closed-${theme}`);
        await check(p);
        await shot(page, `page-${size.width}-open-${theme}`);
        expect((await look(p.locator('.entry-title'))).size).toBe('20px');
        await page.unrouteAll({ behavior: 'wait' });
        const d = await openDialog(page, DATED_10, '0.0.9', theme);
        await shot(page, `dialog-${size.width}-closed-${theme}`);
        if (shots) {
          const rows = d.locator('summary');
          for (const [name, row] of [['first', rows.first()], ['other', rows.last()]] as const) {
            await row.click();
            await page.mouse.move(0, 0);
            await rest(page);
            await shot(page, `dialog-${size.width}-${name}-open-${theme}`);
            await row.click();
            await rest(page);
          }
        }
        await check(d);
        await region(page).evaluate((el) => el.scrollTo({ top: 0 }));
        await shot(page, `dialog-${size.width}-open-${theme}`);
      });
    }

    test("LOG-086 (a) / LOG-095 / LOG-092 (a) / AC 34 one entry: What's new, RJ's line under it, the entry's title as quiet subtext, then date, features and Other small things", async ({ page }) => {
      const d = await openDialog(page, FEATURE_DATA, '0.0.1');
      await expect(d.getByRole('heading', { level: 2 })).toHaveText(["What's new"]);
      await expect(lead(page)).toHaveText([WHATS_NEW_LEAD]);
      await expect(d).toHaveAccessibleDescription(`${WHATS_NEW_LEAD} Test release`);
      await expectStacked([d.locator('h2'), lead(page), d.locator('h3'), d.locator('time'), ...(await d.locator('details').all())]);
      await expect(d.locator('details')).toHaveCount(3);
      await expect(d.locator('details').last().locator('summary')).toHaveText('Other small things');
      await expect(d.locator('.bullets')).toHaveCount(0);
      expect(await look(d.locator('h3'))).toEqual({ size: '16px', weight: '400', color: 'muted' });
      // The line: a paragraph in the normal text colour, smaller than the title, both starting at the same left edge.
      expect(await look(lead(page))).toEqual({ size: '16px', weight: '600', color: 'text' });
      expect((await look(d.locator('h2'))).size).toBe('20px');
      const left = await textLeft(d.locator('h2'));
      for (const el of [lead(page), d.locator('h3')]) expect(Math.abs((await textLeft(el)) - left)).toBeLessThanOrEqual(1);
      await expect(d.getByRole('heading', { name: WHATS_NEW_LEAD })).toHaveCount(0);
    });

    test('LOG-086 (a) / LOG-095 / AC 35 several entries: the title and the line once, above the first entry, each entry title in its normal look, the line alone as description', async ({ page }) => {
      const d = await openDialog(page, SPEC_WHATS_NEW_DATA, '0.0.4');
      await expect(d.getByRole('heading', { level: 2 })).toHaveText(["What's new"]);
      await expect(lead(page)).toHaveText([WHATS_NEW_LEAD]);
      await expectStacked([d.locator('h2'), lead(page), d.locator('h3').first()]);
      await expect(d.getByRole('heading', { level: 3 })).toHaveText(['Price lists', 'Sign in with a password', 'Scan your cards']);
      await expect(d.locator('time')).toHaveCount(3);
      await expect(d).toHaveAccessibleDescription(WHATS_NEW_LEAD);
      for (const title of await d.locator('h3').all()) expect(await look(title)).toEqual({ size: '20px', weight: '700', color: 'text' });
    });

    test('LOG-026 / LOG-029 / AC 28 an entry without features keeps its look: bullets in the normal text colour at the size around them, nothing to open', async ({ page }) => {
      const plain = DATED_10.slice(1);
      const p = await openPage(page, plain);
      const l = await look(p.locator('.bullets > li').first());
      expect([l.size, l.color]).toEqual(['16px', 'text']);
      await expect(p.locator('details, summary, app-icon')).toHaveCount(0);
      await page.unrouteAll({ behavior: 'wait' });
      const d = await openDialog(page, plain, '0.0.8');
      const inDialog = await look(d.locator('.bullets > li').first());
      expect([inDialog.size, inDialog.color]).toEqual(['14px', 'text']);
      await expect(d.locator('details, summary, app-icon')).toHaveCount(0);
    });

    test("LOG-086 (a) / LOG-002 / LOG-012 / AC 36 the page as shipped, and with one entry: h1, tab title and footer link stay What's new, and the dialog's line is nowhere", async ({ page }) => {
      await seed(page, 'dark');
      for (const data of [null, [ENTRY_10]]) {
        if (data) await openPage(page, data);
        else await page.goto('/changelog');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText("What's new");
        await expect(page).toHaveTitle("What's new | Rift Builder");
        await expect(page.locator('footer a[href="/changelog"]')).toHaveText("What's new");
        await expect(page.locator('body')).not.toContainText(WHATS_NEW_LEAD);
        for (const title of await changelogPage(page).locator('.entry-title').all()) expect((await look(title)).size).toBe('20px');
      }
    });
  });
}

test.describe('screen reader', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('LOG-028 / LOG-092 (e) / AC 29 heading levels, row names closed and open, and lists, on the page and in the dialog', async ({ page }) => {
    const check = async (root: Locator, level: number) => {
      await expect(root.getByRole('heading', { level })).toHaveText(['Add cards faster', 'Test your opening hand', 'Other small things']);
      expect(await spoken(page, 0)).toEqual({ name: 'Add cards faster By deck or by set', expanded: false });
      expect(await spoken(page, 1)).toEqual({ name: 'Test your opening hand', expanded: false });
      expect(await spoken(page, 2)).toEqual({ name: 'Other small things', expanded: false });
      const row = root.locator('summary').first();
      await row.click();
      await rest(page);
      expect(await spoken(page, 0)).toEqual({ name: 'Add cards faster', expanded: true });
      await expect(root.locator('ul.features')).toHaveRole('list');
      await expect(root.locator('ul.feature-lines').first()).toHaveRole('list');
      await root.locator('summary').last().click();
      await rest(page);
      expect(await spoken(page, 2)).toEqual({ name: 'Other small things', expanded: true });
      await expect(root.locator('ul.feature-lines').last()).toHaveRole('list');
    };
    const p = await openPage(page, FEATURE_DATA.slice(0, 1));
    await expect(p.getByRole('heading', { level: 2 })).toHaveText(['Test release']);
    await check(p, 3);
    await page.unrouteAll({ behavior: 'wait' });
    const d = await openDialog(page, FEATURE_DATA, '0.0.1');
    await expect(d.getByRole('heading', { level: 3 })).toHaveText(['Test release']);
    await check(d, 4);
  });
});

test.describe('keyboard', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("LOG-092 (b), (d), (g) / LOG-087 / LOG-089 / AC 30 Tab goes over the rows, Other small things too, and the button; the region joins only while the content overflows; Enter and Space open a row; Escape on a row closes the dialog", async ({ page }) => {
    const d = await openDialog(page, FEATURE_DATA, '0.0.1');
    const [row1, row2, other] = await d.locator('summary').all();
    const details1 = d.locator('details').first();
    const tabThrough = async (stops: Locator[], key: string) => {
      for (const stop of stops) {
        await page.keyboard.press(key);
        await expect(stop).toBeFocused();
      }
    };

    // Everything fits: focus starts on the button and the region is no stop.
    await expect(region(page)).not.toHaveAttribute('tabindex');
    await tabThrough([row1, row2, other, ok(page), row1], 'Tab');
    await tabThrough([ok(page), other, row2, row1], 'Shift+Tab');
    await page.keyboard.press('Space');
    await expect(details1).toHaveAttribute('open');
    await expect(row1).toBeFocused();
    await rest(page);
    await expect(region(page)).not.toHaveAttribute('tabindex');
    await page.keyboard.press('Enter');
    await expect(details1).not.toHaveAttribute('open');
    await expect(row1).toBeFocused();
    await expect(d).toBeVisible();
    await rest(page);

    // The last row, Other small things, opens and closes with the keyboard too.
    const bullet = d.getByText('General app improvements and bug fixes');
    await expect(bullet).toBeHidden();
    await tabThrough([row2, other], 'Tab');
    await page.keyboard.press('Enter');
    await expect(bullet).toBeVisible();
    await expect(other).toBeFocused();
    await rest(page);
    await page.keyboard.press('Space');
    await expect(bullet).toBeHidden();
    await rest(page);
    await tabThrough([row2, row1], 'Shift+Tab');

    // A window just tall enough for the closed rows (the dialog's cap is the window less 4rem): opening one overflows.
    const surface = (await page.locator('.mat-mdc-dialog-surface').boundingBox())!;
    await page.setViewportSize({ width: 1440, height: Math.ceil(surface.height) + 64 + 6 });
    await rest(page);
    await expect(region(page)).not.toHaveAttribute('tabindex');
    await page.keyboard.press('Enter');
    await expect(region(page)).toHaveAttribute('tabindex', '0');
    await expect(d.getByRole('region', { name: "What's new entries" })).toBeVisible();
    await expect(ok(page)).toBeInViewport({ ratio: 1 });
    await expect(row1).toBeFocused();
    await rest(page);
    await tabThrough([row2, other, ok(page), region(page), row1], 'Tab');
    await page.keyboard.press('Enter');
    await rest(page);
    await expect(region(page)).not.toHaveAttribute('tabindex');
    await tabThrough([row2, other, ok(page), row1], 'Tab');

    await page.keyboard.press('Escape');
    await expect(d).toHaveCount(0);
    const seen = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').lastSeenRelease as string, STORAGE_KEYS.syncLog);
    await expect.poll(seen).toBe('0.0.2');
  });
});

for (const motion of ['reduce', 'no-preference'] as const) {
  test(`LOG-027 / LOG-092 (f) / AC 31 ${motion === 'reduce' ? 'reduced motion: a row opens and closes at once' : 'no preference: the chevron turns and the height eases'}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion });
    const p = await openPage(page, FEATURE_DATA);
    // The Chromium these tests run in can animate details content; if that changes, this test needs another look.
    expect(await page.evaluate(() => CSS.supports('selector(::details-content)') && CSS.supports('interpolate-size: allow-keywords'))).toBe(true);
    const details = p.locator('details').first();
    for (const opens of [true, false]) {
      const start = await details.evaluate((d) => {
        d.querySelector('summary')!.click();
        const height = d.getBoundingClientRect().height; // also starts the transitions, if there are any
        const chevron = d.querySelector('.feature-chevron')!;
        return { height, turning: chevron.getAnimations().length };
      });
      await rest(page);
      const end = await details.evaluate((d) => d.getBoundingClientRect().height);
      if (motion === 'reduce') {
        expect(start.turning).toBe(0);
        expect(Math.abs(start.height - end)).toBeLessThanOrEqual(0.5);
      } else {
        expect(start.turning).toBeGreaterThan(0);
        if (opens) expect(start.height).toBeLessThan(end - 1);
        else expect(start.height).toBeGreaterThan(end + 1);
      }
    }
  });
}

test.describe('320 wide', () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });

  for (const theme of THEMES) {
    test(`LOG-071 / LOG-027 / AC 32 page with 0.0.10, ${theme}, all closed and all open: no sideways scroll, nothing cut off, every row at least 44 px and tappable edge to edge`, async ({ page }) => {
      const p = await openPage(page, DATED_10, theme);
      const check = async () => {
        expect(await pageWidth(page)).toBeLessThanOrEqual(320);
        expect(await cutOff(p)).toEqual([]);
        expect(Math.min(...(await rowHeights(p)))).toBeGreaterThanOrEqual(44);
      };
      expect(await p.locator('summary').count()).toBe(ENTRY_10.features!.length + 1); // and Other small things
      await check();
      const row = p.locator('summary').first();
      const box = (await row.boundingBox())!;
      await row.tap({ position: { x: 3, y: 3 } });
      await expect(p.locator('details').first()).toHaveAttribute('open');
      await rest(page);
      await row.tap({ position: { x: box.width - 3, y: 3 } });
      await expect(p.locator('details').first()).not.toHaveAttribute('open');
      await rest(page);
      await openAll(page, p);
      await check();
    });

    test(`LOG-091 / LOG-092 (f) / AC 32 / AC 37 dialog with 0.0.10, ${theme}, all closed and all open: the title and the line are whole, Oh, cool! stays at the bottom while the content scrolls, no sideways scroll`, async ({ page }) => {
      const d = await openDialog(page, DATED_10, '0.0.9', theme);
      await dialogFits(page, d, d.locator('summary').last());
      await openAll(page, d);
      await dialogFits(page, d, d.locator('.feature-lines > li').last());
    });
  }
});

test.describe('390 x 844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('LOG-091 / LOG-092 (d) / AC 32 / AC 37 dialog with 0.0.10, all rows closed: everything fits, so the content does not scroll and is no tab stop; a tap opens and closes a row, and the sheet grows with it', async ({ page }) => {
    const d = await openDialog(page, DATED_10, '0.0.9');
    await expect(d.locator('summary')).toHaveCount(ENTRY_10.features!.length + 1);
    await expect(d.locator('details[open]')).toHaveCount(0);
    expect(await region(page).evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    await expect(region(page)).not.toHaveAttribute('tabindex');
    await expect(d.locator('summary').last()).toBeInViewport({ ratio: 1 });
    // AC 32: a finger opens and closes a row in the dialog too.
    const last = d.locator('details').last();
    await last.locator('summary').tap();
    await expect(last).toHaveAttribute('open');
    await rest(page);
    // The sheet grows with the open row: all of its text is in view, with nothing to scroll.
    for (const line of await last.locator('.feature-lines > li').all()) await expect(line).toBeInViewport({ ratio: 1 });
    expect(await region(page).evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    expect(await page.locator('.mat-mdc-dialog-surface').evaluate((s) => s.scrollHeight - s.clientHeight)).toBeLessThanOrEqual(1);
    await expect(d.locator('h2')).toBeInViewport({ ratio: 1 });
    await expect(ok(page)).toBeInViewport({ ratio: 1 });
    await last.locator('summary').tap();
    await expect(last).not.toHaveAttribute('open');
    await expect(d).toBeVisible();
  });
});

test.describe('390 wide, 200% text', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('LOG-086 (a) / LOG-092 (f) / AC 37 dialog with 0.0.10: the title and the line are not cut off, Oh, cool! is fully visible, the entries scroll to the end, no sideways scroll', async ({ page }) => {
    const d = await openDialog(page, DATED_10, '0.0.9', 'dark', 200);
    expect((await look(d.locator('h2'))).size).toBe('40px');
    expect((await look(lead(page))).size).toBe('32px');
    await dialogFits(page, d, d.locator('summary').last());
    await openAll(page, d);
    await dialogFits(page, d, d.locator('.feature-lines > li').last());
  });
});

/**
 * The phone sheet with more content than room: title and line whole, rows big enough, button in view at both ends of
 * the scroll. `end`: the last thing shown.
 */
async function dialogFits(page: Page, d: Locator, end: Locator): Promise<void> {
  await expect(d.locator('h2')).toBeInViewport({ ratio: 1 });
  expect(await cutOff(d)).toEqual([]);
  expect(Math.min(...(await rowHeights(d)))).toBeGreaterThanOrEqual(44);
  expect(await pageWidth(page)).toBeLessThanOrEqual(page.viewportSize()!.width);
  // Only the region scrolls: the surface around it does not, in either direction.
  const overflow = await page.locator('.mat-mdc-dialog-surface').evaluate((s) => [s.scrollWidth - s.clientWidth, s.scrollHeight - s.clientHeight]);
  expect(Math.max(...overflow)).toBeLessThanOrEqual(1);
  const content = region(page);
  expect(await content.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  expect(await content.evaluate((el) => el.scrollHeight > el.clientHeight + 1)).toBe(true);
  await expect(content).toHaveAttribute('tabindex', '0');
  await content.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await expect(end).toBeInViewport({ ratio: 1 });
  await expect(ok(page)).toBeInViewport({ ratio: 1 });
  await content.evaluate((el) => el.scrollTo({ top: 0 }));
  await expect(lead(page)).toBeInViewport({ ratio: 1 });
  await expect(d.locator('h3').first()).toBeInViewport({ ratio: 1 });
  await expect(ok(page)).toBeInViewport({ ratio: 1 });
}
