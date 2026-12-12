/**
 * H-1237 (SPEC-020 AC 21, SCAN-004; SPEC-010 SYNC-091): sign-out while the Scan cards view is open, with a real account on
 * the Firebase emulators (`npm run e2e:emulators`). The view must close, stop every camera track and drop its kept scan
 * list from session storage. (A sign-out in another tab does not reach an open tab today; that is app-wide, not H-1229.)
 */
import { expect, test, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';
import { camState, installFakeCamera, showCard } from './fake-camera';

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
  await dialog.getByRole('textbox').fill(email);
  await dialog.getByRole('button', { name: 'Send link' }).click();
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
}

const scanKeys = (page: Page) => page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('rift.scan-list.')));

test('SCAN-004 / SYNC-091 / SPEC-020 AC 21: signing out while Scan cards is open closes the view, stops every track and clears the scan list', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const scanTab = await ctx.newPage();
  await installFakeCamera(scanTab, {});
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
  await ctx.close();
});
