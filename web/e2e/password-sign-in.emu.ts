/**
 * H-1311 (SPEC-010 v0.37 section Q, ACs 119 to 124): email + password sign-in against the Firebase Auth emulator
 * (`npm run e2e:emulators`). The Auth emulator accepts the Email/Password provider with no config. Enumeration protection
 * is a console setting the emulator ignores (research fact 4), so the "same text either way" checks are the app's own.
 */
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const RUN = Date.now().toString(36);
const PW_USER = { email: `pw-${RUN}@example.test`, name: `Pw${RUN}`, password: ['Pw', RUN, 'x9'].join('-') };
const LINK_USER = { email: `link-${RUN}@example.test`, name: `Ln${RUN}`, first: ['Fi', RUN, 'k7'].join('-'), password: ['Ln', RUN, 'k9'].join('-') };
const OUT_USER = { email: `out-${RUN}@example.test`, password: ['Ou', RUN, 'o5'].join('-') };

interface OobCode { email: string; oobLink: string; oobCode: string; requestType: string }
const codesFor = async (email: string, type?: string): Promise<OobCode[]> =>
  ((await (await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)).json()) as { oobCodes: OobCode[] }).oobCodes.filter(
    (c) => c.email === email && (!type || c.requestType === type),
  );

const contexts: BrowserContext[] = [];
async function newPage(browser: Browser, width = 1440, height = 900): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height } });
  contexts.push(ctx);
  const p = await ctx.newPage();
  if (process.env['DEBUG_PAGE']) {
    p.on('console', (m) => console.log('PAGE', m.type(), m.text().slice(0, 300)));
    p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
    p.on('crash', () => console.log('PAGE CRASHED'));
  }
  return p;
}
test.afterAll(async () => {
  for (const c of contexts) await c.close();
});

async function openSignIn(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  return dialog;
}

async function chooseUsername(page: Page, name: string) {
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Username').fill(name);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
}

/** Email link sign-in through the dialog, up to the return to the app. */
async function signInWithLink(page: Page, email: string) {
  const dialog = await openSignIn(page);
  const had = (await codesFor(email, 'EMAIL_SIGNIN')).length;
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(email);
  await dialog.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(dialog).toContainText(`We sent a sign-in link to ${email}.`);
  let link: string | undefined;
  await expect
    .poll(async () => {
      const codes = await codesFor(email, 'EMAIL_SIGNIN');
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

const setPasswordDialog = (page: Page) => page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Set a password' }) });

async function signInWithPassword(page: Page, email: string, password: string) {
  const dialog = await openSignIn(page);
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(email);
  await dialog.getByLabel('Password', { exact: true }).fill(password);
  await dialog.getByLabel('Password', { exact: true }).press('Enter');
  return dialog;
}

test.describe.configure({ mode: 'serial' });

test('AC 120 / AC 124 Create account: 8 characters needed, then signed in, Choose a username, and the password kept nowhere', async ({ browser }) => {
  const page = await newPage(browser);
  let firebaseBeforePress = 0;
  page.on('request', (r) => {
    if (/identitytoolkit|securetoken|127\.0\.0\.1:9099/.test(r.url())) firebaseBeforePress++;
  });
  const dialog = await openSignIn(page);
  expect(firebaseBeforePress).toBe(0); // SYNC-176 (d): opening the dialog loads nothing
  await dialog.getByRole('button', { name: 'Create account' }).click();
  await expect(dialog.getByRole('heading', { name: 'Create account' })).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(PW_USER.email);
  const password = dialog.getByLabel('Password', { exact: true });
  await password.fill('1234567');
  const create = dialog.locator('button.submit');
  await expect(create).toHaveAttribute('aria-disabled', 'true');
  await password.fill(PW_USER.password);
  await expect(create).not.toHaveAttribute('aria-disabled', 'true');
  await create.click();
  await expect(page.getByText("You're signed in.")).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Choose a username' })).toBeVisible();
  await chooseUsername(page, PW_USER.name);
  await expect(page.locator('.account-trigger').first()).toContainText(PW_USER.name);
  // AC 124: nowhere in storage or the URL.
  const stored = await page.evaluate(async () => {
    const out: string[] = [location.href];
    for (const s of [localStorage, sessionStorage]) for (let i = 0; i < s.length; i++) out.push(s.getItem(s.key(i)!) ?? '');
    const dbs = (await indexedDB.databases?.()) ?? [];
    for (const d of dbs) {
      if (!d.name) continue;
      const db = await new Promise<IDBDatabase>((res, rej) => {
        const r = indexedDB.open(d.name!);
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      for (const store of Array.from(db.objectStoreNames)) {
        const all = await new Promise<unknown[]>((res) => {
          const r = db.transaction(store).objectStore(store).getAll();
          r.onsuccess = () => res(r.result);
          r.onerror = () => res([]);
        });
        out.push(JSON.stringify(all));
      }
      db.close();
    }
    return out;
  });
  expect(stored.some((v) => v.includes(PW_USER.password))).toBe(false);
});

test('AC 120 creating again with the same email shows the email-in-use line', async ({ browser }) => {
  const page = await newPage(browser);
  const dialog = await openSignIn(page);
  await dialog.getByRole('button', { name: 'Create account' }).click();
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(PW_USER.email);
  await dialog.getByLabel('Password', { exact: true }).fill(['another', 'pass', '1'].join('-'));
  await dialog.locator('button.submit').click();
  await expect(dialog.locator('.pw .error')).toHaveText('An account already uses this email. Sign in, or use Forgot password? to set a password.');
  await expect(dialog).toBeVisible();
});

test('AC 119 a wrong password keeps the dialog open with the mismatch line and focus in Password; the right one signs in', async ({ browser }) => {
  const page = await newPage(browser);
  const dialog = await signInWithPassword(page, PW_USER.email, 'not-the-password');
  await expect(dialog.locator('.pw .error')).toHaveText(
    "That email and password don't match. Try again, use Forgot password?, or email yourself a sign-in link.",
  );
  await expect(dialog.getByLabel('Password', { exact: true })).toBeFocused();
  await expect(page.getByText("Sign-in didn't complete.")).toHaveCount(0); // no SYNC-005 notice
  await dialog.getByLabel('Password', { exact: true }).fill(PW_USER.password);
  await dialog.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("You're signed in.")).toBeVisible();
  await expect(page.locator('.account-trigger').first()).toContainText(PW_USER.name);
  await page.locator('.account-trigger').first().click();
  await expect(page.getByRole('menu')).toContainText(`Signed in as ${PW_USER.email}`);
});

test('AC 121 Forgot password?: the same status for a known and an unknown address; only the known one gets a code', async ({ browser }) => {
  const page = await newPage(browser);
  const dialog = await openSignIn(page);
  await dialog.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(dialog.locator('.pw .error')).toHaveText('Enter your email address, then choose Forgot password? again.');
  await expect(dialog.getByRole('textbox', { name: 'Email address' })).toBeFocused();
  const before = (await codesFor(PW_USER.email, 'PASSWORD_RESET')).length;
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(PW_USER.email);
  await dialog.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(dialog.locator('.reset-status')).toHaveText(
    `If an account uses ${PW_USER.email}, we sent it a link to set a new password. Check your spam folder too.`,
  );
  await expect.poll(async () => (await codesFor(PW_USER.email, 'PASSWORD_RESET')).length).toBe(before + 1);
  const nobody = `nobody-${RUN}@example.test`;
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(nobody);
  await dialog.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(dialog.locator('.reset-status')).toHaveText(
    `If an account uses ${nobody}, we sent it a link to set a new password. Check your spam folder too.`,
  );
  expect(await codesFor(nobody, 'PASSWORD_RESET')).toHaveLength(0);
});

test('AC 125 / AC 122 / AC 123 an email-link account must set a password first, then Choose a username; Account Information can set a new one; it signs in with the password to the same account', async ({ browser }) => {
  // 1. AC 125: email link sign-in (creates the account); the required Set a password comes before Choose a username.
  const linkPage = await newPage(browser);
  await signInWithLink(linkPage, LINK_USER.email);
  const setPw = setPasswordDialog(linkPage);
  await expect(setPw).toBeVisible();
  await expect(setPw).toContainText(`Choose one for ${LINK_USER.email}.`);
  await expect(linkPage.getByRole('heading', { name: 'Choose a username' })).toHaveCount(0);
  await linkPage.keyboard.press('Escape'); // SYNC-185: it cannot be closed
  await expect(setPw).toBeVisible();
  const field = setPw.getByLabel('New password', { exact: true });
  await field.fill('short');
  await expect(setPw.getByRole('button', { name: 'Save password' })).toHaveAttribute('aria-disabled', 'true');
  await field.fill(LINK_USER.first);
  await setPw.getByRole('button', { name: 'Save password' }).click();
  await expect(setPw).toBeHidden();
  await expect(linkPage.getByText('Password saved.')).toBeVisible();
  await expect(linkPage.getByRole('dialog').getByRole('heading', { name: 'Choose a username' })).toBeVisible();
  await chooseUsername(linkPage, LINK_USER.name);

  // 2. AC 123: Account Information → Set a new password sends a reset email to the signed-in address.
  await linkPage.locator('.account-trigger').first().click();
  await linkPage.getByRole('menuitem', { name: 'Account Information' }).click();
  const info = linkPage.getByRole('dialog');
  await expect(info.getByRole('heading', { name: 'Password' })).toBeVisible();
  await info.getByRole('button', { name: 'Set a new password, by email' }).click();
  await expect(linkPage.getByText(`We sent a link to ${LINK_USER.email} to set a new password.`)).toBeVisible();
  let reset: string | undefined;
  await expect.poll(async () => (reset = (await codesFor(LINK_USER.email, 'PASSWORD_RESET')).pop()?.oobCode)).toBeTruthy();

  // 3. The user sets the password on Firebase's page; here, the same call that page makes.
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ oobCode: reset, newPassword: LINK_USER.password }),
  });
  expect(r.ok).toBe(true);

  // 4. AC 122: a fresh browser signs in with the password and lands in the same account (its username).
  const pwPage = await newPage(browser);
  const d2 = await signInWithPassword(pwPage, LINK_USER.email, LINK_USER.password);
  await expect(d2).toBeHidden();
  await expect(pwPage.locator('.account-trigger').first()).toContainText(LINK_USER.name);
  await expect(pwPage.getByRole('dialog')).toHaveCount(0); // no Choose a username: the account already existed
});

test('AC 126 Sign out from Set a password; a later link sign-in asks again, with no Choose a username after it; a password account is not asked', async ({ browser }) => {
  const page = await newPage(browser);
  await signInWithLink(page, OUT_USER.email);
  const setPw = setPasswordDialog(page);
  await expect(setPw).toBeVisible();
  await setPw.getByRole('button', { name: 'Sign out' }).click();
  await expect(setPw).toBeHidden();
  await expect(page.getByRole('button', { name: 'Sign in' }).first()).toBeVisible();

  const again = await newPage(browser);
  await signInWithLink(again, OUT_USER.email);
  const setPw2 = setPasswordDialog(again);
  await expect(setPw2).toBeVisible();
  await setPw2.getByLabel('New password', { exact: true }).fill(OUT_USER.password);
  await setPw2.getByRole('button', { name: 'Save password' }).click();
  await expect(again.getByText('Password saved.')).toBeVisible();
  await again.waitForTimeout(3000);
  await expect(again.getByRole('heading', { name: 'Choose a username' })).toHaveCount(0); // the account already existed

  // A password account signing in by email link is not asked (SYNC-184 (a), lookup says it has one).
  const pwByLink = await newPage(browser);
  await signInWithLink(pwByLink, PW_USER.email);
  await expect(pwByLink.locator('.account-trigger').first()).toContainText(PW_USER.name);
  await pwByLink.waitForTimeout(3000);
  await expect(setPasswordDialog(pwByLink)).toHaveCount(0);
});

test('SYNC-177 at 390 wide: the form fits, with full-width buttons and no sideways scroll', async ({ browser }) => {
  const page = await newPage(browser, 390, 844);
  const dialog = await openSignIn(page);
  await expect(dialog.getByRole('button', { name: 'Email me a sign-in link' })).toBeVisible();
  const overflow = await page.evaluate(() => {
    const panel = document.querySelector('mat-dialog-container')!;
    return { doc: document.documentElement.scrollWidth - innerWidth, panel: panel.scrollWidth - panel.clientWidth };
  });
  expect(overflow.doc).toBeLessThanOrEqual(0);
  expect(overflow.panel).toBeLessThanOrEqual(0);
  // The dialog scales in when it opens: measure once it has settled.
  await expect.poll(async () => (await dialog.locator('button.submit').boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(40);
  const submit = await dialog.locator('button.submit').boundingBox();
  const field = await dialog.getByRole('textbox', { name: 'Email address' }).boundingBox();
  expect(submit!.height).toBeGreaterThanOrEqual(40);
  expect(submit!.width).toBeGreaterThan(field!.width * 0.8); // full width under the fields
});
