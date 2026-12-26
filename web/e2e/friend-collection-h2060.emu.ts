/**
 * H-2060 (SPEC-018 FRND-093, AC 50): a friend's Collection of about 1,700 cards, for two signed-in throwaway accounts on the
 * emulators, at 1440 and 390. Run with `npm run e2e:emulators`; see brain/05-Services/Browser Tests.md.
 *
 * Sample cards only. A loads the Large test set, so A's app knows the generated cards. B owns one copy of one printing of
 * each of its 1,667 cards: B's collection is written as the admin once B's browser is closed, so nothing is synced over it.
 * The test of a card data change has two accounts of its own with cards of the real snapshot, since the generated cards never
 * change: their documents are written as the admin, as in stand-in-label-h1810.emu.ts, and so is an invented stand-in list,
 * deleted after it. Riot's pictures are drawn here, so no page asks for them.
 * Back is a test of its own that uses nothing newer than the tiles' `aria-posinset`, so it also runs on older commits.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { generateLargeSample } from '../src/app/shared/collection/sample-data';
import { environment } from '../src/environments/environment.emulators';
import { SEEN_RELEASE, pressInPlace, scrollSettled } from './fixtures';
import { ART } from './stand-in-label';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const RUN = Date.now().toString(36);
const A = { email: `fa-${RUN}@example.test`, name: `Fa${RUN}` };
const B = { email: `fb-${RUN}@example.test`, name: `Fb${RUN}` };
const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

const CARDS = Object.values(generateLargeSample(5000).catalog.cards);
const TOTAL = CARDS.length;
const COUNT = TOTAL.toLocaleString('en-US');

// ---- accounts (as in friends-two-user.emu.ts) ----

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(email);
  // The first press makes the email link the active way, the second sends.
  await dialog.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(dialog.getByLabel('Password', { exact: true })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Email me a sign-in link' }).click();
  let link: string | undefined;
  await expect
    .poll(async () => {
      const codes = (await (await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)).json()) as { oobCodes: { email: string; oobLink: string }[] };
      link = codes.oobCodes.filter((c) => c.email === email).pop()?.oobLink;
      return !!link;
    })
    .toBe(true);
  const sent = new URL(link!);
  const back = new URL(sent.searchParams.get('continueUrl')!);
  for (const k of ['mode', 'oobCode', 'apiKey', 'lang']) {
    const v = sent.searchParams.get(k);
    if (v) back.searchParams.set(k, v);
  }
  await page.goto(back.toString());
  // SYNC-185: an account without a password sets one first.
  const setPw = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Set a password' }) });
  if (await setPw.waitFor({ timeout: 8_000 }).then(() => true, () => false)) {
    await setPw.getByLabel('New password', { exact: true }).fill(['E2e', 'pass', '1234'].join('-'));
    await setPw.getByRole('button', { name: 'Save password' }).click();
    await setPw.waitFor({ state: 'hidden' });
  }
}

const contexts: BrowserContext[] = [];
async function newUser(browser: Browser, who: { email: string; name: string }): Promise<Page> {
  const ctx = await browser.newContext({ viewport: SIZES[0] });
  contexts.push(ctx);
  const page = await ctx.newPage();
  await signIn(page, who.email);
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Username').fill(who.name);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  return page;
}

const spa = (page: Page, path: string) =>
  page.evaluate((p) => {
    history.pushState({}, '', p);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);

async function openFriends(page: Page): Promise<void> {
  await spa(page, '/friends');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Friends');
}
const exists = async (path: string) => (await fetch(`${FIRESTORE}/${path}`, { headers: ADMIN })).status === 200;
async function uidOf(name: string): Promise<string> {
  const r = await fetch(`${FIRESTORE}/usernames/${name.toLowerCase()}`, { headers: ADMIN });
  return ((await r.json()) as { fields: { uid: { stringValue: string } } }).fields.uid.stringValue;
}

/** One copy of the first printing of every card, as the app stores it, written as the admin. */
async function writeCollection(uid: string): Promise<void> {
  const now = { timestampValue: new Date().toISOString() };
  const one = { integerValue: '1' };
  const card = (printingId: string) => ({
    mapValue: { fields: { q: one, t: { integerValue: String(Date.now()) }, p: { mapValue: { fields: { [printingId]: one } } } } },
  });
  const fields = {
    schemaVersion: one,
    updatedAt: now,
    syncedAt: now,
    catalogVersion: { stringValue: 'generated' },
    cards: { mapValue: { fields: Object.fromEntries(CARDS.map((c) => [c.cardKey, card(c.defaultPrintingId)])) } },
  };
  const r = await fetch(`${FIRESTORE}/users/${uid}/state/collection`, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields }) });
  expect(r.ok, await r.clone().text()).toBe(true);
}

/** Hides one card from friends: the whole `state/sharing` document (FRND-040), as the app stores it, written as the admin. */
async function hideCard(uid: string, cardKey: string): Promise<void> {
  const now = { timestampValue: new Date().toISOString() };
  const map = (fields: Record<string, unknown>) => ({ mapValue: { fields } });
  const fields = {
    schemaVersion: { integerValue: '1' },
    updatedAt: now,
    syncedAt: now,
    hiddenDecks: map({}),
    hiddenFolders: map({}),
    hiddenCards: map({ [cardKey]: map({ h: { booleanValue: true }, t: { integerValue: String(Date.now()) } }) }),
  };
  const r = await fetch(`${FIRESTORE}/users/${uid}/state/sharing`, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields }) });
  expect(r.ok, await r.clone().text()).toBe(true);
}

let a: Page;
let uidB = '';

test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  a = await newUser(browser, A);
  await a.getByRole('link', { name: 'Collection' }).first().click();
  await a.getByRole('button', { name: 'Load test data' }).click();
  await a.getByRole('dialog').getByText(/^Large: /).click();
  await a.getByRole('dialog').getByRole('button', { name: 'Load' }).click();
  await expect(a.getByRole('dialog')).toBeHidden();
  const b = await newUser(browser, B);
  const uidA = await uidOf(A.name);
  uidB = await uidOf(B.name);
  await openFriends(a);
  await a.getByRole('button', { name: 'Add friend' }).first().click();
  await a.getByRole('dialog').getByLabel('Username').fill(B.name);
  await a.getByRole('dialog').getByRole('button', { name: 'Send request' }).click();
  await expect(a.getByRole('dialog')).toBeHidden();
  await openFriends(b);
  await b.locator('[data-list="incoming"] li', { hasText: A.name }).locator('[data-action="accept"]').click();
  await expect.poll(() => exists(`users/${uidA}/friends/${uidB}`)).toBe(true);
  await expect(a.locator('[data-list="friends"]').getByText(B.name)).toBeVisible();
  await b.context().close();
  await writeCollection(uidB);
  // FRND-077 (c): A may hold B's view from before the cards; Refresh reads it again (FRND-069).
  await spa(a, `/friends/${uidB}/collection`);
  await a.getByRole('button', { name: `Refresh ${B.name}'s cards`, exact: true }).click();
  await expect(a.locator('app-friend-collection app-collection-tile').first()).toBeVisible();
});
test.afterAll(async () => {
  for (const c of contexts) await c.close().catch(() => undefined);
});

// ---- the page ----

const tiles = () => a.locator('app-friend-collection app-collection-tile');
const tileAt = (pos: number) => a.locator(`app-friend-collection app-collection-tile[aria-posinset="${pos}"]`);
const countLine = () => a.locator('#count-line');

async function openCollection(size: { width: number; height: number }): Promise<void> {
  await a.setViewportSize(size);
  await openFriends(a);
  await a.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await a.locator('[data-list="friends"]').getByRole('link', { name: `View ${B.name}`, exact: true }).click();
  await expect(tiles().first()).toBeVisible();
}

const scroll = async (by: number) => {
  await a.evaluate((y) => scrollBy({ top: y, behavior: 'instant' }), by);
  await scrollSettled(a);
};

/** The grid as drawn: its columns, the distance from row to row, and one tile to count from. */
const grid = () =>
  tiles().evaluateAll((all) => {
    const at = all.map((e) => ({ pos: Number(e.getAttribute('aria-posinset')), top: e.getBoundingClientRect().top })).sort((x, y) => x.pos - y.pos);
    const start = at.findIndex((t, i) => i > 0 && t.top > at[i - 1].top + 1); // a row's first tile
    const cols = at.filter((t) => Math.abs(t.top - at[start].top) < 1).length;
    return { cols, pitch: at[start].top - at[start - 1].top, pos: at[start].pos, top: at[start].top };
  });

/** Scrolls until the tile at `pos` is a third down the window. */
async function scrollToTile(pos: number): Promise<void> {
  const third = Math.round(a.viewportSize()!.height / 3);
  for (let i = 0; i < 5 && (await tileAt(pos).count()) === 0; i++) {
    const g = await grid();
    await scroll(g.top + (Math.floor((pos - 1) / g.cols) - Math.floor((g.pos - 1) / g.cols)) * g.pitch - third);
  }
  await scroll((await tileAt(pos).boundingBox())!.y - third);
}

/** Exactly the tile at `pos` has the focus, in view and clear of the header, the search bar and the phone's tab bar. */
async function expectFocusAt(pos: number): Promise<void> {
  await expect.poll(() => a.evaluate(() => document.activeElement?.closest('app-collection-tile')?.getAttribute('aria-posinset') ?? null)).toBe(String(pos));
  await scrollSettled(a);
  const r = await a.evaluate(() => {
    const rects = (selector: string) =>
      Array.from(document.querySelectorAll(selector))
        .map((e) => e.getBoundingClientRect())
        .filter((x) => x.height > 0);
    const t = document.activeElement!.getBoundingClientRect();
    return {
      top: t.top,
      bottom: t.bottom,
      from: Math.max(...rects('.site-header, .toolbar').map((x) => x.bottom)),
      to: Math.min(innerHeight, ...rects('.tab-bar').map((x) => x.top)),
    };
  });
  expect(r.top, 'below the header and the search bar').toBeGreaterThanOrEqual(r.from - 1);
  expect(r.bottom, 'above the tab bar and the end of the window').toBeLessThanOrEqual(r.to + 1);
}

/** The `getFriendView` calls for B from now on. */
function viewCalls(): string[] {
  const calls: string[] = [];
  a.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('getFriendView') && (r.postData() ?? '').includes(uidB)) calls.push(r.url());
  });
  return calls;
}

for (const size of SIZES) {
  test(`FRND-093 (a) to (d) / AC 50 (${size.width}): only the rows near the view are drawn, the whole list is counted, and the keys and the details reach every card`, async () => {
    const calls = viewCalls();
    await openCollection(size);

    // Drawn, counted, and as tall as all its rows.
    expect(await tiles().count()).toBeLessThan(150);
    await expect(countLine()).toHaveText(`${COUNT} copies of ${COUNT} cards`);
    expect([...new Set(await tiles().evaluateAll((all) => all.map((e) => e.getAttribute('aria-setsize'))))]).toEqual([String(TOTAL)]);
    const g = await grid();
    const rows = Math.ceil(TOTAL / g.cols) * g.pitch;
    const list = await a.locator('app-friend-collection app-tile-rows').evaluate((e) => e.getBoundingClientRect().height);
    expect(Math.abs(list - rows)).toBeLessThanOrEqual(2);
    expect(await a.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(rows);

    // The end of the page.
    await scroll(10_000_000);
    await expect(tileAt(TOTAL)).toBeInViewport({ ratio: 0.5 });
    expect(await tiles().count()).toBeLessThan(150);
    await scroll(-10_000_000);

    // The keys.
    await tileAt(2).locator('[data-entry]').focus();
    await a.keyboard.press('Control+End');
    await expectFocusAt(TOTAL);
    await a.keyboard.press('Control+Home');
    await expectFocusAt(1);

    // The details, from the 5th card to the 100th.
    await tileAt(5).locator('[data-entry]').click();
    const details = a.locator('app-card-dialog');
    await expect(details).toBeVisible();
    const next = details.locator(size.width <= 640 ? '.step-bar' : '.head-actions').getByRole('button', { name: 'Next card', exact: true });
    for (let i = 5; i < 100; i++) await next.click();
    await a.keyboard.press('Escape');
    await expect(details).toHaveCount(0);
    await expectFocusAt(100);

    expect(calls).toEqual([]);
  });
}

for (const size of SIZES) {
  test(`FRND-093 (e) / AC 50 (${size.width}): Back from the Friends page: the 800th tile is where it was, with no new call`, async () => {
    const calls = viewCalls();
    await openCollection(size);
    await scrollToTile(800);
    const before = (await tileAt(800).boundingBox())!.y;
    await pressInPlace(a, a.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /^Friends/ }));
    await expect(a.getByRole('heading', { level: 1 })).toHaveText('Friends');
    await expect(tiles()).toHaveCount(0);
    await a.goBack();
    await expect(a).toHaveURL(new RegExp(`/friends/${uidB}/collection$`));
    await expect(tiles().first()).toBeAttached();
    await scrollSettled(a);
    await expect(tileAt(800)).toBeInViewport();
    expect(Math.abs((await tileAt(800).boundingBox())!.y - before)).toBeLessThanOrEqual(2);
    expect(calls).toEqual([]);
  });
}

for (const size of SIZES) {
  test(`FRND-093 (c) / AC 50 (${size.width}): after Ctrl+End and Ctrl+Home, ArrowRight goes tile by tile past the rows drawn then, and ArrowDown / ArrowUp row by row, always in view and clear of the bars`, async () => {
    await openCollection(size);
    await tileAt(2).locator('[data-entry]').focus();
    await a.keyboard.press('Control+End');
    await expectFocusAt(TOTAL);
    await a.keyboard.press('Control+Home');
    await expectFocusAt(1);
    const { cols } = await grid();
    const drawn = Math.max(...(await tiles().evaluateAll((all) => all.map((e) => Number(e.getAttribute('aria-posinset'))))));
    expect(drawn).toBeLessThan(150);
    const right = drawn + 2 * cols + 1;
    for (let pos = 2; pos <= right; pos++) {
      await a.keyboard.press('ArrowRight');
      await expectFocusAt(pos);
    }
    for (let row = 1; row <= 10; row++) {
      await a.keyboard.press('ArrowDown');
      await expectFocusAt(right + row * cols);
    }
    for (let row = 9; row >= 0; row--) {
      await a.keyboard.press('ArrowUp');
      await expectFocusAt(right + row * cols);
    }
  });
}

// 480 high, so that the page with the skeleton (six tiles) is well over a screen and there is somewhere to scroll to.
for (const cpu of [1, 6]) {
  test(`R-06 (H-798), FRND-093 (375 x 480, CPU / ${cpu}): a user who scrolls while a friend's Collection still shows its skeleton stays there when the cards arrive`, async () => {
    test.setTimeout(180_000);
    const page = await a.context().newPage(); // a fresh start of the app: it holds no view of B
    let answer!: () => void;
    try {
      await page.setViewportSize({ width: 375, height: 480 });
      // B's cards don't arrive before the scroll below.
      const held = new Promise<void>((r) => (answer = r));
      let asked = 0;
      await page.route(/getFriendView/, async (route) => {
        asked++;
        await held;
        await route.continue();
      });
      if (cpu > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: cpu });
      await page.goto(`/friends/${uidB}/collection`);
      const skeleton = page.locator('app-friend-skeleton .card-block');
      const cards = page.locator('app-friend-collection [data-entry]');
      await expect(skeleton).toHaveCount(6, { timeout: 60_000 });
      await expect.poll(() => asked, { timeout: 60_000 }).toBeGreaterThan(0);
      await page.waitForTimeout(1000 * cpu); // the session is restored and the friends list is there

      const at = await page.evaluate(() => {
        const w = window as unknown as { minY: number };
        scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
        const from = (w.minY = scrollY);
        const sample = () => {
          w.minY = Math.min(w.minY, scrollY);
        };
        new MutationObserver(sample).observe(document, { childList: true, subtree: true });
        const frame = () => {
          sample();
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
        return from;
      });
      expect(at, 'the page scrolled while the skeleton showed').toBeGreaterThan(50);
      await expect(skeleton).toHaveCount(6);
      await expect(cards).toHaveCount(0);

      answer();
      await expect(cards.first()).toBeAttached({ timeout: 60_000 });
      await expect(skeleton).toHaveCount(0);
      const end = await scrollSettled(page);
      const minY = await page.evaluate(() => (window as unknown as { minY: number }).minY);
      console.log(`H-798 friend's Collection, CPU / ${cpu}`, JSON.stringify({ at, minY, end }));
      expect(minY).toBe(at);
      expect(end).toBe(at);
    } finally {
      answer?.();
      await page.close();
    }
  });
}

// ---- the card data changes on the open page ----

type Json = null | string | number | boolean | Date | Json[] | { [k: string]: Json };
const enc = (v: Json): Record<string, unknown> =>
  v === null
    ? { nullValue: null }
    : v instanceof Date
      ? { timestampValue: v.toISOString() }
      : Array.isArray(v)
        ? { arrayValue: { values: v.map(enc) } }
        : typeof v === 'object'
          ? { mapValue: { fields: encMap(v) } }
          : typeof v === 'number'
            ? Number.isInteger(v)
              ? { integerValue: String(v) }
              : { doubleValue: v }
            : typeof v === 'boolean'
              ? { booleanValue: v }
              : { stringValue: v };
const encMap = (o: Record<string, Json>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
async function write(path: string, doc: Record<string, Json>): Promise<void> {
  const r = await fetch(`${FIRESTORE}/${path}`, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: encMap(doc) }) });
  expect(r.ok, `${path}: ${await r.clone().text()}`).toBe(true);
}

/** An account with a password and a username that owns one copy of each of these printings; its documents only. */
async function account(tag: string, owned: { cardKey: string; printingId: string }[]) {
  const email = `${tag}-${RUN}@example.test`;
  const password = ['Fc', tag, RUN, 'z3'].join('-');
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  expect(r.ok, await r.clone().text()).toBe(true);
  const { localId: uid, idToken } = (await r.json()) as { localId: string; idToken: string };
  const at = new Date();
  const meta = { schemaVersion: 1, updatedAt: at, syncedAt: at };
  await write(`users/${uid}`, { ...meta, createdAt: at, lastClientVersion: 'web-dev', ...(SEEN_RELEASE ? { lastSeenRelease: SEEN_RELEASE } : {}) });
  const username = `${tag}${RUN}`;
  const claimed = await fetch(`http://127.0.0.1:5001/${PROJECT}/us-south1/claimUsername`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data: { username } }),
  });
  expect(claimed.ok, await claimed.clone().text()).toBe(true);
  await write(`users/${uid}/state/collection`, {
    ...meta,
    catalogVersion: 'v',
    cards: Object.fromEntries(owned.map((o) => [o.cardKey, { q: 1, t: at.getTime(), p: { [o.printingId]: 1 } }])),
  });
  await write(`users/${uid}/state/folders`, { ...meta, folders: {}, placements: {}, copiesMigratedAt: at });
  return { uid, email, password, username };
}

const LIST = 'prices/standins';
const LIST_CACHE = 'riftPrices.standins';
const [FURY, R01] = ['fury rune', 'SFD-R01'];

test('FRND-093 (b), PRICE-145 (1440 and 390): the stand-in list arrives while a friend\'s Collection is open and moves the focused tile to another row: the same card keeps the focus', async ({ browser }) => {
  // SFD-R01 is a stand-in: Riot's data doesn't have it. Without the list it shows beside the card's default printing,
  // OGN-007; with the list it has its own place in its set, here after 23 other cards of the first set.
  const snapshot = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as { cards: { cardKey: string; defaultPrintingId: string }[] };
  const first = snapshot.cards
    .filter((c) => /^OGN-\d{3}\/298$/.test(c.defaultPrintingId) && c.cardKey !== FURY)
    .sort((x, y) => x.defaultPrintingId.localeCompare(y.defaultPrintingId))
    .slice(0, 23);
  const owner = await account('Fo', [...first.map((c) => ({ cardKey: c.cardKey, printingId: c.defaultPrintingId })), { cardKey: FURY, printingId: R01 }]);
  // One card, so the viewer's own Collection loads the card data: only then does the app ask for the list.
  const viewer = await account('Fv', [{ cardKey: first[0].cardKey, printingId: first[0].defaultPrintingId }]);
  const since = new Date();
  await write(`users/${owner.uid}/friends/${viewer.uid}`, { username: viewer.username, since });
  await write(`users/${viewer.uid}/friends/${owner.uid}`, { username: owner.username, since });

  const ctx = await browser.newContext({ viewport: SIZES[0] });
  contexts.push(ctx);
  await ctx.route(/rgpub\.io/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: ART }));
  const page = await ctx.newPage();
  await page.goto('/decks');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const panel = page.getByRole('dialog');
  await panel.getByRole('textbox', { name: 'Email address' }).fill(viewer.email);
  await panel.getByLabel('Password', { exact: true }).fill(viewer.password);
  await panel.getByLabel('Password', { exact: true }).press('Enter');
  await expect(panel).toBeHidden();
  // The app reads the list once and finds none. It asks again when that is over an hour ago (PRICE-145).
  const cached = () => page.evaluate((k) => localStorage.getItem(k), LIST_CACHE);
  await page.getByRole('link', { name: 'Collection' }).first().click();
  await expect(page.locator('app-collection-tile')).toHaveCount(1);
  await expect.poll(cached, { message: 'the app read prices/standins' }).not.toBeNull();
  const none = JSON.parse((await cached())!) as { readAt: number; doc: unknown };
  expect(none.doc).toBeNull();
  const old = JSON.stringify({ ...none, readAt: none.readAt - 2 * 3_600_000 });

  // The network holds the read of the list, and nothing else, until the test lets it go.
  let held: (() => void)[] = [];
  let holding = true;
  await page.route(/127\.0\.0\.1:8080/, async (route) => {
    const body = decodeURIComponent((route.request().postData() ?? '').replace(/%(?![0-9a-f]{2})/gi, '%25'));
    if (holding && body.includes(LIST)) await new Promise<void>((go) => held.push(go));
    await route.continue().catch(() => undefined);
  });

  const all = page.locator('app-friend-collection app-collection-tile');
  const tile = page.locator(`app-friend-collection app-collection-tile:has([data-entry="p:${R01}"])`);
  const pos = async () => Number(await tile.getAttribute('aria-posinset'));
  const top = async () => (await tile.boundingBox())!.y;
  const columns = () => all.evaluateAll((list) => list.filter((e) => Math.abs(e.getBoundingClientRect().top - list[0].getBoundingClientRect().top) < 1).length);
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute('data-entry') ?? document.activeElement?.tagName);

  try {
    await write(LIST, {
      schemaVersion: 1, enabled: true, source: 'tcgcsv', categoryId: 89, buildAt: '2026-12-24T20:06:31.000Z', syncedAt: '2026-12-24T21:00:00.000Z',
      s: { [R01]: { set: 'SFD', number: 'R01', name: 'product 900033', cardKey: FURY, id: 900033, n: 0.3, f: 0.9 } },
      was: {},
      promo: [],
    });
    for (const size of SIZES) {
      [held, holding] = [[], true];
      await page.setViewportSize(size);
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [LIST_CACHE, old]);
      const started = await page.evaluate(() => Date.now());
      await page.goto('/privacy'); // starts the app with the old answer, on a page without cards
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      // Signed in again and synced since then, so Firestore's connection is up before a read on it is held. (The username
      // alone says nothing: it shows from this browser's own log at the first frame.)
      const syncedAt = () => page.evaluate(() => (JSON.parse(localStorage.getItem('rift.syncLog') ?? '{}') as { lastSyncAt?: number | null }).lastSyncAt ?? 0);
      await expect.poll(syncedAt, { message: 'this start of the app has synced' }).toBeGreaterThanOrEqual(started);
      await spa(page, `/friends/${owner.uid}/collection`);
      await expect(all).toHaveCount(24);
      await expect.poll(() => held.length, { message: 'the read of the list is on its way' }).toBeGreaterThan(0);

      // Before: beside OGN-007, not a stand-in yet.
      await expect(tile.locator('app-stand-in-chip')).toHaveCount(0);
      const before = await pos();
      const cols = await columns();
      await tile.locator('[data-entry]').focus();
      expect(await focused()).toBe(`p:${R01}`);
      const topBefore = await top();

      // The list arrives.
      holding = false;
      for (const go of held) go();
      await expect(tile.locator('app-stand-in-chip')).toHaveCount(1);
      await expect.poll(pos).toBe(24);
      expect(before).toBeLessThan(24);
      expect(Math.floor((before - 1) / cols), 'another row').not.toBe(Math.floor(23 / cols));
      expect(await top()).toBeGreaterThan(topBefore + 50);
      await expect(all).toHaveCount(24); // it moved to a row that is drawn
      await expect.poll(focused).toBe(`p:${R01}`);
      await page.waitForTimeout(500); // and it stays there
      expect(await focused()).toBe(`p:${R01}`);
      await expect(tile.locator('[data-entry]')).toHaveAttribute('tabindex', '0');
    }
  } finally {
    holding = false;
    for (const go of held) go();
    // The other emulator files know no stand-in list.
    await fetch(`${FIRESTORE}/${LIST}`, { method: 'DELETE', headers: ADMIN });
  }
});

/**
 * Walks the list from its top to its end, less than a screen at a time. Every tile seen, and at how many stops the page's
 * HTML held one of `words` (upper and lower case alike).
 */
const walk = (words: string[]) =>
  a.evaluate(async (words) => {
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    const seen = new Set<string>();
    const sizes = new Set<string | null>();
    const found: { word: string; scrollY: number }[] = [];
    let last = 0;
    let stops = 0;
    const look = () => {
      for (const host of Array.from(document.querySelectorAll('app-friend-collection app-collection-tile'))) {
        const pos = Number(host.getAttribute('aria-posinset'));
        seen.add(`${pos} ${host.querySelector('[data-entry]')?.getAttribute('data-entry')}`);
        sizes.add(host.getAttribute('aria-setsize'));
        last = Math.max(last, pos);
      }
      const html = document.documentElement.outerHTML.toLowerCase();
      for (const word of words) if (html.includes(word.toLowerCase())) found.push({ word, scrollY });
      stops++;
    };
    scrollTo({ top: 0, behavior: 'instant' });
    for (let i = 0; i < 10; i++) await frame();
    look();
    for (;;) {
      const [from, before] = [scrollY, last];
      scrollBy({ top: Math.round(innerHeight * 0.8), behavior: 'instant' });
      if (scrollY === from) break; // the end of the page
      // The rows ahead are drawn within a few frames; near the end there are none left to wait for.
      for (let i = 0; i < 30 && !document.querySelector(`app-friend-collection app-collection-tile[aria-posinset="${before + 1}"]`); i++) await frame();
      await frame();
      await frame();
      look();
    }
    const tiles = Array.from(seen, (t) => ({ pos: Number(t.split(' ')[0]), id: t.slice(t.indexOf(' ') + 1) })).sort((x, y) => x.pos - y.pos);
    return { tiles, sizes: Array.from(sizes), found, stops };
  }, words);

// Last in the file: from here on B shows one card less.
test('FRND-093 (b), FRND-050 (390): a card B hides from friends is nowhere on the page: not counted, not drawn at any stop from top to end, not found by its name', async () => {
  const hidden = CARDS[Math.floor(TOTAL / 2)];
  const words = [hidden.name, hidden.defaultPrintingId];
  const others = CARDS.filter((c) => c !== hidden);
  // Neither its name nor its id is part of another card's, so finding one of them can only mean this card.
  for (const word of words) {
    expect(others.filter((c) => [c.name, c.cardKey, c.defaultPrintingId].some((x) => x.toLowerCase().includes(word.toLowerCase()))).map((c) => c.name)).toEqual([]);
  }
  const entry = `p:${hidden.defaultPrintingId}`;
  const tile = a.locator(`app-friend-collection [data-entry="${entry}"]`);
  const search = a.locator('app-friend-collection').getByRole('searchbox', { name: 'Search', exact: true });
  const html = async () => (await a.content()).toLowerCase();

  // Before: it is there, further down than what is drawn at the start, and this test's way of looking finds it.
  await openCollection(SIZES[1]);
  await expect(countLine()).toHaveText(`${COUNT} copies of ${COUNT} cards`);
  await expect(tile).toHaveCount(0);
  await search.fill(hidden.name);
  await expect(tiles()).toHaveCount(1);
  await expect(tile).toHaveCount(1);
  for (const word of words) expect(await html()).toContain(word.toLowerCase());
  await search.fill('');
  await expect(tiles().first()).toHaveAttribute('aria-setsize', String(TOTAL));

  // B hides it; A presses Refresh, on phones in the menu (FRND-069).
  await hideCard(uidB, hidden.cardKey);
  await a.locator('.friend-header .more').click();
  await a.getByRole('menuitem', { name: 'Refresh', exact: true }).click();
  const left = TOTAL - 1;
  const count = left.toLocaleString('en-US');
  await expect(countLine()).toHaveText(`${count} copies of ${count} cards`);
  await expect(tiles().first()).toHaveAttribute('aria-setsize', String(left));

  // The whole list: every other card once, at every position, and no trace of this one.
  const seen = await walk(words);
  expect(seen.stops).toBeGreaterThan(50);
  expect(seen.sizes).toEqual([String(left)]);
  expect(seen.tiles.map((t) => t.pos)).toEqual(Array.from({ length: left }, (_, i) => i + 1));
  expect(new Set(seen.tiles.map((t) => t.id)).size).toBe(left);
  expect(seen.tiles.map((t) => t.id)).not.toContain(entry);
  expect(seen.tiles.map((t) => t.id).sort()).toEqual(others.map((c) => `p:${c.defaultPrintingId}`).sort());
  expect(seen.found).toEqual([]);

  // Its name finds nothing.
  await search.fill(hidden.name);
  await expect(a.getByText(`No cards match “${hidden.name}”.`, { exact: true })).toBeVisible();
  await expect(tiles()).toHaveCount(0);
});
