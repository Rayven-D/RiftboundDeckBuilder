/**
 * SPEC-022 SYM-026, AC A17 (H-1792): card symbols line up in card text and inside a tag, at 390 wide, 100% and 200%
 * text. Layout needs a real browser; the numbers themselves are checked for 0 to 99 in energy-circle.spec.ts. Card
 * facts follow with H-1794.
 *
 * The app is served as committed; this test rewrites three things in the scripts it loads: the switch to on, the art to
 * the made-up test shapes (never the real art), and the Accelerate reminder to a text with every number from 0 to 12.
 */
import { expect, test, type Page } from '@playwright/test';
import snapshot from '../../data/cards.json';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { TEST_ART } from '../src/app/shared/card-text/card-text-fixtures';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { SEEN_RELEASE, blockFirebase, seedStorage, type Seed } from './fixtures';

const REMINDER_END = 'as an additional cost to have me enter ready.)';
const EVERY_NUMBER = Array.from({ length: 13 }, (_, n) => `[${n}][C]`).join(' ');

async function scorcherSeed(): Promise<Seed> {
  const backend = new MemoryBackend();
  const now = Date.now();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  await stores.raw.collection.save({
    schemaVersion: 1,
    updatedAt: new Date(now).toISOString(),
    catalogVersion: snapshot.catalogVersion,
    cards: { 'blazing scorcher': { quantity: 1, byPrinting: { 'OGN-001/298': 1 } } },
  });
  return { entries: Object.fromEntries(backend.data), collection: (await stores.collection.load())!, decks: [] };
}

/** Turns the symbols on with the test shapes. Returns what was rewritten, so a changed build output can't pass unseen. */
async function useTestShapes(page: Page): Promise<Set<string>> {
  const done = new Set<string>();
  await page.route(/\.js(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    let body = await response.text();
    const rewrite = (what: string, from: string | RegExp, to: string) => {
      const next = body.replaceAll(from, () => to);
      if (next !== body) done.add(what);
      body = next;
    };
    rewrite('switch', /\bRIOT_SYMBOLS_ON = (?:false|true)/g, 'RIOT_SYMBOLS_ON = !0');
    rewrite('art', 'var SYMBOL_ART = ', `var SYMBOL_ART = ${JSON.stringify(TEST_ART)};\nvar replacedArt = `);
    rewrite('text', REMINDER_END, `${REMINDER_END} ${EVERY_NUMBER}. [Repeat] [1][C]`);
    await route.fulfill({ response, body });
  });
  return done;
}

for (const percent of [100, 200]) {
  test(`A17 / SYM-026: numbers, symbols and gaps line up in card text and inside a tag at 390 wide, ${percent}% text`, async ({ page }) => {
    await blockFirebase(page.context());
    const rewritten = await useTestShapes(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await seedStorage(page, await scorcherSeed());
    await page.goto('/collection');
    await page.addStyleTag({ content: `html { font-size: ${percent}% !important; } mat-snack-bar-container { display: none !important; }` });
    await page.locator('button[data-entry]').first().click();
    const rules = page.locator('app-card-facts .rules');
    // The reminder's [1][C], 13 numbers with a rune each, and the two costs inside Repeat.
    await expect(rules.locator('svg')).toHaveCount(2 + 26 + 2);
    expect([...rewritten].sort()).toEqual(['art', 'switch', 'text']);

    const runs = await rules.locator('app-symbol-run').evaluateAll((all) =>
      all.map((run) => {
        const probe = document.createElement('span');
        probe.style.cssText = 'display: inline-block; width: 0; height: 0; vertical-align: 0.5cap';
        run.prepend(probe);
        const capMiddle = probe.getBoundingClientRect().bottom;
        probe.remove();
        const symbols = [...run.querySelectorAll('svg')].map((svg) => {
          const box = svg.getBoundingClientRect();
          const number = svg.querySelector('.number')?.getBoundingClientRect();
          return {
            left: box.left,
            right: box.right,
            height: box.height,
            middle: box.top + box.height / 2,
            offAcross: number ? number.left + number.width / 2 - (box.left + box.width / 2) : null,
            offDown: number ? number.top + number.height / 2 - (box.top + box.height / 2) : null,
          };
        });
        return { inTag: !!run.closest('app-keyword-tag'), fontSize: parseFloat(getComputedStyle(run).fontSize), capMiddle, symbols };
      }),
    );
    expect(runs).toHaveLength(15);
    expect(runs.filter((r) => r.inTag)).toHaveLength(1);
    const within = (a: number, b: number, what: string) => expect(Math.abs(a - b), what).toBeLessThanOrEqual(0.5);
    runs.forEach((run, i) => {
      const [circle, rune] = run.symbols;
      within(circle.offAcross!, 0, `run ${i}: number across`);
      within(circle.offDown!, 0, `run ${i}: number down`);
      within(circle.height, rune.height, `run ${i}: same height`);
      within(circle.middle, rune.middle, `run ${i}: same middle`);
      within(circle.middle, run.capMiddle, `run ${i}: middle of the capitals`);
      within(rune.left - circle.right, 0.16 * run.fontSize, `run ${i}: gap`);
    });
    // Nothing scrolls sideways.
    expect(await page.locator('app-card-dialog .sheet-body').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  });
}
