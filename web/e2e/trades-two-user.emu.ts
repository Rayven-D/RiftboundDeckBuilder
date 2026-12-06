/**
 * H-834 SPEC-019 AC 23 / TRADE-163 (d): the two-user trade on the emulators, in a real browser, as the users do it.
 * Two fresh accounts (email link through the Auth emulator), usernames, the Small test set each (SPEC-013), friends,
 * A wishes for a card, B offers it from A's wishlist (TRADE-004 (b)), A counters (TRADE-019: the roles swap), B accepts
 * (TRADE-090). Then both collections, A's wishlist and both receipts are checked, and the notices both see (TRADE-110a,
 * TRADE-113). Run with `npm run e2e:emulators` (playwright.emulators.config.ts); see brain/05-Services/Browser Tests.md.
 */
import { expect, test, type Browser, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.development';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;

/** Short unique names (usernames are at most 20 characters). */
const RUN = Date.now().toString(36);
const A = { email: `a-${RUN}@example.test`, name: `Ari${RUN}` };
const B = { email: `b-${RUN}@example.test`, name: `Bea${RUN}` };

/** Cards of the Small set both own (generated catalog, the same for every account). */
const WISHED = { key: 'ashen gambit 31', name: 'Ashen Gambit 31', copy: 'GND-004' };
const ASKED = { key: 'bright hauler 22', name: 'Bright Hauler 22', copy: 'GNC-113' };

/** The sign-in link the Auth emulator "sent", opened in the page (the address is stored on this device). */
async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill(email);
  await dialog.getByRole('button', { name: 'Send link' }).click();
  let link: string | undefined;
  await expect
    .poll(async () => {
      const r = (await (await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)).json()) as { oobCodes: { email: string; oobLink: string }[] };
      link = r.oobCodes.filter((c) => c.email === email).pop()?.oobLink;
      return !!link;
    })
    .toBe(true);
  // The emulator's link carries the app's continue URL; the app reads mode / oobCode from its own address.
  const sent = new URL(link!);
  const back = new URL(sent.searchParams.get('continueUrl')!);
  for (const k of ['mode', 'oobCode', 'apiKey', 'lang']) {
    const v = sent.searchParams.get(k);
    if (v) back.searchParams.set(k, v);
  }
  await page.goto(back.toString());
}

/** A fresh account: sign in, choose the username, load the Small test set. */
async function newUser(browser: Browser, who: { email: string; name: string }): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await signIn(page, who.email);
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Username').fill(who.name);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: 'Collection' }).first().click();
  await page.getByRole('button', { name: 'Load test data' }).click();
  await page.getByRole('dialog').getByText('Small: 150 cards').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Load' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  return page;
}

/** The latest top notice's text. */
const notice = (page: Page) => page.locator('mat-snack-bar-container').last();

/** Firestore emulator reads as the admin (`Bearer owner` skips the rules). */
async function doc(path: string): Promise<Record<string, unknown>> {
  const r = await fetch(`${FIRESTORE}/${path}`, { headers: { Authorization: 'Bearer owner' } });
  return ((await r.json()) as { fields?: Record<string, unknown> }).fields ?? {};
}
async function uidOf(name: string): Promise<string> {
  const f = await doc(`usernames/${name.toLowerCase()}`);
  return (f['uid'] as { stringValue: string }).stringValue;
}
/** Copies of one printing in a user's cloud collection (`state/collection` → cards[k].p[copyKey]). */
async function owned(uid: string, cardKey: string, copyKey: string): Promise<number> {
  const cards = (await doc(`users/${uid}/state/collection`))['cards'] as { mapValue: { fields: Record<string, unknown> } } | undefined;
  const card = cards?.mapValue.fields[cardKey] as { mapValue: { fields: { p?: { mapValue: { fields: Record<string, { integerValue: string }> } } } } } | undefined;
  return Number(card?.mapValue.fields.p?.mapValue.fields[copyKey]?.integerValue ?? 0);
}

test('SPEC-019 AC 23 / TRADE-163 (d): two friends trade from a wishlist, counter and accept; both collections and the wishlist follow', async ({ browser }) => {
  // Two fresh accounts with the Small set each.
  const a = await newUser(browser, A);
  const b = await newUser(browser, B);
  const [uidA, uidB] = [await uidOf(A.name), await uidOf(B.name)];

  // Friends (SPEC-018).
  await a.getByRole('link', { name: 'Friends' }).first().click();
  await a.getByRole('button', { name: 'Add friend' }).click();
  await a.getByRole('dialog').getByLabel('Username').fill(B.name);
  await a.getByRole('dialog').getByRole('button', { name: 'Send request' }).click();
  await expect(a.getByRole('dialog')).toBeHidden();
  await b.getByRole('link', { name: 'Friends' }).first().click();
  await b.getByRole('button', { name: 'Accept' }).first().click();
  await expect(b.locator('[data-list="friends"]').getByText(A.name)).toBeVisible();

  // A wishes for the card (Any printing, Want 1).
  await a.getByRole('link', { name: 'Wishlist' }).first().click();
  await a.getByRole('button', { name: /Add cards/ }).first().click();
  await a.getByRole('dialog').getByRole('button', { name: new RegExp(`Add.*${WISHED.name}`) }).first().click();
  await a.keyboard.press('Escape');
  await expect(a.getByText('Want 1').first()).toBeVisible();
  // getFriendView reads the cloud: wait for A's wishlist push (debounced) before B opens A's pages.
  await expect.poll(async () => JSON.stringify(await doc(`users/${uidA}/state/wishlist`)).includes(WISHED.key)).toBe(true);

  const before = {
    aWished: await owned(uidA, WISHED.key, WISHED.copy),
    aAsked: await owned(uidA, ASKED.key, ASKED.copy),
    bWished: await owned(uidB, WISHED.key, WISHED.copy),
    bAsked: await owned(uidB, ASKED.key, ASKED.copy),
  };

  // TRADE-004 (b): B offers the card from A's wishlist (in-app navigation, so the friend view is open).
  await b.locator('[data-list="friends"]').getByRole('link', { name: 'View' }).first().click();
  await b.locator('.friend-tabs').getByRole('link', { name: 'Wishlist' }).click();
  await b.getByRole('link', { name: `Offer ${WISHED.name} to ${A.name}` }).click();
  await expect(b.getByRole('heading', { level: 1 })).toHaveText(`Trade with ${A.name}`);
  const sending = b.locator('.column').first();
  await expect(sending.locator('.line .name')).toHaveText(WISHED.name); // TRADE-015 pre-fill: Want 1 → ×1
  await expect(sending.locator('.line output')).toHaveText('1');
  // TRADE-011: B asks for one of A's cards (A's visible copies, through getFriendView).
  await b.getByRole('button', { name: `Add ${A.name}'s cards` }).click();
  const picker = b.getByRole('dialog');
  await picker.getByRole('searchbox').fill(ASKED.name);
  await picker.getByRole('button', { name: new RegExp(`${ASKED.name} \\(${ASKED.copy}`) }).click();
  await picker.getByRole('button', { name: 'Close' }).click();
  await b.getByRole('button', { name: 'Review trade' }).click();
  await expect(b.getByRole('dialog').getByRole('heading', { level: 2 })).toHaveText(`Send this trade to ${A.name}?`);
  await b.getByRole('dialog').getByRole('button', { name: 'Send trade' }).click();
  await expect(notice(b)).toContainText(`Trade sent to ${A.name}.`);

  // A: the trade waits for A (TRADE-110 / 111) → Review → Counter (TRADE-019: A becomes the proposer).
  await a.getByRole('link', { name: 'Friends' }).first().click();
  await a.locator('.friends-tab', { hasText: 'Trades' }).click();
  await a.locator('[data-list="trades-you"]').getByRole('link', { name: /^Review/ }).click();
  await expect(a.getByRole('heading', { level: 1 })).toHaveText(`Trade from ${B.name}`);
  await a.getByRole('button', { name: 'Counter' }).click();
  await expect(a.getByRole('heading', { level: 1 })).toHaveText(`Counter ${B.name}'s trade`);
  const aSends = a.locator('.column').first().locator('.line');
  await expect(aSends.locator('.name')).toHaveText(ASKED.name);
  await aSends.locator('.more').click(); // A offers 2 instead of 1
  await expect(aSends.locator('output')).toHaveText('2');
  await a.getByRole('button', { name: 'Review trade' }).click();
  await a.getByRole('dialog').getByRole('button', { name: 'Send counter-offer' }).click();
  await expect(notice(a)).toContainText(`Counter-offer sent to ${B.name}.`);

  // B: the TRADE-113 notice, then Review → Accept trade (TRADE-018 confirm) → TRADE-090 on the server.
  await expect(notice(b)).toContainText(`${A.name} sent a counter-offer.`);
  await b.getByRole('link', { name: 'Friends' }).first().click();
  await b.locator('.friends-tab', { hasText: 'Trades' }).click();
  await b.locator('[data-list="trades-you"]').getByRole('link', { name: /^Review/ }).click();
  await expect(b.locator('.trade-meta')).toContainText('Counter-offer · round 2');
  await b.locator('.bar-actions').getByRole('button', { name: 'Accept trade' }).click();
  const confirm = b.locator('app-confirm-dialog');
  await expect(confirm.locator('.confirm-body')).toHaveText('1 card leaves your collection and 2 arrive in your Card Inbox.');
  await confirm.getByRole('button', { name: 'Accept trade' }).click();
  await expect(notice(b)).toContainText('Trade done. 2 cards are in your Card Inbox.', { timeout: 60_000 });
  // TRADE-113: A is told, with the wishlist sentence from A's receipt.
  await expect(notice(a)).toContainText(`${B.name} accepted your trade.`);
  await expect(notice(a)).toContainText('1 card left your wishlist');

  // Both collections moved (cloud documents), and A's wishlist counted down (TRADE-094).
  await expect.poll(() => owned(uidA, WISHED.key, WISHED.copy)).toBe(before.aWished + 1);
  await expect.poll(() => owned(uidA, ASKED.key, ASKED.copy)).toBe(before.aAsked - 2);
  await expect.poll(() => owned(uidB, WISHED.key, WISHED.copy)).toBe(before.bWished - 1);
  await expect.poll(() => owned(uidB, ASKED.key, ASKED.copy)).toBe(before.bAsked + 2);
  await a.getByRole('link', { name: 'Wishlist' }).first().click();
  await expect(a.getByText('Want 1')).toBeHidden();

  // The accepted trade, for B: "Accepted", no actions, where the copies went (TRADE-114, B's own receipt).
  await expect(b.locator('.trade-meta .status')).toHaveText('Accepted');
  await expect(b.locator('.bar-actions')).toHaveCount(0);
  await expect(b.locator('.receipt')).toContainText('Added to Card Inbox');
  // History on both sides (TRADE-111).
  await a.getByRole('link', { name: 'Friends' }).first().click();
  await a.locator('.friends-tab', { hasText: 'Trades' }).click();
  await expect(a.locator('[data-list="trades-history"] .closed-status').first()).toHaveText('Accepted');
});
