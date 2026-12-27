/**
 * H-1420 (UI sweep 2026-12-13, Shell and Home findings; RJ 2026-12-13 "Bugs + all copy as proposed") in a real browser:
 * the layout fixes jsdom can't measure, the exact accessible names that changed, focus on a linked heading, and no
 * console errors on the public pages and a gated page signed out, at 1440 and 390. Signed out, Firebase blocked.
 */
import { expect, test, type Page } from '@playwright/test';
import { standInPictures } from './card-pictures';
import { STATIC_PAGE, blockFirebase } from './fixtures';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

async function openSignedOut(page: Page, path: string, size = DESKTOP): Promise<void> {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(STATIC_PAGE);
  await page.evaluate(() => localStorage.clear());
  await page.goto(path);
  await expect(page.locator('main h1').first()).toBeVisible();
}

test('HOME-006 / SPEC-017 AC 14 / H-1420 S21: the tab title on Home and on an unknown path is "Rift Builder"', async ({ page }) => {
  await openSignedOut(page, '/');
  await expect(page).toHaveTitle('Rift Builder');
  await page.goto('/no-such-page');
  await expect(page).toHaveURL(/\/$/);
  await expect(page).toHaveTitle('Rift Builder');
});

test('H-1420 H3: the How it works links are named by their titles alone (exact accessible names)', async ({ page }) => {
  await openSignedOut(page, '/');
  const steps = page.locator('.steps a');
  await expect(steps).toHaveCount(3);
  for (const name of ['Add your cards', 'Add a deck', "See what's missing"]) {
    await expect(page.getByRole('link', { name, exact: true })).toHaveCount(1);
  }
  await expect(page.getByText('Free account')).toHaveCount(0);
  await expect(page.locator('.hero-lede')).toHaveText("See which decks you can build and what's missing.");
});

test('SYNC-164 / SPEC-010 AC 128 / H-1420 S3: the sidebar has no "Workspace" eyebrow', async ({ page }) => {
  await openSignedOut(page, '/decks');
  await expect(page.locator('#app-sidebar')).not.toContainText(/workspace/i);
});

for (const path of ['/', '/tournaments']) {
  test(`H-1420 Home finding 2 (${path} at 390): all eight placings of the event show, no scrolling inside the panel`, async ({ page }) => {
    await openSignedOut(page, path, PHONE);
    const panel = page.locator('figure.panel', { has: page.locator('app-top-eight-panel') });
    await panel.scrollIntoViewIfNeeded();
    const m = await panel.evaluate((f) => {
      const box = f.getBoundingClientRect();
      const row = f.querySelector<HTMLElement>('.top8')!;
      const entries = [...row.querySelectorAll('.entry')].map((e) => e.getBoundingClientRect());
      return {
        count: entries.length,
        inside: entries.every((e) => e.left >= box.left - 0.5 && e.right <= box.right + 0.5),
        rowScrolls: row.scrollWidth > row.clientWidth + 1,
        pageScrolls: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect(m).toEqual({ count: 8, inside: true, rowScrolls: false, pageScrolls: false });
    // HOME-C4: no "Example " prefix and no "Top 8" chip in the panel. H-2000: one real event.
    await expect(panel.locator('.event-name')).toHaveText('Riftbound Regional Championship: Europe');
    await expect(panel.locator('.panel-body app-meta-chip')).toHaveCount(0);
  });
}

test('H-1420 Home finding 4 (1440): the Collection and Wishlist panels are composed (no wide empty middle or empty right half)', async ({ page }) => {
  await openSignedOut(page, '/');
  const gaps = await page.evaluate(() => {
    const slack = (sel: string) => {
      const body = document.querySelector<HTMLElement>(sel)!;
      const b = body.getBoundingClientRect();
      const kids = [...body.children].map((c) => c.getBoundingClientRect());
      const left = Math.min(...kids.map((k) => k.left)) - b.left;
      const right = b.right - Math.max(...kids.map((k) => k.right));
      return { left: Math.round(left), right: Math.round(right), width: Math.round(b.width) };
    };
    return { collection: slack('.panel-body--collection'), wishlist: slack('.panel-body--wishlist .ex-wishes') };
  });
  console.log('H-1420 Home finding 4', JSON.stringify(gaps));
  for (const g of [gaps.collection, gaps.wishlist]) {
    // Centred: the space left and right is about equal, and neither side is a big empty half.
    expect(Math.abs(g.left - g.right)).toBeLessThanOrEqual(4);
    expect(g.right).toBeLessThan(g.width / 3);
  }
});

test('SYNC-164 / SPEC-010 AC 128 / H-1420 Home finding 7 (390): the skip link is at least 44 px tall', async ({ page }) => {
  await openSignedOut(page, '/', PHONE);
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  expect((await skip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test('H-1420 Home finding 8 / LOG-072 (390): /changelog has the thin rule between the header and the first entry; H12 / H13 no lede, date-only meta', async ({ page }) => {
  await openSignedOut(page, '/changelog', PHONE);
  const header = page.locator('app-changelog-page header.page-header');
  expect(await header.evaluate((h) => getComputedStyle(h).borderBottomWidth)).toBe('1px');
  await expect(page.locator('app-changelog-page .page-lede')).toHaveCount(0);
  await expect(page.locator('app-changelog-page .meta').first()).not.toContainText(/Version|0\.0\.\d|·/);
});

test('H-1420 Home finding 5 / 6: /privacy dates read like What\'s new; following the footer link focuses "Who we are"', async ({ page }) => {
  await openSignedOut(page, '/tournaments');
  await page.locator('footer a.legal-short').click();
  await expect(page).toHaveURL(/\/privacy#who-we-are$/);
  await expect(page.locator('#who-we-are')).toBeFocused();
  // "Last updated" holds the release placeholder on dev and a date like What's new's once `/release prep` has dated it (SYNC-101, SYNC-174 (c)).
  await expect(page.locator('p.dates')).toHaveText(['Effective November 25, 2026', /^Last updated (\[set on release: [^\]]+\]|[A-Z][a-z]+ \d{1,2}, \d{4})$/]);
});

test('H-1420 Shell finding 3 / 5 / 6 (S4): sign-in panel line; invalid email error on the email link way; dialog content clears the action bar', async ({ page }) => {
  await openSignedOut(page, '/decks');
  await expect(page.locator('app-sign-in-panel p')).toHaveText('Sign in to track your collection and decks.');
  await page.locator('app-sign-in-panel').getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.locator('mat-dialog-container');
  // Since dev's password sign-in (SYNC-177) the default dialog is the password form, whose intro is not S6's
  // (S6 stays the email-link-only config's intro). The invalid email check runs on the email link way.
  await expect(dialog).toContainText("Sign in to import your cards and decks.");
  const field = dialog.getByLabel('Email address');
  const link = dialog.getByRole('button', { name: 'Email me a sign-in link' });
  await link.click(); // the first press makes the email link the active way
  await field.fill('notanemail');
  // The link button looks disabled (aria-disabled, disabledInteractive) but still takes the click.
  await link.click({ force: true });
  const error = dialog.locator('.error');
  await expect(error).toHaveText('Enter a valid email address.');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription('Enter a valid email address.');
  // The last line of the content sits clear of the action bar's divider.
  const gap = await dialog.evaluate((d) => {
    const content = d.querySelector<HTMLElement>('.app-dialog-content')!;
    const last = content.lastElementChild!.getBoundingClientRect();
    const actions = d.querySelector('.app-dialog-actions')!.getBoundingClientRect();
    return { pad: parseFloat(getComputedStyle(content).paddingBottom), gap: actions.top - last.bottom };
  });
  expect(gap.pad).toBeGreaterThanOrEqual(12);
  expect(gap.gap).toBeGreaterThanOrEqual(12);
});

for (const size of [DESKTOP, PHONE]) {
  test(`H-1420 no console errors on /, /tournaments, /changelog, /privacy and /decks signed out at ${size.width}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    for (const path of ['/', '/tournaments', '/changelog', '/privacy', '/decks']) {
      await openSignedOut(page, path, size);
      await page.waitForTimeout(300);
    }
    // Firebase is blocked on purpose (fixtures.blockFirebase): a refused request to it is not an app error.
    expect(errors.filter((e) => !/ERR_FAILED|ERR_BLOCKED|net::|Failed to load resource/.test(e))).toEqual([]);
  });
}
