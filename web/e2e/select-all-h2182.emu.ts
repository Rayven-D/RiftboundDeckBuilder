/**
 * H-2182: Hide from friends, Move and Delete with a whole collection selected, as the server has them afterwards (1440). Run with
 * `npm run e2e:emulators`; see brain/05-Services/Browser Tests.md. What the browser itself stores: select-all-h2182.e2e.ts.
 *
 * Each test makes a throwaway account whose documents, written as the admin, hold the collection of select-all-seed.ts. It presses
 * Select all and the action, waits until the app says it has synced, compares every entry on the server, and opens the account in a
 * second, empty browser. Lines starting with MEASURE print times and nothing is asserted on them.
 */
import { isDeepStrictEqual } from 'node:util';
import { expect, test, type Browser, type BrowserContext, type Locator, type Page, type Request, type Route } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import type { StoredSharing } from '../src/app/shared/storage/records';
import { environment } from '../src/environments/environment.emulators';
import { readStored } from './deck-seeds';
import { SEEN_RELEASE } from './fixtures';
import { BINDER, BOX, LOCKED_A, LOCKED_B, OPEN, TILES, boxedOf, inLockedDeck, only, placesNow, selectAllPlan, spaced, startOf, sum, type Places } from './select-all-seed';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const RUN = Date.now().toString(36);
const T0 = Date.now() - 86_400_000;
const AT = new Date(T0);

const plan = selectAllPlan(AT.toISOString());
const start = startOf(plan);
const total = sum(start);
/** The copies Move and Delete may take: all but the locked decks'. */
const free = total - sum(only(start, inLockedDeck));

// ---- the emulators (as in marks-compat-h1559.emu.ts) ----
type Json = null | string | number | boolean | Date | Json[] | { [k: string]: Json };
type Value = Record<string, unknown>;
const enc = (v: Json): Value => {
  if (v === null) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  if (typeof v === 'object') return { mapValue: { fields: encMap(v) } };
  if (typeof v === 'number') return { integerValue: String(v) };
  return typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v };
};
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

async function write(path: string, doc: Record<string, Json>): Promise<void> {
  const r = await fetch(`${FIRESTORE}/${path}`, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: encMap(doc) }) });
  expect(r.ok, `${path}: ${await r.clone().text()}`).toBe(true);
}

/** Every state document and deck of the account: `state/collection`, `decks/<id>`, … `written` changes with every write. */
type Docs = Record<string, { written: string; data: Doc }>;
async function docsOf(uid: string): Promise<Docs> {
  const out: Docs = {};
  for (const list of ['state', 'decks']) {
    const r = await fetch(`${FIRESTORE}/users/${uid}/${list}?pageSize=100`, { headers: ADMIN });
    expect(r.ok, `${list}: ${r.status}`).toBe(true);
    const { documents = [] } = (await r.json()) as { documents?: { name: string; fields: Record<string, Value>; updateTime: string }[] };
    for (const d of documents) out[`${list}/${d.name.split('/').pop()}`] = { written: d.updateTime, data: decMap(d.fields) };
  }
  return out;
}
const writtenAt = (docs: Docs) => Object.fromEntries(Object.entries(docs).map(([k, d]) => [k, `${d.written} ${d.data.updatedAt}`]));

// ---- the account ----
interface User { uid: string; email: string; password: string }
const meta = () => ({ schemaVersion: 1, updatedAt: AT, syncedAt: AT });
/** Plain data with no undefined fields. */
const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as Json;

async function newAccount(tag: string): Promise<User> {
  const email = `sa-${tag}-${RUN}@example.test`;
  const password = ['Sa', tag, RUN, 'z3'].join('-');
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  expect(r.ok, await r.clone().text()).toBe(true);
  const { localId: uid, idToken } = (await r.json()) as { localId: string; idToken: string };
  const at = `users/${uid}`;
  await write(at, { ...meta(), createdAt: AT, lastClientVersion: 'web-dev', ...(SEEN_RELEASE ? { lastSeenRelease: SEEN_RELEASE } : {}) });
  const claimed = await fetch(`http://127.0.0.1:5001/${PROJECT}/us-south1/claimUsername`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data: { username: `Sa${tag}${RUN}`.slice(0, 20) } }),
  });
  expect(claimed.ok, await claimed.clone().text()).toBe(true);

  await write(`${at}/state/collection`, {
    ...meta(),
    catalogVersion: plan.collection.catalogVersion,
    cards: Object.fromEntries(Object.entries(plan.collection.cards).map(([k, c]) => [k, { q: c.quantity, t: T0, p: c.byPrinting }])),
  });
  await write(`${at}/state/locks`, {
    ...meta(),
    locks: Object.fromEntries(plan.locks.locks.map((l) => [`d|${l.deckId}`, { lockedAt: new Date(l.lockedAt), updatedAt: AT }])),
  });
  await write(`${at}/state/folders`, {
    ...meta(),
    folders: Object.fromEntries(plan.folders.folders.map((f) => [f.id, { name: f.name, icon: f.icon, useForDecks: f.useForDecks, createdAt: AT, updatedAt: AT }])),
    placements: Object.fromEntries(
      Object.entries(plan.folders.placements).flatMap(([id, cards]) => Object.entries(cards).map(([k, c]) => [`${id}|${k}`, { c, t: T0 }] as const)),
    ),
    copiesMigratedAt: AT,
  });
  for (const d of plan.decks)
    await write(`${at}/decks/${d.id}`, {
      ...meta(), createdAt: AT, deletedAt: null, name: d.name, format: d.format, source: { kind: 'user' }, sourceFormat: 'manual', notes: '', catalogVersion: d.catalogVersion,
      legend: json(d.legend), champion: json(d.champion), main: json(d.main), sideboard: json(d.sideboard), runes: json(d.runes), battlefields: json(d.battlefields),
      copies: json(d.copies ?? {}), copiesUpdatedAt: AT,
    });
  return { uid, email, password };
}

// ---- the browsers ----
const contexts: BrowserContext[] = [];
test.afterEach(async () => {
  for (const c of contexts.splice(0)) await c.close();
});

interface Noted {
  __noticeAt?: number;
}

/**
 * Opens the account menu until its status says "Synced" with nothing waiting, there and in the stored sync log. Returns the time
 * from the action's notice until then, in ms.
 */
async function synced(page: Page): Promise<number> {
  await page.getByRole('button', { name: /^Account/ }).first().click();
  const menu = page.getByRole('menu');
  await expect(menu.locator('[role="status"]')).toBeVisible();
  const done = await page.waitForFunction(
    (key) => {
      const line = document.querySelector('[role="menu"] [role="status"]')?.textContent?.trim() ?? '';
      if (!line.startsWith('Synced') || line.includes('not synced yet')) return null;
      const { pending } = JSON.parse(localStorage.getItem(key)!) as { pending: Record<string, unknown> };
      if (Object.values(pending).some((l) => Array.isArray(l) && l.length > 0)) return null;
      return { ms: performance.now() - ((window as unknown as Noted).__noticeAt ?? 0) };
    },
    STORAGE_KEYS.syncLog,
    { timeout: 120_000 },
  );
  const { ms } = (await done.jsonValue())!;
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  return ms;
}

/** How many changes the stored sync log says are not sent yet. */
const unsent = (page: Page) =>
  page.evaluate((key) => {
    const { pending } = JSON.parse(localStorage.getItem(key)!) as { pending: Record<string, unknown> };
    return Object.values(pending).reduce<number>((n, l) => n + (Array.isArray(l) ? l.length : 0), 0);
  }, STORAGE_KEYS.syncLog);

async function syncNow(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Account/ }).first().click();
  await page.getByRole('menuitem', { name: 'Sync now' }).click();
  await expect(page.getByRole('menu')).toBeHidden();
  await synced(page);
}

/** Collection in a browser with empty storage, signed in and synced. */
async function device(browser: Browser, u: User): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  contexts.push(context);
  const page = await context.newPage();
  await page.goto('/decks');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(u.email);
  await dialog.getByLabel('Password', { exact: true }).fill(u.password);
  await dialog.getByLabel('Password', { exact: true }).press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Generated Open').first()).toBeVisible();
  await page.getByRole('link', { name: 'Collection' }).first().click();
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  await synced(page);
  return page;
}

const bar = (page: Page) => page.locator('.selection-bar');
const question = (page: Page) => page.locator('app-confirm-dialog');
const moveDialog = (page: Page) => page.locator('app-move-dialog');

// ---- the actions ----
interface Action {
  name: string;
  tag: string;
  notice: string;
  /** Presses up to the last one; returns the button that writes. */
  prepare(page: Page): Promise<Locator>;
  /** Where every copy is afterwards. */
  after: Places;
  /** The documents that change; all others stay as they are, `written` included. */
  changes: string[];
  hides: boolean;
}
const ACTIONS: Action[] = [
  {
    name: 'FRND-047 / SYNC-172: Hide from friends',
    tag: 'h',
    notice: `${Object.keys(plan.collection.cards).length} cards hidden from friends.`,
    prepare: async (page) => bar(page).getByRole('button', { name: 'Hide from friends', exact: true }),
    after: start,
    changes: ['state/sharing'],
    hides: true,
  },
  {
    name: 'COPY-024 / SYNC-020: Move to a folder',
    tag: 'm',
    // The copies already in the box stay there.
    notice: `Moved ${spaced(free - sum(only(start, (k) => k.startsWith(BOX))))} copies to Generated Box.`,
    prepare: async (page) => {
      await bar(page).getByRole('button', { name: 'Move to…', exact: true }).click();
      await moveDialog(page).locator('.dest', { hasText: 'Generated Box' }).click();
      const move = moveDialog(page).locator('mat-dialog-actions button').last();
      await expect(move).not.toHaveAttribute('aria-disabled', 'true');
      await move.click();
      return question(page).locator('button.confirm');
    },
    after: boxedOf(start),
    changes: ['state/folders', `decks/${OPEN}`],
    hides: false,
  },
  {
    name: 'COPY-024 (b) / SYNC-013: Delete',
    tag: 'd',
    notice: `Deleted ${free} copies.`,
    prepare: async (page) => {
      await bar(page).getByRole('button', { name: 'Delete from collection…', exact: true }).click();
      return question(page).locator('button.confirm');
    },
    after: only(start, inLockedDeck),
    changes: ['state/collection', 'state/folders', `decks/${OPEN}`],
    hides: false,
  },
];
const [, MOVE, DELETE] = ACTIONS;

// ---- what the server must hold ----
type Counts = Record<string, Record<string, number>>;
/** Card → printing → copies, of the places that `keep` takes. */
function countsIn(places: Places, keep: (place: string) => boolean): Counts {
  const out: Counts = {};
  for (const [key, n] of Object.entries(places)) {
    const [place, card, printing] = key.split('|');
    if (!keep(place)) continue;
    const by = (out[card] ??= {});
    by[printing] = (by[printing] ?? 0) + n;
  }
  return out;
}

/** The collection's cards and the folders' placements for these places. One that was there at the start and is gone is an empty entry. */
function entriesFor(places: Places) {
  const owned = countsIn(places, () => true);
  const cards = Object.fromEntries(
    Object.keys(plan.collection.cards).map((card) => {
      const p = owned[card] ?? {};
      return [card, { q: Object.values(p).reduce((s, n) => s + n, 0), p }];
    }),
  );
  const placements: Record<string, { c: Record<string, number> }> = {};
  for (const folder of [BINDER, BOX]) {
    for (const card of Object.keys(countsIn(start, (p) => p === folder))) placements[`${folder}|${card}`] = { c: {} };
    for (const [card, c] of Object.entries(countsIn(places, (p) => p === folder))) placements[`${folder}|${card}`] = { c };
  }
  return { cards, placements };
}

/** Each entry with whether its change time is new instead of the time itself: only an entry whose value changed gets a new one. */
const stamped = (map: Record<string, Doc>) => Object.fromEntries(Object.entries(map).map(([k, { t, ...v }]) => [k, { ...v, changed: t > T0 }]));
const wanted = (map: Record<string, object>, had: Record<string, object>) =>
  Object.fromEntries(Object.entries(map).map(([k, v]) => [k, { ...v, changed: !isDeepStrictEqual(v, had[k]) }]));

/** The open deck on the server: its copies, and the rest but for the times a change of copies sets. */
function openDeck(docs: Docs): { copies: Counts; deck: Doc } {
  const { copies, copiesUpdatedAt: _changed, syncedAt: _synced, ...deck } = docs[`decks/${OPEN}`].data;
  void _changed;
  void _synced;
  return { copies: copies ?? {}, deck };
}

function expectServer(now: Docs, before: Docs, a: Action): void {
  const same = Object.keys(before).filter((k) => !a.changes.includes(k));
  expect(same).toEqual(expect.arrayContaining(['state/locks', `decks/${LOCKED_A}`, `decks/${LOCKED_B}`]));
  for (const k of same) expect(now[k], `${k} is untouched`).toEqual(before[k]);
  expect(Object.keys(now).sort()).toEqual([...new Set([...Object.keys(before), ...a.changes])].sort());

  const [want, had] = [entriesFor(a.after), entriesFor(start)];
  expect(stamped(now['state/collection'].data.cards)).toEqual(wanted(want.cards, had.cards));
  expect(stamped(now['state/folders'].data.placements)).toEqual(wanted(want.placements, had.placements));
  expect(now['state/folders'].data.folders).toEqual(before['state/folders'].data.folders);

  expect(openDeck(now).copies).toEqual(countsIn(a.after, (p) => p === OPEN));
  expect(openDeck(now).deck, 'the open deck but for its copies').toEqual(openDeck(before).deck);

  if (a.hides) {
    const { hiddenCards, hiddenDecks, hiddenFolders } = now['state/sharing'].data;
    expect(stamped(hiddenCards)).toEqual(Object.fromEntries(Object.keys(plan.collection.cards).map((k) => [k, { h: true, changed: true }])));
    expect([hiddenDecks, hiddenFolders]).toEqual([{}, {}]);
  }
}

/** After Move and its Undo: every entry as before the Move, change times aside. A card that was only in the box in between is an empty entry. */
function expectServerUndone(now: Docs, before: Docs): void {
  expect(Object.keys(now).sort()).toEqual(Object.keys(before).sort());
  for (const k of Object.keys(before)) if (!MOVE.changes.includes(k)) expect(now[k], `${k} is untouched`).toEqual(before[k]);
  const placed = (docs: Docs) =>
    Object.fromEntries(
      Object.entries(docs['state/folders'].data.placements as Record<string, Doc>)
        .filter(([, { c }]) => Object.keys(c).length > 0)
        .map(([k, { t: _t, ...v }]) => {
          void _t;
          return [k, v];
        }),
    );
  expect(placed(now)).toEqual(placed(before));
  expect(now['state/folders'].data.folders).toEqual(before['state/folders'].data.folders);
  expect(openDeck(now)).toEqual(openDeck(before));
}

/** The page stores and shows the places `a` leaves. */
async function expectShown(page: Page, a: Pick<Action, 'after' | 'hides'>): Promise<void> {
  expect(await placesNow(page)).toEqual(a.after);
  const hidden = (await readStored<StoredSharing>(page, STORAGE_KEYS.sharing))?.hiddenCards ?? {};
  expect(Object.keys(hidden).sort()).toEqual(a.hides ? Object.keys(plan.collection.cards).sort() : []);
  const rail = page.getByRole('navigation', { name: 'Collection places' });
  const rows: [string, (key: string) => boolean][] = [
    ['Master collection', () => true],
    ['Card Inbox', (k) => k.startsWith('inbox')],
    ['In decks', (k) => inLockedDeck(k) || k.startsWith(OPEN)],
    ['Generated Binder', (k) => k.startsWith(BINDER)],
    ['Generated Box', (k) => k.startsWith(BOX)],
  ];
  for (const [name, keep] of rows)
    await expect(rail.getByRole('link', { name: new RegExp(`^${name}, ${spaced(sum(only(a.after, keep)))} cop(y|ies)\\b`) })).toBeVisible();
}

/** A browser signed in to the account with nothing left to send, and what the server holds then. */
async function ready(browser: Browser, u: User): Promise<{ page: Page; before: Docs }> {
  const page = await device(browser, u);
  expect(await placesNow(page)).toEqual(start);
  await page.waitForTimeout(3000); // past the 2 s a change waits before it is sent
  await synced(page);
  return { page, before: await docsOf(u.uid) };
}

/** Select all and the presses of `a` up to the last one; returns the button that writes. `__noticeAt` will be when its notice shows. */
async function upToLastPress(page: Page, a: Action): Promise<Locator> {
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.locator('button.select-all').click();
  await expect(page.locator('.selection-count')).toHaveText(`${TILES} cards selected, ${total} copies`);
  const button = await a.prepare(page);
  await expect(button).toBeVisible();
  await page.waitForTimeout(500); // it may lie where the button before it was pressed
  await page.evaluate((text) => {
    const look = () => {
      if ([...document.querySelectorAll('mat-snack-bar-container')].some((e) => e.textContent!.includes(text))) (window as unknown as Noted).__noticeAt = performance.now();
      else requestAnimationFrame(look);
    };
    look();
  }, a.notice);
  return button;
}
const noticed = (page: Page) => page.waitForFunction(() => (window as unknown as Noted).__noticeAt, undefined, { timeout: 120_000 });

for (const a of ACTIONS)
  test(`H-2182 / ${a.name} with every card selected reaches the server whole; a second browser shows the same and neither writes again`, async ({ browser }) => {
    test.setTimeout(600_000);
    const u = await newAccount(a.tag);
    const { page, before } = await ready(browser, u);
    const button = await upToLastPress(page, a);
    // The writes in the requests of the SDK's write stream; one request may hold several.
    const sent = { writes: 0, bytes: 0 };
    const count = (r: Request) => {
      if (!r.url().includes('Firestore/Write/channel')) return;
      const body = decodeURIComponent(r.postData() ?? '');
      const n = body.split('"writes":[{').length - 1;
      sent.writes += n;
      if (n) sent.bytes += body.length;
    };
    page.on('request', count);
    await button.click();
    await noticed(page);
    const ms = await synced(page);
    page.off('request', count);
    console.log(`MEASURE 1440 px, ${TILES} tiles, ${a.name}: notice to synced ${Math.round(ms)} ms; ${sent.writes} writes sent, ${Math.round(sent.bytes / 1024)} KB`);

    const now = await docsOf(u.uid);
    expectServer(now, before, a);
    await expectShown(page, a);

    const second = await device(browser, u);
    await expectShown(second, a);
    if (a.hides) {
      const labels = await second.locator('app-collection-tile button.tile').evaluateAll((all) => all.map((t) => t.getAttribute('aria-label') ?? ''));
      expect(labels.length).toBeGreaterThan(0);
      expect(labels.filter((l) => !l.includes(', hidden from friends'))).toEqual([]);
    }
    await page.waitForTimeout(5000); // past the wait before a change is sent
    expect(writtenAt(await docsOf(u.uid)), 'after the second browser opened').toEqual(writtenAt(now));
    for (const p of [page, second]) await syncNow(p);
    await page.waitForTimeout(5000);
    expect(writtenAt(await docsOf(u.uid)), 'after another sync in both').toEqual(writtenAt(now));
    for (const p of [page, second]) await expectShown(p, a);
  });

test('H-2182 / COPY-023 / COPY-035: Undo after a Move with every card selected gives the server, and a second browser, every copy where it was', async ({ browser }) => {
  test.setTimeout(600_000);
  const u = await newAccount('u');
  const { page, before } = await ready(browser, u);
  await (await upToLastPress(page, MOVE)).click();
  await noticed(page);
  // Undo stays for 10 s: it is pressed once the Move has reached the server, or 7 s after the notice when that takes longer.
  const pressed = await page.waitForFunction(
    (key) => {
      const ms = performance.now() - (window as unknown as Noted).__noticeAt!;
      const { pending } = JSON.parse(localStorage.getItem(key)!) as { pending: Record<string, unknown> };
      const sent = !Object.values(pending).some((l) => Array.isArray(l) && l.length > 0);
      return ms > 700 && (sent || ms > 7000) ? { ms, sent } : null;
    },
    STORAGE_KEYS.syncLog,
    { polling: 100, timeout: 30_000 },
  );
  const { ms, sent } = (await pressed.jsonValue())!;
  await page.locator('mat-snack-bar-container', { hasText: MOVE.notice }).getByRole('button', { name: 'Undo', exact: true }).click({ timeout: 2500 });
  await page.evaluate(() => void ((window as unknown as Noted).__noticeAt = performance.now()));
  await expect.poll(() => placesNow(page), { timeout: 60_000 }).toEqual(start);
  const back = await synced(page);
  console.log(`MEASURE 1440 px, ${TILES} tiles, Undo of Move: pressed ${Math.round(ms)} ms after the notice, ${sent ? 'after' : 'BEFORE'} the Move had synced; press to synced ${Math.round(back)} ms`);

  expectServerUndone(await docsOf(u.uid), before);
  const undone = { after: start, hides: false };
  await expectShown(page, undone);
  await expectShown(await device(browser, u), undone);
});

/**
 * Delete sends the open deck, the collection and the folders one after another, each once the one before has been answered. This
 * cuts the connection as the collection is about to go, so the deck has arrived and the collection has not.
 */
async function cutAtTheCollection(page: Page): Promise<{ done: () => boolean; restore: () => Promise<void> }> {
  const context = page.context();
  const channel = /Firestore\/Write\/channel/;
  let cut = false;
  const handler = async (route: Route) => {
    if (cut || !decodeURIComponent(route.request().postData() ?? '').includes('/state/collection"')) return route.continue();
    cut = true;
    await context.setOffline(true);
    await route.abort('internetdisconnected');
  };
  await context.route(channel, handler);
  return {
    done: () => cut,
    restore: async () => {
      await context.unroute(channel, handler);
      await context.setOffline(false);
    },
  };
}

for (const closed of [false, true])
  test(`H-2182 / SYNC-040 / SYNC-084: the connection cut while Delete with every card selected is being sent: it is finished here and says so; ${closed ? 'the page closed meanwhile and opened again online' : 'back online, with nothing pressed, the page'} sends the rest`, async ({ browser }) => {
    test.setTimeout(600_000);
    const u = await newAccount(closed ? 'cc' : 'c');
    const { page, before } = await ready(browser, u);
    const button = await upToLastPress(page, DELETE);
    const connection = await cutAtTheCollection(page);
    await button.click();
    await noticed(page);
    await expect.poll(connection.done, { timeout: 120_000 }).toBe(true);

    const between = await docsOf(u.uid);
    const how = closed ? 'page closed offline' : 'page kept open';
    console.log(`STATE ${how}, connection cut: ${DELETE.changes.map((k) => `${k} ${between[k].written === before[k].written ? 'as before' : 'has arrived'}`).join(', ')}`);
    await expectShown(page, DELETE);
    await page.getByRole('button', { name: /^Account/ }).first().click();
    const status = page.getByRole('menu').locator('[role="status"]');
    await expect(status).toContainText('Offline. Changes are saved on this device.');
    await expect(status).toContainText(/\d changes? not synced yet/);
    console.log(`STATE ${how}, status: "${(await status.innerText()).replace(/\s+/g, ' ').trim()}"; ${await unsent(page)} changes waiting`);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toBeHidden();

    let now = page;
    if (closed) {
      now = await page.context().newPage();
      await page.close();
    }
    const from = Date.now();
    await connection.restore();
    if (closed) await now.goto('/collection');
    await expect.poll(() => unsent(now), { timeout: 180_000, intervals: [250] }).toBe(0);
    console.log(`MEASURE 1440 px, ${TILES} tiles, ${how}: online to nothing left to send ${Date.now() - from} ms`);
    expectServer(await docsOf(u.uid), before, DELETE);

    await synced(now);
    await expectShown(now, DELETE);
    await expectShown(await device(browser, u), DELETE);
  });
