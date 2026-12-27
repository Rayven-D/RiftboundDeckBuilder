/**
 * H-2000, H-1943, H-1981 (SPEC-017 0.3.0 Home, SPEC-004 CAT-080) in a real browser: which card pictures are asked for and
 * when, data saver, blocked pictures, no layout shift, the fan's one fill, the tab order, the page text, the two new
 * bands, the Top 8 on Home and Tournaments, large text in every panel and reduced motion.
 * Riot's server is never asked: every picture is answered here (card-pictures.ts). Set H2000_SHOTS=<dir> for screenshots.
 */
import { expect, test, type Page, type Route } from '@playwright/test';
import { PICTURE_URL, answerPicture, pictureCode } from './card-pictures';
import { STATIC_PAGE, blockFirebase } from './fixtures';

const SHOTS = process.env['H2000_SHOTS'];
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const SIZES = [DESKTOP, PHONE] as const;
const HERO = ['OGN-009', 'OGN-029', 'OGN-116'];
const LEGENDS = ['OGN-247', 'RAD-149', 'VEN-155'];

interface Options {
  path?: string;
  scheme?: 'light' | 'dark';
  /** Off: reduced motion. */
  motion?: boolean;
  answer?: (route: Route) => Promise<void>;
  /** Runs in the page before the app. */
  before?: () => void;
}

/** Opens a page signed out, with an empty storage. Gives the codes of the card pictures asked for, in order. */
async function open(page: Page, size: { width: number; height: number }, o: Options = {}): Promise<string[]> {
  const asked: string[] = [];
  await blockFirebase(page.context());
  await page.context().route(PICTURE_URL, (route) => {
    asked.push(pictureCode(route.request().url()));
    return (o.answer ?? answerPicture)(route);
  });
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: o.scheme ?? 'dark', reducedMotion: o.motion ? 'no-preference' : 'reduce' });
  await page.goto(STATIC_PAGE);
  await page.evaluate(() => localStorage.clear());
  if (o.before) await page.addInitScript(o.before);
  await page.goto(o.path ?? '/');
  await expect(page.locator('app-top-eight-panel .entry')).toHaveCount(8);
  return asked;
}

/**
 * To the end of the page and back to the top, one screen at a time. The page's height is read again at every step: right
 * after a change of the text size it was once read at half its length, and the last panels never came near the screen.
 * Gives the height at the end.
 */
async function scrollThrough(page: Page): Promise<number> {
  const step = page.viewportSize()!.height;
  let height = 0;
  for (let y = 0; y === 0 || y < height; y += step) {
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
    await page.waitForTimeout(120);
    height = await page.evaluate(() => document.documentElement.scrollHeight);
  }
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  return height;
}

/** Places of card pictures: how many show a picture that is there, and how many their placeholder. */
const places = (page: Page) =>
  page.evaluate(() => ({
    pictures: [...document.querySelectorAll<HTMLImageElement>('main img.card-image:not(.dimmed)')].filter((i) => i.complete && i.naturalWidth > 0).length,
    placeholders: document.querySelectorAll('main .placeholder:not(.dimmed)').length,
  }));

async function shot(page: Page, name: string): Promise<void> {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/h2000-${name}.png`, fullPage: true });
}

/** 3 in the fan, 3 guide cards, 1 strip card, 2 tiles, 2 wishes, 3 friend pictures, 8 placings. */
const ALL_PLACES = 22;

for (const size of SIZES) {
  test(`HOME-080 / SPEC-017 AC 17 (${size.width}): three pictures at first, Hextech Ray before the others; six after scrolling, each once; none more after that`, async ({ page }) => {
    const asked = await open(page, size);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    expect(asked[0]).toBe('OGN-009');
    expect([...asked].sort()).toEqual(HERO);
    await scrollThrough(page);
    await expect.poll(() => places(page)).toEqual({ pictures: ALL_PLACES, placeholders: 0 });
    expect(asked.length).toBe(6);
    expect(asked.slice(3).sort()).toEqual(LEGENDS);
    await scrollThrough(page);
    expect(asked.length).toBe(6);
    await shot(page, `home-${size.width}`);
  });

  test(`HOME-072 / SPEC-017 AC 12 (${size.width}): pictures that come late move and resize nothing`, async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>((ok) => (release = ok));
    await open(page, size, { answer: (route) => held.then(() => answerPicture(route)) });
    const boxes = () =>
      page.evaluate(() => ({
        height: document.documentElement.scrollHeight,
        boxes: [...document.querySelectorAll('app-home-page figure.panel, app-ownership-fan')].map((e) => {
          const r = e.getBoundingClientRect();
          return [r.width, r.height];
        }),
      }));
    const before = await boxes();
    expect(before.boxes.length).toBe(8);
    expect(await places(page)).toEqual({ pictures: 0, placeholders: ALL_PLACES });
    release();
    await scrollThrough(page);
    await expect.poll(() => places(page)).toEqual({ pictures: ALL_PLACES, placeholders: 0 });
    const after = await boxes();
    expect(Math.abs(after.height - before.height)).toBeLessThanOrEqual(1);
    after.boxes.forEach(([w, h], i) => {
      expect(Math.abs(w - before.boxes[i][0]), `width of ${i}`).toBeLessThanOrEqual(1);
      expect(Math.abs(h - before.boxes[i][1]), `height of ${i}`).toBeLessThanOrEqual(1);
    });
  });
}

test('HOME-081 / SPEC-017 AC 18: with data saver on no picture is asked for; named placeholders everywhere, texts and actions as usual', async ({ page }) => {
  const asked = await open(page, PHONE, {
    before: () => Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }),
  });
  await scrollThrough(page);
  expect(asked).toEqual([]);
  expect(await places(page)).toEqual({ pictures: 0, placeholders: ALL_PLACES });
  await expect(page.locator('.fan .placeholder:not(.dimmed)')).toHaveText(['Falling Star', 'Thousand-Tailed Watcher', 'Hextech Ray']);
  expect(await page.locator('#friends .placeholder').first().evaluate((e) => getComputedStyle(e).fontSize)).toBe('0px'); // a blank box
  await expect(page.locator('.feature-actions a')).toHaveCount(6);
  await shot(page, 'home-390-data-saver');
});

test('HOME-081 / SPEC-017 AC 19: every picture fails: placeholders stay, no message, each asked for once, no uncaught error', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const asked = await open(page, DESKTOP, { answer: (route) => route.abort() });
  await scrollThrough(page);
  await scrollThrough(page);
  expect([...asked].sort()).toEqual([...HERO, ...LEGENDS].sort());
  expect(await places(page)).toEqual({ pictures: 0, placeholders: ALL_PLACES });
  await expect(page.locator('main [role="alert"], main .error')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('HOME-081 / SPEC-017 AC 19: without IntersectionObserver only the hero\'s three load; the friends and the Top 8 keep their placeholders', async ({ page }) => {
  const asked = await open(page, DESKTOP, { before: () => Reflect.deleteProperty(window, 'IntersectionObserver') });
  await scrollThrough(page);
  expect([...asked].sort()).toEqual(HERO);
  await expect(page.locator('#friends .placeholder:not(.dimmed)')).toHaveCount(3);
  await expect(page.locator('#winning-decks .placeholder:not(.dimmed)')).toHaveCount(8);
});

test('HOME-040 / SPEC-017 AC 6, AC 19: offline before any picture came, Home is whole with its placeholders', async ({ page, context }) => {
  await open(page, PHONE, { answer: (route) => route.abort() });
  await context.setOffline(true);
  await scrollThrough(page);
  await expect(page.locator('app-home-page > section')).toHaveCount(9);
  expect(await places(page)).toEqual({ pictures: 0, placeholders: ALL_PLACES });
  await context.setOffline(false);
});

test('HOME-070 / SPEC-017 AC 20: pictures that come after 2 seconds: the fan fills once, on its placeholders, and the pictures show the final fill at once', async ({ page }) => {
  await open(page, DESKTOP, {
    motion: true,
    answer: (route) => new Promise<void>((ok) => setTimeout(ok, 2000)).then(() => answerPicture(route)),
    before: () => {
      const w = window as unknown as { __fills: number };
      w.__fills = 0;
      document.addEventListener('animationstart', (e) => {
        if (e.animationName.endsWith('fill-in') && (e.target as Element).closest('app-ownership-fan')) w.__fills++;
      });
    },
  });
  await expect(page.locator('.fan img.card-image:not(.dimmed)')).toHaveCount(3);
  await page.waitForTimeout(400);
  const m = await page.evaluate(() => ({
    fills: (window as unknown as { __fills: number }).__fills,
    fillClasses: document.querySelectorAll('.fan .art--fill-in').length,
    // The missing card is dimmed whole, the 1 of 3 card from a third on.
    clips: [...document.querySelectorAll('.fan .dimmed')].map((e) => getComputedStyle(e).clipPath),
  }));
  // One start per card at most.
  expect(m.fills).toBeGreaterThan(0);
  expect(m.fills).toBeLessThanOrEqual(3);
  expect(m.fillClasses).toBe(0);
  expect(m.clips[0]).toMatch(/0(px|%)?\)$/);
  expect(m.clips[1]).toMatch(/33\.3/);
});

test('HOME-041 / SPEC-017 AC 5: Tab visits the hero, the steps, the six band actions and the footer, never a panel; captions, chips and text alternatives', async ({ page }) => {
  await open(page, DESKTOP);
  const inMain: string[] = [];
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement;
      return { name: (e.textContent ?? '').replace(/\s+/g, ' ').trim(), main: !!e.closest('app-home-page'), panel: !!e.closest('figure'), footer: !!e.closest('footer') };
    });
    expect(at.panel).toBe(false);
    if (at.main) inMain.push(at.name);
    if (at.footer) break;
  }
  expect(inMain).toEqual([
    'Add to your collection',
    'Import deck',
    'Add your cards',
    'Add a deck',
    "See what's missing",
    'Build a deck',
    'Add cards',
    'Open Collection',
    'Open Wishlist',
    'Open Friends',
    'Open Decks',
  ]);

  const spoken: [string, string, string, string][] = [
    ['deck-building', 'New deck', 'Example', "Example: the steps of a new deck with Main Deck open, three cards with 3 copies each, and the deck's stats: 40 cards, average might 1.8."],
    ['add-cards', 'Scan cards', 'Example', 'Example: Hextech Ray scanned twice, and two other ways to add cards: I own this deck and Set checklist.'],
    ['collection-folders', 'Collection', 'Example', 'Example: Master collection, Card Inbox, In decks and two folders, and two cards: 3 foil copies of Hextech Ray and 1 Thousand-Tailed Watcher.'],
    ['wishlist', 'Wishlist', 'Example', "Example: a deck's 5 missing copies on the wishlist: Falling Star and Thousand-Tailed Watcher."],
    ['friends', 'Friends', 'Example', 'Example: two friends with the Legends of their decks and what they share. One sent a trade.'],
    ['locks-history', 'Deck history', 'Example', 'Example: a locked deck with its last two saved versions.'],
    ['winning-decks', 'Tournaments', 'Real results', "Results of the Riftbound Regional Championship: Europe, Nov 6, 2026 to Nov 8, 2026, as published by Riot Games: 1st Kennen; 2nd, 3rd and 4th Riven; 5th Kai'Sa; 6th Riven; 7th and 8th Kennen."],
  ];
  for (const size of SIZES) {
    await page.setViewportSize(size);
    for (const [id, screen, chip, alt] of spoken) {
      // The capitals come from CSS, so compare without them.
      const said = (await page.locator(`#${id} figure`).ariaSnapshot()).replace(/\s+/g, ' ').toLowerCase();
      expect(said, `${id} at ${size.width}`).toContain(`rift builder / ${screen}, ${chip}. ${alt}`.toLowerCase());
    }
  }
});

test('HOME-042 / HOME-044 / HOME-050 / SPEC-017 AC 7, AC 8: the page text has no price, percentage, middle dot, meta wording, player name or old example', async ({ page }) => {
  await open(page, DESKTOP);
  await scrollThrough(page);
  const text = await page.evaluate(() => {
    const copy = document.querySelector('app-home-page')!.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('[inert] .visually-hidden').forEach((n) => n.remove()); // in an inert panel: neither seen nor spoken
    return copy.textContent!;
  });
  expect(text).not.toMatch(/[$€·]|\d\s?%/);
  expect(text).not.toMatch(/win rate|play rate|popular|trending|coming soon|\btier\b|\bmeta\b/i);
  expect(text).not.toMatch(/ASC Evansrhim|Sonecon|DiamondHat|BQO Caravaggio|CTCG DZiden|lets see lol|HXN Gonkra|On Curve Willy/);
  expect(text).not.toMatch(/Storm Control|Missing card(?!s)|Regional Qualifier|Store Championship|Import your cards|See an example deck/i);
});

for (const size of SIZES) {
  test(`HOME-026 / SPEC-017 AC 15 (${size.width}): Add cards: the strip card on black, at most 420 px and centered, with the two look-alikes under it`, async ({ page }) => {
    await open(page, size);
    const band = page.locator('#add-cards');
    await expect(band.locator('.feature-actions a')).toHaveAttribute('href', '/collection?add=1');
    await expect(band.locator('.strip-name')).toHaveText('Hextech Ray');
    await expect(band.locator('.strip-code')).toHaveText('OGN-009/298');
    await expect(band.locator('.ex-buttons .button')).toHaveText(['I own this deck', 'Set checklist']);
    const m = await band.evaluate((b) => {
      const r = (q: string) => b.querySelector(q)!.getBoundingClientRect();
      const stage = r('.ex-stage');
      const strip = r('[app-scan-strip-card]');
      return { width: strip.width, off: Math.abs(strip.left - stage.left - (stage.right - strip.right)), under: r('.ex-buttons').top >= stage.bottom, black: getComputedStyle(b.querySelector('.ex-stage')!).backgroundColor };
    });
    expect(m.width).toBeLessThanOrEqual(420);
    expect(m.off).toBeLessThanOrEqual(1);
    expect(m.under).toBe(true);
    expect(m.black).toBe('rgb(0, 0, 0)');
    const tops = await band.locator('.ex-buttons .button').evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
  });

  test(`HOME-027 / SPEC-017 AC 16 (${size.width}): Friends: two tiles, side by side in a panel of 36rem or more, else stacked; no ⋮`, async ({ page }) => {
    await open(page, size);
    const band = page.locator('#friends');
    await expect(band.locator('.feature-actions a')).toHaveAttribute('href', '/friends');
    await expect(band.locator('.ex-friend .name')).toHaveText(['PoroPal', 'RuneRider']);
    await expect(band.locator('.trade-chip')).toHaveText(['Trade waiting for you']);
    const m = await band.evaluate((b) => {
      const [a, c] = [...b.querySelectorAll('.ex-friend')].map((e) => e.getBoundingClientRect());
      return { panel: b.querySelector('.panel')!.clientWidth, beside: Math.abs(a.top - c.top) <= 1 && c.left >= a.right, stacked: c.top >= a.bottom, pictures: [...b.querySelectorAll('.ex-friend')].map((e) => e.querySelectorAll('app-card-thumb').length) };
    });
    expect(m.pictures).toEqual([2, 1]);
    expect(m.beside).toBe(m.panel >= 576);
    expect(m.stacked).toBe(m.panel < 576);
    expect(m.beside).toBe(size === DESKTOP);
    expect(await band.innerText()).not.toMatch(/more|⋮/i);
  });
}

test('HOME-064 / HOME-063 / SPEC-017 AC 10 (390 x 844): the footer starts within 6,200 px, the guide cards are 3 across, every card tile is at least 96 px wide', async ({ page }) => {
  await open(page, PHONE);
  const m = await page.evaluate(() => {
    const w = (q: string) => [...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect());
    return {
      footer: Math.round(w('footer')[0].top + scrollY),
      guideTops: new Set(w('app-guide-card').map((r) => Math.round(r.top))).size,
      tiles: w('app-home-page :is(app-guide-card, app-collection-tile, app-wishlist-tile)').map((r) => Math.round(r.width)),
    };
  });
  console.log('HOME-064 390', JSON.stringify(m));
  expect(m.footer).toBeLessThanOrEqual(6200);
  expect(m.guideTops).toBe(1);
  expect(m.tiles.length).toBe(7);
  for (const w of m.tiles) expect(w).toBeGreaterThanOrEqual(96);
});

test('HOME-020 (768, 390, 375, 360): the step chain names the open step, and the whole name fits its tag', async ({ page }) => {
  for (const width of [768, 390, 375, 360]) {
    await open(page, { width, height: 844 });
    const names = page.locator('#deck-building .step-name:visible');
    await expect(names).toHaveText(['Main Deck']);
    const m = await names.evaluate((n) => {
      const tag = n.closest('.tag')!;
      const [box, name, mark] = [tag, n, tag.querySelector('app-icon')!].map((e) => e.getBoundingClientRect());
      const list = n.closest('ol')!;
      return {
        panel: n.closest('.panel')!.clientWidth,
        left: mark.left - box.left,
        right: box.right - name.right,
        cut: Math.max(n.scrollWidth - n.clientWidth, tag.scrollWidth - tag.clientWidth, list.scrollWidth - list.clientWidth),
      };
    });
    console.log(`HOME-020 ${width}`, JSON.stringify(m));
    // The tag's slanted ends take up to 6 px at the height of the text.
    expect(m.left).toBeGreaterThanOrEqual(8);
    expect(m.right).toBeGreaterThanOrEqual(8);
    expect(m.cut).toBe(0);
  }
});

test('HOME-064 (1440, 1024, 768): every panel is composed: nothing pinned to one side, no empty half; no sideways scroll', async ({ page }) => {
  for (const width of [1440, 1024, 768]) {
    await open(page, { width, height: 900 });
    const m = await page.evaluate(() => ({
      extra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      slack: [...document.querySelectorAll('#collection-folders .panel-body, #wishlist .ex-wishes, #add-cards .ex-stage')].map((body) => {
        const b = body.getBoundingClientRect();
        const kids = [...body.children].map((c) => c.getBoundingClientRect());
        return { left: Math.min(...kids.map((k) => k.left)) - b.left, right: b.right - Math.max(...kids.map((k) => k.right)), width: b.width };
      }),
    }));
    console.log(`HOME-064 ${width}`, JSON.stringify(m));
    expect(m.extra).toBeLessThanOrEqual(0);
    for (const s of m.slack) {
      expect(Math.abs(s.left - s.right)).toBeLessThanOrEqual(4);
      expect(s.right).toBeLessThan(s.width / 3);
    }
  }
});

test('HOME-061 (1440 to 641): the hero has two columns, the whole fan is on the page beside the copy, no chip over another (at 1440 they touch); no sideways scroll', async ({ page }) => {
  await open(page, DESKTOP);
  for (const width of [1440, 1280, 1100, 1025, 1024, 960, 900, 820, 768, 700, 641]) {
    await page.setViewportSize({ width, height: 900 });
    const measure = () =>
      page.evaluate(() => {
        const rect = (e: Element) => e.getBoundingClientRect();
        const fan = [...document.querySelectorAll('app-ownership-fan :is(.fan-art, .fan-chip)')].map(rect);
        const chips = [...document.querySelectorAll('app-ownership-fan .fan-chip')].map(rect);
        const ink = [...document.querySelectorAll('.hero-title .line, .hero-lede')].map((e) => {
          const range = document.createRange();
          range.selectNodeContents(e);
          return range.getBoundingClientRect().right;
        });
        const buttons = [...document.querySelectorAll('.hero-actions a')].map((e) => rect(e).right);
        return {
          extra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          left: Math.min(...fan.map((r) => r.left)) - Math.max(...ink, ...buttons),
          right: rect(document.body).right - Math.max(...fan.map((r) => r.right)),
          // Per pair, 1-2, 1-3, 2-3: how far one chip lies over the other in px; negative is the space between them.
          over: [[0, 1], [0, 2], [1, 2]].map(([i, j]) => {
            const [a, b] = [chips[i], chips[j]];
            return Math.round(10 * Math.min(a.right - b.left, b.right - a.left, a.bottom - b.top, b.bottom - a.top)) / 10;
          }),
        };
      });
    // The cards move to their new places with a transition, very short with reduced motion: measure when all stand still.
    await page.evaluate(async () => {
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      await frame();
      await frame();
      await Promise.all(document.querySelector('app-ownership-fan')!.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => null)));
      await frame();
    });
    const m = await measure();
    console.log(`HOME-061 ${width}`, JSON.stringify(m));
    expect(m.extra).toBeLessThanOrEqual(0);
    expect(m.left, `fan beside the copy at ${width}`).toBeGreaterThanOrEqual(0);
    expect(m.right, `fan inside the page at ${width}`).toBeGreaterThanOrEqual(0);
    for (const px of m.over) expect(px, `chips at ${width}`).toBeLessThanOrEqual(3);
  }
});

test('HOME-043: the placing tag and the FOIL mark have at least 4.5:1 contrast, in both themes', async ({ page }) => {
  for (const scheme of ['dark', 'light'] as const) {
    await open(page, DESKTOP, { scheme });
    const ratios = await page.evaluate(() => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const light = (color: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        if (a !== 255) return NaN; // must be opaque: the picture would show through
        const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * x + 0.7152 * y + 0.0722 * z;
      };
      return ['.placing', '#collection-folders .ribbon--foil'].map((q) => {
        const cs = getComputedStyle(document.querySelector(q)!);
        const [a, b] = [light(cs.color), light(cs.backgroundColor)].sort((x, y) => y - x);
        return (a + 0.05) / (b + 0.05);
      });
    });
    console.log(`HOME-043 ${scheme}`, JSON.stringify(ratios));
    for (const r of ratios) expect(r).toBeGreaterThanOrEqual(4.5);
  }
});

for (const size of SIZES) {
  test(`CAT-080 / SPEC-004 AC 27 (${size.width}): Tournaments shows the one real Top 8, in one row or two rows of four, with exactly the three Legend pictures; nothing to focus`, async ({ page }) => {
    const asked = await open(page, size, { path: '/tournaments' });
    await expect.poll(() => places(page)).toEqual({ pictures: 8, placeholders: 0 });
    expect([...asked].sort()).toEqual(LEGENDS);
    const figure = page.locator('main figure.panel');
    await expect(figure).toHaveCount(1);
    await expect(figure.locator('.panel-caption')).toHaveText('Rift Builder / Tournaments, Real results');
    await expect(figure.locator('.event-name')).toHaveText('Riftbound Regional Championship: Europe');
    await expect(figure.locator('.event-when')).toHaveText('Nov 6, 2026 to Nov 8, 2026');
    await expect(figure.locator('.placing')).toHaveText(['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th']);
    await expect(figure.locator('.legend')).toHaveText(['Kennen', 'Riven', 'Riven', 'Riven', "Kai'Sa", 'Riven', 'Kennen', 'Kennen']);
    await expect(figure.locator('.source')).toHaveText('Source: Riot Games, Best Ofs for the European Championship, Nov 11, 2026. Played before the Nov 23, 2026 bans.');
    await expect(figure.locator('a, button, summary, [tabindex]')).toHaveCount(0);
    expect(await page.locator('main').innerText()).not.toMatch(/ASC Evansrhim|Example|Regional Qualifier|Store Championship/i);
    const m = await figure.evaluate((f) => {
      const box = f.getBoundingClientRect();
      const entries = [...f.querySelectorAll('.entry')].map((e) => e.getBoundingClientRect());
      const rows = new Map<number, number>();
      for (const e of entries) rows.set(Math.round(e.top), (rows.get(Math.round(e.top)) ?? 0) + 1);
      return { rows: [...rows.values()], inside: entries.every((e) => e.left >= box.left && e.right <= box.right), extra: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    expect(m).toEqual({ rows: size === DESKTOP ? [8] : [4, 4], inside: true, extra: expect.any(Number) });
    expect(m.extra).toBeLessThanOrEqual(0);
    await shot(page, `tournaments-${size.width}`);
  });
}

test('CAT-080 / SPEC-004 AC 27: with data saver on Tournaments asks for no picture and shows named placeholders', async ({ page }) => {
  const asked = await open(page, PHONE, {
    path: '/tournaments',
    before: () => Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }),
  });
  await page.waitForLoadState('networkidle');
  expect(asked).toEqual([]);
  await expect(page.locator('main .placeholder:not(.dimmed)')).toHaveText(['Kennen', 'Riven', 'Riven', 'Riven', "Kai'Sa", 'Riven', 'Kennen', 'Kennen']);
});

/** In every panel: text that sticks out of it, is cut off, lies on other text, or stands in pieces of a word. */
const textFaults = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    for (const panel of document.querySelectorAll<HTMLElement>('app-home-page figure.panel')) {
      const where = panel.closest('section')!.id;
      const box = panel.getBoundingClientRect();
      const texts: { said: string; holder: HTMLElement; rects: DOMRect[] }[] = [];
      const walk = document.createTreeWalker(panel.querySelector('.panel-body')!, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const holder = n.parentElement!;
        const said = (n.textContent ?? '').trim();
        if (!said || holder.closest('.visually-hidden, [hidden], app-card-thumb')) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
        if (!rects.length) continue; // not shown at this size
        texts.push({ said, holder, rects });
        const name = `${where}: "${said}"`;
        if (rects.some((r) => r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1)) out.push(`${name} sticks out of its panel`);
        for (let e: HTMLElement | null = holder; e && e !== panel; e = e.parentElement) {
          if (getComputedStyle(e).overflow === 'visible' && !e.matches('.placeholder, .button, .tag')) continue;
          if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) {
            out.push(`${name} is cut off in ${e.className || e.tagName}`);
            break;
          }
        }
        const lines = new Set(rects.map((r) => Math.round(r.top))).size;
        if (lines > said.split(/[\s-]+/).length) out.push(`${name} takes ${lines} lines`);
      }
      // Text on text; the names on the placeholders lie under the tags by design.
      const loose = texts.filter((t) => !t.holder.closest('.placeholder'));
      for (let i = 0; i < loose.length; i++)
        for (let j = i + 1; j < loose.length; j++)
          for (const a of loose[i].rects)
            for (const b of loose[j].rects) {
              const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
              // A line's box is taller than its letters: a little overlap up and down is no fault.
              if (across > 1 && down > 0.3 * Math.min(a.height, b.height)) out.push(`${where}: "${loose[i].said}" lies on "${loose[j].said}"`);
            }
      // Cards, tiles and drawn buttons keep inside too, and cards lie on no name.
      for (const e of panel.querySelectorAll<HTMLElement>('app-card-art, .button, .tag, .col, .place-link, .version-row, .ex-friend')) {
        const r = e.getBoundingClientRect();
        if (r.left < box.left - 1 || r.right > box.right + 1) out.push(`${where}: ${e.className || e.tagName} sticks out of its panel`);
        if (!e.matches('app-card-art')) continue;
        for (const t of loose) {
          if (e.closest('app-guide-card, app-collection-tile, app-wishlist-tile, [app-scan-strip-card], .entry')?.contains(t.holder)) continue; // its own tags
          if (t.rects.some((x) => Math.min(x.right, r.right) - Math.max(x.left, r.left) > 1 && Math.min(x.bottom, r.bottom) - Math.max(x.top, r.top) > 2)) out.push(`${where}: a card lies on "${t.said}"`);
        }
      }
    }
    return [...new Set(out)];
  });

for (const width of [390, 360, 320]) {
  test(`H-1943 (${width}): with text at 200 % nothing in Home's seven panels overlaps, sticks out or is cut off, with the pictures and without them`, async ({ page }) => {
    for (const pictures of [false, true]) {
      // Without first: the browser may keep the pictures of an earlier load.
      await open(page, { width, height: 844 }, pictures ? {} : { answer: (route) => route.abort() });
      await expect(page.locator('app-home-page figure.panel')).toHaveCount(7);
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await expect(page.locator('html')).toHaveCSS('font-size', '32px');
      const height = await scrollThrough(page);
      console.log(`H-1943 ${width} ${pictures ? 'pictures' : 'no pictures'}: page ${height} px`);
      if (pictures) await expect.poll(async () => (await places(page)).placeholders).toBe(0);
      await shot(page, `home-${width}-200${pictures ? '' : '-no-pictures'}`);
      expect.soft(await textFaults(page), `${width} px, ${pictures ? 'pictures' : 'no pictures'}`).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      await page.context().unroute(PICTURE_URL);
    }
  });

  test(`H-1943 (${width}): at normal text size the panels' text keeps its size`, async ({ page }) => {
    await open(page, { width, height: 844 });
    const sizes = await page.evaluate(() =>
      ['#collection-folders .row-name', '#collection-folders .row-count', '#deck-building .level', '#wishlist .tile .name', '#friends .name', '#locks-history .when'].map((q) => getComputedStyle(document.querySelector(q)!).fontSize),
    );
    expect(sizes).toEqual(['14px', '12px', '11px', '14px', '16px', '14px']);
  });
}

for (const path of ['/', '/tournaments']) {
  test(`H-1981 (${path}): with reduced motion nothing in the panels moves, on loading or on scrolling; the Top 8 has nothing to open`, async ({ page }) => {
    await open(page, PHONE, {
      path,
      before: () => {
        const w = window as unknown as { __moves: string[] };
        w.__moves = [];
        // Longer than the app-wide 0.01 ms: something that can be seen.
        const note = (e: Event) => {
          const t = e.target as Element;
          if (!t.closest?.('figure.panel')) return;
          for (const a of t.getAnimations({ subtree: false })) {
            if (Number(a.effect?.getComputedTiming().duration ?? 0) > 1) w.__moves.push(`${e.type} on ${t.className || t.tagName}`);
          }
        };
        for (const type of ['transitionrun', 'animationstart']) document.addEventListener(type, note, true);
      },
    });
    await scrollThrough(page);
    const m = await page.evaluate(() => {
      const seconds = (s: string) => Math.max(...s.split(',').map((x) => parseFloat(x) * (x.trim().endsWith('ms') ? 0.001 : 1)));
      const timed: string[] = [];
      for (const e of document.querySelectorAll('figure.panel, figure.panel *'))
        for (const pseudo of ['', '::before', '::after', '::details-content']) {
          if (pseudo === '::details-content' && e.tagName !== 'DETAILS') continue;
          const cs = getComputedStyle(e, pseudo || undefined);
          if (seconds(cs.transitionDuration) > 0.001 || (cs.animationName !== 'none' && seconds(cs.animationDuration) > 0.001)) timed.push(`${e.className || e.tagName}${pseudo}`);
        }
      return {
        moves: (window as unknown as { __moves: string[] }).__moves,
        running: [...document.querySelectorAll('figure.panel')].flatMap((f) => f.getAnimations({ subtree: true })).filter((a) => a.playState === 'running').length,
        timed: [...new Set(timed)],
        details: document.querySelectorAll('app-top-eight-panel :is(details, summary)').length,
      };
    });
    expect(m).toEqual({ moves: [], running: 0, timed: [], details: 0 });
  });
}
