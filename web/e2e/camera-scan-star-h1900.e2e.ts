/**
 * H-1900 (SPEC-020 0.10.0 section V, SCAN-182 to SCAN-185, ACs 221, 222, 225, 230; counted: ACs 231, 232): the star after the number, in
 * a real browser with the real reader on the fake camera. The drawn cards really show the `*`, or don't; where the reader has to
 * miss it, it is taken out of its answer (`reads`), so only the closer look at the pixels can find it. The rules: `scan-star.spec.ts`.
 *
 * The count (ACs 231, 232) lays Riot's own card pictures and is skipped unless `STAR_COUNT` names what to lay:
 *  - `signed`: the prints with a star; `plain`: their unsigned twins; `control`: prints that are never looked at (AC 232);
 *    `turned`: four Battlefields, turned right (SCAN-031).
 * `STAR_FROM` and `STAR_TO` (default 0 and 4) take a part of them, about a minute; each is laid `LAYS.length` times. The pictures
 * are loaded from Riot's host as the test runs and stay in memory. It prints one line a lay that went wrong, and the totals.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { holdExtraCopy, installFakeCamera, installHeldReader, showCard, tune, type FakeCard } from './fake-camera';
import { blockFirebase, seedStorage, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';
import { LIST, kept, openScan, screen, strip } from './scan-stand-ins';

const PHONE = { width: 390, height: 844 };
const STAR_LOOK_MS = 1500; // SCAN-183 (d), `starLookMs`
const LINE = 'A * was seen (RAD 176*/167), but the app knows no signed card for it. Tap the right card.';
const NO_STAR = { from: '*/', to: '/' };
const picker = (page: Page) => page.getByRole('dialog', { name: 'Is this the right card?' });

/** What the decider did, on the page clock: `look`: the loop was asked to look once more; `looked`: what that found. */
interface Entry {
  readonly t: number;
  readonly m: 'look' | 'looked' | 'lock' | 'ask';
  readonly found?: boolean;
  readonly id?: string;
  readonly reason?: string;
}
const entries = (page: Page) => page.evaluate(() => (window as unknown as { __star: Entry[] }).__star);

async function watchLooks(page: Page): Promise<void> {
  await page.evaluate(() => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const ng = (window as unknown as { ng: { getComponent(e: Element | null): Any } }).ng;
    const P = Object.getPrototypeOf(ng.getComponent(document.querySelector('app-scan-screen'))['decider']) as Any;
    const log: object[] = ((window as unknown as { __star: object[] }).__star = []);
    const wrap = (name: string, entry: (args: Any[], res: Any) => object | null) => {
      const original = P[name] as ((...a: unknown[]) => Any) | undefined;
      if (!original) return; // a build from before 0.10.0 (AC 232)
      P[name] = function (this: unknown, ...args: Any[]) {
        const res = original.apply(this, args);
        const e = entry(args, res);
        if (e) log.push({ t: performance.now(), ...e });
        return res;
      };
    };
    wrap('add', (_a, res) => (res['kind'] === 'look' ? { m: 'look' } : null));
    wrap('looked', (a) => ({ m: 'looked', found: a[0] }));
    wrap('lock', (a) => ({ m: 'lock', id: a[0]['printing'].printingId }));
    wrap('picker', (a) => ({ m: 'ask', id: a[0]['best'].printingId, reason: a[0]['reason'] }));
  });
}

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed();
});

/** A failure says what the reader read (before `reads` changes it) and what the decider did. */
test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  const seen = await page
    .evaluate(() => {
      const w = window as unknown as { __reader?: { log: { e: string; text?: string }[] }; __star?: object[] };
      const count = new Map<string, number>();
      for (const x of w.__reader?.log ?? []) if (x.e === 'e') count.set(x.text ?? '', (count.get(x.text ?? '') ?? 0) + 1);
      return { read: [...count].sort((a, b) => b[1] - a[1]).slice(0, 30), decided: w.__star?.slice(-20) };
    })
    .catch(String);
  console.log(`${info.title}\n${JSON.stringify(seen, null, 1)}`);
});

test.describe('SPEC-020 section V: the star after the number (H-1900)', () => {
  test('AC 221 / SCAN-183 (c) (390): a drawn OGN 299*/298 whose star the reader misses: one signed print, no question, and no OGN-299/298 while it lies there', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, seed, PHONE, { reads: NO_STAR });
    await showCard(page, { code: 'OGN • 299*/298', name: ['Daughter of the Void'] });
    await expect(strip(page).locator('.strip-code')).toContainText('OGN-299*/298', { timeout: 30_000 });
    await page.waitForTimeout(6000);
    await expect(picker(page)).toHaveCount(0);
    expect(await kept(page)).toEqual([{ p: 'OGN-299*/298', n: 1 }]);
  });

  test('AC 222 / SCAN-183 (d) (390): a drawn OGN 299/298: one plain print, no question, at most starLookMs after the decision', async ({ page }) => {
    test.setTimeout(90_000);
    await openScan(page, seed, PHONE);
    await watchLooks(page);
    await showCard(page, { code: 'OGN • 299/298', name: ['Daughter of the Void'] });
    await expect.poll(() => kept(page), { timeout: 30_000 }).toEqual([{ p: 'OGN-299/298', n: 1 }]);
    await page.waitForTimeout(4000);
    await expect(picker(page)).toHaveCount(0);
    expect(await kept(page)).toEqual([{ p: 'OGN-299/298', n: 1 }]);
    const log = await entries(page);
    const look = log.find((e) => e.m === 'look');
    // 150 ms: the timer and the lock itself.
    if (look) expect(log.find((e) => e.m === 'lock')!.t - look.t).toBeLessThanOrEqual(STAR_LOOK_MS + 150);
  });

  for (const [what, reads, choice] of [
    ['(a) read with its star', undefined, 'Skip'],
    ['(c) the star found by the look', NO_STAR, 'the first option'],
  ] as const)
    test(`AC 225 / SCAN-184 (390) ${what}, ${choice}: a drawn RAD 176*/167 with no signed card known: the app asks with RAD-176/167 first, adds nothing by itself and does not ask again`, async ({ page }) => {
      test.setTimeout(120_000);
      await openScan(page, seed, PHONE, { reads });
      await showCard(page, { code: 'RAD • 176*/167', name: ['Exemplar of Demacia'] });
      await expect(picker(page)).toBeVisible({ timeout: 40_000 });
      await expect(picker(page).locator('.reason')).toHaveText(LINE);
      await expect(picker(page).locator('.opt').first()).toHaveAccessibleName(/RAD-176\/167.*best guess$/);
      expect(await kept(page)).toEqual([]);
      if (choice === 'Skip') await picker(page).getByRole('button', { name: 'Skip' }).click();
      else await picker(page).locator('.opt').first().click();
      const list = choice === 'Skip' ? [] : [{ p: 'RAD-176/167', n: 1 }];
      await expect.poll(() => kept(page)).toEqual(list);
      await page.waitForTimeout(7000);
      await expect(picker(page)).toHaveCount(0);
      expect(await kept(page)).toEqual(list);
    });

  // A landscape card is read turned left or right (SCAN-031); an upright read is of a portrait card. Its `*` twin is invented.
  // Light print and a name, as on real cards: both filters read it, and the name settles a misread size ("276*/1298", SCAN-027).
  const twin = { ...LIST, s: { ...LIST.s, 'OGN-276*/298': { set: 'OGN', number: '276*/298', name: 'product 900051', cardKey: 'aspirants climb', id: 900051, f: 5 } } };
  for (const [what, card, id] of [
    ['a portrait card upright', { code: 'OGN • 299*/298', name: ['Daughter of the Void'], light: true }, 'OGN-299*/298'],
    ['a landscape card turned left', { code: 'OGN • 276*/298', name: ["Aspirant's Climb"], turn: 'ccw', light: true }, 'OGN-276*/298'],
    ['a landscape card turned right', { code: 'OGN • 276*/298', name: ["Aspirant's Climb"], turn: 'cw', light: true }, 'OGN-276*/298'],
  ] as readonly [string, FakeCard, string][])
    test(`AC 230 / SCAN-183 (b), SCAN-031 (390): ${what}, its star missed by the reader: the look finds it and adds ${id}`, async ({ page }) => {
      test.setTimeout(90_000);
      await openScan(page, seed, PHONE, { list: twin, reads: NO_STAR });
      await watchLooks(page);
      await showCard(page, card);
      await expect.poll(() => kept(page), { timeout: 40_000 }).toEqual([{ p: id, n: 1 }]);
      await expect(picker(page)).toHaveCount(0);
    });
});

const COUNT = process.env['STAR_COUNT'];
/** How a picture is laid: where in the box, how large, and the light (a canvas filter). */
const LAYS = [
  { what: 'still', x: 0, y: 0, scale: 1, filter: 'none' },
  { what: 'moved', x: 0.02, y: -0.02, scale: 0.97, filter: 'none' },
  { what: 'slightly blurred', x: 0, y: 0, scale: 1, filter: 'blur(0.7px)' },
  { what: 'darker', x: 0.01, y: 0.01, scale: 1, filter: 'brightness(0.55)' },
  { what: 'brighter', x: -0.01, y: 0, scale: 1, filter: 'brightness(1.4)' },
] as const;

/** `STAR_LAY=still,darker STAR_ROUNDS=8` lays only those ways, so many times. */
const laysToUse = () => Array.from({ length: Number(process.env['STAR_ROUNDS'] ?? 1) }, () => LAYS.filter((l) => !process.env['STAR_LAY'] || process.env['STAR_LAY'].split(',').includes(l.what))).flat();

interface Print {
  readonly printingId: string;
  readonly publicCode: string;
  readonly orientation: string;
  readonly art: { readonly fullUrl: string };
}

function printsToLay(which: string): Print[] {
  const all = Object.values((JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as { printings: Record<string, Print> }).printings);
  const signed = all.filter((p) => p.publicCode.includes('*'));
  const twins = new Set(signed.map((p) => p.publicCode.replace('*', '')));
  if (which === 'signed') return signed;
  if (which === 'plain') return all.filter((p) => twins.has(p.publicCode));
  // L-027: 20 alternate arts from all sets; 'plain' in the summary then means the right print, 'another number' its base print.
  if (which === 'alt') return all.filter((p) => p.orientation === 'portrait' && /\da\/\d+$/.test(p.publicCode)).filter((_, i, a) => i % Math.floor(a.length / 20) === 0).slice(0, 20);
  if (which === 'turned') return all.filter((p) => ['OGN-275/298', 'RAD-163/167', 'UNL-215/219', 'VEN-165/166'].includes(p.publicCode));
  return all.filter((p) => {
    const [, n, size] = /-(\d+)\/(\d+)$/.exec(p.publicCode) ?? [];
    return p.orientation === 'portrait' && !!n && +n <= +size && !twins.has(p.publicCode);
  });
}

/** Scan cards with the reader's own confidence (`openScan` gives every word 90) and Riot's printings only. */
async function openAsRead(page: Page): Promise<void> {
  await blockFirebase(page.context());
  await installHeldReader(page, { hold: 'none' });
  await installFakeCamera(page, { fixed: true });
  await holdExtraCopy(page);
  await page.setViewportSize(PHONE);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await expect(screen(page).locator('.pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
}

/** The code and name lines the reader gave since `from`, as text. */
const readSince = (page: Page, from: number) =>
  page.evaluate(
    (t) =>
      (window as unknown as { __reader: { log: { t: number; e: string; text?: string }[] } }).__reader.log
        .filter((x) => x.e === 'e' && x.t >= t)
        .map((x) => (x.text ?? '').trim().replace(/\s+/g, ' ').slice(0, 60))
        .join(' | '),
    from,
  );

const quantile = (times: readonly number[], q: number) => (times.length ? `${Math.round([...times].sort((a, b) => a - b)[Math.min(times.length - 1, Math.floor(times.length * q))])} ms` : '-');

test('AC 231, AC 232 / SCAN-182 to SCAN-184: stars missed, false stars and the added time, counted on Riot\'s card pictures (set STAR_COUNT)', async ({ page }) => {
  test.skip(!COUNT, 'a count, not a check: set STAR_COUNT to signed, plain, control, turned or alt');
  const prints = printsToLay(COUNT!).slice(Number(process.env['STAR_FROM'] ?? 0), Number(process.env['STAR_TO'] ?? 4));
  const ways = laysToUse();
  test.setTimeout(60_000 + prints.length * ways.length * 20_000);
  // The fake camera draws a card's code last: for the code `@art` the picture is laid over the whole face instead.
  await page.addInitScript(() => {
    const proto = CanvasRenderingContext2D.prototype;
    const [text, box] = [proto.fillText, proto.strokeRect];
    let size = [0, 0];
    proto.strokeRect = function (x, y, w, h) {
      size = [w, h];
      box.call(this, x, y, w, h);
    };
    proto.fillText = function (t, x, y, max) {
      const art = (window as unknown as { __art?: { image: ImageBitmap; filter: string } }).__art;
      if (t !== '@art' || !art) return max === undefined ? text.call(this, t, x, y) : text.call(this, t, x, y, max);
      this.filter = art.filter;
      this.imageSmoothingQuality = 'high';
      this.drawImage(art.image, 0, 0, size[0], size[1]);
      this.filter = 'none';
    };
  });
  await openAsRead(page);
  await tune(page, { pauseMs: 400 });
  await watchLooks(page);

  const wrong: string[] = [];
  let [doubles, askedAfter] = [0, 0];
  const [toAdd, looks]: [number[], number[]] = [[], []];
  let [stars, plain, asked, nothing, other, timeouts] = [0, 0, 0, 0, 0, 0];
  const pictures = new Map<string, string>();
  for (const p of prints) {
    const res = await fetch(p.art.fullUrl);
    expect(res.ok, p.publicCode).toBe(true);
    const png = Buffer.from(await res.arrayBuffer());
    // Some Battlefields are stored upright: they would be drawn squeezed.
    if (COUNT === 'turned') expect(png.readUInt32BE(16), `${p.publicCode} is stored lying`).toBeGreaterThan(png.readUInt32BE(20));
    pictures.set(p.printingId, png.toString('base64'));
  }
  // Lay by lay, so the same card never follows itself.
  for (const lay of ways)
    for (const p of prints) {
      await showCard(page, null);
      await page.waitForTimeout(1200);
      const laid = await page.evaluate(
        async ([data, l, turn]) => {
          const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
          const w = window as unknown as { __art: object; __cam: { held: object; card: object }; __star: object[] };
          w.__star.length = 0;
          w.__art = { image, filter: l.filter };
          w.__cam.held = { x: l.x, y: l.y, scale: l.scale };
          w.__cam.card = { code: '@art', plain: true, turn };
          return performance.now();
        },
        [pictures.get(p.printingId)!, lay, COUNT === 'turned' ? 'cw' : undefined] as const,
      );
      await page
        .waitForFunction(() => (window as unknown as { __star: { m: string }[] }).__star.some((e) => e.m === 'lock' || e.m === 'ask'), undefined, { timeout: 12_000 })
        .catch(() => undefined);
      const log = await entries(page);
      const end = log.find((e) => e.m === 'lock' || e.m === 'ask');
      const [look, looked] = [log.find((e) => e.m === 'look'), log.find((e) => e.m === 'looked')];
      if (look && looked) {
        looks.push(looked.t - look.t);
        if (looked.t - look.t >= STAR_LOOK_MS - 20) timeouts++;
      }
      if (end) toAdd.push(end.t - laid);
      const star = end?.m === 'lock' ? end.id!.includes('*') : !!end?.reason?.startsWith('A * was seen');
      if (!end) nothing++;
      else if (star) stars++;
      else if (end.m === 'ask') asked++;
      else if (end.id!.replace('*', '') === p.printingId.replace('*', '')) plain++;
      else other++;
      if (end?.m !== 'lock' || end.id !== p.printingId) wrong.push(`${p.publicCode}, ${lay.what}: ${end ? `${end.m} ${end.id} ${end.reason ?? ''}` : 'nothing in 12 s'}`);
      const skip = picker(page).getByRole('button', { name: 'Skip' });
      if (end?.m === 'ask') await skip.click();
      // H-1853: an added card stays a while: does a later read add its other print as a second row, or the app ask about it (SCAN-027)?
      if (end?.m === 'lock') {
        await page.waitForTimeout(COUNT === 'signed' ? 3000 : 1500);
        const later = await entries(page);
        const question = later.find((e) => e.m === 'ask');
        if (question) {
          askedAfter++;
          wrong.push(`${p.publicCode}, ${lay.what}: added, then asked: ${question.id} ${question.reason ?? ''}`);
        }
        const locks = later.filter((e) => e.m === 'lock').map((e) => e.id);
        if (locks.length > 1) {
          doubles++;
          wrong.push(`${p.publicCode}, ${lay.what}: second row: ${locks.join(', then ')}; read: ${await readSince(page, laid)}`);
        }
        if (await skip.isVisible()) await skip.click();
      }
    }
  const lays = prints.length * ways.length;
  console.log(
    [
      ...wrong,
      `${COUNT}, ${prints.length} prints from ${prints[0]?.publicCode}, ${lays} lays: ${stars} with a star, ${plain} plain, ${asked} asked for another reason, ${other} another number, ${nothing} nothing`,
      COUNT === 'signed' ? `stars missed: ${plain}` : `false stars: ${stars}`,
      `second rows: ${doubles}, added and then asked about: ${askedAfter}`,
      `second looks: ${looks.length}, added time median ${quantile(looks, 0.5)}, p95 ${quantile(looks, 0.95)}, ran to the limit: ${timeouts}`,
      `from laid to added or asked: median ${quantile(toAdd, 0.5)}, p95 ${quantile(toAdd, 0.95)}`,
    ].join('\n'),
  );
  expect(lays).toBeGreaterThan(0);
});
