/**
 * H-1274 (SPEC-020 0.2.12: SCAN-053, SCAN-091, SCAN-092, SCAN-096, SCAN-097; ACs 62 to 65): the scanner's
 * small things: the pill after Skip, Undo announced, focus on an error that comes at once, 320 px wide, the Back arrow,
 * a phone held sideways. Real card snapshot, fake camera, the
 * real reader (as in camera-scan-h1229.e2e.ts).
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { camState, holdExtraCopy, installFakeCamera, installHeldReader, SAME_CARD, showCard } from './fake-camera';
import { buildRealSeed } from './real-cards';
import { SCAN_TEXT } from '../src/app/shared/scan/scan-text';

const PHONE = { width: 390, height: 844 };
const NARROW = { width: 320, height: 640 };
const SIDEWAYS = { width: 844, height: 390 };
const DESKTOP = { width: 1440, height: 900 };
const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';
const READY = 60_000;
const ALT = { code: 'OGN • 030a/298', name: ['Jinx', 'DEMOLITIONIST'] };

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

const screen = (page: Page) => page.locator('app-scan-screen');
const pill = (page: Page) => screen(page).locator('.pill');
const anyway = (page: Page) => screen(page).locator('.anyway');
const live = (page: Page) => screen(page).getByRole('status');

async function open(page: Page, size: typeof PHONE, cam: Parameters<typeof installFakeCamera>[1] = {}, kept?: { p: string; n: number }[]): Promise<void> {
  await blockFirebase(page.context());
  await installFakeCamera(page, cam);
  await holdExtraCopy(page); // SPEC-020 0.8.0: no read adds a copy; the extra copy is camera-scan-extra-h1780
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
  if (kept) await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [KEPT_KEY, JSON.stringify({ v: 1, lines: kept })] as const);
}

async function openScan(page: Page): Promise<void> {
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await expect(page.getByRole('dialog', { name: 'Scan cards' })).toBeVisible();
}

const ready = (page: Page) => expect(pill(page)).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: READY });

const rows = (page: Page) =>
  screen(page)
    .locator('.row')
    .evaluateAll((els) => els.map((e) => `${e.querySelector('.row-code')?.textContent?.trim()} x${e.querySelector('.count')?.textContent?.trim()}`));

async function openTray(page: Page): Promise<void> {
  const toggle = screen(page).locator('.toggle');
  if ((await toggle.count()) && (await toggle.getAttribute('aria-expanded')) === 'false') {
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  }
}

test.describe('H-1274 SCAN-053, SCAN-091: the pill after Skip; Undo announced', () => {
  for (const [what, card] of [
    ['a code of one card read with the name of another', { code: ALT.code, name: ['Daughter of the Void'], light: true }],
    ['a name-only card', { code: null, name: ['Jinx', 'DEMOLITIONIST'] }],
  ] as const) {
    test(`SCAN-053, SCAN-028 / SPEC-020 AC 62 (390): Skip on ${what}: the countdown runs, then "Skipped. Show the next card.", never "Card already scanned.", "Scan anyway" offered (0.4.0), no second picker`, async ({ page }) => {
      test.setTimeout(120_000);
      await installHeldReader(page, { hold: 'none', confidence: 10 });
      await open(page, PHONE, { fixed: true });
      await openScan(page);
      await ready(page);
      await showCard(page, card);
      const picker = page.getByRole('dialog', { name: 'Is this the right card?' });
      await expect(picker).toBeVisible({ timeout: 40_000 });
      await picker.getByRole('button', { name: 'Skip' }).click();
      await expect(picker).toHaveCount(0);
      await expect(pill(page)).toHaveText(/^Next card in/); // the countdown of the pause is unchanged
      const seen = new Set<string>();
      const stop = Date.now() + 9000;
      while (Date.now() < stop) {
        seen.add((await pill(page).textContent())?.trim() ?? '');
        await page.waitForTimeout(150);
      }
      expect([...seen].filter((v) => v.startsWith('Card already scanned.'))).toEqual([]);
      await expect(pill(page)).toHaveText(SCAN_TEXT.skipped);
      await expect(anyway(page)).toHaveText('Scan anyway');
      await expect(picker).toHaveCount(0);
      await expect(screen(page).locator('.row')).toHaveCount(0);
    });
  }

  test('SCAN-091, SCAN-060 / SPEC-020 AC 63 (390): Remove says "Removed Jinx, Demolitionist."; Undo says "Put back Jinx, Demolitionist, OGN-030a/298. Now 2."', async ({ page }) => {
    await installHeldReader(page, { hold: 'none', confidence: 90 });
    await open(page, PHONE, {}, [{ p: 'OGN-030a/298', n: 2 }]);
    await openScan(page);
    await ready(page);
    await openTray(page);
    expect(await rows(page)).toEqual(['OGN-030a/298 Alt Art x2']);
    await screen(page).locator('.step.remove').click();
    await expect(live(page)).toContainText('Removed Jinx, Demolitionist.');
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(live(page)).toContainText('Put back Jinx, Demolitionist, OGN-030a/298. Now 2.');
    expect(await rows(page)).toEqual(['OGN-030a/298 Alt Art x2']);
  });
});

test.describe('H-1274 SCAN-092: focus on an error that comes at once', () => {
  const msg = (page: Page) => screen(page).locator('.error-message');
  const stays = async (page: Page) => {
    await expect(msg(page)).toBeFocused();
    await page.waitForTimeout(1500); // the dialog's own focus step comes late; the message keeps it
    await expect(msg(page)).toBeFocused();
    await expect(screen(page).locator('#scan-title')).not.toBeFocused();
  };

  for (const fail of ['NotAllowedError', 'NotFoundError'] as const) {
    test(`SCAN-092, SCAN-070, SCAN-071 / SPEC-020 AC 64 (390): the camera ${fail === 'NotAllowedError' ? 'is blocked' : 'is missing'} before the screen opens: focus is on the message, not the title`, async ({ page }) => {
      await open(page, PHONE, { fail });
      await openScan(page);
      await expect(msg(page)).toBeVisible();
      await stays(page);
    });
  }

  test('SCAN-092, SCAN-073 / SPEC-020 AC 64 (390): the reader files are blocked: focus is on the message, not the title', async ({ page }) => {
    await open(page, PHONE);
    await page.route('**/scan-reader/**', (route) => route.abort());
    await openScan(page);
    await expect(msg(page)).toHaveText(/The card reader couldn't load/, { timeout: 30_000 });
    await stays(page);
  });
});

test.describe('H-1274 SCAN-096: 320 px wide and the Back arrow', () => {
  test('SCAN-096 (a), (b) / SPEC-020 AC 64 (320 x 640): the message with Pause, the longest text of the pill, does not cover Close; a row shows its whole code and variant, the name shortens first', async ({ page }) => {
    test.setTimeout(150_000);
    await installHeldReader(page, { hold: 'none', confidence: 90 });
    await open(page, NARROW, {}, [{ p: 'OGN-301*/298', n: 99 }]);
    await openScan(page);
    await ready(page);
    await showCard(page, ALT);
    await expect(pill(page)).toHaveText(SAME_CARD, { timeout: 40_000 });
    await expect(screen(page).locator('.extra-pause')).toBeVisible();
    await expect(anyway(page)).toHaveCount(0);
    const close = (await screen(page).locator('.close').boundingBox())!;
    const box = (await screen(page).locator('.pill-box').boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(close.y + close.height); // under Close, not over it
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(NARROW.width);
    // A camera note in its place (SCAN-107) keeps clear of Close too.
    await page.evaluate((text) => {
      interface Any {
        getComponent(e: Element | null): Record<string, { set(v: string): void }>;
      }
      const ng = (window as unknown as { ng: Any & { applyChanges(c: unknown): void } }).ng;
      const c = ng.getComponent(document.querySelector('app-scan-screen'));
      c['note'].set(text);
      ng.applyChanges(c);
    }, SCAN_TEXT.cameraFailedTo('Camera 2', 'Camera 0', true));
    await expect(pill(page)).toContainText("didn't open");
    const said = (await screen(page).locator('.pill-box').boundingBox())!;
    expect(said.y).toBeGreaterThanOrEqual(close.y + close.height);
    // The rows: the 301* printing has a long variant label; its code is whole.
    await openTray(page);
    const row = screen(page).locator('.row', { hasText: 'OGN-301*/298' });
    const code = row.locator('.row-code');
    await expect(code).toContainText('OGN-301*/298');
    const cut = await row.locator('.row-code, .row-name').evaluateAll((els) => els.map((e) => [e.className, e.scrollWidth > e.clientWidth + 1]));
    expect(cut.find(([c]) => c === 'row-code')![1]).toBe(false);
    expect(await code.evaluate((e) => getComputedStyle(e).textOverflow)).not.toBe('ellipsis');
    const jinx = screen(page).locator('.row', { hasText: 'OGN-030a/298' });
    expect(await jinx.locator('.row-name').evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true); // the name is the one that shortens
    await expect(jinx.locator('.row-code')).toContainText('OGN-030a/298');
    expect(await jinx.locator('.row-code').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
    for (const btn of await screen(page).locator('.row .step').all()) expect((await btn.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  });

  for (const size of [PHONE, DESKTOP]) {
    test(`SCAN-096 (c) / SPEC-020 AC 64 (${size.width}): the arrow of Back and of Back to printings is centred on one line with its text`, async ({ page }) => {
      await installHeldReader(page, { hold: 'none', confidence: 90 });
      await open(page, size, {}, [{ p: 'OGN-030a/298', n: 1 }]);
      await openScan(page);
      await ready(page);
      await openTray(page);
      await screen(page).locator('.row-change').first().click();
      await page.getByRole('button', { name: 'None of these' }).click();
      const back = page.locator('.search-back');
      await expect(back).toHaveText('Back to printings');
      const gap = async () => back.evaluate((b) => {
        const text = document.createRange();
        text.selectNodeContents(b);
        const rects = [...text.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
        const icon = b.querySelector('app-icon')!.getBoundingClientRect();
        const label = Math.min(...rects.filter((r) => r.left >= icon.right - 1).map((r) => r.top + r.height / 2));
        return Math.abs(icon.top + icon.height / 2 - label);
      });
      expect(await gap()).toBeLessThanOrEqual(1);
      expect(await back.evaluate((b) => { const m = (e: Element) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }; return Math.abs(m(b.querySelector('app-icon')!) - m(b)); })).toBeLessThanOrEqual(1);
    });
  }
});

test.describe('H-1274 SCAN-097: a phone held sideways', () => {
  const hint = (page: Page) => screen(page).locator('.hint');
  for (const [what, size, text] of [
    ['844 x 390', SIDEWAYS, SCAN_TEXT.hintSideways],
    ['390 x 844', PHONE, SCAN_TEXT.hint],
    ['1440 x 900', DESKTOP, SCAN_TEXT.hint],
  ] as const) {
    test(`SCAN-097 / SPEC-020 AC 65 (${what}): the hint reads "${text}"`, async ({ page }) => {
      await open(page, size);
      await openScan(page);
      await ready(page);
      await expect(hint(page)).toHaveText(text);
      if (size === SIDEWAYS) {
        await expect(screen(page).getByText(SCAN_TEXT.hint)).toHaveCount(0);
        await expect(screen(page).getByText(SCAN_TEXT.hintNoFocus)).toHaveCount(0);
        expect((await camState(page)).live).toBe(1); // scanning still runs: the camera is on
        await expect(live(page)).not.toContainText(SCAN_TEXT.hintSideways); // plain text, not announced
      }
    });
  }
});
