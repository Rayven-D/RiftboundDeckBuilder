/**
 * H-1829 (SPEC-006 DECK-166 (c), AC 82; SPEC-010 SYNC-091): the kept draft of a new deck with real accounts on the Firebase
 * emulators (`npm run e2e:emulators`). It is gone after signing out, after another tab signs out and after switching
 * account, and account B never sees account A's draft.
 */
import { expect, test, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const RUN = Date.now().toString(36);
const A = { email: `draft-a-${RUN}@example.test`, name: `Da${RUN}` };
const B = { email: `draft-b-${RUN}@example.test`, name: `Db${RUN}` };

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

/** The first sign-in of an account: it also chooses its username. */
async function signUp(page: Page, who: { email: string; name: string }): Promise<void> {
  await signIn(page, who.email);
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Username').fill(who.name);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  // The closed dialog's history entry is taken off a moment later (dialog-history.ts); a page.goto in that moment is aborted (H-2171).
  await expect.poll(() => page.evaluate(() => 'riftDialog' in ((history.state as object | null) ?? {}))).toBe(false);
}

/** The call the account menu's Sign out makes, reached through Angular's dev-mode debug API. */
async function signOut(page: Page): Promise<void> {
  const result = await page.evaluate(async () => {
    const ng = (window as unknown as { ng: { getComponent: (e: Element) => { sync: { signOut: () => Promise<string> } } } }).ng;
    return ng.getComponent(document.querySelector('app-account-menu')!).sync.signOut();
  });
  expect(result).toBe('ok');
}

const draftKeys = (page: Page) => page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('rift.new-deck.')));
const heading = (page: Page) => page.locator('#guide-heading');
const choose = (page: Page) => page.locator('app-guide-card button.card:not([aria-disabled="true"]):not([aria-pressed="true"])');

/** A new deck with a Legend, still unsaved: this tab keeps it. */
async function startDeck(page: Page): Promise<void> {
  await page.goto('/decks/new');
  await expect(heading(page)).toContainText('Legend', { timeout: 60_000 });
  await choose(page).first().click();
  await expect.poll(() => draftKeys(page)).toHaveLength(1);
}

/** The new deck page has nothing of an earlier deck. */
async function expectEmptyNewDeck(page: Page): Promise<void> {
  await page.goto('/decks/new');
  await expect(heading(page)).toContainText('Legend', { timeout: 60_000 });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('New deck');
  await expect(page.getByText('Earlier deck kept.')).toHaveCount(0);
  expect(await draftKeys(page)).toEqual([]);
}

test('DECK-166 (c) AC 82 SYNC-091: the draft of a new deck is gone after signing out, after another tab signs out and after switching account; account B never sees it', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  ctx.on('page', (p) => p.on('dialog', (d) => void d.accept())); // leaving a page with an unsaved deck asks
  const tab = await ctx.newPage();

  await test.step('signing out in this tab', async () => {
    await signUp(tab, A);
    await startDeck(tab);
    await tab.reload();
    await expect(tab.getByText('Earlier deck kept.')).toBeVisible({ timeout: 60_000 });
    await signOut(tab);
    await expect.poll(() => draftKeys(tab)).toEqual([]);
  });

  await test.step('switching to account B in this tab', async () => {
    await signUp(tab, B);
    await expectEmptyNewDeck(tab);
    await signOut(tab);
  });

  const other = await ctx.newPage();
  await test.step('signing out in another tab', async () => {
    await signIn(tab, A.email);
    await startDeck(tab);
    await other.goto('/');
    await expect(other.locator('app-account-menu')).toBeAttached({ timeout: 60_000 });
    await signOut(other);
    await expect.poll(() => draftKeys(tab)).toEqual([]);
  });

  await test.step('account B signs in in the other tab while the old deck may still be on screen here', async () => {
    await signIn(other, B.email);
    await expect.poll(() => other.evaluate(() => (JSON.parse(localStorage.getItem('rift.syncLog') ?? 'null') as { uid: string | null } | null)?.uid ?? null)).not.toBeNull();
    // A change to the old deck, if this tab still shows it, is kept for nobody.
    if (await choose(tab).count()) await choose(tab).first().click();
    await tab.waitForTimeout(500);
    expect(await draftKeys(tab)).toEqual([]);
    await expectEmptyNewDeck(tab);
  });
  await ctx.close();
});
