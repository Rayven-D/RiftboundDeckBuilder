/**
 * H-834 SPEC-019 AC 23 / TRADE-163 (d): the two-user trade on the emulators, in a real browser, as the users do it.
 * Two fresh accounts (email link through the Auth emulator), usernames, the Small test set each (SPEC-013), friends,
 * A wishes for a card, B offers it from A's wishlist (TRADE-004 (b)), A counters (TRADE-019: the roles swap), B accepts
 * (TRADE-090). Then both collections, A's wishlist and both receipts are checked, and the notices both see (TRADE-110a,
 * TRADE-113). Run with `npm run e2e:emulators` (playwright.emulators.config.ts); see brain/05-Services/Browser Tests.md.
 */
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { environment } from '../src/environments/environment.emulators';
import { pressPauseOver } from './fixtures';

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
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(email);
  // SPEC-010 v0.37 password layout (RJ 2026-12-13): the first press makes the email link the active way, the second sends.
  await dialog.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(dialog.getByLabel('Password', { exact: true })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Email me a sign-in link' }).click();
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
  // SPEC-010 v0.38 (SYNC-185): an account without a password sets one first; a later sign-in is not asked.
  const setPw = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Set a password' }) });
  if (await setPw.waitFor({ timeout: 8_000 }).then(() => true, () => false)) {
    await setPw.getByLabel('New password', { exact: true }).fill(['E2e', 'pass', '1234'].join('-'));
    await setPw.getByRole('button', { name: 'Save password' }).click();
    await setPw.waitFor({ state: 'hidden' });
  }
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
  await page.getByRole('dialog').getByText(/^Small: 1?50 cards$/).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Load' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  return page;
}

/** The latest top notice's text. */
const notice = (page: Page) => page.locator('mat-snack-bar-container').last();

/** H-900: the notice's View / Dismiss buttons. */
const noticeButtons = (page: Page) => notice(page).getByRole('button');

/** H-900: focus is somewhere on the page, not dropped to <body>. */
const focusKept = (page: Page) => page.evaluate(() => !!document.activeElement && document.activeElement !== document.body);

/** H-905: a button's text colour, the theme's --color-danger, and its contrast with the first opaque background behind it. */
async function dangerCheck(page: Page, selector: string): Promise<{ color: string; danger: string; ratio: number }> {
  return page.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(sel)!;
    const probe = document.createElement('span');
    probe.style.color = 'var(--color-danger)';
    document.body.appendChild(probe);
    const danger = getComputedStyle(probe).color;
    probe.remove();
    const label = el.querySelector<HTMLElement>('.mdc-button__label') ?? el;
    const color = getComputedStyle(label).color;
    let bg = 'rgb(255, 255, 255)';
    for (let n: HTMLElement | null = el; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) {
        bg = c;
        break;
      }
    }
    const lum = (c: string) => {
      const [r, g, b] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
        const x = Number(v) / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [hi, lo] = [lum(color), lum(bg)].sort((x, y) => y - x);
    return { color, danger, ratio: (hi + 0.05) / (lo + 0.05) };
  }, selector);
}

const setTheme = (page: Page, theme: 'light' | 'dark') => page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);

/** H-908: the open picker's content doesn't scroll sideways. */
async function pickerFits(page: Page, open: () => Promise<void>): Promise<void> {
  await open();
  // H-1191: the picker is the shared Add cards shell; its scrolling body is .sheet-body.
  const content = page.locator('mat-dialog-container .sheet-body').last();
  await expect(content).toBeVisible();
  const width = () => content.evaluate((e) => ({ sw: e.scrollWidth, cw: e.clientWidth }));
  const own = await width();
  expect(own.sw).toBeLessThanOrEqual(own.cw);
  // H-1748: with the normal font every chip is whole, on one line.
  const chipLines = () => content.locator('app-meta-chip .t').evaluateAll((els) => [...new Set(els.map((e) => e.getClientRects().length))]);
  expect(await chipLines()).toEqual([1]);
  // H-1748: also with a wide system font (Linux's DejaVu Sans, or Verdana where it is missing).
  await page.evaluate(() => document.documentElement.style.setProperty('--font-sans', "'DejaVu Sans', Verdana, sans-serif"));
  const wide = await width();
  await page.evaluate(() => document.documentElement.style.removeProperty('--font-sans'));
  expect(wide.sw).toBeLessThanOrEqual(wide.cw);
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).last().click();
  await expect(page.getByRole('dialog')).toBeHidden();
}

/** H-1461: the ×N badge never covers the focus ring of Add 1 or Remove 1. Starts from Add 1 focused, and ends there. */
async function expectRingsOnTop(page: Page, add: Locator, remove: Locator): Promise<void> {
  await add.focus();
  for (const [key, half] of [['Tab', remove], ['Shift+Tab', add]] as const) {
    await page.keyboard.press(key); // the ring is for the keyboard, so move by keyboard
    await expect(half).toBeFocused();
    const m = await half.evaluate((b) => {
      const face = b.closest('.face')!;
      const z = (q: string) => Number(getComputedStyle(face.querySelector(q)!).zIndex);
      return { ring: b.matches(':focus-visible') ? getComputedStyle(b).outlineWidth : 'none', above: z('.overlay') > z('.badge-slot') };
    });
    expect(m, `${page.viewportSize()!.width}, ${key}`).toEqual({ ring: '3px', above: true });
  }
}

/**
 * H-910: the vertical centre of a button's icon and of its label text, in px; the label is measured on its text glyph
 * box (text nodes outside the icon). `null` when the label isn't shown (a phone's icon-only Add friend).
 */
async function iconLabelOffset(loc: Locator): Promise<number | null> {
  return loc.evaluate((el) => {
    const icon = el.querySelector('app-icon');
    if (!icon) return null;
    const ir = icon.getBoundingClientRect();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let top = Infinity;
    let bottom = -Infinity;
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent?.trim() || (n.parentElement && icon.contains(n.parentElement))) continue;
      if (n.parentElement && getComputedStyle(n.parentElement).clipPath !== 'none') continue; // visually hidden label (icon-only on a phone)
      const r = document.createRange();
      r.selectNodeContents(n);
      for (const b of Array.from(r.getClientRects())) {
        if (b.width === 0 || b.height === 0) continue;
        top = Math.min(top, b.top);
        bottom = Math.max(bottom, b.bottom);
      }
    }
    if (!isFinite(top)) return null;
    return Math.abs((ir.top + ir.bottom) / 2 - (top + bottom) / 2);
  });
}

/** H-910: every visible button in the list has its icon centred on its label within 1 px. */
async function expectIconsAligned(named: [string, Locator][]): Promise<void> {
  for (const [name, loc] of named) {
    await expect(loc.first(), name).toBeVisible();
    const off = await iconLabelOffset(loc.first());
    if (off !== null) expect(off, `${name} icon vs label centre`).toBeLessThanOrEqual(1);
  }
}

/** The colour of a CSS value (a custom property or a colour) as the browser resolves it. */
const resolveColor = (page: Page, value: string) =>
  page.evaluate((v) => {
    const probe = document.createElement('span');
    probe.style.color = v;
    document.body.appendChild(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  }, value);

/**
 * H-909: a segmented control's active segment has a 1 px edge in `--color-border-strong` (inset box-shadow) that reaches
 * 3:1 against the track (WCAG 1.4.11), in the current theme.
 */
async function expectActiveSegmentEdge(page: Page, active: Locator, track: Locator): Promise<number> {
  const edge = await resolveColor(page, 'var(--color-border-strong)');
  const shadow = await active.evaluate((e) => getComputedStyle(e).boxShadow);
  expect(shadow).toContain(edge);
  expect(shadow).toMatch(/inset/);
  const bg = await track.evaluate((e) => getComputedStyle(e).backgroundColor);
  const lum = (c: string) => {
    const [r, g, b] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
      const x = Number(v) / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(edge), lum(bg)].sort((x, y) => y - x);
  const ratio = (hi + 0.05) / (lo + 0.05);
  expect(ratio).toBeGreaterThanOrEqual(3);
  return ratio;
}

/** In-app navigation by address (the phone's tab bar has no Friends link; a reload would start a new session and show the banner). */
const spa = (page: Page, path: string) =>
  page.evaluate((p) => {
    history.pushState({}, '', p);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);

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

test('SPEC-019 AC 23 / TRADE-163 (d) / H-1461: two friends trade from a wishlist, counter and accept; both collections and the wishlist follow', async ({ browser }, testInfo) => {
  test.setTimeout(600_000); // two accounts, the whole trade, and the H-909 / H-910 / H-932 measurements at two widths
  const shot = (page: Page, name: string) => page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
  // Two fresh accounts with the Small set each.
  const a = await newUser(browser, A);
  const b = await newUser(browser, B);
  const [uidA, uidB] = [await uidOf(A.name), await uidOf(B.name)];

  // Friends (SPEC-018).
  await a.getByRole('link', { name: 'Friends' }).first().click();
  await a.getByRole('button', { name: 'Add friend' }).first().click();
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
  await expect(a.getByRole('button', { name: /, want 1/ }).first()).toBeVisible();
  // getFriendView reads the cloud: wait for A's wishlist push (debounced) before B opens A's pages.
  await expect.poll(async () => JSON.stringify(await doc(`users/${uidA}/state/wishlist`)).includes(WISHED.key)).toBe(true);

  const before = {
    aWished: await owned(uidA, WISHED.key, WISHED.copy),
    aAsked: await owned(uidA, ASKED.key, ASKED.copy),
    bWished: await owned(uidB, WISHED.key, WISHED.copy),
    bAsked: await owned(uidB, ASKED.key, ASKED.copy),
  };

  // TRADE-004 (b): B offers the card from A's wishlist. FRND-068 / H-865: a cold load (a deep link) of A's wishlist
  // shows A's data once the session restores.
  await b.goto(`/friends/${uidA}/wishlist`);
  // H-904 / H-910: the tile's Trade link is named "Trade: offer …" (its visible word first) and its icon sits on the label,
  // at 1440 and 390; the same in the details: the side panel at 1440, the sheet at 390 (FRND-071 (h)).
  const tradeLink = b.locator('.wish-cell').getByRole('link', { name: `Trade: offer ${WISHED.name}`, exact: true }); // F12 (H-1423): no "to <friend>"
  for (const width of [1440, 390]) {
    await b.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await expect(tradeLink).toHaveText('Trade');
    await expectIconsAligned([['wishlist tile Trade', tradeLink]]);
    await b.locator('.wish-cell app-wishlist-tile button').first().click();
    await expectIconsAligned([['wishlist details Trade', b.locator('app-friend-wish-details').getByRole('link', { name: /^Trade: offer/ })]]);
    if (width === 1440) {
      await expect(b.getByRole('dialog')).toHaveCount(0);
      continue;
    }
    await b.getByRole('dialog').getByRole('button', { name: 'Close' }).first().click();
    await expect(b.getByRole('dialog')).toBeHidden();
  }
  await b.setViewportSize({ width: 1440, height: 900 });
  await tradeLink.click();
  await expect(b.getByRole('heading', { level: 1 })).toHaveText(`Trade with ${A.name}`);
  // H-910: Add your cards / Add <friend>'s cards, 1440 and 390.
  for (const width of [1440, 390]) {
    await b.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await expectIconsAligned([
      ['Add your cards', b.getByRole('button', { name: 'Add your cards' })],
      ["Add friend's cards", b.getByRole('button', { name: `Add ${A.name}'s cards` })],
    ]);
  }
  await b.setViewportSize({ width: 1440, height: 900 });
  const sending = b.locator('.column').first();
  await expect(sending.locator('.line .name')).toHaveText(WISHED.name); // TRADE-015 pre-fill: Want 1 → ×1
  await expect(sending.locator('.line output')).toHaveText('1');
  // TRADE-011: B asks for one of A's cards (A's visible copies, through getFriendView).
  await b.getByRole('button', { name: `Add ${A.name}'s cards` }).click();
  const picker = b.getByRole('dialog');
  await picker.getByRole('searchbox').fill(ASKED.name);
  const askAdd = picker.getByRole('button', { name: new RegExp(`^Add ${ASKED.name} \\(${ASKED.copy}`) });
  const askRemove = picker.getByRole('button', { name: new RegExp(`^Remove 1 ${ASKED.name} \\(${ASKED.copy}`) });
  const receiving = b.locator('.column').nth(1);
  await expect(askRemove).toHaveCount(0); // SEARCH-069 (e): "Add 1" alone at 0
  await askAdd.click();
  // SEARCH-069 (e) / AC 25i (H-1201): at a count of 1 the overlay splits into Add 1 over Remove 1, at 1440 and 390.
  await expect(askRemove).toHaveCount(1);
  await expect(receiving.locator('.line .name')).toHaveText(ASKED.name);
  await expectRingsOnTop(b, askAdd, askRemove);
  await b.setViewportSize({ width: 390, height: 844 });
  await expect(askRemove).toHaveCount(1);
  await expectRingsOnTop(b, askAdd, askRemove);
  await b.setViewportSize({ width: 1440, height: 900 });
  await askRemove.click({ force: true }); // Remove 1 lowers the trade line; at 0 the line goes and the split closes
  await expect(receiving.locator('.line')).toHaveCount(0);
  await expect(askRemove).toHaveCount(0);
  await askAdd.click();
  await expect(receiving.locator('.line .name')).toHaveText(ASKED.name);
  await picker.getByRole('button', { name: 'Close' }).first().click(); // H-1191: the head's Close (the footer has one too)
  await b.getByRole('button', { name: 'Review trade' }).click();
  await expect(b.getByRole('dialog').getByRole('heading', { level: 2 })).toHaveText(`Send this trade to ${A.name}?`);
  await pressPauseOver(b);
  await b.getByRole('dialog').getByRole('button', { name: 'Send trade' }).click();
  await expect(notice(b)).toContainText(`Trade sent to ${A.name}.`);
  // H-1125 SPEC-018 FRND-005 (f) / AC 25: on A's Friends list, B's tile shows "Trade waiting for you" linking to the trade,
  // on its own line under the name: at 1440 an outlined chip, at 390 muted text with no border.
  const tradeId = (await (await fetch(`${FIRESTORE}:runQuery`, {
    method: 'POST',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'trades' }], where: { fieldFilter: { field: { fieldPath: 'parties' }, op: 'ARRAY_CONTAINS', value: { stringValue: uidA } } } } }),
  })).json() as { document?: { name: string } }[]).find((r) => r.document)!.document!.name.split('/').pop()!;
  await a.goto('/friends');
  const chip = a.getByRole('link', { name: `Trade waiting for you from ${B.name}` });
  for (const width of [1440, 390]) {
    await a.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await expect(chip).toHaveText('Trade waiting for you');
    await expect(chip).toHaveAttribute('href', `/friends/trades/${tradeId}`);
    await expect(chip.locator('app-icon')).toHaveAttribute('name', 'swap_horiz');
    const row = a.locator('[data-list="friends"] > li').filter({ has: chip });
    const [nameBox, chipBox] = [(await row.locator('.name').boundingBox())!, (await chip.boundingBox())!];
    const look = await chip.evaluate((el) => {
      const cs = getComputedStyle(el);
      const muted = getComputedStyle(document.documentElement).getPropertyValue('--color-text-muted').trim();
      const probe = document.createElement('span');
      probe.style.color = muted;
      document.body.append(probe);
      const mutedRgb = getComputedStyle(probe).color;
      probe.remove();
      return { border: cs.borderTopWidth, color: cs.color, mutedRgb };
    });
    if (width === 1440) {
      expect(look.border).toBe('1px'); // outlined
    } else {
      expect(look.border).toBe('0px');
      expect(look.color).toBe(look.mutedRgb);
      expect(chipBox.height).toBeGreaterThanOrEqual(44);
    }
    expect(chipBox.y).toBeGreaterThanOrEqual(nameBox.y + nameBox.height - 1);
    await shot(a, `h1125-chip-${width}`);
  }
  await a.setViewportSize({ width: 1440, height: 900 });

  // H-932 (TRADE-110a): A opens the app again (a new session). The sign-in notice is a banner at the top of the page
  // content (in flow, no timer). FRND-C3 / Friends finding 10 (H-1423): it is hidden on /friends and every /friends/*
  // page (the Trades tab and the rows say it), and shows again elsewhere.
  await a.goto('/collection');
  const banner = a.locator('app-trade-banner .trade-banner');
  await expect(banner).toContainText(`${B.name} sent you a trade.`);
  await expect(a.locator('mat-snack-bar-container')).toHaveCount(0);
  await expect(banner.getByRole('button', { name: 'View trades' })).toBeVisible();
  const dismissBox = (await banner.getByRole('button', { name: 'Dismiss' }).boundingBox())!;
  expect(dismissBox.width).toBeGreaterThanOrEqual(44);
  expect(dismissBox.height).toBeGreaterThanOrEqual(44);
  await spa(a, `/friends/${uidB}/collection`);
  await expect(a.locator('app-collection-tile').first()).toBeVisible();
  await expect(banner).toHaveCount(0);
  await spa(a, '/friends');
  await expect(banner).toHaveCount(0);
  await spa(a, '/collection');
  await expect(banner).toBeVisible();
  // H-932: the banner pushes the page down and covers nothing: the page content starts below it, and the page header
  // takes real clicks at 1440 and 390.
  for (const width of [1440, 390]) {
    await a.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const [bar, main, h1] = [(await banner.boundingBox())!, (await a.locator('#main').boundingBox())!, (await a.getByRole('heading', { level: 1 }).boundingBox())!];
    expect(main.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
    expect(h1.y).toBeGreaterThanOrEqual(bar.y + bar.height);
    // Nothing of the banner sits over the page heading (the collection's own place switcher may, at 390).
    const underBanner = await a.evaluate(() => {
      const r = document.querySelector('h1')!.getBoundingClientRect();
      return !!document.elementFromPoint(r.left + 2, r.top + r.height / 2)?.closest('app-trade-banner');
    });
    expect(underBanner).toBe(false);
    await shot(a, `h932-banner-collection-${width}-light`);
  }
  await a.setViewportSize({ width: 1440, height: 900 });
  // TRADE-110a: no timer, so it is still there after 10 s; Dismiss closes it and focus stays on the page.
  await a.waitForTimeout(10_500);
  await expect(banner).toBeVisible();
  await banner.getByRole('button', { name: 'Dismiss' }).click();
  await expect(banner).toHaveCount(0);
  expect(await focusKept(a)).toBe(true);

  // H-909 / H-910 / H-919 on A's pages: the segmented controls' active edge (dark and light), icon alignment and the
  // friend's deck page. Screenshots at 1440 and 390, dark and light.
  for (const width of [1440, 390]) {
    await a.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const wide = width === 1440;
    // Friends page: Add friend (icon only on a phone), Copy, the row's Trade; the Friends | Trades track.
    await spa(a, '/friends');
    await expectIconsAligned([
      ['Add friend', a.getByRole('button', { name: 'Add friend' }).first()],
      ['Copy', a.locator('.your-name .copy')],
      ['tile Trade', a.locator('[data-list="friends"] li a.trade')],
    ]);
    for (const theme of ['dark', 'light'] as const) {
      await setTheme(a, theme);
      const r = await expectActiveSegmentEdge(a, a.locator('.friends-tab.active'), a.locator('.friends-tabs'));
      expect(r).toBeGreaterThanOrEqual(3);
      await shot(a, `h909-friends-${width}-${theme}`);
    }
    // A friend's Collection: Trade with, the sub-nav track, Ask for this card in the card dialog.
    // FRND-075 (d) / AC 40: a tap on the pictures opens the friend, as anywhere on the tile but its controls.
    await expect(a.locator('[data-list="friends"] li').getByRole('link', { name: `View ${B.name}`, exact: true })).toHaveCount(1);
    await a.locator('[data-list="friends"] li').first().click({ position: { x: 40, y: 40 } });
    await expect(a).toHaveURL(new RegExp(`/friends/${uidB}/collection$`));
    if (wide) await expectIconsAligned([[`Trade with ${B.name}`, a.getByRole('link', { name: `Trade with ${B.name}` })]]);
    for (const theme of ['dark', 'light'] as const) {
      await setTheme(a, theme);
      await expectActiveSegmentEdge(a, a.locator('.tab-link.active'), a.locator('.tab-links'));
      await shot(a, `h909-friend-subnav-${width}-${theme}`);
    }
    await setTheme(a, 'light');
    await a.getByRole('searchbox', { name: 'Search', exact: true }).fill(ASKED.name); // a card with a sendable copy
    // By name: the search waits a moment after typing, so until then the first tile is another card.
    await a.locator('app-collection-tile').getByRole('button', { name: new RegExp(`^${ASKED.name}(?!\\d)`) }).first().click();
    await a.getByRole('dialog').getByRole('button', { name: new RegExp(`Show ${ASKED.copy}`) }).click(); // the printing that isn't in a locked deck
    const ask = a.getByRole('dialog').getByRole('link', { name: /^Ask for this card, / });
    await expect(ask).toHaveText('Ask for this card'); // H-903 / F11 (H-1423): the visible text; the name starts with it
    await expectIconsAligned([['Ask for this card', ask]]);
    await a.getByRole('dialog').getByRole('button', { name: 'Close' }).first().click();
    await expect(a.getByRole('dialog')).toBeHidden();
    // H-919: the friend's deck page has no sub-nav; the deck title is high on the page.
    await a.locator('.tab-link', { hasText: 'Decks' }).click();
    await a.locator('app-deck-tile a').first().click();
    await expect(a.locator('.tab-links')).toHaveCount(0);
    await expect(a.getByRole('heading', { level: 1 })).toHaveCount(1); // FRND-073 (a): the deck's name, no friend header
    await expect(a.getByRole('link', { name: `Back to ${B.name}'s decks` })).toBeVisible();
    await expect(a.getByRole('link', { name: `Trade with ${B.name}` })).toBeAttached();
    const title = (await a.locator('.deck-name').boundingBox())!;
    if (wide) expect(title.y).toBeLessThanOrEqual(300);
    else expect(title.y + title.height).toBeLessThanOrEqual(844);
    for (const theme of ['dark', 'light'] as const) {
      await setTheme(a, theme);
      await shot(a, `h919-friend-deck-${width}-${theme}`);
    }
    // Your own deck's Card / List toggle and your own Collection's Hide from friends.
    await spa(a, '/decks');
    await a.locator('app-deck-tile a').first().click();
    for (const theme of ['dark', 'light'] as const) {
      await setTheme(a, theme);
      await expectActiveSegmentEdge(a, a.locator('.view-toggle button[aria-pressed="true"]'), a.locator('.view-toggle'));
      await shot(a, `h909-view-toggle-${width}-${theme}`);
    }
    await setTheme(a, 'light');
    await spa(a, '/collection');
    await a.locator('app-collection-tile button').first().click();
    await expectIconsAligned([['Hide from friends', a.getByRole('dialog').getByRole('button', { name: 'Hide from friends' })]]);
    await a.getByRole('dialog').getByRole('button', { name: 'Close' }).first().click();
    await expect(a.getByRole('dialog')).toBeHidden();
  }
  await a.setViewportSize({ width: 1440, height: 900 });

  // A: the trade waits for A (TRADE-110 / 111) → Review → Counter (TRADE-019: A becomes the proposer).
  await a.getByRole('link', { name: 'Friends' }).first().click();
  await a.locator('.friends-tab', { hasText: 'Trades' }).click();
  // TRADE-111a (d) / AC 36: a tap anywhere on the tile opens the trade.
  await expect(a.locator('[data-list="trades-you"]').getByRole('link', { name: /^Review/ })).toHaveCount(1);
  await a.locator('[data-list="trades-you"] > li').first().click({ position: { x: 40, y: 90 } });
  await expect(a.getByRole('heading', { level: 1 })).toHaveText(`Trade from ${B.name}`);
  // H-912: "Waiting for you" once (the meta line); the bar shows the totals from A's side, at 1440 and 390.
  await expect(a.locator('.trade-meta .status')).toHaveText('Waiting for you');
  await expect(a.locator('.trade-bar .totals')).toHaveText('You give 1, You get 1');
  await expect(a.locator('main').getByText('Waiting for you', { exact: true })).toHaveCount(1);
  await shot(a, 'h912-trade-1440-light');
  await a.setViewportSize({ width: 390, height: 844 });
  await expect(a.locator('.trade-bar .totals')).toHaveText('You give 1, You get 1');
  await expect(a.locator('main').getByText('Waiting for you', { exact: true })).toHaveCount(1);
  await shot(a, 'h912-trade-390-light');
  // TRADE-021 / AC 37 (H-1884): a line opens the read-only details (a sheet at 390); Next goes on to Receiving and stops;
  // Close and the system Back return to the line; nothing on the trade changes.
  for (const width of [1440, 390]) {
    await a.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const open = a.locator('.column .line-open');
    await expect(open).toHaveCount(2);
    expect((await open.first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const second = (await open.nth(1).locator('.name').textContent())!.trim();
    await open.first().click();
    const details = a.locator('app-friend-wish-dialog');
    await expect(details.locator('h2')).toHaveText(ASKED.name);
    await expect(details.locator('.strong')).toHaveText('× 1');
    await expect(details.locator('app-card-facts')).toBeVisible();
    await expect(details.locator('a.trade, .stepper, output')).toHaveCount(0);
    await shot(a, `h1884-trade-details-${width}`);
    const next = details.locator(width === 390 ? '.step-bar' : '.head-actions').getByRole('button', { name: 'Next card' });
    await next.click();
    await expect(details.locator('h2')).toHaveText(second);
    await expect(next).toBeDisabled();
    await details.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(details).toHaveCount(0);
    await expect(open.nth(1)).toBeFocused();
    const url = a.url();
    await open.first().click();
    await expect(details).toBeVisible();
    await a.goBack();
    await expect(details).toHaveCount(0);
    expect(a.url()).toBe(url);
  }
  await a.setViewportSize({ width: 1440, height: 900 });
  // H-905: Decline in the danger colour, light and dark, ≥ 4.5:1 against the bar.
  for (const theme of ['light', 'dark'] as const) {
    await setTheme(a, theme);
    const d = await dangerCheck(a, '.bar-actions .decline');
    expect(d.color).toBe(d.danger);
    expect(d.ratio).toBeGreaterThanOrEqual(4.5);
    await shot(a, `h905-decline-1440-${theme}`);
  }
  await setTheme(a, 'light');
  await a.getByRole('button', { name: 'Counter' }).click();
  await expect(a.getByRole('heading', { level: 1 })).toHaveText(`Counter ${B.name}'s trade`);
  const aSends = a.locator('.column').first().locator('.line');
  await expect(aSends.locator('.name')).toHaveText(ASKED.name);

  // H-908: the picker never scrolls sideways (1440, 1024, 390).
  for (const width of [1440, 1024, 390]) {
    await a.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await pickerFits(a, () => a.getByRole('button', { name: 'Add your cards' }).click());
  }
  // H-907 / H-914 at 390: the line's name and meta take at most 2 lines each and the stepper sits under the text;
  // the bar is one row (totals + Review trade, no Cancel), at most 64 px, and the last line isn't covered.
  for (const theme of ['light', 'dark'] as const) {
    await setTheme(a, theme);
    const m = await aSends.first().evaluate((li) => {
      const box = (s: string) => li.querySelector(s)!.getBoundingClientRect();
      const lines = (s: string) => {
        const e = li.querySelector(s)!;
        const cs = getComputedStyle(e);
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
        return Math.round(e.getBoundingClientRect().height / lh);
      };
      return { name: lines('.name'), meta: lines('.meta'), info: box('.info'), stepper: box('.stepper'), remove: box('.remove') };
    });
    expect(m.name).toBeLessThanOrEqual(2);
    expect(m.meta).toBeLessThanOrEqual(2);
    expect(m.stepper.top).toBeGreaterThanOrEqual(m.info.bottom - 1);
    expect(m.stepper.left).toBeLessThan(m.remove.left);
    const bar = a.locator('.trade-bar');
    const barBox = (await bar.boundingBox())!;
    expect(barBox.height).toBeLessThanOrEqual(64);
    await expect(bar.getByRole('button', { name: 'Cancel' })).toBeHidden();
    const [totals, review] = [(await bar.locator('.totals').boundingBox())!, (await bar.getByRole('button', { name: 'Review trade' }).boundingBox())!];
    expect(Math.abs(totals.y + totals.height / 2 - (review.y + review.height / 2))).toBeLessThan(4);
    expect(totals.x).toBeLessThan(review.x);
    await a.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const lastLine = (await a.locator('.column').last().locator('.line, .empty-col').last().boundingBox())!;
    const barNow = (await bar.boundingBox())!;
    expect(lastLine.y + lastLine.height).toBeLessThanOrEqual(barNow.y + 1);
    await shot(a, `h907-h914-counter-390-${theme}`);
  }
  await setTheme(a, 'light');
  await a.setViewportSize({ width: 1440, height: 900 });
  await aSends.locator('.more').click(); // A offers 2 instead of 1
  await expect(aSends.locator('output')).toHaveText('2');
  await a.getByRole('button', { name: 'Review trade' }).click();
  await pressPauseOver(a);
  await a.getByRole('dialog').getByRole('button', { name: 'Send counter-offer' }).click();
  await expect(notice(a)).toContainText(`Counter-offer sent to ${B.name}.`);
  // SYNC-161 (i) (H-1460): on phones the notice lies over the 56 px top bar, clear of the page heading and its controls.
  await a.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => notice(a).evaluate((e) => e.getBoundingClientRect().bottom)).toBeLessThanOrEqual(56);
  await a.setViewportSize({ width: 1440, height: 900 });

  // B: the TRADE-113 notice, then Review → Accept trade (TRADE-018 confirm) → TRADE-090 on the server.
  await expect(notice(b)).toContainText(`${A.name} sent a counter-offer.`);
  // H-900 at 1440: the live notice has View and Dismiss; Dismiss closes it and focus stays on the page.
  await expect(noticeButtons(b)).toHaveCount(2);
  await expect(notice(b).getByRole('button', { name: 'View' })).toBeVisible();
  await expect(notice(b).getByRole('button', { name: 'Dismiss' })).toBeVisible();
  await shot(b, 'h900-live-notice-1440-light');
  await notice(b).getByRole('button', { name: 'Dismiss' }).click();
  await expect(b.locator('mat-snack-bar-container')).toHaveCount(0);
  expect(await focusKept(b)).toBe(true);
  await b.getByRole('link', { name: 'Friends' }).first().click();
  await b.locator('.friends-tab', { hasText: 'Trades' }).click();
  await b.locator('[data-list="trades-you"]').getByRole('link', { name: /^Review/ }).click();
  await expect(b.locator('.trade-meta')).toContainText('Counter-offer, Round 2');
  // H-912 for B: the totals from B's side.
  await expect(b.locator('.trade-bar .totals')).toHaveText('You give 1, You get 2');
  // H-906: History's rounds with lines show a chevron that turns when open; Enter and Space toggle them.
  const round = b.locator('.rounds details').first();
  const summary = round.locator('summary');
  await expect(summary.locator('app-icon.chevron')).toBeVisible();
  await expect(round).not.toHaveAttribute('open');
  await summary.focus();
  await b.keyboard.press('Enter');
  await expect(round).toHaveAttribute('open');
  await expect.poll(() => summary.locator('.chevron').evaluate((e) => getComputedStyle(e).transform)).not.toBe('none');
  await b.keyboard.press('Space');
  await expect(round).not.toHaveAttribute('open');
  await expect.poll(() => summary.locator('.chevron').evaluate((e) => getComputedStyle(e).transform)).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  // H-900 at 390: A sees B's accept as a live notice on a phone.
  await a.setViewportSize({ width: 390, height: 844 });
  await b.locator('.bar-actions').getByRole('button', { name: 'Accept trade' }).click();
  const confirm = b.locator('app-confirm-dialog');
  await expect(confirm.locator('.confirm-body')).toHaveText('1 card leaves your collection and 2 arrive in your Card Inbox.');
  await pressPauseOver(b);
  await confirm.getByRole('button', { name: 'Accept trade' }).click();
  await expect(notice(b)).toContainText('Done. 2 cards in your Card Inbox.', { timeout: 60_000 });
  // TRADE-113: A is told, with the wishlist sentence from A's receipt.
  await expect(notice(a)).toContainText(`${B.name} accepted your trade.`);
  await expect(notice(a)).toContainText('1 card removed from your wishlist: you have it now.');
  // H-1759: the longer text isn't cut off, nor pushes a button out, on narrow phones.
  for (const width of [320, 375, 390]) {
    await a.setViewportSize({ width, height: 844 });
    const fits = () =>
      notice(a).evaluate((n) =>
        [n, ...n.querySelectorAll('*')].every((e) => {
          const r = e.getBoundingClientRect();
          return r.left >= 0 && r.right <= document.documentElement.clientWidth;
        }),
      );
    await expect.poll(fits, { message: `trade notice at ${width}` }).toBe(true);
  }
  // H-900 at 390: View and Dismiss; Dismiss by keyboard closes it and focus isn't lost.
  await expect(notice(a).getByRole('button', { name: 'View' })).toBeVisible();
  const dismissA = notice(a).getByRole('button', { name: 'Dismiss' });
  await expect(dismissA).toBeVisible();
  await shot(a, 'h900-live-notice-390-light');
  await dismissA.focus();
  await a.keyboard.press('Enter');
  await expect(a.locator('mat-snack-bar-container')).toHaveCount(0);
  expect(await focusKept(a)).toBe(true);
  await a.setViewportSize({ width: 1440, height: 900 });

  // Both collections moved (cloud documents), and A's wishlist counted down (TRADE-094).
  await expect.poll(() => owned(uidA, WISHED.key, WISHED.copy)).toBe(before.aWished + 1);
  await expect.poll(() => owned(uidA, ASKED.key, ASKED.copy)).toBe(before.aAsked - 2);
  await expect.poll(() => owned(uidB, WISHED.key, WISHED.copy)).toBe(before.bWished - 1);
  await expect.poll(() => owned(uidB, ASKED.key, ASKED.copy)).toBe(before.bAsked + 2);
  await a.getByRole('link', { name: 'Wishlist' }).first().click();
  await expect(a.getByRole('button', { name: /, want 1/ })).toHaveCount(0);

  // The accepted trade, for B: "Accepted", no actions, where the copies went (TRADE-114, B's own receipt).
  await expect(b.locator('.trade-meta .status')).toHaveText('Accepted');
  await expect(b.locator('.bar-actions')).toHaveCount(0);
  await expect(b.locator('.receipt')).toContainText('Added to Card Inbox');
  // H-913: in the Receiving panel, a link to Card Inbox.
  const inbox = b.locator('.column').last().locator('.receipt-inbox a');
  await expect(inbox).toHaveText('Added to Card Inbox');
  await expect(inbox).toHaveAttribute('href', '/collection?in=none');
  await shot(b, 'h913-accepted-1440-light');
  // History on both sides (TRADE-111).
  await a.getByRole('link', { name: 'Friends' }).first().click();
  await a.locator('.friends-tab', { hasText: 'Trades' }).click();
  await expect(a.locator('[data-list="trades-history"] .closed-status').first()).toHaveText('Accepted');
});
