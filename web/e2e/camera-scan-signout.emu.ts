/**
 * H-1237 (SPEC-020 AC 21, SCAN-004; SPEC-010 SYNC-091): sign-out while the Scan cards view is open, with a real account on
 * the Firebase emulators (`npm run e2e:emulators`). The view must close, stop every camera track and drop its kept scan
 * list from session storage. H-1782: the same for a sign-out in another tab, with a sheet open over the scanner.
 */
import { expect, test, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';
import { camState, holdExtraCopy, installFakeCamera, showCard } from './fake-camera';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const RUN = Date.now().toString(36);
const USER = { email: `scan-${RUN}@example.test`, name: `Sc${RUN}` };

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const dialog = page.getByRole('dialog');
  const codesFor = async () =>
    ((await (await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)).json()) as { oobCodes: { email: string; oobLink: string }[] }).oobCodes.filter(
      (c) => c.email === email,
    );
  const had = (await codesFor()).length;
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

const scanKeys = (page: Page) => page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('rift.scan-list.')));

test('SCAN-004 / SYNC-091 / SPEC-020 AC 21, AC 42: signing out while Scan cards is open closes the view, stops every track and clears the scan list; the chosen camera stays (SCAN-107, SYNC-141 (d))', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const scanTab = await ctx.newPage();
  await installFakeCamera(scanTab, {
    devices: [
      { deviceId: 'back', kind: 'videoinput', label: 'Back Camera', groupId: 'g' },
      { deviceId: 'c2', kind: 'videoinput', label: 'camera 2, facing back', groupId: 'g' },
    ],
  });
  await holdExtraCopy(scanTab); // SPEC-020 0.8.0: the card stays in view
  await signIn(scanTab, USER.email);
  const dialog = scanTab.getByRole('dialog');
  await dialog.getByLabel('Username').fill(USER.name);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await scanTab.getByRole('link', { name: 'Collection' }).first().click();
  const add = scanTab.locator('app-empty-state button', { hasText: 'Add to your collection' });
  await expect(add).toBeVisible({ timeout: 30_000 });
  await add.click();
  await scanTab.getByRole('menuitem', { name: 'Scan cards' }).click();
  const scan = scanTab.locator('app-scan-screen');
  await expect(scan.locator('.pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  await scan.getByRole('button', { name: 'Choose camera' }).click();
  await scanTab.getByRole('menuitemradio', { name: 'Camera 2' }).click();
  await expect(scan.locator('.pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  expect(await scanTab.evaluate(() => localStorage.getItem('device-scan-camera'))).toBe('c2');
  await showCard(scanTab, { code: 'OGN • 247/298', name: ['Daughter of the Void'] });
  await expect(scan.locator('.row')).toHaveCount(1, { timeout: 30_000 });
  await expect.poll(() => scanKeys(scanTab)).toHaveLength(1);
  expect((await camState(scanTab)).live).toBe(1);

  // The account signs out while the view is open. The view covers the account menu, so the test makes the same call
  // the menu's Sign out button makes (SyncService.signOut, reached through Angular's dev-mode debug API).
  const result = await scanTab.evaluate(async () => {
    const ng = (window as unknown as { ng: { getComponent: (e: Element) => { sync: { signOut: () => Promise<string> } } } }).ng;
    return ng.getComponent(document.querySelector('app-account-menu')!).sync.signOut();
  });
  expect(result).toBe('ok');

  // The scanning tab: the view is gone, the camera stopped, the list cleared, nothing asked.
  await expect(scan).toHaveCount(0, { timeout: 30_000 });
  await expect(scanTab.getByRole('alertdialog')).toHaveCount(0);
  expect((await camState(scanTab)).live).toBe(0);
  expect(await scanKeys(scanTab)).toEqual([]);
  expect(await scanTab.evaluate(() => localStorage.getItem('device-scan-camera'))).toBe('c2');
  await ctx.close();
});

/** A new account with an empty collection, the scanner open and one card on its list. */
async function scanOne(page: Page, who: { email: string; name: string }): Promise<void> {
  await installFakeCamera(page, {});
  await holdExtraCopy(page);
  await signIn(page, who.email);
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Username').fill(who.name);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: 'Collection' }).first().click();
  await page.locator('app-empty-state button', { hasText: 'Add to your collection' }).click();
  await page.getByRole('menuitem', { name: 'Scan cards' }).click();
  const scan = page.locator('app-scan-screen');
  await expect(scan.locator('.pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  await showCard(page, { code: 'OGN • 247/298', name: ['Daughter of the Void'] });
  await expect(scan.locator('.row')).toHaveCount(1, { timeout: 30_000 });
  await expect.poll(() => scanKeys(page)).toHaveLength(1);
}

/** The account signs out in a second tab, once its session is restored there (the call its Sign out button makes). */
async function signOutInOtherTab(page: Page): Promise<void> {
  interface Sync { uid: () => string | null; signOut: () => Promise<string> }
  interface Dev { ng: { getComponent: (e: Element) => { sync: Sync } } }
  const other = await page.context().newPage();
  await other.goto('/');
  await expect(other.locator('app-account-menu')).toBeAttached({ timeout: 30_000 });
  await expect.poll(() => other.evaluate(() => !!(window as unknown as Dev).ng.getComponent(document.querySelector('app-account-menu')!).sync.uid()), { timeout: 30_000 }).toBe(true);
  const result = await other.evaluate(() => (window as unknown as Dev).ng.getComponent(document.querySelector('app-account-menu')!).sync.signOut());
  expect(result).toBe('ok');
}

/** The scanner and everything over it are gone, the page can be used, and the account's collection is still empty. */
async function nothingLeft(page: Page, email: string): Promise<void> {
  await expect(page.locator('app-scan-screen')).toHaveCount(0);
  await expect(page.locator('mat-dialog-container')).toHaveCount(0);
  await page.waitForTimeout(600); // time for a sheet to open again, or the camera to start again
  await expect(page.locator('mat-dialog-container')).toHaveCount(0);
  expect((await camState(page)).live).toBe(0);
  expect(await scanKeys(page)).toEqual([]);
  await page.getByRole('link', { name: 'Decks' }).first().click();
  await expect(page).toHaveURL(/\/decks/);
  await signIn(page, email);
  await page.getByRole('link', { name: 'Collection' }).first().click();
  await expect(page.locator('app-empty-state button', { hasText: 'Add to your collection' })).toBeVisible({ timeout: 30_000 });
}

test('H-1782 / SCAN-004 / SYNC-091: signing out in another tab with "Is this the right card?" open closes the sheet and the scanner; nothing is added and the page can be used', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const who = { email: `scan3-${RUN}@example.test`, name: `Se${RUN}` };
  await scanOne(page, who);
  await page.locator('app-scan-screen .not-right').click();
  await expect(page.getByRole('dialog', { name: 'Is this the right card?' })).toBeVisible();
  await signOutInOtherTab(page);
  await nothingLeft(page, who.email);
  await ctx.close();
});

test('H-1782 / SCAN-004 / IMP-084 / SYNC-091: signing out in another tab with the import review open from the scanner closes both; nothing is added and the page can be used', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const who = { email: `scan4-${RUN}@example.test`, name: `Sf${RUN}` };
  await scanOne(page, who);
  await page.locator('app-scan-screen').getByRole('button', { name: 'Add 1 copy' }).click();
  await expect(page.getByRole('dialog', { name: 'Add to your collection' }).getByRole('button', { name: 'Add cards' })).toBeVisible();
  await signOutInOtherTab(page);
  await nothingLeft(page, who.email);
  await ctx.close();
});

test('SPEC-020 AC 38 / H-1251 / SCAN-064 / IMP-073: on an account\'s first write the add notice with Undo shows; the one-time COPY-094 line waits until it is gone', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await installFakeCamera(page, {});
  await holdExtraCopy(page); // SPEC-020 0.8.0: no read adds a copy; the extra copy is camera-scan-extra-h1780
  const who = { email: `scan2-${RUN}@example.test`, name: `Sd${RUN}` };
  await signIn(page, who.email);
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Username').fill(who.name);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: 'Collection' }).first().click();
  await page.locator('app-empty-state button', { hasText: 'Add to your collection' }).click();
  await page.getByRole('menuitem', { name: 'Scan cards' }).click();
  const scan = page.locator('app-scan-screen');
  await expect(scan.locator('.pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  await showCard(page, { code: 'OGN • 247/298', name: ['Daughter of the Void'] });
  await expect(scan.locator('.row')).toHaveCount(1, { timeout: 30_000 });
  await scan.getByRole('button', { name: 'Add 1 copy' }).click();
  await page.getByRole('dialog', { name: 'Add to your collection' }).getByRole('button', { name: 'Add cards' }).click();
  const notice = page.locator('mat-snack-bar-container');
  await expect(notice.getByText('Added 1 copy of 1 card.')).toBeVisible({ timeout: 30_000 });
  await expect(notice.getByRole('button', { name: 'Undo' })).toBeVisible();
  // Still the add notice a few seconds later (the migration runs after the write).
  await page.waitForTimeout(3000);
  await expect(notice.getByText('Added 1 copy of 1 card.')).toBeVisible();
  await ctx.close();
});
