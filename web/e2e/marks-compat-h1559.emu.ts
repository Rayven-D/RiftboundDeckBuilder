/**
 * H-1559, H-1553 (SPEC-010 0.44 SYNC-189, SYNC-190, SYNC-118; SPEC-015 0.11 COPY-109; SPEC-019 0.1.24 TRADE-084): foil
 * and promo marks per place next to an older app version, on the emulators (`npm run e2e:emulators`). The runs are those
 * of Validation H-1539 (1e, 1f, 1g with its rollback variant, 3d, 3e), as tests of this build only: what the older web
 * app, the older `acceptTrade` or the older rules did is written as the documents or browser storage they left.
 *
 * Each account starts in the shape the older app left (no mark per place): Gust 10 (5 foil, 1 promo, 2 foil promo):
 * Folder A 3, Folder B 2, Compat Deck 3, Card Inbox 2; Charm 4, 2 of them in the deck. After the conversion: Folder A
 * 3 foil, Folder B 2 foil, the deck 1 promo, Card Inbox the 2 foil promos.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { hashPlacement } from '../src/app/shared/sync/sync-log';
import type { StoredFolders } from '../src/app/shared/storage/records';
import type { StoredSyncLog } from '../src/app/shared/sync/sync-types';
import { SEEN_RELEASE } from './fixtures';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const RULES = `http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}:securityRules`;
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const RUN = Date.now().toString(36);
const CURRENT_RULES = readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8');

const A = 'f_Aaaaaa';
const B = 'f_Bbbbbb';
const DECK = '0b7c0000-0000-4000-8000-000000001559';
const GUST = 'OGN-169/298';
const CHARM = 'OGN-043/298';
const T0 = Date.now() - 86_400_000;

// ---- Firestore as the admin (rules skipped) ----
type Json = null | string | number | boolean | Date | Json[] | { [k: string]: Json };
type Value = Record<string, unknown>;
const enc = (v: Json): Value =>
  v === null
    ? { nullValue: null }
    : v instanceof Date
      ? { timestampValue: v.toISOString() }
      : Array.isArray(v)
        ? { arrayValue: { values: v.map(enc) } }
        : typeof v === 'object'
          ? { mapValue: { fields: encMap(v) } }
          : typeof v === 'number'
            ? { integerValue: String(v) }
            : typeof v === 'boolean'
              ? { booleanValue: v }
              : { stringValue: v };
const encMap = (o: Record<string, Json>): Record<string, Value> => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = any;
const dec = (v: Value): Doc => {
  const [kind, x] = Object.entries(v)[0] as [string, Doc];
  if (kind === 'mapValue') return decMap(x.fields ?? {});
  if (kind === 'arrayValue') return (x.values ?? []).map(dec);
  return kind === 'integerValue' || kind === 'doubleValue' ? Number(x) : x;
};
const decMap = (f: Record<string, Value>): Doc => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, dec(v)]));

async function read(path: string): Promise<Doc> {
  const r = await fetch(`${FIRESTORE}/${path}`, { headers: ADMIN });
  expect(r.ok, `${path}: ${r.status}`).toBe(true);
  return decMap(((await r.json()) as { fields: Record<string, Value> }).fields);
}

/** A whole-document write; with `paths`, only those fields (a field update, as the older client made). */
async function write(path: string, doc: Record<string, Json>, paths?: string[]): Promise<void> {
  const mask = paths ? `?${paths.map((p) => `updateMask.fieldPaths=${encodeURIComponent(p)}`).join('&')}` : '';
  const r = await fetch(`${FIRESTORE}/${path}${mask}`, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: encMap(doc) }) });
  expect(r.ok, await r.clone().text()).toBe(true);
}

async function setRules(content: string): Promise<void> {
  const r = await fetch(RULES, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content }] } }) });
  expect(r.ok, await r.clone().text()).toBe(true);
}

const meta = (at: number) => ({ schemaVersion: 1, updatedAt: new Date(at), syncedAt: new Date() });

/** The deck as the older app saves it: the whole document, with no `copyMarks`. */
const oldDeck = (at: number, charm: number, gustCopies = 3): Record<string, Json> => ({
  ...meta(at),
  createdAt: new Date(T0),
  deletedAt: null,
  name: 'Compat Deck',
  format: 'standard',
  source: { kind: 'user' },
  sourceFormat: 'manual',
  notes: '',
  catalogVersion: '0.2+2026-11-20T18:04:00Z',
  legend: null,
  champion: null,
  main: [{ cardKey: 'gust', name: 'Gust', qty: 3 }, { cardKey: 'charm', name: 'Charm', qty: charm }],
  sideboard: [],
  runes: [],
  battlefields: [],
  copies: { gust: { [GUST]: gustCopies }, charm: { [CHARM]: charm } },
  copiesUpdatedAt: new Date(at),
});

interface User { uid: string; email: string; password: string; idToken: string; username: string }

/** An account with a password, a username and the older app's documents. */
async function oldAccount(tag: string): Promise<User> {
  const email = `mk-${tag}-${RUN}@example.test`;
  const password = ['Mk', tag, RUN, 'z3'].join('-');
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  expect(r.ok, await r.clone().text()).toBe(true);
  const { localId: uid, idToken } = (await r.json()) as { localId: string; idToken: string };
  await write(`users/${uid}`, { ...meta(T0), createdAt: new Date(T0), lastClientVersion: 'web-dev', ...(SEEN_RELEASE ? { lastSeenRelease: SEEN_RELEASE } : {}) });
  const username = `Mk${tag}${RUN}`.slice(0, 20);
  const claimed = await callable('claimUsername', idToken, { username });
  expect(claimed.ok, await claimed.clone().text()).toBe(true);
  await write(`users/${uid}/state/collection`, {
    ...meta(T0),
    catalogVersion: '0.2+2026-11-20T18:04:00Z',
    cards: {
      gust: { q: 10, t: T0, p: { [GUST]: 10 }, m: { [GUST]: { f: 5, p: 1, fp: 2 } } },
      charm: { q: 4, t: T0, p: { [CHARM]: 4 } },
    },
  });
  const folder = (name: string, at: number) => ({ name, icon: 'binder', useForDecks: true, createdAt: new Date(at), updatedAt: new Date(at) });
  await write(`users/${uid}/state/folders`, {
    ...meta(T0),
    folders: { [A]: folder('Folder A', T0), [B]: folder('Folder B', T0 + 1000) },
    placements: { [`${A}|gust`]: { c: { [GUST]: 3 }, t: T0 }, [`${B}|gust`]: { c: { [GUST]: 2 }, t: T0 } },
    copiesMigratedAt: new Date(T0),
  });
  await write(`users/${uid}/decks/${DECK}`, oldDeck(T0, 2));
  return { uid, email, password, idToken, username };
}

/** A callable of the functions emulator, as any client calls it. */
const callable = (name: string, idToken: string, data: Record<string, Json>) =>
  fetch(`http://127.0.0.1:5001/${PROJECT}/us-south1/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data }),
  });

/** The older app's push of two folder entries: whole entries, without `m`. */
async function oldFolderPush(uid: string, at: number, a: number, b: number): Promise<void> {
  await write(
    `users/${uid}/state/folders`,
    { ...meta(Date.now()), placements: { [`${A}|gust`]: { c: { [GUST]: a }, t: at }, [`${B}|gust`]: { c: { [GUST]: b }, t: at } } },
    ['updatedAt', 'syncedAt', `placements.\`${A}|gust\``, `placements.\`${B}|gust\``],
  );
}

// ---- Browsers ----
const contexts: BrowserContext[] = [];
test.afterEach(async () => {
  await setRules(CURRENT_RULES);
  for (const c of contexts.splice(0)) await c.close();
});

async function device(browser: Browser, u: User): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  contexts.push(ctx);
  const page = await ctx.newPage();
  await page.goto('/decks');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(u.email);
  await dialog.getByLabel('Password', { exact: true }).fill(u.password);
  await dialog.getByLabel('Password', { exact: true }).press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Compat Deck').first()).toBeVisible();
  return page;
}

const log = (page: Page): Promise<StoredSyncLog> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), STORAGE_KEYS.syncLog);
const folders = (page: Page): Promise<StoredFolders> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), STORAGE_KEYS.folders);
const localDeck = (page: Page): Promise<Doc> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), `${STORAGE_KEYS.deckPrefix}${DECK}`);
const account = (page: Page) => page.getByRole('button', { name: /^Account/ }).first();

/** The account menu's status line. */
async function status(page: Page): Promise<string> {
  await account(page).click();
  const menu = page.getByRole('menu');
  const line = menu.locator('[role="status"]');
  await expect(line).not.toContainText('Syncing');
  const text = (await line.innerText()).replace(/\s+/g, ' ');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  return text;
}

/** A pressed Sync now, until the status has settled. */
async function syncNow(page: Page): Promise<string> {
  await account(page).click();
  await page.getByRole('menuitem', { name: 'Sync now' }).click();
  await expect(page.getByRole('menu')).toBeHidden();
  return status(page);
}

/** One placement in the cloud: copies and marks. */
const place = async (uid: string, folder: string) => {
  const p = (await read(`users/${uid}/state/folders`)).placements[`${folder}|gust`];
  return { c: p.c[GUST], m: p.m?.[GUST] };
};
/** The same in this browser's storage. */
const held = async (page: Page, folder: string) => {
  const f = await folders(page);
  return { c: f.placements[folder]?.['gust']?.[GUST], m: f.placementMarks?.[folder]?.['gust']?.[GUST] };
};

/** The conversion (COPY-109), pushed: the first sign-in writes only the account (SYNC-050), the next push carries it. */
async function converted(page: Page, uid: string): Promise<void> {
  await syncNow(page);
  await expect.poll(() => place(uid, A)).toEqual({ c: 3, m: { f: 3 } });
  await expect.poll(() => place(uid, B)).toEqual({ c: 2, m: { f: 2 } });
  await expect.poll(async () => (await read(`users/${uid}/decks/${DECK}`)).copyMarks).toEqual({ gust: { [GUST]: { p: 1 } } });
}

const UNREADABLE = "Some account data couldn't be read.";

/** A browser that never held this account opens it: nothing unreadable, and the folders hold these copies. */
async function freshDeviceShows(browser: Browser, u: User, a: number, b: number): Promise<void> {
  const page = await device(browser, u);
  await page.getByRole('link', { name: 'Collection' }).first().click();
  const rail = page.getByRole('navigation', { name: 'Collection places' });
  await expect(rail.getByRole('link', { name: new RegExp(`^Folder A, ${a}\\b`) })).toBeVisible();
  await expect(rail.getByRole('link', { name: new RegExp(`^Folder B, ${b}\\b`) })).toBeVisible();
  await expect(page.getByText(UNREADABLE)).toHaveCount(0);
}

test('Run 1e (SPEC-015 AC 41 (b), SPEC-010 AC 133, SYNC-189): a folder move an older app made offline before the conversion stays when it arrives after it', async ({ browser }) => {
  const u = await oldAccount('e');
  const moved = Date.now(); // the older app, offline: 1 Gust from Folder A to Folder B
  const page = await device(browser, u);
  await converted(page, u.uid);
  const placed = (await read(`users/${u.uid}/state/folders`)).placements[`${A}|gust`].t;
  await oldFolderPush(u.uid, moved, 2, 3);
  expect(await syncNow(page)).toContain('Synced');
  await expect.poll(() => held(page, A)).toEqual({ c: 2, m: { f: 2 } });
  expect(await held(page, B)).toEqual({ c: 3, m: { f: 3 } });
  await expect.poll(() => place(u.uid, A)).toEqual({ c: 2, m: { f: 2 } });
  await expect.poll(() => place(u.uid, B)).toEqual({ c: 3, m: { f: 3 } });
  expect((await read(`users/${u.uid}/state/folders`)).placements[`${A}|gust`].t).toBe(moved);
  expect((await read(`users/${u.uid}/state/collection`)).cards.gust.q).toBe(10);
  expect(placed).toBe(T0); // the conversion itself moved no change time
});

test('Run 1f (SPEC-015 AC 41 (a), SPEC-010 AC 133, SYNC-189): a deck edit an older app made offline before the conversion stays when it arrives after it', async ({ browser }) => {
  const u = await oldAccount('f');
  const saved = Date.now(); // the older app, offline: a third Charm in the deck, Save
  const page = await device(browser, u);
  await converted(page, u.uid);
  await write(`users/${u.uid}/decks/${DECK}`, oldDeck(saved, 3));
  expect(await syncNow(page)).toContain('Synced');
  const charm = (d: Doc) => d.main.find((x: Doc) => x.cardKey === 'charm').qty;
  await expect.poll(async () => charm(await localDeck(page))).toBe(3);
  // The deck's promo Gust is placed again (the older app saves no marks) and the edit is still there.
  await expect.poll(async () => (await read(`users/${u.uid}/decks/${DECK}`)).copyMarks).toEqual({ gust: { [GUST]: { p: 1 } } });
  const cloud = await read(`users/${u.uid}/decks/${DECK}`);
  expect(charm(cloud)).toBe(3);
  expect(cloud.copies.charm).toEqual({ [CHARM]: 3 });
  expect(Date.parse(cloud.updatedAt)).toBe(saved);
});

/**
 * What an older app's tab leaves in this browser after moving 2 Gust from Folder A to Folder B: the counts and the log
 * entries change, `placementMarks` (which it doesn't know) stays. `pushed`: it also reached the cloud.
 */
async function oldTabMoves(page: Page, uid: string, pushed: boolean): Promise<void> {
  const at = Date.now();
  const f = await folders(page);
  const l = await log(page);
  expect(f.placementMarks?.[A]).toEqual({ gust: { [GUST]: { f: 3 } } });
  f.placements[A] = { gust: { [GUST]: 1 } };
  f.placements[B] = { gust: { [GUST]: 4 } };
  f.updatedAt = new Date(at).toISOString();
  const keys = [`${A}|gust`, `${B}|gust`];
  l.placements![keys[0]] = { t: at, deleted: false, h: hashPlacement({ [GUST]: 1 }) };
  l.placements![keys[1]] = { t: at, deleted: false, h: hashPlacement({ [GUST]: 4 }) };
  l.recordUpdatedAt.folders = f.updatedAt;
  l.pending.placements = pushed ? [] : keys;
  if (pushed) await oldFolderPush(uid, at, 1, 4);
  await page.evaluate(([fk, fv, lk, lv]) => (localStorage.setItem(lk, lv), localStorage.setItem(fk, fv)), [STORAGE_KEYS.folders, JSON.stringify(f), STORAGE_KEYS.syncLog, JSON.stringify(l)]);
}

for (const [name, pushed] of [
  ['Run 1g (SPEC-015 AC 42, SPEC-010 SYNC-190; H-1553): an older tab moves copies in the same browser', false],
  ['Run 1g, rollback variant (SPEC-015 AC 42, SPEC-010 SYNC-190; H-1553): an older build ran in this browser and synced', true],
] as const) {
  test(`${name}; the next load of this build drops the marks that can't be true, keeps the copies and mends the cloud`, async ({ browser }) => {
    const u = await oldAccount(pushed ? 'gr' : 'g');
    const page = await device(browser, u);
    await converted(page, u.uid);
    await expect.poll(async () => (await log(page)).pending.placements ?? []).toEqual([]);
    await oldTabMoves(page, u.uid, pushed);
    await page.reload();
    await expect(page.getByText('Compat Deck').first()).toBeVisible();
    // 5 foils stay 5: 1 in Folder A, 4 in Folder B.
    await expect.poll(() => held(page, A)).toEqual({ c: 1, m: { f: 1 } });
    expect(await held(page, B)).toEqual({ c: 4, m: { f: 4 } });
    await expect.poll(() => place(u.uid, A)).toEqual({ c: 1, m: { f: 1 } });
    await expect.poll(() => place(u.uid, B)).toEqual({ c: 4, m: { f: 4 } });
    await expect(page.getByText(UNREADABLE)).toHaveCount(0);
    await freshDeviceShows(browser, u, 1, 4);
  });
}

test('Run 3d (SPEC-010 AC 135, SYNC-118; H-1555): a deck the older rules refuse waits with its status, and goes through at a pressed Sync now once the rules allow it', async ({ browser }) => {
  const u = await oldAccount('d');
  const older = CURRENT_RULES.replace(/,\s*'copyMarks'\]/, ']');
  expect(older).not.toBe(CURRENT_RULES);
  await setRules(older);
  const page = await device(browser, u);
  await syncNow(page);
  await expect.poll(() => place(u.uid, A)).toEqual({ c: 3, m: { f: 3 } });
  await expect.poll(() => status(page)).toMatch(/Some data couldn't be synced: decks?.*1 change not synced yet/);
  expect((await read(`users/${u.uid}/decks/${DECK}`)).copyMarks).toBeUndefined();
  await setRules(CURRENT_RULES);
  expect(await syncNow(page)).toMatch(/^Synced(?!.*not synced yet)/);
  const deck = await read(`users/${u.uid}/decks/${DECK}`);
  expect(deck.copyMarks).toEqual({ gust: { [GUST]: { p: 1 } } });
  expect(Date.parse(deck.updatedAt)).toBe(T0);
});

test('Run 3d, reload (SPEC-010 AC 135, SYNC-118; H-1555): the refused deck is tried again by the first sync of the next page load', async ({ browser }) => {
  const u = await oldAccount('dr');
  await setRules(CURRENT_RULES.replace(/,\s*'copyMarks'\]/, ']'));
  const page = await device(browser, u);
  await syncNow(page);
  await expect.poll(() => status(page)).toMatch(/Some data couldn't be synced: decks?.*1 change not synced yet/);
  await setRules(CURRENT_RULES);
  await page.reload();
  await expect.poll(async () => (await read(`users/${u.uid}/decks/${DECK}`)).copyMarks).toEqual({ gust: { [GUST]: { p: 1 } } });
  await expect.poll(() => status(page)).toMatch(/^Synced(?!.*not synced yet)/);
});

test('Run 3e (SPEC-010 AC 136, SYNC-190, SPEC-019 AC 30, TRADE-084; H-1556): the older accept left more marks than copies on the deck; a new browser shows the deck and mends it', async ({ browser }) => {
  const u = await oldAccount('t');
  // 9 of 10 Gust traded away by the older function: the folders' copies and 2 of the deck's 3; `copyMarks` left as it was.
  const at = Date.now();
  const cards = (await read(`users/${u.uid}/state/collection`)).cards;
  await write(`users/${u.uid}/state/collection`, { ...meta(at), catalogVersion: 'v', cards: { charm: cards.charm, gust: { q: 1, t: at, p: { [GUST]: 1 }, m: { [GUST]: { p: 1 } } } } });
  await write(
    `users/${u.uid}/state/folders`,
    { ...meta(at), placements: { [`${A}|gust`]: { c: {}, t: at }, [`${B}|gust`]: { c: {}, t: at } } },
    ['updatedAt', 'syncedAt', 'placements'],
  );
  await write(`users/${u.uid}/decks/${DECK}`, { ...oldDeck(at, 2, 1), copyMarks: { gust: { [GUST]: { p: 1, fp: 2 } } } });
  const page = await device(browser, u); // waits for "Compat Deck" on /decks
  await expect(page.getByText('No decks yet')).toHaveCount(0);
  await expect(page.getByText(UNREADABLE)).toHaveCount(0);
  await expect.poll(async () => (await localDeck(page)).copies.gust).toEqual({ [GUST]: 1 });
  expect(await syncNow(page)).toContain('Synced');
  await expect.poll(async () => (await read(`users/${u.uid}/decks/${DECK}`)).copyMarks).toEqual({ gust: { [GUST]: { p: 1 } } });
  const deck = await read(`users/${u.uid}/decks/${DECK}`);
  expect(deck.copies).toEqual({ gust: { [GUST]: 1 }, charm: { [CHARM]: 2 } });
  expect(Date.parse(deck.updatedAt)).toBe(at);
});

test('SPEC-010 AC 134: two open browsers convert the same account and settle; further syncs write nothing', async ({ browser }) => {
  const u = await oldAccount('s');
  const one = await device(browser, u);
  const two = await device(browser, u);
  await converted(one, u.uid);
  await oldFolderPush(u.uid, Date.now(), 2, 3);
  for (const p of [one, two, one, two]) expect(await syncNow(p)).toMatch(/^Synced(?!.*not synced yet)/);
  await expect.poll(() => place(u.uid, A)).toEqual({ c: 2, m: { f: 2 } });
  for (const p of [one, two]) expect(await held(p, B)).toEqual({ c: 3, m: { f: 3 } });
  const written = async () => [(await read(`users/${u.uid}/state/folders`)).syncedAt, (await read(`users/${u.uid}/decks/${DECK}`)).syncedAt, (await read(`users/${u.uid}/state/collection`)).syncedAt];
  const before = await written();
  for (const p of [one, two, one, two]) expect(await syncNow(p)).toMatch(/^Synced(?!.*not synced yet)/);
  await one.waitForTimeout(5_000); // past the push debounce
  expect(await written()).toEqual(before);
  for (const p of [one, two]) expect((await log(p)).relabels ?? []).toEqual([]);
});

test('Run 2b (H-1615; SPEC-019 TRADE-090 to TRADE-092, SPEC-015 COPY-109): a giver still in the older shape gives 9 Gust; the marks travel as with the older acceptTrade and no card holds more marks than copies', async ({ browser }) => {
  const giver = await oldAccount('2g');
  const taker = await oldAccount('2t');
  // Validation H-1539 run 2b: Gust 10 marked f 5, p 1, fp 4; Folder A 3, Folder B 2, the deck 3, Card Inbox 2; no mark per place.
  const cards = (await read(`users/${giver.uid}/state/collection`)).cards;
  await write(`users/${giver.uid}/state/collection`, { ...meta(T0), catalogVersion: 'v', cards: { ...cards, gust: { q: 10, t: T0, p: { [GUST]: 10 }, m: { [GUST]: { f: 5, p: 1, fp: 4 } } } } });
  await write(`users/${taker.uid}/state/collection`, { ...meta(T0), catalogVersion: 'v', cards: { charm: { q: 4, t: T0, p: { [CHARM]: 4 } } } });
  await write(`users/${giver.uid}/friends/${taker.uid}`, { username: taker.username, since: new Date(T0) });
  await write(`users/${taker.uid}/friends/${giver.uid}`, { username: giver.username, since: new Date(T0) });

  const tradeId = `T2b${RUN}`.padEnd(20, '0').slice(0, 20);
  const proposed = await callable('proposeTrade', giver.idToken, { tradeId, friendUid: taker.uid, sending: [{ cardKey: 'gust', copyKey: GUST, count: 9 }], receiving: [], emptySide: 'receiving' });
  expect(proposed.ok, await proposed.clone().text()).toBe(true);
  const accepted = await callable('acceptTrade', taker.idToken, { tradeId, expectedRevision: 1 });
  expect(accepted.ok, await accepted.clone().text()).toBe(true);

  // As the older acceptTrade (fa55a9a6): B 9 [f5 p1 fp3], A 1 [fp1]; no place mark written.
  const gave = (await read(`users/${giver.uid}/state/collection`)).cards.gust;
  expect({ q: gave.q, m: gave.m }).toEqual({ q: 1, m: { [GUST]: { fp: 1 } } });
  const got = (await read(`users/${taker.uid}/state/collection`)).cards.gust;
  expect({ q: got.q, m: got.m }).toEqual({ q: 9, m: { [GUST]: { f: 5, p: 1, fp: 3 } } });
  const deck = await read(`users/${giver.uid}/decks/${DECK}`);
  expect([deck.copies.gust, deck.copyMarks]).toEqual([{ [GUST]: 1 }, undefined]);

  // The giver opens this build: the last copy (in the deck) gets its fp mark, and nothing is unreadable.
  const page = await device(browser, giver);
  await syncNow(page);
  await expect.poll(async () => (await read(`users/${giver.uid}/decks/${DECK}`)).copyMarks).toEqual({ gust: { [GUST]: { fp: 1 } } });
  expect((await read(`users/${giver.uid}/state/collection`)).cards.gust.m).toEqual({ [GUST]: { fp: 1 } });
  await expect(page.getByText(UNREADABLE)).toHaveCount(0);
});
