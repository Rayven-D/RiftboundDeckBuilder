/**
 * H-1564 (SPEC-020 0.3.1 SCAN-022, SCAN-112 (b), RJ Q23; ACs 76 to 79): "2 of 3" needs two agreeing reads made with
 * different filters. The fake camera, the gate, the picture check, the job plan, the loop and the decider are the real
 * ones; the reader's answers are scripted per filter (`scriptReads`), so each AC's reads come exactly as it says. The
 * last test uses the real reader on a card printed light on dark, which both filters read.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { attachScanLog, holdExtraCopy, installFakeCamera, installHeldReader, installScanLog, pageNow, showCard, type FakeCard } from './fake-camera';
import { buildRealSeed } from './real-cards';

const PHONE = { width: 390, height: 844 };
const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';
const A: FakeCard = { code: 'OGN • 247/298', name: ['Daughter of the Void'] };
const B: FakeCard = { code: 'OGN • 265/298', name: ['Herald of the Arcane'] };
const MISTRESS: FakeCard = { code: 'SFD • 203/221', name: ['Battle Mistress'] };

/** What an upright code read returns: the text and its confidence; null: no code. */
type Answer = readonly [text: string, confidence: number] | null;
/** Per filter, the answers in order; the last one repeats. `otsu` answers `flip` too unless `flip` is given. */
interface Script {
  readonly adapt: readonly Answer[];
  readonly otsu: readonly Answer[];
  readonly flip?: readonly Answer[];
}
interface LogEntry {
  t: number;
  m: string;
  lock?: string;
  rule?: string;
  read?: { bin: string; p: string | null };
}

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});
test.afterEach(async ({ page }, info) => attachScanLog(page, info));

/** Sets the reader's answers from now on. Turned bands and the name area read nothing. */
const script = (page: Page, s: Script): Promise<void> =>
  page.evaluate((s) => {
    const q = { adapt: [...s.adapt], otsu: [...s.otsu], flip: [...(s.flip ?? s.otsu)] };
    (window as unknown as { __script: unknown }).__script = q;
  }, s);

/** Puts the script between the loop and its reader: `readBand` says which filter the next read has. */
async function scriptReads(page: Page): Promise<void> {
  await page.evaluate(() => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const ng = (window as unknown as { ng: { getComponent(e: Element | null): Any } }).ng;
    const loop = ng.getComponent(document.querySelector('app-scan-screen'))['loop'] as Any;
    for (const slot of loop['slots'] as Any[]) {
      const next: { bin: string; o: string } = { bin: 'adapt', o: 'up' };
      slot['next'] = next;
      slot['ocr'].readCode = async () => {
        const queues = (window as unknown as { __script: Record<string, (readonly [string, number] | null)[]> }).__script;
        const q = queues[next.bin];
        const answer = next.o !== 'up' ? null : q.length > 1 ? q.shift()! : q[0];
        await new Promise((r) => setTimeout(r, (window as unknown as { __readMs?: number }).__readMs ?? 40));
        return { text: answer?.[0] ?? '', confidence: answer?.[1] ?? 0, lines: [] };
      };
      slot['ocr'].readName = async () => ({ text: '', confidence: 0 });
    }
    const band = loop['readBand'];
    loop['readBand'] = function (this: unknown, slot: Any, g: unknown, o: string, bin: string) {
      Object.assign(slot['next'], { bin, o });
      return band.call(this, slot, g, o, bin);
    };
  });
}

async function openScan(page: Page, s: Script | { readonly realAt: number }): Promise<void> {
  await blockFirebase(page.context());
  if ('realAt' in s) await installHeldReader(page, { hold: 'none', confidence: s.realAt });
  await installFakeCamera(page, { fixed: true });
  await holdExtraCopy(page); // SPEC-020 0.8.0: no read adds a copy; the extra copy is camera-scan-extra-h1780
  await page.setViewportSize(PHONE);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await expect(page.locator('app-scan-screen .pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  await installScanLog(page);
  if ('realAt' in s) return;
  await script(page, s);
  await scriptReads(page);
}

const list = (page: Page): Promise<string> =>
  page.evaluate((key) => {
    const lines = (JSON.parse(sessionStorage.getItem(key) ?? '{}') as { lines?: { p: string; n: number }[] }).lines ?? [];
    return lines.map((l) => `${l.p} x${l.n}`).sort().join(', ');
  }, KEPT_KEY);
const log = (page: Page): Promise<LogEntry[]> => page.evaluate(() => (window as unknown as { __scanLog: LogEntry[] }).__scanLog);
const locks = async (page: Page) => (await log(page)).filter((e) => e.m === 'lock').map((e) => `${e.lock} ${e.rule}`);
/** SCAN-113 (c): the reads have slowed to the rest. */
const resting = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const ng = (window as unknown as { ng: { getComponent(e: Element | null): { decider: { pace: { resting: boolean } } } } }).ng;
    return ng.getComponent(document.querySelector('app-scan-screen')).decider.pace.resting;
  });
/** The reads that found `printing`, by binarisation. */
const readsOf = async (page: Page, printing: string) => {
  const n: Record<string, number> = { adapt: 0, otsu: 0, flip: 0 };
  for (const e of await log(page)) if (e.m === 'noteCode' && e.read?.p === printing) n[e.read.bin]++;
  return n;
};

const WRONG: Answer = ['SFD 205/221', 33];

test.describe('SPEC-020 0.3.1 two of three needs two filters (H-1564)', () => {
  // H-1743: since SCAN-052 (e) (H-1710) such reads open the picker 2.5 s into the sharp stretch, and no read is made while it is
  // open. So the reads are counted up to the picker; the rest is reached below with a code that never opens it.
  for (const [filters, s] of [
    ['adapt only', { adapt: [WRONG], otsu: [null] }],
    ['otsu and flip, which are one filter,', { adapt: [null], otsu: [WRONG] }],
  ] as const) {
    test(`SCAN-022, SCAN-052 (e) / SPEC-020 AC 76, AC 170: SFD 205/221 at confidence 33 read again and again by ${filters} never locks: the picker opens and nothing is added`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page, s);
      await showCard(page, MISTRESS);
      await expect(page.getByRole('dialog', { name: 'Is this the right card?' })).toBeVisible({ timeout: 30_000 });
      const n = await readsOf(page, 'SFD-205/221');
      expect(s.adapt[0] ? n['adapt'] : n['otsu'] + n['flip']).toBeGreaterThanOrEqual(2); // two agreeing reads (SCAN-052 (e))
      expect(await locks(page)).toEqual([]);
      expect(await list(page)).toBe('');
    });

    test(`SCAN-022, SCAN-113 (c) / SPEC-020 AC 76, AC 170: a code one digit off (SFD 205/227, distance 1) read by ${filters} never locks and opens no picker, in the burst or the rest`, async ({ page }) => {
      test.setTimeout(120_000);
      const off = (x: Answer): Answer => x && ['SFD 205/227', 33];
      await openScan(page, { adapt: s.adapt.map(off), otsu: s.otsu.map(off) });
      await showCard(page, MISTRESS);
      const reads = async () => {
        const n = await readsOf(page, 'SFD-205/221');
        return s.adapt[0] ? n['adapt'] : n['otsu'] + n['flip'];
      };
      await expect.poll(() => resting(page), { timeout: 40_000 }).toBe(true); // after 10 s of sharp frames
      const burst = await reads();
      expect(burst).toBeGreaterThanOrEqual(2);
      // One read a second in all directions and filters, so these come every few seconds.
      await expect.poll(reads, { timeout: 45_000 }).toBeGreaterThanOrEqual(burst + 3);
      expect(await resting(page)).toBe(true);
      const n = await readsOf(page, 'SFD-205/221');
      if (s.otsu[0]) for (const bin of ['otsu', 'flip']) expect(n[bin], `${bin} read it too`).toBeGreaterThan(0);
      expect(await locks(page)).toEqual([]);
      expect(await list(page)).toBe('');
      await expect(page.getByRole('dialog', { name: 'Is this the right card?' })).toHaveCount(0);
    });
  }

  test('SCAN-022 / SPEC-020 AC 77: adapt and otsu agreeing at confidence 45 lock by 2 of 3', async ({ page }) => {
    await openScan(page, { adapt: [['OGN 030a/298', 45]], otsu: [['OGN 030a/298', 45]] });
    await showCard(page, B);
    await expect.poll(() => locks(page), { timeout: 10_000 }).toEqual(['OGN-030a/298 2 of 3']);
  });

  test('SCAN-022, SCAN-113 (c) / SPEC-020 AC 77, Open question 34 (d): a card that starts to read only in the rest still locks by 2 of 3', async ({ page }) => {
    test.setTimeout(120_000);
    await openScan(page, { adapt: [null], otsu: [null] });
    await showCard(page, B);
    await page.waitForTimeout(13_000);
    const t = await pageNow(page);
    await script(page, { adapt: [['OGN 265/298', 45]], otsu: [['OGN 265/298', 45]] });
    await expect.poll(() => locks(page), { timeout: 15_000 }).toEqual(['OGN-265/298 2 of 3']);
    // One read a second, the other filter every third: about 3 s; 6 s leaves room for a slow machine.
    expect((await log(page)).find((e) => e.m === 'lock')!.t - t).toBeLessThan(6000);
  });

  test('SCAN-021, SCAN-022 / SPEC-020 AC 78: SFD 205/221 twice in adapt at 33, then SFD 203/221 at 93: only SFD-203/221 locks', async ({ page }) => {
    await openScan(page, { adapt: [WRONG, WRONG, ['SFD 203/221', 93]], otsu: [null] });
    await showCard(page, MISTRESS);
    await expect.poll(() => list(page), { timeout: 15_000 }).toBe('SFD-203/221 x1');
    expect(await locks(page)).toEqual(['SFD-203/221 exact code']);
    expect((await readsOf(page, 'SFD-205/221'))['adapt']).toBe(2);
  });

  test('SCAN-022 / SPEC-020 AC 78: SFD 205/221 at 33 in adapt and then in otsu does lock SFD-205/221 (the rule)', async ({ page }) => {
    await openScan(page, { adapt: [WRONG], otsu: [WRONG] });
    await showCard(page, MISTRESS);
    await expect.poll(() => locks(page), { timeout: 10_000 }).toEqual(['SFD-205/221 2 of 3']);
  });

  test('SCAN-111, SCAN-112 (c) / SPEC-020 AC 66: a card swapped in while the locking read runs, its name not readable, is another card: it locks as the countdown ends, with no press', async ({ page }) => {
    test.setTimeout(90_000);
    const sureA: Answer = ['OGN 247/298', 93];
    const sureB: Answer = ['OGN 265/298', 93];
    await openScan(page, { adapt: [sureA], otsu: [sureA] });
    // A phone's read takes about this long (SCAN-113); what it answers is of the frame it started on.
    await page.evaluate(() => ((window as unknown as { __readMs: number }).__readMs = 1500));
    await showCard(page, A);
    await page.waitForTimeout(700);
    await script(page, { adapt: [sureB], otsu: [sureB] });
    await showCard(page, B);
    const swapped = await pageNow(page);
    await expect.poll(() => list(page), { timeout: 10_000, intervals: [30] }).toBe('OGN-247/298 x1');
    await page.evaluate(() => ((window as unknown as { __readMs: number }).__readMs = 40));
    const t0 = (await log(page)).find((e) => e.m === 'lock')!.t;
    expect(t0 - swapped).toBeGreaterThan(200); // B was in the box before A locked
    await expect.poll(() => list(page), { timeout: 8000, intervals: [30] }).toBe('OGN-247/298 x1, OGN-265/298 x1');
    expect((await log(page)).filter((e) => e.m === 'lock').at(-1)!.t - t0).toBeGreaterThanOrEqual(2950);
  });

  test('SCAN-111, SCAN-151 / SPEC-020 AC 122: two printings with one art, which the picture check can\'t tell apart: the plain one swapped in for the star is told by its code and added by itself (SCAN-151 (b))', async ({ page }) => {
    test.setTimeout(90_000);
    const star: Answer = ['OGN 299*/298', 93];
    const plain: Answer = ['OGN 299/298', 93];
    await openScan(page, { adapt: [star], otsu: [star] });
    await showCard(page, { code: 'OGN • 299*/298', name: ['Daughter of the Void'], art: 'one art' });
    await expect.poll(() => list(page), { timeout: 15_000 }).toBe('OGN-299*/298 x1');
    await script(page, { adapt: [plain], otsu: [plain] });
    await showCard(page, { code: 'OGN • 299/298', name: ['Daughter of the Void'], art: 'one art' });
    await expect.poll(() => list(page), { timeout: 6000 }).toBe('OGN-299*/298 x1, OGN-299/298 x1');
    await page.waitForTimeout(6000);
    expect(await list(page)).toBe('OGN-299*/298 x1, OGN-299/298 x1');
  });

  for (const both of [false, true]) {
    test(`SCAN-112 (b), SCAN-022 / SPEC-020 AC 79: a card swapped in during the countdown, read at 45 by ${both ? 'both filters: its lock waits for the end of the countdown' : 'adapt only: nothing locks'}`, async ({ page }) => {
      test.setTimeout(90_000);
      const sure: Answer = ['OGN 247/298', 93];
      await openScan(page, { adapt: [sure], otsu: [sure] });
      await showCard(page, A);
      await expect.poll(() => list(page), { timeout: 15_000 }).toBe('OGN-247/298 x1');
      const t0 = (await log(page)).find((e) => e.m === 'lock')!.t;
      const unsure: Answer = ['OGN 265/298', 45];
      await script(page, { adapt: [unsure], otsu: [both ? unsure : null] });
      await showCard(page, B);
      if (both) {
        await expect.poll(() => list(page), { timeout: 15_000, intervals: [50] }).toBe('OGN-247/298 x1, OGN-265/298 x1');
        // The decider locks it twice: when the reads agree (held, nothing shown) and when the countdown ends (fired).
        const [first, held, fired, ...more] = (await log(page)).filter((e) => e.m === 'lock');
        expect([first, held, fired].map((e) => `${e.lock} ${e.rule}`)).toEqual(['OGN-247/298 exact code', 'OGN-265/298 2 of 3', 'OGN-265/298 2 of 3']);
        expect(more).toEqual([]);
        expect(held.t - t0).toBeLessThan(2800);
        expect(fired.t - t0).toBeGreaterThanOrEqual(2950); // 3 s (SCAN-030, RJ Q27)
      } else {
        await page.waitForTimeout(8000);
        expect((await readsOf(page, 'OGN-265/298'))['adapt']).toBeGreaterThan(3);
        expect(await locks(page)).toEqual(['OGN-247/298 exact code']);
        expect(await list(page)).toBe('OGN-247/298 x1');
      }
    });
  }

  for (const card of [A, B, MISTRESS]) {
    test(`SCAN-022 / SPEC-020 AC 77: the real reader on ${card.code} printed light on dark, every word at confidence 33: both filters read it and it locks by 2 of 3`, async ({ page }) => {
      await openScan(page, { realAt: 33 });
      await showCard(page, { code: card.code, light: true }); // no name: code + name (SCAN-025) cannot lock it
      const want = card.code!.replace(' • ', '-');
      await expect.poll(() => list(page), { timeout: 15_000 }).toBe(`${want} x1`);
      expect(await locks(page)).toEqual([`${want} 2 of 3`]);
    });
  }
});
