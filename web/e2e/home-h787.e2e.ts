/**
 * H-787 / H-792 (SPEC-017 Home; Brief H-786 §1.7) in a real browser: jsdom has no layout, so the compact hero, widths,
 * phone layout, layout shift, scroll behaviour, the gate on Home's links and the network log are checked here.
 * Signed out = empty localStorage; signed in = the Large test set (fixtures.ts, SPEC-013). Firebase is blocked in both.
 * Measured values are logged. Set H787_SHOTS=<dir> to also save screenshots (prefix h787-).
 */
import { expect, test, type Page, type Response } from '@playwright/test';
import { standInPictures } from './card-pictures';
import { STATIC_PAGE, blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

const SHOTS = process.env['H787_SHOTS'];
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 375, height: 812 };

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

async function openSignedOut(page: Page, size = DESKTOP, scheme: 'light' | 'dark' = 'dark'): Promise<void> {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
  await page.goto(STATIC_PAGE);
  await page.evaluate(() => localStorage.clear());
  await page.goto('/');
  await expect(page.locator('#winning-decks')).toBeVisible();
}

async function shot(page: Page, name: string, fullPage = false): Promise<void> {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/h787-${name}.png`, fullPage });
}

test('HOME-060 / HOME-061 / HOME-043 / AC 9: in light and dark at 1440 x 900 no element is viewport tall, the hero ends <= 540 px into main and band 3 h2 is above the fold', async ({ page }) => {
  for (const scheme of ['dark', 'light'] as const) {
    await openSignedOut(page, DESKTOP, scheme);
    const m = await page.evaluate(() => {
      const vh = innerHeight;
      const tied = [...document.querySelectorAll('app-home-page, app-home-page *')].filter((e) => {
        const cs = getComputedStyle(e);
        return Math.round(parseFloat(cs.minHeight)) === vh || Math.round(e.getBoundingClientRect().height) === vh;
      }).length;
      const mainTop = document.querySelector('main.site-main')!.getBoundingClientRect().top;
      return {
        tied,
        heroBottom: Math.round(document.querySelector('app-home-page .hero')!.getBoundingClientRect().bottom - mainTop),
        band3H2Top: Math.round(document.querySelector('#deck-building-title')!.getBoundingClientRect().top),
      };
    });
    console.log(`HOME-061 1440 ${scheme}`, JSON.stringify(m));
    expect(m.tied).toBe(0);
    expect(m.heroBottom).toBeLessThanOrEqual(540);
    expect(m.band3H2Top).toBeLessThan(900);
    await expect(page.locator('#deck-building-title')).toBeInViewport();
    await shot(page, `1440-${scheme}`);
  }
});

test('HOME-061 / AC 9: at 375 x 812 both hero buttons are visible without scrolling', async ({ page }) => {
  for (const scheme of ['dark', 'light'] as const) {
    await openSignedOut(page, PHONE, scheme);
    const bottoms = await page.$$eval('.hero-actions a', (as) => as.map((a) => Math.round(a.getBoundingClientRect().bottom)));
    console.log(`HOME-061 375 ${scheme} hero button bottoms`, JSON.stringify(bottoms));
    expect(bottoms.length).toBe(2);
    for (const b of bottoms) expect(b).toBeLessThan(812);
    await shot(page, `375-${scheme}`);
  }
});

test('HOME-062 / HOME-025 / AC 10: at 1440 the content is at most the app canvas (88rem), copy columns <= 36rem, panels alternate R/L/R/L/R/L/R, no tall empty blocks', async ({ page }) => {
  await openSignedOut(page);
  const m = await page.evaluate(() => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const host = document.querySelector('app-home-page')!.getBoundingClientRect();
    const canvas = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--content-max-width')) * rem;
    const bandSpace = parseFloat(getComputedStyle(document.querySelector('app-home-page')!).getPropertyValue('--band-space')) || 0;
    const bands = [...document.querySelectorAll<HTMLElement>('app-home-page section.feature')].map((s) => {
      const c = s.querySelector('.feature-copy')!.getBoundingClientRect();
      const p = s.querySelector(':scope > figure')!.getBoundingClientRect();
      const box = s.getBoundingClientRect();
      const cs = getComputedStyle(s);
      const inner = box.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const content = Math.max(c.height, p.height);
      return { side: p.left > c.left ? 'right' : 'left', copyW: Math.round(c.width), slack: Math.round(inner - content) };
    });
    return { width: Math.round(host.width), canvas: Math.round(canvas), rem, bands, bandSpace };
  });
  console.log('HOME-062 1440', JSON.stringify(m));
  expect(m.width).toBeLessThanOrEqual(m.canvas);
  expect(m.bands.map((b) => b.side)).toEqual(['right', 'left', 'right', 'left', 'right', 'left', 'right']);
  for (const b of m.bands) {
    expect(b.copyW).toBeLessThanOrEqual(36 * m.rem);
    // Content-driven height: the band is as tall as its taller column, no empty block above or below it.
    expect(b.slack).toBeLessThanOrEqual(2);
  }
});

test('HOME-063 / HOME-012 / HOME-025 / AC 10: at 375 one column, panel after its action, no horizontal scroll, 44 px actions, readable tiles, no one-word h1 line', async ({ page }) => {
  await openSignedOut(page, PHONE);
  const m = await page.evaluate(() => {
    const bands = [...document.querySelectorAll<HTMLElement>('app-home-page section.feature:not(#winning-decks)')].map((s) => {
      const action = s.querySelector('.feature-actions a')!.getBoundingClientRect();
      const p = s.querySelector(':scope > figure')!.getBoundingClientRect();
      return { panelBelow: p.top >= action.bottom - 1, actionH: Math.round(action.height), panelW: Math.round(p.width) };
    });
    const lastWords = [...document.querySelectorAll('h1 .line')].map((l) => {
      const range = document.createRange();
      const words: { top: number; w: string }[] = [];
      const text = l.firstChild as Text;
      let i = 0;
      for (const w of (text.textContent ?? '').split(' ')) {
        range.setStart(text, i);
        range.setEnd(text, i + w.length);
        words.push({ top: Math.round(range.getBoundingClientRect().top), w });
        i += w.length + 1;
      }
      const lastTop = words.at(-1)!.top;
      return words.filter((x) => x.top === lastTop).length;
    });
    return {
      hScroll: document.documentElement.scrollWidth > innerWidth,
      bands,
      gutterW: Math.round(document.querySelector('app-home-page')!.getBoundingClientRect().width),
      cardTiles: [...document.querySelectorAll('app-home-page :is(app-collection-tile, app-guide-card, app-wishlist-tile)')].map((t) => Math.round(t.getBoundingClientRect().width)),
      heroButtons: [...document.querySelectorAll('.hero-actions a')].map((a) => Math.round(a.getBoundingClientRect().height)),
      lastWords,
    };
  });
  console.log('HOME-063 375', JSON.stringify(m));
  expect(m.hScroll).toBe(false);
  for (const b of m.bands) {
    expect(b.panelBelow).toBe(true);
    expect(b.actionH).toBeGreaterThanOrEqual(44);
    expect(b.panelW).toBe(m.gutterW);
  }
  for (const h of m.heroButtons) expect(h).toBeGreaterThanOrEqual(44);
  expect(m.cardTiles.length).toBe(7);
  for (const w of m.cardTiles) expect(w).toBeGreaterThanOrEqual(96);
  for (const n of m.lastWords) expect(n).toBeGreaterThan(1);
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test('H-1748: Home at 320 px fits with a wide system font (DejaVu Sans, or Verdana where it is missing)', async ({ page }) => {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  await expect(page.locator('app-ownership-fan .fan-chip')).toHaveCount(3);
  await page.evaluate(() => document.documentElement.style.setProperty('--font-sans', "'DejaVu Sans', Verdana, sans-serif"));
  const m = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    chips: [...document.querySelectorAll('app-ownership-fan .fan-chip')].map((c) => {
      const r = c.getBoundingClientRect();
      return { left: r.left, right: r.right };
    }),
  }));
  expect(m.page).toBeLessThanOrEqual(320);
  for (const c of m.chips) {
    expect(c.left).toBeGreaterThanOrEqual(0);
    expect(c.right).toBeLessThanOrEqual(320);
  }
});

test('H-1841 / SYNC-191 (f) / SPEC-010 AC 141: signed out with text at 200 % at 390, 360 and 320 Home has no sideways scroll and the whole fan is on screen, both themes', async ({ page }) => {
  for (const scheme of ['light', 'dark'] as const)
    for (const width of [390, 360, 320]) {
      await openSignedOut(page, { width, height: 844 }, scheme);
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await expect(page.locator('app-ownership-fan .fan-chip')).toHaveCount(3);
      const m = await page.evaluate(() => {
        const room = document.documentElement.clientWidth;
        const x = (e: Element) => {
          const r = e.getBoundingClientRect();
          return { left: Math.round(r.left), right: Math.round(r.right) };
        };
        return {
          extra: document.documentElement.scrollWidth - room,
          room,
          wide: [...document.querySelectorAll('main *, footer *')].filter((e) => x(e).right > room).map((e) => `${e.tagName} ${e.className} ${x(e).right}`).slice(0, 8),
          stepsCut: [...document.querySelectorAll('.step')].filter((e) => e.scrollWidth > e.clientWidth).length,
          fan: [...document.querySelectorAll('app-ownership-fan .fan-art, app-ownership-fan .fan-chip')].map(x),
        };
      });
      console.log(`H-1841 ${width} ${scheme}`, JSON.stringify(m));
      await shot(page, `h1841-200-${width}-${scheme}`);
      expect(m.extra, `sideways scroll at ${width}: ${m.wide.join(' | ')}`).toBeLessThanOrEqual(0);
      expect(m.stepsCut).toBe(0);
      for (const b of m.fan) {
        expect(b.left).toBeGreaterThanOrEqual(0);
        expect(b.right).toBeLessThanOrEqual(m.room);
      }
    }
});

test('H-1841: at normal text size Home is as it was at 390 and 360: fan cards 112 px wide, chip text 12 px, the step titles beside their icons', async ({ page }) => {
  for (const width of [390, 360]) {
    await openSignedOut(page, { width, height: 844 });
    const fan = page.locator('app-ownership-fan');
    expect(await fan.locator('.fan-card').evaluateAll((els) => els.map((e) => (e as HTMLElement).offsetWidth))).toEqual([112, 112, 112]);
    expect(await fan.locator('.fan-chip').evaluateAll((els) => els.map((e) => getComputedStyle(e).fontSize))).toEqual(['12px', '12px', '12px']);
    const beside = await page.locator('.step').evaluateAll((els) =>
      els.map((e) => {
        const [icon, title] = ['.step-icon', '.step-title'].map((q) => e.querySelector(q)!.getBoundingClientRect());
        return title.left - icon.right === 16 && title.top > icon.top && title.bottom < icon.bottom;
      }),
    );
    expect(beside).toEqual([true, true, true]);
  }
});

test('HOME-072 / AC 12: with slow scripts the panels keep their size from the first frame and nothing below them moves (CLS 0 on Home)', async ({ page }) => {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize(DESKTOP);
  await page.goto(STATIC_PAGE);
  await page.evaluate(() => localStorage.clear());
  // A slow connection for every script and image after the document (the app shell and lazy chunks).
  await page.route(/\.(js|svg|png|webp|woff2)(\?|$)/, async (route) => {
    await new Promise((r) => setTimeout(r, 150));
    await route.fallback(); // the card pictures stay the stand-in
  });
  await page.addInitScript(() => {
    (window as unknown as { __shifts: number[] }).__shifts = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
        if (!e.hadRecentInput) (window as unknown as { __shifts: number[] }).__shifts.push(e.value);
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/');
  await expect(page.locator('#deck-building figure')).toBeVisible();
  const boxes = () =>
    page.$$eval('app-home-page section', (ss) => ss.map((s) => { const r = s.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; }));
  const first = await boxes();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  const later = await boxes();
  const shifts = await page.evaluate(() => (window as unknown as { __shifts: number[] }).__shifts);
  const cls = shifts.reduce((a, b) => a + b, 0);
  console.log('HOME-072', JSON.stringify({ first, later, cls }));
  expect(later).toEqual(first);
  expect(cls).toBeLessThan(0.01);
});

test('HOME-071 / AC 11: scrolling the page changes nothing on Home (no animation, opacity or transform change)', async ({ page }) => {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize(DESKTOP);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(STATIC_PAGE);
  await page.evaluate(() => localStorage.clear());
  await page.goto('/');
  await expect(page.locator('#winning-decks')).toBeVisible();
  await page.waitForTimeout(1200); // past the one-time entrance (< 800 ms)
  const state = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('app-home-page section, app-home-page section > *, app-home-page figure *')].map((e) => {
        const cs = getComputedStyle(e);
        return `${cs.opacity}|${cs.transform}|${cs.visibility}|${Math.round(e.offsetTop)}`;
      }),
    );
  const before = await state();
  for (const y of [600, 1400, 2200, 99999, 0]) {
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
    await page.waitForTimeout(250);
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    expect(running).toBe(0);
  }
  expect(await state()).toEqual(before);
});

test('HOME-004 / AC 4: signed out, Open Wishlist lands on /wishlist with its header and the sign-in panel; the winning decks band has no link (HOME-024)', async ({ page }) => {
  await openSignedOut(page);
  await page.getByRole('link', { name: 'Open Wishlist', exact: true }).click();
  await expect(page).toHaveURL(/\/wishlist$/);
  await expect(page.locator('main h1')).toHaveText('Wishlist');
  await expect(page.locator('app-sign-in-panel')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'See winning decks' })).toHaveCount(0);
  await expect(page.locator('#winning-decks a[href]')).toHaveCount(0);
});

test('HOME-004 / AC 4: signed in (gate open), Open Collection opens Collection at once with no sign-in panel', async ({ page }) => {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize(DESKTOP);
  await seedStorage(page, seed);
  await page.goto('/');
  await page.getByRole('link', { name: 'Open Collection', exact: true }).click();
  await expect(page).toHaveURL(/\/collection$/);
  await expect(page.locator('app-collection-tile').first()).toBeVisible();
  await expect(page.locator('app-sign-in-panel')).toHaveCount(0);
});

test('HOME-040 / AC 6: signed in with a large collection, Home adds no Firestore request and no collection, deck or wishlist read to what the app shell does on a public page; offline it still renders', async ({ page }) => {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize(DESKTOP);
  await seedStorage(page, seed);
  await page.addInitScript(() => {
    const reads: string[] = [];
    (window as unknown as { __reads: string[] }).__reads = reads;
    const orig = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k: string) {
      reads.push(k);
      return orig.call(this, k);
    };
  });
  /** One fresh page load of `path`: the localStorage keys read and the Firestore / Google requests made. */
  const visit = async (path: string, ready: string) => {
    const requests: string[] = [];
    const onRequest = (r: { url(): string }) => {
      if (/firestore|firebaseio|googleapis/i.test(r.url())) requests.push(r.url());
    };
    page.on('request', onRequest);
    await page.goto(path);
    await expect(page.locator(ready).first()).toBeVisible();
    await page.waitForTimeout(1500);
    page.off('request', onRequest);
    const reads = await page.evaluate(() => [...new Set((window as unknown as { __reads: string[] }).__reads)]);
    return { reads, requests };
  };
  // Baseline: the same signed-in shell on a page that reads no user data (Privacy, SYNC-104 (a)).
  const shell = await visit('/privacy', 'main h1');
  const home = await visit('/', '#winning-decks');
  const extraReads = home.reads.filter((k) => !shell.reads.includes(k));
  console.log('HOME-040', JSON.stringify({ shellReads: shell.reads, homeReads: home.reads, extraReads, shellRequests: shell.requests.length, homeRequests: home.requests.length }));
  expect(extraReads.filter((k) => /collection|deck|wishlist|folder|lock|tag/i.test(k))).toEqual([]);
  expect(home.requests.length).toBeLessThanOrEqual(shell.requests.length);
  // Offline: leave Home (online, so the other page's code loads), go offline, come back: Home renders every band
  // with no network (its code is already in the page; it fetches nothing).
  await page.getByRole('link', { name: 'Privacy notice' }).first().click();
  await expect(page).toHaveURL(/\/privacy$/);
  await page.context().setOffline(true);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('app-home-page > section')).toHaveCount(9);
  await page.context().setOffline(false);
});

test('HOME-040 / AC 6: Home downloads no card data, signed out or signed in, also when scrolled to the end; Collection does, so a download would be seen', async ({ page }) => {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize(DESKTOP);
  /** The scripts and data files with many cards in them that one fresh load of `path` asks for, whatever they are called. */
  const cardFiles = async (path: string, ready: string) => {
    const bodies: Promise<string | null>[] = [];
    const onResponse = (r: Response) => {
      if (!['script', 'fetch', 'xhr'].includes(r.request().resourceType())) return;
      bodies.push(r.text().then((t) => ((t.match(/card_image/g)?.length ?? 0) > 50 ? new URL(r.url()).pathname : null), () => null));
    };
    page.on('response', onResponse);
    await page.goto(path);
    await expect(page.locator(ready).first()).toBeVisible();
    for (const y of [900, 1800, 2700, 99999]) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
      await page.waitForTimeout(300);
    }
    await page.waitForLoadState('networkidle');
    page.off('response', onResponse);
    return (await Promise.all(bodies)).filter((b) => b !== null);
  };
  expect(await cardFiles('/', '#winning-decks'), 'signed out').toEqual([]);
  // Cards of the real card data: with the generated test cards of `seed` the app never loads the card file.
  await seedStorage(page, await buildRealSeed());
  expect(await cardFiles('/', '#winning-decks'), 'signed in').toEqual([]);
  const collection = await cardFiles('/collection', 'app-collection-tile');
  console.log('HOME-040 card data on Collection', JSON.stringify(collection));
  expect(collection.length, 'the control: Collection loads the cards').toBeGreaterThan(0);
});

test('HOME-070 / AC 11: with reduced motion, a signed-out first visit shows the final state at once (no running animation, everything opaque)', async ({ page }) => {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize(DESKTOP);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(STATIC_PAGE);
  await page.evaluate(() => localStorage.clear());
  await page.goto('/');
  await page.waitForSelector('app-ownership-fan .fan-chip');
  const m = await page.evaluate(() => ({
    running: document.getAnimations().filter((a) => a.playState === 'running' && (a.effect as KeyframeEffect | null)?.target?.closest?.('app-home-page')).length,
    opacities: [...document.querySelectorAll('.hero-title .line, .hero-lede, .hero-actions, .fan, .fan-chip, .fan-art')].map((e) => getComputedStyle(e).opacity),
  }));
  console.log('HOME-070 reduced motion', JSON.stringify(m));
  expect(m.running).toBe(0);
  expect(new Set(m.opacities)).toEqual(new Set(['1']));
});

// SYNC-150 (i) / AC 117 (v0.35, H-1193): no `a[href]` anywhere goes to /tournaments (the route itself still opens by URL).
test('SYNC-150 (i) / AC 117: no href to /tournaments on Home, the empty Decks page, the sidebar, the phone bar, the account menu or the footer, at 1440 and 390, signed out and in', async ({ page, context }) => {
  await blockFirebase(context);
  await standInPictures(context);
  const noDecks: Seed = { ...seed, entries: Object.fromEntries(Object.entries(seed.entries).filter(([k]) => !k.startsWith('rift.deck.'))) };
  const hrefs = () => page.evaluate(() => [...document.querySelectorAll('a[href], area[href]')].map((e) => e.getAttribute('href') ?? ''));
  for (const size of [DESKTOP, { width: 390, height: 844 }]) {
    for (const signedIn of [false, true]) {
      await page.setViewportSize(size);
      if (signedIn) await seedStorage(page, noDecks);
      else {
        await page.goto(STATIC_PAGE);
        await page.evaluate(() => localStorage.clear());
      }
      for (const path of ['/', '/decks', '/collection']) {
        await page.goto(path);
        await expect(page.locator('footer .footer-links a').first()).toBeVisible();
        if (signedIn && path === '/decks') await expect(page.getByRole('heading', { name: 'No decks yet' })).toBeVisible();
        const menu = page.locator('button[aria-haspopup="menu"]').filter({ hasText: /Account|Sign in/i }).first();
        if (signedIn && (await menu.isVisible())) await menu.click({ timeout: 3000 }).catch(() => undefined);
        const bad = (await hrefs()).filter((h) => /(^|\/)tournaments(\/|\?|#|$)/.test(h));
        expect(bad, `${path} ${size.width} ${signedIn ? 'in' : 'out'}`).toEqual([]);
        await page.keyboard.press('Escape');
      }
    }
  }
  await page.goto('/tournaments');
  await expect(page).toHaveURL(/\/tournaments$/);
  await expect(page.locator('main h1')).toHaveText('Tournaments');
});
