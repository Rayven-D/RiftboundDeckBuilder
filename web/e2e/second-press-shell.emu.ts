/**
 * Double presses found in the Shell sweep of 2026-12-26 that need a signed-in account, the second press 250 ms after the first in
 * the same place: the account button, Sync now, Sign out, Not now, and Set a new password (H-2164). Run with
 * `npm run e2e:emulators`; see brain/05-Services/Browser Tests.md. The others are in second-press-shell.e2e.ts.
 *
 * Two throwaway accounts: one written as the admin with eight empty decks, one made in the app for "Choose a username". No card
 * pictures. The tests run in this order: Sign out ends the first account's session.
 */
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { sampleDeckId } from '../src/app/shared/collection/sample-data';
import { environment } from '../src/environments/environment.emulators';
import { middleOf, overlap, pressBoth, type Box } from './double-press';
import { SEEN_RELEASE, pressPauseOver } from './fixtures';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const RUN = Date.now().toString(36);
const AT = new Date(Date.now() - 86_400_000);
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const DECKS = 8;
const ME = { email: `sh-${RUN}@example.test`, password: ['Sh', RUN, 'z3'].join('-'), name: `Sh${RUN}` };
const NEW = { email: `sn-${RUN}@example.test`, password: ['Sn', RUN, 'z3'].join('-') };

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
/** The emails to set a new password that were sent to the account. */
async function resetEmails(): Promise<number> {
  const r = await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`);
  const { oobCodes } = (await r.json()) as { oobCodes: { email: string; requestType: string }[] };
  return oobCodes.filter((c) => c.email === ME.email && c.requestType === 'PASSWORD_RESET').length;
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
  const stamps = { schemaVersion: 1, createdAt: AT, updatedAt: AT, syncedAt: AT };
  await write(`users/${me}`, { ...stamps, lastClientVersion: 'web-dev', ...(SEEN_RELEASE ? { lastSeenRelease: SEEN_RELEASE } : {}) });
  const claimed = await fetch(`http://127.0.0.1:5001/${PROJECT}/us-south1/claimUsername`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data: { username: ME.name } }),
  });
  expect(claimed.ok, await claimed.clone().text()).toBe(true);
  for (let i = 0; i < DECKS; i++)
    await write(`users/${me}/decks/${sampleDeckId(300 + i)}`, {
      ...stamps, deletedAt: null, name: `Shell deck ${i}`, format: 'standard', source: { kind: 'user' }, sourceFormat: 'manual', notes: '',
      catalogVersion: 'v', legend: null, champion: null, main: [], sideboard: [], battlefields: [], runes: [], copies: {}, copiesUpdatedAt: AT,
    });

  context = await browser.newContext({ viewport: DESKTOP, reducedMotion: 'reduce' });
  page = await context.newPage();
  await page.goto('/decks');
  await page.locator('.header-account').click();
  const panel = page.getByRole('dialog');
  await panel.getByRole('textbox', { name: 'Email address' }).fill(ME.email);
  await panel.getByLabel('Password', { exact: true }).fill(ME.password);
  await panel.getByLabel('Password', { exact: true }).press('Enter');
  await expect(panel).toBeHidden();
  await expect(page.locator('app-deck-tile')).toHaveCount(DECKS);
});
test.afterAll(async () => {
  await context?.close();
});

// ---- the page ----
const still = (p: Page = page) => p.waitForTimeout(400);
const dialogs = (p: Page = page) => p.locator('mat-dialog-container');
const menu = () => page.locator('.account-menu-panel');
const boxes = async (l: Locator): Promise<Box[]> => (await Promise.all((await l.all()).map((e) => e.boundingBox()))).filter((b) => b !== null);

/** Your Decks, loaded from the start: no menu, dialog or notice is left from the test before. */
async function openDecks(size: { width: number; height: number }): Promise<Locator> {
  await page.setViewportSize(size);
  await page.goto('/decks');
  await expect(page.locator('app-deck-tile')).toHaveCount(DECKS);
  const account = page.locator(size.width < 640 ? '.tab-bar .account-tab' : '.account-trigger');
  await expect(account).toHaveAttribute('aria-label', `Account: ${ME.name}`);
  await still();
  return account;
}
/** The account menu, opened by keyboard, so no press is remembered. */
async function openMenu(account: Locator, item: string): Promise<Locator> {
  await account.press('Enter');
  const found = menu().getByRole('menuitem', { name: item, exact: true });
  await expect(found).toBeVisible();
  await still();
  return found;
}

for (const size of [PHONE, DESKTOP]) {
  test(`SYNC-150 (${size.width}): the account button pressed twice, 250 ms apart: the menu stays open`, async () => {
    const at = await middleOf(await openDecks(size));
    await pressBoth(page, at, at, 250);
    await pressPauseOver(page);
    await expect(menu()).toBeVisible();
  });

  test(`SYNC-150 (${size.width}): the account button pressed once opens the menu; a second press 600 ms later closes it`, async () => {
    const at = await middleOf(await openDecks(size));
    await page.mouse.click(at.x, at.y);
    await expect(menu()).toBeVisible();
    await pressPauseOver(page);
    await expect(menu()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu()).toHaveCount(0);
    await still();
    await pressBoth(page, at, at, 600);
    await expect(menu()).toHaveCount(0);
  });
}

test('SYNC-151 (390): Sync now pressed twice, 250 ms apart, over a deck: no deck opens', async () => {
  const item = await openMenu(await openDecks(PHONE), 'Sync now');
  const at = overlap((await item.boundingBox())!, await boxes(page.locator('app-deck-tile a')), 'Sync now and a deck');
  await pressBoth(page, at, at, 250);
  await pressPauseOver(page);
  await still();
  await expect(page).toHaveURL(/\/decks$/);
  await expect(menu()).toHaveCount(0);
  await expect(dialogs()).toHaveCount(0);
});

test('SYNC-181 / H-2164 (1440): Set a new password pressed twice, 250 ms apart, sends one email; a press after a second sends another', async () => {
  const item = await openMenu(await openDecks(DESKTOP), 'Account Information');
  await item.press('Enter');
  const button = dialogs().getByRole('button', { name: 'Set a new password, by email', exact: true });
  await expect(button).toBeVisible();
  await still();
  expect(await resetEmails()).toBe(0);
  const at = await middleOf(button);
  await pressBoth(page, at, at, 250);
  await expect(page.locator('mat-snack-bar-container')).toContainText('We sent a link to');
  await page.waitForTimeout(1500); // a second email would be there by now
  expect(await resetEmails()).toBe(1);
  await expect(button).not.toHaveAttribute('aria-disabled', 'true');
  await page.mouse.click(at.x, at.y);
  await expect.poll(resetEmails).toBe(2);
});

test('SYNC-090 (390): Sign out in the question pressed twice, 250 ms apart, over the account tab: signed out, and no sign-in dialog opens', async () => {
  const account = await openDecks(PHONE);
  const item = await openMenu(account, 'Sign out');
  await item.press('Enter');
  const answer = dialogs().getByRole('button', { name: 'Sign out', exact: true });
  await expect(answer).toBeVisible();
  await still();
  const at = overlap((await answer.boundingBox())!, [(await account.boundingBox())!], "the question's Sign out and the account tab");
  await pressBoth(page, at, at, 250);
  await expect(account).toHaveText(/Sign in/);
  await pressPauseOver(page);
  await expect(dialogs()).toHaveCount(0);
});

test('SYNC-154 (390): Not now in Choose a username pressed twice, 250 ms apart, over the tab bar: the page stays', async ({ browser }) => {
  const own = await browser.newContext({ viewport: PHONE, reducedMotion: 'reduce' });
  try {
    const p = await own.newPage();
    await p.goto('/wishlist');
    await p.locator('.tab-bar .account-tab').click();
    const panel = p.getByRole('dialog');
    await panel.getByRole('button', { name: 'Create account' }).click();
    await panel.getByRole('textbox', { name: 'Email address' }).fill(NEW.email);
    await panel.getByLabel('Password', { exact: true }).fill(NEW.password);
    await panel.locator('button.submit').press('Enter');
    await expect(p.getByRole('heading', { name: 'Choose a username' })).toBeVisible();
    await still(p);
    const button = dialogs(p).getByRole('button', { name: 'Not now', exact: true });
    const at = overlap((await button.boundingBox())!, await boxes(p.locator('.tab-bar a')), 'Not now and a tab');
    await pressBoth(p, at, at, 250);
    await pressPauseOver(p);
    await still(p);
    await expect(dialogs(p)).toHaveCount(0);
    await expect(p).toHaveURL(/\/wishlist$/);
  } finally {
    await own.close();
  }
});
