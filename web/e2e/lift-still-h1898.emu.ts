/**
 * H-1898: a friend tile and a trade tile on the Friends page stay still while the pointer rests on their lowest rows,
 * and a press there opens the tile's link. Two fresh accounts on the emulators; helpers as in friends-two-user.emu.ts.
 *
 * Run with `npm run e2e:emulators` (playwright.emulators.config.ts); see brain/05-Services/Browser Tests.md.
 */
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';
import { pressPauseOver } from './fixtures';
import { expectStill } from './lift-still';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;

/** Short unique names (usernames are at most 20 characters); prefixes differ from the other files'. */
const RUN = Date.now().toString(36);
const A = { email: `la-${RUN}@example.test`, name: `La${RUN}` };
const B = { email: `lb-${RUN}@example.test`, name: `Lb${RUN}` };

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

const spa = (page: Page, path: string) =>
  page.evaluate((p) => {
    history.pushState({}, '', p);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);

async function uidOf(name: string): Promise<string> {
  const r = await fetch(`${FIRESTORE}/usernames/${name.toLowerCase()}`, { headers: { Authorization: 'Bearer owner' } });
  return ((await r.json()) as { fields: { uid: { stringValue: string } } }).fields.uid.stringValue;
}

test.afterAll(async () => {
  for (const c of contexts) await c.close().catch(() => undefined);
});

test('H-1898: a friend tile and a trade tile stay still under a pointer on their lowest rows, and a press there opens them', async ({ browser }) => {
  const a = await newUser(browser, A);
  const b = await newUser(browser, B);
  const uidA = await uidOf(A.name);
  await spa(a, '/friends');
  await a.getByRole('button', { name: 'Add friend' }).first().click();
  await a.getByRole('dialog').getByLabel('Username').fill(B.name);
  await a.getByRole('dialog').getByRole('button', { name: 'Send request' }).click();
  await expect(a.getByRole('dialog')).toBeHidden();
  await spa(b, '/friends');
  await b.locator('[data-list="incoming"] li', { hasText: A.name }).locator('[data-action="accept"]').click();

  const friend = b.locator(`li[data-uid="${uidA}"]`);
  await expect(friend.locator('.counts')).toContainText(/cop(y|ies)/); // the tile has its counts: no more change of height
  await expectStill(b, 'friend tile', friend, friend.locator('a.name'), 2, 1);

  // A gift: one of B's cards that isn't locked in a deck.
  await spa(b, `/friends/trades/new?with=${uidA}`);
  await b.getByRole('button', { name: 'Add your cards' }).click();
  const picker = b.getByRole('dialog');
  await picker.locator('button[data-add]:not([aria-disabled="true"])').first().click();
  await expect(b.locator('.column').first().locator('.line')).toHaveCount(1);
  await picker.getByRole('button', { name: 'Close' }).first().click();
  await expect(picker).toBeHidden();
  await b.getByRole('checkbox', { name: `${A.name} sends nothing` }).check();
  await b.getByRole('button', { name: 'Review trade' }).click();
  await pressPauseOver(b);
  await b.getByRole('dialog').getByRole('button', { name: 'Send trade' }).click();
  await expect(b.getByRole('dialog')).toBeHidden();
  await spa(b, '/friends/trades');
  const trade = b.locator('[data-list="trades-friends"] li').first();
  await expect(trade).toBeVisible();
  await b.waitForTimeout(6_000); // the "Trade sent" notice is gone
  await expectStill(b, 'trade tile', trade, trade.locator('a.open'), 2, 1);
});
