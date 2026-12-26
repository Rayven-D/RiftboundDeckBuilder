/**
 * H-1507 (SPEC-012 v0.3.0 section H, ACs 14, 16 and 18; SPEC-010 v0.39 SYNC-188, AC 129) against the Firebase
 * emulators (`npm run e2e:emulators`): the What's new dialog after a real sign-in, the account's `lastSeenRelease` in
 * the first-sign-in create, and the one `update()` a dismissal makes, through the real rules.
 *
 * Data: the bundled `changelog.json` (its newest dated release stands in for the spec's 0.0.7).
 */
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';
import { CHANGELOG, WHATS_NEW_HEADING } from './fixtures';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = { Authorization: 'Bearer owner' };
const RUN = Date.now().toString(36);

type Entry = { version: string; date: string | null; title: string };
const NEWEST = (CHANGELOG as Entry[]).find((e) => e.date !== null)!;
const OLDER = `0.0.${Number(NEWEST.version.split('.')[2]) - 1}`;

const contexts: BrowserContext[] = [];
async function newPage(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  contexts.push(ctx);
  return ctx.newPage();
}
test.afterAll(async () => {
  for (const c of contexts) await c.close();
});

const whatsNew = (page: Page) => page.getByRole('dialog', { name: WHATS_NEW_HEADING });

async function accountDoc(uid: string): Promise<Record<string, { stringValue?: string }>> {
  const r = await fetch(`${FIRESTORE}/users/${uid}`, { headers: ADMIN });
  return ((await r.json()) as { fields?: Record<string, { stringValue?: string }> }).fields ?? {};
}

/** An account with a password, made straight against the emulators; its account document as an older build wrote it. */
async function existingAccount(email: string, password: string, lastSeen: string | null, released?: string): Promise<string> {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  expect(r.ok, await r.clone().text()).toBe(true);
  const { localId } = (await r.json()) as { localId: string };
  const now = new Date().toISOString();
  const fields: Record<string, unknown> = {
    schemaVersion: { integerValue: '1' },
    createdAt: { timestampValue: now },
    updatedAt: { timestampValue: now },
    syncedAt: { timestampValue: now },
    lastClientVersion: { stringValue: 'web-dev' },
    ...(lastSeen ? { lastSeenRelease: { stringValue: lastSeen } } : {}),
    ...(released ? { usernameReleased: { stringValue: released } } : {}),
  };
  const made = await fetch(`${FIRESTORE}/users?documentId=${localId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...ADMIN },
    body: JSON.stringify({ fields }),
  });
  expect(made.ok, await made.clone().text()).toBe(true);
  return localId;
}

async function signInWithPassword(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/decks');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(email);
  await dialog.getByLabel('Password', { exact: true }).fill(password);
  await dialog.getByLabel('Password', { exact: true }).press('Enter');
}

test.describe.configure({ mode: 'serial' });

test("AC 14 / AC 18 (i) an existing account on an older release signs in: What's new opens with the newest entry; Oh, cool! makes one update() to the newest release, and a reload opens no dialog", async ({ browser }) => {
  const email = `wn-old-${RUN}@example.test`;
  const password = ['Wn', RUN, 'q7'].join('-');
  const uid = await existingAccount(email, password, OLDER);
  const page = await newPage(browser);
  await signInWithPassword(page, email, password);
  await expect(whatsNew(page)).toBeVisible();
  await expect(whatsNew(page).getByRole('heading', { level: 3 })).toHaveText([NEWEST.title]);
  const ok = whatsNew(page).getByRole('button', { name: 'Oh, cool!' });
  await expect(ok).toBeFocused();
  const before = await accountDoc(uid);
  await ok.click();
  await expect(whatsNew(page)).toHaveCount(0);
  await expect.poll(async () => (await accountDoc(uid))['lastSeenRelease']?.stringValue).toBe(NEWEST.version);
  const after = await accountDoc(uid);
  expect(after['lastClientVersion']).toEqual(before['lastClientVersion']); // no other user field touched
  expect(after['createdAt']).toEqual(before['createdAt']);
  await page.reload();
  await expect(page.locator('.account-trigger').first()).toBeVisible();
  await page.waitForTimeout(2000);
  await expect(whatsNew(page)).toHaveCount(0);
});

test('AC 18 (ii) Escape on an account with no lastSeenRelease: the newest entry only, and the release is recorded', async ({ browser }) => {
  const email = `wn-none-${RUN}@example.test`;
  const password = ['Wn', RUN, 'z4'].join('-');
  const uid = await existingAccount(email, password, null);
  const page = await newPage(browser);
  await signInWithPassword(page, email, password);
  await expect(whatsNew(page)).toBeVisible();
  await expect(whatsNew(page).getByRole('heading', { level: 3 })).toHaveText([NEWEST.title]);
  await page.keyboard.press('Escape');
  await expect(whatsNew(page)).toHaveCount(0);
  await expect.poll(async () => (await accountDoc(uid))['lastSeenRelease']?.stringValue).toBe(NEWEST.version);
});

test("AC 16 / AC 129 a new account: the create holds the newest release and no What's new opens, then or after a reload", async ({ browser }) => {
  const email = `wn-new-${RUN}@example.test`;
  const page = await newPage(browser);
  await page.goto('/decks');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Create account' }).click();
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(email);
  await dialog.getByLabel('Password', { exact: true }).fill(['Wn', RUN, 'n2'].join('-'));
  await dialog.locator('button.submit').click();
  const choose = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Choose a username' }) });
  await expect(choose).toBeVisible();
  await choose.getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.waitForTimeout(1500);
  await expect(whatsNew(page)).toHaveCount(0);
  const uid = await page.evaluate(() => JSON.parse(localStorage.getItem('rift.syncLog') ?? '{}').uid as string);
  expect((await accountDoc(uid))['lastSeenRelease']?.stringValue).toBe(NEWEST.version);
  await page.reload();
  await expect(page.locator('.account-trigger').first()).toBeVisible();
  await page.waitForTimeout(2000);
  await expect(whatsNew(page)).toHaveCount(0);
});

const IDT = `${AUTH}/identitytoolkit.googleapis.com/v1`;
const dialogs = (page: Page) => page.locator('.cdk-overlay-container mat-dialog-container');
const dialogHeading = (page: Page, name: string) => page.getByRole('dialog').filter({ has: page.getByRole('heading', { name }) });

/** Counts the most dialogs open at once, from the first frame (LOG-084 (d): never two). */
async function watchDialogs(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    (window as unknown as { __mostDialogs: number }).__mostDialogs = 0;
    setInterval(() => {
      const w = window as unknown as { __mostDialogs: number };
      w.__mostDialogs = Math.max(w.__mostDialogs, document.querySelectorAll('.cdk-overlay-container mat-dialog-container').length);
    }, 5);
  });
  return () => page.evaluate(() => (window as unknown as { __mostDialogs: number }).__mostDialogs);
}

async function emailCodes(email: string): Promise<{ oobLink: string }[]> {
  const r = await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`);
  return ((await r.json()) as { oobCodes: { email: string; oobLink: string; requestType: string }[] }).oobCodes.filter(
    (c) => c.email === email && c.requestType === 'EMAIL_SIGNIN',
  );
}
const codeCount = async (email: string) => (await emailCodes(email)).length;

async function oobLinkFor(email: string, had: number): Promise<string | undefined> {
  const codes = await emailCodes(email);
  return codes.length > had ? codes.pop()?.oobLink : undefined;
}

/**
 * An account as the build before v0.37 and v0.3.0 left it: signed up by email link (no password), no username, and an
 * account document with the given `lastSeenRelease` (none when null). Made straight against the emulators.
 */
async function existingLinkAccount(email: string, lastSeen: string | null): Promise<string> {
  const post = (url: string, body: unknown) =>
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const sent = await post(`${IDT}/accounts:sendOobCode?key=fake-api-key`, { requestType: 'EMAIL_SIGNIN', email, continueUrl: 'http://localhost/' });
  expect(sent.ok, await sent.clone().text()).toBe(true);
  let link: string | undefined;
  await expect.poll(async () => (link = await oobLinkFor(email, 0))).toBeTruthy();
  const oobCode = new URL(link!).searchParams.get('oobCode');
  const signedIn = (await (await post(`${IDT}/accounts:signInWithEmailLink?key=fake-api-key`, { email, oobCode })).json()) as { localId: string };
  const now = new Date().toISOString();
  const fields = {
    schemaVersion: { integerValue: '1' },
    createdAt: { timestampValue: now },
    updatedAt: { timestampValue: now },
    syncedAt: { timestampValue: now },
    lastClientVersion: { stringValue: 'e2e' },
    ...(lastSeen ? { lastSeenRelease: { stringValue: lastSeen } } : {}),
  };
  const made = await fetch(`${FIRESTORE}/users?documentId=${signedIn.localId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...ADMIN },
    body: JSON.stringify({ fields }),
  });
  expect(made.ok, await made.clone().text()).toBe(true);
  return signedIn.localId;
}

/** Email link sign-in through the dialog, up to the return to the app (as in password-sign-in.emu.ts). */
async function signInWithLink(page: Page, email: string): Promise<void> {
  const had = await codeCount(email);
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(email);
  await dialog.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(dialog.getByLabel('Password', { exact: true })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(dialog).toContainText(`We sent a link to ${email}.`);
  let link: string | undefined;
  await expect.poll(async () => (link = await oobLinkFor(email, had))).toBeTruthy();
  const sent = new URL(link!);
  const back = new URL(sent.searchParams.get('continueUrl')!);
  for (const k of ['mode', 'oobCode', 'apiKey', 'lang']) {
    const v = sent.searchParams.get(k);
    if (v) back.searchParams.set(k, v);
  }
  await page.goto(back.toString());
}

for (const [label, lastSeen] of [
  ['an older lastSeenRelease', OLDER],
  ['no lastSeenRelease', null],
] as const) {
  test(`AC 22 / LOG-084 (d) an email-link account with no password and ${label}: Set a password, then What's new only after it closes; never two dialogs at once`, async ({ browser }) => {
    const email = `wn-link-${label.startsWith('no') ? 'none' : 'old'}-${RUN}@example.test`;
    const uid = await existingLinkAccount(email, lastSeen);
    const page = await newPage(browser);
    const most = await watchDialogs(page);
    await signInWithLink(page, email);
    const setPw = dialogHeading(page, 'Set a password');
    await expect(setPw).toBeVisible();
    await page.waitForTimeout(1500); // What's new would have opened by now if it did not wait
    await expect(whatsNew(page)).toHaveCount(0);
    expect(await dialogs(page).count()).toBe(1);
    await setPw.getByLabel('New password', { exact: true }).fill(['Wn', RUN, 'p6'].join('-'));
    await setPw.getByRole('button', { name: 'Save password' }).click();
    await expect(setPw).toBeHidden();
    // An existing account is not asked for a username (SYNC-154 is the first sign-in's); What's new follows Set a password.
    await expect(whatsNew(page)).toBeVisible(); // only after Set a password has closed
    await expect(dialogHeading(page, 'Choose a username')).toHaveCount(0);
    await expect(whatsNew(page).getByRole('heading', { level: 3 })).toHaveText([NEWEST.title]);
    expect(await dialogs(page).count()).toBe(1);
    await whatsNew(page).getByRole('button', { name: 'Oh, cool!' }).click();
    await expect(whatsNew(page)).toHaveCount(0);
    await expect.poll(async () => (await accountDoc(uid))['lastSeenRelease']?.stringValue).toBe(NEWEST.version);
    expect(await most()).toBe(1);
  });
}

test("AC 22 / LOG-084 (d) an account whose username was released (H-1583): Choose a new username, then What's new only after it closes; never two dialogs at once", async ({ browser }) => {
  const email = `wn-released-${RUN}@example.test`;
  const password = ['Wn', RUN, 'r3'].join('-');
  const uid = await existingAccount(email, password, OLDER, 'old name');
  const page = await newPage(browser);
  const most = await watchDialogs(page);
  await signInWithPassword(page, email, password);
  const choose = dialogHeading(page, 'Choose a new username');
  await expect(choose).toBeVisible();
  await expect(choose).toContainText('Your username “old name” is no longer available. Choose a new one.');
  await page.waitForTimeout(1500); // What's new would have opened by now if it did not wait
  await expect(whatsNew(page)).toHaveCount(0);
  expect((await accountDoc(uid))['lastSeenRelease']?.stringValue).toBe(OLDER);
  await choose.getByRole('button', { name: 'Not now' }).click();
  await expect(choose).toHaveCount(0);
  await expect(whatsNew(page)).toBeVisible();
  await expect(whatsNew(page).getByRole('heading', { level: 3 })).toHaveText([NEWEST.title]);
  await whatsNew(page).getByRole('button', { name: 'Oh, cool!' }).click();
  await expect(whatsNew(page)).toHaveCount(0);
  await expect.poll(async () => (await accountDoc(uid))['lastSeenRelease']?.stringValue).toBe(NEWEST.version);
  expect(await most()).toBe(1);
});

test("AC 22 / LOG-084 (d) a dialog the user opened before the account check ended stays alone: What's new opens only after it closes", async ({ browser }) => {
  const email = `wn-open-${RUN}@example.test`;
  const password = ['Wn', RUN, 'o8'].join('-');
  const uid = await existingAccount(email, password, OLDER);
  const page = await newPage(browser);
  const most = await watchDialogs(page);
  await signInWithPassword(page, email, password);
  await expect(whatsNew(page)).toBeVisible();
  await page.keyboard.press('Escape'); // dismissing would record the release: put the older value back
  await expect(whatsNew(page)).toHaveCount(0);
  await expect.poll(async () => (await accountDoc(uid))['lastSeenRelease']?.stringValue).toBe(NEWEST.version);
  const patch = await fetch(`${FIRESTORE}/users/${uid}?updateMask.fieldPaths=lastSeenRelease`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...ADMIN },
    body: JSON.stringify({ fields: { lastSeenRelease: { stringValue: OLDER } } }),
  });
  expect(patch.ok, await patch.clone().text()).toBe(true);

  // Reload with every Firestore request held, so the account check cannot end until the test lets it.
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route(/127\.0\.0\.1:8080/, async (route) => {
    await held;
    await route.continue().catch(() => undefined);
  });
  await page.reload();
  await expect(page.locator('.account-trigger').first()).toBeVisible();
  await page.locator('.account-trigger').first().click();
  await page.getByRole('menuitem', { name: 'Account Information' }).click();
  const info = page.getByRole('dialog');
  await expect(info.getByRole('heading', { name: 'Password', exact: true })).toBeVisible();
  release(); // the account check now ends, with Account Information still open
  await page.waitForTimeout(3000);
  await expect(whatsNew(page)).toHaveCount(0);
  expect(await dialogs(page).count()).toBe(1);
  await page.keyboard.press('Escape');
  await expect(whatsNew(page)).toBeVisible();
  await expect(info.getByRole('heading', { name: 'Password', exact: true })).toHaveCount(0);
  expect(await dialogs(page).count()).toBe(1);
  expect(await most()).toBe(1);
});
