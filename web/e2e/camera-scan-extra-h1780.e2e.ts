/**
 * H-1780 (SPEC-020 0.8.0 SCAN-167 to SCAN-172, ACs 177 to 196; RJ Q68 to Q76): the same card back to back. A card left in the
 * box is added again 2 s after "Card already scanned. ..." shows; Pause and its tooltip; what stops the 2 s; a pile of the same
 * card; scanning pausing itself after 3 extra copies with no movement, and its dialog. The fake camera, the real self-hosted
 * reader and the real 2 s (the other camera files hold them off, `holdExtraCopy`); only the dialog's tests run faster (`fast`),
 * and the tests of places hold the message still.
 *
 * AC 189's measurement (simulated camera) runs with `AC189=1` and prints a table; `AC189_MS` is how long each light is really
 * watched (10 s; 60000 for the acceptance), `AC189_SWAPS` how many swaps each of the four kinds gets (10).
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { STATIC_PAGE, blockFirebase, noticeSettled, pressPauseOver, seedStorage, type Seed } from './fixtures';
import { attachScanLog, camState, installFakeCamera, installHeldReader, installScanLog, NEVER, pageNow, passHand, SAME_CARD, tune, type FakeCamState, type FakeCard } from './fake-camera';
import { buildRealSeed } from './real-cards';

const PHONE = { width: 390, height: 844 };
const SMALL = { width: 320, height: 640 };
const DESKTOP = { width: 1440, height: 900 };
const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';
const WIELDER: FakeCard = { code: 'OGN • 055/298', name: ['Wielder of Water'] };
const W = 'OGN-055/298';
const VIKTOR: FakeCard = { code: 'OGN • 265/298', name: ['Herald of the Arcane'] };
const V = 'OGN-265/298';
const KAISA: FakeCard = { code: 'OGN • 247/298', name: ['Daughter of the Void'] };
const K = 'OGN-247/298';
/** With an Alt Art twin, OGN-030a/298. */
const JINX: FakeCard = { code: 'OGN • 030/298', name: ['Jinx', 'DEMOLITIONIST'] };
const J = 'OGN-030/298';
const ALT = 'OGN-030a/298';
const MISTRESS: FakeCard = { code: 'SFD • 203/221', name: ['Battle Mistress'] };
const APPLIED: FakeCard = { code: 'VEN • 055/166', name: ['Applied Researchers'] };
const SWARM: FakeCard = { code: 'RAD • 080/167', name: ['Bloodscent Swarm'] };
const FARRON: FakeCard = { code: 'OGN • 015/298', name: ['Captain Farron'] };
const PAUSED = 'Scanning paused';
const REMOVED = 'Removed. Show the next card.';
const SKIPPED = 'Skipped. Show the next card.';
/** SCAN-167 (d): the pill at 99 copies, with no button. */
const AT_99 = 'Card already scanned.';
const TIP = "When you're ready, click this";
const PAUSED_LINE = "Scanning paused. When you're ready, press Resume scanning.";
const MAX = 'You can add up to 99 copies of one printing at once.';
const TRIAD = [1047, 1319, 1568];
/** Every button of the top bar: the torch and the camera choice too. */
const FULL_BAR = {
  caps: { focusMode: ['continuous', 'single-shot'], torch: true },
  devices: [
    { deviceId: 'back', kind: 'videoinput', label: 'Back Camera', groupId: 'g' },
    { deviceId: 'c2', kind: 'videoinput', label: 'camera 2, facing back', groupId: 'g' },
  ],
};

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});
test.afterEach(async ({ page }, info) => attachScanLog(page, info));

type Kind = 'list' | 'pill' | 'button' | 'live' | 'entrance' | 'bar' | 'dialog' | 'tip';
type Rec = Record<Kind, { t: number; v: string }[]>;

/** Notes every 10 ms what the kept list, the pill, Pause, the live region, the strip, the dialog and the tooltip say. */
async function installRecorder(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    const rec: Record<string, { t: number; v: string }[]> = {};
    (window as unknown as { __rec: unknown }).__rec = rec;
    const note = (k: string, v: string) => {
      const xs = (rec[k] ??= []);
      if (xs.at(-1)?.v !== v) xs.push({ t: performance.now(), v });
    };
    const text = (s: string) => document.querySelector(`app-scan-screen ${s}`)?.textContent?.trim() ?? '';
    setInterval(() => {
      let lines: { p: string; n: number; f?: number }[];
      try {
        lines = (JSON.parse(sessionStorage.getItem(key) ?? '{}') as { lines?: { p: string; n: number; f?: number }[] }).lines ?? [];
      } catch {
        lines = [];
      }
      note('list', lines.map((l) => `${l.p}${l.f ? ' FOIL' : ''} x${l.n}`).sort().join(', '));
      note('pill', text('.pill'));
      note('button', text('.extra-pause'));
      // The raw text: the same words said again end in one more zero-width space.
      note('live', text('p[role="status"]'));
      note('dialog', document.querySelector('app-scan-extra-dialog') ? 'open' : '');
      note('tip', document.querySelector('#scan-pause-tip') ? 'tip' : '');
      const at = document.querySelector('app-scan-screen .strip')?.getAnimations().find((a) => a instanceof CSSAnimation && a.animationName.includes('strip-in'));
      note('entrance', at ? 'in' : '');
      note('bar', document.querySelector('app-scan-screen .drain') ? 'bar' : '');
    }, 10);
  }, KEPT_KEY);
}

const rec = (page: Page): Promise<Rec> => page.evaluate(() => (window as unknown as { __rec: Rec }).__rec);
/** What `kind` changed to since `t` (empty values left out). */
const said = async (page: Page, kind: Kind, t: number) => (await rec(page))[kind].filter((x) => x.t >= t && x.v).map((x) => x.v.replace(/\u200b/g, ''));
/** How often the live region said `line` since `t`. */
const times = async (page: Page, line: string, t: number) => (await said(page, 'live', t)).join(' | ').split(line).length - 1;
const screen = (page: Page) => page.locator('app-scan-screen');
const pill = (page: Page) => screen(page).locator('.pill');
const strip = (page: Page) => screen(page).locator('.strip');
const extraPause = (page: Page) => screen(page).locator('.pill-box--extra .extra-pause');
const topPause = (page: Page) => screen(page).locator('.round.pause');
const tip = (page: Page) => page.locator('#scan-pause-tip.pause-tip');
const anyway = (page: Page) => screen(page).locator('.anyway');
const foilBox = (page: Page) => screen(page).locator('.foil-tab').getByRole('checkbox', { name: 'Foil' });
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Is this the right card?' });
const question = (page: Page) => page.locator('app-scan-extra-dialog');
/** The list as kept for this tab (it holds the 3 copies while the dialog is open, SCAN-172 (d)). */
const kept = async (page: Page) => (await rec(page)).list.at(-1)?.v ?? '';
/** The list as the screen shows it (its rows are always there at 1440). */
const shown = (page: Page) =>
  screen(page)
    .locator('.row')
    .evaluateAll((rs) => rs.map((r) => `${r.querySelector('.row-code')!.textContent!.trim().split(/\s/)[0]}${r.classList.contains('row--foil') ? ' FOIL' : ''} x${r.querySelector('.count')!.textContent!.trim()}`).sort().join(', '));

const show = (page: Page, card: FakeCard): Promise<number> =>
  page.evaluate((c) => {
    (window as unknown as { __cam: { card: unknown } }).__cam.card = c;
    return performance.now();
  }, card);
const hidePage = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
async function until(page: Page, t: number): Promise<void> {
  const now = await pageNow(page);
  if (t > now) await page.waitForTimeout(t - now);
}

interface Open {
  size?: typeof PHONE;
  cam?: Parameters<typeof installFakeCamera>[1];
  kept?: { p: string; n: number; f?: 1 }[];
  /** Comes to the collection from /decks, inside the app (so Back leaves the page without a load). */
  fromDecks?: boolean;
  confidence?: number;
  motion?: 'reduce' | 'no-preference';
  /** `still`: the message stays (its 2 s never end); `fast`: a short countdown and message, to reach the dialog sooner. */
  time?: 'still' | 'fast';
}

async function openScan(page: Page, o: Open = {}): Promise<void> {
  await blockFirebase(page.context());
  await installHeldReader(page, { hold: 'none', confidence: o.confidence ?? 90 });
  await installRecorder(page);
  await installFakeCamera(page, { fixed: true, ...o.cam });
  await page.setViewportSize(o.size ?? PHONE);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: o.motion ?? 'reduce' });
  await seedStorage(page, seed);
  await page.goto(o.fromDecks ? '/decks' : '/collection');
  if (o.fromDecks) await page.getByRole('link', { name: 'Collection' }).first().click();
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  if (o.kept) await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [KEPT_KEY, JSON.stringify({ v: 1, lines: o.kept })] as const);
  await enter(page);
  if (o.time === 'still') await tune(page, { extraCopyMs: NEVER });
  if (o.time === 'fast') await tune(page, { extraCopyMs: 300, pauseMs: 1200 });
}
async function enter(page: Page): Promise<void> {
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await expect(pill(page)).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  await installScanLog(page);
  await page.waitForTimeout(400); // the screen's opening animation
}

/** Waits until the kept list reads `want`, some time after `since`; returns when it came to. */
async function reads(page: Page, want: string, since: number, timeout = 15_000): Promise<number> {
  const at = async () => (await rec(page)).list.find((x) => x.t >= since && x.v === want)?.t ?? 0;
  await expect.poll(at, { timeout, intervals: [30], message: `the list reads ${want}` }).toBeGreaterThan(0);
  return at();
}
/** Waits for the message, shown at `since` or later; returns when it showed. */
async function message(page: Page, since: number, timeout = 12_000): Promise<number> {
  const at = async () => (await rec(page)).pill.find((x) => x.t >= since && x.v === SAME_CARD)?.t ?? 0;
  await expect.poll(at, { timeout, intervals: [20], message: 'the message shows' }).toBeGreaterThan(0);
  return at();
}
/** Another printing chosen for the list's row at `row` (Change printing). */
async function changePrinting(page: Page, row: string, to: string): Promise<void> {
  await screen(page).locator(`${row} .row-change`).click();
  const change = page.getByRole('dialog', { name: 'Change printing' });
  await pressPauseOver(page);
  await change.getByRole('button', { name: new RegExp(to) }).click();
  await expect(change).toHaveCount(0);
}
/** `card` locked, the list then reads `want`; returns when. */
async function lock(page: Page, card: FakeCard, want: string): Promise<number> {
  return reads(page, want, await show(page, card), 30_000);
}
/** SCAN-168 (a): about 2 s after the message showed. */
function aboutTwoSeconds(copy: number, shownAt: number): void {
  expect(copy - shownAt).toBeGreaterThanOrEqual(1900);
  expect(copy - shownAt).toBeLessThanOrEqual(2700);
}
/** SCAN-171, SCAN-172: scanning paused itself; its dialog is open. */
const dialogOpens = (page: Page, timeout = 40_000) => expect(question(page)).toBeVisible({ timeout });

/** Presses Pause in the page `ms` after the message shows next (no round trip in between). */
const pressAfter = (page: Page, ms: number) =>
  page.evaluate((ms) => {
    const w = window as unknown as { __pressed: number };
    w.__pressed = 0;
    const look = setInterval(() => {
      if (!document.querySelector('app-scan-screen .extra-pause')) return;
      clearInterval(look);
      setTimeout(() => {
        const b = document.querySelector('app-scan-screen .extra-pause') as HTMLElement | null;
        w.__pressed = b ? performance.now() : -1;
        b?.click();
      }, ms);
    }, 5);
  }, ms);
/** Out of focus for `ms` (`how`: `FakeCamState.soft`); `softFrames` tells the most soft looks in a row the app counted meanwhile. */
const soften = (page: Page, ms: number, how: true | 'mild' = true) =>
  page.evaluate(([ms, how]) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const w = window as unknown as { ng: { getComponent(e: Element | null): Any }; __cam: { soft: FakeCamState['soft'] }; __soft: number };
    const d = w.ng.getComponent(document.querySelector('app-scan-screen'))['decider'] as Any;
    w.__soft = 0;
    const look = setInterval(() => (w.__soft = Math.max(w.__soft, Number(d['softFrames'] ?? 0))), 5);
    w.__cam.soft = how;
    setTimeout(() => (w.__cam.soft = false), ms);
    setTimeout(() => clearInterval(look), ms + 300);
  }, [ms, how] as const);
const softFrames = (page: Page) => page.evaluate(() => (window as unknown as { __soft: number }).__soft);

interface Box { x: number; y: number; width: number; height: number }
const rect = async (l: Locator): Promise<Box> => (await l.first().boundingBox())!;
const overlaps = (a: Box, b: Box) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;
const samePlace = (a: Box, b: Box, what: string) => {
  for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(a[k] - b[k]), `${what}: ${k}`).toBeLessThanOrEqual(1);
};
const inside = (b: Box, size: typeof PHONE, what: string) => {
  expect(b.x, what).toBeGreaterThanOrEqual(0);
  expect(b.y, what).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width, what).toBeLessThanOrEqual(size.width + 0.5);
  expect(b.y + b.height, what).toBeLessThanOrEqual(size.height + 0.5);
};
async function overNoTopButton(page: Page, b: Box, what: string): Promise<void> {
  const buttons = await screen(page).locator('.bar .round').all();
  expect(buttons.length).toBeGreaterThanOrEqual(3);
  for (const x of buttons) expect(overlaps(b, await rect(x)), `${what} over ${await x.getAttribute('aria-label')}`).toBe(false);
}

test.describe('SPEC-020 0.8.0 the message and the extra copy (SCAN-167, SCAN-168)', () => {
  test('SCAN-167 (a), (b), (e), SCAN-168 / SPEC-020 AC 177, AC 178, AC 162 (390): not in the countdown; the message with Pause once the card was read after zero; 2 s later one more copy, as a newly added card', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { motion: 'no-preference' });
    const t0 = await lock(page, WIELDER, `${W} x1`);
    const m = await message(page, t0);
    await expect(extraPause(page)).toHaveText('Pause');
    await expect(extraPause(page)).toHaveAccessibleName('Pause scanning');
    expect((await rect(extraPause(page))).height).toBeGreaterThanOrEqual(44);
    await expect(anyway(page)).toHaveCount(0);
    expect(await kept(page)).toBe(`${W} x1`);
    const before = await camState(page);
    const copy = await reads(page, `${W} x2`, m);
    expect(m - t0).toBeGreaterThanOrEqual(2950);
    aboutTwoSeconds(copy, m);
    // The message is gone; the new card's countdown, bar, entrance, badge and controls.
    await expect(pill(page)).toHaveText(/^Next card in/);
    await expect(extraPause(page)).toHaveCount(0);
    await expect(strip(page).locator('.badge')).toHaveText('×2');
    await expect(strip(page).locator('.drain')).toHaveCount(1);
    await expect(foilBox(page)).not.toBeChecked();
    await expect(strip(page).locator('.not-right')).toBeVisible();
    const again = await message(page, copy);
    expect(again - copy).toBeGreaterThanOrEqual(2950);
    const r = await rec(page);
    // The pill may be drawn a moment before the list is stored.
    const between = r.pill.filter((x) => x.t > copy - 50 && x.t < copy + 2900).map((x) => x.v);
    expect(between.find((v) => v.startsWith('Next card in'))).toMatch(/^Next card in (3\.0|2\.9) s$/);
    expect(between.filter((v) => !v.startsWith('Next card in'))).toEqual([]);
    expect(r.entrance.filter((x) => x.v && x.t >= copy - 50 && x.t < again)).toHaveLength(1);
    const after = await camState(page);
    expect(after.notes.slice(before.notes.length)).toEqual(TRIAD);
    expect(after.vibrate).toEqual([...before.vibrate, 80]);
    const live = r.live.filter((x) => x.t >= t0 - 300 && x.t < again - 50).map((x) => x.v.replace(/\u200b/g, ''));
    expect(live.filter((v) => v === SAME_CARD)).toHaveLength(1);
    expect(live.filter((v) => v.startsWith('Added'))).toEqual([`Added Wielder of Water, ${W}. Now 1. Foil box available.`, `Added Wielder of Water, ${W}. Now 2. Foil box available.`]);
  });

  test('SCAN-168 (a) / SPEC-020 AC 178 (390): the copy needs no new read: it comes while every answer of the reader waits', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page);
    const m = await message(page, await lock(page, WIELDER, `${W} x1`));
    await page.evaluate(() => ((window as unknown as { __reader: { hold: string } }).__reader.hold = 'all'));
    aboutTwoSeconds(await reads(page, `${W} x2`, m), m);
  });

  test('SCAN-168 (c) / SPEC-020 AC 178, AC 172 (390): the first copy ticked foil: the extra copy is unmarked, and the strip shows its row with the box unchecked', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page);
    const t0 = await lock(page, WIELDER, `${W} x1`);
    await foilBox(page).check();
    await reads(page, `${W} FOIL x1`, t0);
    await reads(page, `${W} FOIL x1, ${W} x1`, t0);
    await expect(foilBox(page)).not.toBeChecked();
    await expect(strip(page).locator('app-card-art .ribbon')).toHaveCount(0);
    await expect(strip(page).locator('.badge')).toHaveText('×1');
  });

  test('SCAN-168 (a) / SPEC-020 AC 178 (390): the first copy corrected to OGN-030a/298 in "Not right?": the extra copy is of that printing', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page);
    const t0 = await lock(page, JINX, `${J} x1`);
    await strip(page).locator('.not-right').click();
    await pressPauseOver(page);
    await sheet(page).getByRole('button', { name: /OGN-030a\/298/ }).first().click();
    await expect(sheet(page)).toHaveCount(0);
    const m = await message(page, await reads(page, 'OGN-030a/298 x1', t0));
    aboutTwoSeconds(await reads(page, 'OGN-030a/298 x2', m), m);
  });

  for (const size of [SMALL, PHONE, DESKTOP])
    test(`SCAN-167 (b), SCAN-096 / SPEC-020 AC 183, AC 64 (${size.width} x ${size.height}): the message is whole, over no top-bar button and not the guide box's lower half; the guide box and the strip do not move as it shows and goes`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page, { size, cam: FULL_BAR, time: 'still' });
      const t0 = await lock(page, WIELDER, `${W} x1`);
      await expect(screen(page).locator('.bar .round')).toHaveCount(5);
      const [guide, card] = [await rect(screen(page).locator('.guide')), await rect(strip(page))];
      await message(page, t0);
      const box = await rect(screen(page).locator('.pill-box--extra'));
      inside(box, size, 'the message');
      await overNoTopButton(page, box, 'the message');
      expect(box.y + box.height).toBeLessThanOrEqual(guide.y + guide.height / 2);
      const cut = await pill(page).evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight]);
      for (const n of cut) expect(n, 'text cut off').toBeLessThanOrEqual(1);
      const [text, button] = [await rect(pill(page)), await rect(extraPause(page))];
      inside(text, size, 'the text');
      inside(button, size, 'Pause');
      expect(overlaps(text, button)).toBe(false);
      samePlace(await rect(screen(page).locator('.guide')), guide, 'the guide box with the message');
      samePlace(await rect(strip(page)), card, 'the strip with the message');
      await extraPause(page).click();
      await expect(extraPause(page)).toHaveCount(0);
      samePlace(await rect(screen(page).locator('.guide')), guide, 'the guide box after it');
      samePlace(await rect(strip(page)), card, 'the strip after it');
    });
});

test.describe('SPEC-020 0.8.0 Pause in the message and the tooltip (SCAN-169)', () => {
  for (const at of [100, 1900])
    test(`SCAN-169 (a), (b), (d) / SPEC-020 AC 179, AC 180 (390): Pause ${at / 1000} s after the message showed: nothing is added in 15 s and the tooltip stays; resumed, the card is read, a new message shows for its 2 s, then x2 with no countdown before it`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page);
      const t0 = await lock(page, WIELDER, `${W} x1`);
      await pressAfter(page, at);
      const m = await message(page, t0);
      await expect(pill(page)).toHaveText(PAUSED, { timeout: 5000 });
      expect(await page.evaluate(() => (window as unknown as { __pressed: number }).__pressed)).toBeGreaterThan(m);
      await expect(extraPause(page)).toHaveCount(0);
      await expect(topPause(page)).toHaveAttribute('aria-label', 'Resume scanning');
      await expect(tip(page)).toHaveText(TIP);
      await page.waitForTimeout(15_000);
      expect(await kept(page)).toBe(`${W} x1`);
      await expect(tip(page)).toHaveText(TIP);
      await expect(question(page)).toHaveCount(0); // AC 190: only after SCAN-171's own pause
      expect((await said(page, 'live', m)).filter((v) => v.startsWith('Scanning paused'))).toEqual([PAUSED_LINE]);
      const r = await pageNow(page);
      await topPause(page).click();
      await expect(tip(page)).toHaveCount(0);
      const m2 = await message(page, r);
      const copy = await reads(page, `${W} x2`, m2);
      aboutTwoSeconds(copy, m2);
      expect((await rec(page)).pill.filter((x) => x.t >= r && x.t < copy - 50 && x.v.startsWith('Next card in'))).toEqual([]);
    });

  for (const size of [SMALL, PHONE, DESKTOP])
    test(`SCAN-169 (b), (c), (e) / SPEC-020 AC 180, AC 190 (${size.width}): the tooltip points at the pause / play button, inside the screen, over no top-bar button nor the pill; it is that button's description and takes no press; a sheet or the camera menu ends it; none after a pause by the top bar, and no dialog`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page, { size, cam: FULL_BAR, time: 'still' });
      let since = await lock(page, WIELDER, `${W} x1`);
      const pauseByMessage = async () => {
        await message(page, since);
        await extraPause(page).click();
        await expect(tip(page)).toHaveText(TIP);
      };
      await pauseByMessage();
      const [t, b] = [await rect(tip(page)), await rect(topPause(page))];
      inside(t, size, 'the tooltip');
      await overNoTopButton(page, t, 'the tooltip');
      expect(overlaps(t, await rect(pill(page))), 'the tooltip over the pill').toBe(false);
      // Under the button, the button's middle within its width: where the arrow points.
      expect(t.y).toBeGreaterThanOrEqual(b.y + b.height - 0.5);
      expect(b.x + b.width / 2).toBeGreaterThanOrEqual(t.x);
      expect(b.x + b.width / 2).toBeLessThanOrEqual(t.x + t.width);
      await expect(topPause(page)).toHaveAccessibleDescription(TIP);
      expect(await tip(page).evaluate((e) => [getComputedStyle(e).pointerEvents, e.contains(document.activeElement)])).toEqual(['none', false]);
      // The button's own hover tooltip stays away.
      await topPause(page).hover();
      await page.waitForTimeout(800);
      await expect(page.locator('.mat-mdc-tooltip')).toHaveCount(0);
      // "Not right?" opened and closed: gone, still paused.
      await strip(page).locator('.not-right').click();
      await expect(sheet(page)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(sheet(page)).toHaveCount(0);
      await expect(tip(page)).toHaveCount(0);
      await expect(pill(page)).toHaveText(PAUSED);
      // A pause by the top bar's button, or by the sheet: no tooltip.
      since = await pageNow(page);
      await topPause(page).click();
      await message(page, since);
      await topPause(page).click();
      await expect(pill(page)).toHaveText(PAUSED);
      await page.waitForTimeout(500);
      await expect(tip(page)).toHaveCount(0);
      await expect(question(page)).toHaveCount(0);
      since = await pageNow(page);
      await topPause(page).click();
      await message(page, since);
      await strip(page).locator('.not-right').click();
      await expect(sheet(page)).toBeVisible();
      await expect(tip(page)).toHaveCount(0);
      since = await pageNow(page);
      await page.keyboard.press('Escape');
      await expect(sheet(page)).toHaveCount(0);
      // The camera menu ends it too.
      await pauseByMessage();
      await screen(page).locator('.round.camera').click();
      await expect(page.getByRole('menuitemradio').first()).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('menuitemradio')).toHaveCount(0);
      await expect(tip(page)).toHaveCount(0);
      await expect(pill(page)).toHaveText(PAUSED);
    });

  for (const motion of ['reduce', 'no-preference'] as const)
    test(`SCAN-169 (f) / SPEC-020 AC 180 (390, ${motion === 'reduce' ? 'reduced motion' : 'motion on'}): ${motion === 'reduce' ? 'the message and the tooltip have no animation' : 'an animation of the message or the tooltip is an entrance that does not repeat'}`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page, { motion, time: 'still' });
      const check = async (l: Locator) => {
        const looks = await l.evaluate((e) =>
          [e, ...e.querySelectorAll('p')].map((x) => ({ name: getComputedStyle(x).animationName, times: getComputedStyle(x).animationIterationCount, running: x.getAnimations().length })),
        );
        for (const x of looks) {
          if (motion === 'reduce') expect([x.name, x.running]).toEqual(['none', 0]);
          else expect(x.times).not.toContain('infinite');
        }
      };
      await message(page, await lock(page, WIELDER, `${W} x1`));
      await check(screen(page).locator('.pill-box--extra'));
      await extraPause(page).click();
      await expect(tip(page)).toBeVisible();
      await check(tip(page));
    });

  test('SCAN-167 (f), SCAN-169 (a) / SPEC-020 AC 185 (390): focus: the message takes none, a pointer press on Pause moves none; focused, it goes to the pause / play button when the 2 s end and when Enter presses it', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page);
    const chime = screen(page).locator('.chime');
    const t0 = await lock(page, WIELDER, `${W} x1`);
    await chime.focus();
    const m = await message(page, t0);
    await expect(chime).toBeFocused();
    await extraPause(page).focus();
    const copy = await reads(page, `${W} x2`, m);
    await expect(topPause(page)).toBeFocused();
    await message(page, copy);
    await extraPause(page).focus();
    await page.keyboard.press('Enter');
    await expect(pill(page)).toHaveText(PAUSED);
    await expect(topPause(page)).toBeFocused();
    expect(await kept(page)).toBe(`${W} x2`);
    const r = await pageNow(page);
    await topPause(page).click();
    await chime.focus();
    await message(page, r);
    await extraPause(page).click();
    await expect(pill(page)).toHaveText(PAUSED);
    await expect(chime).toBeFocused();
  });
});

test.describe('SPEC-020 0.8.0 a pile of the same card, and what stops the 2 s (SCAN-170, SCAN-132)', () => {
  test('SCAN-170 (a), (b) / SPEC-020 AC 181 (390): a second copy laid on 1 s into the message: it goes at once, the list still reads x1 when its 2 s would have ended, a new message counts the card once', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page);
    const m = await message(page, await lock(page, WIELDER, `${W} x1`));
    await until(page, m + 1000);
    const laid = await passHand(page, { card: WIELDER });
    const m2 = await message(page, laid + 50);
    const copy = await reads(page, `${W} x2`, m);
    aboutTwoSeconds(copy, m2);
    expect((await rec(page)).button.find((x) => x.t >= laid && !x.v)!.t - laid, 'the message goes at once').toBeLessThanOrEqual(600);
    expect(copy - m, 'the first 2 s added nothing').toBeGreaterThan(2700);
    await page.waitForTimeout(1500);
    expect(await kept(page)).toBe(`${W} x2`);
  });

  for (const at of [200, 2500])
    test(`SCAN-170 (b), (e) / SPEC-020 AC 182 (390): the third copy laid ${at / 1000} s after an extra copy: the countdown runs its 3 s and the next message counts the card, x3 exactly once`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page);
      const c2 = await reads(page, `${W} x2`, await lock(page, WIELDER, `${W} x1`));
      await until(page, c2 + at);
      await passHand(page, { card: WIELDER });
      const m = await message(page, c2);
      expect(m - c2).toBeGreaterThanOrEqual(2950);
      const c3 = await reads(page, `${W} x3`, c2);
      aboutTwoSeconds(c3, m);
      await until(page, c3 + 2500);
      expect(await said(page, 'list', 0)).toEqual([`${W} x1`, `${W} x2`, `${W} x3`]);
    });

  test('SCAN-170 (b), (e) / SPEC-020 AC 182 (390): a pile of 10, the next card laid after each add, scanning paused after the last: x10', async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page);
    let at = await lock(page, WIELDER, `${W} x1`);
    for (let n = 2; n <= 10; n++) {
      await until(page, at + 400);
      await passHand(page, { card: WIELDER });
      at = await reads(page, `${W} x${n}`, at);
    }
    await topPause(page).click();
    await page.waitForTimeout(6000);
    expect(await kept(page)).toBe(`${W} x10`);
  });

  test('SCAN-170 (a), SCAN-154 / SPEC-020 AC 184, AC 154 (390): another card laid 1 s into the message: it goes within a check, the new card locks as usual and the first gains nothing', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page);
    const m = await message(page, await lock(page, WIELDER, `${W} x1`));
    await until(page, m + 1000);
    const laid = await show(page, VIKTOR);
    const at = await reads(page, `${W} x1, ${V} x1`, laid);
    expect((await rec(page)).button.find((x) => x.t >= laid && !x.v)!.t - laid).toBeLessThanOrEqual(600);
    await until(page, at + 2800);
    expect(await kept(page)).toBe(`${W} x1, ${V} x1`);
  });

  // H-1756: AC 61's swaps hold the timer off, and AC 184's one swap has a still phone. Here every card is laid straight on the one
  // before, on a phone that shakes as in AC 61, with the real 2 s. The cards print white on dark, as real ones do.
  for (const when of ['countdown', 'message'] as const)
    test(`SCAN-170 (a), SCAN-154, SCAN-028 / SPEC-020 AC 184, AC 61 (390) H-1756: six different cards laid straight on each other 1 s into the ${when}, the phone shaking (up to 1 % of the box every 120 ms): each is counted once, and none gains a copy after it was covered`, async ({ page }) => {
      test.setTimeout(150_000);
      await openScan(page, { cam: { shake: 0.01 } });
      const counted: string[] = [];
      const steps: string[] = [];
      let covered = 0;
      for (const c of [WIELDER, VIKTOR, KAISA, MISTRESS, SWARM, FARRON]) {
        const laid = await show(page, { ...c, light: true });
        if (covered) expect(laid - covered, `the next card was laid within the ${when}`).toBeLessThan(when === 'message' ? 1900 : 2900);
        counted.push(`${c.code!.replace(' • ', '-')} x1`);
        steps.push([...counted].sort().join(', '));
        const at = await reads(page, steps.at(-1)!, laid, 30_000);
        if (counted.length === 6) break;
        covered = when === 'message' ? await message(page, at) : at;
        await until(page, covered + 1000);
      }
      // The last one: no copy of it either, paused in its countdown.
      await topPause(page).click();
      await expect(pill(page)).toHaveText(PAUSED);
      await page.waitForTimeout(6000);
      expect(await said(page, 'list', 0), 'every change of the list').toEqual(steps);
    });

  for (const what of ['the camera menu', '"Not right?"', 'a hidden page', 'Add'] as const)
    test(`SCAN-170 (d) / SPEC-020 AC 184 (390): ${what} during the 2 s: nothing is added by that timer`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page, { cam: FULL_BAR });
      const m = await message(page, await lock(page, WIELDER, `${W} x1`));
      if (what === 'the camera menu') await screen(page).locator('.round.camera').click();
      else if (what === '"Not right?"') await strip(page).locator('.not-right').click();
      else if (what === 'a hidden page') await hidePage(page, true);
      else await screen(page).getByRole('button', { name: 'Add 1 copy' }).click();
      expect((await pageNow(page)) - m, 'the test acted within the 2 s').toBeLessThan(2000);
      await until(page, m + 6000);
      expect(await said(page, 'list', m + 1)).toEqual([]);
      expect(await kept(page)).toBe(`${W} x1`);
    });

  test('SCAN-170 (c) / SPEC-020 AC 184 (390): a light check in the 2 s that finds nothing, with nothing moved, neither stops nor restarts them', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page);
    const m = await message(page, await lock(page, WIELDER, `${W} x1`));
    // Every read from now on finds nothing.
    await page.evaluate(() => {
      type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
      const w = window as unknown as { ng: { getComponent(e: Element | null): Any }; __blank: number };
      w.__blank = 0;
      for (const slot of w.ng.getComponent(document.querySelector('app-scan-screen'))['loop']['slots'] as Any[])
        for (const read of ['readCode', 'readName'])
          slot['ocr'][read] = async () => {
            await new Promise((r) => setTimeout(r, 40));
            w.__blank++;
            return { text: '', confidence: 0, lines: [] };
          };
    });
    aboutTwoSeconds(await reads(page, `${W} x2`, m), m);
    expect(await page.evaluate(() => (window as unknown as { __blank: number }).__blank), 'a check ran in the 2 s').toBeGreaterThan(0);
  });

  test('SCAN-170, SCAN-171 (e) / SPEC-020 AC 184 (390): the picture soft for 0.4 s in the middle of the 2 s: the message stays and the copy still comes about 2 s after it showed', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page);
    const m = await message(page, await lock(page, WIELDER, `${W} x1`));
    await until(page, m + 700);
    await soften(page, 400);
    const copy = await reads(page, `${W} x2`, m);
    aboutTwoSeconds(copy, m);
    expect(await softFrames(page), 'the app saw soft frames').toBeGreaterThan(0);
    expect((await rec(page)).pill.filter((x) => x.t > m && x.t < copy - 50).map((x) => x.v), 'the message stayed').toEqual([]);
  });

  for (const way of ['None of these', 'the row removed'] as const)
    test(`SCAN-132 (a), SCAN-170 (d) / SPEC-020 AC 185, AC 117 (1440): a card taken off by ${way}: "Removed. Show the next card." with "Scan anyway", nothing added in 15 s; Undo brings SCAN-167's message back once the card is read`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page, { size: DESKTOP });
      const takeOff = async () => {
        if (way === 'None of these') {
          await strip(page).locator('.not-right').click();
          await pressPauseOver(page);
          await sheet(page).getByRole('button', { name: way }).click();
          await expect(sheet(page)).toHaveCount(0);
        } else await screen(page).locator('.step.remove').click();
        await expect(pill(page)).toHaveText(REMOVED);
        await expect(anyway(page)).toHaveText('Scan anyway');
        await expect(extraPause(page)).toHaveCount(0);
      };
      await message(page, await lock(page, WIELDER, `${W} x1`));
      await takeOff();
      await noticeSettled(page);
      const u = await pageNow(page);
      await page.getByRole('button', { name: 'Undo' }).click();
      await message(page, u);
      expect(await kept(page)).toBe(`${W} x1`);
      await takeOff();
      const off = await pageNow(page);
      await page.waitForTimeout(15_000);
      expect(await said(page, 'list', 0), 'the test acted within each 2 s, and nothing was added').toEqual([`${W} x1`, `${W} x1`]);
      expect(await said(page, 'button', off)).toEqual([]);
      expect(await kept(page)).toBe('');
      await expect(pill(page)).toHaveText(REMOVED);
      await expect(anyway(page)).toBeVisible();
    });

  test('SCAN-132 (a) / SPEC-020 AC 185 (390): a skipped card: "Skipped. Show the next card." with "Scan anyway", and nothing is added in 15 s', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { confidence: 75 });
    await show(page, { code: WIELDER.code, name: KAISA.name });
    await expect(sheet(page)).toBeVisible({ timeout: 30_000 });
    await sheet(page).getByRole('button', { name: 'Skip' }).click();
    await expect(pill(page)).toHaveText(SKIPPED, { timeout: 8000 });
    await expect(anyway(page)).toHaveText('Scan anyway');
    await page.waitForTimeout(15_000);
    expect(await kept(page)).toBe('');
    await expect(anyway(page)).toBeVisible();
    expect(await said(page, 'button', 0)).toEqual([]);
  });

  test('SCAN-167 (d) / SPEC-020 AC 185 (390): the row at 99: "Card already scanned." alone, no button, no timer, the 99 text said once, still 99 after 15 s', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { kept: [{ p: W, n: 98 }] });
    const t0 = await lock(page, WIELDER, `${W} x99`);
    await expect(pill(page)).toHaveText(AT_99, { timeout: 10_000 });
    await page.waitForTimeout(15_000);
    await expect(pill(page)).toHaveText(AT_99);
    await expect(anyway(page)).toHaveCount(0);
    expect(await kept(page)).toBe(`${W} x99`);
    expect(await said(page, 'button', t0)).toEqual([]);
    expect(await times(page, MAX, t0)).toBe(1);
  });
});

test.describe('SPEC-020 0.8.0 scanning pauses itself after 3 extra copies (SCAN-171)', () => {
  test('SCAN-171 (a), (b) / SPEC-020 AC 186 (1440): a card left in the box for 60 s: x2, x3 and x4 after three messages, then the pause with its dialog, no sound or buzz, and nothing more', async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page, { size: DESKTOP });
    const t0 = await lock(page, WIELDER, `${W} x1`);
    const last = await reads(page, `${W} x4`, t0, 40_000);
    await dialogOpens(page, 10_000);
    expect((await rec(page)).dialog.find((x) => x.t >= t0 && x.v)!.t - last, "after the third copy's countdown").toBeGreaterThanOrEqual(2950);
    await until(page, t0 + 60_000);
    await expect(question(page)).toBeVisible();
    await expect(pill(page)).toHaveText(PAUSED);
    expect(await said(page, 'list', t0)).toEqual([1, 2, 3, 4].map((n) => `${W} x${n}`));
    expect(await said(page, 'button', t0)).toHaveLength(3);
    expect(await shown(page)).toBe(`${W} x1`);
    const cam = await camState(page);
    expect(cam.vibrate).toEqual([80, 80, 80, 80]);
    expect(cam.notes).toEqual([...TRIAD, ...TRIAD, ...TRIAD, ...TRIAD]);
  });

  test("SCAN-171 (c) / SPEC-020 AC 186 (1440): two extra copies, then the row's − pressed: three more before the pause", async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { size: DESKTOP });
    const c3 = await reads(page, `${W} x3`, await lock(page, WIELDER, `${W} x1`), 25_000);
    await screen(page).locator('.step.fewer').click();
    await dialogOpens(page);
    expect(await said(page, 'list', c3)).toEqual([3, 2, 3, 4, 5].map((n) => `${W} x${n}`));
    expect(await shown(page)).toBe(`${W} x2`);
  });

  for (const [what, card, row, after, left] of [
    ['+', WIELDER, W, `${W} x7`, `${W} x4`],
    ['Remove, then Undo', WIELDER, W, `${W} x6`, `${W} x3`],
    ['Change printing', JINX, J, `${ALT} x6`, `${ALT} x3`],
  ] as const)
    test(`SCAN-171 (c) (1440): two extra copies, then ${what} in the list: the count starts again: three more before the pause`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page, { size: DESKTOP, time: 'fast' });
      await reads(page, `${row} x3`, await lock(page, card, `${row} x1`), 25_000);
      if (what === '+') await screen(page).locator('.step.more').click();
      else if (what === 'Change printing') await changePrinting(page, '.row', ALT);
      else {
        await screen(page).locator('.step.remove').click();
        await page.getByRole('button', { name: 'Undo' }).click();
      }
      await dialogOpens(page);
      expect(await kept(page)).toBe(after);
      expect(await shown(page)).toBe(left);
    });

  /** A pile of `n`, each next card laid by a hand 0.8 s into the countdown or the message; returns when the last one was counted. */
  async function pile(page: Page, n: number, when: 'countdown' | 'message'): Promise<void> {
    let at = await lock(page, WIELDER, `${W} x1`);
    for (let i = 2; i <= n; i++) {
      await until(page, (when === 'message' ? await message(page, at) : at) + 800);
      await passHand(page, { card: WIELDER });
      at = await reads(page, `${W} x${i}`, at, 20_000);
    }
    const r = await rec(page);
    expect(r.pill.filter((x) => x.t <= at && x.v === PAUSED), 'paused before the last card was counted').toEqual([]);
    expect(r.dialog.filter((x) => x.t <= at && x.v)).toEqual([]);
    expect(r.list.filter((x) => x.v).map((x) => x.v)).toEqual(Array.from({ length: n }, (_, i) => `${W} x${i + 1}`));
  }

  for (const when of ['countdown', 'message'] as const)
    test(`SCAN-171 (c), (d), SCAN-170 (b) / SPEC-020 AC 187 (390): a pile of 8 on a stand, each laid by a hand of 0.25 s during the ${when} and ending in the same picture: x8, no pause before the eighth is counted`, async ({ page }) => {
      test.setTimeout(150_000);
      await openScan(page);
      await pile(page, 8, when);
    });

  test('SCAN-171 (c), (d) / SPEC-020 AC 187 (390): two extra copies with no movement, one pass of a hand in the countdown after the second (x3): three more follow (x6) before the pause', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page);
    const c3 = await reads(page, `${W} x3`, await lock(page, WIELDER, `${W} x1`), 25_000);
    await until(page, c3 + 1000);
    await passHand(page);
    await dialogOpens(page);
    expect(await kept(page)).toBe(`${W} x6`);
  });

  test('SCAN-171 (d) / SPEC-020 AC 188 (390): a hand-held phone (up to 1 % of the box every 120 ms) and a pile of 5: x5, no pause before the fifth is counted', async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page, { cam: { shake: 0.01 } });
    await pile(page, 5, 'countdown');
  });

  test('SCAN-171 (d) / SPEC-020 AC 188 (390): a hand-held phone over one card for 60 s: at most one copy a message; whether it pauses is reported only', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { cam: { shake: 0.01 } });
    const t0 = await lock(page, WIELDER, `${W} x1`);
    await until(page, t0 + 60_000);
    const r = await rec(page);
    const copies = r.list.filter((x) => x.t > t0 && x.v);
    const messages = r.button.filter((x) => x.t > t0 && x.v);
    const paused = r.dialog.find((x) => x.t > t0 && x.v);
    console.log(`AC 188: hand-held, one card for 60 s: ${messages.length} messages, ${copies.length} extra copies, ${paused ? `paused after ${((paused.t - t0) / 1000).toFixed(1)} s` : 'not paused'}`);
    expect(copies.map((x) => x.v)).toEqual(copies.map((_, i) => `${W} x${i + 2}`));
    copies.forEach((c, i) => expect(messages.filter((b) => b.t < c.t).length, `copy ${i + 1}`).toBeGreaterThanOrEqual(i + 1));
  });

  for (const how of [true, 'mild'] as const)
    test(`SCAN-171 (e) / SPEC-020 AC 189 (390): two extra copies, then the picture ${how === 'mild' ? 'a little blurred' : 'too soft to read'} for 0.5 s and back the same: the count goes on and scanning pauses after the third`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page);
      const c3 = await reads(page, `${W} x3`, await lock(page, WIELDER, `${W} x1`), 25_000);
      await until(page, c3 + 1000);
      await soften(page, 500, how);
      await dialogOpens(page);
      if (how === true) expect(await softFrames(page), 'the app saw soft frames').toBeGreaterThan(0);
      expect(await kept(page)).toBe(`${W} x4`);
    });
});

test.describe('SPEC-020 0.8.0 the dialog when scanning pauses itself (SCAN-172)', () => {
  const title = (n: number, name = 'Wielder of Water') => `Add ${name} x${n} to scanned list?`;
  const asks = (page: Page, n: number, name?: string) => page.getByRole('alertdialog', { name: title(n, name), exact: true });
  const number = (page: Page) => question(page).locator('.extra-count');
  const add = (page: Page) => question(page).locator('.extra-add');
  const discard = (page: Page) => question(page).locator('.extra-discard');
  const fewer = (page: Page) => question(page).locator('.extra-fewer');
  const more = (page: Page) => question(page).locator('.extra-more');
  const notice = (page: Page) => page.locator('mat-snack-bar-container').filter({ hasText: /Added \d+ cop/ });
  /** The card left lying from its `have`th copy on until the dialog asks; returns when it opened. */
  async function asked(page: Page, have = 1, card = WIELDER, row = W): Promise<number> {
    await lock(page, card, `${row} x${have}`);
    await dialogOpens(page);
    return (await rec(page)).dialog.filter((x) => x.v).at(-1)!.t;
  }
  /** SCAN-169 (c): where the tooltip may not be. */
  async function tipClear(page: Page, size: typeof PHONE): Promise<void> {
    await expect(tip(page)).toBeVisible();
    await expect(notice(page)).toBeVisible();
    await page.waitForTimeout(400); // the notice's entrance
    const t = await rect(tip(page));
    inside(t, size, 'the tooltip');
    expect(overlaps(t, await rect(notice(page).locator('.mat-mdc-snackbar-surface'))), 'the tooltip over the notice').toBe(false);
    expect(overlaps(t, await rect(pill(page))), 'the tooltip over the pill').toBe(false);
    await overNoTopButton(page, t, 'the tooltip');
  }
  /** After either answer: paused, the tooltip, focus on the pause / play button, and no countdown, sound or buzz. */
  async function stillPaused(page: Page, opened: number, cam: FakeCamState): Promise<void> {
    await expect(question(page)).toHaveCount(0);
    await expect(pill(page)).toHaveText(PAUSED);
    await expect(tip(page)).toHaveText(TIP);
    await expect(topPause(page)).toBeFocused();
    await expect(topPause(page)).toHaveAccessibleName('Resume scanning');
    await page.waitForTimeout(1500);
    await expect(pill(page)).toHaveText(PAUSED);
    const r = await rec(page);
    // The dialog's closing animation may still run as the tooltip comes.
    const closed = r.dialog.filter((x) => x.t > opened && !x.v).at(-1)!.t;
    expect(r.tip.filter((x) => x.v && x.t < closed - 500), 'the tooltip only after the answer').toEqual([]);
    expect(r.pill.filter((x) => x.t > opened && x.v.startsWith('Next card in'))).toEqual([]);
    expect(r.bar.filter((x) => x.t > opened && x.v)).toEqual([]);
    const now = await camState(page);
    expect([now.notes, now.vibrate]).toEqual([cam.notes, cam.vibrate]);
  }

  for (const [how, n, after] of [
    ['Add', 3, 4],
    ['− once, then Add', 2, 3],
    ['Discard', 3, 1],
  ] as const)
    test(`SCAN-172 (a) to (c), (e) / SPEC-020 AC 190 (1440): "Add Wielder of Water x3 to scanned list?" over a list at x1; ${how}: x${after}, still paused, the tooltip and the focus only then, no countdown, sound or buzz`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page, { size: DESKTOP, time: 'fast' });
      const opened = await asked(page);
      const cam = await camState(page);
      await expect(asks(page, 3)).toBeVisible();
      await expect(question(page).getByText(title(3)).first()).toBeVisible();
      await expect(number(page)).toHaveValue('3');
      await expect(discard(page)).toHaveText('Discard');
      await expect(add(page)).toHaveText('Add');
      await expect(more(page)).toBeVisible();
      expect(await shown(page)).toBe(`${W} x1`);
      if (n === 2) await fewer(page).click();
      await expect(number(page)).toHaveValue(String(n));
      await expect(asks(page, n)).toBeVisible();
      expect(await shown(page)).toBe(`${W} x1`);
      await (how === 'Discard' ? discard(page) : add(page)).click();
      await expect.poll(() => shown(page)).toBe(`${W} x${after}`);
      await expect(strip(page).locator('.badge')).toHaveText(`×${after}`);
      await expect(notice(page)).toHaveCount(how === 'Discard' ? 0 : 1);
      await stillPaused(page, opened, cam);
      expect(await kept(page)).toBe(`${W} x${after}`);
    });

  for (const [which, n, want] of [
    ['second', 3, `${W} FOIL x1, ${W} x3`],
    ['second', 1, `${W} x2`],
    ['newest', 5, `${W} FOIL x3, ${W} x3`],
  ] as const)
    test(`SCAN-172 (a), (c), SCAN-171 (c) / SPEC-020 ${which === 'second' ? 'AC 190' : 'AC 193'} (1440): the ${which} of the 3 copies ticked foil, which does not start the count again: Add at ${n} gives ${want}`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page, { size: DESKTOP });
      await reads(page, `${W} x${which === 'second' ? 3 : 4}`, await lock(page, WIELDER, `${W} x1`), 40_000);
      await foilBox(page).check();
      await dialogOpens(page);
      expect(await kept(page)).toBe(`${W} FOIL x1, ${W} x3`);
      expect(await shown(page)).toBe(`${W} x1`);
      await number(page).fill(String(n));
      await expect(asks(page, n)).toBeVisible();
      await add(page).click();
      await expect.poll(() => shown(page)).toBe(want);
      await expect.poll(() => kept(page)).toBe(want);
    });

  test('SCAN-172 (d) / SPEC-020 AC 191 (1440): Escape, the backdrop, Back and a hidden page change nothing: the dialog is open with x2 over x1; reloaded, the kept list holds x4 and nothing is asked', async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page, { size: DESKTOP, time: 'fast' });
    await asked(page);
    await fewer(page).click();
    const unchanged = async (what: string) => {
      await page.waitForTimeout(600); // time to close, and to open again
      await expect(asks(page, 2), what).toBeVisible({ timeout: 30_000 });
      await expect(question(page), what).toHaveCount(1);
      await expect(number(page), what).toHaveValue('2');
      expect(await shown(page), what).toBe(`${W} x1`);
      expect(await kept(page), what).toBe(`${W} x4`);
    };
    await unchanged('−');
    await page.keyboard.press('Escape');
    await unchanged('Escape');
    await page.mouse.click(10, 10);
    await unchanged('the backdrop');
    await page.goBack();
    await unchanged('Back');
    await hidePage(page, true);
    await page.waitForTimeout(300);
    await hidePage(page, false);
    await unchanged('a hidden page');
    await page.reload();
    await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
    await enter(page);
    await expect.poll(() => shown(page)).toBe(`${W} x4`);
    await expect(question(page)).toHaveCount(0);
  });

  for (const answer of ['Add', 'Discard'] as const)
    test(`SCAN-172 (b), (f), SCAN-169 (c), (e) / SPEC-020 AC 192, AC 180 (320 x 640): ${answer} by keyboard: an alertdialog named by its question, focus on Add, a long name whole, buttons of 44 px, − off at 1, the number, the answer and then the pause announced; resumed, the count starts at 0`, async ({ page }) => {
      test.setTimeout(150_000);
      await openScan(page, { size: SMALL, cam: FULL_BAR, time: 'fast' });
      const name = "Kai'Sa, Daughter of the Void";
      const opened = await asked(page, 1, KAISA, K);
      const box = asks(page, 3, name);
      await expect(box).toBeVisible();
      await expect(add(page)).toBeFocused();
      await page.waitForTimeout(400); // its entrance
      inside(await rect(box), SMALL, 'the dialog');
      inside(await rect(question(page).getByText(title(3, name))), SMALL, 'the question');
      for (const b of [add(page), discard(page), fewer(page), more(page)]) {
        inside(await rect(b), SMALL, 'a button');
        expect((await rect(b)).height).toBeGreaterThanOrEqual(43.9);
      }
      const cut = await question(page).evaluate((d) =>
        [d, ...d.querySelectorAll('*')].filter((e) => !e.matches('input, .visually-hidden, .cdk-visually-hidden') && getComputedStyle(e).overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1).map((e) => e.className),
      );
      expect(cut, 'text cut off').toEqual([]);
      await expect(number(page)).toHaveAccessibleName('Copies');
      await expect(fewer(page)).toHaveAccessibleName(`One fewer ${name}`);
      await expect(more(page)).toHaveAccessibleName(`One more ${name}`);
      // Down to 1; each change is said politely.
      const politely = (n: number) =>
        expect
          .poll(() => page.evaluate((n) => [...document.querySelectorAll('[aria-live="polite"], [role="status"], output')].some((e) => new RegExp(`(^|\\D)${n}(\\D|$)`).test(e.textContent ?? '')), n), { message: `${n} announced` })
          .toBe(true);
      await fewer(page).focus();
      await page.keyboard.press('Enter');
      await expect(number(page)).toHaveValue('2');
      await politely(2);
      await page.keyboard.press('Enter');
      await expect(number(page)).toHaveValue('1');
      await politely(1);
      await expect(fewer(page)).toHaveAttribute('aria-disabled', 'true');
      await expect(fewer(page)).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(number(page)).toHaveValue('1');
      await more(page).focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
      await expect(number(page)).toHaveValue('3');
      await expect(fewer(page)).not.toHaveAttribute('aria-disabled', 'true');
      await (answer === 'Add' ? add(page) : discard(page)).focus();
      await page.keyboard.press('Enter');
      await expect(question(page)).toHaveCount(0);
      const left = answer === 'Add' ? 4 : 1;
      await expect.poll(() => kept(page)).toBe(`${K} x${left}`);
      await expect(topPause(page)).toBeFocused();
      await expect.poll(() => times(page, PAUSED_LINE, opened)).toBe(1);
      const line = answer === 'Add' ? `Added 3 copies of ${name}.` : `Discarded 3 copies of ${name}.`;
      expect(await times(page, line, opened)).toBe(1);
      const live = (await said(page, 'live', opened)).join(' | ');
      expect(live.indexOf(line), live).toBeLessThan(live.indexOf(PAUSED_LINE));
      if (answer === 'Add') await tipClear(page, SMALL);
      else await expect(tip(page)).toBeVisible();
      // Resumed with the card still there: 3 more, then it asks again.
      await page.keyboard.press('Enter');
      await dialogOpens(page);
      expect(await kept(page)).toBe(`${K} x${left + 3}`);
      await expect(number(page)).toHaveValue('3');
    });

  for (const size of [PHONE, DESKTOP])
    test(`SCAN-172 (b), (c), SCAN-169 (c) / SPEC-020 AC 193, AC 180 (${size.width}): 12 typed and Add: x13, said once, still paused, the Undo notice clear of the tooltip; Undo takes all 12 back and says so once`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page, { size, time: 'fast' });
      const opened = await asked(page);
      const cam = await camState(page);
      await number(page).fill('12');
      await expect(asks(page, 12)).toBeVisible();
      await add(page).click();
      await expect.poll(() => kept(page)).toBe(`${W} x13`);
      await expect(notice(page)).toContainText('Added 12 copies of Wielder of Water.');
      await tipClear(page, size);
      await stillPaused(page, opened, cam);
      expect(await times(page, 'Added 12 copies of Wielder of Water.', opened)).toBe(1);
      await noticeSettled(page);
      const u = await pageNow(page);
      await notice(page).getByRole('button', { name: 'Undo' }).click();
      await expect.poll(() => kept(page)).toBe(`${W} x1`);
      if (size === DESKTOP) expect(await shown(page)).toBe(`${W} x1`);
      await expect.poll(() => times(page, 'Removed 12 copies of Wielder of Water.', u)).toBe(1);
      await expect(pill(page)).toHaveText(PAUSED);
    });

  test('SCAN-172 (b) / SPEC-020 AC 193 (1440): + twice and Add: x6; emptied or 0, Add is off and leaving the field brings the last number back', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { size: DESKTOP, time: 'fast' });
    await asked(page);
    await more(page).click();
    await more(page).click();
    await expect(number(page)).toHaveValue('5');
    for (const none of ['', '0']) {
      await number(page).fill(none);
      await expect(add(page)).toHaveAttribute('aria-disabled', 'true');
      await expect(asks(page, 5)).toBeVisible(); // the question keeps the last number
      await number(page).press('Tab');
      await expect(number(page)).toHaveValue('5');
      await expect(add(page)).not.toHaveAttribute('aria-disabled', 'true');
    }
    expect(await shown(page)).toBe(`${W} x1`);
    await add(page).click();
    await expect.poll(() => shown(page)).toBe(`${W} x6`);
  });

  /** At the top: + is off, says why, and a press does nothing. */
  async function atTop(page: Page, n: number): Promise<void> {
    await expect(number(page)).toHaveValue(String(n));
    await expect(more(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(more(page)).toHaveAccessibleDescription(MAX);
    await more(page).click({ force: true }); // Playwright waits for an aria-disabled button to be enabled
    await expect(number(page)).toHaveValue(String(n));
  }

  test('SCAN-172 (b), (e) / SPEC-020 AC 194 (1440): the row at x93 before the run: + stops at 6 with the 99 text, 50 typed gives 6, Add gives x99; 60 s later still paused with the tooltip; the pause / play button resumes', async ({ page }) => {
    test.setTimeout(150_000);
    await openScan(page, { size: DESKTOP, time: 'fast', kept: [{ p: W, n: 92 }] });
    await asked(page, 93);
    expect(await kept(page)).toBe(`${W} x96`);
    expect(await shown(page)).toBe(`${W} x93`);
    await expect(number(page)).toHaveValue('3');
    for (let i = 0; i < 3; i++) await more(page).click();
    await atTop(page, 6);
    await number(page).fill('50');
    await atTop(page, 6);
    await expect(asks(page, 6)).toBeVisible();
    await add(page).click();
    await expect.poll(() => shown(page)).toBe(`${W} x99`);
    const answered = await pageNow(page);
    await page.waitForTimeout(60_000);
    await expect(pill(page)).toHaveText(PAUSED);
    await expect(tip(page)).toHaveText(TIP);
    expect(await said(page, 'pill', answered)).toEqual([]);
    await topPause(page).click();
    await expect(topPause(page)).toHaveAccessibleName('Pause scanning');
    await expect(tip(page)).toHaveCount(0);
    await expect(pill(page)).toHaveText(AT_99, { timeout: 10_000 });
  });

  for (const answer of ['Add', 'Discard'] as const)
    test(`SCAN-172 (b), (e) / SPEC-020 AC 194 (1440): the row at x96 before the run (x99 after it): the dialog still asks, + is off at 3; ${answer} gives x${answer === 'Add' ? 99 : 96}${answer === 'Discard' ? ', still paused with the tooltip 60 s later' : ''}`, async ({ page }) => {
      test.setTimeout(150_000);
      await openScan(page, { size: DESKTOP, time: 'fast', kept: [{ p: W, n: 95 }] });
      await asked(page, 96);
      expect(await kept(page)).toBe(`${W} x99`);
      expect(await shown(page)).toBe(`${W} x96`);
      await atTop(page, 3);
      const want = `${W} x${answer === 'Add' ? 99 : 96}`;
      await (answer === 'Add' ? add(page) : discard(page)).click();
      await expect.poll(() => shown(page)).toBe(want);
      if (answer === 'Discard') await page.waitForTimeout(60_000);
      await expect(pill(page)).toHaveText(PAUSED);
      await expect(tip(page)).toHaveText(TIP);
      expect(await kept(page)).toBe(want);
    });

  test('SCAN-172 (a), SCAN-167 (d) / SPEC-020 AC 194 (1440): the row at x97 before the run: x99 after two copies, then "Card already scanned." with no button, and no dialog', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { size: DESKTOP, time: 'fast', kept: [{ p: W, n: 96 }] });
    await reads(page, `${W} x99`, await lock(page, WIELDER, `${W} x97`));
    await expect(pill(page)).toHaveText(AT_99, { timeout: 10_000 });
    await page.waitForTimeout(6000);
    await expect(pill(page)).toHaveText(AT_99);
    await expect(extraPause(page)).toHaveCount(0);
    expect(await shown(page)).toBe(`${W} x99`);
    expect(await said(page, 'dialog', 0)).toEqual([]);
  });

  const scanKeys = (page: Page) => page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('rift.scan-list.')));

  test('SCAN-172 (d), SCAN-004 / SPEC-020 AC 195 (1440): the account signs out in another tab: the scanner and its dialog are both gone, and nothing was added', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { size: DESKTOP, time: 'fast' });
    await asked(page);
    // The other tab's sign-out removes the account's records, the sync log first (as in camera-scan-h1229, AC 38).
    const other = await page.context().newPage();
    await other.goto(STATIC_PAGE);
    await other.evaluate((k) => localStorage.removeItem(k), STORAGE_KEYS.syncLog);
    await expect(screen(page)).toHaveCount(0);
    await expect(question(page)).toHaveCount(0);
    await page.waitForTimeout(600); // time to open again
    await expect(question(page)).toHaveCount(0);
    expect(await scanKeys(page)).toEqual([]);
    await other.close();
  });

  test('SCAN-172 (d), SCAN-004 / SPEC-020 AC 195 (1440): the page is left through the history: the scanner and its dialog are both gone, and nothing was added', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { size: DESKTOP, time: 'fast', fromDecks: true });
    await asked(page);
    // Past the entries of the dialog and the scanner, to /decks.
    await page.evaluate(() => history.go(-3));
    await expect(page).toHaveURL(/\/decks/);
    await expect(screen(page)).toHaveCount(0);
    await expect(question(page)).toHaveCount(0);
    await page.waitForTimeout(600); // time to open again
    await expect(question(page)).toHaveCount(0);
    expect(await scanKeys(page)).toEqual([]);
  });

  test('SCAN-172 (d) / SPEC-020 AC 195 (1440): the camera fails under the dialog: the focus stays in it and a number can still be typed; after Add the list is right and the error has the focus', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { size: DESKTOP, time: 'fast' });
    await asked(page);
    await number(page).focus();
    await page.evaluate(() => {
      const v = document.querySelector('app-scan-screen video') as HTMLVideoElement;
      (v.srcObject as MediaStream).getVideoTracks()[0].dispatchEvent(new Event('ended'));
    });
    const error = screen(page).locator('.error-message');
    await expect(error).toBeVisible();
    await page.waitForTimeout(300); // the error takes the focus after the next render, if it does
    await expect(number(page)).toBeFocused();
    await page.keyboard.press('5');
    await expect(asks(page, 5)).toBeVisible();
    await add(page).click();
    await expect(question(page)).toHaveCount(0);
    await expect.poll(() => kept(page)).toBe(`${W} x6`);
    await expect(error).toBeFocused();
  });

  test('SCAN-172 (e) / SPEC-020 AC 195 (1440): the page hidden and shown, Add pressed before the camera is back: the pause / play button has the focus once it is back', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { size: DESKTOP, time: 'fast' });
    await asked(page);
    await page.evaluate(() => ((window as unknown as { __cam: { openMs: number } }).__cam.openMs = 4000));
    await hidePage(page, true);
    await expect(topPause(page)).toHaveCount(0);
    await hidePage(page, false);
    await add(page).click();
    await expect(question(page)).toHaveCount(0);
    await expect(topPause(page), 'answered before the camera was back').toHaveCount(0);
    await expect(topPause(page)).toBeVisible({ timeout: 30_000 });
    await expect(topPause(page)).toBeFocused();
    await expect(topPause(page)).toHaveAccessibleName('Resume scanning');
    expect(await kept(page)).toBe(`${W} x4`);
  });

  test('SCAN-172 (c) / SPEC-020 AC 195 (1440): another card removed just before the pause, its Undo pressed over the open dialog, then Add: both cards are on the list, and the Undo of that Add keeps the other one', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { size: DESKTOP, time: 'fast', kept: [{ p: V, n: 5 }] });
    await reads(page, `${W} x3, ${V} x5`, await lock(page, WIELDER, `${W} x1, ${V} x5`));
    await screen(page).locator('.row').filter({ hasText: V }).locator('.step.remove').click();
    await dialogOpens(page);
    expect(await shown(page)).toBe(`${W} x1`);
    // Its notice (10 s) lies above the dialog.
    await page.locator('mat-snack-bar-container').getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => shown(page)).toBe(`${W} x1, ${V} x5`);
    await expect(asks(page, 3)).toBeVisible();
    await add(page).click();
    await expect(question(page)).toHaveCount(0);
    await expect.poll(() => shown(page)).toBe(`${W} x4, ${V} x5`);
    await expect.poll(() => kept(page)).toBe(`${W} x4, ${V} x5`);
    await noticeSettled(page);
    await notice(page).getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => shown(page)).toBe(`${W} x1, ${V} x5`);
  });

  /** Another card (V) removed just before the pause, its Undo pressed over the open dialog. */
  async function putBackOverDialog(page: Page): Promise<void> {
    await openScan(page, { size: DESKTOP, time: 'fast', kept: [{ p: V, n: 5 }] });
    await reads(page, `${W} x3, ${V} x5`, await lock(page, WIELDER, `${W} x1, ${V} x5`));
    await screen(page).locator('.row').filter({ hasText: V }).locator('.step.remove').click();
    await dialogOpens(page);
    await page.locator('mat-snack-bar-container').getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => shown(page)).toBe(`${W} x1, ${V} x5`);
    await expect(asks(page, 3)).toBeVisible();
  }
  async function afterReload(page: Page, want: string): Promise<void> {
    await page.reload();
    await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
    await enter(page);
    await expect.poll(() => shown(page)).toBe(want);
    await expect(question(page)).toHaveCount(0);
  }

  test('H-1782 / SCAN-063, SCAN-172 (d) (1440): another card put back by its Undo over the open dialog, then a reload before the answer: the list has both cards, the 3 copies on it', async ({ page }) => {
    test.setTimeout(150_000);
    await putBackOverDialog(page);
    await expect.poll(() => kept(page)).toBe(`${W} x4, ${V} x5`);
    await afterReload(page, `${W} x4, ${V} x5`);
  });

  for (const [answer, want] of [
    ['Add at 2', `${W} x3, ${V} x5`],
    ['Discard', `${W} x1, ${V} x5`],
  ] as const)
    test(`H-1782 / SCAN-063, SCAN-172 (c) (1440): another card put back by its Undo over the open dialog, then ${answer}: the list and the kept list read ${want}, also after a reload`, async ({ page }) => {
      test.setTimeout(150_000);
      await putBackOverDialog(page);
      if (answer === 'Discard') await discard(page).click();
      else {
        await fewer(page).click();
        await add(page).click();
      }
      await expect(question(page)).toHaveCount(0);
      await expect.poll(() => shown(page)).toBe(want);
      await expect.poll(() => kept(page)).toBe(want);
      await afterReload(page, want);
    });

  for (const over of ['Is this the right card?', 'Change printing', 'the extra copy dialog'] as const)
    test(`H-1782, H-1755 / SCAN-004 (1440): the account signs out in another tab with ${over} open over the scanner: both are gone, nothing is kept, and one Back leaves the page`, async ({ page }) => {
      test.setTimeout(120_000);
      const extra = over === 'the extra copy dialog';
      await openScan(page, { size: DESKTOP, fromDecks: true, time: extra ? 'fast' : 'still', confidence: over === 'Is this the right card?' ? 75 : 90 });
      if (extra) await asked(page);
      else if (over === 'Change printing') {
        await lock(page, WIELDER, `${W} x1`);
        await screen(page).locator('.row .row-change').click();
      } else await show(page, { code: WIELDER.code, name: KAISA.name }); // the picker opens by itself
      const top = extra ? question(page) : page.getByRole('dialog', { name: over });
      await expect(top).toBeVisible({ timeout: 30_000 });
      const other = await page.context().newPage();
      await other.goto(STATIC_PAGE);
      await other.evaluate((k) => localStorage.removeItem(k), STORAGE_KEYS.syncLog);
      await expect(screen(page)).toHaveCount(0);
      await expect(top).toHaveCount(0);
      await page.waitForTimeout(600); // time to open again, and for the history steps
      await expect(page.locator('mat-dialog-container')).toHaveCount(0);
      expect(await scanKeys(page)).toEqual([]);
      await other.close();
      expect(new URL(page.url()).pathname).toBe('/collection');
      await page.goBack();
      await expect(page).toHaveURL(/\/decks/);
    });

  for (const what of ['− twice (x2)', 'one copy ticked foil'] as const)
    test(`SCAN-172 (c) / SPEC-020 AC 195 (1440): Add at 3 (x4), then ${what}: Undo leaves the unmarked row at x1, as before that Add`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page, { size: DESKTOP, time: 'fast' });
      await asked(page);
      await add(page).click();
      await expect.poll(() => shown(page)).toBe(`${W} x4`);
      if (what === 'one copy ticked foil') {
        await foilBox(page).check();
        await expect.poll(() => shown(page)).toBe(`${W} FOIL x1, ${W} x3`);
      } else {
        await screen(page).locator('.step.fewer').click();
        await screen(page).locator('.step.fewer').click();
        await expect.poll(() => shown(page)).toBe(`${W} x2`);
      }
      await noticeSettled(page);
      await notice(page).getByRole('button', { name: 'Undo' }).click();
      await expect(notice(page)).toHaveCount(0);
      expect((await shown(page)).split(', ')).toContain(`${W} x1`);
    });
});

test.describe('SPEC-020 0.8.0 Change printing with two rows of the card in view (SCAN-168 (a))', () => {
  for (const [which, row, moved, want] of [
    ['foil row, which the strip does not show', '.row--foil', `${J} x1, ${ALT} x1`, `${J} x2, ${ALT} x1`],
    ['unmarked row, which the strip shows', '.row:not(.row--foil)', `${J} FOIL x1, ${ALT} x1`, `${J} FOIL x1, ${ALT} x2`],
  ] as const)
    test(`SCAN-168 (a) / SPEC-020 AC 196 (1440): Change printing of the ${which}: the next extra copy makes it ${want}`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page, { size: DESKTOP, kept: [{ p: J, n: 1, f: 1 }] });
      const t0 = await lock(page, JINX, `${J} FOIL x1, ${J} x1`);
      await expect(foilBox(page)).not.toBeChecked();
      await changePrinting(page, row, ALT);
      await reads(page, want, await reads(page, moved, t0));
    });
});

/**
 * SCAN-171 (f) / AC 189: how often a still card counts as moved, and how often a same-card swap does not, for `resetTiles` 2, 3
 * and 4, in the app itself, with its own 3 s countdown (its looks are slower in the last second, which is a full scan). With
 * `extraCopiesMax` 1 every extra copy answers one question: another copy follows only when something counted as movement since the
 * last one; else scanning pauses and its dialog opens. For a swap during the message it is 2, and the copy after the swap is
 * followed by a new message (moved) or by the dialog. SCAN-150's limit on moves is lifted; it does not change what counts.
 */
test.describe('SPEC-020 AC 189, the measurement on the simulated camera (AC189=1)', () => {
  test.skip(!process.env['AC189'], 'measurement: set AC189=1');
  const WATCH_MS = Number(process.env['AC189_MS'] ?? 10_000);
  const SWAPS = Number(process.env['AC189_SWAPS'] ?? 10);
  const table: Record<string, string | number>[] = [];
  const add = (row: Record<string, string | number>) => {
    table.push(row);
    console.log(`AC 189 ${JSON.stringify(row)}`);
  };
  test.afterAll(() => {
    if (!table.length) return;
    console.table(table);
    console.log(
      'AC 189, note: simulated camera, no real phone. The countdown is the real 3 s; the 2 s of the message are 0.1 s (1 s for the swaps laid during it). ' +
        'false_resets counts at most one for each countdown watched. Hand-held, "missed" is a lower bound: the shake counts as movement too, so a missed swap can pass as seen.',
    );
  });

  /** Opens the screen with the measurement's tuning; returns the app's own `resetTiles`. */
  async function measuring(page: Page, resetTiles: number): Promise<number> {
    await openScan(page);
    const own = await page.evaluate(() => {
      type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
      const ng = (window as unknown as { ng: { getComponent(e: Element | null): Any } }).ng;
      return ng.getComponent(document.querySelector('app-scan-screen'))['decider']['t']['picture']['resetTiles'] as number;
    });
    await tune(page, { resetTiles, movesMax: 1000 });
    return own;
  }

  /**
   * `card` laid as a new one, then either `swaps` same-card swaps by a hand (the first half in the countdown, the rest during the
   * message) or `watchMs` of really watched lying still. A picker, or no next step for 20 s, ends the row with a `note`.
   */
  const run = (page: Page, o: { card: FakeCard; shake: number; light: FakeCamState['light']; swaps?: number; rough?: boolean; watchMs?: number }) =>
    page.evaluate(
      async ({ key, o, paused }) => {
        type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
        const w = window as unknown as { __cam: FakeCamState; ng: { getComponent(e: Element | null): Any } };
        const cam = w.__cam;
        const row = o.card.code!.replace(' • ', '-');
        const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
        const el = (s: string) => document.querySelector(s) as HTMLElement | null;
        const pill = () => el('app-scan-screen .pill')?.textContent?.trim();
        const asks = () => !!el('app-scan-extra-dialog .extra-discard');
        const message = () => !!el('app-scan-screen .extra-pause');
        const count = () =>
          ((JSON.parse(sessionStorage.getItem(key) ?? '{}') as { lines?: { p: string; n: number }[] }).lines ?? []).filter((l) => l.p === row).reduce((n, l) => n + l.n, 0);
        const wait = async (ok: () => boolean, ms = 20_000) => {
          const end = performance.now() + ms;
          while (!ok()) {
            if (el('app-scan-picker')) throw new Error('picker opened');
            if (performance.now() > end) throw new Error(`stuck at x${count()}, the pill says "${pill()}"`);
            await sleep(10);
          }
        };
        const set = (extraCopiesMax: number, extraCopyMs: number) => Object.assign(w.ng.getComponent(el('app-scan-screen'))['decider']['t'], { extraCopiesMax, extraCopyMs });
        const resume = async () => {
          await wait(() => !el('app-scan-extra-dialog') && pill() === paused);
          await sleep(100);
          el('app-scan-screen .round.pause')!.click();
        };
        /** The dialog answered, scanning resumed, and the next copy added: the count starts at 0 before that one. */
        const goOn = async () => {
          el('app-scan-extra-dialog .extra-discard')!.click();
          await wait(() => !el('app-scan-extra-dialog'));
          await sleep(100);
          const n = count();
          await resume();
          await wait(() => count() > n);
        };
        const swap = () => {
          const off = () => (o.rough ? (Math.random() * 2 - 1) * 0.04 : 0);
          cam.pass = { from: performance.now(), ms: 250, card: { ...o.card }, held: { x: off(), y: off(), scale: 1 } };
        };
        let [moved, tries, watched, note] = [0, 0, 0, ''];
        try {
          set(1, 100);
          cam.shake = o.shake;
          cam.light = o.light;
          cam.held = { x: 0, y: 0, scale: 1 };
          cam.card = { ...o.card };
          await wait(() => count() >= 2, 40_000); // the lock, and the first extra copy
          const early = Math.ceil((o.swaps ?? 0) / 2);
          while (o.swaps ? tries < early : watched < (o.watchMs ?? 0)) {
            const n = count();
            const t = performance.now();
            if (o.swaps) {
              await sleep(200 + Math.random() * 2300);
              swap();
            }
            // Another copy: something counted as movement since the last one. The dialog: nothing did.
            await wait(() => count() > n || asks());
            watched += performance.now() - t;
            tries++;
            if (count() > n) moved++;
            else await goOn();
          }
          if (o.swaps) set(2, 1000);
          while (o.swaps && tries < o.swaps) {
            // One extra copy so far: its message shows after the countdown.
            await wait(message);
            const n = count();
            const t = performance.now();
            await sleep(100);
            swap();
            await wait(() => count() > n && !message());
            await wait(() => message() || asks());
            watched += performance.now() - t;
            tries++;
            if (message()) moved++;
            else await goOn();
          }
        } catch (e) {
          // This row ends here; the screen is made ready for the next one.
          note = (e as Error).message;
          (el('app-scan-picker .skip') ?? el('app-scan-extra-dialog .extra-discard'))?.click();
          await sleep(1000);
          if (pill() === paused) el('app-scan-screen .round.pause')?.click();
        }
        return { moved, tries, watched_s: Number((watched / 1000).toFixed(1)), note };
      },
      { key: KEPT_KEY, o, paused: PAUSED },
    );
  /** A picker is only noted; a run that got stuck fails, after the other rows. */
  const notStuck = (note: string, what: string) => expect.soft(note, what).not.toContain('stuck');

  for (const resetTiles of [2, 3, 4]) {
    test(`SCAN-171 (d), (f) / SPEC-020 AC 189: false resets a minute with resetTiles ${resetTiles}: a still card under a steady light, a torch and a passing shadow, and hand-held`, async ({ page }) => {
      test.setTimeout(120_000 + 4 * (60_000 + 2.5 * WATCH_MS));
      const own = await measuring(page, resetTiles);
      for (const [what, card, light, shake] of [
        ['steady light', WIELDER, 'steady', 0],
        ['torch', KAISA, 'torch', 0],
        ['passing shadow', VIKTOR, 'shadow', 0],
        ['steady light, hand-held', MISTRESS, 'steady', 0.01],
      ] as const) {
        const { moved, watched_s, note } = await run(page, { card, light, shake, watchMs: WATCH_MS });
        add({ resetTiles, what, watched_s, false_resets: moved, a_minute: watched_s ? Number(((moved * 60) / watched_s).toFixed(1)) : '', swaps: '', missed: '', note });
        notStuck(note, what);
        // The value kept: none on a stand under a steady light or a torch, over the whole time.
        if (resetTiles === own && !shake && light !== 'shadow') {
          expect.soft(moved, `${what} with the value kept`).toBe(0);
          expect.soft(watched_s * 1000, `${what}: watched`).toBeGreaterThanOrEqual(WATCH_MS);
        }
      }
    });

    test(`SCAN-171 (d), (f) / SPEC-020 AC 189: missed same-card swaps with resetTiles ${resetTiles}: ${4 * SWAPS} by a hand of 0.25 s, half in the countdown and half during the message, neat and rough, on a stand and hand-held`, async ({ page }) => {
      test.setTimeout(120_000 + 4 * (60_000 + 15_000 * SWAPS));
      await measuring(page, resetTiles);
      // Cards with no Alt Art twin: an unsure "a" would open the picker.
      for (const [what, card, rough, shake] of [
        ['neat, on a stand', WIELDER, false, 0],
        ['rough, on a stand', APPLIED, true, 0],
        ['neat, hand-held', SWARM, false, 0.01],
        ['rough, hand-held', FARRON, true, 0.01],
      ] as const) {
        const { moved, tries, watched_s, note } = await run(page, { card, rough, shake, light: 'steady', swaps: SWAPS });
        add({ resetTiles, what, watched_s, false_resets: '', a_minute: '', swaps: tries, missed: tries - moved, note });
        notStuck(note, what);
      }
    });
  }
});
