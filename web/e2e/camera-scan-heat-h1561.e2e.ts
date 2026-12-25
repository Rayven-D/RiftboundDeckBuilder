/**
 * H-1561 (SPEC-020 0.3.0 SCAN-032, SCAN-110 to SCAN-115; ACs 66 to 75; 0.4.1, H-1600: a held card is read at SCAN-150's light
 * pace instead of not at all, and reads start once a new card stands still): less heat and a shorter lag after the
 * countdown, on the fake camera with the real self-hosted reader. The test counts the **reader calls** (the
 * `recognize` jobs posted to the reader's workers, `installHeldReader`) and the **gate grabs** (the `drawImage` calls
 * from the video into the 64 px picture, `installScanCounters`); a recorder notes when the list, the status pill, the
 * card view and the picker change. Times are on the page's clock. "t0" is the moment the locked card's list line
 * appears. Every limit keeps the AC's margin; a card that does not lock is a failure, not a retry.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import {
  camState,
  countFrames,
  holdExtraCopy,
  installFakeCamera,
  installHeldReader,
  installScanCounters,
  installScanLog,
  onlyChecks,
  pageNow,
  readerCalls,
  readerState,
  releaseReader,
  SAME_CARD,
  scanCounts,
  type FakeCard,
} from './fake-camera';
import { buildRealSeed } from './real-cards';

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';
const A: FakeCard = { code: 'OGN • 247/298', name: ['Daughter of the Void'] };
const A_ROW = 'OGN-247/298';
const B: FakeCard = { code: 'OGN • 265/298', name: ['Herald of the Arcane'] };
const B_ROW = 'OGN-265/298';
const NAME_ONLY: FakeCard = { code: null, name: ['Jinx', 'DEMOLITIONIST'] };
/** AC 72: sharp text that never locks. */
const FOX: FakeCard = { code: 'the quick brown fox 2025' };
const SAME = SAME_CARD;
const TRIAD = 1047;
const TWO_NOTE = 880;

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

interface Rec {
  list: { t: number; v: string }[];
  pill: { t: number; v: string }[];
  strip: { t: number; v: string }[];
  dialog: { t: number; v: string }[];
}

/** Notes, every 10 ms, when the kept list, the status pill, the card view and the picker change (page clock). */
async function installRecorder(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    const rec = { list: [], pill: [], strip: [], dialog: [] } as Record<string, { t: number; v: string }[]>;
    (window as unknown as { __rec: unknown }).__rec = rec;
    const last: Record<string, string> = {};
    const note = (k: string, v: string) => {
      if (last[k] === v) return;
      last[k] = v;
      rec[k].push({ t: performance.now(), v });
    };
    setInterval(() => {
      let lines: { p: string; n: number }[] = [];
      try {
        lines = (JSON.parse(sessionStorage.getItem(key) ?? '{}') as { lines?: { p: string; n: number }[] }).lines ?? [];
      } catch {
        lines = [];
      }
      note('list', lines.map((l) => `${l.p} x${l.n}`).sort().join(', '));
      note('pill', document.querySelector('app-scan-screen .pill')?.textContent?.trim() ?? '');
      note('strip', document.querySelector('app-scan-screen .strip-code')?.textContent?.trim() ?? '');
      note('dialog', [...document.querySelectorAll('[role="dialog"]')].some((d) => d.textContent?.includes('Is this the right card?')) ? 'picker' : '');
    }, 10);
  }, KEPT_KEY);
}

const rec = (page: Page): Promise<Rec> => page.evaluate(() => (window as unknown as { __rec: Rec }).__rec);
const screen = (page: Page) => page.locator('app-scan-screen');
const pill = (page: Page) => screen(page).locator('.pill');
const list = async (page: Page) => (await rec(page)).list.at(-1)?.v ?? '';
/** The first entry at or after `t` that passes `ok`. */
const first = <T extends { t: number; v: string }>(xs: T[], t: number, ok: (v: string) => boolean) => xs.find((x) => x.t >= t && ok(x.v)) ?? null;

/** Shows `card` (null: an empty table) and returns when, on the page's clock. */
const show = (page: Page, card: FakeCard | null): Promise<number> =>
  page.evaluate((c) => {
    (window as unknown as { __cam: { card: unknown } }).__cam.card = c;
    return performance.now();
  }, card);
const setCam = (page: Page, k: string, v: unknown): Promise<number> =>
  page.evaluate(
    ([k, v]) => {
      (window as unknown as { __cam: Record<string, unknown> }).__cam[k as string] = v;
      return performance.now();
    },
    [k, v] as const,
  );
/** Waits until the page's clock reads `t`. */
async function until(page: Page, t: number): Promise<void> {
  const now = await pageNow(page);
  if (t > now) await page.waitForTimeout(t - now);
}

interface Open {
  size?: typeof PHONE;
  open?: boolean;
  cam?: Parameters<typeof installFakeCamera>[1];
  /** The reader's word confidence (90: a code locks on one read, SCAN-021); undefined: the reader's own. */
  confidence?: number;
  hold?: 'none' | 'all';
  noFrameCallback?: boolean;
  kept?: { p: string; n: number }[];
}

async function openScan(page: Page, o: Open = {}): Promise<void> {
  const size = o.size ?? PHONE;
  await blockFirebase(page.context());
  await installHeldReader(page, { hold: o.hold ?? 'none', confidence: o.confidence });
  await installScanCounters(page, { noFrameCallback: o.noFrameCallback });
  await installRecorder(page);
  await installFakeCamera(page, { fixed: true, ...o.cam });
  await holdExtraCopy(page); // SPEC-020 0.8.0: no read adds a copy; the extra copy is camera-scan-extra-h1780
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  if (o.kept) await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [KEPT_KEY, JSON.stringify({ v: 1, lines: o.kept })] as const);
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await expect(pill(page)).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  if (o.open && size === PHONE) await screen(page).locator('.toggle').click();
}

/** Shows `card` and waits for its list line `want`; returns t0, the moment the line appeared. */
async function lock(page: Page, card: FakeCard, want: string): Promise<number> {
  const shown = await show(page, card);
  await expect.poll(async () => (await list(page)).split(', '), { timeout: 30_000 }).toContain(want);
  return first((await rec(page)).list, shown, (v) => v.split(', ').includes(want))!.t;
}

/** The countdown's end after t0: the first status that is not "Next card in ..." (or, with a lock waiting, a new 3.0 s one). */
function countdownEnd(r: Rec, t0: number): number | null {
  let prev = Infinity;
  for (const p of r.pill) {
    if (p.t < t0) continue;
    const m = /^Next card in ([\d.]+) s$/.exec(p.v);
    if (!m) return p.t;
    const left = Number(m[1]);
    if (left > prev + 0.05) return p.t; // a new countdown began
    prev = left;
  }
  return null;
}

test.describe('SPEC-020 0.3.0 heat and lag (H-1561)', () => {
  test('SCAN-032 / SPEC-020 AC 66: the camera is asked for ideal 2560 x 1440 at ideal 15 frames a second, rear, no exact, max, 4K or zoom', async ({ page }) => {
    await openScan(page);
    const c = (await camState(page)).constraints;
    expect(c[0].video).toEqual({ facingMode: 'environment', width: { ideal: 2560 }, height: { ideal: 1440 }, frameRate: { ideal: 15 } });
    const text = JSON.stringify(c);
    for (const no of ['"exact"', '"max"', '3840', '2160', 'zoom']) expect(text).not.toContain(no);
  });

  test('SCAN-032, SCAN-107 / SPEC-020 AC 66: the first call refused with NotReadableError: the retry carries no width or height, and scanning starts', async ({ page }) => {
    await openScan(page, { cam: { failFirst: 'NotReadableError' } });
    const c = (await camState(page)).constraints;
    expect(c).toHaveLength(2);
    expect(c[0].video).toMatchObject({ width: { ideal: 2560 }, height: { ideal: 1440 } });
    expect(c[1].video).not.toHaveProperty('width');
    expect(c[1].video).not.toHaveProperty('height');
  });

  test('SCAN-110 / SPEC-020 AC 67: a locked card held 15 s: from t0 + 1 s only the light checks of SCAN-150, one at a time, still x1, the countdown ends 3 s after t0, then SCAN-167\'s message', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { confidence: 90 });
    const t0 = await lock(page, A, `${A_ROW} x1`);
    await until(page, t0 + 15_000);
    // At most 14 light reads in all, at most one a second (each starts a second after the last one ended); the full scan from
    // 1 s before zero until the card is held again (SCAN-158, RJ Q53, Q55) is reported, not limited (AC 67).
    const starts = await onlyChecks(page, t0, t0 + 1000, t0 + 15_000);
    console.log(`AC 67: ${starts.length} light reads, ${starts.full.length} in the full scan at zero`);
    expect(starts.length).toBeLessThanOrEqual(14);
    for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(1000);
    const r = await rec(page);
    expect(r.list.filter((x) => x.t > t0)).toEqual([]);
    const end = countdownEnd(r, t0)!;
    expect(Math.abs(end - t0 - 3000)).toBeLessThanOrEqual(200);
    expect(first(r.pill, end, (v) => v === SAME)).not.toBeNull();
    await expect(pill(page)).toHaveText(SAME);
  });

  test('SCAN-110, SCAN-111, SCAN-112 (f), SCAN-028 (a) / SPEC-020 AC 68: after the countdown another card starts the reads within 1 s and locks within 2.5 s with its sound; an empty table for 1 s and the first card again counts x2', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { confidence: 90 });
    const t0 = await lock(page, A, `${A_ROW} x1`);
    await expect(pill(page)).toHaveText(SAME, { timeout: 10_000 });
    await until(page, t0 + 6000);
    await onlyChecks(page, t0, t0 + 1000, await pageNow(page));
    const ts = await show(page, B);
    await expect.poll(async () => (await list(page)).split(', '), { timeout: 10_000 }).toContain(`${B_ROW} x1`);
    const calls = await readerCalls(page, ts);
    expect(calls.starts[0] - ts).toBeLessThanOrEqual(1000);
    const r = await rec(page);
    const line = first(r.list, ts, (v) => v.includes(`${B_ROW} x1`))!.t;
    expect(line - ts).toBeLessThanOrEqual(2500);
    const cam = await camState(page);
    expect(cam.notesAt.some((t, i) => cam.notes[i] === TRIAD && t >= ts && t <= ts + 2500)).toBe(true);
    // The box empty for 1 s, then the first card again: it has left, so it counts again (AC 57).
    await expect(pill(page)).toHaveText(SAME, { timeout: 10_000 });
    await show(page, null);
    await page.waitForTimeout(1000);
    const back = await show(page, A);
    await expect.poll(async () => (await list(page)).split(', '), { timeout: 10_000 }).toContain(`${A_ROW} x2`);
    expect((await readerCalls(page, back)).starts[0] - back).toBeLessThanOrEqual(1000);
    expect((await list(page)).split(', ').sort()).toEqual([`${A_ROW} x2`, `${B_ROW} x1`]);
  });

  test('SCAN-112 (a) to (e) / SPEC-020 AC 69: B swapped in at t0 + 1 s: reading starts within 1 s (one read at a time in the countdown, SCAN-158); nothing of B before the countdown ends; then B\'s line, card view, triad and buzz within 0.3 s; the countdown was not restarted; a new one starts for B', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { confidence: 90 });
    const t0 = await lock(page, A, `${A_ROW} x1`);
    await until(page, t0 + 1000);
    const ts = await show(page, B);
    await expect.poll(async () => (await list(page)).split(', '), { timeout: 15_000 }).toContain(`${B_ROW} x1`);
    await page.waitForTimeout(1000);
    const calls = await readerCalls(page, ts, ts + 1000);
    // SCAN-155, SCAN-158 (0.4.1): a read starts within 1 s; in the countdown it is the light scan, one at a time (was: both workers).
    expect(calls.starts.length).toBeGreaterThanOrEqual(1);
    expect(calls.maxInFlight).toBeLessThanOrEqual(1);
    const r = await rec(page);
    const cam = await camState(page);
    const end = t0 + 3000;
    const early = end - 200;
    // Nothing of B before the countdown ends (A's own buzz and triad came at t0).
    expect(cam.vibrateAt.filter((t) => t > t0 + 500 && t < early)).toEqual([]);
    expect(cam.notesAt.filter((t) => t > t0 + 500 && t < early)).toEqual([]);
    expect(r.strip.filter((s) => s.t < early && s.v.includes(B_ROW))).toEqual([]);
    expect(r.list.filter((x) => x.t < early && x.v.includes(B_ROW))).toEqual([]);
    // All of it within 0.3 s after the countdown ends (plus the AC's 0.2 s for its end).
    const late = end + 200 + 300;
    const lineAt = first(r.list, t0, (v) => v.includes(`${B_ROW} x1`))!.t;
    const viewAt = first(r.strip, t0, (v) => v.includes(B_ROW))!.t;
    const triadAt = cam.notesAt.find((t, i) => t > t0 + 500 && cam.notes[i] === TRIAD)!;
    const buzzAt = cam.vibrateAt.find((t) => t > t0 + 500)!;
    for (const at of [lineAt, viewAt, triadAt, buzzAt]) {
      expect(at).toBeGreaterThanOrEqual(early);
      expect(at).toBeLessThanOrEqual(late);
    }
    expect(cam.vibrate).toEqual([80, 80]);
    // The countdown from t0 was not restarted by the swap: it only went down until it ended.
    const before = r.pill.filter((p) => p.t >= t0 && p.t < early).map((p) => Number(/^Next card in ([\d.]+) s$/.exec(p.v)?.[1]));
    expect(before.every((x) => !Number.isNaN(x))).toBe(true);
    for (let i = 1; i < before.length; i++) expect(before[i]).toBeLessThanOrEqual(before[i - 1]);
    // A new countdown for B.
    expect(first(r.pill, lineAt - 50, (v) => /^Next card in (3\.0|2\.9) s$/.test(v))).not.toBeNull();
    expect((await list(page)).split(', ').sort()).toEqual([`${A_ROW} x1`, `${B_ROW} x1`]);
  });

  test('SCAN-112 (g) / SPEC-020 AC 70: a name-only card at t0 + 1 s: reads within 1 s, no picker and no two-note in the countdown, nor before 6 s after zero (SCAN-155 (d), 0.4.2, RJ Q58); then "Is this the right card?" with the two-note', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { confidence: 90 });
    await installScanLog(page);
    await lock(page, A, `${A_ROW} x1`);
    // The app's own lock time (H-1744): `lock` sees the kept list from a 10 ms timer, which ran 43 ms late on a busy laptop.
    const t0 = await page.evaluate(() => (window as unknown as { __scanLog: { t: number; m: string }[] }).__scanLog.find((e) => e.m === 'lock')!.t);
    await until(page, t0 + 1000);
    const ts = await show(page, NAME_ONLY);
    const picker = page.getByRole('dialog', { name: 'Is this the right card?' });
    await expect(picker).toBeVisible({ timeout: 15_000 });
    expect((await readerCalls(page, ts)).starts[0] - ts).toBeLessThanOrEqual(1000);
    const r = await rec(page);
    const cam = await camState(page);
    // SCAN-155 (d) (0.4.2, RJ Q58 "Suggested is good"): the 6 s count from zero (t0 + 3 s; was: from the swap). The margin is as before.
    const end = t0 + 3000 + 6000;
    const openedAt = first(r.dialog, t0, (v) => v === 'picker')!.t;
    // 50 ms of measuring error: the picker is seen from a timer, and the app's clock is read just before the lock (H-1611).
    expect(openedAt).toBeGreaterThanOrEqual(end - 50);
    expect(openedAt).toBeLessThanOrEqual(end + 1000 + 500);
    const twoAt = cam.notesAt.filter((t, i) => cam.notes[i] === TWO_NOTE && t > t0 + 500);
    expect(twoAt).toHaveLength(1);
    expect(twoAt[0]).toBeGreaterThanOrEqual(end - 50);
    expect(Math.abs(twoAt[0] - openedAt)).toBeLessThanOrEqual(300);
  });

  test('SCAN-111 / SPEC-020 AC 71: the box covered for 0.1 s: no reader call beyond the light checks, x1; covered by a plain region for 0.6 s and A back in its place: nothing added within 10 s', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { confidence: 90 });
    const t0 = await lock(page, A, `${A_ROW} x1`);
    await expect(pill(page)).toHaveText(SAME, { timeout: 10_000 });
    const c1 = await setCam(page, 'cover', true);
    await page.waitForTimeout(100);
    await setCam(page, 'cover', false);
    await page.waitForTimeout(2000);
    await onlyChecks(page, t0, c1, await pageNow(page));
    expect(await list(page)).toBe(`${A_ROW} x1`);
    await setCam(page, 'cover', true);
    await page.waitForTimeout(600);
    const back = await setCam(page, 'cover', false);
    await until(page, back + 10_000);
    const r = await rec(page);
    expect(r.list.filter((x) => x.t > t0)).toEqual([]);
    expect(await list(page)).toBe(`${A_ROW} x1`);
  });

  test('SCAN-111, SCAN-112 (d) / SPEC-020 AC 71: B shown at t0 + 1 s and A again in its first place at t0 + 2 s: B\'s held decision is dropped, nothing for B, A x1', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { confidence: 90 });
    const t0 = await lock(page, A, `${A_ROW} x1`);
    await until(page, t0 + 1000);
    await show(page, B);
    await until(page, t0 + 2000);
    await show(page, A);
    await until(page, t0 + 10_000);
    const r = await rec(page);
    expect(r.list.filter((x) => x.t > t0)).toEqual([]);
    expect(r.strip.filter((s) => s.v.includes(B_ROW))).toEqual([]);
    expect((await camState(page)).vibrate).toEqual([80]);
    expect(await list(page)).toBe(`${A_ROW} x1`);
    // Held again: only the light checks once it was back (counted from the lock; the window starts after zero, SCAN-158).
    await onlyChecks(page, t0, t0 + 4000, t0 + 10_000);
  });

  for (const open of [true, false]) {
    test(`SCAN-111, SCAN-028 / SPEC-020 AC 71, AC 61 (390, the list ${open ? 'open' : 'closed'}): a card that shakes up to 1 % of the box every 120 ms held 20 s: only the light checks in the held window, x1`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page, { open, cam: { shake: 0.01 } });
      const t0 = await lock(page, A, `${A_ROW} x1`);
      await until(page, t0 + 20_000);
      await onlyChecks(page, t0, t0 + 1000, t0 + 20_000);
      expect(await list(page)).toBe(`${A_ROW} x1`);
      expect((await camState(page)).vibrate).toEqual([80]);
    });
  }

  test('SCAN-113, SCAN-029 / SPEC-020 AC 72: an empty table: no reads, "Hold the card steady"; sharp text that never locks held 25 s: both workers in the first 8 s, about 1 read a second from 12 s, never two at once; then a readable card: a read within 0.5 s, full speed, and it locks', async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page, { confidence: 90 });
    const e = await pageNow(page);
    await page.waitForTimeout(2000);
    expect((await readerCalls(page, e)).starts).toEqual([]);
    await expect(pill(page)).toHaveText('Hold the card steady');
    const ts = await show(page, FOX);
    await until(page, ts + 25_000);
    const burst = await readerCalls(page, ts, ts + 8000);
    expect(burst.starts.length).toBeGreaterThanOrEqual(10);
    expect(burst.workers.length).toBe(2);
    const rest = await readerCalls(page, ts + 12_000, ts + 25_000);
    expect(rest.starts.length).toBeGreaterThanOrEqual(8);
    expect(rest.starts.length).toBeLessThanOrEqual(18);
    expect(rest.maxInFlight).toBeLessThanOrEqual(1);
    await expect(page.getByRole('dialog', { name: 'Is this the right card?' })).toHaveCount(0);
    const tb = await show(page, B);
    await expect.poll(async () => (await list(page)).split(', '), { timeout: 10_000 }).toContain(`${B_ROW} x1`);
    const after = await readerCalls(page, tb);
    expect(after.starts[0] - tb).toBeLessThanOrEqual(500);
    expect(after.maxInFlight).toBe(2);
  });

  test('SCAN-110, SCAN-132 / SPEC-020 AC 73: only the light checks while held; on a removed card "Scan anyway" starts a burst; the card locks once more with the triad and the buzz, then only the light checks again', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { confidence: 90 });
    const t0 = await lock(page, A, `${A_ROW} x1`);
    await expect(pill(page)).toHaveText(SAME, { timeout: 10_000 });
    const notes = (await camState(page)).notes.length;
    const held = await pageNow(page);
    await page.waitForTimeout(2000);
    const tp = await pageNow(page);
    await onlyChecks(page, t0, held, tp);
    // 0.8.0: "Scan anyway" is for a skipped or a removed card: this one is taken off the list with "None of these".
    await expect(screen(page).locator('.anyway')).toHaveCount(0);
    await screen(page).locator('.not-right').click();
    const none = page.getByRole('dialog', { name: 'Is this the right card?' }).getByRole('button', { name: 'None of these' });
    await expect(none).toBeVisible();
    const removed = await pageNow(page);
    await none.click();
    await expect(pill(page)).toHaveText('Removed. Show the next card.');
    await expect.poll(() => list(page)).toBe('');
    await until(page, removed + 4000);
    const pressed = await pageNow(page);
    await onlyChecks(page, t0, removed, pressed, { scanAt: removed }); // SCAN-158: the closed sheet starts a full scan
    await screen(page).locator('.anyway').click();
    await expect.poll(() => list(page), { timeout: 10_000 }).toBe(`${A_ROW} x1`);
    const cam = await camState(page);
    expect(cam.vibrate).toEqual([80, 80]);
    expect(cam.notes.slice(notes)[0]).toBe(TRIAD);
    const calls = (await readerCalls(page, pressed)).starts;
    expect(calls[0] - pressed).toBeLessThanOrEqual(500);
    // The second lock's moment (its x1 line), not the poll's: SCAN-158's windows count from it.
    const t2 = first((await rec(page)).list, pressed, (v) => v.includes(`${A_ROW} x1`))!.t;
    await until(page, t2 + 6000);
    await onlyChecks(page, t2, t2 + 1000, t2 + 6000);
    expect(await list(page)).toBe(`${A_ROW} x1`);
  });

  for (const fps of [15, 20]) {
    test(`SCAN-114 / SPEC-020 AC 74 (a camera at ${fps} frames a second): gate grabs in 10 s are at most the frames delivered plus 10 %, with a card held, sharp text that never locks and an empty table`, async ({ page }) => {
      test.setTimeout(150_000);
      await openScan(page, { confidence: 90, cam: { fps } });
      await countFrames(page);
      const measure = async (what: string) => {
        const a = await pageNow(page);
        await page.waitForTimeout(10_000);
        const c = await scanCounts(page, a);
        expect(c.frames, what).toBeGreaterThan(fps * 10 * 0.6);
        expect(c.grabs, what).toBeLessThanOrEqual(Math.ceil(c.frames * 1.1));
        return c;
      };
      await lock(page, A, `${A_ROW} x1`);
      await page.waitForTimeout(500);
      await measure('a card held');
      await show(page, null);
      await page.waitForTimeout(1500);
      await show(page, FOX);
      await page.waitForTimeout(500);
      await measure('sharp text that never locks');
      await show(page, null);
      await page.waitForTimeout(500);
      await measure('an empty table');
    });
  }

  test('SCAN-114 / SPEC-020 AC 74: without requestVideoFrameCallback at most 165 gate grabs in 10 s (an empty table, a card held)', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { confidence: 90, noFrameCallback: true });
    const a = await pageNow(page);
    await page.waitForTimeout(10_000);
    expect((await scanCounts(page, a)).grabs).toBeLessThanOrEqual(165);
    await lock(page, A, `${A_ROW} x1`);
    const b = await pageNow(page);
    await page.waitForTimeout(10_000);
    const held = await scanCounts(page, b);
    expect(held.grabs).toBeLessThanOrEqual(165);
    expect(held.grabs).toBeGreaterThan(50); // the picture check still watches
  });

  test('SCAN-114 / SPEC-020 AC 74: every reader busy (both workers and, v1.87, the spare once their reads are overdue) with a reader call held back: the gate keeps looking at no more than heldHz, at most 88 looks in 10 s (0.4.2, RJ Q57)', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { hold: 'all' });
    await show(page, FOX);
    // v1.87 (H-1600): a read held over overdueMs (1.5 s) no longer blocks its place, so the spare reader takes the third.
    await expect.poll(async () => (await readerState(page)).held, { timeout: 10_000 }).toBe(3);
    const a = await pageNow(page);
    await page.waitForTimeout(10_000);
    expect((await readerState(page)).held).toBe(3);
    // 0.4.2 (RJ Q57): it looks on for a new card, 8 a second at most (was: no grab at all).
    const busy = (await scanCounts(page, a, a + 10_000)).grabs;
    expect(busy).toBeGreaterThan(0);
    expect(busy).toBeLessThanOrEqual(88);
    await releaseReader(page);
    await page.waitForTimeout(1000);
    expect((await scanCounts(page, a)).grabs).toBeGreaterThan(0);
  });
});

test.describe('SPEC-020 0.3.0 what stops all reads, unchanged (SCAN-115; AC 75)', () => {
  /** No reader call and no gate grab for 5 s from `from`. */
  async function quiet(page: Page, from: number, what: string): Promise<void> {
    await until(page, from + 5000);
    expect((await readerCalls(page, from, from + 5000)).starts, what).toEqual([]);
    expect((await scanCounts(page, from, from + 5000)).grabs, what).toBe(0);
  }
  /** Reader calls and gate grabs again within `ms` of `from`. */
  async function resumed(page: Page, from: number, what: string, ms = 8000): Promise<void> {
    await expect.poll(async () => (await readerCalls(page, from)).starts.length, { timeout: ms, message: what }).toBeGreaterThan(0);
    expect((await scanCounts(page, from)).grabs, what).toBeGreaterThan(0);
  }

  test('SCAN-115, SCAN-050 / SPEC-020 AC 75: the picker open: no reader call or gate grab for 5 s; after Skip they resume', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page);
    await show(page, NAME_ONLY);
    const picker = page.getByRole('dialog', { name: 'Is this the right card?' });
    await expect(picker).toBeVisible({ timeout: 30_000 });
    await quiet(page, (await pageNow(page)) + 300, 'picker open');
    const s = await pageNow(page);
    await picker.getByRole('button', { name: 'Skip' }).click();
    await resumed(page, s, 'after Skip');
  });

  test('SCAN-115, SCAN-106 / SPEC-020 AC 75: the camera menu open: no reader call or gate grab for 5 s; closed, they resume', async ({ page }) => {
    test.setTimeout(120_000);
    const device = (deviceId: string, label: string) => ({ deviceId, kind: 'videoinput', label, groupId: 'g' });
    await openScan(page, { cam: { label: 'camera 0, facing back', devices: [device('c0', 'camera 0, facing back'), device('c2', 'camera 2, facing back')] } });
    await show(page, FOX);
    await expect.poll(async () => (await readerCalls(page, 0)).starts.length, { timeout: 10_000 }).toBeGreaterThan(0);
    await screen(page).getByRole('button', { name: 'Choose camera' }).click();
    await expect(page.getByRole('menuitemradio').first()).toBeVisible();
    await page.waitForTimeout(300);
    await quiet(page, await pageNow(page), 'camera menu open');
    const s = await pageNow(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitemradio')).toHaveCount(0);
    await resumed(page, s, 'menu closed');
  });

  test('SCAN-115, SCAN-017 / SPEC-020 AC 75: the page hidden: no reader call or gate grab for 5 s; shown again, they resume', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page);
    await show(page, FOX);
    await expect.poll(async () => (await readerCalls(page, 0)).starts.length, { timeout: 10_000 }).toBeGreaterThan(0);
    const hide = (hidden: boolean) =>
      page.evaluate((hidden) => {
        Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await hide(true);
    await page.waitForTimeout(300);
    await quiet(page, await pageNow(page), 'page hidden');
    const s = await pageNow(page);
    await hide(false);
    await resumed(page, s, 'page shown', 20_000);
  });

  test('SCAN-115, SCAN-064 / SPEC-020 AC 75 (1440): the import review open: no reader call or gate grab for 5 s; Back, they resume', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { size: DESKTOP, kept: [{ p: 'OGN-030a/298', n: 1 }] });
    await show(page, FOX);
    await expect.poll(async () => (await readerCalls(page, 0)).starts.length, { timeout: 10_000 }).toBeGreaterThan(0);
    await screen(page).getByRole('button', { name: 'Add 1 copy' }).click();
    const review = page.getByRole('dialog', { name: 'Add to your collection' });
    await expect(review).toBeVisible();
    await page.waitForTimeout(300);
    await quiet(page, await pageNow(page), 'review open');
    const s = await pageNow(page);
    await review.getByRole('button', { name: 'Back' }).click();
    await expect(review).toHaveCount(0);
    await resumed(page, s, 'after Back', 20_000);
  });

  test('SCAN-115, SCAN-080 / SPEC-020 AC 75: after Close: no reader call or gate grab for 5 s', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page);
    await show(page, FOX);
    await expect.poll(async () => (await readerCalls(page, 0)).starts.length, { timeout: 10_000 }).toBeGreaterThan(0);
    await screen(page).getByRole('button', { name: 'Close' }).click();
    await expect(screen(page)).toHaveCount(0);
    await page.waitForTimeout(300);
    await quiet(page, await pageNow(page), 'closed');
  });
});
