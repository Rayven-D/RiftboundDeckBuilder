/**
 * H-2143 (sweep 2026-12-26, Friends 1): the second press of a double press on the Friends and Trades pages never answers a
 * question unseen, never opens a trade and never makes a counter-offer a gift. H-2145: Back to the Trades tab. Run with
 * `npm run e2e:emulators`; see brain/05-Services/Browser Tests.md.
 *
 * One throwaway account signs in. Its friends and trades are invented and written as the admin, so no second browser is
 * needed. The rule itself: second-press.spec.ts; the other pages: second-press-h2137.e2e.ts.
 */
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';
import { middleOf, overlap, pressBoth, under, type Box, type Spot } from './double-press';
import { SEEN_RELEASE, pressPauseOver, scrollSettled } from './fixtures';

const PROJECT = environment.firebase.projectId;
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const RUN = Date.now().toString(36);
const T0 = Date.now() - 86_400_000;
const PHONE = { width: 390, height: 844 };
const FRIENDS = 12;
const CLOSED = 45;
const ME = { email: `dp-${RUN}@example.test`, password: ['Dp', RUN, 'z3'].join('-'), name: `Dp${RUN}` };
const friend = (i: number) => ({ uid: `dp-${RUN}-${i}`, name: `F${String(i).padStart(2, '0')}${RUN}` });
const waitsForMe = `dpme${RUN}`;
const closedId = (i: number) => `dpold${String(i).padStart(2, '0')}${RUN}`;

// ---- the emulators (as in stand-in-label-h1810.emu.ts) ----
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
const account = () => ({ schemaVersion: 1, createdAt: new Date(T0), updatedAt: new Date(T0), syncedAt: new Date(T0) });

/** A trade between me and friend `i`, last changed `at`. */
async function trade(me: string, id: string, i: number, at: number, over: Record<string, Json>): Promise<void> {
  const f = friend(i);
  const sending = [{ cardKey: 'sample card', copyKey: 'SMP-001', count: 1 }];
  const receiving = [{ cardKey: 'sample spell', copyKey: 'SMP-002', count: 1 }];
  const proposer = (over['proposer'] as string | undefined) ?? me;
  await write(`trades/${id}`, {
    schemaVersion: 1, parties: [me, f.uid], partyNames: { [me]: ME.name, [f.uid]: f.name }, initiator: proposer, proposer,
    awaiting: null, status: 'pending', cancelReason: null, revision: 1, sending, receiving, emptySide: 'none',
    history: [{ revision: 1, by: proposer, action: 'proposed', at: new Date(at), sending, receiving, emptySide: 'none' }],
    createdAt: new Date(at), updatedAt: new Date(at), closedAt: null, expireAt: null, ...over,
  });
}

let context: BrowserContext;
let page: Page;
let me = '';

test.beforeAll(async ({ browser }) => {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ME.email, password: ME.password, returnSecureToken: true }),
  });
  expect(r.ok, await r.clone().text()).toBe(true);
  const { localId, idToken } = (await r.json()) as { localId: string; idToken: string };
  me = localId;
  await write(`users/${me}`, { ...account(), lastClientVersion: 'web-dev', ...(SEEN_RELEASE ? { lastSeenRelease: SEEN_RELEASE } : {}) });
  const claimed = await fetch(`http://127.0.0.1:5001/${PROJECT}/us-south1/claimUsername`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data: { username: ME.name } }),
  });
  expect(claimed.ok, await claimed.clone().text()).toBe(true);
  for (let i = 0; i < FRIENDS; i++) {
    const f = friend(i);
    await write(`users/${f.uid}`, { ...account(), username: f.name });
    await write(`users/${me}/friends/${f.uid}`, { username: f.name, since: new Date(T0) });
    await write(`users/${f.uid}/friends/${me}`, { username: ME.name, since: new Date(T0) });
    await trade(me, `dpmine${i}${RUN}`, i, T0 + i, { awaiting: f.uid });
  }
  // One card of mine for five of theirs, so the trade's page is longer than a phone and its buttons lie at the bottom.
  const five = [1, 2, 3, 4, 5].map((n) => ({ cardKey: `sample card ${n}`, copyKey: `SMP-00${n}`, count: 1 }));
  await trade(me, waitsForMe, 0, T0 + 1000, { proposer: friend(0).uid, awaiting: me, sending: five });
  for (let i = 0; i < CLOSED; i++) {
    const at = T0 - i * 60_000; // 0 is the newest
    await trade(me, closedId(i), i % FRIENDS, at, { status: 'accepted', closedAt: new Date(at) });
  }

  context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const panel = page.getByRole('dialog');
  await panel.getByRole('textbox', { name: 'Email address' }).fill(ME.email);
  await panel.getByLabel('Password', { exact: true }).fill(ME.password);
  await panel.getByLabel('Password', { exact: true }).press('Enter');
  await expect(panel).toBeHidden();
});
test.afterAll(async () => {
  await context?.close();
});

// ---- the page ----
const rows = (list: string) => page.locator(`[data-list="${list}"] > li`);
const question = () => page.locator('app-confirm-dialog');
const confirm = () => question().locator('.confirm');
const still = () => page.waitForTimeout(400);
/** The question's red button lies at the spot. */
const onConfirm = (at: Spot) => page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('app-confirm-dialog .confirm'), at);

/** Opens the page from the start, so nothing kept from the test before is in it. */
async function open(path: string, size: { width: number; height: number }, ready: Locator): Promise<void> {
  await page.setViewportSize(size);
  await page.goto(path);
  await expect(ready.first()).toBeVisible();
  await still();
}

/** Where the red button of the question is that \`opener\` asks by keyboard; the question is closed again. */
async function redButton(opener: Locator): Promise<Box> {
  await opener.press('Enter');
  await expect(confirm()).toBeVisible();
  await still();
  const box = (await confirm().boundingBox())!;
  await page.keyboard.press('Escape');
  await expect(question()).toHaveCount(0);
  await still();
  return box;
}

/** Scrolls so that \`box\` (in the window) comes to the height of the red button. */
async function levelWith(red: Box, box: Box): Promise<void> {
  await page.evaluate((dy) => window.scrollBy({ top: dy, behavior: 'instant' }), box.y + box.height / 2 - (red.y + red.height / 2));
  await scrollSettled(page);
}

/** The one of these whose left to right the red button covers most: a tile of the second column. */
async function acrossFrom(red: Box, all: Locator): Promise<Locator> {
  let best = { cover: 0, at: -1 };
  for (const [at, l] of (await all.all()).entries()) {
    const b = (await l.boundingBox())!;
    const cover = Math.min(b.x + b.width, red.x + red.width) - Math.max(b.x, red.x);
    if (at > 2 && cover > best.cover) best = { cover, at }; // not in the first row: it can't come up far enough
  }
  expect(best.at, 'a tile across from the red button').toBeGreaterThan(0);
  return all.nth(best.at);
}

for (const height of [760, 900])
  for (const gap of [130, 250]) {
    test(`TRADE-065 / H-2143 (1440x${height}, ${gap} ms): Cancel trade pressed twice where the question's red button will be: the question stands and no trade is cancelled`, async () => {
      await open('/friends/trades', { width: 1440, height }, rows('trades-friends'));
      await expect(rows('trades-friends')).toHaveCount(FRIENDS);
      const buttons = page.locator('[data-list="trades-friends"] .cancel-trade');
      const red = await redButton(buttons.first());
      const button = await acrossFrom(red, buttons);
      await levelWith(red, (await button.boundingBox())!);
      const at = overlap((await button.boundingBox())!, [red], 'Cancel trade and the red button');
      await pressBoth(page, at, at, gap);
      await pressPauseOver(page);
      await expect(question()).toContainText('Cancel this trade?');
      expect(await onConfirm(at), 'the second press lay on the red button').toBe(true);
      await expect(page.locator('mat-snack-bar-container')).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(question()).toHaveCount(0);
      await expect(rows('trades-friends')).toHaveCount(FRIENDS);
    });

    test(`FRND-022 / H-2143 (1440x${height}, ${gap} ms): Remove friend pressed twice where the question's red button will be: the question stands and no friend is removed`, async () => {
      await open('/friends', { width: 1440, height }, rows('friends'));
      await expect(rows('friends')).toHaveCount(FRIENDS);
      const more = page.locator('[data-list="friends"] [data-action="more"]');
      const item = page.getByRole('menuitem', { name: 'Remove friend' });
      const openMenu = async (i: number) => {
        await more.nth(i).click();
        await expect(item).toBeVisible();
        await still();
        return (await item.boundingBox())!;
      };
      await openMenu(0);
      const red = await redButton(item);
      // The menu's item across from the red button, in the second row of tiles or below it.
      let at: Spot | null = null;
      for (let i = 0; i < FRIENDS && !at; i++) {
        const seen = (await more.nth(i).boundingBox())!;
        await levelWith(red, { ...seen, y: seen.y + seen.height / 2 + 32 }); // the menu opens under its button
        const mine = await openMenu(i);
        const [w, h] = [
          Math.min(mine.x + mine.width, red.x + red.width) - Math.max(mine.x, red.x),
          Math.min(mine.y + mine.height, red.y + red.height) - Math.max(mine.y, red.y),
        ];
        if (w >= 8 && h >= 8) at = overlap(mine, [red], 'Remove friend and the red button');
        else {
          await page.keyboard.press('Escape');
          await expect(item).toHaveCount(0);
        }
      }
      expect(at, 'a menu across from the red button').not.toBeNull();
      await pressBoth(page, at!, at!, gap);
      await pressPauseOver(page);
      await expect(question()).toContainText('Remove F');
      expect(await onConfirm(at!), 'the second press lay on the red button').toBe(true);
      await page.keyboard.press('Escape');
      await expect(question()).toHaveCount(0);
      await expect(rows('friends')).toHaveCount(FRIENDS);
    });
  }

test('FRND-078 / H-2151 (1440): Your Displayed Cards pressed twice: the picker stays, though the second press lies beside it; a press there after the pause closes it', async () => {
  await open('/friends', { width: 1440, height: 900 }, rows('friends'));
  await page.locator('.page-more').click();
  const item = page.getByRole('menuitem', { name: 'Your Displayed Cards' });
  await expect(item).toBeVisible();
  await still();
  const box = (await item.boundingBox())!;
  const at = { x: box.x + box.width - 12, y: box.y + box.height / 2 }; // the end near the edge of the window
  const picker = page.locator('app-displayed-cards-picker');
  await pressBoth(page, at);
  await expect(picker).toBeVisible();
  await pressPauseOver(page);
  await still();
  await expect(picker).toBeVisible();
  expect(await under(page, at)).toBe('the backdrop');
  await page.mouse.click(at.x, at.y);
  await expect(picker).toHaveCount(0);
});

test('TRADE-111 / H-2143 (390): Show older trades pressed twice: 20 more, and the trade that lies there now stays shut; a press after the pause opens it', async () => {
  await open('/friends/trades', PHONE, rows('trades-history'));
  const older = page.locator('.show-older');
  await older.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await scrollSettled(page);
  await expect(rows('trades-history')).toHaveCount(20);
  const at = await middleOf(older);
  await pressBoth(page, at, at, 250);
  await expect(rows('trades-history')).toHaveCount(40);
  await pressPauseOver(page);
  await expect(page).toHaveURL(/\/friends\/trades$/);
  await page.mouse.click(at.x, at.y);
  await expect(page).toHaveURL(/\/friends\/trades\/dpold/);
});

test('TRADE-019 / H-2143 (390): Counter pressed twice, the second time just after the page has drawn: "sends nothing (a gift)" stays unticked; a press after the pause ticks it', async () => {
  const url = `/friends/trades/${waitsForMe}`;
  const counter = page.locator('.bar-actions .counter');
  const box = page.locator('.nothing-box').last();
  // H-2160: a page loaded in the background could take the delay meant for the page that opens.
  await page.addInitScript(() => Object.assign(window, { requestIdleCallback: () => 0 }));
  // Where the box is on the page that opens, by keyboard. Where Counter is depends on the trade's cards; here it is moved there.
  await open(url, PHONE, counter);
  const before = await middleOf(counter);
  await counter.press('Enter');
  await expect(box).toBeVisible();
  await still();
  const theirs = (await box.boundingBox())!;
  await open(url, PHONE, counter);
  // A style sheet, not a style: the bar is drawn anew when the server's answer comes.
  await page.addStyleTag({ content: `app-trade-detail .bar-actions { transform: translateY(${theirs.y + theirs.height / 2 - before.y}px); }` });
  await still();
  const at = overlap((await counter.boundingBox())!, [theirs], 'Counter and "sends nothing"');

  // The page's code takes longer than the 400 ms of the rule.
  let slow = true;
  await page.route(/\.js(\?|$)/, async (r) => {
    if (slow) {
      slow = false;
      await new Promise((done) => setTimeout(done, 500));
    }
    await r.continue();
  });
  await page.mouse.click(at.x, at.y);
  await box.waitFor();
  await page.mouse.click(at.x, at.y);
  await page.unroute(/\.js(\?|$)/);
  expect(slow, 'the page was loaded late').toBe(false);
  await pressPauseOver(page);
  const ticked = box.locator('input');
  await expect(ticked).not.toBeChecked();
  expect(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.nothing-box'), at), 'the second press lay on the box').toBe(true);
  await expect(page.locator('.column').last().locator('.line')).toHaveCount(5);
  await page.mouse.click(at.x, at.y);
  await expect(ticked).toBeChecked();
  await page.mouse.click(at.x, at.y); // nothing left to discard
  await expect(ticked).not.toBeChecked();
});

test('TRADE-111 / H-2145 (390): Back from an older trade: the 40 loaded trades are there and the trade is where it was; through the tab the list starts again', async () => {
  await open('/friends/trades', PHONE, rows('trades-history'));
  await page.locator('.show-older').click();
  await expect(rows('trades-history')).toHaveCount(40);
  const link = rows('trades-history').nth(32).locator('a.open');
  await link.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await scrollSettled(page);
  const at = await middleOf(link);
  await page.mouse.click(at.x, at.y);
  await expect(page).toHaveURL(new RegExp(`/friends/trades/${closedId(32)}$`));
  await expect(page.locator('.trade-meta')).toBeVisible();
  await page.goBack();
  await expect(rows('trades-history')).toHaveCount(40, { timeout: 3_000 });
  await expect.poll(async () => Math.abs((await middleOf(link)).y - at.y)).toBeLessThanOrEqual(2);
  await scrollSettled(page);
  expect(Math.abs((await middleOf(link)).y - at.y)).toBeLessThanOrEqual(2);
  // A new visit: the newest 20, from the top.
  await page.locator('.tab-bar').getByRole('link', { name: 'Collection' }).click();
  await expect(page).toHaveURL(/\/collection$/);
  await page.locator('.tab-bar').getByRole('link', { name: 'Friends' }).click();
  await page.locator('#trades-tab').click();
  await expect(rows('trades-history')).toHaveCount(20);
});
