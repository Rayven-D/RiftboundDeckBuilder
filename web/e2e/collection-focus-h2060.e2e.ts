/**
 * H-2060 (SPEC-007 COLL-136 (g), COLL-093): where the focus goes when the card details of a tile far down your own
 * Collection close: the tile itself, or, when its last copy was deleted there, the tile that took its place. In view, clear
 * of the page's bars and buttons. Real browser on the Large test set (5,000 tiles, Firebase blocked; fixtures.ts), so only
 * the rows near the view are in the page. It uses nothing newer than the page itself: it also runs on commits from before
 * the rows moved to `app-tile-rows`.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, pressPauseOver, scrollSettled, seedStorage, type Seed } from './fixtures';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

const dialog = (page: Page) => page.locator('app-card-dialog');
const tile = (page: Page, id: string) => page.locator(`app-collection-tile [data-entry="${id}"]`);

/** Your Collection at its top; the ids of the tiles drawn there. */
async function open(page: Page, size: { width: number; height: number }): Promise<string[]> {
  await blockFirebase(page.context());
  await page.setViewportSize(size);
  await seedStorage(page, seed);
  await page.goto('/collection');
  // Firebase is blocked: "Couldn't sync." can show at any moment over the page; it is not what is checked here.
  await page.addStyleTag({ content: 'mat-snack-bar-container { display: none !important; }' });
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  return (await drawn(page)).map((t) => t.id);
}

interface Drawn {
  id: string;
  /** Position in the whole list, from 1. */
  pos: number;
  /** How many tiles the whole list has. */
  of: number;
  label: string;
  top: number;
  bottom: number;
}

/** The tiles in the page now, in list order. */
const drawn = (page: Page): Promise<Drawn[]> =>
  page.locator('app-collection-tile').evaluateAll((all) =>
    all
      .map((host) => {
        const button = host.querySelector('[data-entry]')!;
        const r = button.getBoundingClientRect();
        return {
          id: button.getAttribute('data-entry')!,
          pos: Number(host.getAttribute('aria-posinset')),
          of: Number(host.getAttribute('aria-setsize')),
          label: button.getAttribute('aria-label') ?? '',
          top: r.top,
          bottom: r.bottom,
        };
      })
      .sort((a, b) => a.pos - b.pos),
  );

const scroll = async (page: Page, by: number) => {
  await page.evaluate((y) => scrollBy({ top: y, behavior: 'instant' }), by);
  await scrollSettled(page);
};

/** The part of the window the sticky header and search bar, the phone's tab bar and the floating button leave free. */
const free = (page: Page) =>
  page.evaluate(() => {
    const rects = (selector: string) =>
      Array.from(document.querySelectorAll(selector))
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.height > 0);
    return {
      top: Math.max(...rects('.site-header, .toolbar').map((r) => r.bottom)),
      bottom: Math.min(innerHeight, ...rects('.tab-bar, .page-fab').map((r) => r.top)),
    };
  });

/**
 * A tile with one copy, far down and with a free copy only, its row half under the search bar: the row has to move for the
 * tile to be clear. Also the tile right after it.
 */
async function farTile(page: Page, atStart: string[]): Promise<{ at: Drawn; after: Drawn }> {
  await scroll(page, 40_000);
  const near = await drawn(page);
  const middle = await page.evaluate(() => innerHeight / 2);
  // "…, 1 copy" is the end of the name only when no deck holds the copy.
  const i = near.findIndex((t, k) => t.bottom > middle && t.label.endsWith(', 1 copy') && k + 1 < near.length);
  expect(i, 'a tile with one free copy').toBeGreaterThan(-1);
  await scroll(page, near[i].top + 60 - (await free(page)).top);
  const [at, after] = [near[i].id, near[i + 1].id];
  const now = await drawn(page);
  const found = { at: now.find((t) => t.id === at)!, after: now.find((t) => t.id === after)! };
  expect(atStart).not.toContain(at);
  expect(atStart).not.toContain(after);
  expect(found.at.pos).toBeGreaterThan(300);
  expect(found.after.pos).toBe(found.at.pos + 1);
  expect(found.at.top, 'partly under the search bar').toBeLessThan((await free(page)).top - 30);
  return found;
}

/** A real mouse press low on the tile, where no bar covers it; Playwright's own click could scroll the page first. */
async function openDetails(page: Page, t: Drawn): Promise<void> {
  const box = (await tile(page, t.id).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height * 0.75];
  expect(await tile(page, t.id).evaluate((el, p) => el.contains(document.elementFromPoint(p.x, p.y)), { x, y })).toBe(true);
  await page.mouse.click(x, y);
  await expect(dialog(page)).toBeVisible();
}

/** Deletes every copy of the printing shown, from its details; the details close by themselves. */
async function deleteAll(page: Page): Promise<void> {
  await dialog(page).getByRole('button', { name: /^Delete from collection/ }).click();
  const ask = page.locator('app-delete-copies-dialog');
  await expect(ask).toBeVisible();
  await pressPauseOver(page);
  const more = ask.getByRole('button', { name: 'More copies' });
  while ((await more.count()) && (await more.isEnabled())) await more.click();
  await ask.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(ask).toHaveCount(0);
  await expect(dialog(page)).toHaveCount(0);
}

/** Exactly this tile has the focus, at this position of the list, and its row is clear of every bar and button. */
async function expectFocus(page: Page, id: string, pos: number): Promise<void> {
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute('data-entry') ?? document.activeElement?.tagName);
  await expect.poll(focused).toBe(id);
  await scrollSettled(page);
  expect(await focused()).toBe(id);
  const t = (await drawn(page)).find((x) => x.id === id)!;
  expect(t.pos).toBe(pos);
  const room = await free(page);
  expect(t.top, 'below the header and the search bar').toBeGreaterThanOrEqual(room.top - 1);
  expect(t.bottom, 'above the tab bar and the floating button').toBeLessThanOrEqual(room.bottom + 1);
}

for (const size of SIZES) {
  test(`COLL-136 (g) (${size.width}): the details of a tile far down close with nothing changed: that tile has focus, its row clear of the bars`, async ({ page }) => {
    const { at } = await farTile(page, await open(page, size));
    await openDetails(page, at);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await expectFocus(page, at.id, at.pos);
  });

  test(`H-2060 (${size.width}): the last copy of a tile far down is deleted from its details: the tile that took its position has focus, its row clear of the bars`, async ({ page }) => {
    const { at, after } = await farTile(page, await open(page, size));
    await openDetails(page, at);
    await deleteAll(page);
    await expectFocus(page, after.id, at.pos);
    await expect(tile(page, at.id)).toHaveCount(0);
    expect((await drawn(page))[0].of).toBe(at.of - 1);
  });

  test(`H-2060 (${size.width}): the very last tile's copies are deleted from its details: the new last tile has focus, its row clear of the bars`, async ({ page }) => {
    // The steps are those of the test above; only the tile differs.
    test.fail(true, 'Known: the Tab stop goes back to the first tile when its position no longer exists, and the focus follows it, to the top of the list (also before H-2060).');
    const atStart = await open(page, size);
    await scroll(page, 10_000_000);
    const [before, last] = (await drawn(page)).slice(-2);
    expect(last.pos).toBe(last.of);
    expect(atStart).not.toContain(before.id);
    await openDetails(page, last);
    await deleteAll(page);
    await expectFocus(page, before.id, before.pos);
  });
}
