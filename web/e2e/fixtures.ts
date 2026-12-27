/**
 * Shared setup for the real-browser checks (H-431, H-440). See brain/05-Services/Browser Tests.md.
 *
 * Test data: SPEC-013's Large test set, built in Node by the app's own pure code (`generateLargeSample` and
 * `loadTestData` through `createBrowserStores` over a `MemoryBackend`), the same writes Collection's
 * "Load test data -> Large" makes. The `rift.*` keys are then copied into the page's localStorage. The
 * `test-data-5000` marker makes `CardData` use the generated catalog, so no `/api` server is needed.
 *
 * Sign-in gate: a sync log "signed in, first sync done" (sessionExpected + uid + lastFullSyncAt) opens the
 * SYNC-009 gate at the first frame (`gateState()` reads only the log). Every Firebase request is aborted
 * (`blockFirebase`), so the session restore never runs: nothing reaches an emulator (other sessions run Auth /
 * Firestore emulators on 9099 / 8080 on this PC) or the real project, and the gate stays open.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { loadTestData } from '../src/app/core/test-data/test-data-ops';
import { generateLargeSample, sampleDeckId } from '../src/app/shared/collection/sample-data';
import { TEST_DECK_IDS } from '../src/app/shared/collection/test-data';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { newestDatedRelease } from '../src/app/shared/changelog/whats-new';
export { WHATS_NEW_LEAD } from '../src/app/shared/changelog/whats-new';
import type { StoredCollection, UserDeck, WishlistEntry } from '../src/app/shared/storage/records';

/** The bundled release entries (SPEC-012 LOG-030), read as the app bundles them. */
export const CHANGELOG = JSON.parse(readFileSync(resolve(__dirname, '../src/app/core/changelog/changelog.json'), 'utf8')) as unknown[];

/**
 * SPEC-012 LOG-084 (H-1507): the seeded account has seen the current release, so the What's new dialog stays shut in
 * tests about other things (a session whose restore is blocked uses the cached value, LOG-084 (b)).
 */
export const SEEN_RELEASE = newestDatedRelease(CHANGELOG)?.version ?? null;

/** "Generated Open": the unlocked test deck, all six zones filled (SPEC-013 TEST-025). */
export const OPEN_DECK_ID = TEST_DECK_IDS[2];

export const COLLECTION_KEY = STORAGE_KEYS.collection;

export interface Seed {
  /** Every `rift.*` localStorage entry, as the app would have written it. */
  entries: Record<string, string>;
  collection: StoredCollection;
  decks: UserDeck[];
}

/**
 * The Large test set, plus `extraDecks` own copies of "Generated Open" (named "E2E Deck n") for a long list, and
 * (H-728) `wishlist` Any entries for the first n cards of the generated catalog (Want 1, 2, 3, …).
 */
export async function buildSeed(opts: { extraDecks?: number; wishlist?: number } = {}): Promise<Seed> {
  const backend = new MemoryBackend();
  const now = Date.now();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({
    ...emptySyncLog(),
    uid: 'e2e-local-only-user',
    sessionExpected: true,
    lastFullSyncAt: now,
    lastSyncAt: now,
    lastSeenRelease: SEEN_RELEASE,
  });
  const result = await loadTestData(stores, 'large', () => now, async (n) => generateLargeSample(n));
  if (result !== 'ok') throw new Error(`loadTestData: ${result}`);
  const open = await stores.decks.get(OPEN_DECK_ID);
  if (!open) throw new Error('"Generated Open" test deck missing');
  for (let i = 0; i < (opts.extraDecks ?? 0); i++) {
    const at = new Date(now - (i + 1) * 60_000).toISOString();
    await stores.decks.create({ ...open, id: sampleDeckId(100 + i), name: `E2E Deck ${i + 1}`, createdAt: at, updatedAt: at });
  }
  if (opts.wishlist) {
    const cards = Object.values(generateLargeSample(5000).catalog.cards).slice(0, opts.wishlist);
    const entries: WishlistEntry[] = cards.map((c, i) => {
      const at = new Date(now - i * 60_000).toISOString();
      const id = `w_e2e${String(i).padStart(3, '0')}`;
      return { id, cardKey: c.cardKey, printingId: c.defaultPrintingId, anyPrinting: true, want: i + 1, fromDecks: {}, createdAt: at, updatedAt: at };
    });
    // Raw store: a synced record (nothing pending), so the app never tries to push it to the blocked Firebase.
    await stores.raw.wishlist.save({ schemaVersion: 1, updatedAt: new Date(now).toISOString(), entries });
  }
  const collection = await stores.collection.load();
  if (!collection) throw new Error('collection missing');
  return { entries: Object.fromEntries(backend.data), collection, decks: await stores.decks.list() };
}

/** Aborts every request to Firebase (SDK chunks, emulators, Google hosts) and to `/api`. */
export async function blockFirebase(context: BrowserContext): Promise<void> {
  await context.route(
    (url) =>
      (isLocal(url) && (url.port === '9099' || url.port === '8080')) ||
      (isLocal(url) && /firebase|\/api(\/|$)/i.test(url.pathname)) ||
      /(^|\.)(googleapis\.com|firebaseio\.com|firebaseapp\.com|gstatic\.com|google\.com)$/.test(url.hostname),
    (route) => {
      if (process.env['E2E_LOG_BLOCKED']) console.log(`blocked ${route.request().url()}`);
      return route.abort();
    },
  );
}

/**
 * SPEC-021 PRICE-052 (H-2195): only the price in a card's details leads to TCGplayer. Notes every new page and every
 * request to TCGplayer from now on; the list stays empty where a press on a price must not go there.
 */
export function watchTcgplayer(context: BrowserContext): string[] {
  const seen: string[] = [];
  context.on('page', () => seen.push('a new page'));
  context.on('request', (r) => {
    const { hostname } = new URL(r.url());
    if (/(^|\.)tcgplayer\.com$/.test(hostname)) seen.push(r.url());
  });
  return seen;
}

const isLocal = (url: URL) => url.hostname === 'localhost' || url.hostname === '127.0.0.1';

/** A same-origin static file: no app code runs there, so a page on it reads and writes localStorage like a second tab. */
export const STATIC_PAGE = '/favicon.svg';

/** Replaces the origin's localStorage with the seed (from a page on the static file, before the app starts). */
export async function seedStorage(page: Page, seed: Seed): Promise<void> {
  await page.goto(STATIC_PAGE);
  await page.evaluate((entries) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
  }, seed.entries);
}

/**
 * A real mouse press on the middle of a button that is already in view. For checks of the scroll position: Playwright's
 * own `click()` may scroll the page before it presses (H-1829), which no person's press does.
 */
export async function pressInPlace(page: Page, button: Locator): Promise<void> {
  const b = (await button.boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}

/** H-2122: a press this long after another one in the same place is a new press, not the second half of a double press (400 ms). */
export const pressPauseOver = (page: Page): Promise<void> => page.waitForTimeout(500);

/** H-2124, H-2128: an add's notice, and one that follows a closed dialog, takes no pointer press for its first 600 ms. */
export const noticeSettled = (page: Page): Promise<void> => page.waitForTimeout(700);

/**
 * Dismisses the notice(s) on screen, e.g. the "Couldn't sync." one that blocked Firebase raises; returns whether there
 * was one. It does not wait for a notice that has not shown yet.
 *
 * H-1241: a forced click on the notice's button while it was still coming in (or being replaced) failed with "Element
 * is not visible". A plain click waits until the button is visible and stable; if the notice is swapped or closes in
 * between, the whole step is tried again until no notice is left.
 */
export async function dismissNotice(page: Page): Promise<boolean> {
  const notice = page.locator('mat-snack-bar-container');
  let shown = false;
  await expect(async () => {
    if (await notice.count()) {
      shown = true;
      await notice.locator('button').first().click({ timeout: 2_000 });
    }
    await expect(notice).toHaveCount(0, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  return shown;
}

/** Resolves once `window.scrollY` has not changed for `quietMs` (a smooth scroll has ended). */
export async function scrollSettled(page: Page, quietMs = 400, timeoutMs = 8_000): Promise<number> {
  return page.evaluate(
    ({ quietMs, timeoutMs }) =>
      new Promise<number>((resolve, reject) => {
        const start = performance.now();
        let last = scrollY;
        let since = performance.now();
        const tick = () => {
          const now = performance.now();
          if (scrollY !== last) {
            last = scrollY;
            since = now;
          }
          if (now - since >= quietMs) return resolve(scrollY);
          if (now - start > timeoutMs) return reject(new Error(`scroll did not settle (scrollY ${scrollY})`));
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    { quietMs, timeoutMs },
  );
}
