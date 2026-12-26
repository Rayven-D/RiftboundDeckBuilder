/**
 * TEMPORARY, never merged (H-2000, H-2002): the four parts Home shares with other screens, drawn by two builds and compared
 * pixel by pixel: COMPARE_OLD (dev before the Home branch) and COMPARE_NEW (the Home branch), two dev servers.
 * It prints numbers and places only; no picture is saved. For each part it also proves itself: the old build twice (noise,
 * must be 0) and the old build with one changed style (must differ).
 */
import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { answerPicture, PICTURE_URL } from './card-pictures';
import { blockFirebase, dismissNotice, seedStorage, type Seed } from './fixtures';
import { NEVER, holdExtraCopy, installFakeCamera, installHeldReader, setExtraCopy } from './fake-camera';
import { buildRealSeed } from './real-cards';

const OLD = process.env['COMPARE_OLD']!;
const NEW = process.env['COMPARE_NEW']!;
const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const;
type Size = (typeof SIZES)[number];
type Scheme = 'light' | 'dark';
type Pictures = 'blocked' | 'drawn';
type Shots = Record<string, Buffer>;
interface Setup {
  size: Size;
  scheme: Scheme;
  pictures: Pictures;
}

test.use({ trace: 'off', screenshot: 'off', video: 'off' });
test.setTimeout(300_000);

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed({ wishlist: 3 });
  // A username, or the Friends page asks for one.
  const key = Object.keys(seed.entries).find((k) => seed.entries[k].includes('e2e-local-only-user'))!;
  seed.entries[key] = JSON.stringify({ ...(JSON.parse(seed.entries[key]) as object), username: 'Tester' });
});

async function start(browser: Browser, baseURL: string, o: Setup): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL, viewport: o.size, colorScheme: o.scheme, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  await blockFirebase(context);
  await context.route(PICTURE_URL, (route) => (o.pictures === 'drawn' ? answerPicture(route) : route.abort()));
  const page = await context.newPage();
  page.on('dialog', (d) => void d.accept());
  return { context, page };
}

/** One part as drawn, with everything that moves at its end. */
async function shot(what: Locator): Promise<Buffer> {
  await what.page().mouse.move(0, 0);
  await what.page().waitForTimeout(400);
  return what.screenshot({ animations: 'disabled', caret: 'hide' });
}

interface Diff {
  pixels: number;
  of: number;
  size: string;
  /** Where: the box around every differing pixel, and the strongest difference of one color channel (0 to 255). */
  box: string;
  most: number;
}

/** Compares two PNG pictures in an empty page. */
async function diff(page: Page, a: Buffer, b: Buffer): Promise<Diff> {
  return page.evaluate(
    async ([x, y]) => {
      const load = async (s: string) => {
        const image = new Image();
        image.src = `data:image/png;base64,${s}`;
        await image.decode();
        const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
        const pen = c.getContext('2d', { willReadFrequently: true })!;
        pen.drawImage(image, 0, 0);
        return pen.getImageData(0, 0, image.width, image.height);
      };
      const [p, q] = [await load(x), await load(y)];
      const [w, h] = [Math.min(p.width, q.width), Math.min(p.height, q.height)];
      let [pixels, most, l, t, r, bottom] = [0, 0, w, h, -1, -1];
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const [m, n] = [(j * p.width + i) * 4, (j * q.width + i) * 4];
          const d = Math.max(...[0, 1, 2, 3].map((k) => Math.abs(p.data[m + k] - q.data[n + k])));
          if (!d) continue;
          pixels++;
          most = Math.max(most, d);
          [l, t, r, bottom] = [Math.min(l, i), Math.min(t, j), Math.max(r, i), Math.max(bottom, j)];
        }
      const same = p.width === q.width && p.height === q.height;
      return { pixels, of: w * h, size: same ? `${p.width}x${p.height}` : `${p.width}x${p.height} against ${q.width}x${q.height}`, box: pixels ? `x ${l} to ${r}, y ${t} to ${bottom}` : '', most };
    },
    [a.toString('base64'), b.toString('base64')] as const,
  );
}

/** Takes `part` from the old build twice, the old build with `spoil` added, and the new build, and compares them. */
async function compare(browser: Browser, name: string, o: Setup, spoil: string, part: (page: Page) => Promise<Shots>): Promise<void> {
  const take = async (url: string, css?: string) => {
    const { context, page } = await start(browser, url, o);
    if (css)
      await context.addInitScript((c) => {
        document.addEventListener('DOMContentLoaded', () => document.head?.append(Object.assign(document.createElement('style'), { textContent: c })));
      }, css);
    try {
      return await part(page);
    } catch (e) {
      console.log('STOPPED', name, url, page.url(), JSON.stringify((await page.locator('main').innerText({ timeout: 2000 }).catch(() => 'no main')).slice(0, 300)));
      throw e;
    } finally {
      await context.close();
    }
  };
  const [first, again, spoiled, now, nowAgain] = [await take(OLD), await take(OLD), await take(OLD, spoil), await take(NEW), await take(NEW)];
  const { context, page } = await start(browser, NEW, o);
  await page.goto('about:blank');
  const label = `${name} | ${o.size.width} ${o.scheme} | pictures ${o.pictures}`;
  let seen = 0;
  for (const state of Object.keys(first)) {
    const [noise, control, one, two] = [await diff(page, first[state], again[state]), await diff(page, first[state], spoiled[state]), await diff(page, first[state], now[state]), await diff(page, first[state], nowAgain[state])];
    // The new build is taken twice as well: a real difference is in both.
    const real = one.pixels <= two.pixels ? one : two;
    if (control.pixels || control.size.includes('against')) seen++;
    console.log(`COMPARE | ${label} | ${state} | ${real.size} | differ ${real.pixels} of ${real.of}${real.pixels ? ` (${real.box}, most ${real.most})` : ''} | both takes ${one.pixels} and ${two.pixels} | same build twice ${noise.pixels} | control ${control.pixels}`);
    expect.soft(noise.pixels, `${label}, ${state}: the old build twice`).toBe(0);
    expect.soft(real.size, `${label}, ${state}: size`).not.toContain('against');
    expect.soft(real.pixels, `${label}, ${state}: old against new, ${real.box}`).toBe(0);
  }
  await context.close();
  expect(seen, `${label}: the control is seen`).toBeGreaterThan(0);
}

// ---- The parts

const VIKTOR = { code: 'OGN • 265/298', name: ['Herald of the Arcane'] };

async function scanStrip(page: Page): Promise<Shots> {
  await installHeldReader(page, { hold: 'none', confidence: 90 });
  await installFakeCamera(page, { fixed: true });
  await holdExtraCopy(page);
  await seedStorage(page, seed);
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  await dismissNotice(page);
  // Two on the list already, so the tag has a count to show.
  await page.evaluate(() => sessionStorage.setItem('rift.scan-list.e2e-local-only-user', JSON.stringify({ v: 1, lines: [{ p: 'OGN-265/298', n: 2 }] })));
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  const screen = page.locator('app-scan-screen');
  await expect(screen.locator('.pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  await setExtraCopy(page, NEVER);
  await page.evaluate((c) => {
    (window as unknown as { __cam: { card: unknown } }).__cam.card = c;
  }, VIKTOR);
  await expect(screen.locator('.strip-code')).toContainText('265/298', { timeout: 60_000 });
  // The moving camera picture behind the strip is not part of it.
  await page.addStyleTag({ content: 'app-scan-screen video, app-scan-screen canvas { visibility: hidden !important; } app-scan-screen .drain { display: none !important; }' });
  await page.waitForTimeout(1000);
  return { 'the strip': await shot(screen.locator('.strip')), 'with its Foil tab': await shot(screen.locator('.strip-wrap')) };
}

async function newDeckSteps(page: Page): Promise<Shots> {
  await seedStorage(page, seed);
  await page.goto('/decks/new');
  const heading = page.locator('#guide-heading');
  await expect(heading).toContainText('Legend');
  await dismissNotice(page);
  const chain = page.locator('.chain');
  const mine = page.locator('button.mine');
  if ((await mine.getAttribute('aria-pressed')) === 'true') await mine.click();
  await expect(mine).toHaveAttribute('aria-pressed', 'false');
  const out: Shots = {};
  const top = () => page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(page.locator('app-guide-card').first()).toBeVisible();
  out['steps, Legend, the others locked'] = await shot(chain);
  await page.locator('[data-result="ninetailed fox"] button.card').click();
  await expect(page.locator('[data-result="ninetailed fox"] button.card')).toHaveAttribute('aria-pressed', 'true');
  out['steps, a Legend chosen'] = await shot(chain);
  await page.locator('.forward').click();
  await expect(heading).toContainText('Chosen Champion');
  await page.locator('app-guide-card button.card').first().click();
  await top();
  out['steps, Champion'] = await shot(chain);
  await page.locator('.forward').click();
  await expect(heading).toContainText('Main Deck');
  await top();
  out['steps, Main Deck'] = await shot(chain);
  // Scrolled: on phones and at 1440 the steps stay at the top.
  await page.evaluate(() => scrollTo({ top: 700, behavior: 'instant' }));
  await page.waitForTimeout(400);
  out['steps, Main Deck, scrolled'] = await shot(chain);
  // Keyboard focus on a step.
  await top();
  await page.locator('button[data-step="legend"]').focus();
  await page.keyboard.press('Tab');
  out['steps, focus on a step'] = await shot(chain);
  return out;
}

/** Two friends given to the page itself (the dev build's debug tools): no account and no server. */
async function friendTiles(page: Page): Promise<Shots> {
  await seedStorage(page, seed);
  await page.goto('/friends');
  await expect(page.locator('app-friends-page')).toBeVisible();
  await dismissNotice(page);
  await page.evaluate(() => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const comp = (window as unknown as { ng: { getComponent(e: Element): Any } }).ng.getComponent(document.querySelector('app-friends-page')!);
    const rows = ['PoroPal', 'RuneRider', 'AVeryLongFriendNameHere'].map((username, i) => ({ uid: `friend-${i}`, username }));
    comp['waiting'] = () => new Map([['friend-0', { count: 1, link: ['/friends', 'trades', 't1'], query: null }], ['friend-2', { count: 3, link: ['/friends', 'trades'], query: null }]]);
    comp['friendsSvc'].friends.set(rows);
  });
  await expect(page.locator('li[app-friend-tile]')).toHaveCount(3);
  await page.evaluate(() => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const ng = (window as unknown as { ng: { getComponent(e: Element): Any } }).ng;
    const tiles = [...document.querySelectorAll('li[app-friend-tile]')].map((e) => ng.getComponent(e));
    const legend = (cardKey: string) => ({ legend: { cardKey } });
    const base = { collection: {}, wishlist: [], partial: false };
    const seen: Any[] = [
      { ...base, decks: [legend('ninetailed fox'), legend('daughter of the void')], collection: { a: { b: 306 } }, wishlist: [{ want: 7 }] },
      { ...base, decks: [legend('ninetailed fox')], collection: { a: { b: 41 } } },
      { ...base, decks: [] },
    ];
    tiles.forEach((t, i) => {
      t['views'].cache.set(`friend-${i}`, { view: seen[i], at: Date.now() });
      const slot = t['views'].slot(`friend-${i}`);
      slot.set({ view: seen[i], loading: false, error: null });
      // The page's own call for this friend fails a moment later and would put the empty state back.
      slot.set = () => undefined;
    });
  });
  await expect(page.locator('li[app-friend-tile]').first()).toContainText('2 decks');
  await expect(page.locator('li[app-friend-tile]').nth(2)).toContainText('Nothing shared yet.');
  await page.waitForTimeout(2500); // the card data gives the Legends' pictures
  console.log('FRIENDS pictures', await page.locator('li[app-friend-tile] img').count());
  const out: Shots = { 'all three tiles': await shot(page.locator('ul.tiles')) };
  await page.locator('li[app-friend-tile] a').first().focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  out['focus on a name'] = await shot(page.locator('ul.tiles'));
  await page.locator('li[app-friend-tile]').first().hover();
  await page.waitForTimeout(400);
  out['pointer on a tile'] = await page.locator('ul.tiles').screenshot({ animations: 'disabled' });
  return out;
}

/** Everything on the page but the Top 8 panel, which is new on purpose; the panel's box is printed. */
async function tournaments(page: Page): Promise<Shots> {
  await seedStorage(page, seed);
  await page.goto('/tournaments');
  const panel = page.locator('app-tournaments-page figure');
  await expect(panel).toBeVisible();
  await dismissNotice(page);
  const b = (await panel.boundingBox())!;
  console.log('TOURNAMENTS panel', page.url(), JSON.stringify({ x: b.x, y: b.y, width: b.width, height: Math.round(b.height) }));
  await page.addStyleTag({ content: 'app-tournaments-page figure { height: 600px !important; overflow: hidden !important; visibility: hidden !important; }' });
  await page.waitForTimeout(300);
  return { 'the page without the panel': await page.screenshot({ fullPage: true, animations: 'disabled' }) };
}

for (const size of SIZES)
  for (const scheme of ['light', 'dark'] as const) {
    for (const pictures of ['blocked', 'drawn'] as const) {
      test(`scan strip ${size.width} ${scheme} ${pictures}`, async ({ browser }) => {
        await compare(browser, 'scan strip', { size, scheme, pictures }, '.strip-name { letter-spacing: 1px !important; }', scanStrip);
      });
      test(`friend tile ${size.width} ${scheme} ${pictures}`, async ({ browser }) => {
        await compare(browser, 'friend tile', { size, scheme, pictures }, 'li[app-friend-tile] .name { letter-spacing: 1px !important; }', friendTiles);
      });
    }
    test(`New deck steps ${size.width} ${scheme}`, async ({ browser }) => {
      await compare(browser, 'New deck steps', { size, scheme, pictures: 'blocked' }, '.chain .step-name { letter-spacing: 1px !important; }', newDeckSteps);
    });
    test(`Tournaments ${size.width} ${scheme}`, async ({ browser }) => {
      await compare(browser, 'Tournaments', { size, scheme, pictures: 'blocked' }, 'h1 { letter-spacing: 1px !important; }', tournaments);
    });
  }

// ---- Home's own steps bar, before and after 6c603135: "before" is the same build with the removed rule put back.
const BEFORE = '@container guide (min-width: 21.75rem) and (max-width: 43.99rem) { .ex-chain li.at { flex-grow: 3 !important; } }';
for (const width of [320, 360, 390, 430, 768, 1024, 1440])
  for (const scheme of ['light', 'dark'] as const)
    test(`Home steps bar ${width} ${scheme}`, async ({ browser }) => {
      const { context, page } = await start(browser, NEW, { size: { width, height: 900 } as unknown as Size, scheme, pictures: 'blocked' });
      await page.goto('/');
      const bar = page.locator('.ex-chain');
      await expect(bar).toBeVisible();
      await bar.scrollIntoViewIfNeeded();
      await page.evaluate(() => document.fonts.ready);
      const measure = () =>
        bar.evaluate((nav) => {
          const box = nav.getBoundingClientRect();
          const tags = [...nav.querySelectorAll('li')].map((li) => li.getBoundingClientRect());
          const names = [...nav.querySelectorAll<HTMLElement>('.step-name')].filter((n) => n.offsetWidth);
          return {
            panel: Math.round(nav.closest('.panel')!.clientWidth),
            tags: tags.map((t) => Math.round(t.width * 10) / 10),
            names: names.map((n) => n.textContent),
            // Room between the name and its tag's box, left and right.
            room: names.map((n) => [n.getBoundingClientRect().left - n.closest('button')!.getBoundingClientRect().left, n.closest('button')!.getBoundingClientRect().right - n.getBoundingClientRect().right].map(Math.round)),
            cut: names.filter((n) => n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline').length,
            outside: Math.round(Math.max(box.left - tags[0].left, tags[5].right - box.right)),
          };
        });
      const [after, afterShot] = [await measure(), await shot(bar)];
      const again = await shot(bar);
      const style = await page.addStyleTag({ content: BEFORE });
      const [before, beforeShot] = [await measure(), await shot(bar)];
      await style.evaluate((e) => ((e as HTMLStyleElement).textContent = '.ex-chain .step-name, .ex-chain .number { letter-spacing: 2px !important; }'));
      const control = await shot(bar);
      const [d, noise, c] = [await diff(page, beforeShot, afterShot), await diff(page, afterShot, again), await diff(page, afterShot, control)];
      console.log(`HOMEBAR | ${width} ${scheme} | differ ${d.pixels} of ${d.of} (${d.box}, most ${d.most}) | noise ${noise.pixels} | control ${c.pixels} | before ${JSON.stringify(before)} | after ${JSON.stringify(after)}`);
      expect(noise.pixels).toBe(0);
      expect(c.pixels).toBeGreaterThan(0);
      expect.soft(after.outside).toBeLessThanOrEqual(0);
      expect.soft(after.cut).toBe(0);
      for (const [l, r] of after.room) expect.soft(Math.min(l, r)).toBeGreaterThanOrEqual(10);
      await context.close();
    });
