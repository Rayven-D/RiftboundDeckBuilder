/**
 * H-1507 (SPEC-012 v0.3.0 section H, ACs 14, 16 and 18; SPEC-010 v0.39 SYNC-188, AC 129) against the Firebase
 * emulators (`npm run e2e:emulators`): the What's new dialog after a real sign-in, the account's `lastSeenRelease` in
 * the first-sign-in create, and the one `update()` a dismissal makes, through the real rules.
 *
 * Data: the bundled `changelog.json` (its newest dated release stands in for the spec's 0.0.7).
 */
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';
import { CHANGELOG } from './fixtures';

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

const whatsNew = (page: Page) => page.getByRole('dialog', { name: "What's new" });

async function accountDoc(uid: string): Promise<Record<string, { stringValue?: string }>> {
  const r = await fetch(`${FIRESTORE}/users/${uid}`, { headers: ADMIN });
  return ((await r.json()) as { fields?: Record<string, { stringValue?: string }> }).fields ?? {};
}

/** An account with a password, made straight against the emulators; its account document as an older build wrote it. */
async function existingAccount(email: string, password: string, lastSeen: string | null): Promise<string> {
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
