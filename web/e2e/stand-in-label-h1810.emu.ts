/**
 * H-1810, H-1814 (SPEC-018 FRND-072, AC 30; SPEC-019 TRADE-020, AC 32; SPEC-001 CARD-086): the stand-in picture label on a
 * friend's pages and on a trade, for two signed-in accounts on the emulators, at 1440 and 390, dark and light. Run with
 * `npm run e2e:emulators`; see brain/05-Services/Browser Tests.md.
 *
 * The generated test catalog never gets stand-ins, so both accounts own cards of the real snapshot: their documents are
 * written as the admin, as in marks-compat-h1559.emu.ts. The stand-in list `prices/standins` is invented (products 900xxx,
 * made-up prices), written the same way before the tests and deleted after them; the emulator files run one at a time.
 *
 * Ari: 2 × SFD-R01 (a stand-in) and 1 × OGN-007/298 of Fury Rune, both on his wishlist, a deck with 3 Fury Rune. Bea:
 * 2 × OGN-007/298. Riot's pictures are drawn here, so no page asks for them.
 */
import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';
import { SEEN_RELEASE } from './fixtures';
import { ART, SCHEMES, SENTENCE, SIZES, chipFits, chipIn, closeDialog, contrast, dialog, noSideScroll, sentenceUnder } from './stand-in-label';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const RUN = Date.now().toString(36);
const T0 = Date.now() - 86_400_000;
const [FURY, R01, RUNE] = ['fury rune', 'SFD-R01', 'OGN-007/298'];
const LIST = 'prices/standins';
const DECK = '0b7c0000-0000-4000-8000-000000001810';

// ---- the emulators ----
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

/** A whole document, as the admin (the rules let nobody else write the list). */
async function write(path: string, doc: Record<string, Json>): Promise<void> {
  const r = await fetch(`${FIRESTORE}/${path}`, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: encMap(doc) }) });
  expect(r.ok, `${path}: ${await r.clone().text()}`).toBe(true);
}
async function callable(name: string, idToken: string, data: Record<string, Json>): Promise<void> {
  const r = await fetch(`http://127.0.0.1:5001/${PROJECT}/us-south1/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data }),
  });
  expect(r.ok, `${name}: ${await r.clone().text()}`).toBe(true);
}

const at = new Date(T0);
const meta = () => ({ schemaVersion: 1, updatedAt: at, syncedAt: new Date() });

interface User { uid: string; idToken: string; username: string; page: Page }

/** An account with a password, a username, these Fury Runes, one deck and these wishes; its documents only. */
async function account(tag: string, copies: Record<string, number>, wishes: string[]): Promise<Omit<User, 'page'> & { email: string; password: string }> {
  const email = `sl-${tag}-${RUN}@example.test`;
  const password = ['Sl', tag, RUN, 'z3'].join('-');
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  expect(r.ok, await r.clone().text()).toBe(true);
  const { localId: uid, idToken } = (await r.json()) as { localId: string; idToken: string };
  await write(`users/${uid}`, { ...meta(), createdAt: at, lastClientVersion: 'web-dev', ...(SEEN_RELEASE ? { lastSeenRelease: SEEN_RELEASE } : {}) });
  const username = `Sl${tag}${RUN}`.slice(0, 20);
  await callable('claimUsername', idToken, { username });
  const q = Object.values(copies).reduce((a, b) => a + b, 0);
  await write(`users/${uid}/state/collection`, { ...meta(), catalogVersion: 'v', cards: { [FURY]: { q, t: T0, p: copies } } });
  await write(`users/${uid}/state/folders`, { ...meta(), folders: {}, placements: {}, copiesMigratedAt: at });
  await write(`users/${uid}/state/wishlist`, {
    ...meta(),
    entries: Object.fromEntries(
      wishes.map((printingId, i) => [`w_sl000${i}`, { cardKey: FURY, printingId, anyPrinting: false, want: 1, fromDecks: {}, createdAt: T0 - i * 1000, updatedAt: T0 - i * 1000 }]),
    ),
  });
  await write(`users/${uid}/decks/${DECK}`, {
    ...meta(), createdAt: at, deletedAt: null, name: 'Rune deck', format: 'standard', source: { kind: 'user' }, sourceFormat: 'manual', notes: '',
    catalogVersion: 'v', legend: null, champion: null, main: [], sideboard: [], battlefields: [], runes: [{ cardKey: FURY, name: 'Fury Rune', qty: 3 }],
    copies: {}, copiesUpdatedAt: at,
  });
  return { uid, idToken, username, email, password };
}

// ---- the browsers ----
const contexts: BrowserContext[] = [];

/** Signs in with the password, then waits until the app has read the list from Firestore and shows the user's own cards. */
async function signIn(browser: Browser, u: { email: string; password: string }): Promise<Page> {
  const ctx = await browser.newContext({ viewport: SIZES[0][1], reducedMotion: 'reduce', colorScheme: 'dark' });
  contexts.push(ctx);
  await ctx.route(/rgpub\.io/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: ART }));
  await ctx.route(/tcgplayer\.com/, (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto('/decks');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const panel = page.getByRole('dialog');
  await panel.getByRole('textbox', { name: 'Email address' }).fill(u.email);
  await panel.getByLabel('Password', { exact: true }).fill(u.password);
  await panel.getByLabel('Password', { exact: true }).press('Enter');
  await expect(panel).toBeHidden();
  await expect(page.getByText('Rune deck').first()).toBeVisible();
  await page.getByRole('link', { name: 'Collection' }).first().click();
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  const heldId = () =>
    page.evaluate((id) => (JSON.parse(localStorage.getItem('riftPrices.standins') ?? 'null') as { doc?: { s?: Record<string, { id: number }> } } | null)?.doc?.s?.[id]?.id, R01);
  await expect.poll(heldId, { message: 'the app read prices/standins' }).toBe(900033);
  return page;
}

/** The theme, once the site's (near zero) colour transition is over. */
async function theme(page: Page, colorScheme: 'dark' | 'light'): Promise<void> {
  await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
  await page.waitForTimeout(100);
}
/** `check` at both sizes, in both themes, on the page as it is. */
async function everyLook(page: Page, check: (look: string) => Promise<void>): Promise<void> {
  for (const [label, size] of SIZES) {
    await page.setViewportSize(size);
    for (const colorScheme of SCHEMES) {
      await theme(page, colorScheme);
      await check(`${label}-${colorScheme}`);
      await noSideScroll(page);
    }
  }
}
const shot = (page: Page, name: string) => page.screenshot({ path: test.info().outputPath(`${name}.png`) });

/** The words are whole, inside their line and readable. */
async function readable(words: Locator, line: Locator): Promise<void> {
  await expect(words).toBeVisible();
  const [w, l] = [(await words.boundingBox())!, (await line.boundingBox())!];
  expect(w.x).toBeGreaterThanOrEqual(l.x - 1);
  expect(w.x + w.width).toBeLessThanOrEqual(l.x + l.width + 1);
  expect(await contrast(words)).toBeGreaterThanOrEqual(4.5);
}

let ari: User;
let bea: User;

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  await write(LIST, {
    schemaVersion: 1, enabled: true, source: 'tcgcsv', categoryId: 89, buildAt: '2026-12-24T20:06:31.000Z', syncedAt: '2026-12-24T21:00:00.000Z',
    s: { [R01]: { set: 'SFD', number: 'R01', name: 'product 900033', cardKey: FURY, id: 900033, n: 0.3, f: 0.9 } },
    was: {},
    promo: [],
  });
  const a = await account('a', { [R01]: 2, [RUNE]: 1 }, [R01, RUNE]);
  const b = await account('b', { [RUNE]: 2 }, []);
  await write(`users/${a.uid}/friends/${b.uid}`, { username: b.username, since: at });
  await write(`users/${b.uid}/friends/${a.uid}`, { username: a.username, since: at });
  ari = { ...a, page: await signIn(browser, a) };
  bea = { ...b, page: await signIn(browser, b) };
});

test.afterAll(async () => {
  // The other emulator files know no stand-in list; each browser's copy of it goes with its context.
  const gone = await fetch(`${FIRESTORE}/${LIST}`, { method: 'DELETE', headers: ADMIN });
  for (const c of contexts.splice(0)) await c.close().catch(() => undefined);
  expect(gone.ok).toBe(true);
});

test('SPEC-018 FRND-072, AC 30 (1440 and 390, dark and light): a friend’s SFD-R01 has the chip and name on the Collection and Wishlist tiles and the sentence in both details; OGN-007 and the deck page have none', async () => {
  test.setTimeout(300_000);
  const { page } = bea;
  const tiles = (root: string, id: string) => page.locator(root, { has: page.locator(`button.tile[aria-label^="Fury Rune, ${id}"]`) });

  for (const { path, root, seen, names, art } of [
    { path: 'collection', root: 'app-collection-tile', seen: ['app-count-badge .badge'], names: ['Fury Rune, SFD-R01, stand-in picture, 2 copies', 'Fury Rune, OGN-007/298, 1 copy'], art: '.art-frame' },
    { path: 'wishlist', root: '.wish-cell app-wishlist-tile', seen: [], names: ['Fury Rune, SFD-R01, stand-in picture, want 1', 'Fury Rune, OGN-007/298, want 1'], art: '.wish-art app-card-art' },
  ]) {
    await page.goto(`/friends/${ari.uid}/${path}`);
    const [standIn, riot] = [tiles(root, R01), tiles(root, RUNE)];
    await expect(standIn).toHaveCount(1);
    await everyLook(page, async (look) => {
      await expect(standIn.locator('button.tile')).toHaveAccessibleName(names[0]);
      await expect(riot.locator('button.tile')).toHaveAccessibleName(names[1]);
      await chipFits(standIn, seen, `friend ${path} ${look}`);
      await expect(chipIn(riot)).toHaveCount(0);
      await shot(page, `friend-${path}-${look}`);

      await standIn.locator('button.tile').click();
      // FRND-071 (h): the Wishlist's side panel from 64rem; else the dialog or sheet.
      const panel = page.locator('app-friend-wishlist aside.sidebar');
      const wide = (await panel.count()) > 0;
      const details = wide ? panel : dialog(page);
      await expect(details).toBeVisible();
      await sentenceUnder(details, art);
      expect(await contrast(details.locator('.stand-in-note'))).toBeGreaterThanOrEqual(4.5);
      await shot(page, `friend-${path}-details-${look}`);
      if (!wide) await closeDialog(page);
      await riot.locator('button.tile').click();
      await expect(details).toContainText(RUNE);
      await expect(details.getByText(SENTENCE)).toHaveCount(0);
      if (!wide) await closeDialog(page);
    });
  }

  await page.goto(`/friends/${ari.uid}/decks/${DECK}`);
  const card = page.locator('app-deck-card-tile button');
  await expect(card).toHaveCount(1);
  await everyLook(page, async (look) => {
    const none = async (part: Locator) => {
      await expect(part.locator('app-stand-in-chip, .stand-in-note')).toHaveCount(0);
      await expect(part.getByText(/stand-in/i)).toHaveCount(0);
    };
    await expect(card).toHaveAccessibleName(/^Fury Rune/);
    await none(page.locator('main'));
    await shot(page, `friend-deck-${look}`);
    await card.click();
    // FRND-073 (d): the side panel from 64rem (already in <main>), the dialog or sheet below.
    if (await page.locator('.panel').count()) {
      await expect(page.locator('.panel')).toContainText('Fury Rune');
      return;
    }
    await expect(dialog(page)).toContainText('Fury Rune');
    await none(dialog(page));
    await closeDialog(page);
  });
});

test('SPEC-019 TRADE-020, AC 32 (1440 and 390, dark and light): "Stand-in picture" after SFD-R01 in both people’s pickers, on the editor line and on both trade pages; OGN-007 without', async () => {
  test.setTimeout(300_000);
  const column = (page: Page, i: 0 | 1) => page.locator('.column').nth(i);
  const result = (page: Page, id: string) => dialog(page).locator('.result', { hasText: id });

  /** Opens a column's picker at both sizes and checks its results: printing id to its lines. */
  async function pickerShows(page: Page, i: 0 | 1, shows: Record<string, string[]>, name: string): Promise<void> {
    for (const [label, size] of SIZES) {
      await page.setViewportSize(size);
      await column(page, i).locator('.add-cards').click();
      for (const colorScheme of SCHEMES) {
        await theme(page, colorScheme);
        for (const [id, lines] of Object.entries(shows)) {
          await expect(result(page, id).locator('.line')).toHaveText(lines);
          await expect(result(page, id).locator('.face', { hasText: 'Stand-in' })).toHaveCount(0);
          if (lines.includes('Stand-in picture')) await readable(result(page, id).locator('.line').nth(1), result(page, id));
        }
        await expect(dialog(page).locator('app-stand-in-chip')).toHaveCount(0);
        await shot(page, `trade-picker-${name}-${label}-${colorScheme}`);
      }
      await closePicker(page);
    }
  }
  const closePicker = (page: Page) => closeDialog(page, () => dialog(page).getByRole('button', { name: 'Close' }).first().click());
  async function add(page: Page, i: 0 | 1, id: string): Promise<void> {
    await page.setViewportSize(SIZES[0][1]);
    await column(page, i).locator('.add-cards').click();
    await result(page, id).locator('.half--add').click();
    await closePicker(page);
  }
  /** The one line of Sending and of Receiving. */
  async function lines(page: Page, sending: string, receiving: string, name: string): Promise<void> {
    await everyLook(page, async (look) => {
      await expect(column(page, 0).locator('.line .meta')).toHaveText([sending]);
      await expect(column(page, 1).locator('.line .meta')).toHaveText([receiving]);
      const words = page.locator('.column .line .stand-in');
      await expect(words).toHaveCount(1);
      await readable(words, page.locator('.column .line', { has: page.locator('.stand-in') }));
      await expect(page.locator('main app-stand-in-chip')).toHaveCount(0);
      await shot(page, `${name}-${look}`);
    });
  }

  // Ari's new trade: his own cards, then Bea's.
  await ari.page.goto(`/friends/trades/new?with=${bea.uid}`);
  await expect(ari.page.getByRole('heading', { level: 1 })).toHaveText(`Trade with ${bea.username}`);
  await pickerShows(ari.page, 0, { [R01]: [R01, 'Stand-in picture', '2 available'], [RUNE]: [RUNE, '1 available'] }, 'ari-own');
  await pickerShows(ari.page, 1, { [RUNE]: [RUNE, 'Can send 2'] }, 'ari-friend');
  await add(ari.page, 0, R01);
  await add(ari.page, 1, RUNE);
  await lines(ari.page, `${R01}, Stand-in picture, 2 available`, `${RUNE}, 2 available`, 'trade-editor-ari');

  // Bea's side: Ari's cards in her picker and her Receiving.
  await bea.page.goto(`/friends/trades/new?with=${ari.uid}`);
  await expect(bea.page.getByRole('heading', { level: 1 })).toHaveText(`Trade with ${ari.username}`);
  await pickerShows(bea.page, 1, { [R01]: [R01, 'Stand-in picture', 'Can send 2'], [RUNE]: [RUNE, 'Can send 1'] }, 'bea-friend');
  await add(bea.page, 0, RUNE);
  await add(bea.page, 1, R01);
  await lines(bea.page, `${RUNE}, 2 available`, `${R01}, Stand-in picture, 2 available`, 'trade-editor-bea');

  // The trade itself, sent as the app's call sends it; its page for both.
  const tradeId = `Tsl${RUN}`.padEnd(20, '0').slice(0, 20);
  const line = (copyKey: string) => ({ cardKey: FURY, copyKey, count: 1 });
  await callable('proposeTrade', ari.idToken, { tradeId, friendUid: bea.uid, sending: [line(R01)], receiving: [line(RUNE)], emptySide: 'none' });
  await ari.page.goto(`/friends/trades/${tradeId}`);
  await lines(ari.page, `${R01}, Stand-in picture, 2 available`, RUNE, 'trade-page-ari');
  await bea.page.goto(`/friends/trades/${tradeId}`);
  await lines(bea.page, `${RUNE}, 2 available`, `${R01}, Stand-in picture`, 'trade-page-bea');
});
