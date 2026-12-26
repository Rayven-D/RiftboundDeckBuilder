/**
 * H-1892: Your Displayed Cards with two fresh accounts on the emulators (SPEC-018 FRND-076, FRND-078 to FRND-084;
 * ACs 41, 43 to 45, 47). Helpers as in friends-two-user.emu.ts.
 *
 * 1. A picks two cards and saves; B sees them on A's tile in that order, the Battlefield turned.
 * 2. A hides the first; after Refresh B sees only the second, and A's picker says why.
 * 3. A removes both; B sees the Legends of A's decks again.
 * 4. The menu and the picker at 1440 and 390.
 * 5. The picker with the keyboard past the 60th tile (SPEC-014 SEARCH-083 (e), H-2060).
 *
 * Run with `npm run e2e:emulators` (playwright.emulators.config.ts); see brain/05-Services/Browser Tests.md.
 */
import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = { headers: { Authorization: 'Bearer owner' } };

/** Short unique names (usernames are at most 20 characters); prefixes differ from the other files'. */
const RUN = Date.now().toString(36);
const A = { email: `da-${RUN}@example.test`, name: `Da${RUN}` };
const B = { email: `db-${RUN}@example.test`, name: `Db${RUN}` };

/** Cards of the Small set (generated catalog, the same for every account; sample-data.ts). `art` = the picture's address. */
const FIRST = { key: 'ashen gambit 31', name: 'Ashen Gambit 31', copy: 'GND-004', art: '/fixture-cards/OGN-003.svg' };
/** A Battlefield. */
const SECOND = { key: 'ashen current 41', name: 'Ashen Current 41', copy: 'GNE-005', art: '/fixture-cards/UNL-008.svg' };
/** The Legends of A's three test decks. */
const LEGEND_ART = ['/fixture-cards/OGN-001.svg', '/fixture-cards/RAD-001.svg', '/fixture-cards/SFD-001.svg'];

// ---- helpers ----

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const dialog = page.getByRole('dialog');
  const codesFor = async () =>
    ((await (await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)).json()) as { oobCodes: { email: string; oobLink: string }[] }).oobCodes.filter(
      (c) => c.email === email,
    );
  const had = (await codesFor()).length; // a second sign-in waits for its own, newer link
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(email);
  // SPEC-010 v0.37 password layout (RJ 2026-12-13): the first press makes the email link the active way, the second sends.
  await dialog.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(dialog.getByLabel('Password', { exact: true })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Email me a sign-in link' }).click();
  let link: string | undefined;
  await expect
    .poll(async () => {
      const codes = await codesFor();
      link = codes.length > had ? codes.pop()?.oobLink : undefined;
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
  // SPEC-010 v0.38 (SYNC-185): an account without a password sets one first; a later sign-in is not asked.
  const setPw = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Set a password' }) });
  if (await setPw.waitFor({ timeout: 8_000 }).then(() => true, () => false)) {
    await setPw.getByLabel('New password', { exact: true }).fill(['E2e', 'pass', '1234'].join('-'));
    await setPw.getByRole('button', { name: 'Save password' }).click();
    await setPw.waitFor({ state: 'hidden' });
  }
}

const contexts: BrowserContext[] = [];
async function newPage(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  contexts.push(ctx);
  return ctx.newPage();
}

async function newUser(browser: Browser, who: { email: string; name: string }): Promise<Page> {
  const page = await newPage(browser);
  await signIn(page, who.email);
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Username').fill(who.name);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: 'Collection' }).first().click();
  await page.getByRole('button', { name: 'Load test data' }).click();
  await page.getByRole('dialog').getByText(/^Small: 1?50 cards$/).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Load' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  return page;
}

const notice = (page: Page) => page.locator('mat-snack-bar-container').last();

const spa = (page: Page, path: string) =>
  page.evaluate((p) => {
    history.pushState({}, '', p);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);

async function doc(path: string): Promise<Record<string, unknown>> {
  const r = await fetch(`${FIRESTORE}/${path}`, ADMIN);
  return ((await r.json()) as { fields?: Record<string, unknown> }).fields ?? {};
}
async function exists(path: string): Promise<boolean> {
  return (await fetch(`${FIRESTORE}/${path}`, ADMIN)).status === 200;
}
async function uidOf(name: string): Promise<string> {
  const f = await doc(`usernames/${name.toLowerCase()}`);
  return (f['uid'] as { stringValue: string }).stringValue;
}
async function owned(uid: string, cardKey: string, copyKey: string): Promise<number> {
  const cards = (await doc(`users/${uid}/state/collection`))['cards'] as { mapValue: { fields: Record<string, unknown> } } | undefined;
  const card = cards?.mapValue.fields[cardKey] as { mapValue: { fields: { p?: { mapValue: { fields: Record<string, { integerValue: string }> } } } } } | undefined;
  return Number(card?.mapValue.fields.p?.mapValue.fields[copyKey]?.integerValue ?? 0);
}
/** `state/sharing` → map[id].h (FRND-040). */
async function hiddenIn(uid: string, map: 'hiddenCards' | 'hiddenDecks', id: string): Promise<boolean> {
  const m = (await doc(`users/${uid}/state/sharing`))[map] as { mapValue: { fields?: Record<string, { mapValue: { fields: { h?: { booleanValue: boolean } } } }> } } | undefined;
  return m?.mapValue.fields?.[id]?.mapValue.fields.h?.booleanValue === true;
}
async function openFriends(page: Page): Promise<void> {
  await spa(page, '/friends');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Friends');
}

const pageMore = (page: Page) => page.locator('.page-actions').getByRole('button', { name: 'More actions', exact: true });
const picker = (page: Page) => page.locator('app-displayed-cards-picker');
const pickerTile = (page: Page, card: { name: string; copy: string }) =>
  picker(page).getByRole('checkbox', { name: `Select ${card.name}, ${card.copy}`, exact: true });
const place = (page: Page, name: string) => picker(page).getByRole('button', { name, exact: true });
const placeName = (n: number, card: { name: string; copy: string }) => `Card ${n} of 3, ${card.name} (${card.copy})`;

/** FRND-078: the 3-dot button, then its only entry. */
async function openPicker(page: Page): Promise<void> {
  await pageMore(page).click();
  await expect(page.getByRole('menuitem')).toHaveCount(1);
  await page.getByRole('menuitem', { name: 'Your Displayed Cards', exact: true }).click();
  await expect(picker(page).getByRole('heading', { name: 'Your Displayed Cards', exact: true })).toBeVisible();
  await expect(picker(page).locator('.places > li')).toHaveCount(3);
  await expect(picker(page).locator('app-collection-tile').first()).toBeVisible();
}

async function save(page: Page): Promise<void> {
  await picker(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(picker(page)).toHaveCount(0);
  await expect(notice(page)).toContainText('Cards saved.');
  await expect(pageMore(page)).toBeFocused();
}

/** The stored picks, in order (FRND-084). */
async function savedPicks(uid: string): Promise<string[]> {
  const cards = (await doc(`users/${uid}/profile/cards`))['cards'] as
    | { arrayValue: { values?: { mapValue: { fields: Record<'cardKey' | 'printingId', { stringValue: string }> } }[] } }
    | undefined;
  return (cards?.arrayValue.values ?? []).map((v) => `${v.mapValue.fields.cardKey.stringValue} ${v.mapValue.fields.printingId.stringValue}`);
}

/** Refresh on A's page (FRND-069), then B's friends list. */
async function refreshA(): Promise<void> {
  await spa(b, `/friends/${uidA}/collection`);
  const refresh = b.getByRole('button', { name: `Refresh ${A.name}'s cards`, exact: true });
  await expect(refresh).toBeEnabled();
  await Promise.all([b.waitForResponse((r) => r.url().includes('getFriendView') && r.request().method() === 'POST' && r.ok()), refresh.click()]);
  await openFriends(b);
}

/** The pictures on A's tile in B's list. */
const tilePictures = (): Locator => b.locator(`li[data-uid="${uidA}"] .pictures app-card-thumb`);
const tileArt = () => tilePictures().locator('img.card-image:not(.dimmed)').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('src')));

// ---- the flows ----

test.describe.configure({ mode: 'serial' });

let a: Page;
let b: Page;
let uidA = '';
let uidB = '';

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  a = await newUser(browser, A);
  b = await newUser(browser, B);
  [uidA, uidB] = [await uidOf(A.name), await uidOf(B.name)];
  // A's cards and decks are in the cloud before B's list asks for them.
  await expect.poll(() => owned(uidA, FIRST.key, FIRST.copy)).toBeGreaterThan(0);
  await expect
    .poll(async () => ((await (await fetch(`${FIRESTORE}/users/${uidA}/decks`, ADMIN)).json()) as { documents?: unknown[] }).documents?.length ?? 0)
    .toBe(3);

  await openFriends(a);
  await a.getByRole('button', { name: 'Add friend' }).first().click();
  await a.getByRole('dialog').getByLabel('Username').fill(B.name);
  await a.getByRole('dialog').getByRole('button', { name: 'Send request' }).click();
  await expect(a.getByRole('dialog')).toBeHidden();
  await openFriends(b);
  await b.locator('[data-list="incoming"] li', { hasText: A.name }).locator('[data-action="accept"]').click();
  await expect(b.locator(`li[data-uid="${uidA}"]`)).toBeVisible();
  await expect.poll(() => exists(`users/${uidB}/friends/${uidA}`)).toBe(true);
});

test.afterAll(async () => {
  for (const c of contexts) await c.close().catch(() => undefined);
});

test('1. FRND-076 (a), (c), FRND-079, FRND-081 (b) / ACs 41, 44: A picks two cards and saves; B sees them on A\'s tile in that order, the Battlefield turned', async () => {
  // No picks yet: the Legends of A's decks.
  await expect.poll(async () => (await tileArt()).sort()).toEqual(LEGEND_ART);

  await openFriends(a);
  await openPicker(a);
  await expect(picker(a).getByText('No cards picked: friends see your decks.', { exact: true })).toBeVisible();
  const search = picker(a).getByRole('searchbox', { name: 'Search', exact: true });
  for (const [i, card] of [FIRST, SECOND].entries()) {
    await search.fill(card.name);
    await expect(picker(a).locator('app-collection-tile')).toHaveCount(3); // its three printings
    await pickerTile(a, card).click();
    await expect(pickerTile(a, card)).toBeChecked();
    await expect(place(a, placeName(i + 1, card))).toBeVisible();
  }
  await save(a);
  expect(await savedPicks(uidA)).toEqual([`${FIRST.key} ${FIRST.copy}`, `${SECOND.key} ${SECOND.copy}`]);

  await refreshA();
  await expect.poll(tileArt).toEqual([FIRST.art, SECOND.art]);
  // FRND-076: only the Battlefield is turned, and its art fills the upright frame.
  await expect(tilePictures().nth(0)).not.toHaveClass(/quarter/);
  await expect(tilePictures().nth(1)).toHaveClass(/quarter/);
  const gap = await tilePictures().nth(1).evaluate((host) => {
    const [h, i] = [host, host.querySelector('img.card-image:not(.dimmed)')!].map((e) => e.getBoundingClientRect());
    return Math.max(Math.abs(h.x - i.x), Math.abs(h.y - i.y), Math.abs(h.width - i.width), Math.abs(h.height - i.height));
  });
  expect(gap).toBeLessThan(1.5);
});

test('2. FRND-080 (f), FRND-084 (b) / AC 45: A hides the first card; after Refresh B sees only the second', async () => {
  await spa(a, '/collection');
  await a.getByRole('searchbox', { name: 'Search', exact: true }).fill(FIRST.name);
  await a.locator('app-collection-tile').getByRole('button', { name: new RegExp(`^${FIRST.name}, ${FIRST.copy}(?![\\da])`) }).click();
  const dialog = a.locator('app-card-dialog');
  await dialog.getByRole('button', { name: 'Hide from friends', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Show to friends', exact: true })).toBeVisible();
  await dialog.locator('.close-button').click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(() => hiddenIn(uidA, 'hiddenCards', FIRST.key)).toBe(true);

  await refreshA();
  await expect.poll(tileArt).toEqual([SECOND.art]);
  expect(await savedPicks(uidA)).toHaveLength(2); // the pick itself stays saved

  await openFriends(a);
  await openPicker(a);
  await expect(place(a, `${placeName(1, FIRST)}, Hidden from friends`)).toBeVisible();
  await expect(place(a, placeName(2, SECOND))).toBeVisible();
});

test('3. FRND-080 (e), FRND-083, FRND-076 (b) / ACs 44, 47: A removes both and saves; B sees the Legends of A\'s decks', async () => {
  // The picker is still open from 2.
  await place(a, `${placeName(1, FIRST)}, Hidden from friends`).click();
  await a.getByRole('menuitem', { name: 'Remove', exact: true }).click();
  await expect(place(a, placeName(2, SECOND))).toBeFocused();
  await a.keyboard.press('Enter');
  await a.getByRole('menuitem', { name: 'Remove', exact: true }).click();
  await expect(picker(a).getByRole('searchbox', { name: 'Search', exact: true })).toBeFocused();
  await expect(picker(a).locator('[data-place]')).toHaveCount(0);
  await save(a);
  expect(await savedPicks(uidA)).toEqual([]);

  await refreshA();
  await expect.poll(async () => (await tileArt()).sort()).toEqual(LEGEND_ART);
});

for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  const phone = size.width <= 640;
  test(`4. FRND-078, FRND-079 (a), FRND-083 / ACs 43, 47: the menu on both tabs and the picker at ${size.width}`, async () => {
    await a.setViewportSize(size);
    for (const tab of ['Trades', 'Friends']) {
      await openFriends(a);
      await a.locator('.friends-tab', { hasText: tab }).click();
      await expect(a.locator('.friends-tab.active')).toContainText(tab);
      const box = (await pageMore(a).boundingBox())!;
      expect([Math.round(box.width), Math.round(box.height)]).toEqual([44, 44]);
      const add = (await a.locator('.add-friend').boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(add.x + add.width);
      expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    }

    await openPicker(a);
    const search = picker(a).getByRole('searchbox', { name: 'Search', exact: true });
    if (phone) await expect(search).not.toBeFocused(); // no keyboard over the cards
    else await expect(search).toBeFocused();
    const slot = picker(a).locator('.places > li').first();
    await picker(a).locator('app-collection-tile').first().getByRole('checkbox').click();
    // Not the tile FIRST, which is hidden from friends since 2.
    await expect(slot.locator('[data-place="0"]')).toBeVisible();
    // The places keep their size and stay where they are while the cards scroll.
    const before = (await slot.boundingBox())!;
    expect([Math.round(before.width), Math.round(before.height)]).toEqual([44, 62]);
    const scrolled = await picker(a).locator('.sheet-body').evaluate((el) => {
      el.scrollTop = 400;
      return el.scrollTop;
    });
    expect(scrolled).toBeGreaterThan(0);
    expect(Math.abs((await slot.boundingBox())!.y - before.y)).toBeLessThan(1);
    await expect(slot).toBeInViewport({ ratio: 1 });
    for (const name of ['Cancel', 'Save']) await expect(picker(a).getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
    // Nothing is wider than the dialog.
    for (const part of ['.top', '.sheet-body', '.add-cards-foot']) {
      expect(await picker(a).locator(part).evaluate((el) => el.scrollWidth - el.clientWidth), part).toBeLessThanOrEqual(0);
    }
    if (phone) {
      const columns = await picker(a).locator('ul.results').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      expect(columns).toBe(3);
    }

    // FRND-081 (c): closes without asking and saves nothing.
    await picker(a).getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(picker(a)).toHaveCount(0);
    await expect(a.locator('app-confirm-dialog')).toHaveCount(0);
    await expect(pageMore(a)).toBeFocused();
    expect(await savedPicks(uidA)).toEqual([]);
  });
}

for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`5. FRND-079, SEARCH-083 (e) / SPEC-014 AC 39 at ${size.width}: the arrows stop at the last tile listed, Tab reaches Show more cards, and Enter there adds 60 with focus on the 61st tile`, async () => {
    await a.setViewportSize(size);
    await openFriends(a);
    await openPicker(a);
    const tiles = picker(a).locator('app-collection-tile');
    const box = (n: number) => tiles.nth(n).getByRole('checkbox');
    const more = picker(a).getByRole('button', { name: 'Show more cards', exact: true });
    await expect(tiles).toHaveCount(60);
    await picker(a).locator('app-card-search button').last().focus();
    await a.keyboard.press('Tab'); // from here on the browser counts focus as the keyboard's
    await box(59).evaluate((b: HTMLElement) => b.focus());
    await a.waitForTimeout(600); // time for cards to be added, if they were
    for (const key of ['ArrowRight', 'ArrowDown']) {
      await a.keyboard.press(key);
      await expect(box(59), key).toBeFocused();
    }
    await expect(tiles).toHaveCount(60);
    await a.keyboard.press('Tab');
    await expect(more).toBeFocused();
    await expect(more).toHaveCSS('opacity', '1');
    await a.keyboard.press('Enter');
    await expect(tiles).toHaveCount(120);
    await expect(box(60)).toBeFocused();
    await a.waitForTimeout(600);
    await expect(tiles).toHaveCount(120);

    await picker(a).getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(picker(a)).toHaveCount(0);
  });
}
