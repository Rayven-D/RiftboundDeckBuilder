/**
 * TEMPORARY, H-2060: how fast is a friend's Collection with many cards? Copy into web/e2e/, run with
 * playwright.emulators.config.ts on the emulators, delete afterwards. Two throwaway accounts with the Large test set
 * (1,667 cards, three printings each). Not a pass or fail test: it prints lines that start with SPEED.
 * Compared in one run: the friend's Collection (every tile drawn) narrowed by its address to about 170 and 1,700 tiles,
 * whole (about 5,000), and the own Collection (only the rows near the view), at 390 x 844, at full speed and
 * with the processor slowed 4 times as a stand-in for a mid-range phone. The dev build is slower than production.
 */
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = { headers: { Authorization: 'Bearer owner' } };


const RUN = Date.now().toString(36);
const A = { email: `sa-${RUN}@example.test`, name: `Sa${RUN}` };
const B = { email: `sb-${RUN}@example.test`, name: `Sb${RUN}` };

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
  await page.getByRole('dialog').getByText(/^Large: /).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Load' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  return page;
}

const spa = (page: Page, path: string) =>
  page.evaluate((p) => {
    history.pushState({}, '', p);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);

async function doc(path: string): Promise<Record<string, unknown>> {
  const r = await fetch(`${FIRESTORE}/${path}`, ADMIN);
  return ((await r.json()) as { fields?: Record<string, unknown> }).fields ?? {};
}
async function exists(path: string): Promise<boolean> {
  return (await fetch(`${FIRESTORE}/${path}`, ADMIN)).status === 200;
}
async function uidOf(name: string): Promise<string> {
  const f = await doc(`usernames/${name.toLowerCase()}`);
  return (f['uid'] as { stringValue: string }).stringValue;
}
async function openFriends(page: Page): Promise<void> {
  await spa(page, '/friends');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Friends');
}


let a: Page;
let b: Page;
let uidA = '';
let uidB = '';

test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  a = await newUser(browser, A);
  b = await newUser(browser, B);
  [uidA, uidB] = [await uidOf(A.name), await uidOf(B.name)];
  await expect.poll(async () => 'cards' in (await doc(`users/${uidA}/state/collection`)), { timeout: 120_000 }).toBe(true);
  await openFriends(a);
  await a.getByRole('button', { name: 'Add friend' }).first().click();
  await a.getByRole('dialog').getByLabel('Username').fill(B.name);
  await a.getByRole('dialog').getByRole('button', { name: 'Send request' }).click();
  await expect(a.getByRole('dialog')).toBeHidden();
  await openFriends(b);
  await b.locator('[data-list="incoming"] li', { hasText: A.name }).locator('[data-action="accept"]').click();
  await expect(b.locator(`li[data-uid="${uidA}"]`)).toBeVisible();
  await expect.poll(() => exists(`users/${uidB}/friends/${uidA}`)).toBe(true);
});
test.afterAll(async () => {
  for (const c of contexts) await c.close().catch(() => undefined);
});

/** Opens `path` inside the app and waits for the first tile and two frames; milliseconds. */
const openTime = (page: Page, path: string) =>
  page.evaluate(async (p) => {
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    const from = performance.now();
    history.pushState({}, '', p);
    window.dispatchEvent(new PopStateEvent('popstate'));
    while (!document.querySelector('app-collection-tile')) await frame();
    await frame();
    await frame();
    return Math.round(performance.now() - from);
  }, path);

/** Scrolls for about 4 seconds, 40 px a frame, and reads the time between frames. */
const scrolling = (page: Page) =>
  page.evaluate(async () => {
    const frame = () => new Promise<number>((r) => requestAnimationFrame(r));
    const gaps: number[] = [];
    let last = await frame();
    const end = last + 4000;
    while (last < end) {
      window.scrollBy(0, 40);
      const now = await frame();
      gaps.push(now - last);
      last = now;
    }
    gaps.sort((x, y) => x - y);
    const at = (q: number) => Math.round(gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * q))]);
    return { frames: gaps.length, median: at(0.5), p95: at(0.95), worst: at(1), over50: gaps.filter((g) => g > 50).length, scrolledTo: Math.round(scrollY), pageHeight: document.documentElement.scrollHeight };
  });

test('SPEED of a friend\'s Collection with many cards', async () => {
  test.setTimeout(600_000);
  await b.setViewportSize({ width: 390, height: 844 });
  const cdp = await b.context().newCDPSession(b);
  const friend = `/friends/${uidA}/collection`;
  await openTime(b, friend); // the first open also fetches the view and card data; not measured
  for (const slow of [1, 4]) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
    for (const [name, path] of [
      ['friend, about 170 tiles', `${friend}?set=GNA,GNB&q=Ashen`],
      ['friend, about 1,700 tiles', `${friend}?set=GNA,GNB`],
      ['friend, about 5,000 tiles', friend],
      ['own, about 1,700 tiles, only the rows near the view drawn', '/collection?set=GNA,GNB'],
    ] as const) {
      const opens: number[] = [];
      for (let i = 0; i < 3; i++) {
        await spa(b, '/friends');
        await expect(b.locator('app-collection-tile')).toHaveCount(0);
        await b.waitForTimeout(300);
        opens.push(await openTime(b, path));
      }
      const drawn = await b.locator('app-collection-tile').count();
      const count = await b.locator('#count-line').first().textContent().catch(() => null);
      console.log('SPEED', JSON.stringify({ slow, name, drawn, count: count?.trim(), opens, ...(await scrolling(b)) }));
    }
  }
});
