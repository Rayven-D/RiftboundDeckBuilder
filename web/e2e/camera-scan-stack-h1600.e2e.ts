/**
 * H-1600, H-1552, H-1575 (SPEC-020 0.4.1 SCAN-150 to SCAN-156, ACs 150 to 157): cards scanned as a pile, on the fake camera
 * with the real self-hosted reader. Each card is laid on the one before, whose printed code peeks out below it. The same
 * rules as pure tests, and the random run of AC 158: `src/app/shared/scan/scan-stack.spec.ts`.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { attachScanLog, installFakeCamera, installHeldReader, installScanLog, pageNow, readerCalls, type FakeCard } from './fake-camera';
import { buildRealSeed } from './real-cards';

const PHONE = { width: 390, height: 844 };
const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';
const SAME = 'Card already scanned.';

const KAISA: FakeCard = { code: 'OGN • 247/298', name: ['Daughter of the Void'] };
const VIKTOR: FakeCard = { code: 'OGN • 265/298', name: ['Herald of the Arcane'] };
const JINX: FakeCard = { code: 'OGN • 030a/298', name: ['Jinx', 'DEMOLITIONIST'] };
const MISTRESS: FakeCard = { code: 'SFD • 203/221', name: ['Battle Mistress'] };
const YI: FakeCard = { code: 'UNL • 113a/219', name: ['Master Yi', 'TEMPERED'] };
const ALTAR: FakeCard = { code: 'OGN • 275/298', name: ['Altar to Unity'], turn: 'cw' };
const GROVE: FakeCard = { code: 'OGN • 280/298', name: ['Grove of the God-Willow'], turn: 'ccw' };
const TOMB: FakeCard = { code: 'OGN • 281/298', name: ['Hallowed Tomb'], turn: 'cw' };
const HILLOCK: FakeCard = { code: 'OGN • 297/298', name: ['Windswept Hillock'], turn: 'ccw' };
const lineOf = (c: FakeCard, n = 1) => `${c.code!.replace(' • ', '-')} x${n}`;

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});
test.afterEach(async ({ page }, info) => attachScanLog(page, info));

const screen = (page: Page) => page.locator('app-scan-screen');
const list = (page: Page): Promise<string[]> =>
  page.evaluate((key) => {
    const lines = (JSON.parse(sessionStorage.getItem(key) ?? '{}') as { lines?: { p: string; n: number }[] }).lines ?? [];
    return lines.map((l) => `${l.p} x${l.n}`).sort();
  }, KEPT_KEY);

async function openScan(page: Page, o: { size?: typeof PHONE; open?: boolean; shake?: number; /** The card follows the guide box: the player frames it again. */ follow?: boolean; kept?: { p: string; n: number }[]; confidence?: number } = {}): Promise<void> {
  await blockFirebase(page.context());
  await installHeldReader(page, { hold: 'none', confidence: o.confidence ?? 90 });
  await installFakeCamera(page, { fixed: !o.follow, shake: o.shake ?? 0 });
  // What the pill says, on the page clock.
  await page.addInitScript(() => {
    const pills: { t: number; v: string }[] = [];
    (window as unknown as { __pills: unknown }).__pills = pills;
    setInterval(() => {
      const v = document.querySelector('app-scan-screen .pill')?.textContent?.trim() ?? '';
      if (pills.at(-1)?.v !== v) pills.push({ t: performance.now(), v });
    }, 10);
  });
  await page.setViewportSize(o.size ?? PHONE);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  if (o.kept) await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [KEPT_KEY, JSON.stringify({ v: 1, lines: o.kept })] as const);
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await expect(screen(page).locator('.pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  await installScanLog(page);
  if (o.open) {
    await screen(page).locator('.toggle').click();
    await page.waitForTimeout(400);
  }
}

/** Lays `card` on `under`; returns when (page clock). */
const lay = (page: Page, card: FakeCard, under: FakeCard | null): Promise<number> =>
  page.evaluate((c) => {
    (window as unknown as { __cam: { card: unknown } }).__cam.card = c;
    return performance.now();
  }, under ? { ...card, under } : card);

/** When the last lock was added to the list (the decider's locks in the countdown are logged twice: waiting, then added). */
const lastLock = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { __scanLog: { t: number; m: string }[] }).__scanLog.filter((e) => e.m === 'lock').at(-1)!.t);

/** Waits for the list line `want`; returns when its lock was made. */
async function added(page: Page, want: string, timeout = 15_000): Promise<number> {
  await expect.poll(() => list(page), { timeout, intervals: [30] }).toContain(want);
  return lastLock(page);
}

async function until(page: Page, t: number): Promise<void> {
  const now = await pageNow(page);
  if (t > now) await page.waitForTimeout(t - now);
}

/** How long the pill said "Card already scanned." between two times. */
const noticed = (page: Page, from: number, to: number): Promise<number> =>
  page.evaluate(
    ([from, to, same]) => {
      const pills = (window as unknown as { __pills: { t: number; v: string }[] }).__pills;
      return pills.reduce((sum, p, i) => (p.v === same ? sum + Math.max(0, Math.min(to, pills[i + 1]?.t ?? to) - Math.max(from, p.t)) : sum), 0);
    },
    [from, to, SAME] as const,
  );

const noQuestion = (page: Page) => expect(page.getByRole('dialog', { name: 'Is this the right card?' })).toHaveCount(0);

/** AC 157: units and Battlefields in every pairing, each laid this long after the last one was added. */
const PILE: readonly (readonly [card: FakeCard, afterMs: number])[] = [
  [KAISA, 0],
  [VIKTOR, 500], // a unit on a unit, in the countdown
  [ALTAR, 1500], // a Battlefield on a unit
  [GROVE, 1000], // a Battlefield on a Battlefield
  [JINX, 2500], // a unit on a Battlefield
  [HILLOCK, 3500], // after the countdown
  [TOMB, 4500],
  [MISTRESS, 6000],
];

/** AC 157: 20 cards, units (U) and Battlefields (B) in every pairing, each laid this long after the last one was added. */
const unit = (code: string, name: string): FakeCard => ({ code, name: [name] });
const field = (code: string, name: string, turn: 'cw' | 'ccw'): FakeCard => ({ code, name: [name], turn });
const PILE_20: readonly (readonly [card: FakeCard, afterMs: number])[] = [
  [KAISA, 0],
  [unit('VEN • 055/166', 'Applied Researchers'), 400], // U on U, in the countdown
  [ALTAR, 1000], // B on U
  [field('OGN • 277/298', 'Back-Alley Bar', 'cw'), 1600], // B on B
  [VIKTOR, 2200], // U on B
  [unit('RAD • 080/167', 'Bloodscent Swarm'), 3500], // after the countdown
  [GROVE, 5000],
  [field('OGN • 288/298', 'Startipped Peak', 'cw'), 3500],
  [unit('OGN • 015/298', 'Captain Farron'), 4500],
  [unit('UNL • 102/219', 'Crowd Favorite'), 600],
  [unit('RAD • 125/167', 'Dune Devourer'), 1400],
  [TOMB, 2600],
  [unit('OGN • 059/298', 'Eclipse Herald'), 800],
  [HILLOCK, 1800],
  [field('OGN • 293/298', 'The Grand Plaza', 'ccw'), 400],
  [unit('SFD • 137/221', 'Harpoon Squad'), 10_000], // one long wait
  [unit('OGN • 070/298', 'Mageseeker Warden'), 1200],
  [field('OGN • 284/298', 'Obelisk of Power', 'cw'), 4000],
  [unit('VEN • 006/166', 'Oasis Raider'), 2000],
  [MISTRESS, 2800],
];
const sheetOf = (page: Page) => page.getByRole('dialog', { name: 'Is this the right card?' });

test.describe('SPEC-020 0.4.1 cards scanned as a pile (H-1600)', () => {
  for (const shake of [0, 0.01])
    for (const open of [false, true])
      test(`AC 157 / SCAN-150 to SCAN-155 (390, ${shake ? 'hand-held: it shakes up to 1 % of the box' : 'on a stand'}, the list ${open ? 'open' : 'closed'}): 8 cards laid one on another, in the countdown and after it: each is added once, in order, with no press and no question`, async ({ page }) => {
        test.setTimeout(180_000);
        await openScan(page, { open, shake });
        const lines: string[] = [];
        let under: FakeCard | null = null;
        let t0 = 0;
        for (const [card, after] of PILE) {
          await until(page, t0 + after);
          const laid = await lay(page, card, under);
          lines.push(lineOf(card));
          const before = t0;
          t0 = await added(page, lineOf(card));
          if (before) expect(t0 - before, 'never before the countdown ends').toBeGreaterThanOrEqual(2950);
          // SCAN-154: the notice goes with the card (three picture checks), it does not stay until the new one is read.
          expect(await noticed(page, laid, t0)).toBeLessThan(600);
          expect(await list(page)).toEqual([...lines].sort());
          await noQuestion(page);
          under = card;
        }
        await page.waitForTimeout(5000); // the last one lies there
        expect(await list(page)).toEqual([...lines].sort());
      });

  for (const [size, open] of [
    [PHONE, false],
    [{ width: 360, height: 640 }, false],
    [{ width: 320, height: 640 }, false],
    [PHONE, true],
  ] as const)
    test(`AC 157 / SCAN-150 to SCAN-156 (${size.width} x ${size.height}, on a stand, the list ${open ? 'open' : 'closed'}): a pile of 20 cards, laid in the countdown and after it: at most 2 missed, none added wrongly, none twice`, async ({ page }) => {
      test.setTimeout(420_000);
      await openScan(page, { size, open });
      const missed: string[] = [];
      const miss = (c: FakeCard, why: string) => void missed.push(`${lineOf(c)}: ${why}`);
      let under: FakeCard | null = null;
      let t0 = 0;
      for (const [card, after] of PILE_20) {
        await until(page, t0 + after);
        // The name check of the card before may still ask: that card needed a press.
        if (await sheetOf(page).count()) {
          miss(under!, 'a question');
          await sheetOf(page).getByRole('button', { name: 'Skip' }).click();
          await expect(sheetOf(page)).toHaveCount(0);
        }
        const laid = await lay(page, card, under);
        let got = '';
        while (!got && (await pageNow(page)) - laid < 15_000) {
          if ((await list(page)).includes(lineOf(card))) got = 'added';
          else if (await sheetOf(page).count()) got = 'a question';
          else await page.waitForTimeout(30);
        }
        if (got === 'added') t0 = await lastLock(page);
        else {
          miss(card, got || 'not added');
          if (got) {
            await sheetOf(page).getByRole('button', { name: 'Skip' }).click();
            await expect(sheetOf(page)).toHaveCount(0);
          }
          t0 = await pageNow(page);
        }
        // SCAN-154: never "already scanned" over another card for longer than a check.
        expect(await noticed(page, laid, t0), lineOf(card)).toBeLessThan(600);
        under = card;
      }
      await page.waitForTimeout(5000); // the last one lies there
      if (await sheetOf(page).count()) miss(under!, 'a question');
      console.log(`AC 157 ${size.width}x${size.height} ${open ? 'open' : 'closed'}: ${missed.length} of 20 missed ${missed.join('; ')}`);
      const lines = await list(page);
      const placed = PILE_20.map(([c]) => lineOf(c));
      expect(lines.filter((l) => !placed.includes(l)), 'a wrong card, or one added twice').toEqual([]);
      expect(missed.length, missed.join('; ')).toBeLessThanOrEqual(2);
      expect(lines.length).toBeGreaterThanOrEqual(18);
    });

  test('AC 157 / SCAN-150, SCAN-151 a card laid on 10 s and 30 s after the last one was added is added by itself', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page);
    await lay(page, KAISA, null);
    let t0 = await added(page, lineOf(KAISA));
    for (const [card, under, after] of [
      [ALTAR, KAISA, 10_000],
      [GROVE, ALTAR, 30_000],
    ] as const) {
      await until(page, t0 + after);
      await expect(screen(page).locator('.pill')).toHaveText(SAME);
      const laid = await lay(page, card, under);
      t0 = await added(page, lineOf(card));
      expect(t0 - laid).toBeLessThan(6000);
      expect(await noticed(page, laid, t0)).toBeLessThan(600);
    }
    expect(await list(page)).toEqual([lineOf(KAISA), lineOf(ALTAR), lineOf(GROVE)].sort());
  });

  test('AC 157 / SCAN-025 (H-1604, 390): an alt art whose small `a` reads as a digit (UNL 1132/219), unsure: UNL-113a/219 is added, not the plain card; the plain card laid on it is added as itself', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, { confidence: 20 });
    await lay(page, { ...YI, code: 'UNL • 1132/219' }, null);
    await added(page, 'UNL-113a/219 x1');
    await until(page, (await lastLock(page)) + 4000);
    expect(await list(page)).toEqual(['UNL-113a/219 x1']);
    await noQuestion(page);
    await lay(page, KAISA, YI);
    await added(page, lineOf(KAISA));
    await lay(page, { ...YI, code: 'UNL • 113/219' }, KAISA);
    await added(page, 'UNL-113/219 x1');
    await page.waitForTimeout(2000);
    expect(await list(page)).toEqual(['UNL-113a/219 x1', 'UNL-113/219 x1', lineOf(KAISA)].sort());
    await noQuestion(page);
  });

  test('AC 152 / SCAN-152 A, B, A: the first card laid on again is a second copy, by itself', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page);
    await lay(page, KAISA, null);
    await added(page, lineOf(KAISA));
    await lay(page, ALTAR, KAISA);
    const t0 = await added(page, lineOf(ALTAR));
    await until(page, t0 + 1000);
    await lay(page, KAISA, ALTAR);
    await added(page, lineOf(KAISA, 2));
    await page.waitForTimeout(4000);
    expect(await list(page)).toEqual([lineOf(KAISA, 2), lineOf(ALTAR)].sort());
    await noQuestion(page);
  });

  for (const [what, top, under, most] of [
    ['a unit on a unit', VIKTOR, KAISA, 11],
    ['a Battlefield on a Battlefield', GROVE, ALTAR, 13],
  ] as const)
    test(`AC 150, AC 152, AC 156 / SCAN-150, SCAN-152, SCAN-156 ${what} left lying 30 s, the lower one's code peeking out, a hand over it twice: nothing is added or asked, one read at a time, at most ${most} in the first 10 s`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page);
      await lay(page, under, null);
      await added(page, lineOf(under));
      await lay(page, top, under);
      const t0 = await added(page, lineOf(top));
      await until(page, t0 + 10_000);
      // SCAN-150: at most 11 while each check finds the card. This Battlefield's name is not readable: a check that misses is followed by the next at once.
      expect((await readerCalls(page, t0 + 250, t0 + 10_000)).maxInFlight).toBe(1);
      const starts = (await readerCalls(page, t0 + 250, t0 + 10_000)).starts.length;
      expect(starts).toBeGreaterThanOrEqual(6);
      expect(starts).toBeLessThanOrEqual(most);
      for (const ms of [300, 700]) {
        const cover = (on: boolean) => page.evaluate((v) => void ((window as unknown as { __cam: { cover: boolean } }).__cam.cover = v), on);
        await cover(true);
        await page.waitForTimeout(ms);
        await cover(false);
        await page.waitForTimeout(3000);
      }
      await until(page, t0 + 30_000);
      expect(await list(page)).toEqual([lineOf(under), lineOf(top)].sort());
      await noQuestion(page);
      await expect(screen(page).locator('.pill')).toHaveText(SAME);
    });

  for (const at of [400, 1900])
    test(`AC 153 / SCAN-153, H-1552 (390, the list open): a card laid on ${at / 1000} s after the first one was added, its new row in the list, is added`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page, { open: true });
      await lay(page, KAISA, null);
      const t0 = await added(page, lineOf(KAISA));
      await until(page, t0 + at);
      await lay(page, VIKTOR, KAISA);
      expect((await added(page, lineOf(VIKTOR))) - t0).toBeLessThan(6000);
      await page.waitForTimeout(6000);
      expect(await list(page)).toEqual([lineOf(KAISA), lineOf(VIKTOR)].sort());
    });

  for (const at of [400, 1900])
    test(`AC 153 / SCAN-153, H-1552 (390): the window gets lower as the first card is added, which moves the guide box; a card laid on ${at / 1000} s after it is added`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page, { follow: true });
      const height = () => screen(page).locator('.guide').evaluate((e) => e.getBoundingClientRect().height);
      const before = await height();
      await lay(page, KAISA, null);
      const t0 = await added(page, lineOf(KAISA));
      await page.setViewportSize({ width: 390, height: 700 });
      expect(before - (await height())).toBeGreaterThan(20);
      await until(page, t0 + at);
      await lay(page, VIKTOR, KAISA);
      expect((await added(page, lineOf(VIKTOR))) - t0).toBeLessThan(6000);
      await page.waitForTimeout(6000);
      expect(await list(page)).toEqual([lineOf(KAISA), lineOf(VIKTOR)].sort());
    });

  for (const rows of [0, 1, 3])
    test(`AC 153 / SCAN-153, H-1575 (390, the list open with ${rows} other rows): a card swapped in while the name-only picker is open is added within 1 s of the countdown's end`, async ({ page }) => {
      test.setTimeout(90_000);
      const kept = ['OGN-030/298', 'OGN-030a/298', 'SFD-203/221'].slice(0, rows).map((p) => ({ p, n: 1 }));
      await openScan(page, { open: true, kept });
      await lay(page, { ...VIKTOR, code: null }, null);
      const sheet = page.getByRole('dialog', { name: 'Is this the right card?' });
      await expect(sheet).toBeVisible({ timeout: 20_000 }); // SCAN-155 (d): after 6 s
      await lay(page, KAISA, null);
      await page.waitForTimeout(500);
      const chosen = await pageNow(page);
      await sheet.locator('.opt-best').click();
      const t = await added(page, lineOf(KAISA));
      expect(t - chosen).toBeLessThan(4200); // the 3 s from the choice, 1 s, and the click itself
      await page.waitForTimeout(5000);
      expect(await list(page)).toEqual([lineOf(VIKTOR), lineOf(KAISA), ...kept.map((k) => `${k.p} x1`)].sort());
    });
});
