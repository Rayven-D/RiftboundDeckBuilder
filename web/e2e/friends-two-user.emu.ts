/**
 * RJ 2026-12-08 ("2 dummy accounts running through adding / trading / deleting and just all friends functionality"):
 * every friends flow the app has, driven by two fresh accounts on the emulators, at 1440 x 900, as the users do it.
 * SPEC-018 (Friends and Visibility) and SPEC-019 (Trades); the counter / accept happy path is trades-two-user.emu.ts.
 *
 * 1. Requests: send, decline (silent), send, cancel, send, accept (FRND-005, FRND-010, FRND-013, FRND-014, FRND-020).
 * 2. Friend pages and hiding: a card (collection and wishlist) and a deck, hide and show again (FRND-041, 043, 050,
 *    052, 055, 057, 069).
 * 2b. Card details on the friend pages (FRND-071, ACs 26 to 28; H-1471) at 1440 and 390.
 * 2d. A friend's Collection and Decks keep search, filter and sort through Back and a reload (FRND-058 (b); H-1880) at
 *    1440 and 390.
 * 3. Trades: one declined, one cancelled by the sender; collections unchanged (TRADE-031, 033, 035, 111, 113, 018).
 * 3b. Buttons and links on every friends and trade screen are 44 px tall on a touch phone (FRND-006; H-1888).
 * 4. Remove friend with an open trade (FRND-022, FRND-023, FRND-067 (b), FRND-092, TRADE-130).
 * 4b. Removal by the other side while the viewer's friend page is open (FRND-023, FRND-067 (b); H-939).
 * 5. Account deletion of a friend with an open trade (FRND-090, FRND-091, TRADE-131, SYNC-096).
 *
 * Run with `npm run e2e:emulators` (playwright.emulators.config.ts); see brain/05-Services/Browser Tests.md.
 */
import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';
import { pressPauseOver } from './fixtures';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = { headers: { Authorization: 'Bearer owner' } };

/** Short unique names (usernames are at most 20 characters); prefixes differ from the trade file's. */
const RUN = Date.now().toString(36);
const A = { email: `fa-${RUN}@example.test`, name: `Fa${RUN}` };
const B = { email: `fb-${RUN}@example.test`, name: `Fb${RUN}` };

/** Cards of the Small set both own (generated catalog, the same for every account; see trades-two-user.emu.ts). */
const GIVE = { key: 'ashen gambit 31', name: 'Ashen Gambit 31', copy: 'GND-004' };
const GET = { key: 'bright hauler 22', name: 'Bright Hauler 22', copy: 'GNC-113' };
/** The card B hides (collection and wishlist). */
const HIDE = GIVE;
/** A collection tile of `card` (the tile's accessible name starts with the card name). */
const tileOf = (page: Page, card: { name: string }) => page.locator('app-collection-tile').getByRole('button', { name: new RegExp(`^${card.name}(?!\\d)`) });

// ---- helpers (as in trades-two-user.emu.ts) ----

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
const confirmDialog = (page: Page) => page.locator('app-confirm-dialog');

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
interface TradeRec {
  id: string;
  status: string;
  cancelReason: string | null;
  parties: string[];
}
/** A Firestore REST value (only the kinds read here). */
interface FsValue {
  stringValue?: string;
  arrayValue?: { values?: FsValue[] };
}
/** Every trade naming `uid` (admin list of `trades`). */
async function tradesOf(uid: string): Promise<TradeRec[]> {
  const r = (await (await fetch(`${FIRESTORE}/trades?pageSize=300`, ADMIN)).json()) as { documents?: { name: string; fields: Record<string, FsValue> }[] };
  return (r.documents ?? [])
    .map((d) => ({
      id: d.name.split('/').pop()!,
      status: d.fields['status']?.stringValue ?? '',
      cancelReason: d.fields['cancelReason']?.stringValue ?? null,
      parties: (d.fields['parties']?.arrayValue?.values ?? []).map((v) => v.stringValue ?? ''),
    }))
    .filter((t) => t.parties.includes(uid));
}

async function counts(uidA: string, uidB: string): Promise<number[]> {
  return [await owned(uidA, GIVE.key, GIVE.copy), await owned(uidA, GET.key, GET.copy), await owned(uidB, GIVE.key, GIVE.copy), await owned(uidB, GET.key, GET.copy)];
}

async function openFriends(page: Page): Promise<void> {
  await spa(page, '/friends');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Friends');
}
async function openTrades(page: Page): Promise<void> {
  await openFriends(page);
  await page.locator('.friends-tab', { hasText: 'Trades' }).click();
  await expect(page.locator('.friends-tab.active')).toContainText('Trades');
}

/** FRND-010: Add friend → Username → Send request; the dialog closes and the notice shows. */
async function sendRequest(page: Page, to: string): Promise<void> {
  await openFriends(page);
  await page.getByRole('button', { name: 'Add friend' }).first().click();
  await page.getByRole('dialog').getByLabel('Username').fill(to);
  await page.getByRole('dialog').getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(notice(page)).toContainText(`Request sent to ${to}.`);
  await expect(page.locator('[data-list="outgoing"]')).toContainText(`Waiting for ${to}`);
}

/** Picks one printing in the trade picker that `button` opens. */
async function pick(page: Page, button: string, card: { name: string; copy: string }): Promise<void> {
  const open = page.getByRole('button', { name: button });
  await expect(open).not.toHaveAttribute('aria-disabled', 'true');
  await open.click();
  const picker = page.getByRole('dialog');
  await picker.getByRole('searchbox').fill(card.name);
  await picker.getByRole('button', { name: new RegExp(`${card.name} \\(${card.copy}`) }).first().click();
  await picker.getByRole('button', { name: 'Close' }).first().click(); // H-1191: the head's Close (the footer has one too)
  await expect(page.getByRole('dialog')).toBeHidden();
}

/** TRADE-004 (a): from the friends list, a two-sided trade (GIVE for GET); returns the new trade's id. */
async function proposeTrade(page: Page, myUid: string, friend: string): Promise<string> {
  const before = new Set((await tradesOf(myUid)).map((t) => t.id));
  await openFriends(page);
  await page.locator('[data-list="friends"]').getByRole('link', { name: `Trade with ${friend}` }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Trade with ${friend}`);
  await pick(page, 'Add your cards', GIVE);
  await pick(page, `Add ${friend}'s cards`, GET);
  await page.getByRole('button', { name: 'Review trade' }).click();
  await pressPauseOver(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Send trade' }).click();
  await expect(notice(page)).toContainText(`Trade sent to ${friend}.`);
  let id = '';
  await expect
    .poll(async () => {
      id = (await tradesOf(myUid)).find((t) => !before.has(t.id))?.id ?? '';
      return id;
    })
    .not.toBe('');
  return id;
}

async function tradeStatus(id: string, uid: string): Promise<TradeRec | undefined> {
  return (await tradesOf(uid)).find((t) => t.id === id);
}

// ---- the flows ----

test.describe.configure({ mode: 'serial' });

let a: Page;
let b: Page;
let uidA = '';
let uidB = '';

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  a = await newUser(browser, A);
  b = await newUser(browser, B);
  [uidA, uidB] = [await uidOf(A.name), await uidOf(B.name)];
});

test.afterAll(async () => {
  for (const c of contexts) await c.close().catch(() => undefined);
});

test('1. FRND-005 / 010 / 013 / 014 / 020: request declined (silent), request cancelled, request accepted; both lists', async () => {
  test.setTimeout(240_000);
  const req = `friendRequests/${uidA}_${uidB}`;

  // FRND-005 (d): no friends yet.
  await openFriends(a);
  await expect(a.getByText('No friends yet.', { exact: true })).toBeVisible();

  // Send → B sees it (FRND-015, FRND-005 (c) tab count) → B declines (FRND-013: silent, request deleted).
  await sendRequest(a, B.name);
  await expect.poll(() => exists(req)).toBe(true);
  await openFriends(b);
  const incoming = b.locator('[data-list="incoming"] li', { hasText: A.name });
  await expect(incoming).toContainText('wants to be friends');
  await expect(b.locator('.friends-tab', { hasText: 'Friends' }).locator('.tab-count')).toHaveText('1');
  await incoming.locator('[data-action="decline"]').click();
  await expect(b.locator('[data-list="incoming"]')).toHaveCount(0);
  await expect.poll(() => exists(req)).toBe(false);
  // The request just leaves A's outgoing list, with no message (FRND-013, §11.14).
  await expect(a.locator('[data-list="outgoing"]')).toHaveCount(0);
  await expect(a.locator('mat-snack-bar-container', { hasText: 'declined' })).toHaveCount(0);
  await expect(a.locator('[data-list="friends"]')).toHaveCount(0);

  // Send again → A cancels before B answers (FRND-014): gone on both sides.
  await sendRequest(a, B.name);
  await expect(b.locator('[data-list="incoming"] li', { hasText: A.name })).toBeVisible();
  await a.locator('[data-list="outgoing"] [data-action="cancel"]').click();
  await expect(a.locator('[data-list="outgoing"]')).toHaveCount(0);
  await expect(b.locator('[data-list="incoming"]')).toHaveCount(0);
  await expect.poll(() => exists(req)).toBe(false);

  // Send again → B accepts (FRND-013, FRND-020): both lists, both edges, the request deleted.
  await sendRequest(a, B.name);
  await b.locator('[data-list="incoming"] li', { hasText: A.name }).locator('[data-action="accept"]').click();
  await expect(notice(b)).toContainText(`You're now friends with ${A.name}.`);
  await expect(b.locator('[data-list="friends"]').getByText(A.name)).toBeVisible();
  await expect(a.locator('[data-list="friends"]').getByText(B.name)).toBeVisible();
  await expect(a.locator('[data-list="outgoing"]')).toHaveCount(0);
  await expect(b.locator('[data-list="incoming"]')).toHaveCount(0);
  await expect.poll(() => exists(req)).toBe(false);
  expect(await exists(`users/${uidA}/friends/${uidB}`)).toBe(true);
  expect(await exists(`users/${uidB}/friends/${uidA}`)).toBe(true);
  expect(((await doc(`users/${uidA}/friends/${uidB}`))['username'] as { stringValue: string }).stringValue).toBe(B.name);

  // FRND-011 (d): a request to a friend is refused under the field; the dialog stays open.
  await a.getByRole('button', { name: 'Add friend' }).first().click();
  await a.getByRole('dialog').getByLabel('Username').fill(B.name);
  await a.getByRole('dialog').getByRole('button', { name: 'Send request' }).click();
  await expect(a.getByRole('dialog')).toContainText(`You're already friends with ${B.name}.`);
  await a.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(a.getByRole('dialog')).toBeHidden();
});

test('2. FRND-041 / 043 / 050 / 052 / 055 / 069: A sees B\'s collection, decks and wishlist; B hides a card and a deck, then shows them', async () => {
  test.setTimeout(300_000);
  // B wishes for HIDE (so it is on B's wishlist) and notes the first deck.
  await b.getByRole('link', { name: 'Wishlist' }).first().click();
  await b.getByRole('button', { name: /Add cards/ }).first().click();
  await b.getByRole('dialog').getByRole('button', { name: new RegExp(`Add.*${HIDE.name}`) }).first().click();
  await b.keyboard.press('Escape');
  await expect(b.getByRole('button', { name: /, want 1/ }).first()).toBeVisible();
  await expect.poll(async () => JSON.stringify(await doc(`users/${uidB}/state/wishlist`)).includes(HIDE.key)).toBe(true);
  await spa(b, '/decks');
  await b.locator('app-deck-tile a').first().click();
  await expect(b).toHaveURL(/\/decks\/[^/]+$/);
  const deckId = new URL(b.url()).pathname.split('/').pop()!;
  const deckLink = (page: Page) => page.locator(`app-deck-tile a[href="/friends/${uidB}/decks/${deckId}"]`);

  // A opens B's pages (FRND-025, FRND-058): read-only header; the card, the deck and the wish are there.
  await openFriends(a);
  await a.locator('[data-list="friends"] li', { hasText: B.name }).getByRole('link', { name: `View ${B.name}`, exact: true }).click();
  await expect(a).toHaveURL(new RegExp(`/friends/${uidB}/collection$`));
  await expect(a.getByRole('heading', { level: 1 })).toContainText(B.name);
  await expect(a.locator('.read-only')).toHaveText('Read-only'); // F7 (H-1423): the chip and Refresh only
  // FRND-077 (c): the page shows the view B's tile loaded when they became friends, before B's wish; Refresh (FRND-069).
  await a.getByRole('button', { name: `Refresh ${B.name}'s cards` }).click();
  const search = a.getByRole('searchbox', { name: 'Search', exact: true });
  await search.fill(HIDE.name);
  await expect(tileOf(a, HIDE).first()).toBeVisible();
  await a.locator('.tab-link', { hasText: 'Decks' }).click();
  await expect(deckLink(a)).toHaveCount(1);
  await a.locator('.tab-link', { hasText: 'Wishlist' }).click();
  await expect(a.locator('.wish-cell', { hasText: HIDE.name })).toHaveCount(1);
  await expect(a.locator('.wish-cell', { hasText: HIDE.name }).locator('.owned-chip')).toContainText('Owned by you'); // FRND-056

  // B hides the card from the Collection card dialog (FRND-043, FRND-046) and the deck from More actions (FRND-041).
  await spa(b, '/collection');
  await b.getByRole('searchbox', { name: 'Search', exact: true }).fill(HIDE.name);
  await tileOf(b, HIDE).first().click();
  await expect(b.getByRole('dialog').getByRole('button', { name: 'Hide from friends' })).toBeVisible(); // C30: no helper line
  await b.getByRole('dialog').getByRole('button', { name: 'Hide from friends' }).click();
  await expect(notice(b)).toContainText('Hidden from friends.');
  await expect(b.getByRole('dialog').getByRole('button', { name: 'Show to friends' })).toBeVisible();
  await b.getByRole('dialog').getByRole('button', { name: 'Close' }).first().click();
  await expect(b.getByRole('dialog')).toBeHidden();
  await spa(b, `/decks/${deckId}`);
  await b.getByRole('button', { name: 'More actions', exact: true }).click();
  await b.getByRole('menuitem', { name: 'Hide from friends' }).click();
  await expect(notice(b)).toContainText('Hidden from friends.');
  await expect(b.getByText('Hidden from friends', { exact: true }).first()).toBeVisible();
  // FRND-040: the owner's state/sharing reaches the cloud.
  await expect.poll(() => hiddenIn(uidB, 'hiddenCards', HIDE.key)).toBe(true);
  await expect.poll(() => hiddenIn(uidB, 'hiddenDecks', deckId)).toBe(true);

  // A: the view is a snapshot (FRND-069); Refresh → the card is gone from collection and wishlist, the deck from Decks.
  await a.locator('.tab-link', { hasText: 'Collection' }).click();
  await a.getByRole('button', { name: `Refresh ${B.name}'s cards` }).click();
  await search.fill(HIDE.name);
  await expect(a.getByText(`No cards match “${HIDE.name}”.`)).toBeVisible();
  await expect(tileOf(a, HIDE)).toHaveCount(0);
  await a.locator('.tab-link', { hasText: 'Decks' }).click();
  await expect(deckLink(a)).toHaveCount(0);
  await a.locator('.tab-link', { hasText: 'Wishlist' }).click();
  await expect(a.locator('.wish-cell', { hasText: HIDE.name })).toHaveCount(0);
  // The hidden deck's address shows the gone state, not the deck (FRND-057).
  await spa(a, `/friends/${uidB}/decks/${deckId}`);
  await expect(a.getByText('No longer shared.')).toBeVisible(); // F10 (H-1423)

  // B shows both again; A refreshes and sees them.
  await spa(b, `/decks/${deckId}`);
  await b.getByRole('button', { name: 'More actions', exact: true }).click();
  await b.getByRole('menuitem', { name: 'Show to friends' }).click();
  await expect(notice(b)).toContainText('Shown to friends.');
  await spa(b, '/collection');
  await b.getByRole('searchbox', { name: 'Search', exact: true }).fill(HIDE.name);
  await tileOf(b, HIDE).first().click();
  await b.getByRole('dialog').getByRole('button', { name: 'Show to friends' }).click();
  await expect(notice(b)).toContainText('Shown to friends.');
  await b.getByRole('dialog').getByRole('button', { name: 'Close' }).first().click();
  await expect.poll(() => hiddenIn(uidB, 'hiddenCards', HIDE.key)).toBe(false);
  await expect.poll(() => hiddenIn(uidB, 'hiddenDecks', deckId)).toBe(false);

  await spa(a, `/friends/${uidB}/collection`);
  await a.getByRole('button', { name: `Refresh ${B.name}'s cards` }).click();
  await search.fill(HIDE.name);
  await expect(tileOf(a, HIDE).first()).toBeVisible();
  await a.locator('.tab-link', { hasText: 'Decks' }).click();
  await expect(deckLink(a)).toHaveCount(1);
  await a.locator('.tab-link', { hasText: 'Wishlist' }).click();
  await expect(a.locator('.wish-cell', { hasText: HIDE.name })).toHaveCount(1);
});

/** OWN-171 (b): the art at full strength: the full state, the dimmed copy not shown, `filter: none`, opacity 1. */
async function expectFullArt(scope: Locator): Promise<void> {
  const r = await scope.locator('app-card-art').first().evaluate((host) => {
    const art = host.querySelector('.art')!;
    const img = host.querySelector<HTMLElement>('.card-image:not(.dimmed)');
    const dim = host.querySelector<HTMLElement>('.dimmed');
    return {
      cls: [...art.classList].filter((c) => /^art--(full|partial|none)$/.test(c)),
      dimShown: dim ? getComputedStyle(dim).display !== 'none' : false,
      filter: img ? getComputedStyle(img).filter : 'none',
      opacity: img ? getComputedStyle(img).opacity : '1',
      frameDim: !!host.closest('.art-frame--dim'),
    };
  });
  expect(r).toEqual({ cls: ['art--full'], dimShown: false, filter: 'none', opacity: '1', frameDim: false });
}

/** The card details' Previous / Next: the head's from 40rem, the step bar's on phones (FRND-071 (f), COLL-136 (d)). */
function stepButton(dlg: Locator, phone: boolean, name: 'Previous card' | 'Next card'): Locator {
  return dlg.locator(phone ? '.step-bar' : '.head-actions').getByRole('button', { name, exact: true });
}

/** The open details' title starts the pressed tile's accessible name ("<card name>, ..."). */
async function expectTitle(dlg: Locator, label: string): Promise<void> {
  await expect.poll(async () => {
    const t = ((await dlg.locator('h2').first().textContent()) ?? '').trim();
    return t !== '' && (label === t || label.startsWith(`${t},`));
  }).toBe(true);
}

test('2b. FRND-071 / ACs 26 to 28: card details on a friend\'s collection, deck and wishlist, read-only, Previous / Next, full colour, at 1440 and 390', async () => {
  test.setTimeout(300_000);
  // B wishes for GET too (a second wishlist entry to step to); A refreshes the view once.
  await spa(b, '/wishlist');
  await b.getByRole('button', { name: /Add cards/ }).first().click();
  await b.getByRole('dialog').getByRole('button', { name: new RegExp(`Add.*${GET.name}`) }).first().click();
  await b.keyboard.press('Escape');
  await expect.poll(async () => JSON.stringify(await doc(`users/${uidB}/state/wishlist`)).includes(GET.key)).toBe(true);
  await spa(a, `/friends/${uidB}/collection`);
  await a.getByRole('button', { name: `Refresh ${B.name}'s cards` }).click();
  await expect(a.locator('app-collection-tile').first()).toBeVisible();
  const bState = async () => JSON.stringify([await doc(`users/${uidB}/state/collection`), await doc(`users/${uidB}/state/wishlist`), await doc(`users/${uidB}/state/decks`)]);
  const before = await bState();
  // FRND-071 (d): no getFriendView call is made by opening, stepping or closing the details.
  const calls: string[] = [];
  a.on('request', (r) => {
    if (/getFriendView/.test(r.url())) calls.push(r.url());
  });

  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const phone = size.width <= 640;
    await a.setViewportSize(size);

    // AC 26: a friend's collection.
    await spa(a, `/friends/${uidB}/collection`);
    const tiles = a.locator('app-collection-tile button[data-entry]');
    await expect(tiles.first()).toBeVisible();
    // FRND-025 / AC 36 (H-1885): the actions are on the title row; on a phone the links start about 119 px down (a one-line name of 44 px).
    const [title, more] = [(await a.locator('.friend-header h1').boundingBox())!, (await a.locator('.friend-header .more').boundingBox())!];
    expect(Math.abs(title.y + title.height / 2 - (more.y + more.height / 2))).toBeLessThan(4);
    await expect(a.locator('.friend-header .refresh')).toBeVisible({ visible: !phone });
    if (phone) {
      const [header, links] = [(await a.locator('.friend-header').boundingBox())!, (await a.locator('.tab-links').boundingBox())!];
      expect(links.y - header.y - title.height).toBeLessThanOrEqual(80);
    }
    let n0 = calls.length;
    const labels = await tiles.evaluateAll((bs) => bs.slice(0, 3).map((x) => x.getAttribute('aria-label') ?? ''));
    const ids = await tiles.evaluateAll((bs) => bs.slice(0, 3).map((x) => x.getAttribute('data-entry')));
    await tiles.nth(1).click();
    let dlg = a.locator('app-card-dialog');
    await expectTitle(dlg, labels[1]);
    await expectFullArt(dlg);
    await expect(dlg.locator('app-card-facts')).toBeVisible();
    await expect(dlg.getByRole('heading', { name: 'Where they are' })).toBeVisible();
    for (const absent of ['Move…', 'Remove from folder', 'Delete from collection', 'Hide from friends']) {
      await expect(dlg.getByRole('button', { name: absent })).toHaveCount(0);
    }
    await expect(dlg.getByText('Decks that need this card')).toHaveCount(0);
    await expect(dlg.getByRole('combobox')).toHaveCount(0); // no Tags field
    if (phone) {
      await expect(dlg.locator('.head-actions').getByRole('button', { name: 'Next card' })).toBeHidden();
      await expect(stepButton(dlg, phone, 'Next card')).toHaveText(/Next/);
    }
    await stepButton(dlg, phone, 'Previous card').click();
    await expectTitle(dlg, labels[0]);
    await expect(stepButton(dlg, phone, 'Previous card')).toBeDisabled();
    await a.keyboard.press(']');
    await expectTitle(dlg, labels[1]);
    await stepButton(dlg, phone, 'Next card').click();
    await expectTitle(dlg, labels[2]);
    await expectFullArt(dlg);
    await dlg.locator('.close-button').click();
    await expect(dlg).toHaveCount(0);
    await expect(a.locator(`app-collection-tile button[data-entry="${ids[2]}"]`)).toBeFocused();
    expect(calls.length).toBe(n0);

    // AC 27: the friend's deck list still opens the deck; a card of the deck opens its read-only details.
    await spa(a, `/friends/${uidB}/decks`);
    // MEASURE only: which deck is first, and when each of B's decks was last changed.
    await expect(a.locator('app-deck-tile a').first()).toBeVisible();
    const order = await a.locator('app-deck-tile').evaluateAll((ts) => ts.map((x) => (/Generated (Locked [AB]|Open)/.exec(x.textContent ?? '') ?? ['?'])[0]));
    const saved = await b.evaluate(() =>
      Object.keys(localStorage)
        .map((k) => localStorage.getItem(k) ?? '')
        .filter((v) => v.startsWith('{') && /"name":"Generated (Locked [AB]|Open)"/.test(v))
        .map((v) => JSON.parse(v) as { id?: string; name?: string; createdAt?: string; updatedAt?: string })
        .filter((d) => d.id && d.name)
        .map((d) => [d.name, d.createdAt, d.updatedAt].join(' | ')),
    );
    console.log(`MEASURE ${size.width}: order ${order.join(', ')}; ${saved.sort().join('; ')}`);
    await a.locator('app-deck-tile a').first().click();
    await expect(a).toHaveURL(new RegExp(`/friends/${uidB}/decks/[^/]+$`));
    const deckUrl = a.url();
    const cards = a.locator('app-deck-card-tile button');
    await expect(cards.first()).toBeVisible();
    n0 = calls.length;
    const cardLabels = await cards.evaluateAll((bs) => bs.slice(0, 2).map((x) => x.getAttribute('aria-label') ?? ''));
    const tileState = await cards.first().locator('app-card-art .art').evaluate((x) => [...x.classList].find((c) => /^art--/.test(c) && c !== 'art--landscape'));
    await cards.first().click();
    // FRND-073 (d): the side panel from 64rem, the sheet below.
    dlg = a.locator(phone ? 'app-deck-card-dialog' : '.panel');
    await expectTitle(dlg, cardLabels[0]);
    await expectFullArt(dlg);
    await expect(dlg.locator('.lead').first()).toContainText(/\d+ of \d+ available/);
    await expect(dlg.locator('app-card-facts')).toBeVisible();
    for (const absent of ['Your printings', 'Other decks using this card', 'This deck', 'Fill with free copies', 'Move here', 'Add to wishlist']) {
      await expect(dlg.getByText(absent, { exact: true })).toHaveCount(0);
    }
    await expect(dlg.locator('a[href^="/collection"]')).toHaveCount(0);
    // The tile behind keeps its own state.
    expect(await cards.first().locator('app-card-art .art').evaluate((x) => [...x.classList].find((c) => /^art--/.test(c) && c !== 'art--landscape'))).toBe(tileState);
    if (phone) {
      await expect(stepButton(dlg, phone, 'Previous card')).toBeDisabled();
      await stepButton(dlg, phone, 'Next card').click();
      await expectTitle(dlg, cardLabels[1]);
      await expectFullArt(dlg);
      // Back closes the sheet and stays on the deck page.
      await a.goBack();
      await expect(dlg).toHaveCount(0);
      expect(a.url()).toBe(deckUrl);
    } else {
      await cards.nth(1).click();
      await expectTitle(dlg, cardLabels[1]);
      await expectFullArt(dlg);
      await expect(a.getByRole('dialog')).toHaveCount(0);
      await expect(cards.nth(1)).toHaveAttribute('aria-current', 'true');
    }
    expect(calls.length).toBe(n0);

    // AC 28 and AC 38 (FRND-071 (h)): the friend's wishlist, the side panel from 64rem, the sheet below.
    await spa(a, `/friends/${uidB}/wishlist`);
    const wishes = a.locator('.wish-cell app-wishlist-tile button');
    await expect(wishes).toHaveCount(2);
    n0 = calls.length;
    await wishes.first().click();
    dlg = a.locator(phone ? 'app-friend-wish-dialog' : 'app-friend-wishlist aside.sidebar');
    await expect(dlg).toBeVisible();
    await expect(a.getByRole('dialog')).toHaveCount(phone ? 1 : 0);
    await expectFullArt(dlg);
    await expect(dlg).toContainText('Wants 1');
    await expect(dlg).toContainText('Any printing');
    await expect(dlg.locator('app-card-facts')).toBeVisible();
    await expect(dlg.locator('app-wishlist-stepper, select')).toHaveCount(0);
    await expect(dlg.getByText('Needed for')).toHaveCount(0);
    await expect(dlg.getByRole('button', { name: /Remove/ })).toHaveCount(0);
    const first = ((await dlg.locator('h2').textContent()) ?? '').trim();
    if (phone) {
      await expect(stepButton(dlg, phone, 'Previous card')).toBeDisabled();
      await stepButton(dlg, phone, 'Next card').click();
      await expect(dlg.locator('h2')).not.toHaveText(first);
      await expect(stepButton(dlg, phone, 'Next card')).toBeDisabled();
    } else {
      await wishes.nth(1).click();
      await expect(dlg.locator('h2')).not.toHaveText(first);
      await expect(wishes.nth(1)).toHaveAttribute('aria-current', 'true');
    }
    await a.keyboard.press('[');
    await expect(dlg.locator('h2')).toHaveText(first);
    if (phone) {
      await dlg.locator('.close-button').click();
      await expect(dlg).toHaveCount(0);
    } else {
      await dlg.getByRole('button', { name: 'Clear selection' }).click();
      await expect(dlg.locator('h2')).toHaveCount(0);
    }
    await expect(wishes.first()).toBeFocused();
    expect(calls.length).toBe(n0);
    await a.screenshot({ path: test.info().outputPath(`frnd-071-${size.width}.png`) });
  }
  // Nothing was written to B's data.
  expect(await bState()).toBe(before);
  await a.setViewportSize({ width: 1440, height: 900 });
});

test('2c. FRND-070 (e) / FRND-C6 (H-1462): Add to my decks on a friend deck reads "Added to your decks. N copies moved in." with Open and Undo', async () => {
  test.setTimeout(240_000);
  await spa(a, `/friends/${uidB}/decks`);
  await a.locator('app-deck-tile a').first().click();
  await expect(a).toHaveURL(new RegExp(`/friends/${uidB}/decks/[^/]+$`));
  await a.getByRole('button', { name: 'More actions' }).first().click();
  await a.getByRole('menuitem', { name: 'Add to my decks' }).click();
  const snack = a.locator('mat-snack-bar-container');
  await expect(snack).toContainText(/Added to your decks\.( \d+ hidden cards? weren't copied\.)? \d+ cop(y|ies) moved in\./);
  await expect(snack.getByRole('button', { name: 'Open' })).toBeVisible();
  await expect(snack.getByRole('button', { name: 'Undo' })).toBeVisible();
});

test('2d. FRND-058 (b) (H-1880): search, filter and sort on B\'s Collection, and a search on B\'s Decks, are still there after Back and a reload; on phones Back closes the open Filters sheet first (1440 and 390)', async () => {
  test.setTimeout(300_000);
  const cards = a.locator('app-friend-collection app-collection-tile button[data-entry]');
  const cardNames = () => cards.evaluateAll((bs) => bs.map((x) => x.getAttribute('aria-label')));
  // FRND-093 (H-2060): only the rows near the view are in the page; each tile says how many the whole list has.
  const firstCard = a.locator('app-friend-collection app-collection-tile').first();
  const decks = a.locator(`app-friend-decks app-deck-tile a[href^="/friends/${uidB}/decks/"]`);
  const deckLinks = () => decks.evaluateAll((as) => [...new Set(as.map((x) => x.getAttribute('href')))]);
  const cardSearch = a.locator('app-friend-collection').getByRole('searchbox', { name: 'Search', exact: true });
  const deckSearch = a.locator('app-friend-decks').getByRole('searchbox', { name: 'Search decks by name', exact: true });
  const section = (name: string) => a.locator('.tab-links').getByRole('link', { name, exact: true });
  const address = () => {
    const u = new URL(a.url());
    return { path: u.pathname, ...Object.fromEntries(u.searchParams) };
  };
  // The Small set (sample-data.ts): 10 Haulers with 3 printings each, 3 of them in the set GND.
  const SET = 'Generated 4 (GND)';

  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const phone = size.width <= 640;
    await a.setViewportSize(size);
    await openFriends(a); // off B's pages, so B's Collection starts without a query
    await a.locator('[data-list="friends"]').getByRole('link', { name: `View ${B.name}`, exact: true }).click();
    await expect(cards.first()).toBeVisible();
    await expect(cardSearch).toHaveValue('');
    expect(Number(await firstCard.getAttribute('aria-setsize'))).toBeGreaterThan(30);

    // Search.
    await cardSearch.fill('Hauler');
    await expect(firstCard).toHaveAttribute('aria-setsize', '30');
    const collection = `/friends/${uidB}/collection`;
    await expect.poll(address).toEqual({ path: collection, q: 'Hauler' });
    const filtersButton = a.locator('app-friend-collection .filters-button');
    const sheet = a.locator('app-card-filters-sheet');
    if (phone) {
      // Back closes the open sheet only; the page and its search stay.
      const before = await cardNames();
      await filtersButton.click();
      await expect(sheet).toBeVisible();
      await a.goBack();
      await expect(sheet).toHaveCount(0);
      expect(address()).toEqual({ path: collection, q: 'Hauler' });
      await expect(cardSearch).toHaveValue('Hauler');
      expect(await cardNames()).toEqual(before);
    }

    // Filter.
    if (phone) {
      await filtersButton.click();
      await sheet.getByRole('checkbox', { name: SET, exact: true }).click();
      await sheet.locator('.footer .show').click();
      await expect(sheet).toHaveCount(0);
    } else {
      await a.locator('app-friend-collection .filter-button[data-group="set"]').click();
      const option = a.getByRole('menuitemcheckbox').filter({ has: a.getByText(SET, { exact: true }) });
      await option.click();
      await expect(option).toHaveAttribute('aria-checked', 'true');
      await a.keyboard.press('Escape');
      await expect(a.getByRole('menu')).toHaveCount(0);
    }
    await expect(cards).toHaveCount(9);
    const bySet = await cardNames();

    // Sort.
    if (phone) {
      await a.locator('app-friend-collection .sort-button').click();
      await a.getByRole('menuitemradio', { name: 'Copies', exact: true }).click();
    } else {
      await a.locator('app-friend-collection .sort-select').click();
      await a.getByRole('option', { name: 'Copies', exact: true }).click();
    }
    const query = { path: collection, q: 'Hauler', set: 'GND', sort: 'copies' };
    await expect.poll(address).toEqual(query);
    await expect.poll(cardNames).not.toEqual(bySet);
    const shown = await cardNames();
    expect([...shown].sort()).toEqual([...bySet].sort()); // the same nine cards in another order

    /** The page as it was left: the box, the filter, the sort, and the very same cards in the same order. */
    const expectKept = async () => {
      await expect(cards).toHaveCount(9);
      expect(await cardNames()).toEqual(shown);
      await expect(cardSearch).toHaveValue('Hauler');
      if (phone) await expect(filtersButton).toHaveAttribute('aria-label', 'Filters, 1 active');
      else {
        await expect(a.locator('app-friend-collection .filter-button[data-group="set"]')).toContainText('1 selected');
        await expect(a.locator('app-friend-collection .sort-select')).toContainText('Copies');
      }
      expect(address()).toEqual(query);
    };

    // To B's Decks by the section link, and Back.
    await section('Decks').click();
    await expect(decks.first()).toBeVisible();
    await expect(cards).toHaveCount(0);
    expect(address()).toEqual({ path: `/friends/${uidB}/decks` });
    await a.goBack();
    await expectKept();
    await a.reload();
    await expectKept();
    if (phone) {
      // With all three set, Back still closes the sheet first.
      await filtersButton.click();
      await expect(sheet.getByRole('checkbox', { name: SET, exact: true })).toHaveAttribute('aria-checked', 'true');
      await a.goBack();
      await expect(sheet).toHaveCount(0);
      await expectKept();
    }

    // B's Decks with a search: two of the three test decks.
    await section('Decks').click();
    await expect(deckSearch).toHaveValue('');
    await expect.poll(async () => (await deckLinks()).length).toBeGreaterThanOrEqual(3);
    await deckSearch.fill('Locked');
    await expect.poll(async () => (await deckLinks()).length).toBe(2);
    const found = await deckLinks();
    const deckQuery = { path: `/friends/${uidB}/decks`, q: 'Locked' };
    await expect.poll(address).toEqual(deckQuery);
    const expectDecksKept = async () => {
      await expect.poll(deckLinks).toEqual(found);
      await expect(deckSearch).toHaveValue('Locked');
      expect(address()).toEqual(deckQuery);
    };
    if (phone) {
      const deckSheet = a.locator('app-deck-filters-dialog');
      await a.locator('app-friend-decks').getByRole('button', { name: 'Filters', exact: true }).click();
      await expect(deckSheet).toBeVisible();
      await a.goBack();
      await expect(deckSheet).toHaveCount(0);
      await expectDecksKept();
    }
    await section('Wishlist').click();
    await expect(a.locator('app-friend-wishlist')).toBeVisible();
    await expect(decks).toHaveCount(0);
    await a.goBack();
    await expectDecksKept();
    await a.reload();
    await expectDecksKept();
  }
  await a.setViewportSize({ width: 1440, height: 900 });
});

test('3. TRADE-031 / 033 / 035 / 111 / 113: a trade B declines and a trade A cancels; nothing moves', async () => {
  test.setTimeout(300_000);
  const before = await counts(uidA, uidB);

  // Declined: A proposes, B reviews and declines (TRADE-033 confirm).
  const t1 = await proposeTrade(a, uidA, B.name);
  expect((await tradeStatus(t1, uidA))?.status).toBe('pending');
  await openTrades(b);
  await b.locator('[data-list="trades-you"]').getByRole('link', { name: /^Review/ }).click();
  await expect(b.getByRole('heading', { level: 1 })).toHaveText(`Trade from ${A.name}`);
  await b.locator('.bar-actions .decline').click();
  await expect(confirmDialog(b)).toContainText(`Decline ${A.name}'s trade?`);
  await pressPauseOver(b);
  await confirmDialog(b).getByRole('button', { name: 'Decline trade' }).click();
  await expect(notice(b)).toContainText('Trade declined.');
  await expect(notice(a)).toContainText(`${B.name} declined your trade.`);
  await expect.poll(async () => (await tradeStatus(t1, uidA))?.status).toBe('declined');
  await openTrades(b);
  await expect(b.locator('[data-list="trades-history"] li').first()).toContainText('You declined');
  await openTrades(a);
  await expect(a.locator('[data-list="trades-history"] li').first()).toContainText('Declined') // FRND-C15 (H-1423);

  // Cancelled: A proposes, then cancels from Waiting for friends (TRADE-018 confirm).
  const t2 = await proposeTrade(a, uidA, B.name);
  await openTrades(a);
  const row = a.locator('[data-list="trades-friends"] li', { hasText: B.name });
  await row.getByRole('button', { name: `Cancel trade with ${B.name}` }).click();
  await expect(confirmDialog(a)).toContainText('Cancel this trade?');
  await expect(confirmDialog(a)).toContainText(`${B.name} won't be able to accept it.`);
  await pressPauseOver(a);
  await confirmDialog(a).getByRole('button', { name: 'Cancel trade' }).click();
  await expect(notice(a)).toContainText('Trade cancelled.');
  await expect(notice(b)).toContainText(`${A.name} cancelled the trade.`);
  await expect.poll(async () => (await tradeStatus(t2, uidA))?.status).toBe('cancelled');
  expect((await tradeStatus(t2, uidA))?.cancelReason).toBe('byProposer');
  await expect(a.locator('[data-list="trades-friends"]')).toHaveCount(0);
  await openTrades(a);
  await expect(a.locator('[data-list="trades-history"] li').first()).toContainText('You cancelled');
  await openTrades(b);
  await expect(b.locator('[data-list="trades-history"] li').first()).toContainText('Cancelled') // FRND-C15 (H-1423);
  await expect(b.locator('[data-list="trades-you"]')).toHaveCount(0);

  // TRADE-035: nothing moved for either trade.
  expect(await counts(uidA, uidB)).toEqual(before);
});

/**
 * FRND-006: the buttons and links in the page's content that are under 44 px tall (icon-only buttons: or under 44 px
 * wide). A link stretched over its tile counts as the tile.
 */
async function smallTargets(page: Page): Promise<string[]> {
  return page.locator('main').evaluate((main) =>
    [...main.querySelectorAll<HTMLElement>('a[href], button')].flatMap((el) => {
      const own = el.getBoundingClientRect();
      if (own.width <= 1 || own.height <= 1 || getComputedStyle(el).visibility === 'hidden' || el.closest('footer')) return [];
      const stretched = getComputedStyle(el, '::after').position === 'absolute' && getComputedStyle(el).position === 'static';
      const box = stretched ? el.offsetParent!.getBoundingClientRect() : own;
      const iconOnly = !(el.textContent ?? '').trim() && !!el.querySelector('app-icon');
      if (box.height >= 43.5 && (!iconOnly || box.width >= 43.5)) return [];
      return [`${el.getAttribute('aria-label') ?? el.textContent?.trim()} (${el.className}): ${Math.round(box.width)} x ${Math.round(box.height)}`];
    }),
  );
}

test('3b. FRND-006 / AC 49 (H-1888): at 390 x 844 with touch no button or link on the friends and trade screens is under 44 px tall', async ({ browser }) => {
  test.setTimeout(300_000);
  const id = await proposeTrade(b, uidB, A.name); // waits for A: Decline, Counter and Accept show
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  contexts.push(ctx);
  const t = await ctx.newPage();
  await signIn(t, A.email);
  expect(await t.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
  const small: Record<string, string[]> = {};
  const measure = async (name: string, path: string, ready: Locator) => {
    await spa(t, path);
    await expect(ready.first()).toBeVisible();
    small[name] = await smallTargets(t);
  };
  await measure('friends', '/friends', t.locator('[data-list="friends"] li'));
  await measure('trades', '/friends/trades', t.locator('[data-list="trades-you"] li'));
  await measure('trade', `/friends/trades/${id}`, t.locator('.bar-actions .decline'));
  await t.locator('.bar-actions .counter').click();
  await expect(t.getByRole('button', { name: 'Add your cards' })).toBeVisible();
  small['editor'] = await smallTargets(t);
  await measure('collection', `/friends/${uidB}/collection`, t.locator('app-collection-tile'));
  await measure('wishlist', `/friends/${uidB}/wishlist`, t.locator('app-wishlist-tile'));
  await measure('decks', `/friends/${uidB}/decks`, t.locator('app-friend-decks app-deck-tile'));
  const deck = (await t.locator(`app-friend-decks app-deck-tile a[href^="/friends/${uidB}/decks/"]`).first().getAttribute('href'))!;
  await measure('deck', deck, t.locator('app-deck-card-tile'));
  expect(small).toEqual({ friends: [], trades: [], trade: [], editor: [], collection: [], wishlist: [], decks: [], deck: [] });

  // Leave no open trade behind for the next flow.
  await openTrades(b);
  await b.locator('[data-list="trades-friends"]').getByRole('button', { name: `Cancel trade with ${A.name}` }).click();
  await pressPauseOver(b);
  await confirmDialog(b).getByRole('button', { name: 'Cancel trade' }).click();
  await expect.poll(async () => (await tradeStatus(id, uidB))?.status).toBe('cancelled');
  await ctx.close();
});

test('4. FRND-022 / 023 / 067 (b) / 092, TRADE-130: A removes B with a trade open; both lists, both pages, the trade cancelled', async () => {
  test.setTimeout(240_000);
  const before = await counts(uidA, uidB);
  const t3 = await proposeTrade(a, uidA, B.name);
  await openFriends(b);
  await expect(b.locator('[data-list="friends"]').getByText(A.name)).toBeVisible();

  await openFriends(a);
  await a.getByRole('button', { name: `More for ${B.name}` }).click();
  await a.getByRole('menuitem', { name: 'Remove friend' }).click();
  await expect(confirmDialog(a)).toContainText(`Remove ${B.name}?`);
  await expect(confirmDialog(a)).toContainText("You'll stop seeing each other's collections, decks and wishlists.");
  await expect(confirmDialog(a)).toContainText(`Your open trades with ${B.name} will be cancelled.`);
  await pressPauseOver(a);
  await confirmDialog(a).getByRole('button', { name: 'Remove' }).click();
  await expect(notice(a)).toContainText(`${B.name} was removed from your friends.`);

  // Both lists update (B's with no message), both edges are gone.
  await expect(a.getByText('No friends yet.', { exact: true })).toBeVisible();
  await expect(b.getByText('No friends yet.', { exact: true })).toBeVisible();
  await expect(b.locator('mat-snack-bar-container', { hasText: 'removed' })).toHaveCount(0);
  await expect.poll(() => exists(`users/${uidA}/friends/${uidB}`)).toBe(false);
  await expect.poll(() => exists(`users/${uidB}/friends/${uidA}`)).toBe(false);

  // TRADE-130: the open trade is cancelled as 'unfriended'; History reads so on both sides; nothing moved.
  await expect.poll(async () => (await tradeStatus(t3, uidA))?.status).toBe('cancelled');
  expect((await tradeStatus(t3, uidA))?.cancelReason).toBe('unfriended');
  await openTrades(a);
  await expect(a.locator('[data-list="trades-history"] li').first()).toContainText("Cancelled: you're no longer friends");
  await expect(a.locator('[data-list="trades-friends"]')).toHaveCount(0);
  await openTrades(b);
  await expect(b.locator('[data-list="trades-history"] li').first()).toContainText("Cancelled: you're no longer friends");
  await expect(b.locator('[data-list="trades-you"]')).toHaveCount(0);
  expect(await counts(uidA, uidB)).toEqual(before);

  // FRND-023 / FRND-067 (b): A's cached view of B is dropped; B's pages say "no longer friends" (and B's of A's).
  await spa(a, `/friends/${uidB}/collection`);
  // FRND-067 (b) / F8 (H-1423): the h1 names them when the edge is still cached, else "You're not friends."; A's own removal deleted the edge, so either is right.
  await expect(a.getByRole('heading', { level: 1, name: new RegExp(`^You're not friends( with ${B.name})?\\.$`) })).toBeVisible();
  await expect(a.getByRole('main').getByRole('link', { name: 'Back to Friends' }).last()).toBeVisible();
  await expect(a.locator('app-collection-tile')).toHaveCount(0);
  await spa(b, `/friends/${uidA}/collection`);
  await expect(b.getByRole('heading', { level: 1, name: /^You're not friends/ })).toBeVisible();
});

test('4b. FRND-023 / 067 (b) (H-939): B removes A while A has B\'s page open; A\'s open and reopened pages say "no longer friends"', async () => {
  test.setTimeout(180_000);
  // Friends again (B accepts).
  await sendRequest(a, B.name);
  await openFriends(b);
  await b.locator('[data-list="incoming"] li', { hasText: A.name }).locator('[data-action="accept"]').click();
  await expect(b.locator('[data-list="friends"]').getByText(A.name)).toBeVisible();

  // A opens B's collection (the view is cached, FRND-068).
  await spa(a, `/friends/${uidB}/collection`);
  await expect(a.getByRole('button', { name: `Refresh ${B.name}'s cards` })).toBeVisible();
  await expect(a.locator('app-collection-tile').first()).toBeVisible();

  // B removes A (the other side); A's page stays open.
  await b.getByRole('button', { name: `More for ${A.name}` }).click();
  await b.getByRole('menuitem', { name: 'Remove friend' }).click();
  await pressPauseOver(b);
  await confirmDialog(b).getByRole('button', { name: 'Remove' }).click();
  await expect(notice(b)).toContainText(`${A.name} was removed from your friends.`);
  await expect.poll(() => exists(`users/${uidA}/friends/${uidB}`)).toBe(false);

  // The open page drops the cached view and shows FRND-067 (b), not B's cards.
  const gone = a.getByRole('heading', { level: 1, name: new RegExp(`^You're not friends( with ${B.name})?\\.$`) });
  await expect(gone).toBeVisible();
  await expect(a.locator('app-collection-tile')).toHaveCount(0);
  await expect(a.getByText(/^As of /)).toHaveCount(0);
  // Reopened (another section, then from the Friends page): still FRND-067 (b).
  await spa(a, `/friends/${uidB}/wishlist`);
  await expect(gone).toBeVisible();
  await openFriends(a);
  await expect(a.locator('[data-list="friends"]')).toHaveCount(0);
  await spa(a, `/friends/${uidB}/collection`);
  await expect(gone).toBeVisible();
  await expect(a.locator('app-collection-tile')).toHaveCount(0);
});

test('5. FRND-090 / 091, TRADE-131, SYNC-096: B deletes the account with a trade open; A loses the friend, the name is free', async ({ browser }) => {
  test.setTimeout(300_000);
  // Friends again (B accepts), with an open trade.
  await sendRequest(a, B.name);
  await openFriends(b);
  await b.locator('[data-list="incoming"] li', { hasText: A.name }).locator('[data-action="accept"]').click();
  await expect(a.locator('[data-list="friends"]').getByText(B.name)).toBeVisible();
  const t4 = await proposeTrade(a, uidA, B.name);
  // A request from B to a third party would also go; B has none. A pending request from A? None (accepted).

  // Deleting needs a sign-in in the last 5 minutes (SYNC-095): B signs in again on a fresh device.
  await b.context().close();
  const b2 = await newPage(browser);
  await signIn(b2, B.email);
  await expect(b2.locator('.account-trigger').first()).toContainText(B.name);
  await b2.locator('.account-trigger').first().click();
  await b2.getByRole('menuitem', { name: 'Account Information' }).click();
  await b2.getByRole('dialog').getByRole('button', { name: 'Delete account and data' }).click();
  await pressPauseOver(b2);
  const del = b2.locator('app-delete-account-dialog');
  await del.getByLabel('Type delete to confirm').fill('delete');
  await pressPauseOver(b2);
  await del.getByRole('button', { name: 'Delete account' }).click();
  await expect(notice(b2)).toContainText('Your account and its data were deleted.', { timeout: 90_000 });

  // FRND-090: both edges, the username claim, and B's requests are gone; the open trade is cancelled and anonymised.
  await expect.poll(() => exists(`usernames/${B.name.toLowerCase()}`)).toBe(false);
  await expect.poll(() => exists(`users/${uidA}/friends/${uidB}`)).toBe(false);
  expect(await exists(`users/${uidB}/friends/${uidA}`)).toBe(false);
  expect(await exists(`friendRequests/${uidA}_${uidB}`)).toBe(false);
  expect(await exists(`friendRequests/${uidB}_${uidA}`)).toBe(false);
  const t = await tradeStatus(t4, uidA);
  expect(t?.status).toBe('cancelled');
  expect(t?.cancelReason).toBe('accountDeleted');
  expect(t?.parties).not.toContain(uidB);

  // FRND-091: A's list loses B; B's pages say "no longer friends"; A's History reads "Cancelled: account deleted".
  await openFriends(a);
  await expect(a.locator('[data-list="friends"]')).toHaveCount(0);
  await expect(a.getByText('No friends yet.', { exact: true })).toBeVisible();
  // FRND-023 / FRND-091 (H-939): the view A cached while building the trade is dropped; B's page shows FRND-067 (b).
  await spa(a, `/friends/${uidB}/collection`);
  await expect(a.getByRole('heading', { level: 1, name: /^You're not friends/ }), "FRND-091: a deleted friend's page shows FRND-067 (b)").toBeVisible();
  await expect(a.locator('app-collection-tile')).toHaveCount(0);
  await expect(a.getByText(/^As of /)).toHaveCount(0);
  await openTrades(a);
  const last = a.locator('[data-list="trades-history"] li').first();
  await expect(last).toContainText('Cancelled: account deleted');
  await expect(last).toContainText('Deleted account'); // TRADE-131: the other party's name

  // The username is free (FRND-090 deletes the claim): asking for it finds no one.
  await openFriends(a);
  await a.getByRole('button', { name: 'Add friend' }).first().click();
  await a.getByRole('dialog').getByLabel('Username').fill(B.name);
  await a.getByRole('dialog').getByRole('button', { name: 'Send request' }).click();
  await expect(a.getByRole('dialog')).toContainText('No one has that username.');
  await a.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
});
