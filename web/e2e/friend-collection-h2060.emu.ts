/**
 * H-2060 (SPEC-018 FRND-093, AC 50): a friend's Collection of about 1,700 cards, for two signed-in throwaway accounts on the
 * emulators, at 1440 and 390. Run with `npm run e2e:emulators`; see brain/05-Services/Browser Tests.md.
 *
 * Sample cards only. A loads the Large test set, so A's app knows the generated cards. B owns one copy of one printing of
 * each of its 1,667 cards: B's collection is written as the admin once B's browser is closed, so nothing is synced over it.
 * Back is a test of its own that uses nothing newer than the tiles' `aria-posinset`, so it also runs on older commits.
 */
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { generateLargeSample } from '../src/app/shared/collection/sample-data';
import { environment } from '../src/environments/environment.emulators';
import { pressInPlace, scrollSettled } from './fixtures';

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
