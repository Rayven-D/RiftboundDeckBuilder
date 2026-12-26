/**
 * H-1569 (SPEC-020 0.4.0 SCAN-116 to SCAN-132, ACs 80 to 118): the card strip that stays, "Not right?", the count badge,
 * the pause button, "Scan anyway", the 3 s countdown and the name check of a confident lock, on the fake camera with the real
 * self-hosted reader. A recorder notes every 10 ms what the list, the pill, the strip, the badge, the live region, the
 * dialogs and the guide box say; reader calls, gate grabs, buzzes and notes are counted on the same clock. Motion is on
 * unless a test says otherwise. The same rules as pure tests: `src/app/shared/scan/scan-strip.spec.ts`.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, noticeSettled, pressPauseOver, seedStorage, dismissNotice, type Seed } from './fixtures';
import {
  attachScanLog,
  camState,
  holdExtraCopy,
  installFakeCamera,
  installHeldReader,
  installScanCounters,
  installScanLog,
  pageNow,
  onlyChecks,
  readerCalls,
  readerState,
  releaseReader,
  NEVER,
  SAME_CARD,
  scanCounts,
  setExtraCopy,
  type FakeCard,
} from './fake-camera';
import { buildRealSeed } from './real-cards';

const PHONE = { width: 390, height: 844 };
const SMALL = { width: 320, height: 640 };
const SHORT = { width: 390, height: 600 };
const DESKTOP = { width: 1440, height: 900 };
const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';
const JINX: FakeCard = { code: 'OGN • 030a/298', name: ['Jinx', 'DEMOLITIONIST'] };
const JINX_ROW = 'OGN-030a/298';
/** Its code read in full, as `parseCodes` takes it: a sure read at confidence 60 or more. */
const JINX_READ = /OGN[\s.,:;_\-'"`~*•]*030a\s*\/\s*298/;
const BASE_ROW = 'OGN-030/298';
const VIKTOR: FakeCard = { code: 'OGN • 265/298', name: ['Herald of the Arcane'] };
const VIKTOR_ROW = 'OGN-265/298';
const KAISA: FakeCard = { code: 'OGN • 247/298', name: ['Daughter of the Void'] };
const KAISA_ROW = 'OGN-247/298';
const ALTAR: FakeCard = { code: 'OGN • 275/298', name: ['Altar to Unity'], turn: 'cw' };
/** AC 108: Viktor's code with Jinx's name. */
const MIXED: FakeCard = { code: 'OGN • 265/298', name: ['Jinx', 'DEMOLITIONIST'] };
const FOX: FakeCard = { code: 'the quick brown fox 2025' };
/** SCAN-167 (0.8.0): with Pause; `openScan` holds its 2 s off unless a test asks for the extra copy. */
const SAME = SAME_CARD;
const SKIPPED = 'Skipped. Show the next card.';
const REMOVED = 'Removed. Show the next card.';
const PAUSED = 'Scanning paused';
const MAX = 'You can add up to 99 copies of one printing at once.';
const TRIAD = [1047, 1319, 1568];
const TWO_NOTE = 880;
/** SCAN-032 (`SCAN_TUNING.overdueMs`): a read over 1.5 s no longer blocks its worker's place. */
const SCAN_OVERDUE_MS = 1500;
/** `icon.ts`: the starts of the two drawings (SCAN-125 (a)). */
const ICON = { pause: /^M520-200v-560h240v560/, play_arrow: /^M320-200v-560l440 280/ };

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});
test.afterEach(async ({ page }, info) => attachScanLog(page, info));

type Kind = 'list' | 'pill' | 'strip' | 'badge' | 'live' | 'dialogs' | 'guide' | 'entrance' | 'bar' | 'bump';
type Rec = Record<Kind, { t: number; v: string }[]>;

async function installRecorder(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    const rec: Record<string, { t: number; v: string }[]> = {};
    (window as unknown as { __rec: unknown }).__rec = rec;
    const note = (k: string, v: string) => {
      const xs = (rec[k] ??= []);
      if (xs.at(-1)?.v !== v) xs.push({ t: performance.now(), v });
    };
    const text = (s: string) => document.querySelector(`app-scan-screen ${s}`)?.textContent?.trim() ?? '';
    // H-1690: the moment of the last click, on the page clock (a click's own round trip can take longer than a window's margin).
    document.addEventListener('click', () => ((window as unknown as { __clickedAt: number }).__clickedAt = performance.now()), true);
    setInterval(() => {
      let lines: { p: string; n: number }[];
      try {
        lines = (JSON.parse(sessionStorage.getItem(key) ?? '{}') as { lines?: { p: string; n: number }[] }).lines ?? [];
      } catch {
        lines = [];
      }
      note('list', lines.map((l) => `${l.p} x${l.n}`).sort().join(', '));
      note('pill', text('.pill'));
      note('strip', text('.strip-code'));
      note('badge', text('.strip .badge'));
      note('bump', document.querySelector('app-scan-screen .strip .badge.bump') ? 'bump' : '');
      note('live', text('p[role="status"]').replace(/\u200b/g, ''));
      note('dialogs', String(document.querySelectorAll('mat-dialog-container:not(:has(app-scan-screen))').length));
      const g = document.querySelector('app-scan-screen .guide')?.getBoundingClientRect();
      if (g) note('guide', [g.x, g.y, g.width, g.height].map((n) => n.toFixed(1)).join(' '));
      const s = document.querySelector('app-scan-screen .strip');
      const at = s?.getAnimations().find((a) => a instanceof CSSAnimation && a.animationName.includes('strip-in'));
      note('entrance', at ? (at as CSSAnimation).animationName.replace(/^_ngcontent[^_]*_/, '') : '');
      note('bar', document.querySelector('app-scan-screen .drain') ? 'bar' : '');
    }, 10);
  }, KEPT_KEY);
}

const rec = (page: Page): Promise<Rec> => page.evaluate(() => (window as unknown as { __rec: Rec }).__rec);
/** When the last click reached the page (page clock). */
const clickedAt = (page: Page): Promise<number> => page.evaluate(() => (window as unknown as { __clickedAt: number }).__clickedAt);
/** What `kind` changed to since `t` (empty values left out). */
const said = async (page: Page, kind: Kind, t: number) => (await rec(page))[kind].filter((x) => x.t >= t && x.v).map((x) => x.v);
const screen = (page: Page) => page.locator('app-scan-screen');
const pill = (page: Page) => screen(page).locator('.pill');
const strip = (page: Page) => screen(page).locator('.strip');
const badge = (page: Page) => strip(page).locator('.badge');
const notRight = (page: Page) => screen(page).locator('.not-right');
const pause = (page: Page) => screen(page).locator('.pause');
const anyway = (page: Page) => screen(page).locator('.anyway');
const extraPause = (page: Page) => screen(page).locator('.extra-pause');
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Is this the right card?' });
/** The dialogs over the scan screen (which is one itself). */
const overScreen = (page: Page) => page.locator('mat-dialog-container:not(:has(app-scan-screen))');
const notice = (page: Page) => page.locator('mat-snack-bar-container').filter({ hasText: 'Removed ' });
const list = async (page: Page) =>
  page.evaluate((key) => {
    const lines = (JSON.parse(sessionStorage.getItem(key) ?? '{}') as { lines?: { p: string; n: number }[] }).lines ?? [];
    return lines.map((l) => `${l.p} x${l.n}`).sort().join(', ');
  }, KEPT_KEY);
const row = (page: Page, code: string) => screen(page).locator('.row').filter({ has: page.locator('.row-code', { hasText: new RegExp(`^${code}( |$)`) }) });
const show = (page: Page, card: FakeCard | null): Promise<number> =>
  page.evaluate((c) => {
    (window as unknown as { __cam: { card: unknown } }).__cam.card = c;
    return performance.now();
  }, card);
async function until(page: Page, t: number): Promise<void> {
  const now = await pageNow(page);
  if (t > now) await page.waitForTimeout(t - now);
}

interface Open {
  size?: typeof PHONE;
  cam?: Parameters<typeof installFakeCamera>[1];
  /** The reader's word confidence: 90 and 75 lock on one read; 10 (with a `light` card) is a 2-of-3 lock. */
  confidence?: number;
  kept?: { p: string; n: number }[];
  motion?: 'reduce' | 'no-preference';
  scheme?: 'dark' | 'light';
  /** SCAN-168: the real 2 s; else no copy is added by itself (`holdExtraCopy`). */
  extraCopy?: boolean;
}

async function openScan(page: Page, o: Open = {}): Promise<void> {
  await blockFirebase(page.context());
  await installHeldReader(page, { hold: 'none', confidence: o.confidence ?? 90 });
  await installScanCounters(page);
  await installRecorder(page);
  await installFakeCamera(page, { fixed: true, ...o.cam });
  if (!o.extraCopy) await holdExtraCopy(page);
  await page.setViewportSize(o.size ?? PHONE);
  await page.emulateMedia({ colorScheme: o.scheme ?? 'dark', reducedMotion: o.motion ?? 'no-preference' });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  if (o.kept) await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [KEPT_KEY, JSON.stringify({ v: 1, lines: o.kept })] as const);
  await enter(page);
}
async function enter(page: Page): Promise<void> {
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await ready(page);
  await installScanLog(page);
  // The screen's and the guide's own opening animations are over before a test measures anything (H-1574).
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => {
    const el = (a.effect as KeyframeEffect | null)?.target;
    return a.playState === 'running' && !!(el?.matches('app-scan-screen .guide') || el?.querySelector('app-scan-screen .guide'));
  }).length)).toBe(0);
  await page.waitForTimeout(50);
}
const ready = (page: Page) => expect(pill(page)).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });

/** Shows `card`, waits for its list line `want`; returns when the line came (t0). */
async function lock(page: Page, card: FakeCard, want: string): Promise<number> {
  const shown = await show(page, card);
  await expect.poll(async () => (await list(page)).split(', '), { timeout: 30_000 }).toContain(want);
  await page.waitForTimeout(30);
  return (await rec(page)).list.find((x) => x.t >= shown && x.v.split(', ').includes(want))!.t;
}
/** Locked, and the countdown over. */
async function held(page: Page, card: FakeCard, want: string): Promise<number> {
  const t0 = await lock(page, card, want);
  await expect(pill(page)).toHaveText(SAME, { timeout: 8000 });
  return t0;
}
/**
 * The card in the box, one copy taken off the list with "None of these": "Removed. Show the next card." and "Scan anyway".
 * `asked` runs while the sheet is open (nothing is read then); a full scan starts when it closes.
 */
async function takenOff(page: Page, asked?: () => Promise<void>): Promise<void> {
  await notRight(page).click();
  if (asked) {
    await expect(sheet(page)).toBeVisible();
    await asked();
  }
  await pressPauseOver(page);
  await sheet(page).getByRole('button', { name: 'None of these' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(pill(page)).toHaveText(REMOVED);
  await expect(anyway(page)).toBeVisible();
}
/** No reader call, gate grab or picture check (it uses the same grab) for `ms` from `t`. */
async function quiet(page: Page, t: number, ms = 5000): Promise<void> {
  await until(page, t + ms);
  expect((await readerCalls(page, t, t + ms)).starts).toEqual([]);
  expect((await scanCounts(page, t, t + ms)).grabs).toBe(0);
}
/** When the countdown that shows at `from` ends: the first pill text after it that is no countdown. */
async function countdownEnd(page: Page, from: number): Promise<number> {
  const r = (await rec(page)).pill;
  const first = r.findIndex((p) => p.t >= from && p.v.startsWith('Next card in'));
  return r.slice(first).find((p) => !p.v.startsWith('Next card in'))!.t;
}
async function rect(page: Page, sel: string) {
  return (await screen(page).locator(sel).first().boundingBox())!;
}
interface Box { x: number; y: number; width: number; height: number }
const overlaps = (a: Box, b: Box) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;
/** Every guide box the recorder saw since `t` is within 1 px of `of`. */
async function guideStill(page: Page, of: Box, t: number): Promise<void> {
  const seen = (await rec(page)).guide.filter((x) => x.t >= t).map((x) => x.v);
  for (const v of seen) {
    const at = v.split(' ').map(Number);
    [of.x, of.y, of.width, of.height].forEach((n, i) => expect(Math.abs(at[i] - n), `guide box ${v}`).toBeLessThanOrEqual(1));
  }
}
const toggleList = async (page: Page, open: boolean) => {
  const t = screen(page).locator('.toggle');
  if ((await t.count()) && (await t.getAttribute('aria-expanded')) !== String(open)) await t.click();
};
/** The sheet's handle dragged down. */
async function swipeDown(page: Page): Promise<void> {
  // The sync notice of this offline page lies over the handle.
  await dismissNotice(page);
  const handle = (await page.locator('.dialog-sheet-handle').boundingBox())!;
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x, y + i * 40);
  await page.mouse.up();
}
const LEAVE = {
  Escape: (page: Page) => page.keyboard.press('Escape'),
  backdrop: (page: Page) => page.mouse.click(10, 10),
  Back: (page: Page) => page.goBack().then(() => undefined),
  swipe: swipeDown,
} as const;
/**
 * The picture check gets an unchanged picture while `freeze` is on: the look's small copy (the only canvas not made for reading
 * back, as in `installScanCounters`; H-1600, it was the box's own 45 px copy) is kept. Before `openScan`.
 */
const freezable = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __freeze?: boolean };
    const native = CanvasRenderingContext2D.prototype.getImageData;
    let kept: ImageData | null = null;
    CanvasRenderingContext2D.prototype.getImageData = function (this: CanvasRenderingContext2D, ...a: Parameters<typeof native>) {
      const d = native.apply(this, a);
      if (this.getContextAttributes().willReadFrequently) return d;
      if (!w.__freeze) kept = null;
      else kept ??= d;
      (w as { __frozen?: boolean }).__frozen = !!kept;
      return kept ? new ImageData(new Uint8ClampedArray(kept.data), kept.width, kept.height) : d;
    };
  });
const freeze = (page: Page, on: boolean) => page.evaluate((v) => ((window as unknown as { __freeze: boolean }).__freeze = v), on);
/** The name reads wait from the moment a name check starts (the reads before the lock, names among them, go on). */
async function holdNameChecks(page: Page): Promise<void> {
  await page.evaluate(() => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const w = window as unknown as { ng: { getComponent(e: Element | null): Any }; __reader: { hold: string } };
    const loop = w.ng.getComponent(document.querySelector('app-scan-screen'))['loop'] as Any;
    const check = loop['checkName'] as (...a: unknown[]) => unknown;
    loop['checkName'] = function (this: unknown, ...a: unknown[]) {
      w.__reader.hold = 'names';
      return check.apply(this, a);
    };
  });
}
/** The reader's answers wait until `releaseReader`. */
const holdReads = (page: Page) => page.evaluate(() => ((window as unknown as { __reader: { hold: string } }).__reader.hold = 'all'));
/**
 * H-1757: the next full scan's code read (`readCard`, not a light check) that reads `code` in full waits with its answer until
 * `pressThenLetFullRead`; every other read goes on. The scan's order starts anew, as after a movement, so the card's code comes before its
 * name can end the full scan.
 */
async function holdFullRead(page: Page, code: RegExp): Promise<void> {
  await page.evaluate((source) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const w = window as unknown as { ng: { getComponent(e: Element | null): Any }; __fullRead: { from: number | null; go: () => void } };
    const loop = w.ng.getComponent(document.querySelector('app-scan-screen'))['loop'] as Any;
    const full = (w.__fullRead = { from: null as number | null, go: () => undefined as void });
    const readCard = loop['readCard'] as (job: Any, slot: Any, ...rest: unknown[]) => Promise<void>;
    loop['planner'].reset();
    loop['readCard'] = function (this: unknown, job: Any, slot: Any, ...rest: unknown[]) {
      if (job['kind'] !== 'band' || full.from !== null) return readCard.call(this, job, slot, ...rest);
      const ocr = slot['ocr'] as Any;
      const from = performance.now();
      slot['ocr'] = {
        ...ocr,
        readCode: async (...a: unknown[]) => {
          const r = (await ocr['readCode'](...a)) as { text: string };
          if (full.from === null && new RegExp(source, 'i').test(r.text)) {
            full.from = from;
            delete loop['readCard'];
            await new Promise<void>((go) => (full.go = go));
          }
          return r;
        },
      };
      return readCard.call(this, job, slot, ...rest).finally(() => (slot['ocr'] = ocr));
    };
  }, code.source);
}
/** `holdFullRead` has its read: it started before now, and its answer waits. */
const fullReadHeld = (page: Page) =>
  expect.poll(() => page.evaluate(() => (window as unknown as { __fullRead: { from: number | null } }).__fullRead.from !== null), { intervals: [20], timeout: 20_000 }).toBe(true);
/** Presses "Scan anyway", which must show, and only then lets the read of `holdFullRead` answer. Returns when it pressed (page clock). */
async function pressThenLetFullRead(page: Page): Promise<number> {
  await expect(anyway(page)).toBeVisible();
  const { t, age } = await page.evaluate(() => {
    const full = (window as unknown as { __fullRead: { from: number; go: () => void } }).__fullRead;
    (document.querySelector('app-scan-screen .anyway') as HTMLElement).click();
    const t = performance.now();
    full.go();
    return { t, age: t - full.from };
  });
  expect(age, 'the read must not have timed out before the press (`readTimeoutMs`), else it proves nothing').toBeLessThan(8000);
  return t;
}
/** The picture check keeps the picture it has, the reader's answers wait, and the video shows `card` instead. After `freezable`. */
async function swapUnseen(page: Page, card: FakeCard | null): Promise<void> {
  await freeze(page, true);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __frozen?: boolean }).__frozen), { intervals: [20] }).toBe(true);
  await holdReads(page);
  const shown = await show(page, card);
  await expect.poll(async () => (await scanCounts(page, shown + 100)).grabs, { intervals: [20] }).toBeGreaterThanOrEqual(3);
}
const hidePage = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

test.describe('SPEC-020 0.4.0 the strip (SCAN-116, SCAN-117, SCAN-123, SCAN-128 to SCAN-130)', () => {
  for (const size of [SMALL, PHONE, SHORT, DESKTOP]) {
    test(`SCAN-116, SCAN-118 (a) to (c), SCAN-123, SCAN-128, SCAN-130 / SPEC-020 AC 80, AC 81, AC 84, AC 95, AC 103, AC 104, AC 105 (${size.width} x ${size.height}): the hint, then one strip about 80 px tall that stays, with its badge and "Not right?"; the guide box and the strip's height never change; nothing in it overlaps or is clipped, the badge and the variant chip stay apart, the strip is off the guide`, async ({ page }) => {
      test.setTimeout(150_000);
      await openScan(page, { size });
      await expect(screen(page).locator('.hint')).toBeVisible();
      await expect(strip(page)).toHaveCount(0);
      const guide = await rect(page, '.guide');
      const slot = await rect(page, '.slot');
      let start = await pageNow(page);
      const t0 = await lock(page, JINX, `${JINX_ROW} x1`);
      // AC 80, AC 84: what it shows.
      await expect(strip(page)).toHaveCount(1);
      await expect(screen(page).locator('.hint')).toHaveCount(0);
      await expect(strip(page).locator('.strip-name')).toHaveText('Jinx, Demolitionist');
      await expect(strip(page).locator('.strip-code')).toHaveText('OGN-030a/298 Alt Art');
      await expect(strip(page).locator('app-card-art')).toBeVisible();
      await expect(badge(page)).toHaveText('×1');
      await expect(strip(page).locator('app-count-badge .visually-hidden')).toHaveText('1 copy');
      await expect(notRight(page)).toHaveText('Not right?');
      await expect(notRight(page)).toHaveAccessibleName('Not right? Jinx, Demolitionist, OGN-030a/298 Alt Art');
      await expect(strip(page)).not.toContainText('Added');
      await expect(strip(page).locator('.drain')).toHaveCount(1);
      const height = (await rect(page, '.strip')).height;
      expect(height).toBeCloseTo(80, 0); // SCAN-129 (h), RJ Q33
      expect((await rect(page, '.strip-art')).width).toBeCloseTo(48, 0);
      expect(await strip(page).locator('.strip-art .ribbon').count()).toBe(1); // the AA chip
      // AC 80, AC 103: 10 s (and more) with the card in view: still there, no bar, nothing animates, only SCAN-150's checks (the reader can't read this card's name).
      await until(page, t0 + 3400);
      await expect(strip(page).locator('.drain')).toHaveCount(0);
      const animations = () => page.evaluate(() => document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.target?.closest?.('.strip')).length);
      expect(await animations()).toBe(0);
      await until(page, t0 + (size === PHONE ? 18_500 : 10_000));
      expect(await animations()).toBe(0);
      await expect(strip(page)).toHaveCount(1);
      await expect(screen(page).locator('.hint')).toHaveCount(0);
      await onlyChecks(page, t0, t0 + 1000, await pageNow(page), { unread: 'half' });

      /** AC 95, AC 104: nothing covers anything, all inside the strip. */
      const apart = async (what: string) => {
        const s = await rect(page, '.strip');
        const boxes = { badge: await rect(page, '.strip .badge'), text: await rect(page, '.strip-text'), button: await rect(page, '.not-right'), art: await rect(page, '.strip-art') };
        expect(overlaps(boxes.badge, boxes.text), `${what}: badge over the text column`).toBe(false);
        expect(overlaps(boxes.badge, boxes.button), `${what}: badge over the button`).toBe(false);
        expect(overlaps(boxes.text, boxes.button), `${what}: text over the button`).toBe(false);
        expect(overlaps(boxes.art, boxes.text), `${what}: art over the text`).toBe(false);
        const chip = strip(page).locator('.strip-art .ribbon');
        const ribbon = (await chip.count()) ? (await chip.boundingBox())! : null;
        if (ribbon) expect(overlaps(boxes.badge, ribbon), `${what}: the variant chip over the badge`).toBe(false);
        expect(overlaps(s, await rect(page, '.guide')), `${what}: the strip over the guide`).toBe(false);
        for (const b of [...Object.values(boxes), ...(ribbon ? [ribbon] : [])]) {
          expect(b.x, what).toBeGreaterThanOrEqual(s.x - 0.5);
          expect(b.x + b.width, what).toBeLessThanOrEqual(s.x + s.width + 0.5);
          expect(b.y, what).toBeGreaterThanOrEqual(s.y - 0.5);
          expect(b.y + b.height, what).toBeLessThanOrEqual(s.y + s.height + 0.5);
        }
        expect(boxes.button.height, what).toBeGreaterThanOrEqual(44);
        expect(boxes.button.width, what).toBeGreaterThanOrEqual(44);
        expect(boxes.badge.height, what).toBeCloseTo(size === DESKTOP ? 24 : 26, 0);
        // The tag, ×99 too, stays on the picture (H-1843).
        expect(boxes.badge.x + boxes.badge.width, `${what}: the tag sticks out of the picture`).toBeLessThanOrEqual(boxes.art.x + boxes.art.width + 0.5);
        // The badge is at the top left corner.
        expect(boxes.badge.x - s.x, what).toBeLessThanOrEqual(8);
        expect(boxes.badge.y - s.y, what).toBeLessThanOrEqual(8);
        expect(Math.abs(s.height - height), what).toBeLessThanOrEqual(0.5);
        expect(s.width, what).toBeLessThanOrEqual(420.5);
      };
      /** SCAN-123 (d) (H-1843): at 200 % text the tag keeps its size and stays on the picture, clear of the variant chip. */
      const large = async (what: string) => {
        await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
        await page.waitForTimeout(100);
        const [s, badge, art] = [await rect(page, '.strip'), await rect(page, '.strip .badge'), await rect(page, '.strip-art')];
        const ribbon = (await strip(page).locator('.strip-art .ribbon').boundingBox())!;
        console.log(`strip 200 % ${size.width} ${what}`, JSON.stringify({ s, badge, art, ribbon }));
        expect(overlaps(badge, ribbon), `${what}, 200 %: the variant chip over the badge`).toBe(false);
        expect(badge.height, what).toBeCloseTo(size === DESKTOP ? 24 : 26, 0);
        expect(badge.x + badge.width, what).toBeLessThanOrEqual(art.x + art.width + 0.5);
        expect(ribbon.y + ribbon.height, what).toBeLessThanOrEqual(s.y + s.height + 0.5);
        await page.evaluate(() => (document.documentElement.style.fontSize = ''));
        await page.waitForTimeout(100);
      };
      await apart('Jinx');
      // The guide box is checked up to here and again after it: 200 % text moves it while the test itself sets it.
      await guideStill(page, guide, start);
      await large('Jinx');
      await expect.poll(async () => { const g = await rect(page, '.guide'); return Math.max(...(['x', 'y', 'width', 'height'] as const).map((k) => Math.abs(g[k] - guide[k]))); }).toBeLessThanOrEqual(1);
      await page.waitForTimeout(100);
      start = await pageNow(page);

      // A landscape Battlefield in the same element.
      await page.evaluate(() => ((window as unknown as { __strip: Element | null }).__strip = document.querySelector('app-scan-screen .strip')));
      await show(page, null);
      await page.waitForTimeout(1500);
      await lock(page, ALTAR, 'OGN-275/298 x1');
      await expect(strip(page)).toHaveCount(1);
      expect(await page.evaluate(() => document.querySelector('app-scan-screen .strip') === (window as unknown as { __strip: Element }).__strip)).toBe(true);
      await page.waitForTimeout(400);
      expect((await rect(page, '.strip-art')).width).toBeCloseTo(56, 0);
      await apart('a Battlefield');

      // A 60-character name, ×99 and a stub third line (the price line's room).
      await page.evaluate(() => {
        const s = document.querySelector('app-scan-screen .strip')!;
        s.querySelector('.strip-name')!.textContent = 'Wwwwwwwwww mmmmmmmmm wwwwwwwww mmmmmmmmm wwwwwwwww mmmmmmmmm';
        s.querySelector('.badge')!.textContent = '×99';
        const line = document.createElement('span');
        line.className = 'stub-line';
        line.textContent = '$1,234.56';
        line.style.cssText = 'font-size: 13px; line-height: 16px;';
        s.querySelector('.strip-text')!.append(line);
      });
      await apart('a long name, ×99 and a third line');
      const name = await strip(page)
        .locator('.strip-name')
        .evaluate((e) => ({ cut: e.scrollWidth > e.clientWidth, overflow: getComputedStyle(e).textOverflow, height: e.getBoundingClientRect().height }));
      expect(name).toEqual({ cut: true, overflow: 'ellipsis', height: 20 });
      const line = await rect(page, '.stub-line');
      const s = await rect(page, '.strip');
      expect(line.y + line.height).toBeLessThanOrEqual(s.y + s.height);
      expect(overlaps(line, await rect(page, '.strip .badge'))).toBe(false);
      expect((await rect(page, '.slot')).height).toBeCloseTo(slot.height, 0);
      await page.waitForTimeout(100);
      await guideStill(page, guide, start);
    });
  }

  test('SCAN-117 (a), (b), (g) / SPEC-020 AC 82 (1440): the strip falls back to the card added before, with no bar, sound, buzz or entrance, and then the hint is back', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { size: DESKTOP });
    await held(page, JINX, `${JINX_ROW} x1`);
    await held(page, VIKTOR, `${VIKTOR_ROW} x1`);
    await page.waitForTimeout(400);
    const t = await pageNow(page);
    const cam = await camState(page);
    await row(page, VIKTOR_ROW).locator('.remove').click();
    await expect(strip(page).locator('.strip-code')).toHaveText('OGN-030a/298 Alt Art');
    await expect(badge(page)).toHaveText('×1');
    await page.waitForTimeout(1000);
    await row(page, JINX_ROW).locator('.remove').click();
    await expect(strip(page)).toHaveCount(0);
    await expect(screen(page).locator('.hint')).toBeVisible();
    await page.waitForTimeout(300);
    expect(await said(page, 'entrance', t)).toEqual([]);
    expect(await said(page, 'bar', t)).toEqual([]);
    const after = await camState(page);
    expect(after.vibrate).toEqual(cam.vibrate);
    expect(after.notes).toEqual(cam.notes);
  });

  test('SCAN-117 (c), (d), SCAN-123 / SPEC-020 AC 83, AC 95 (1440): Undo brings the strip back only if nothing was added since; Change printing on its row moves it, also into another row; the badge follows every count', async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page, { size: DESKTOP });
    await held(page, JINX, `${JINX_ROW} x1`);
    await held(page, VIKTOR, `${VIKTOR_ROW} x1`);
    const undo = page.getByRole('button', { name: 'Undo' });
    const code = strip(page).locator('.strip-code');
    await row(page, VIKTOR_ROW).locator('.remove').click();
    await expect(code).toHaveText('OGN-030a/298 Alt Art');
    await undo.click();
    await expect(code).toHaveText(VIKTOR_ROW);
    await row(page, VIKTOR_ROW).locator('.remove').click();
    await lock(page, KAISA, `${KAISA_ROW} x1`);
    await undo.click();
    await expect(row(page, VIKTOR_ROW)).toHaveCount(1);
    await expect(code).toHaveText(KAISA_ROW);
    // Another row's Change printing changes nothing in the strip.
    const change = async (from: string, to: RegExp) => {
      await row(page, from).locator('.row-change').click();
      const d = page.getByRole('dialog', { name: 'Change printing' });
      await d.getByRole('button', { name: to }).first().click();
      await expect(d).toHaveCount(0);
    };
    await change(JINX_ROW, /OGN-030\/298/);
    await expect(code).toHaveText(KAISA_ROW);
    // The strip's own row: +, −, then Change printing, then merged into an existing row.
    await held(page, JINX, `${JINX_ROW} x1`);
    await expect(code).toHaveText('OGN-030a/298 Alt Art');
    await row(page, JINX_ROW).locator('.more').click();
    await expect(badge(page)).toHaveText('×2');
    await row(page, JINX_ROW).locator('.fewer').click();
    await expect(badge(page)).toHaveText('×1');
    await change(JINX_ROW, /OGN-030\/298/);
    await expect(code).toHaveText(BASE_ROW);
    await expect(badge(page)).toHaveText('×2');
    await expect(notRight(page)).toHaveAccessibleName('Not right? Jinx, Demolitionist, OGN-030/298');
  });

  test('SCAN-117 (e), (f), SCAN-116 (e) / SPEC-020 AC 83 (390): a kept earlier list shows the hint; Start over too; after the import review and Back the strip is as before, with no entrance and no bar', async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page, { kept: [{ p: VIKTOR_ROW, n: 2 }] });
    await expect(screen(page).locator('.hint')).toBeVisible();
    await expect(strip(page)).toHaveCount(0);
    await lock(page, JINX, `${JINX_ROW} x1`);
    await page.waitForTimeout(500);
    const t = await pageNow(page);
    await screen(page).getByRole('button', { name: /^Add \d+ cop/ }).click();
    const review = page.getByRole('dialog', { name: 'Add to your collection' });
    await expect(review).toBeVisible();
    await show(page, null);
    await review.getByRole('button', { name: 'Back' }).click();
    await ready(page);
    await expect(strip(page).locator('.strip-code')).toHaveText('OGN-030a/298 Alt Art');
    await expect(badge(page)).toHaveText('×1');
    await page.waitForTimeout(500);
    expect((await said(page, 'entrance', t))).toEqual([]);
    await expect(strip(page).locator('.drain')).toHaveCount(0);
    // SCAN-157: with a strip, the kept list's line and Start over are in the open list.
    await toggleList(page, true);
    await screen(page).locator('.start-over').click();
    await expect(strip(page)).toHaveCount(0);
    await toggleList(page, false);
    await expect(screen(page).locator('.hint')).toBeVisible();
  });

  test('SCAN-116 (a), (b), SCAN-129 (a) / SPEC-020 AC 104 (390, reduced motion): no entrance, no bump, no bar; the countdown still runs', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { motion: 'reduce', extraCopy: true });
    const t0 = await lock(page, JINX, `${JINX_ROW} x1`);
    await expect(pill(page)).toHaveText(/^Next card in/);
    await expect(pill(page)).toHaveText(SAME, { timeout: 8000 });
    await expect(badge(page)).toHaveText('×2', { timeout: 10_000 });
    await expect(pill(page)).toHaveText(/^Next card in/, { timeout: 3000 });
    const moving = await page.evaluate(() => document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.target?.closest?.('.strip')).length);
    expect(moving).toBe(0);
    expect(await said(page, 'entrance', t0 - 100)).toEqual([]);
    expect(await said(page, 'bar', t0 - 100)).toEqual([]);
  });

  for (const size of [SMALL, PHONE, DESKTOP]) {
    test(`SCAN-116 (b), SCAN-030 / SPEC-020 AC 80 (${size.width}): with motion on the timer bar is drawn: 2 px of the accent at the strip's bottom, inside it, neither clipped nor covered, narrower at 2 s than at 0.5 s, gone at 3 s; also for a Battlefield`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page, { size });
      /** The strip as it is drawn, read pixel by pixel: how much of its bottom edge has the accent, how high. */
      const drawn = async (at: number) => {
        await until(page, at);
        const from = await pageNow(page);
        const png = (await page.screenshot({ animations: 'allow' })).toString('base64');
        const to = await pageNow(page);
        const s = await rect(page, '.strip');
        const seen = await page.evaluate(
          async ([png, s]) => {
            const img = new Image();
            img.src = `data:image/png;base64,${png}`;
            await img.decode();
            const c = document.createElement('canvas');
            [c.width, c.height] = [img.width, img.height];
            const x = c.getContext('2d')!;
            x.drawImage(img, 0, 0);
            const k = img.width / innerWidth;
            const accent = (px: number, py: number) => {
              const [r, g, b] = x.getImageData(Math.round(px * k), Math.round(py * k), 1, 1).data;
              return Math.abs(r - 20) < 12 && Math.abs(g - 184) < 12 && Math.abs(b - 166) < 12;
            };
            const along = (y: number) => {
              let n = 0;
              for (let i = 0; i < s.width; i++) if (accent(s.x + i, y)) n++;
              return n;
            };
            // Every row from 6 px above the strip's bottom edge to 4 px below it.
            const rows = Array.from({ length: 10 }, (_, i) => along(Math.round(s.y + s.height) - 6 + i));
            const widest = Math.max(...rows);
            return { width: widest, high: rows.filter((n) => n >= widest * 0.9).length, outside: rows.slice(6).some((n) => n > 0) };
          },
          [png, s] as const,
        );
        return { ...seen, share: seen.width / s.width, from, to };
      };
      for (const [card, want] of [[JINX, `${JINX_ROW} x1`], [ALTAR, 'OGN-275/298 x1']] as const) {
        if (card === ALTAR) {
          await show(page, null);
          await page.waitForTimeout(1500);
        }
        const t0 = await lock(page, card, want);
        const a = await drawn(t0 + 500);
        const b = await drawn(t0 + 2000);
        const part = (t: number) => 1 - (t - t0) / 3000;
        console.log(`AC 80 ${size.width} ${want}: ${a.width} px at ${Math.round(a.from - t0)} ms, ${b.width} px at ${Math.round(b.from - t0)} ms, ${a.high} px high`);
        for (const d of [a, b]) {
          expect([d.high, d.outside]).toEqual([2, false]);
          expect(d.share).toBeGreaterThan(part(d.to) - 0.08);
          expect(d.share).toBeLessThan(part(d.from) + 0.08);
        }
        expect(b.width).toBeLessThan(a.width * 0.75);
        expect((await drawn(t0 + 3300)).width).toBe(0);
      }
    });
  }

  for (const [size, name] of [[PHONE, 'Scan anyway'], [DESKTOP, 'Scan anyway'], [PHONE, 'Pause'], [DESKTOP, 'Pause']] as const) {
    test(`SCAN-129 (b), (c), (g), SCAN-118 (c), SCAN-132 (a), SCAN-167 (b) / SPEC-020 AC 104, AC 84 (${size.width}): "Not right?" is the app's text button and "${name}" the outlined one, in the green accent in both themes: text at 4.5:1, outline at 3:1, 44 px, a focus ring, not elevated; borders in forced colours; the same dark strip`, async ({ page }) => {
      test.setTimeout(90_000);
      // "Scan anyway" (0.8.0: for a removed card): one of two copies is taken off, so the strip stays.
      await openScan(page, { size, kept: name === 'Pause' ? [] : [{ p: JINX_ROW, n: 1 }] });
      await held(page, JINX, `${JINX_ROW} x${name === 'Pause' ? 1 : 2}`);
      if (name !== 'Pause') await takenOff(page);
      const outlined = name === 'Pause' ? extraPause(page) : anyway(page);
      await expect(outlined).toHaveText(name);
      const look = () =>
        page.evaluate((outlined) => {
          const of = (s: string) => getComputedStyle(document.querySelector(`app-scan-screen ${s}`)!);
          const button = (s: string) => {
            const c = of(s);
            return { ink: c.color, fill: c.backgroundColor, border: `${c.borderTopWidth} ${c.borderTopStyle}`, line: c.borderTopColor, shadow: c.boxShadow, radius: c.borderTopLeftRadius };
          };
          const b = (s: string) => `${of(s).borderTopWidth} ${of(s).borderTopStyle}`;
          return { strip: of('.strip').backgroundColor, scrim: of('.pill-box').backgroundColor, text: button('.not-right'), outlined: button(outlined), borders: [b('.strip'), b('.not-right'), b(outlined), b('.strip .badge')], control: getComputedStyle(document.documentElement).getPropertyValue('--radius-control').trim() };
        }, name === 'Pause' ? '.extra-pause' : '.anyway');
      await expect(notRight(page)).toHaveClass(/mat-mdc-button(?!-)\b/);
      await expect(outlined).toHaveClass(/mat-mdc-outlined-button/);
      const dark = await look();
      await page.emulateMedia({ colorScheme: 'light' });
      const light = await look();
      type Rgba = [number, number, number, number];
      const rgba = (c: string): Rgba => {
        const [r, g, b, a = 1] = c.match(/[\d.]+/g)!.map(Number);
        return [r, g, b, a];
      };
      const on = (top: string, under: Rgba): Rgba => {
        const t = rgba(top);
        return [0, 1, 2].map((i) => t[i] * t[3] + under[i] * (1 - t[3])).concat(1) as Rgba;
      };
      const lum = (c: Rgba) => {
        const [r, g, b] = c.slice(0, 3).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const contrast = (top: string, under: Rgba) => {
        const [a, b] = [lum(on(top, under)), lum(under)].sort((x, y) => y - x);
        return (a + 0.05) / (b + 0.05);
      };
      const white: Rgba = [255, 255, 255, 1]; // the worst case: white video behind
      for (const [theme, l] of [['dark', dark], ['light', light]] as const) {
        expect(l.strip).toBe(dark.strip);
        expect(l.text.border, theme).toMatch(/^0px|none$/);
        expect(l.outlined.border, theme).toBe('1px solid');
        // RJ Q34: the green accent, the same in both themes.
        expect([l.text.ink, l.outlined.ink, l.outlined.line], theme).toEqual(Array(3).fill('rgb(20, 184, 166)'));
        for (const b of [l.text, l.outlined]) {
          expect(b.fill, theme).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
          expect(b.shadow, theme).toBe('none');
          expect(b.radius, theme).toBe(l.control.endsWith('rem') ? `${parseFloat(l.control) * 16}px` : l.control);
        }
        const ratios = [contrast(l.text.ink, on(l.strip, white)), contrast(l.outlined.ink, on(l.scrim, white)), contrast(l.outlined.line, on(l.scrim, white))];
        console.log(`AC 104 ${theme} at ${size.width}: Not right? ${ratios[0].toFixed(1)}, ${name} ${ratios[1].toFixed(1)}, its outline ${ratios[2].toFixed(1)} to 1 over white video`);
        expect(ratios[0], theme).toBeGreaterThanOrEqual(4.5);
        expect(ratios[1], theme).toBeGreaterThanOrEqual(4.5);
        expect(ratios[2], theme).toBeGreaterThanOrEqual(3);
      }
      // 44 px and a ring that shows on the dark chrome (the light theme is on).
      await outlined.focus();
      for (const [key, b] of [['Tab', notRight(page)], ['Shift+Tab', outlined]] as const) {
        await page.keyboard.press(key);
        await expect(b).toBeFocused();
        const box = (await b.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(43.9);
        expect(await b.evaluate((e) => [getComputedStyle(e).outlineStyle, getComputedStyle(e).outlineWidth, getComputedStyle(e).outlineColor])).toEqual(['solid', '2px', 'rgb(255, 255, 255)']);
      }
      await page.emulateMedia({ forcedColors: 'active' });
      expect((await look()).borders).toEqual(['1px solid', '1px solid', '1px solid', '1px solid']);
    });
  }
});

test.describe('SPEC-020 0.4.0 "Not right?" (SCAN-118 to SCAN-121, SCAN-124)', () => {
  test('SCAN-118 (e), (f) / SPEC-020 AC 85 (1440): focus stays on the button as a new card takes the strip; with no card left it goes to the title; Tab order', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { size: DESKTOP });
    await held(page, JINX, `${JINX_ROW} x1`);
    await extraPause(page).focus();
    await page.keyboard.press('Tab');
    await expect(notRight(page)).toBeFocused();
    await page.evaluate(() => ((window as unknown as { __b: Element | null }).__b = document.activeElement));
    await lock(page, VIKTOR, `${VIKTOR_ROW} x1`);
    await expect(notRight(page)).toHaveAccessibleName('Not right? Viktor, Herald of the Arcane, OGN-265/298');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.activeElement === (window as unknown as { __b: Element }).__b)).toBe(true);
    // The strip's card goes while the button has the focus: a row's own Remove takes the focus along, so by None of these.
    const none = async () => {
      await page.keyboard.press('Enter');
      // The sheet sets its own focus once it is open: after the next line it would take the second Enter.
      await expect(sheet(page).locator('.opt-best')).toBeFocused();
      await sheet(page).getByRole('button', { name: 'None of these' }).focus();
      await page.keyboard.press('Enter');
      await expect(sheet(page)).toHaveCount(0);
    };
    await none();
    await expect(notRight(page)).toBeFocused();
    await expect(notRight(page)).toHaveAccessibleName('Not right? Jinx, Demolitionist, OGN-030a/298 Alt Art');
    await none();
    await expect(strip(page)).toHaveCount(0);
    await expect(screen(page).locator('#scan-title')).toBeFocused();
  });

  for (const size of [SMALL, PHONE, DESKTOP]) {
    test(`SCAN-119 / SPEC-020 AC 86, AC 89 (${size.width}): the same sheet, the card first as "Added as", its printings, then near codes; one footer button; no search, no Skip; a printing at 99 refuses`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page, { size, kept: [{ p: BASE_ROW, n: 99 }] });
      await held(page, JINX, `${JINX_ROW} x1`);
      await notRight(page).click();
      const d = sheet(page);
      await expect(d).toBeVisible();
      await expect(d).toHaveAccessibleDescription('Tap the right card, or this one to keep it.');
      const best = d.locator('.opt-best');
      await expect(best).toBeFocused();
      await expect(best).toHaveAccessibleName('Jinx, Demolitionist, OGN-030a/298 Alt Art, added');
      await expect(best).toContainText('Added as');
      await expect(d).not.toContainText('Best guess');
      const names = await d.locator('.grid .opt').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')!));
      expect(names[0]).toBe('Jinx, Demolitionist, OGN-030/298');
      const own = names.filter((n) => n.startsWith('Jinx, Demolitionist,')).length;
      expect(names.slice(0, own).every((n) => n.startsWith('Jinx, Demolitionist,'))).toBe(true);
      expect(names.length).toBeLessThanOrEqual(9);
      expect(names.length - own).toBeGreaterThan(0);
      expect(names.length - own).toBeLessThanOrEqual(5);
      await expect(d.locator('mat-dialog-actions button')).toHaveText(['None of these']);
      await expect(d.locator('input')).toHaveCount(0);
      await expect(d.getByRole('button', { name: /Skip|Remove it/ })).toHaveCount(0);
      // AC 89.
      const full = d.getByRole('button', { name: 'Jinx, Demolitionist, OGN-030/298', exact: true });
      await expect(full).toHaveAttribute('aria-disabled', 'true');
      await expect(full).toHaveAccessibleDescription(MAX);
      await full.click({ force: true });
      await expect(d.getByRole('status')).toContainText(MAX);
      await page.waitForTimeout(400);
      await expect(d).toBeVisible();
      expect(await list(page)).toBe(`${BASE_ROW} x99, ${JINX_ROW} x1`);
      expect((await camState(page)).vibrate).toEqual([80]);
    });
  }

  test('SCAN-119 (c), SCAN-124 / SPEC-020 AC 86 (390): a card locked by two filters and its name check has what the reads saw; after the next card that evidence is gone', async ({ page }) => {
    test.setTimeout(120_000);
    // Viktor's code read twice; the name reads his name too (2 of 3, then the check confirms).
    await openScan(page, { confidence: 10 });
    await held(page, { ...VIKTOR, light: true }, `${VIKTOR_ROW} x1`);
    const evidence = () =>
      page.evaluate(() => {
        const ng = (window as unknown as { ng: { getComponent(e: Element | null): Record<string, unknown> } }).ng;
        return (ng.getComponent(document.querySelector('app-scan-screen'))['evidence'] as { id: string; e: { sure: boolean; names: unknown[] } } | null) ?? null;
      });
    const first = (await evidence())!;
    expect([first.id, first.e.sure]).toEqual([VIKTOR_ROW, false]);
    expect(first.e.names.length).toBeGreaterThan(0);
    await lock(page, { ...KAISA, light: true }, `${KAISA_ROW} x1`);
    expect((await evidence())?.id).toBe(KAISA_ROW);
    expect(await page.evaluate(() => Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter((k) => /evidence|pause|strip/i.test(k)))).toEqual([]);
  });

  test('SCAN-120 (a), (b), SCAN-124 (b), SCAN-121 (d) / SPEC-020 AC 87, AC 92, AC 96 (1440): a choice swaps one copy: the total stays, one buzz, no sound, no countdown, no bar; the same card chosen changes nothing; the held card is never counted again', async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page, { size: DESKTOP, kept: [{ p: JINX_ROW, n: 1 }, { p: VIKTOR_ROW, n: 1 }] });
    await held(page, JINX, `${JINX_ROW} x2`);
    const totals = screen(page).locator('.panel-totals');
    const before = await totals.textContent();
    const cam = await camState(page);
    const t = await pageNow(page);
    await notRight(page).click();
    await pressPauseOver(page);
    await sheet(page).getByRole('button', { name: 'Jinx, Demolitionist, OGN-030/298', exact: true }).click();
    await expect(sheet(page)).toHaveCount(0);
    expect(await list(page)).toBe(`${BASE_ROW} x1, ${JINX_ROW} x1, ${VIKTOR_ROW} x1`);
    expect((await totals.textContent())!.match(/^\d+ copies/)![0]).toBe(before!.match(/^\d+ copies/)![0]);
    await expect(strip(page).locator('.strip-code')).toHaveText(BASE_ROW);
    await expect(badge(page)).toHaveText('×1');
    await expect(notRight(page)).toBeFocused();
    await page.waitForTimeout(500);
    expect((await said(page, 'live', t)).filter((v) => v !== '')).toContain('Changed to Jinx, Demolitionist, OGN-030/298. Now 1.');
    const swapped = await camState(page);
    expect(swapped.vibrate).toEqual([...cam.vibrate, 80]);
    expect(swapped.notes).toEqual(cam.notes);
    // The first option: nothing.
    await notRight(page).click();
    await pressPauseOver(page);
    await sheet(page).locator('.opt-best').click();
    await expect(sheet(page)).toHaveCount(0);
    expect((await camState(page)).vibrate).toEqual(swapped.vibrate);
    // AC 92: then Escape, then the button pause and resume: 15 s, nothing is added, only SCAN-150's checks.
    await pressPauseOver(page);
    await notRight(page).click();
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toHaveCount(0);
    await pause(page).click();
    await page.waitForTimeout(500);
    const r = await pageNow(page);
    await pause(page).click();
    await until(page, r + 15_000);
    expect(await list(page)).toBe(`${BASE_ROW} x1, ${JINX_ROW} x1, ${VIKTOR_ROW} x1`);
    await onlyChecks(page, r, r, await pageNow(page), { unread: 'half', scanAt: r }); // SCAN-158: the resume starts a full scan
    expect((await said(page, 'pill', t)).filter((v) => v.startsWith('Next card in'))).toEqual([]);
    expect(await said(page, 'bar', t)).toEqual([]);
    await expect(pill(page)).toHaveText(SAME);
    // Another card: no countdown to wait for.
    const ts = await show(page, KAISA);
    await expect.poll(async () => (await list(page)).split(', '), { timeout: 10_000 }).toContain(`${KAISA_ROW} x1`);
    expect((await rec(page)).list.find((x) => x.v.includes(KAISA_ROW))!.t - ts).toBeLessThanOrEqual(1500);
  });

  test('SCAN-120 (a) / SPEC-020 AC 87 (1440): the strip\'s only copy swapped: its line is gone; landing on a printing already on the list, the badge shows all its copies', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { size: DESKTOP, kept: [{ p: BASE_ROW, n: 3 }] });
    await held(page, JINX, `${JINX_ROW} x1`);
    await notRight(page).click();
    await pressPauseOver(page);
    await sheet(page).getByRole('button', { name: 'Jinx, Demolitionist, OGN-030/298', exact: true }).click();
    await expect.poll(() => list(page)).toBe(`${BASE_ROW} x4`);
    await expect(badge(page)).toHaveText('×4');
  });

  for (const way of ['Escape', 'backdrop', 'Back', 'swipe', 'a choice', 'None of these'] as const) {
    test(`SCAN-120 (d), (e), SCAN-121 (a), (c), (d) / SPEC-020 AC 88, AC 90 (390): "Not right?" pauses by itself: 5 s with nothing read; left by ${way}, scanning runs again at once with no countdown and no "paused" or "resumed" said`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page, { kept: [{ p: JINX_ROW, n: 1 }] });
      await lock(page, JINX, `${JINX_ROW} x2`);
      // Opened in the countdown: it is abandoned (SCAN-121 (d)).
      await page.waitForTimeout(700);
      const t = await pageNow(page);
      await notRight(page).click();
      // H-1690: the 5 s count from the press itself, not from before Playwright's click (a read of the countdown may start between).
      const pressed = await clickedAt(page);
      expect(pressed).toBeGreaterThanOrEqual(t);
      await expect(sheet(page)).toBeVisible();
      await expect(pause(page)).toHaveAttribute('aria-label', 'Resume scanning');
      await expect(pause(page).locator('app-icon path')).toHaveAttribute('d', ICON.play_arrow);
      await page.waitForTimeout(400);
      await quiet(page, pressed + 300);
      if (way === 'a choice') await sheet(page).getByRole('button', { name: 'Jinx, Demolitionist, OGN-030/298', exact: true }).click();
      else if (way === 'None of these') await sheet(page).getByRole('button', { name: way }).click();
      else await LEAVE[way](page);
      const closed = await pageNow(page);
      await expect(sheet(page)).toHaveCount(0);
      await expect(pause(page)).toHaveAttribute('aria-label', 'Pause scanning');
      await expect(notRight(page)).toBeFocused();
      const want = { 'a choice': `${BASE_ROW} x1, ${JINX_ROW} x1`, 'None of these': `${JINX_ROW} x1` }[way as string] ?? `${JINX_ROW} x2`;
      expect(await list(page)).toBe(want);
      await expect(pill(page)).toHaveText(way === 'None of these' ? REMOVED : SAME);
      await page.waitForTimeout(1500);
      expect(await list(page)).toBe(want);
      const ts = await show(page, VIKTOR);
      await expect(strip(page).locator('.strip-code')).toHaveText(VIKTOR_ROW, { timeout: 10_000 });
      const at = (await rec(page)).strip.find((x) => x.t >= ts && x.v.startsWith(VIKTOR_ROW))!.t;
      expect(at - ts).toBeLessThanOrEqual(1500);
      const between = (xs: { t: number; v: string }[]) => xs.filter((x) => x.t >= closed && x.t < at - 20 && x.v).map((x) => x.v);
      const r = await rec(page);
      expect(between(r.pill).filter((v) => v.startsWith('Next card in'))).toEqual([]);
      expect(between(r.bar)).toEqual([]);
      expect((await said(page, 'live', t)).filter((v) => /^Scanning/.test(v))).toEqual([]);
    });
  }

  for (const size of [PHONE, DESKTOP]) {
    test(`SCAN-120 (e), SCAN-117 (c), SCAN-124 (b), SCAN-060 / SPEC-020 AC 82, AC 88, AC 96 (${size.width}): "None of these" at x1: the line goes, the strip falls back, the row Remove's notice shows clear of everything; Undo brings back the one copy, the strip and nothing else`, async ({ page }) => {
      test.setTimeout(150_000);
      await openScan(page, { size });
      const guide = await rect(page, '.guide');
      const start = await pageNow(page);
      await held(page, VIKTOR, `${VIKTOR_ROW} x1`);
      await held(page, JINX, `${JINX_ROW} x1`);
      const cam = await camState(page);
      const t = await pageNow(page);
      await notRight(page).click();
      await pressPauseOver(page);
      await sheet(page).getByRole('button', { name: 'None of these' }).click();
      await expect(sheet(page)).toHaveCount(0);
      await expect(notice(page)).toBeVisible();
      const shown = await pageNow(page);
      await expect(notice(page)).toContainText('Removed Jinx, Demolitionist.');
      expect(await list(page)).toBe(`${VIKTOR_ROW} x1`);
      await expect(strip(page).locator('.strip-code')).toHaveText(VIKTOR_ROW);
      await expect(pill(page)).toHaveText(REMOVED);
      await expect(anyway(page)).toHaveText('Scan anyway'); // RJ Q32
      await page.waitForTimeout(700);
      // Where it is: below the status row, off the controls (AC 88).
      const box = (await page.locator('.mat-mdc-snackbar-surface').boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(104);
      const clear = ['.strip', '.not-right', '.pause', ...(size === PHONE ? ['.toggle'] : ['.tray'])];
      for (const sel of clear) expect(overlaps(box, await rect(page, sel)), sel).toBe(false);
      if (size === DESKTOP) {
        const stage = await rect(page, '.stage');
        expect(Math.abs(box.x + box.width / 2 - (stage.x + stage.width / 2))).toBeLessThanOrEqual(8);
      }
      expect((await said(page, 'live', t)).filter((v) => v.startsWith('Removed'))).toEqual(['Removed Jinx, Demolitionist.']);
      await expect(page.locator('mat-snack-bar-container [aria-live="assertive"], mat-snack-bar-container [aria-live="polite"]')).toHaveCount(0);
      // The card is still in view, and not added again.
      await page.waitForTimeout(4000);
      expect(await list(page)).toBe(`${VIKTOR_ROW} x1`);
      await expect(pill(page)).toHaveText(REMOVED);
      const u = await pageNow(page);
      await page.getByRole('button', { name: 'Undo' }).click();
      await expect.poll(() => list(page)).toBe(`${JINX_ROW} x1, ${VIKTOR_ROW} x1`);
      await expect(strip(page).locator('.strip-code')).toHaveText('OGN-030a/298 Alt Art');
      await expect(pill(page)).toHaveText(SAME);
      await until(page, u + 15_000);
      expect(await list(page)).toBe(`${JINX_ROW} x1, ${VIKTOR_ROW} x1`);
      expect((await said(page, 'live', u)).filter(Boolean)).toContain('Put back Jinx, Demolitionist, OGN-030a/298. Now 1.');
      expect((await said(page, 'pill', t)).filter((v) => v.startsWith('Next card in'))).toEqual([]);
      for (const k of ['bar', 'entrance'] as const) expect(await said(page, k, t)).toEqual([]);
      const after = await camState(page);
      expect([after.vibrate, after.notes]).toEqual([cam.vibrate, cam.notes]);
      expect(shown - t).toBeLessThan(5000);
      await guideStill(page, guide, start);
      // The old place: newest first, so Jinx is above Viktor again.
      await toggleList(page, true);
      await expect(screen(page).locator('.row-code')).toHaveText(['OGN-030a/298 Alt Art', VIKTOR_ROW]);
    });
  }

  test('SCAN-120 (e) / SPEC-020 AC 88 (1440): at x3: one copy goes, Undo puts one back; a second "None of these" replaces the notice; it goes by itself after 10 s; at 99 Undo stays at 99; a card scanned since keeps the strip', async ({ page }) => {
    test.setTimeout(180_000);
    await openScan(page, { size: DESKTOP, kept: [{ p: JINX_ROW, n: 98 }] });
    await lock(page, JINX, `${JINX_ROW} x99`);
    await expect(pill(page)).toHaveText('Card already scanned.', { timeout: 8000 }); // SCAN-167 (d): at 99, no 2 s
    const none = async () => {
      await notRight(page).click();
      await pressPauseOver(page);
      await sheet(page).getByRole('button', { name: 'None of these' }).click();
      await expect(sheet(page)).toHaveCount(0);
    };
    const undo = page.getByRole('button', { name: 'Undo' });
    await none();
    expect(await list(page)).toBe(`${JINX_ROW} x98`);
    await expect(strip(page).locator('.strip-code')).toHaveText('OGN-030a/298 Alt Art');
    await expect(badge(page)).toHaveText('×98');
    await noticeSettled(page);
    await undo.click();
    await expect.poll(() => list(page)).toBe(`${JINX_ROW} x99`);
    await expect(notice(page)).toHaveCount(0);
    // At the limit by then: it stays 99.
    await none();
    await row(page, JINX_ROW).locator('.more').click();
    await noticeSettled(page);
    await undo.click();
    await page.waitForTimeout(300);
    expect(await list(page)).toBe(`${JINX_ROW} x99`);
    // Twice: one notice, the second's; its Undo puts one copy back.
    await none();
    await page.waitForTimeout(500);
    await none();
    const t = await pageNow(page);
    expect(await list(page)).toBe(`${JINX_ROW} x97`);
    await page.waitForTimeout(600);
    await expect(notice(page)).toHaveCount(1);
    await until(page, t + 9000);
    await expect(notice(page)).toBeVisible();
    await expect(notice(page)).toHaveCount(0, { timeout: 3000 });
    await none();
    await lock(page, VIKTOR, `${VIKTOR_ROW} x1`);
    await undo.click();
    await expect.poll(() => list(page)).toBe(`${JINX_ROW} x97, ${VIKTOR_ROW} x1`);
    await expect(strip(page).locator('.strip-code')).toHaveText(VIKTOR_ROW);
  });

  test('SCAN-118 (d), SCAN-122, SCAN-050 / SPEC-020 AC 84, AC 92, AC 106 (390): a choice in the sheet that opens by itself, and a search pick in it: 3 s, and "Not right?" on the strip; after a swap too', async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page);
    // A name-only card: the sheet opens by itself.
    const open = async () => {
      await show(page, { code: null, name: ['Jinx', 'DEMOLITIONIST'] });
      await expect(sheet(page)).toBeVisible({ timeout: 30_000 });
      await expect(sheet(page).locator('mat-dialog-actions button')).toHaveText(['Skip', 'None of these']);
      await expect(sheet(page).locator('.opt-best')).toContainText('Best guess');
      await expect(pause(page)).toHaveAttribute('aria-label', 'Resume scanning'); // paused while it is open (RJ Q35)
    };
    await open();
    const c = await pageNow(page);
    await sheet(page).locator('.opt-best').click();
    await expect(notRight(page)).toHaveText('Not right?');
    const added = (await list(page)).split(' ')[0];
    await expect(pill(page)).toHaveText(SAME, { timeout: 8000 });
    const first = (await rec(page)).list.find((x) => x.t >= c && x.v)!.t;
    expect(Math.abs((await countdownEnd(page, c)) - first - 3000)).toBeLessThanOrEqual(200);
    expect((await said(page, 'pill', first - 30)).find((v) => v.startsWith('Next'))).toMatch(/^Next card in (3\.0|2\.9) s$/);
    // A search pick.
    await show(page, null);
    await page.waitForTimeout(1500);
    await open();
    await sheet(page).getByRole('button', { name: 'None of these' }).click();
    await sheet(page).getByRole('searchbox').fill('ogn 265');
    await sheet(page).getByRole('button', { name: /OGN-265\/298/ }).first().click();
    await expect(sheet(page)).toHaveCount(0);
    await expect(notRight(page)).toHaveAccessibleName('Not right? Viktor, Herald of the Arcane, OGN-265/298');
    // And after a swap.
    await pressPauseOver(page);
    await notRight(page).click();
    await pressPauseOver(page);
    await sheet(page).locator('.grid .opt').first().click();
    await expect(sheet(page)).toHaveCount(0);
    await expect(notRight(page)).toBeVisible();
    await expect(strip(page).locator('.strip-code')).not.toHaveText(VIKTOR_ROW);
    expect(added).toMatch(/^OGN-030/);
  });

  test('SCAN-124 (a), (c) / SPEC-020 AC 96 (390): the lock is said once; nothing in the strip is live; pause and resume are said once each', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page);
    const t = await pageNow(page);
    await held(page, JINX, `${JINX_ROW} x1`);
    await page.waitForTimeout(500);
    expect((await said(page, 'live', t)).filter((v) => v.startsWith('Added Jinx'))).toEqual(['Added Jinx, Demolitionist, OGN-030a/298. Now 1.']);
    expect(await strip(page).evaluate((s) => [s, ...s.querySelectorAll('*')].filter((e) => e.hasAttribute('aria-live') || ['status', 'alert'].includes(e.getAttribute('role') ?? '')).length)).toBe(0);
    const p = await pageNow(page);
    await pause(page).click();
    await page.waitForTimeout(400);
    await pause(page).click();
    await page.waitForTimeout(400);
    // The message, once the card is read again, is SCAN-167's own line.
    expect((await said(page, 'live', p)).filter((v) => v !== SAME)).toEqual(['Scanning paused.', 'Scanning resumed.']);
  });
});

test.describe('SPEC-020 0.4.0 "Scan anyway" and the 3 s countdown (SCAN-132, SCAN-122, SCAN-030)', () => {
  /** What happened on the list since `t`: each change once. */
  const lists = (page: Page, t: number) => said(page, 'list', t);

  test('SCAN-122, SCAN-168, SCAN-030, SCAN-123 / SPEC-020 AC 93, AC 106, AC 69 (390): the extra copy of the same card is a normal scan: x2, the triad, the buzz, the entrance, the bar from full, the bump and 3.0 s; another card shown in that countdown locks when it ends', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { extraCopy: true });
    const t0 = await held(page, JINX, `${JINX_ROW} x1`);
    expect(Math.abs((await countdownEnd(page, t0)) - t0 - 3000)).toBeLessThanOrEqual(200);
    expect((await said(page, 'pill', t0 - 30)).find((v) => v.startsWith('Next'))).toMatch(/^Next card in (3\.0|2\.9) s$/);
    expect(await said(page, 'pill', t0)).not.toContain('Next card in 0.0 s');
    expect(await said(page, 'entrance', t0 - 100)).toHaveLength(1);
    const cam = await camState(page);
    const t = await pageNow(page);
    await expect(badge(page)).toHaveText('×2', { timeout: 10_000 });
    await expect(strip(page).locator('.drain')).toHaveCount(1);
    expect(await strip(page).locator('.drain').evaluate((e) => getComputedStyle(e).animationDuration)).toBe('3s');
    expect(await said(page, 'bump', t)).toEqual(['bump']);
    const after = await camState(page);
    expect(after.notes.slice(cam.notes.length)).toEqual(TRIAD);
    expect(after.vibrate).toEqual([...cam.vibrate, 80]);
    const locked = (await rec(page)).list.find((x) => x.t >= t && x.v.endsWith('x2'))!.t;
    // Another card in that countdown: read at once, locked at its end.
    const ts = await show(page, VIKTOR);
    await expect.poll(async () => (await list(page)).split(', '), { timeout: 8000 }).toContain(`${VIKTOR_ROW} x1`);
    expect((await readerCalls(page, ts)).starts[0] - ts).toBeLessThanOrEqual(500);
    expect(Math.abs((await rec(page)).list.find((x) => x.v.includes(VIKTOR_ROW))!.t - locked - 3000)).toBeLessThanOrEqual(300);
    expect((await said(page, 'pill', locked - 30)).find((v) => v.startsWith('Next'))).toMatch(/^Next card in (3\.0|2\.9) s$/);
    expect((await rec(page)).entrance.filter((x) => x.v && x.t >= t && x.t < ts)).toHaveLength(1);
    expect(await list(page)).toBe(`${JINX_ROW} x2, ${VIKTOR_ROW} x1`);
  });

  test('SCAN-132 (b), (c) / SPEC-020 AC 114 (390): a skipped card, a swap the picture check misses, then "Scan anyway": the new card is a normal scan at x1 and the old card keeps its count', async ({ page }) => {
    test.setTimeout(120_000);
    await freezable(page);
    // The list has one; the picker for the next copy (Kai'Sa's name under its code) is skipped.
    await openScan(page, { confidence: 75, kept: [{ p: JINX_ROW, n: 1 }] });
    await show(page, { code: JINX.code, name: KAISA.name });
    await expect(sheet(page)).toBeVisible({ timeout: 30_000 });
    await sheet(page).getByRole('button', { name: 'Skip' }).click();
    await expect(pill(page)).toHaveText(SKIPPED, { timeout: 8000 });
    await freeze(page, true);
    await page.waitForTimeout(500);
    // The press comes before a text check has found the new card (SCAN-151 would add it by itself): their answers wait.
    await holdReads(page);
    await show(page, VIKTOR);
    await page.waitForTimeout(1500);
    expect(await list(page)).toBe(`${JINX_ROW} x1`);
    await expect(pill(page)).toHaveText(SKIPPED);
    const cam = await camState(page);
    const t = await pageNow(page);
    await anyway(page).click();
    await releaseReader(page);
    await expect.poll(() => list(page), { timeout: 10_000 }).toBe(`${JINX_ROW} x1, ${VIKTOR_ROW} x1`);
    await expect(strip(page).locator('.strip-code')).toHaveText(VIKTOR_ROW);
    await expect(badge(page)).toHaveText('×1');
    await page.waitForTimeout(200);
    const after = await camState(page);
    expect(after.notes.slice(cam.notes.length)).toEqual(TRIAD);
    expect(after.vibrate).toEqual([...cam.vibrate, 80]);
    expect(await said(page, 'entrance', t)).toHaveLength(1);
    const locked = (await rec(page)).list.find((x) => x.v.includes(VIKTOR_ROW))!.t;
    await expect(pill(page)).toHaveText(SAME, { timeout: 8000 });
    expect(Math.abs((await countdownEnd(page, locked)) - locked - 3000)).toBeLessThanOrEqual(200);
    expect(await list(page)).toBe(`${JINX_ROW} x1, ${VIKTOR_ROW} x1`);
  });

  test('SCAN-150, SCAN-151 / SPEC-020 AC 151 (390): a swap the picture check misses, with no press: the new card is found by its text and added by itself', async ({ page }) => {
    test.setTimeout(90_000);
    await freezable(page);
    await openScan(page);
    await held(page, JINX, `${JINX_ROW} x1`);
    await freeze(page, true);
    await page.waitForTimeout(500);
    const s = await show(page, VIKTOR);
    await expect.poll(() => list(page), { timeout: 10_000 }).toBe(`${JINX_ROW} x1, ${VIKTOR_ROW} x1`);
    expect((await rec(page)).list.find((x) => x.v.includes(VIKTOR_ROW))!.t - s).toBeLessThanOrEqual(2500);
    await page.waitForTimeout(5000);
    expect(await list(page)).toBe(`${JINX_ROW} x1, ${VIKTOR_ROW} x1`);
    await expect(sheet(page)).toHaveCount(0);
  });

  test('SCAN-132 (c), (d) / SPEC-020 AC 115 (390): a removed card is not added by itself for 15 s; a press adds it x1 exactly once, and it is an ordinary added card for 15 s more', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page);
    await held(page, JINX, `${JINX_ROW} x1`);
    await takenOff(page);
    await page.waitForTimeout(15_000);
    expect(await list(page)).toBe('');
    await expect(pill(page)).toHaveText(REMOVED);
    const t = await pageNow(page);
    await anyway(page).click();
    await expect.poll(() => list(page), { timeout: 10_000 }).toBe(`${JINX_ROW} x1`);
    // The lock's own moment, not the poll's: SCAN-158's windows count from it.
    await page.waitForTimeout(30);
    const locked = (await rec(page)).list.find((x) => x.t >= t && x.v.includes(`${JINX_ROW} x1`))!.t;
    await until(page, locked + 15_000);
    expect(await lists(page, t)).toEqual([`${JINX_ROW} x1`]);
    await onlyChecks(page, locked, locked + 1000, locked + 15_000, { unread: 'half' });
    await expect(pill(page)).toHaveText(SAME);
    await expect(extraPause(page)).toBeVisible();
    await expect(anyway(page)).toHaveCount(0);
  });

  test('SCAN-132 (b), (d) / SPEC-020 AC 94, AC 116 (390): a double tap scans once: the message and the button go at the first press', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page);
    await held(page, JINX, `${JINX_ROW} x1`);
    await takenOff(page);
    const at = (await anyway(page).boundingBox())!;
    const t = await pageNow(page);
    await page.mouse.dblclick(at.x + 20, at.y + 20);
    expect((await said(page, 'pill', t))[0]).not.toBe(REMOVED);
    await page.waitForTimeout(250);
    await page.mouse.click(at.x + 20, at.y + 20); // a slower second tap, within 0.5 s
    await page.waitForTimeout(12_000);
    expect(await list(page)).toBe(`${JINX_ROW} x1`);
    await takenOff(page);
    // Two presses in the same task, before the page is drawn again.
    await anyway(page).evaluate((b) => {
      (b as HTMLElement).click();
      (b as HTMLElement).click();
    });
    await page.waitForTimeout(8000);
    expect(await list(page)).toBe(`${JINX_ROW} x1`);
  });

  test('SCAN-132 (b), (d) / SPEC-020 AC 116 (390): a press with no card, then an unreadable one, adds nothing; the normal search words show', async ({ page }) => {
    test.setTimeout(120_000);
    await freezable(page);
    await openScan(page);
    await held(page, JINX, `${JINX_ROW} x1`);
    await takenOff(page);
    const cam = await camState(page);
    // H-1712: the card taken away ends the hold (the picture check, or a light check that misses it), and with it "Scan anyway";
    // the press raced that. Here neither can see the empty box before the press: the picture check keeps its picture and the
    // reader's answers wait; both go on at the press, which drops them (SCAN-132 (b)).
    await freeze(page, true);
    await expect.poll(() => page.evaluate(() => (window as unknown as { __frozen?: boolean }).__frozen)).toBe(true);
    await holdReads(page);
    const gone = await show(page, null);
    // The video shows the empty box: the gate has grabbed frames since.
    await expect.poll(async () => (await scanCounts(page, gone + 100)).grabs).toBeGreaterThanOrEqual(3);
    await expect(pill(page)).toHaveText(REMOVED);
    const t = await pageNow(page);
    await anyway(page).click({ timeout: 1500 });
    await releaseReader(page);
    await freeze(page, false);
    await page.waitForTimeout(6000);
    await show(page, FOX);
    await page.waitForTimeout(6000);
    expect(await list(page)).toBe('');
    const pills = (await said(page, 'pill', t + 50)).filter((v) => v !== REMOVED);
    expect(pills.length).toBeGreaterThan(0);
    for (const v of pills) expect(v).toMatch(/^(Looking for a card|Hold the card steady|Reading…)$/);
    expect((await said(page, 'pill', t + 300))).not.toContain(REMOVED);
    const after = await camState(page);
    expect([after.notes.length, after.vibrate.length]).toEqual([cam.notes.length, cam.vibrate.length]);
  });

  test('SCAN-132 (a), (e), SCAN-126 (f) / SPEC-020 AC 117, AC 94, AC 84 (390): not in the warm-up, the countdown, a pause or with "Card already scanned."; after a Skip and after None of these it is; focus goes to the title; no old words', async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page, { confidence: 75 });
    const t0 = await held(page, JINX, `${JINX_ROW} x1`);
    expect(await page.evaluate(() => (window as unknown as { __rec: Rec }).__rec.pill.map((x) => x.v))).toContain('Looking for a card');
    // 0.8.0: the same card's message has Pause. None of these: the button comes with "Removed. Show the next card.".
    await expect(extraPause(page)).toBeVisible();
    await expect(anyway(page)).toHaveCount(0);
    await takenOff(page);
    await expect(anyway(page)).toHaveText('Scan anyway');
    await expect(anyway(page)).toHaveAccessibleName('Scan anyway');
    expect((await anyway(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await pause(page).click();
    await expect(anyway(page)).toHaveCount(0);
    await expect(pill(page)).toHaveText(PAUSED);
    await pause(page).click();
    await expect(anyway(page)).toBeVisible();
    // Focus: to the title when the button goes; and in the countdown there is no button.
    await anyway(page).focus();
    await page.keyboard.press('Enter');
    await expect(anyway(page)).toHaveCount(0);
    await expect(screen(page).locator('#scan-title')).toBeFocused();
    await expect(pill(page)).toHaveText(/^Next card in/, { timeout: 10_000 });
    await expect(anyway(page)).toHaveCount(0);
    expect(await list(page)).toBe(`${JINX_ROW} x1`);
    await expect(notRight(page)).toBeVisible(); // AC 84: also for a card a "Scan anyway" scan added
    await expect(pill(page)).toHaveText(SAME, { timeout: 8000 });
    await expect(anyway(page)).toHaveCount(0);
    // A Skip: after its countdown; a press asks about that card again.
    await show(page, MIXED);
    await expect(sheet(page)).toBeVisible({ timeout: 30_000 });
    await sheet(page).getByRole('button', { name: 'Skip' }).click();
    await expect(pill(page)).toHaveText(/^Next card in/);
    await expect(anyway(page)).toHaveCount(0);
    await expect(pill(page)).toHaveText(SKIPPED, { timeout: 8000 });
    await expect(anyway(page)).toHaveText('Scan anyway');
    await anyway(page).click();
    await expect(sheet(page)).toBeVisible({ timeout: 30_000 });
    expect((await said(page, 'pill', t0 - 5000)).join(' | ')).not.toMatch(/Added, now|Add another|Added\. Next/);
    await expect(page.getByText('Add another')).toHaveCount(0);
  });

  test('SCAN-132 (b), (g) / SPEC-020 AC 118 (390): reads in flight at the press count for nothing; another card locks on one read right after it', async ({ page }) => {
    test.setTimeout(120_000);
    await freezable(page);
    await openScan(page, { confidence: 75 });
    await held(page, JINX, `${JINX_ROW} x1`);
    // H-1757: a sure code read of the full scan is on its way at the press (a light check never adds a card late, SCAN-112 (h)). The
    // box is empty by then, unseen by the picture check, so a read started after the press finds nothing.
    await takenOff(page, () => holdFullRead(page, JINX_READ));
    await fullReadHeld(page);
    await swapUnseen(page, null);
    await pressThenLetFullRead(page);
    await releaseReader(page);
    await freeze(page, false);
    await page.waitForTimeout(4000);
    expect(await list(page)).toBe('');
    // One read of another card right after a press (no second read, no name) is enough.
    await held(page, JINX, `${JINX_ROW} x1`);
    await takenOff(page, () => holdFullRead(page, JINX_READ));
    await fullReadHeld(page);
    // The other card comes in just before the press; the button still shows, as the picture check gets an unchanged picture
    // and the text checks' answers wait (SCAN-154 takes it away at once else). The press with the first card still in the box
    // would scan that one, which is its job.
    await swapUnseen(page, KAISA);
    const t = await pressThenLetFullRead(page);
    await releaseReader(page);
    await expect.poll(async () => (await list(page)).split(', '), { timeout: 30_000 }).toContain(`${KAISA_ROW} x1`);
    expect(await list(page)).toBe(`${KAISA_ROW} x1`);
    const at = (await rec(page)).list.find((x) => x.t >= t && x.v.includes(KAISA_ROW))!.t;
    console.log(`AC 118: the other card locked ${Math.round(at - t)} ms after the press`);
  });
});

test.describe('SPEC-020 0.4.0 the pause button (SCAN-125 to SCAN-127)', () => {
  test('SCAN-125 (a), (b), (d) / SPEC-020 AC 97 (390): its name, icon, place and style; not in the warm-up or an error; keyboard', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page);
    const b = pause(page);
    await expect(b).toHaveAccessibleName('Pause scanning');
    await expect(b.locator('app-icon path')).toHaveAttribute('d', ICON.pause);
    expect(await b.getAttribute('aria-pressed')).toBeNull();
    const size = (await b.boundingBox())!;
    expect([size.width, size.height]).toEqual([48, 48]);
    const fill = () => b.evaluate((e) => getComputedStyle(e).backgroundColor);
    const off = await fill();
    await b.hover();
    await expect(page.locator('.mat-mdc-tooltip', { hasText: 'Pause scanning' })).toBeVisible();
    await page.mouse.move(5, 300);
    await screen(page).locator('.chime').focus();
    await page.keyboard.press('Tab');
    await expect(b).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(b).toHaveAccessibleName('Resume scanning');
    await expect(b.locator('app-icon path')).toHaveAttribute('d', ICON.play_arrow);
    expect(await b.getAttribute('aria-pressed')).toBeNull();
    await page.waitForTimeout(400);
    expect(await fill()).not.toBe(off);
    await page.keyboard.press('Space');
    await expect(b).toHaveAccessibleName('Pause scanning');
    await screen(page).locator('#scan-title').focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('k');
    await expect(b).toHaveAccessibleName('Pause scanning');
    // An error, then the warm-up again: no pause button (and the strip waits too).
    await b.focus();
    await page.evaluate(() => {
      const v = document.querySelector('app-scan-screen video') as HTMLVideoElement;
      (v.srcObject as MediaStream).getVideoTracks()[0].dispatchEvent(new Event('ended'));
    });
    await expect(screen(page).locator('.error-message')).toBeVisible();
    await expect(b).toHaveCount(0);
    await screen(page).getByRole('button', { name: 'Try again' }).click();
    await ready(page);
    await expect(b).toHaveCount(1);
  });

  for (const size of [SMALL, { width: 360, height: 740 }, PHONE, DESKTOP]) {
    test(`SCAN-125 (c), SCAN-095 / SPEC-020 AC 98 (${size.width}): Close, torch, camera, chime and pause fit; without torch and camera the others keep their place`, async ({ browser }) => {
      test.setTimeout(120_000);
      const measure = async (many: boolean) => {
        const context = await browser.newContext({ viewport: size });
        const page = await context.newPage();
        const device = (deviceId: string, label: string) => ({ deviceId, kind: 'videoinput', label, groupId: 'g' });
        await openScan(page, {
          size,
          cam: many ? { label: 'camera 0, facing back', devices: [device('c0', 'camera 0, facing back'), device('c2', 'camera 2, facing back')], caps: { torch: true, focusMode: ['continuous', 'single-shot'] } } : { caps: { focusMode: ['continuous'] } },
        });
        const boxes: Record<string, Box> = {};
        for (const k of many ? ['close', 'torch', 'camera', 'chime', 'pause'] : ['close', 'chime', 'pause']) boxes[k] = await rect(page, `.bar .${k}`);
        const title = await screen(page).locator('#scan-title').evaluate((e) => ({ box: e.getBoundingClientRect().toJSON() as Box, full: e.scrollWidth, text: e.textContent }));
        const stage = await rect(page, '.stage');
        await context.close();
        return { boxes, title, stage };
      };
      const all = await measure(true);
      const want = size.width <= 360 ? 44 : 48;
      const list = Object.entries(all.boxes);
      console.log(`top bar at ${size.width}: ${list.map(([k, b]) => `${k} ${b.x.toFixed(0)}-${(b.x + b.width).toFixed(0)}`).join(', ')}; title ${all.title.box.width.toFixed(0)} of ${all.title.full} px`);
      for (const [k, b] of list) {
        expect(b.width, k).toBeCloseTo(want, 0);
        expect(b.height, k).toBeCloseTo(want, 0);
        expect(b.x, k).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width, k).toBeLessThanOrEqual(all.stage.x + all.stage.width);
        for (const [m, c] of list) if (m !== k) expect(overlaps(b, c), `${k} over ${m}`).toBe(false);
        expect(all.title.box.width > 0 && overlaps(b, all.title.box), `${k} over the title`).toBe(false);
      }
      expect(all.title.text).toBe('Scan cards');
      const few = await measure(false);
      for (const k of ['close', 'chime', 'pause']) expect(few.boxes[k], k).toEqual(all.boxes[k]);
    });
  }

  test('SCAN-126 (a) to (e) / SPEC-020 AC 99 (390): a held decision, a read in flight and all reads stop; the pill, the colour, the light and the video', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { cam: { caps: { torch: true, focusMode: ['continuous'] } } });
    await screen(page).getByRole('button', { name: 'Torch' }).click();
    const t0 = await lock(page, JINX, `${JINX_ROW} x1`);
    await until(page, t0 + 700);
    await show(page, VIKTOR);
    // Viktor is read and decided, and waits for the countdown.
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { ng: { getComponent(e: Element | null): { decider: { isPending: boolean } } } }).ng.getComponent(document.querySelector('app-scan-screen'))['decider'].isPending), { timeout: 2000, intervals: [30] })
      .toBe(true);
    const p = await pageNow(page);
    await pause(page).click();
    await expect(pill(page)).toHaveText(PAUSED);
    await expect(strip(page).locator('.drain')).toHaveCount(0);
    await expect(screen(page).locator('.guide--locked')).toHaveCount(0);
    const played = () => page.evaluate(() => (document.querySelector('app-scan-screen video') as HTMLVideoElement).currentTime);
    const from = await played();
    await quiet(page, p + 200);
    expect(await played()).toBeGreaterThan(from);
    await expect(screen(page).locator('.torch')).toHaveAttribute('aria-pressed', 'true');
    expect(await list(page)).toBe(`${JINX_ROW} x1`);
    expect((await said(page, 'strip', p)).filter((v) => v.includes(VIKTOR_ROW))).toEqual([]);
    const cam = await camState(page);
    expect(cam.vibrate).toEqual([80]);
    expect(cam.notes).toEqual(TRIAD);
    expect((await said(page, 'live', p)).filter((v) => v === 'Scanning paused.')).toHaveLength(1);
  });

  test('SCAN-126 (a), SCAN-127 (b), SCAN-113 / SPEC-020 AC 99, AC 101 (390): a read in flight at the press adds nothing, then or after the resume; with no card held the resume reads at once', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page);
    await page.evaluate(() => ((window as unknown as { __reader: { hold: string } }).__reader.hold = 'all'));
    await show(page, JINX);
    await expect.poll(async () => (await readerState(page)).held, { timeout: 8000, intervals: [20] }).toBe(2);
    await pause(page).click();
    await releaseReader(page);
    await page.waitForTimeout(1500);
    expect(await list(page)).toBe('');
    await show(page, FOX);
    await page.waitForTimeout(300);
    const r = await pageNow(page);
    await pause(page).click();
    await page.waitForTimeout(1500);
    const calls = await readerCalls(page, r);
    expect(calls.starts[0] - r).toBeLessThanOrEqual(500);
    expect(calls.workers.length).toBe(2);
    expect(await list(page)).toBe('');
    // The unreadable card leaves first: its name read, long due, would else read the next card by name (SCAN-024).
    await show(page, null);
    await page.waitForTimeout(1500);
    await lock(page, VIKTOR, `${VIKTOR_ROW} x1`);
  });

  test('SCAN-126 (f), (g), SCAN-127 (d) / SPEC-020 AC 100, AC 102 (390): paused, everything else works and the pause stays: the list, "Not right?", the camera menu, the page hidden, the review; closed and opened it plays', async ({ page }) => {
    test.setTimeout(180_000);
    const device = (deviceId: string, label: string) => ({ deviceId, kind: 'videoinput', label, groupId: 'g' });
    await openScan(page, { cam: { label: 'camera 0, facing back', devices: [device('c0', 'camera 0, facing back'), device('c2', 'camera 2, facing back')] } });
    await held(page, VIKTOR, `${VIKTOR_ROW} x1`);
    await held(page, JINX, `${JINX_ROW} x1`);
    const t = await pageNow(page);
    await pause(page).click();
    const still = async (what: string) => {
      await expect(pause(page), what).toHaveAttribute('aria-label', 'Resume scanning');
      await expect(pill(page), what).toHaveText(PAUSED);
    };
    // The rows.
    await toggleList(page, true);
    await row(page, JINX_ROW).locator('.more').click();
    await toggleList(page, false);
    await expect(badge(page)).toHaveText('×2');
    await toggleList(page, true);
    await row(page, JINX_ROW).locator('.fewer').click();
    await row(page, JINX_ROW).locator('.row-change').click();
    const change = page.getByRole('dialog', { name: 'Change printing' });
    await change.getByRole('button', { name: /OGN-030\/298/ }).first().click();
    await expect(change).toHaveCount(0);
    await toggleList(page, false);
    await expect(strip(page).locator('.strip-code')).toHaveText(BASE_ROW);
    await still('rows');
    // "Not right?": a swap, then None of these.
    await notRight(page).click();
    await pressPauseOver(page);
    await sheet(page).getByRole('button', { name: 'Jinx, Demolitionist, OGN-030a/298 Alt Art', exact: true }).click();
    await expect(strip(page).locator('.strip-code')).toHaveText('OGN-030a/298 Alt Art');
    await still('a swap');
    await pressPauseOver(page);
    await notRight(page).click();
    await pressPauseOver(page);
    await sheet(page).getByRole('button', { name: 'None of these' }).click();
    await expect(strip(page).locator('.strip-code')).toHaveText(VIKTOR_ROW);
    await still('None of these');
    // The camera menu, closed and with a pick (a restart through the warm-up).
    await screen(page).locator('.camera').click();
    await expect(page.getByRole('menuitemradio').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitemradio')).toHaveCount(0);
    await still('the camera menu');
    await screen(page).locator('.camera').click();
    await page.getByRole('menuitemradio').nth(1).click();
    await expect.poll(async () => (await camState(page)).constraints.length, { timeout: 10_000 }).toBeGreaterThan(1);
    await expect(pill(page)).toHaveText(PAUSED, { timeout: 30_000 });
    await still('another camera');
    await expect(strip(page).locator('.strip-code')).toHaveText(VIKTOR_ROW);
    // The page hidden and shown.
    await hidePage(page, true);
    await page.waitForTimeout(300);
    await hidePage(page, false);
    await expect(pill(page)).toHaveText(PAUSED, { timeout: 30_000 });
    // The review and Back.
    await screen(page).getByRole('button', { name: /^Add \d+ cop/ }).click();
    const review = page.getByRole('dialog', { name: 'Add to your collection' });
    await review.getByRole('button', { name: 'Back' }).click();
    await expect(review).toHaveCount(0);
    await expect(pill(page)).toHaveText(PAUSED, { timeout: 30_000 });
    await still('the review');
    // 5 minutes later (the page's clock moved on).
    await page.evaluate(() => {
      const now = performance.now.bind(performance);
      performance.now = () => now() + 300_000;
    });
    await page.waitForTimeout(1500);
    await still('5 minutes');
    expect((await readerCalls(page, t + 300, t + 200_000)).starts).toEqual([]);
    expect((await said(page, 'pill', t)).filter((v) => v.startsWith('Next card in'))).toEqual([]);
    expect(await page.evaluate(() => Object.entries({ ...localStorage, ...sessionStorage }).filter(([k, v]) => /paus/i.test(k) || /"paus/i.test(String(v))).map(([k]) => k))).toEqual([]);
    await screen(page).getByRole('button', { name: 'Close' }).click();
    await pressPauseOver(page);
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard' }).click();
    await expect(screen(page)).toHaveCount(0);
    await show(page, null);
    await enter(page);
    await expect(pause(page)).toHaveAccessibleName('Pause scanning');
  });

  test('SCAN-127 (a) to (c) / SPEC-020 AC 101, AC 92 (390): 10 s paused with the card in view, then resumed: no countdown, no read adds a copy in 15 s; with the 2 s running, x1 until the message has shown for a new 2 s after a resume, then x2; another card locks at once', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page);
    const t0 = await lock(page, JINX, `${JINX_ROW} x1`);
    await until(page, t0 + 800);
    await pause(page).click();
    await page.waitForTimeout(10_000);
    const r = await pageNow(page);
    await pause(page).click();
    await expect(pill(page)).toHaveText(SAME);
    await expect(extraPause(page)).toBeVisible();
    await until(page, r + 15_000);
    expect(await list(page)).toBe(`${JINX_ROW} x1`);
    await onlyChecks(page, r, r, await pageNow(page), { unread: 'half', scanAt: r }); // SCAN-158: the resume starts a full scan
    expect((await said(page, 'pill', r)).filter((v) => v.startsWith('Next card in'))).toEqual([]);
    expect(await said(page, 'bar', r)).toEqual([]);
    // The real 2 s, from the message after a resume (0.8.0).
    await pause(page).click();
    await setExtraCopy(page, 2000);
    const r2 = await pageNow(page);
    await pause(page).click();
    await expect.poll(() => list(page), { timeout: 10_000, intervals: [30] }).toBe(`${JINX_ROW} x2`);
    await setExtraCopy(page, NEVER);
    const seen = await rec(page);
    const copy = seen.list.find((x) => x.t >= r2 && x.v === `${JINX_ROW} x2`)!.t;
    const message = seen.pill.find((x) => x.t >= r2 && x.v === SAME)!.t;
    expect(copy - message).toBeGreaterThanOrEqual(1900);
    expect(copy - message).toBeLessThanOrEqual(2700);
    expect(seen.pill.filter((x) => x.t >= r2 && x.t < copy - 50 && x.v.startsWith('Next card in'))).toEqual([]);
    // Another card after a resume.
    await pause(page).click();
    await pause(page).click();
    await expect(pill(page)).toHaveText(SAME);
    const ts = await show(page, VIKTOR);
    await expect.poll(async () => (await list(page)).split(', '), { timeout: 10_000 }).toContain(`${VIKTOR_ROW} x1`);
    expect((await readerCalls(page, ts)).starts[0] - ts).toBeLessThanOrEqual(500);
    expect((await rec(page)).list.find((x) => x.v.includes(VIKTOR_ROW))!.t - ts).toBeLessThanOrEqual(1500);
  });

  test('SCAN-121 (b), (e) / SPEC-020 AC 91 (390): "Not right?" over a button pause leaves it paused; the page hidden, or the camera restarted, under the sheet: nothing is read until it closes', async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page);
    await held(page, JINX, `${JINX_ROW} x1`);
    await pause(page).click();
    const p = await pageNow(page);
    await notRight(page).click();
    await expect(sheet(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toHaveCount(0);
    await expect(pause(page)).toHaveAccessibleName('Resume scanning');
    await expect(pill(page)).toHaveText(PAUSED);
    await quiet(page, p + 200, 4000);
    await pause(page).click();
    await expect(pill(page)).toHaveText(SAME);
    // Hidden under the sheet.
    await notRight(page).click();
    await expect(sheet(page)).toBeVisible();
    const h = await pageNow(page);
    await hidePage(page, true);
    await page.waitForTimeout(500);
    await hidePage(page, false);
    await quiet(page, h + 200, 4000);
    await expect(sheet(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toHaveCount(0);
    await expect(pause(page)).toHaveAttribute('aria-label', 'Pause scanning', { timeout: 30_000 });
    // The camera ends under it; Try again is pressed by script (the sheet covers it).
    await notRight(page).click();
    await expect(sheet(page)).toBeVisible();
    const e = await pageNow(page);
    await page.evaluate(() => {
      const v = document.querySelector('app-scan-screen video') as HTMLVideoElement;
      (v.srcObject as MediaStream).getVideoTracks()[0].dispatchEvent(new Event('ended'));
    });
    await expect(screen(page).locator('.error-message')).toHaveCount(1);
    expect(await sheet(page).evaluate((d) => d.contains(document.activeElement))).toBe(true);
    await screen(page).locator('.try-again').evaluate((b) => (b as HTMLElement).click());
    await expect(pause(page)).toHaveAttribute('aria-label', 'Resume scanning', { timeout: 30_000 });
    await page.waitForTimeout(2500);
    expect((await readerCalls(page, e + 300)).starts).toEqual([]);
    await expect(sheet(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toHaveCount(0);
    await expect(pause(page)).toHaveAttribute('aria-label', 'Pause scanning');
    await expect(notRight(page)).toBeFocused();
    await show(page, VIKTOR);
    await expect.poll(async () => (await list(page)).split(', '), { timeout: 10_000 }).toContain(`${VIKTOR_ROW} x1`);
    expect(await list(page)).toBe(`${JINX_ROW} x1, ${VIKTOR_ROW} x1`);
  });
});

test.describe('SPEC-020 0.4.0 the pickers that open by themselves (SCAN-111, SCAN-112, RJ Q35, H-1571)', () => {
  const KINDS: { what: string; card: FakeCard; confidence: number; reason: RegExp; unread: 'half' | 'all' }[] = [
    { what: 'a confident lock with another name (RJ Q25)', card: MIXED, confidence: 75, reason: /^The name didn't match/, unread: 'half' },
    { what: 'confirm, a 2-of-3 lock', card: { ...MIXED, light: true }, confidence: 10, reason: /^The name didn't match/, unread: 'half' },
    { what: 'name only', card: { code: null, name: ['Herald of the Arcane'] }, confidence: 75, reason: /^Read by name only/, unread: 'half' },
    { what: 'partial code', card: { code: 'SFD • 203/2' }, confidence: 75, reason: /^Only part of the code/, unread: 'all' },
  ];
  /** The picker open for `k`, scanning paused: the pill, the button, no reader call, nothing said about it. */
  const opened = async (page: Page, k: (typeof KINDS)[number]) => {
    await openScanFor(page, k);
    const t = await show(page, k.card);
    await expect(sheet(page)).toBeVisible({ timeout: 30_000 });
    await expect(sheet(page)).toHaveAccessibleDescription(k.reason);
    await expect(pill(page)).toHaveText(PAUSED);
    await expect(pause(page)).toHaveAttribute('aria-label', 'Resume scanning');
    await expect(pause(page).locator('app-icon path')).toHaveAttribute('d', ICON.play_arrow);
    await expect(anyway(page)).toHaveCount(0);
    return t;
  };
  let size: typeof PHONE = PHONE;
  const openScanFor = (page: Page, k: (typeof KINDS)[number]) => openScan(page, { confidence: k.confidence, size });
  /** The best guess is chosen; when its line (or its 3 s) began. */
  const choose = async (page: Page) => {
    const c = await page.evaluate(() => {
      (document.querySelector('app-scan-picker .opt-best') as HTMLElement).click();
      return performance.now();
    });
    await expect(sheet(page)).toHaveCount(0);
    await expect(pill(page)).toHaveText(/^Next card in/);
    await expect(pause(page)).toHaveAttribute('aria-label', 'Pause scanning');
    return (await rec(page)).pill.find((x) => x.t >= c && x.v.startsWith('Next card in'))!.t;
  };

  for (const k of KINDS) {
    for (const s of [PHONE, DESKTOP]) {
      test(`SCAN-121 (f), (f1), (f2), SCAN-111, SCAN-112 (a), (c), SCAN-053, SCAN-126 / SPEC-020 AC 119, AC 120, AC 121 (${s.width}), ${k.what}: scanning is paused while the picker is open; a card swapped in meanwhile is added as the 3 s end, after the best guess is chosen`, async ({ page }) => {
        test.setTimeout(120_000);
        size = s;
        const t = await opened(page, k);
        await page.waitForTimeout(400);
        const o = await pageNow(page);
        await show(page, { ...KAISA, light: k.card.light });
        await quiet(page, o);
        await expect(pill(page)).toHaveText(PAUSED);
        const from = await choose(page);
        const guess = await list(page);
        expect(guess).toMatch(/^\S+ x1$/);
        await expect.poll(async () => (await list(page)).split(', '), { timeout: 10_000 }).toContain(`${KAISA_ROW} x1`);
        const at = (await rec(page)).list.find((x) => x.t >= from && x.v.includes(KAISA_ROW))!.t - from;
        console.log(`H-1571 ${s.width} ${k.what}: the swapped card came ${Math.round(at)} ms after the choice`);
        expect(at).toBeGreaterThanOrEqual(2900);
        expect(at).toBeLessThanOrEqual(4000);
        expect((await list(page)).split(', ').sort()).toEqual([guess, `${KAISA_ROW} x1`].sort());
        expect((await said(page, 'live', t)).filter((v) => /paused|resumed/.test(v))).toEqual([]);
        // Nothing said "already scanned" of a card that was not.
        expect((await said(page, 'pill', from)).slice(0, (await said(page, 'pill', from)).findIndex((v) => !v.startsWith('Next')))).not.toContain(SAME);
      });
    }

    test(`SCAN-121 (f2), SCAN-110, SCAN-028 / SPEC-020 AC 92, AC 113, AC 120, AC 121 (390), ${k.what}: the card still in the box after the best guess is chosen is held: only SCAN-150's checks, not added again for 15 s`, async ({ page }) => {
      test.setTimeout(120_000);
      size = PHONE;
      await opened(page, k);
      const from = await choose(page);
      const guess = await list(page);
      await until(page, from + 18_000);
      expect(await list(page)).toBe(guess);
      // Only its own name holds it after zero and shows the notice (SCAN-153, SCAN-154); the partial code's card has none.
      await onlyChecks(page, from, from + 100, from + 18_000, { unread: k.unread });
      await expect(pill(page)).toHaveText(k.unread === 'all' ? 'Looking for a card' : SAME);
      await expect(sheet(page)).toHaveCount(0);
    });
  }

  const ways = ['Skip', 'Escape', 'backdrop', 'Back', 'swipe'] as const;
  ways.forEach((way, i) => {
    const k = KINDS[i % KINDS.length];
    test(`SCAN-121 (f), (f1), SCAN-127 / SPEC-020 AC 119 (390), ${k.what}, left by ${way}: scanning runs again after the 3 s; nothing "paused" or "resumed" is said; the guess is not on the list`, async ({ page }) => {
      test.setTimeout(120_000);
      size = PHONE;
      const t = await opened(page, k);
      await page.waitForTimeout(400);
      if (way === 'Skip') await sheet(page).getByRole('button', { name: way }).click();
      else await LEAVE[way](page);
      await expect(sheet(page)).toHaveCount(0);
      await expect(pause(page)).toHaveAttribute('aria-label', 'Pause scanning');
      await expect(pill(page)).toHaveText(/^Next card in/);
      expect(await list(page)).toBe('');
      await show(page, null);
      await page.waitForTimeout(1500);
      await lock(page, { ...KAISA, light: k.card.light }, `${KAISA_ROW} x1`);
      expect((await said(page, 'live', t)).filter((v) => /paused|resumed/.test(v))).toEqual([]);
    });
  });

  for (const way of ['the best guess', 'Skip'] as const) {
    test(`SCAN-121 (b), (f) / SPEC-020 AC 119 (390): the user's own pause is on under the picker: left by ${way} it is still paused, with no countdown; the resume scans the card swapped in`, async ({ page }) => {
      test.setTimeout(120_000);
      size = PHONE;
      await opened(page, KINDS[0]);
      // The sheet covers the button, so it is pressed by script.
      await page.evaluate(() => (document.querySelector('app-scan-screen .pause') as HTMLElement).click());
      await expect(pause(page)).toHaveAttribute('aria-label', 'Resume scanning');
      const t = await pageNow(page);
      if (way === 'Skip') await sheet(page).getByRole('button', { name: way }).click();
      else await sheet(page).locator('.opt-best').click();
      await expect(sheet(page)).toHaveCount(0);
      await show(page, KAISA);
      await page.waitForTimeout(300);
      await quiet(page, await pageNow(page));
      await expect(pause(page)).toHaveAttribute('aria-label', 'Resume scanning');
      await expect(pill(page)).toHaveText(PAUSED);
      expect((await said(page, 'pill', t)).filter((v) => v.startsWith('Next card in'))).toEqual([]);
      expect(await list(page)).toBe(way === 'Skip' ? '' : `${VIKTOR_ROW} x1`);
      const r = await pageNow(page);
      await pause(page).click();
      await expect.poll(async () => (await list(page)).split(', '), { timeout: 10_000 }).toContain(`${KAISA_ROW} x1`);
      expect((await rec(page)).list.find((x) => x.t >= r && x.v.includes(KAISA_ROW))!.t - r).toBeLessThan(3000);
    });
  }

  for (const k of [KINDS[0], KINDS[3]]) {
    for (const how of ['the guide box moves', 'the camera ends, then Try again'] as const) {
      test(`SCAN-121 (e), (f2), SCAN-028, SCAN-018 / SPEC-020 AC 121 (390), ${k.what}: ${how} while the picker is open: the chosen card in the box is not added again for 15 s`, async ({ page }) => {
        test.setTimeout(120_000);
        // The card follows the guide box here: the player frames it again.
        await openScan(page, { confidence: k.confidence, cam: { fixed: false } });
        await show(page, k.card);
        await expect(sheet(page)).toBeVisible({ timeout: 30_000 });
        const again = screen(page).getByRole('button', { name: 'Try again' });
        if (how === 'the guide box moves') {
          const g = await rect(page, '.guide');
          await page.setViewportSize({ width: 390, height: 700 });
          await expect.poll(async () => Math.abs((await rect(page, '.guide')).height - g.height)).toBeGreaterThan(20);
        } else {
          await page.evaluate(() => {
            const stream = (document.querySelector('app-scan-screen video') as HTMLVideoElement).srcObject as MediaStream;
            stream.getVideoTracks()[0].dispatchEvent(new Event('ended'));
          });
          await expect(again).toBeAttached();
        }
        await sheet(page).locator('.opt-best').click();
        await expect(sheet(page)).toHaveCount(0);
        const guess = await list(page);
        expect(guess).toMatch(/^\S+ x1$/);
        if (how !== 'the guide box moves') {
          await again.click();
          await expect(again).toHaveCount(0);
        }
        await page.waitForTimeout(18_000);
        expect(await list(page)).toBe(guess);
        await expect(overScreen(page)).toHaveCount(0);
      });
    }
  }

  for (const s of [PHONE, DESKTOP]) {
    test(`SCAN-121 (f), (f1), SCAN-126, SCAN-061, SCAN-053 / SPEC-020 AC 119, AC 120 (${s.width}): Skip in the picker that opened by itself resumes with the 3 s; Change printing pauses too, with no countdown, and leaves the user's own pause on`, async ({ page }) => {
      test.setTimeout(120_000);
      size = s;
      await opened(page, KINDS[0]);
      const t = await pageNow(page);
      await sheet(page).getByRole('button', { name: 'Skip' }).click();
      await expect(pause(page)).toHaveAttribute('aria-label', 'Pause scanning');
      await expect(pill(page)).toHaveText(SKIPPED, { timeout: 8000 });
      expect((await said(page, 'pill', t)).filter((v) => v.startsWith('Next card in')).length).toBeGreaterThan(20);
      await show(page, null);
      await page.waitForTimeout(1500);
      await held(page, JINX, `${JINX_ROW} x1`);
      const change = page.getByRole('dialog', { name: 'Change printing' });
      const edit = async () => {
        if (s === PHONE) await toggleList(page, true);
        await row(page, JINX_ROW).locator('.row-change').click();
        await expect(change).toBeVisible();
        await expect(pill(page)).toHaveText(PAUSED);
        await expect(pause(page)).toHaveAttribute('aria-label', 'Resume scanning');
        await page.keyboard.press('Escape');
        await expect(change).toHaveCount(0);
        if (s === PHONE) await toggleList(page, false);
      };
      const e = await pageNow(page);
      await edit();
      await expect(pause(page)).toHaveAttribute('aria-label', 'Pause scanning');
      await expect(pill(page)).toHaveText(SAME);
      await pause(page).click();
      await edit();
      await expect(pause(page)).toHaveAttribute('aria-label', 'Resume scanning');
      await expect(pill(page)).toHaveText(PAUSED);
      expect((await said(page, 'pill', e)).filter((v) => v.startsWith('Next card in'))).toEqual([]);
      expect(await list(page)).toBe(`${JINX_ROW} x1`);
    });
  }
});

test.describe('SPEC-020 0.4.0 the name check (SCAN-027, SCAN-131, RJ Q25)', () => {
  test('SCAN-131 (b), (c) / SPEC-020 AC 107 (390): "Not right?" or the pause pressed while a name check runs: the check is dropped, no second dialog, the card stays', async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page, { confidence: 10 });
    await holdNameChecks(page);
    for (const how of ['sheet', 'button'] as const) {
      // Two cards: a second copy counts only with its own name (SCAN-152), which these never show.
      await show(page, { ...(how === 'sheet' ? MIXED : { code: JINX.code, name: VIKTOR.name }), light: true });
      const want = how === 'sheet' ? `${VIKTOR_ROW} x1` : `${JINX_ROW} x1`;
      await expect.poll(async () => (await list(page)).split(', '), { timeout: 30_000 }).toContain(want);
      const t = await pageNow(page);
      await (how === 'sheet' ? notRight(page) : pause(page)).click();
      if (how === 'sheet') await expect(sheet(page)).toBeVisible();
      await expect.poll(async () => (await readerState(page)).held, { timeout: 5000 }).toBeGreaterThan(0);
      await releaseReader(page);
      await page.waitForTimeout(2000);
      await expect(overScreen(page)).toHaveCount(how === 'sheet' ? 1 : 0);
      if (how === 'sheet') {
        await expect(sheet(page).locator('.opt-best')).toContainText('Added as');
        await page.keyboard.press('Escape');
      } else await pause(page).click();
      await page.waitForTimeout(2500);
      await expect(overScreen(page)).toHaveCount(0);
      expect((await list(page)).split(', ')).toContain(want);
      expect((await said(page, 'dialogs', t)).filter((v) => Number(v) > 1)).toEqual([]);
      await show(page, null);
      await page.waitForTimeout(3000);
    }
  });

  test('SCAN-027, SCAN-131 (a), SCAN-053 / SPEC-020 AC 108, AC 111, AC 113 (390): a confident OGN-265/298 with Jinx\'s name: added at once with its sound and buzz, then the picker, quiet, with only the one name check; Skip takes it off the list; not added again', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { confidence: 75 });
    const t0 = await lock(page, MIXED, `${VIKTOR_ROW} x1`);
    await expect(sheet(page)).toBeVisible({ timeout: 5000 });
    const openedAt = (await rec(page)).dialogs.find((x) => x.t >= t0 && x.v === '1')!.t;
    await expect(sheet(page)).toHaveAccessibleDescription("The name didn't match (name looks like Jinx, Demolitionist)");
    await expect(sheet(page).locator('.opt-best')).toHaveAccessibleName('Viktor, Herald of the Arcane, OGN-265/298, best guess');
    await expect(sheet(page).getByRole('button', { name: /OGN-030a\/298/ })).toHaveCount(1);
    // AC 113: from the lock to the picker only the name check: the adaptive copy, and Otsu's (it did not confirm). H-1690: on a
    // loaded machine the two reads took over 2 s, and then other reads may start, as specified: the full scan of the countdown's
    // last second (SCAN-158, never held up by a name check) and a read in place of one over 1.5 s (SCAN-032). So the name
    // check's reads are those on its worker; any other starts no sooner than 1.5 s after it.
    const names = (await readerState(page)).names;
    const log = await page.evaluate(([a, b]) => (window as unknown as { __reader: { log: { t: number; w: number; e: string }[] } }).__reader.log.filter((x) => x.e === 's' && x.t >= a && x.t < b), [t0 - 5, openedAt] as const);
    const check = log.filter((x) => x.w === log[0]?.w);
    const early = log.filter((x) => x.w !== log[0]?.w && x.t < log[0].t + SCAN_OVERDUE_MS - 20);
    console.log(`AC 113: ${log.length} reader calls from the lock to the picker (${check.length} the name check's, the picker after ${Math.round(openedAt - t0)} ms), ${names} name reads in all`);
    expect(check.length).toBeGreaterThanOrEqual(1);
    expect(check.length).toBeLessThanOrEqual(2);
    expect(early.map((x) => Math.round(x.t - t0)), 'a read beside the name check before it was 1.5 s old').toEqual([]);
    expect(await said(page, 'strip', t0 - 50)).toContain(VIKTOR_ROW);
    await page.waitForTimeout(500);
    const cam = await camState(page);
    expect(cam.notes).toEqual(TRIAD);
    expect(cam.notes).not.toContain(TWO_NOTE);
    expect(cam.vibrate).toEqual([80]);
    await sheet(page).getByRole('button', { name: 'Skip' }).click();
    await expect(sheet(page)).toHaveCount(0);
    await expect.poll(() => list(page)).toBe('');
    await expect(screen(page).locator('.hint')).toBeVisible(); // AC 82: the same fall-back
    await page.waitForTimeout(6000);
    expect(await list(page)).toBe('');
    const after = await camState(page);
    expect([after.notes, after.vibrate]).toEqual([cam.notes, cam.vibrate]);
  });

  test('SCAN-027, SCAN-131 / SPEC-020 AC 108 (390): a name check that ends after the countdown (a slow phone) still opens the picker; Skip takes the card off the list', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { confidence: 75 });
    await holdNameChecks(page);
    const t0 = await lock(page, MIXED, `${VIKTOR_ROW} x1`);
    await expect(sheet(page)).toHaveCount(0);
    await until(page, t0 + 4000);
    await expect(sheet(page)).toHaveCount(0);
    await expect(pill(page)).not.toHaveText(/^Next card in/);
    await releaseReader(page);
    await expect(sheet(page)).toBeVisible({ timeout: 3000 });
    await expect(sheet(page)).toHaveAccessibleDescription("The name didn't match (name looks like Jinx, Demolitionist)");
    await sheet(page).getByRole('button', { name: 'Skip' }).click();
    await expect.poll(() => list(page)).toBe('');
  });

  test('SCAN-027, SCAN-131 (a) / SPEC-020 AC 108, AC 111, AC 113 (390, muted): OGN-030a/298 chosen replaces the guess, with no more buzz and no sound at all; only the light checks (SCAN-150) run while it is held and it is not added again', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { confidence: 75 });
    await screen(page).locator('.chime').click();
    const before = (await camState(page)).oscillators;
    await lock(page, MIXED, `${VIKTOR_ROW} x1`);
    await sheet(page).getByRole('button', { name: /OGN-030a\/298/ }).click();
    await expect.poll(() => list(page)).toBe(`${JINX_ROW} x1`);
    await expect(strip(page).locator('.strip-code')).toHaveText('OGN-030a/298 Alt Art');
    await page.waitForTimeout(500);
    // The choice's own moment, not the poll's: SCAN-158's windows count from it.
    const chosen = (await rec(page)).list.find((x) => x.v === `${JINX_ROW} x1`)!.t;
    const cam = await camState(page);
    expect(cam.vibrate).toEqual([80]);
    expect(cam.oscillators).toBe(before);
    // AC 113: the chosen card is held: only SCAN-150's checks (its code is another card's) and it is not added again.
    await until(page, chosen + 8000);
    await onlyChecks(page, chosen, chosen + 100, chosen + 8000, { unread: 'half' });
    expect(await list(page)).toBe(`${JINX_ROW} x1`);
  });

  /**
   * The name check's reads answer these texts in order, through the loop's own name reader (the lock itself is real). The
   * name check reads its own two snapshots of the lock's frame, and only those are counted in `__nameReads`: the reads before
   * the lock find no name, those after it (SCAN-150's light checks, SCAN-158's scans) answer `later` in the card's own direction,
   * upright, and nothing in the others: as a real card's name does. Found in several directions, it makes `JobPlanner.next` start its
   * list again, with a name read, at every change of direction, so two readers read no code for seconds (failed on GitHub now and
   * then).
   */
  async function scriptNames(page: Page, texts: string[], later: string): Promise<void> {
    await page.evaluate(([texts, later]) => {
      type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
      const ng = (window as unknown as { ng: { getComponent(e: Element | null): Any } }).ng;
      const w = window as unknown as { __nameReads: number };
      w.__nameReads = 0;
      const loop = ng.getComponent(document.querySelector('app-scan-screen'))['loop'] as Any;
      const readName = loop['readName'] as (...a: unknown[]) => unknown;
      loop['readName'] = function (this: unknown, slot: Any, g: unknown, o: string, ...rest: unknown[]) {
        slot['reading'] = o;
        return readName.call(this, slot, g, o, ...rest);
      };
      for (const slot of loop['slots'] as Any[]) {
        slot['ocr'].readName = async (image: unknown) => {
          const checks = image === loop['nameCanvas'] || image === loop['nameCanvasOtsu'];
          const text = checks ? texts[Math.min(w.__nameReads++, texts.length - 1)] : w.__nameReads && slot['reading'] === 'up' ? later : '';
          await new Promise((r) => setTimeout(r, 40));
          return { text, confidence: 80 };
        };
      }
    }, [texts, later] as const);
  }
  const OTHER = 'Jinx\nDEMOLITIONIST';
  const OWN = 'Herald of the Arcane';
  for (const [what, texts, opens, reads] of [
    ['nothing in either copy', ['', ''], false, 2],
    ['its own name in the first copy: the second is not read', [OWN, OTHER], false, 1],
    ['another name, then its own', [OTHER, OWN], false, 2],
    ['another name in both copies', [OTHER, OTHER], true, 2],
  ] as const) {
    test(`SCAN-027, SCAN-110 / SPEC-020 AC 109, AC 110 (390): a confident lock, the name check reads ${what}: ${opens ? 'the picker' : 'no picker'}, ${reads} read${reads === 1 ? '' : 's'}`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page, { confidence: 75 });
      await scriptNames(page, [...texts], texts[0] === '' ? '' : OWN);
      const t0 = await lock(page, { code: VIKTOR.code }, `${VIKTOR_ROW} x1`);
      const n = () => page.evaluate(() => (window as unknown as { __nameReads: number }).__nameReads);
      if (opens) await expect(sheet(page)).toBeVisible({ timeout: 5000 });
      await until(page, t0 + 4500);
      await expect(sheet(page)).toHaveCount(opens ? 1 : 0);
      expect(await n()).toBe(reads);
      // The picker open: nothing is read; else SCAN-150's checks only (the code reads among them are counted here).
      if (opens) expect((await readerCalls(page, t0 + 1000)).starts).toEqual([]);
      else await onlyChecks(page, t0, t0 + 1000, t0 + 4500, { unread: texts[0] === '' ? 'all' : undefined });
      expect(await list(page)).toBe(`${VIKTOR_ROW} x1`);
    });
  }

  test('SCAN-027, SCAN-112, SCAN-131 (d) / SPEC-020 AC 112 (390): the mixed card shown in the countdown: nothing of it before 3 s; then its line, sound, buzz and strip, and the picker within 0.5 s', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { confidence: 75 });
    const t0 = await lock(page, KAISA, `${KAISA_ROW} x1`);
    await until(page, t0 + 1000);
    await show(page, MIXED);
    await expect(sheet(page)).toBeVisible({ timeout: 8000 });
    await expect(sheet(page)).toHaveAccessibleDescription("The name didn't match (name looks like Jinx, Demolitionist)");
    const r = await rec(page);
    const cam = await camState(page);
    const line = r.list.find((x) => x.v.includes(VIKTOR_ROW))!.t;
    const near = (t: number) => expect(Math.abs(t - t0 - 3000)).toBeLessThanOrEqual(300);
    near(line);
    near(r.strip.find((x) => x.v.startsWith(VIKTOR_ROW))!.t);
    near(cam.vibrateAt[1]);
    near(cam.notesAt[3]);
    expect(cam.notes).toEqual([...TRIAD, ...TRIAD]);
    expect(cam.vibrate).toEqual([80, 80]);
    const opened = r.dialogs.find((x) => x.t >= t0 && x.v === '1')!.t;
    expect(opened).toBeGreaterThan(line);
    expect(opened - line).toBeLessThanOrEqual(500);
  });
});

test.describe('H-1577 the picker after a lock at 99, and Change printing in the countdown (SCAN-053, SCAN-121 (f3), AC 167, AC 169)', () => {
  for (const way of ['the best guess', 'Skip', 'another card'] as const)
    test(`AC 169 / H-1577 / SCAN-053 (a), SCAN-091, Open question 35 (r6) (390): OGN-265/298 already x99, a confident lock of it with Jinx's name asks; ${way}: the list keeps x99${way === 'the best guess' ? ' and the limit is announced, not "Added ... Now 99."' : ''}`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page, { confidence: 75, kept: [{ p: VIKTOR_ROW, n: 99 }] });
      const t = await show(page, MIXED);
      await expect(sheet(page)).toBeVisible({ timeout: 30_000 });
      expect(await list(page)).toBe(`${VIKTOR_ROW} x99`);
      const chose = await pageNow(page);
      // The raw live text: the same words said again differ by a trailing zero-width space.
      const raw = () => page.evaluate(() => document.querySelector('app-scan-screen p[role="status"]')?.textContent ?? '');
      const before = await raw();
      if (way === 'the best guess') await sheet(page).locator('.opt-best').click();
      else if (way === 'Skip') await sheet(page).getByRole('button', { name: 'Skip' }).click();
      else await sheet(page).getByRole('button', { name: /OGN-030a\/298/ }).click();
      await expect(sheet(page)).toHaveCount(0);
      if (way === 'the best guess') {
        const now = await raw();
        expect(now.replace(/\u200b/g, '').trim()).toBe(MAX);
        expect(now, 'said again').not.toBe(before);
      }
      await page.waitForTimeout(6000);
      expect(await list(page)).toBe(way === 'another card' ? `${JINX_ROW} x1, ${VIKTOR_ROW} x99` : `${VIKTOR_ROW} x99`);
      const live = await said(page, 'live', t);
      expect(live.filter((v) => /Now 99\./.test(v))).toEqual([]);
      if (way === 'another card') expect(await said(page, 'live', chose)).toContain('Added Jinx, Demolitionist, OGN-030a/298. Now 1.');
    });

  for (const how of ['Escape', 'a choice', 'paused first'] as const)
    test(`H-1577 / SCAN-121 (f3), SCAN-061, SPEC-020 AC 167 (390): Change printing opened 1 s into the countdown, closed by ${how}: scanning paused while it is open, the countdown abandoned and not resumed, the card in view not added again; ${how === 'paused first' ? 'the user\'s own pause stays on' : 'a card put in after the close is read at once'}`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page);
      const t0 = await lock(page, JINX, `${JINX_ROW} x1`);
      await expect(pill(page)).toHaveText(/^Next card in 2\.\d s$/);
      if (how === 'paused first') {
        await pause(page).click();
        await expect(pill(page)).toHaveText(PAUSED);
      }
      await until(page, t0 + 1000);
      await toggleList(page, true);
      const change = page.getByRole('dialog', { name: 'Change printing' });
      await row(page, JINX_ROW).locator('.row-change').click();
      await expect(change).toBeVisible();
      const opened = await pageNow(page);
      await expect(pill(page)).toHaveText(PAUSED);
      await expect(pause(page)).toHaveAttribute('aria-label', 'Resume scanning');
      await quiet(page, opened + 300, 5000);
      expect(await said(page, 'bar', opened + 300)).toEqual([]);
      expect(await list(page)).toBe(`${JINX_ROW} x1`);
      expect((await said(page, 'live', opened)).filter((v) => v === 'Scanning paused.' || v === 'Next card')).toEqual([]);
      const closed = await pageNow(page);
      if (how === 'a choice') await change.getByRole('button', { name: /OGN-030\/298/ }).first().click();
      else await page.keyboard.press('Escape');
      await expect(change).toHaveCount(0);
      await toggleList(page, false);
      const want = how === 'a choice' ? `${BASE_ROW} x1` : `${JINX_ROW} x1`;
      if (how === 'paused first') {
        await expect(pause(page)).toHaveAttribute('aria-label', 'Resume scanning');
        await expect(pill(page)).toHaveText(PAUSED);
        await page.waitForTimeout(3000);
        expect(await list(page)).toBe(want);
        return;
      }
      await expect(pause(page)).toHaveAttribute('aria-label', 'Pause scanning');
      await page.waitForTimeout(15_000);
      expect(await list(page)).toBe(want);
      expect((await said(page, 'pill', closed)).filter((v) => v.startsWith('Next card in'))).toEqual([]);
      expect(await said(page, 'bar', closed)).toEqual([]);
      const shown = await show(page, KAISA);
      await expect.poll(async () => (await list(page)).split(', '), { timeout: 10_000 }).toContain(`${KAISA_ROW} x1`);
      const added = (await rec(page)).list.find((x) => x.t >= shown && x.v.includes(KAISA_ROW))!.t;
      expect(added - shown).toBeLessThan(4000);
    });
});
