/**
 * H-2177 (SPEC-018 FRND-058; SPEC-014 SEARCH-053, SEARCH-070; SPEC-005 OWN-105): a filter chosen in the phone's Filters sheet is
 * applied and stays after a search, a sort or an earlier filter on a friend's Collection, Decks and Wishlist, at 390. Run with
 * `npm run e2e:emulators`; see brain/05-Services/Browser Tests.md.
 *
 * One throwaway account signs in and loads the Large test set, so its app knows the generated cards; the prices are made up and
 * lie in its browser's cache. The friend is invented and written as the admin: the first 50 generated cards, all on the
 * wishlist too, and the test set's three decks, two of them locked, with three copies of the open one. No card pictures: the test set draws the app's own.
 */
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { generateLargeSample, sampleDeckId } from '../src/app/shared/collection/sample-data';
import { environment } from '../src/environments/environment.emulators';
import { OPEN_DECK_ID, SEEN_RELEASE } from './fixtures';
import { PHONE, PRICE_KEY, SCENARIOS, generatedPrices, listReady, type ListPage } from './phone-filters';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const RUN = Date.now().toString(36);
const T0 = Date.now() - 86_400_000;
const AT = new Date(T0);
const ME = { email: `pf-${RUN}@example.test`, password: ['Pf', RUN, 'z3'].join('-'), name: `Pf${RUN}` };
const FRIEND = { uid: `pf-${RUN}-b`, name: `Pb${RUN}` };

const pageOf = (section: string) => `/friends/${FRIEND.uid}/${section}`;
const COLLECTION: ListPage = { name: 'friend Collection', kind: 'cards', path: pageOf('collection'), from: '/friends', tile: 'app-friend-collection app-collection-tile', count: '#count-line', drawsAll: false, price: true, typed: ['10', '7'] };
const DECKS: ListPage = { name: 'friend Decks', kind: 'decks', path: pageOf('decks'), from: pageOf('collection'), tile: 'app-friend-decks app-deck-tile', count: '#count-line', drawsAll: true, price: false, typed: ['1', '1'] };
const WISHLIST: ListPage = { name: 'friend Wishlist', kind: 'cards', path: pageOf('wishlist'), from: pageOf('collection'), tile: 'app-friend-wishlist app-wishlist-tile', count: '#wish-count', drawsAll: true, price: false, typed: ['10', '7'] };

// ---- the emulators (as in second-press-h2143.emu.ts) ----
type Json = null | string | number | boolean | Date | Json[] | { [k: string]: Json };
const enc = (v: Json): Record<string, unknown> => {
  if (v === null) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  if (typeof v === 'object') return { mapValue: { fields: encMap(v) } };
  if (typeof v === 'number') return { integerValue: String(v) };
  return typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v };
};
const encMap = (o: Record<string, Json>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
async function write(path: string, doc: Record<string, Json>): Promise<void> {
  const r = await fetch(`${FIRESTORE}/${path}`, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: encMap(doc) }) });
  expect(r.ok, `${path}: ${await r.clone().text()}`).toBe(true);
}
const account = () => ({ schemaVersion: 1, createdAt: AT, updatedAt: AT, syncedAt: AT });
const meta = () => ({ schemaVersion: 1, updatedAt: AT, syncedAt: AT });
/** Plain data with no undefined fields. */
const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as Json;

async function writeFriend(): Promise<void> {
  const sample = generateLargeSample(5000);
  const cards = Object.values(sample.catalog.cards).slice(0, 50);
  const at = `users/${FRIEND.uid}`;
  await write(at, { ...account(), username: FRIEND.name });
  await write(`${at}/state/collection`, {
    ...meta(),
    catalogVersion: 'generated',
    cards: Object.fromEntries(
      cards.map((c) => {
        const held = sample.collection.cards[c.cardKey];
        return [c.cardKey, { q: held.quantity, t: T0, p: held.byPrinting }];
      }),
    ),
  });
  await write(`${at}/state/wishlist`, {
    ...meta(),
    entries: Object.fromEntries(
      cards.map((c, i) => [
        `w_pf${String(i).padStart(3, '0')}`,
        { cardKey: c.cardKey, printingId: c.defaultPrintingId, anyPrinting: true, want: 1, fromDecks: {}, createdAt: T0 - i * 1000, updatedAt: T0 - i * 1000 },
      ]),
    ),
  });
  await write(`${at}/state/locks`, {
    ...meta(),
    locks: Object.fromEntries(sample.locks.map((l) => [`d|${l.deckId}`, { lockedAt: T0, t: T0 }])),
  });
  // Three more that a search for "Generated" leaves out, as buildSeed's `extraDecks`.
  const open = sample.decks.find((d) => d.id === OPEN_DECK_ID)!;
  const more = [1, 2, 3].map((n) => ({ ...open, id: sampleDeckId(100 + n), name: `E2E Deck ${n}` }));
  for (const d of [...sample.decks, ...more])
    await write(`${at}/decks/${d.id}`, {
      ...account(), deletedAt: null, name: d.name, format: d.format, source: { kind: 'user' }, sourceFormat: 'manual', notes: '', catalogVersion: 'generated',
      legend: json(d.legend), champion: json(d.champion), main: json(d.main), sideboard: json(d.sideboard), runes: json(d.runes), battlefields: json(d.battlefields),
      copies: json(d.copies ?? {}), copiesUpdatedAt: AT,
    });
}

let context: BrowserContext;
let page: Page;

test.beforeAll(async ({ browser }) => {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ME.email, password: ME.password, returnSecureToken: true }),
  });
  expect(r.ok, await r.clone().text()).toBe(true);
  const { localId: me, idToken } = (await r.json()) as { localId: string; idToken: string };
  await write(`users/${me}`, { ...account(), lastClientVersion: 'web-dev', ...(SEEN_RELEASE ? { lastSeenRelease: SEEN_RELEASE } : {}) });
  const claimed = await fetch(`http://127.0.0.1:5001/${PROJECT}/us-south1/claimUsername`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data: { username: ME.name } }),
  });
  expect(claimed.ok, await claimed.clone().text()).toBe(true);
  await writeFriend();
  await write(`users/${me}/friends/${FRIEND.uid}`, { username: FRIEND.name, since: AT });
  await write(`users/${FRIEND.uid}/friends/${me}`, { username: ME.name, since: AT });

  context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  // Before the app starts, at every load: its own read of the prices would find none here and note that instead.
  await context.addInitScript(
    ([k, v]) => {
      if (location.protocol === 'http:' && location.port !== '9099') localStorage.setItem(k, v);
    },
    [PRICE_KEY, generatedPrices()] as const,
  );
  page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const panel = page.getByRole('dialog');
  await panel.getByRole('textbox', { name: 'Email address' }).fill(ME.email);
  await panel.getByLabel('Password', { exact: true }).fill(ME.password);
  await panel.getByLabel('Password', { exact: true }).press('Enter');
  await expect(panel).toBeHidden();
  await page.getByRole('link', { name: 'Collection' }).first().click();
  await page.getByRole('button', { name: 'Load test data' }).click();
  await page.getByRole('dialog').getByText(/^Large: /).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Load' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  await page.setViewportSize(PHONE);
});
test.afterAll(async () => {
  await context?.close();
});

/** Friends loaded anew, then the friend's page by its links, so Back between them loads nothing. */
async function open(list: ListPage): Promise<void> {
  await page.goto('/friends');
  await page.locator('[data-list="friends"]').getByRole('link', { name: `View ${FRIEND.name}`, exact: true }).click();
  await listReady(page, COLLECTION);
  await expect(page.locator(COLLECTION.tile).first()).toBeVisible();
  if (list === COLLECTION) return;
  await page.locator(`.tab-links a[href="${list.path}"]`).click();
  await expect(page.locator(list.tile).first()).toBeVisible();
  await listReady(page, list);
}

for (const list of [COLLECTION, DECKS, WISHLIST])
  for (const s of SCENARIOS)
    if (!s.prices || list.price)
      test(`H-2177 / FRND-058, SEARCH-053, SEARCH-070 (390) ${list.name}: ${s.title}`, async () => {
        await open(list);
        await s.run(page, list);
      });
