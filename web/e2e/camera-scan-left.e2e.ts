/**
 * H-1271 to H-1273 (SPEC-020 0.2.10 SCAN-022, SCAN-028, SCAN-053, SCAN-060, SCAN-092; ACs 57 to 60): when the last card
 * has left the box. The card is **fixed in the video stream** (it does not follow the guide box, as on a real phone)
 * and the reader is the real one. `AC57_OPEN`, `AC57_CLOSED`, `AC57_KEPT` and `AC57_DESKTOP` set how many runs the
 * still-card check makes, `AC57_MS` how long each is.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { attachScanLog, camState, holdExtraCopy, installFakeCamera, installHeldReader, installScanLog, SAME_CARD, showCard } from './fake-camera';
import { buildRealSeed } from './real-cards';

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const DAUGHTER = { code: 'OGN • 247/298', name: ['Daughter of the Void'] };
const SAME = SAME_CARD;
const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

const screen = (page: Page) => page.locator('app-scan-screen');
const pill = (page: Page) => screen(page).locator('.pill');
/** The kept list as stored after every change: works with the tray closed too. */
const list = (page: Page) =>
  page.evaluate((k) => {
    const kept = JSON.parse(sessionStorage.getItem(k) ?? '{}') as { lines?: { p: string; n: number }[] };
    return (kept.lines ?? []).map((l) => `${l.p} x${l.n}`);
  }, KEPT_KEY);

async function openScan(page: Page, size: typeof PHONE, opts: { open?: boolean; kept?: { p: string; n: number }[]; cam?: Parameters<typeof installFakeCamera>[1] } = {}): Promise<void> {
  await blockFirebase(page.context());
  await installFakeCamera(page, { fixed: true, ...opts.cam });
  await holdExtraCopy(page); // SPEC-020 0.8.0: no read adds a copy; the extra copy is camera-scan-extra-h1780
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
  if (opts.kept) await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [KEPT_KEY, JSON.stringify({ v: 1, lines: opts.kept })] as const);
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await expect(pill(page)).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  if (opts.open && size === PHONE) await screen(page).locator('.toggle').click();
  await installScanLog(page);
}

// H-1563: a failed run carries the reads the scan decided from.
test.afterEach(async ({ page }, info) => attachScanLog(page, info));

/** Shows Daughter of the Void and waits for its lock. */
async function lockDaughter(page: Page, want = 'OGN-247/298 x1'): Promise<void> {
  await showCard(page, DAUGHTER);
  await expect.poll(() => list(page), { timeout: 30_000 }).toContain(want);
}

const STILL_MS = Number(process.env['AC57_MS'] ?? 20_000);
/** Where the card is held, run by run; the first three were counted again before H-1271. */
const HELD = [
  { x: 0, y: 0, scale: 1.06 },
  { x: -0.03, y: 0, scale: 1.06 },
  { x: -0.02, y: 0.03, scale: 1 },
  { x: 0, y: 0, scale: 1 },
  { x: 0.04, y: -0.04, scale: 0.96 },
];
const times = (name: string, d: number) => Number(process.env[name] ?? d);
const OTHERS = [{ p: 'OGN-030a/298', n: 2 }, { p: 'OGN-265/298', n: 1 }];

for (const [what, size, opts, runs] of [
  ['390, the list open', PHONE, { open: true }, times('AC57_OPEN', 3)],
  ['390, the list closed', PHONE, {}, times('AC57_CLOSED', 1)],
  ['390, the kept-list line showing and the list open', PHONE, { open: true, kept: OTHERS }, times('AC57_KEPT', 1)],
  ['1440', DESKTOP, {}, times('AC57_DESKTOP', 1)],
] as const) {
  for (let run = 1; run <= runs; run++) {
    test(`SCAN-028 / SPEC-020 AC 57 (${what}) run ${run}: a card held still for ${STILL_MS / 1000} s stays x1 and no other card is added${'kept' in opts ? '' : '; taken away for 1 s and shown again it is x2'}`, async ({ page }) => {
      test.setTimeout(90_000 + STILL_MS);
      await openScan(page, size, { ...opts, cam: { held: HELD[(run - 1) % HELD.length] } });
      const before = 'kept' in opts ? ['OGN-030a/298 x2', 'OGN-265/298 x1'] : [];
      await lockDaughter(page);
      await page.waitForTimeout(STILL_MS);
      expect((await list(page)).sort()).toEqual([...before, 'OGN-247/298 x1'].sort());
      expect((await camState(page)).vibrate).toEqual([80]);
      // At its smallest (the kept rows) the guide shows the fake's print too small to be sure of a fresh card's code.
      if ('kept' in opts) return;
      await showCard(page, null);
      await page.evaluate(() => ((window as unknown as { __cam: { held: object } }).__cam.held = { x: 0, y: 0, scale: 1 }));
      await page.waitForTimeout(1000);
      await lockDaughter(page, 'OGN-247/298 x2');
    });
  }
}

for (const size of [PHONE, DESKTOP]) {
  for (const action of ['Remove', 'Remove another row', 'Undo', 'Start over'] as const) {
    test(`SCAN-028, SCAN-060, SCAN-061 / SPEC-020 AC 58 (${size.width}): ${action} with the list open and the card in view adds nothing for 15 s; taken away and shown again, it is added`, async ({ page }) => {
      test.setTimeout(120_000);
      await installHeldReader(page, { hold: 'none', confidence: 90 });
      await openScan(page, size, { open: true, kept: OTHERS });
      await lockDaughter(page);
      await expect(pill(page)).toHaveText(SAME, { timeout: 10_000 });
      const remove = (name: string) => screen(page).getByRole('button', { name: `Remove ${name}`, exact: true }).click();
      const others = ['OGN-030a/298 x2', 'OGN-265/298 x1'];
      let want = others;
      if (action === 'Start over') {
        await screen(page).getByRole('button', { name: 'Start over' }).click();
        want = [];
      } else if (action === 'Remove another row') {
        await remove('Jinx, Demolitionist');
        want = ['OGN-247/298 x1', 'OGN-265/298 x1'];
      } else {
        await remove("Kai'Sa, Daughter of the Void");
        if (action === 'Undo') {
          await page.waitForTimeout(2500);
          await page.getByRole('button', { name: 'Undo' }).click();
          want = [...others, 'OGN-247/298 x1'];
        }
      }
      for (let i = 0; i < 15; i++) {
        await page.waitForTimeout(1000);
        expect((await list(page)).sort()).toEqual([...want].sort());
      }
      await showCard(page, null);
      // The list closed meanwhile: it lies over the view, so the guide box stays where it is (SCAN-157).
      if (size === PHONE) await screen(page).locator('.toggle').click();
      await page.waitForTimeout(3000);
      await lockDaughter(page, want.includes('OGN-247/298 x1') ? 'OGN-247/298 x2' : 'OGN-247/298 x1');
    });
  }
}

/** AC 61's cards and spots: the three cards and the three places of the validator's runs (H-1275). */
const SHAKEN = [
  { card: { code: 'OGN • 265/298', name: ['Herald of the Arcane'] }, row: 'OGN-265/298' },
  { card: { code: 'SFD • 203/221', name: ['Battle Mistress'] }, row: 'SFD-203/221' },
  { card: DAUGHTER, row: 'OGN-247/298' },
];
const SPOTS = [
  { x: 0.05, y: 0, scale: 0.94 },
  { x: 0, y: 0, scale: 1 },
  { x: -0.03, y: 0.02, scale: 1.03 },
];
/** By default 9 runs (each card at each spot, the list open or closed in turn); `AC61_ALL=1` runs both for each (18). */
const AC61 = SHAKEN.flatMap((c, i) =>
  SPOTS.flatMap((spot, j) => (process.env['AC61_ALL'] ? [true, false] : [(i + j) % 2 === 0]).map((open) => ({ ...c, spot, j, open }))),
);
for (const r of AC61) {
  test(`SCAN-028, SCAN-021 / SPEC-020 AC 61 (390, the list ${r.open ? 'open' : 'closed'}): ${r.row} held 20 s at spot ${r.j + 1} while it shakes up to 1 % of the box every 120 ms: no other card, still x1`, async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, PHONE, { open: r.open, cam: { held: r.spot, shake: 0.01 } });
    await showCard(page, r.card);
    await expect.poll(() => list(page), { timeout: 30_000 }).toEqual([`${r.row} x1`]);
    await page.waitForTimeout(20_000);
    expect(await list(page)).toEqual([`${r.row} x1`]);
    expect((await camState(page)).vibrate).toEqual([80]);
  });
}

test('SCAN-028, SCAN-021 / SPEC-020 AC 61 (390): a shaking card swapped straight for another: the other locks, and back again the first counts again', async ({ page }) => {
  test.setTimeout(120_000);
  await openScan(page, PHONE, { cam: { shake: 0.01 } });
  const [a, b] = [SHAKEN[2], SHAKEN[1]];
  await showCard(page, a.card);
  await expect.poll(() => list(page), { timeout: 30_000 }).toEqual([`${a.row} x1`]);
  await expect(pill(page)).toHaveText(SAME, { timeout: 10_000 });
  await showCard(page, b.card);
  await expect.poll(async () => (await list(page)).sort(), { timeout: 10_000 }).toEqual([`${a.row} x1`, `${b.row} x1`].sort());
  await expect(pill(page)).toHaveText(SAME, { timeout: 10_000 });
  await showCard(page, a.card);
  await expect.poll(async () => (await list(page)).sort(), { timeout: 10_000 }).toEqual([`${a.row} x2`, `${b.row} x1`].sort());
});

/** H-1278, H-1280: back-to-back swaps (A, B, A, B, A with no gap), the card still and shaking, the list closed and open. */
for (const [shake, open] of [
  [0, false],
  [0.01, true],
] as const) {
  test(`SCAN-028, SCAN-025 / SPEC-020 AC 61 (390, ${shake ? 'shaking' : 'still'}, the list ${open ? 'open' : 'closed'}) H-1278, H-1280: cards swapped back to back each lock once, with no picker, and the card taken away never counts again`, async ({ page }) => {
    test.setTimeout(180_000);
    await openScan(page, PHONE, { open, cam: { shake } });
    const [a, b] = [SHAKEN[0], SHAKEN[1]];
    const counts: Record<string, number> = {};
    for (const c of [a, b, a, b, a]) {
      counts[c.row] = (counts[c.row] ?? 0) + 1;
      const want = Object.entries(counts).map(([r, n]) => `${r} x${n}`).sort();
      await showCard(page, c.card);
      await expect.poll(async () => (await list(page)).sort(), { timeout: 15_000 }).toEqual(want);
      await expect(pill(page)).toHaveText(SAME, { timeout: 10_000 });
      // The card held on: neither it nor the one taken away is counted again.
      await page.waitForTimeout(2500);
      expect((await list(page)).sort()).toEqual(want);
    }
  });
}

test('SCAN-028, SCAN-053 / SPEC-020 AC 59 (390): a skipped name-only card left in view is not asked about again for 30 s, with no sound; "Scan anyway" is offered after the countdown (0.4.0); taken away and shown again, it is', async ({ page }) => {
  test.setTimeout(150_000);
  const jinx = { code: null, name: ['Jinx', 'DEMOLITIONIST'] };
  const picker = page.getByRole('dialog', { name: 'Is this the right card?' });
  await openScan(page, PHONE);
  // A card added before: it stays at x1 while the skipped card is in view.
  await lockDaughter(page);
  await expect(pill(page)).toHaveText(SAME, { timeout: 10_000 });
  await showCard(page, jinx);
  await expect(picker).toBeVisible({ timeout: 30_000 });
  await picker.getByRole('button', { name: 'Skip' }).click();
  await expect(picker).toHaveCount(0);
  const sounds = (await camState(page)).oscillators;
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(1000);
    await expect(picker).toHaveCount(0);
    if (i >= 4) await expect(screen(page).locator('.anyway')).toHaveText('Scan anyway');
  }
  expect((await camState(page)).oscillators).toBe(sounds);
  expect(await list(page)).toEqual(['OGN-247/298 x1']);
  await showCard(page, null);
  await page.waitForTimeout(1500);
  await showCard(page, jinx);
  await expect(picker).toBeVisible({ timeout: 30_000 });
});

test.describe('SPEC-020 AC 60 (H-1273): focus survives a camera restart', () => {
  const TORCH = { caps: { focusMode: ['continuous', 'single-shot'], torch: true } };
  const hide = (page: Page, hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  /** Every element that had focus, the page body included, looked at each 20 ms. */
  const watchFocus = (page: Page) =>
    page.evaluate(() => {
      const w = window as unknown as { __body: number };
      w.__body = 0;
      setInterval(() => (w.__body += document.activeElement === document.body ? 1 : 0), 20);
    });
  const onBody = (page: Page) => page.evaluate(() => (window as unknown as { __body: number }).__body);
  const title = (page: Page) => screen(page).locator('#scan-title');

  for (const size of [PHONE, DESKTOP]) {
    test(`SCAN-092 / SPEC-020 AC 60 (${size.width}): Torch: on the title while the page is hidden, back on Torch when it shows; never on the body; a focus the user moved stays`, async ({ page }) => {
      await openScan(page, size, { cam: TORCH });
      const torch = screen(page).getByRole('button', { name: 'Torch' });
      await torch.focus();
      await watchFocus(page);
      await hide(page, true);
      await expect(title(page)).toBeFocused();
      await hide(page, false);
      await expect(torch).toBeFocused();
      await hide(page, true);
      await expect(title(page)).toBeFocused();
      await screen(page).locator('.chime').focus();
      await hide(page, false);
      await expect(torch).toBeVisible();
      await page.waitForTimeout(500);
      await expect(screen(page).locator('.chime')).toBeFocused();
      expect(await onBody(page)).toBeLessThanOrEqual(1);
    });

    test(`SCAN-092, SCAN-072 / SPEC-020 AC 60 (${size.width}): Try again: on the title once the camera is back, on Try again when it fails again`, async ({ page }) => {
      await openScan(page, size);
      const set = (fail: string | null) => page.evaluate((f) => ((window as unknown as { __cam: { fail: string | null } }).__cam.fail = f), fail);
      await set('NotReadableError');
      await page.evaluate(() => {
        const v = document.querySelector('app-scan-screen video') as HTMLVideoElement;
        (v.srcObject as MediaStream).getVideoTracks()[0].dispatchEvent(new Event('ended'));
      });
      const retry = screen(page).getByRole('button', { name: 'Try again' });
      await expect(screen(page).locator('.error-message')).toBeFocused();
      await watchFocus(page);
      await retry.focus();
      await page.keyboard.press('Enter');
      await expect(title(page)).toBeFocused();
      await expect(retry).toBeFocused();
      await set(null);
      await page.keyboard.press('Enter');
      await expect(pill(page)).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
      await expect(title(page)).toBeFocused();
      expect(await onBody(page)).toBeLessThanOrEqual(1);
    });
  }
});

test('SCAN-060 (390) / H-1273: the open tray with no cards says "No cards yet" once', async ({ page }) => {
  await openScan(page, PHONE, { open: true });
  await expect(screen(page).getByText('No cards yet. Hold a card in the box.')).toHaveCount(1);
  await expect(screen(page).locator('.cant-use')).toBeVisible();
});
