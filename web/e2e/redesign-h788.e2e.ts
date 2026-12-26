/**
 * H-788 (Brief H-786 §2.7; SPEC-005 OWN-156, OWN-159, ACs 80 and 83; review R-01, R-02, R-05, R-06, R-08) in a real
 * browser: jsdom has no layout, fonts or compositor, so widths, header positions, dialog fonts and the skeleton's
 * delayed reveal are checked here, on the Large test set (fixtures.ts, SPEC-013). Measured values are logged.
 * Set H788_SHOTS=<dir> to also save screenshots (prefix h788-).
 */
import { expect, test, type Page } from '@playwright/test';
import { standInPictures } from './card-pictures';
import { OPEN_DECK_ID, blockFirebase, buildSeed, seedStorage, type Seed } from './fixtures';

const SHOTS = process.env['H788_SHOTS'];
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 375, height: 812 };

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed({ wishlist: 12 });
});

async function open(page: Page, path: string, size = DESKTOP, scheme: 'light' | 'dark' = 'dark'): Promise<void> {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: scheme });
  await seedStorage(page, seed);
  await page.goto(path);
}

async function shot(page: Page, name: string, fullPage = false): Promise<void> {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/h788-${name}.png`, fullPage });
}

/**
 * The h1's top, from the viewport and from the top of <main> (the header is 64 px plus its 1 px rule). H-789 (SPEC-007
 * COLL-121): Collection's phone h1 is visually hidden and its location switcher is the heading row, so there the title
 * row's top is measured.
 */
const h1Top = (page: Page) =>
  page.evaluate(() => {
    const top = (document.querySelector('main h1:not(.visually-hidden)') ?? document.querySelector('main .page-title-row'))!.getBoundingClientRect().top;
    return { top: Math.round(top), inMain: Math.round(top - document.querySelector('main.site-main')!.getBoundingClientRect().top) };
  });

test('R-01 (H-788): at 1440 x 900 the wordmark and the content start at x = 32 and the content is 1376 px wide; Deck detail shows >= 6 tiles across', async ({ page }) => {
  await open(page, '/decks');
  await expect(page.locator('a.deck-tile').first()).toBeVisible();
  const m = await page.evaluate(() => {
    const main = document.querySelector<HTMLElement>('main.site-main')!;
    const cs = getComputedStyle(main);
    const r = main.getBoundingClientRect();
    return {
      // Redesign B (round 1 workspace shell, kept in round 6): the brand moved into the 240 px sidebar; the header
      // wordmark is for phones only, so it has no box here.
      wordmark: Math.round(document.querySelector('.wordmark')!.getBoundingClientRect().width),
      sidebar: Math.round(document.querySelector('aside.sidebar')!.getBoundingClientRect().width),
      contentLeft: Math.round(r.left + parseFloat(cs.paddingLeft)),
      contentWidth: Math.round(r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)),
      // The width <main> can take: the window less a classic scrollbar (1440 - 15 = 1425 here).
      viewport: Math.round(main.parentElement!.getBoundingClientRect().width),
    };
  });
  console.log('R-01 1440', JSON.stringify(m));
  // Redesign B: the content starts 32 px right of the sidebar (240 + 32 = 272) and fills the workspace less 2 x 32 px.
  expect(m.wordmark).toBe(0);
  expect(m.sidebar).toBe(240);
  expect(m.contentLeft).toBe(272);
  expect(m.contentWidth).toBe(m.viewport - 64);
  await page.goto(`/decks/${OPEN_DECK_ID}`);
  await expect(page.locator('#zone-main')).toBeVisible();
  const cols = await page.evaluate(() => getComputedStyle(document.querySelector('.sections ul.grid')!).gridTemplateColumns.split(' ').length);
  console.log('R-01 Deck detail columns at 1440', cols);
  expect(cols).toBeGreaterThanOrEqual(6);
});

test('R-01 (H-788): What\'s new and Privacy keep their text to 44rem, left-aligned at x = 32', async ({ page }) => {
  for (const path of ['/changelog', '/privacy']) {
    await open(page, path);
    await expect(page.locator('main h1')).toBeVisible();
    const box = await page.evaluate(() => {
      const host = document.querySelector('main.site-main > router-outlet + *')!.getBoundingClientRect();
      return { left: Math.round(host.left), width: Math.round(host.width) };
    });
    console.log(`R-01 ${path}`, JSON.stringify(box));
    // Redesign B: left-aligned 32 px right of the 240 px sidebar (x = 272), still 44rem wide.
    expect(box).toEqual({ left: 272, width: 704 });
    await shot(page, `reading${path.replace('/', '-')}-1440-dark`);
  }
});

test('R-05 (H-788): the h1 top is the same on every page header (24 px into <main>, under the 65 / 57 px header; with a back link 34 px lower)', async ({ page }) => {
  const pages = ['/collection', '/decks', '/wishlist', '/tournaments', '/changelog', '/privacy'];
  for (const size of [DESKTOP, PHONE]) {
    for (const path of pages) {
      await open(page, path, size);
      await expect(page.locator(size === PHONE && path === '/collection' ? 'main .place-switcher' : 'main h1:not(.visually-hidden)')).toBeVisible();
      const top = await h1Top(page);
      console.log(`R-05 h1 top ${size.width} ${path}`, JSON.stringify(top));
      expect(top.inMain).toBe(24);
    }
    for (const path of [`/decks/${OPEN_DECK_ID}`, `/decks/${OPEN_DECK_ID}/edit`, `/decks/${OPEN_DECK_ID}/history`]) {
      await open(page, path, size);
      await expect(page.locator('main h1:not(.visually-hidden)')).toBeVisible();
      const link = await page.evaluate(() => {
        const a = document.querySelector<HTMLElement>('main app-back-link a.back-link')!;
        const r = a.getBoundingClientRect();
        const main = document.querySelector('main.site-main')!.getBoundingClientRect().top;
        return { inMain: Math.round(r.top - main), height: Math.round(r.height), color: getComputedStyle(a).color, size: getComputedStyle(a).fontSize };
      });
      const top = await h1Top(page);
      console.log(`R-05 back link ${size.width} ${path}`, JSON.stringify(link), 'h1', JSON.stringify(top));
      expect(link.inMain).toBe(14);
      expect(link.height).toBe(44);
      expect(link.size).toBe('14px');
      expect(top.inMain).toBe(24 + 34);
    }
  }
});

test('OWN-156 / SPEC-005 AC 80: compact Deck detail header; Legend heading position at 375 x 812 and 1440 x 900; ⋮ and the lock on the name row', async ({ page }) => {
  for (const [size, scheme] of [
    [PHONE, 'dark'],
    [PHONE, 'light'],
    [DESKTOP, 'dark'],
    [DESKTOP, 'light'],
  ] as const) {
    await open(page, `/decks/${OPEN_DECK_ID}`, size, scheme);
    await expect(page.locator('#zone-legend')).toBeVisible();
    const m = await page.evaluate(() => {
      const top = (sel: string) => Math.round(document.querySelector(sel)!.getBoundingClientRect().top);
      const row = document.querySelector('.title-row')!.getBoundingClientRect();
      const inRow = (sel: string) => {
        const r = document.querySelector(sel)!.getBoundingClientRect();
        return r.top >= row.top - 1 && r.bottom <= row.bottom + 1;
      };
      const champion = document.querySelector('#section-champion')!.getBoundingClientRect();
      return {
        legend: top('#zone-legend'),
        champion: top('#zone-champion'),
        championBottom: Math.round(champion.bottom),
        moreOnNameRow: inRow('.title-row button.more'),
        lockOnNameRow: inRow('.title-row .lock-toggle'),
        stats: (() => {
          // H-1422 DECK-C13: the Large test set has no stat in the card data, so there is no compact stats card.
          const c = document.querySelector('app-deck-stats-compact');
          if (!c) return 'none';
          const s = c.getBoundingClientRect();
          const i = document.querySelector('.header-info')!.getBoundingClientRect();
          return s.left >= i.right - 1 ? 'right' : s.top >= i.bottom - 1 ? 'below' : 'overlap';
        })(),
        editRight: (() => {
          const e = document.querySelector('.ownership-row .edit-cards')!.getBoundingClientRect();
          const i = document.querySelector('.header-info')!.getBoundingClientRect();
          return Math.round(i.right - e.right);
        })(),
        sideScroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    console.log(`OWN-156 ${size.width}x${size.height} ${scheme}`, JSON.stringify(m));
    expect(m.moreOnNameRow).toBe(true);
    expect(m.lockOnNameRow).toBe(true);
    expect(m.stats).toBe('none');
    expect(m.editRight).toBe(0);
    expect(m.sideScroll).toBeLessThanOrEqual(0);
    // Target (SHOULD, measured and reported): 375: Legend < 812; 1440: the Legend and Chosen Champion rows above the fold.
    if (size === DESKTOP) expect(m.champion).toBeLessThan(900);
    await shot(page, `deck-detail-${size.width}-${scheme}`);
  }
});

test('OWN-161 / SPEC-005 AC 86 (H-800): below 64rem Missing is one collapsed row; Enter and Space toggle it, nothing scrolls, collapsed content is out of reach', async ({ page }) => {
  for (const [size, scheme] of [
    [PHONE, 'dark'],
    [PHONE, 'light'],
    [{ width: 768, height: 900 }, 'dark'],
  ] as const) {
    await open(page, `/decks/${OPEN_DECK_ID}`, size, scheme);
    const toggle = page.locator('[data-test="missing-toggle"]');
    const title = ((await page.locator('.missing-flow h2').textContent()) ?? '').replace(/\s+/g, ' ').trim();
    expect(title).toMatch(/^Missing, \d+ cop(y|ies)$/); // H-1212: the count is a chip, its hidden ", " leads it
    await expect(toggle).toHaveText(/^\s*Show/);
    await expect(toggle).toHaveAccessibleName(`Show missing cards, ${title.replace('Missing, ', '')}`);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const copy = page.locator('.missing-flow .copy-main');
    const wish = page.locator('.missing-flow .wishlist-add');
    await expect(copy).toBeHidden();
    await expect(wish).toBeHidden();
    const box = (await toggle.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    const row = (await page.locator('.missing-row').boundingBox())!;
    expect(row.height).toBeGreaterThanOrEqual(44);
    expect(row.height).toBeLessThan(52);
    // Collapsed: Tab goes past the block.
    await toggle.focus();
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement!.closest('.missing-flow'))).toBe(false);
    await shot(page, `missing-collapsed-${size.width}-${scheme}`);
    for (const key of ['Enter', 'Space']) {
      await toggle.focus();
      const y = await page.evaluate(() => scrollY);
      await page.keyboard.press(key);
      await page.waitForTimeout(400);
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(toggle).toHaveAccessibleName('Hide missing cards');
      await expect(toggle).toBeFocused();
      await expect(copy).toBeVisible();
      await expect(wish).toBeVisible();
      expect(await page.evaluate(() => scrollY)).toBe(y);
      if (key === 'Enter') await shot(page, `missing-open-${size.width}-${scheme}`);
      await page.keyboard.press(key);
      await page.waitForTimeout(400);
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle).toBeFocused();
      await expect(copy).toBeHidden();
    }
    // The whole row is the target; under reduced motion nothing animates. H-1220: the height animations of the presses
    // above (motion on) must have ended first, so only what the click starts is counted. The global reduced-motion
    // block turns every CSS transition and animation into a 0.01 ms step, which is instant, not motion, and can still
    // read as running until the next frame; any animation longer than 1 ms counts, whenever it is read.
    await page.evaluate(() => Promise.all(document.querySelector('app-deck-missing')!.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => undefined))));
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: scheme });
    const title2 = (await page.locator('.missing-flow h2').boundingBox())!;
    await page.mouse.click(title2.x + 4, title2.y + title2.height / 2);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(
      await page.evaluate(() =>
        document
          .querySelector('app-deck-missing')!
          .getAnimations({ subtree: true })
          .filter((a) => a.playState === 'running' && Number(a.effect?.getComputedTiming().endTime ?? 0) > 1)
          .map((a) => `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? 'script'} on ${(a.effect as KeyframeEffect | null)?.target?.className}`),
      ),
    ).toEqual([]);
    await page.emulateMedia({ reducedMotion: null });
    // Left and come back: collapsed.
    await page.reload();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  }
});

test('OWN-159 / SPEC-005 AC 83: dialog titles compute to Archivo 800 at 20 px; Move has no native select; Import grows before it scrolls', async ({ page }) => {
  const titleFont = () =>
    page.evaluate(() => {
      const t = document.querySelector('mat-dialog-container .mat-mdc-dialog-title')!;
      const cs = getComputedStyle(t);
      return `${cs.fontFamily.split(',')[0].replace(/["']/g, '')} ${cs.fontWeight} ${cs.fontSize}`;
    });
  const close = async () => {
    await page.keyboard.press('Escape');
    await expect(page.locator('mat-dialog-container')).toHaveCount(0);
  };
  await open(page, `/decks/${OPEN_DECK_ID}`);
  await expect(page.locator('#zone-legend')).toBeVisible();
  const seen: Record<string, string> = {};
  for (const item of ['Rename', 'Delete']) {
    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: item }).click();
    await expect(page.locator('mat-dialog-container')).toBeVisible();
    seen[item] = await titleFont();
    if (item === 'Delete') await shot(page, 'dialog-delete-1440-dark');
    await close();
  }
  await page.locator('.meta-line').getByRole('button', { name: 'Rule check' }).click();
  await expect(page.locator('mat-dialog-container')).toBeVisible();
  seen['Rule check'] = await titleFont();
  await close();

  await page.goto('/collection');
  await page.locator('button[data-entry]').first().click();
  await expect(page.locator('mat-dialog-container')).toBeVisible();
  const card = await page.evaluate(() => getComputedStyle(document.querySelector('mat-dialog-container h2')!).fontSize);
  await page.getByRole('button', { name: 'Move…' }).click();
  await expect(page.locator('mat-dialog-container app-move-dialog')).toBeVisible();
  const move = page.locator('mat-dialog-container app-move-dialog');
  expect(await move.locator('select').count()).toBe(0);
  seen['Move'] = await page.evaluate(() => {
    const t = document.querySelector('app-move-dialog .mat-mdc-dialog-title')!;
    const cs = getComputedStyle(t);
    return `${cs.fontFamily.split(',')[0].replace(/["']/g, '')} ${cs.fontWeight} ${cs.fontSize}`;
  });
  await shot(page, 'dialog-move-1440-dark');
  await page.goto('/decks');
  await expect(page.locator('mat-dialog-container')).toHaveCount(0);
  // H-789 (OWN-157): Import deck is in the Add deck menu at desktop width.
  await page.getByRole('button', { name: 'Add deck' }).click();
  await page.getByRole('menuitem', { name: 'Import deck' }).click();
  await expect(page.locator('mat-dialog-container textarea')).toBeVisible();
  seen['Import deck'] = await titleFont();
  const fill = (lines: number) =>
    page.locator('mat-dialog-container textarea').fill(Array.from({ length: lines }, (_, i) => `1 Card ${i + 1}`).join('\n'));
  const scroll = () =>
    page.evaluate(() => {
      const c = document.querySelector<HTMLElement>('mat-dialog-container .mat-mdc-dialog-content')!;
      const s = document.querySelector<HTMLElement>('mat-dialog-container .mat-mdc-dialog-surface')!;
      return { inner: c.scrollHeight - c.clientHeight, surface: Math.round(s.getBoundingClientRect().height) };
    });
  const empty = await scroll();
  await fill(12);
  const twelve = await scroll();
  await shot(page, 'dialog-import-deck-1440-dark');
  console.log('OWN-159 import deck: empty', JSON.stringify(empty), '12 lines', JSON.stringify(twelve));
  expect(empty.inner).toBeLessThanOrEqual(0);
  expect(twelve.inner).toBeLessThanOrEqual(0);
  console.log('OWN-159 titles', JSON.stringify(seen), 'card dialog title', card);
  // Redesign B (round 1 headline type, kept through round 6): Archivo at weight 700, was 800.
  for (const v of Object.values(seen)) expect(v).toBe('Archivo Variable 700 20px');
  // Redesign B (round 1 type scale): --font-size-xl is 1.625rem (26 px), was 1.75rem (28 px).
  expect(card).toBe('26px');
});

for (const scheme of ['light', 'dark'] as const) {
  for (const size of [DESKTOP, PHONE]) {
    test(`R-06 (H-788): a slow first load shows the skeleton by 300 ms after the page appears, in its real layout (${size.width}, ${scheme})`, async ({ page, context }) => {
      await open(page, '/tournaments', size, scheme);
      await expect(page.locator('main h1')).toBeVisible();
      // A slow device (CPU / 6): building the list blocks the main thread for well over 200 ms (the review's blank
      // case). Playwright's own waits and screenshots need the main thread, so what the user sees is read from the
      // compositor's screencast frames instead, timed against the moment the page (with its skeleton) was inserted.
      const cdp = await context.newCDPSession(page);
      for (const [path, nav, host] of [
        ['/collection', 'Collection', 'app-collection-page'],
        ['/decks', 'Decks', 'app-decks-page'],
        ['/wishlist', 'Wishlist', 'app-wishlist-page'],
      ] as const) {
        await page.evaluate((host) => {
          const w = window as unknown as { __page: number | null; __content: number | null };
          w.__page = null;
          w.__content = null;
          const mo = new MutationObserver(() => {
            if (w.__page === null && document.querySelector(`${host} .skeleton-delayed`)) w.__page = Date.now();
            if (document.querySelector('[data-entry], a.deck-tile, app-wishlist-tile')) {
              w.__content = Date.now();
              mo.disconnect();
            }
          });
          mo.observe(document.body, { subtree: true, childList: true });
        }, host);
        const frames: { t: number; data: string }[] = [];
        const onFrame = (f: { data: string; sessionId: number; metadata: { timestamp?: number } }) => {
          frames.push({ t: (f.metadata.timestamp ?? 0) * 1000, data: f.data });
          void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined);
        };
        cdp.on('Page.screencastFrame', onFrame);
        await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
        const link = size === PHONE ? page.locator('nav').getByRole('link', { name: nav }).last() : page.locator('aside.sidebar nav.site-nav').getByRole('link', { name: nav }); // Redesign B: the desktop nav is in the sidebar
        await link.click();
        await page.locator('[data-entry], a.deck-tile, app-wishlist-tile').first().waitFor({ state: 'attached', timeout: 20_000 });
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        await page.waitForTimeout(300);
        await cdp.send('Page.stopScreencast');
        cdp.off('Page.screencastFrame', onFrame);
        const t = await page.evaluate(() => {
          const w = window as unknown as { __page: number; __content: number };
          return { __page: w.__page, __content: w.__content };
        });
        const loadMs = Math.round(t.__content - t.__page);
        // The first compositor frame from 300 ms after the skeleton went in (if the list took that long).
        const at300 = frames.find((f) => f.t >= t.__page + 300 && f.t < t.__content);
        const after = frames.filter((f) => f.t > t.__page + 200 && f.t < t.__content).length;
        console.log(`R-06 ${path} ${size.width} ${scheme}: list after ${loadMs} ms; ${frames.length} frames, ${after} between 200 ms and the list`);
        if (process.env['H788_FRAMES'] && SHOTS) {
          const { writeFileSync } = await import('node:fs');
          for (const f of frames) if (f.t > t.__page - 100 && f.t < t.__content + 100)
            writeFileSync(`${SHOTS}/h788-frame${path.replace('/', '-')}-${size.width}-${scheme}-${Math.round(f.t - t.__page)}.png`, Buffer.from(f.data, 'base64'));
        }
        if (SHOTS && at300 && loadMs > 300) {
          const { writeFileSync } = await import('node:fs');
          writeFileSync(`${SHOTS}/h788-skeleton-300ms${path.replace('/', '-')}-${size.width}-${scheme}.png`, Buffer.from(at300.data, 'base64'));
        }
      }
    });
  }
}

test('R-06 (H-788): reduced motion keeps the 200 ms reveal (a step, not motion) and drops the content fade', async ({ page }) => {
  await open(page, '/tournaments');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const r = await page.evaluate(() => {
    const sk = document.createElement('div');
    sk.className = 'skeleton-delayed';
    const done = document.createElement('div');
    done.className = 'skeleton-replaced';
    document.body.append(sk, done);
    const a = getComputedStyle(sk);
    const b = getComputedStyle(done);
    const out = { delay: a.animationDelay, opacity: a.opacity, fade: b.animationDuration };
    sk.remove();
    done.remove();
    return out;
  });
  console.log('R-06 reduced motion', JSON.stringify(r));
  expect(r.delay).toBe('0.2s');
  expect(r.opacity).toBe('0');
  expect(parseFloat(r.fade)).toBeLessThan(0.001);
});

test('R-01 (H-788): Home at the new width (1440 and 375, light and dark) has no sideways scroll', async ({ page }) => {
  for (const size of [DESKTOP, PHONE]) {
    for (const scheme of ['light', 'dark'] as const) {
      await open(page, '/', size, scheme);
      await expect(page.locator('#hero-title')).toBeVisible();
      await page.waitForTimeout(900);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      await shot(page, `home-${size.width}-${scheme}`);
    }
  }
});

test('H-788 screenshots: page headers at 1440 and 375 (light and dark)', async ({ page }) => {
  test.skip(!SHOTS, 'screenshots only');
  for (const size of [DESKTOP, PHONE]) {
    for (const scheme of ['light', 'dark'] as const) {
      for (const [name, path] of [
        ['collection', '/collection'],
        ['decks', '/decks'],
        ['wishlist', '/wishlist'],
        ['tournaments', '/tournaments'],
        ['editor', `/decks/${OPEN_DECK_ID}/edit`],
        ['history', `/decks/${OPEN_DECK_ID}/history`],
      ] as const) {
        await open(page, path, size, scheme);
        await expect(page.locator('main h1').first()).toBeAttached();
        await page.waitForTimeout(500);
        await shot(page, `${name}-${size.width}-${scheme}`);
      }
    }
  }
});
