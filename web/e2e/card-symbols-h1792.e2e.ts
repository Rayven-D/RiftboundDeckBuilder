/**
 * SPEC-022 in a real browser (H-1792 to H-1794): AC A17 (symbols, numbers and gaps line up), A16 (the same colors in both
 * themes), A19 (forced colors), A14 (the art blocked, or the switch off), the sizes in the filters and chips, and a comma
 * that stays with its tag. The energy numbers 0 to 99 are also checked without a browser, in
 * energy-circle.spec.ts.
 *
 * The app is served as committed; all but the A14 tests rewrite up to three things in the scripts it loads: the switch to on, the art to
 * the made-up test shapes (SYM-036), and the Accelerate reminder to a text with every number from 0 to 12, on its own and inside a tag.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import snapshot from '../../data/cards.json';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { TEST_ART } from '../src/app/shared/card-text/card-text-fixtures';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { SEEN_RELEASE, blockFirebase, seedStorage, type Seed } from './fixtures';

const REMINDER_END = 'as an additional cost to have me enter ready.)';
const EVERY_NUMBER = Array.from({ length: 13 }, (_, n) => `[${n}][C]`).join(' ');
const EVERY_NUMBER_IN_A_TAG = Array.from({ length: 13 }, (_, n) => `[Repeat] [${n}][C]`).join(' ');
const SCORCHER = 'blazing scorcher';
/** The reminder's [1][C], 13 numbers with a rune each, the same 13 inside Repeat tags, then the rainbow and exhaust. */
const SCORCHER_SYMBOLS = 2 + 26 + 26 + 2;
/** Accelerate, 13 Repeats, then Level 6 joined to Reaction. */
const SCORCHER_TAGS = 1 + 13 + 2;

async function seedOf(cardKeys: readonly string[]): Promise<Seed> {
  const backend = new MemoryBackend();
  const now = Date.now();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  const printing = (key: string) => snapshot.cards.find((c) => c.cardKey === key)!.defaultPrintingId;
  await stores.raw.collection.save({
    schemaVersion: 1,
    updatedAt: new Date(now).toISOString(),
    catalogVersion: snapshot.catalogVersion,
    cards: Object.fromEntries(cardKeys.map((key) => [key, { quantity: 1, byPrinting: { [printing(key)]: 1 } }])),
  });
  return { entries: Object.fromEntries(backend.data), collection: (await stores.collection.load())!, decks: [] };
}

/** The app's scripts. The Firebase ones stay with `blockFirebase`: a page route would win over it. */
const isAppScript = (url: URL) => /\.js$/.test(url.pathname) && !/firebase/i.test(url.pathname);

/**
 * Turns the symbols on with the test shapes. `everyNumber` also lengthens the Accelerate reminder, on every card that has
 * it, so only for tests that open Blazing Scorcher. Returns what was rewritten, so a changed build output can't pass unseen.
 */
async function useTestShapes(page: Page, everyNumber: boolean): Promise<Set<string>> {
  const done = new Set<string>();
  await page.route(isAppScript, async (route) => {
    const response = await route.fetch();
    let body = await response.text();
    const rewrite = (what: string, from: string | RegExp, to: string) => {
      const next = body.replaceAll(from, () => to);
      if (next !== body) done.add(what);
      body = next;
    };
    rewrite('switch', /\bRIOT_SYMBOLS_ON = (?:false|true)/g, 'RIOT_SYMBOLS_ON = !0');
    rewrite('art', 'var SYMBOL_ART = ', `var SYMBOL_ART = ${JSON.stringify(TEST_ART)};\nvar replacedArt = `);
    if (everyNumber) rewrite('text', REMINDER_END, `${REMINDER_END} ${EVERY_NUMBER}. ${EVERY_NUMBER_IN_A_TAG} [A] [T] [Level 6][>] [>>][Reaction][>] Draw.`);
    await route.fulfill({ response, body });
  });
  return done;
}

/** Opens the first card of a collection of `cardKeys` at 390 wide. */
async function openFirstCard(page: Page, cardKeys: readonly string[], percent = 100): Promise<void> {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedStorage(page, await seedOf(cardKeys));
  await page.goto('/collection');
  await page.addStyleTag({ content: `html { font-size: ${percent}% !important; } mat-snack-bar-container { display: none !important; }` });
  await page.locator('button[data-entry]').first().click();
}

/** The same, with the test shapes, once they are drawn. */
async function openCard(page: Page, cardKeys: readonly string[], percent = 100): Promise<void> {
  await blockFirebase(page.context());
  const everyNumber = cardKeys[0] === SCORCHER;
  const rewritten = await useTestShapes(page, everyNumber);
  await openFirstCard(page, cardKeys, percent);
  await expect(page.locator('app-card-facts svg').first()).toBeVisible();
  expect([...rewritten].sort()).toEqual(everyNumber ? ['art', 'switch', 'text'] : ['art', 'switch']);
}

/** For each element: its symbols' boxes, and the middle of the capitals of the text beside each. */
const measure = (elements: Locator) =>
  elements.evaluateAll((all) =>
    all.map((el) => ({
      inTag: !!el.closest('app-keyword-tag'),
      fontSize: parseFloat(getComputedStyle(el).fontSize),
      symbols: [...el.querySelectorAll('app-card-symbol')].map((host) => {
        const probe = document.createElement('span');
        probe.style.cssText = 'display: inline-block; width: 0; height: 0; vertical-align: 0.5cap';
        host.before(probe);
        const capMiddle = probe.getBoundingClientRect().bottom;
        const svg = host.querySelector('svg')!;
        const box = svg.getBoundingClientRect();
        const middle = box.top + box.height / 2;
        const number = svg.querySelector('.number')?.getBoundingClientRect();
        probe.remove();
        return {
          left: box.left,
          right: box.right,
          height: box.height,
          middle,
          offCapitals: middle - capMiddle,
          offAcross: number ? number.left + number.width / 2 - (box.left + box.width / 2) : 0,
          offDown: number ? number.top + number.height / 2 - middle : 0,
          // The number you see is a hole in this path.
          filledIn: number ? getComputedStyle(svg.querySelector('path.cut')!).fillRule !== 'evenodd' : false,
        };
      }),
    })),
  );
const within = (a: number, b: number, what: string) => expect(Math.abs(a - b), what).toBeLessThanOrEqual(0.5);

for (const percent of [100, 200]) {
  test(`A17 / SYM-026: numbers, symbols and gaps line up in card text and inside a tag at 390 wide, ${percent}% text`, async ({ page }) => {
    await openCard(page, [SCORCHER], percent);
    const rules = page.locator('app-card-facts .rules');
    await expect(rules.locator('svg')).toHaveCount(SCORCHER_SYMBOLS);
    const runs = (await measure(rules.locator('app-symbol-run'))).filter((r) => r.symbols.length > 1);
    expect(runs).toHaveLength(27);
    expect(runs.filter((r) => r.inTag)).toHaveLength(13);
    runs.forEach((run, i) => {
      const [circle, rune] = run.symbols;
      within(circle.offAcross, 0, `run ${i}: number across`);
      within(circle.offDown, 0, `run ${i}: number down`);
      within(circle.height, rune.height, `run ${i}: same height`);
      within(circle.middle, rune.middle, `run ${i}: same middle`);
      within(circle.offCapitals, 0, `run ${i}: middle of the capitals`);
      within(rune.left - circle.right, 0.16 * run.fontSize, `run ${i}: gap`);
      expect(circle.filledIn, `run ${i}: the number is cut out`).toBe(false);
    });
    // Each tag's middle is the middle of the capitals beside it.
    const tags = await rules.locator('app-keyword-tag').evaluateAll((all) =>
      all.map((t) => {
        const probe = document.createElement('span');
        probe.style.cssText = 'display: inline-block; width: 0; height: 0; vertical-align: 0.5cap';
        t.before(probe);
        const capMiddle = probe.getBoundingClientRect().bottom;
        const box = t.getBoundingClientRect();
        probe.remove();
        return { name: t.textContent!, off: box.top + box.height / 2 - capMiddle };
      }),
    );
    expect(tags).toHaveLength(SCORCHER_TAGS);
    for (const t of tags) within(t.off, 0, `${t.name}: tag on the middle of the capitals`);
    // Joined tags, on one line: the second one's notch (0.7em deep) follows the first one's point, 2 px apart.
    const joined = await rules.locator('app-card-text').evaluate((el) => {
      // The hidden space between joined tags may break the line on purpose, so it needs its own nowrap.
      const oneLine = [el, ...el.querySelectorAll('.join')] as HTMLElement[];
      for (const e of oneLine) e.style.whiteSpace = 'nowrap';
      const first = el.querySelector('app-keyword-tag.joined.point')!;
      const second = el.querySelector('app-keyword-tag.after')!;
      const [a, b] = [first.getBoundingClientRect(), second.getBoundingClientRect()];
      for (const e of oneLine) e.style.whiteSpace = '';
      return { gap: b.left - a.right + 0.7 * parseFloat(getComputedStyle(first).fontSize), down: b.top - a.top };
    });
    within(joined.gap, 2, 'joined tags: gap');
    within(joined.down, 0, 'joined tags: same height');
    // Nothing scrolls sideways.
    expect(await page.locator('app-card-dialog .sheet-body').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  });

  test(`A17 / SYM-021 / SYM-026: Card facts line up at 390 wide, ${percent}% text, for every energy in the card data up to 12`, async ({ page }) => {
    // One card per energy number, with a Power and a domain where there is one.
    const energies = [...new Set(snapshot.cards.map((c) => c.stats.energy))].filter((e): e is number => e !== null && e <= 12);
    const cards = energies.map((e) => {
      const same = snapshot.cards.filter((c) => c.stats.energy === e);
      return (same.find((c) => c.stats.power && c.domains.length > 0) ?? same[0]).cardKey;
    });
    await openCard(page, [SCORCHER, ...cards], percent);
    const title = page.locator('app-card-dialog h2.title');
    const seen = new Set<string>();
    for (let step = 0; step <= cards.length; step++) {
      const name = (await title.textContent())!.trim();
      const facts = page.locator('app-card-facts .fact');
      for (const number of await facts.locator('.sr-zero').allTextContents()) seen.add(number);
      const lines = await measure(facts);
      const symbols = lines.flatMap((l) => l.symbols);
      expect(symbols.length, name).toBeGreaterThanOrEqual(3); // the type, a domain, the energy
      for (const s of symbols) {
        within(s.height, (18 * percent) / 100, `${name}: height`);
        within(s.offCapitals, 0, `${name}: middle of the capitals`);
        within(s.offAcross, 0, `${name}: number across`);
        within(s.offDown, 0, `${name}: number down`);
        expect(s.filledIn, `${name}: the number is cut out`).toBe(false);
      }
      const gaps = await facts.locator('.name').evaluateAll((all) =>
        all.map((n) => {
          const range = document.createRange();
          range.selectNodeContents(n);
          return range.getBoundingClientRect().left - n.parentElement!.querySelector('svg')!.getBoundingClientRect().right;
        }),
      );
      expect(gaps.length, name).toBeGreaterThan(0);
      for (const gap of gaps) within(gap, (4 * percent) / 100, `${name}: gap to the name`);
      if (step === cards.length) break;
      await page.keyboard.press(']');
      await expect(title).not.toHaveText(name);
    }
    expect([...seen].map(Number).sort((a, b) => a - b)).toEqual([...energies].sort((a, b) => a - b));
  });
}

test('A16 / A12 / SYM-025: discs, their symbols, the rainbow and tags have the same colors in light and dark; single-color symbols follow the text', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openCard(page, [SCORCHER]);
  await expect(page.locator('app-card-facts .rules svg')).toHaveCount(SCORCHER_SYMBOLS);
  const read = () =>
    page.locator('app-card-facts').evaluate((el) => {
      const all = (selector: string, property: string) => [...el.querySelectorAll(selector)].map((e) => getComputedStyle(e).getPropertyValue(property));
      return {
        fixed: {
          discs: all('.disc', 'fill'),
          marks: all('.disc ~ path', 'fill'),
          rainbow: all('stop', 'stop-color'),
          tags: all('app-keyword-tag', 'background-color'),
          tagText: all('app-keyword-tag', 'color'),
          tagSymbols: all('app-keyword-tag path:not(.number)', 'fill'),
        },
        text: getComputedStyle(el.querySelector('.rules')!).color,
        // Energy circles and exhaust, outside a tag.
        inks: [...el.querySelectorAll('.rules app-symbol-run path[fill="currentColor"]')].filter((p) => !p.closest('app-keyword-tag')).map((p) => getComputedStyle(p).fill),
      };
    });
  const light = await read();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(async () => (await read()).text).not.toBe(light.text);
  const dark = await read();
  expect(dark.fixed).toEqual(light.fixed);
  for (const colors of Object.values(light.fixed)) expect(colors.length).toBeGreaterThan(0);
  expect(new Set([...light.fixed.tagText, ...light.fixed.tagSymbols])).toEqual(new Set(['rgb(255, 255, 255)']));
  expect(light.inks.length).toBeGreaterThan(14); // 14 numbers and exhaust
  expect(new Set(light.inks)).toEqual(new Set([light.text]));
  expect(new Set(dark.inks)).toEqual(new Set([dark.text]));
});

test('A19 / SYM-023: forced colors: every tag has a border and no clip, every symbol and number is drawn in the text color', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await openCard(page, [SCORCHER]);
  await expect(page.locator('app-card-facts .rules svg')).toHaveCount(SCORCHER_SYMBOLS);
  const tags = await page.locator('app-card-dialog app-keyword-tag').evaluateAll((all) =>
    all.map((t) => {
      const s = getComputedStyle(t);
      return { border: `${s.borderTopWidth} ${s.borderTopStyle}`, clip: s.clipPath, readable: s.color !== s.backgroundColor };
    }),
  );
  await expect(page.locator('app-card-facts .rules app-keyword-tag')).toHaveCount(SCORCHER_TAGS);
  expect(tags.length).toBeGreaterThan(SCORCHER_TAGS); // and the Keywords labels
  for (const t of tags) expect(t).toEqual({ border: '1px solid', clip: 'none', readable: true });

  const symbols = await page.locator('app-card-facts').evaluate((el) => {
    let behind: Element = el; // the first ancestor with a color of its own
    while (getComputedStyle(behind).backgroundColor === 'rgba(0, 0, 0, 0)') behind = behind.parentElement!;
    const background = getComputedStyle(behind).backgroundColor;
    return [...el.querySelectorAll('app-card-symbol svg')].map((svg) => {
      const ink = getComputedStyle(svg.parentElement!).color;
      const energy = svg.querySelector('.number');
      const shown = energy ? [energy] : [...svg.querySelectorAll('path')];
      return {
        drawn: shown.length > 0 && shown.every((p) => getComputedStyle(p).fill === ink),
        visible: ink !== background,
        discGone: [...svg.querySelectorAll('.disc')].every((d) => getComputedStyle(d).fill === 'none'),
        outline: !energy || getComputedStyle(svg.querySelector('.ring')!).stroke === ink,
      };
    });
  });
  expect(symbols.length).toBeGreaterThan(SCORCHER_SYMBOLS);
  for (const s of symbols) expect(s).toEqual({ drawn: true, visible: true, discGone: true, outline: true });
  await page.locator('app-card-dialog').screenshot({ path: test.info().outputPath('a19-forced-colors.png') });
});

for (const width of [1440, 390]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`SYM-020 (H-1793): symbols in the Domain and Type options are 20 px with an 8 px gap, in the chips 18 px and 4 px (${width}, ${theme})`, async ({ page }) => {
      await blockFirebase(page.context());
      const rewritten = await useTestShapes(page, false);
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width, height: 900 });
      await seedStorage(page, await seedOf([SCORCHER, 'danger zone', 'honeyfruit', 'buff']));
      await page.goto('/collection');
      await page.addStyleTag({ content: 'mat-snack-bar-container { display: none !important; }' }); // "Couldn't sync" covers the filters
      const phone = width === 390;
      const sheet = page.locator('app-card-filters-sheet');
      const menu = page.locator('.mat-mdc-menu-panel');

      /** For each control: its name, and the symbol beside it where there is one. */
      const look = (controls: Locator) =>
        controls.evaluateAll((all) =>
          all.map((el) => {
            const svg = el.querySelector('app-card-symbol svg');
            const name = el.querySelector('.row-label--symbol') ?? el.querySelector(':scope > span')!;
            const text = [...name.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim()).at(-1)!;
            const range = document.createRange();
            range.selectNodeContents(text);
            const probe = document.createElement('span');
            probe.style.cssText = 'display: inline-block; width: 0; height: 0; vertical-align: 0.5cap';
            text.after(probe);
            const middle = probe.getBoundingClientRect().bottom;
            probe.remove();
            const left = range.getBoundingClientRect().left;
            const box = svg?.getBoundingClientRect();
            const mark = el.querySelector('span.mark')?.getBoundingClientRect(); // a menu row's 20 px place for it
            const disc = svg?.querySelector('.disc');
            return {
              name: text.textContent!.trim(),
              control: el.getBoundingClientRect().height,
              label: getComputedStyle(name).color,
              fromMark: mark ? left - mark.left : null,
              symbol: box && {
                height: box.height,
                gap: left - box.right,
                offCapitals: box.top + box.height / 2 - middle,
                offMark: mark ? box.left + box.width / 2 - (mark.left + mark.width / 2) : 0,
                disc: disc ? getComputedStyle(disc).fill : null,
                inks: disc ? [] : [...svg!.querySelectorAll('path')].map((p) => getComputedStyle(p).fill),
              },
            };
          }),
        );

      for (const [group, title, pick, others, bare] of [
        ['domain', 'Domain', 'Fury', ['Mind', 'Calm'], 'No domain'],
        ['cat', 'Type', 'Unit', ['Spell', 'Gear'], 'Token'],
      ] as const) {
        if (phone) {
          if (!(await sheet.count())) await page.locator('.filters-button').click();
        } else {
          await page.locator(`app-card-search .filter-button[data-group="${group}"]`).click();
        }
        const options = phone ? sheet.getByRole('group', { name: title, exact: true }).locator('.opt') : menu.locator('.menu-row');
        await expect(options.locator('app-card-symbol svg').first()).toBeVisible();
        await page.waitForTimeout(400); // the menu or sheet has stopped moving and growing
        const before = await look(options);
        expect(before.filter((o) => o.symbol).map((o) => o.name).sort()).toEqual([pick, ...others].sort());
        expect(before.filter((o) => !o.symbol).map((o) => o.name)).toContain(bare);
        await options.filter({ hasText: pick }).first().click();
        await page.waitForTimeout(400); // the color change has ended
        const after = await look(options);
        for (const o of [...before, ...after]) {
          within(o.control, 44, `${o.name}: row or pill`);
          // A menu row: every name starts 20 + 8 px after the start of the symbol's place, with or without a symbol.
          if (phone) expect(o.fromMark, o.name).toBeNull();
          else within(o.fromMark!, 28, `${o.name}: names line up`);
          if (!o.symbol) continue;
          within(o.symbol.height, 20, `${o.name}: height`);
          if (phone) within(o.symbol.gap, 8, `${o.name}: gap`);
          within(o.symbol.offMark, 0, `${o.name}: centered in its place`);
          within(o.symbol.offCapitals, 0, `${o.name}: middle of the capitals`);
          for (const ink of o.symbol.inks) expect(ink, `${o.name}: a one-color symbol takes the label color`).toBe(o.label);
          expect(o.symbol.disc !== null || o.symbol.inks.length > 0, `${o.name}: something is drawn`).toBe(true);
        }
        // Selecting changes no symbol and no disc color.
        expect(after.map((o) => [o.name, o.symbol?.disc])).toEqual(before.map((o) => [o.name, o.symbol?.disc]));
        await expect(options.filter({ hasText: pick }).first()).toHaveAttribute('aria-checked', 'true');
        await (phone ? sheet : menu).screenshot({ path: test.info().outputPath(`${group}-selected.png`) });
        if (!phone) {
          await page.keyboard.press('Escape');
          await expect(menu).toHaveCount(0);
        }
      }
      if (phone) {
        await sheet.locator('.show').click();
        await expect(sheet).toHaveCount(0);
      }

      const chips = page.locator('app-card-search .chip');
      await expect(chips.locator('app-card-symbol svg')).toHaveCount(2);
      for (const c of await look(chips)) {
        within(c.symbol!.height, 18, `${c.name} chip: height`);
        within(c.symbol!.gap, 4, `${c.name} chip: gap`);
        within(c.symbol!.offCapitals, 0, `${c.name} chip: middle of the capitals`);
        within(c.control, 32, `${c.name} chip`);
      }
      expect([...rewritten]).toEqual(expect.arrayContaining(['art', 'switch']));
      // 200% text: the chip grows with its symbol.
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      for (const c of await look(chips)) {
        within(c.symbol!.height, 36, `${c.name} chip at 200%: height`);
        expect(c.control, `${c.name} chip at 200%`).toBeGreaterThanOrEqual(36);
      }
      await page.addStyleTag({ content: 'html { font-size: 100% !important; }' });
      await expect(page.getByRole('button', { name: 'Remove filter: Fury', exact: true })).toBeVisible();
      await page.locator('app-card-search').screenshot({ path: test.info().outputPath('chips.png') });
    });
  }
}

test('A18 / Brief H-1791 §6: a comma right after a tag never starts a line, and nothing in the card text is in the Tab order', async ({ page }) => {
  await openCard(page, ['akali deadly weapon']); // "If I'm [Empowered], deal 2 instead."
  const rules = page.locator('app-card-facts .rules app-card-text');
  const lines = await rules.evaluate((el) => {
    const tag = [...el.querySelectorAll('app-keyword-tag')].find((t) => t.textContent === 'Empowered' && t.parentElement!.textContent === 'Empowered,')!;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let text = walker.nextNode();
    const isComma = (n: Node) => n.textContent!.startsWith(',') && !!(tag.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING);
    while (text && !isComma(text)) text = walker.nextNode();
    const range = document.createRange();
    range.setStart(text!, 0);
    range.setEnd(text!, 1);
    const seen = { together: 0, apart: [] as number[], tagLefts: new Set<number>() };
    for (let width = 120; width <= 340; width += 2) {
      (el as HTMLElement).style.width = `${width}px`;
      const comma = range.getBoundingClientRect();
      const box = tag.getBoundingClientRect();
      seen.tagLefts.add(Math.round(box.left));
      if (comma.top < box.bottom && comma.bottom > box.top) seen.together++;
      else seen.apart.push(width);
    }
    return { ...seen, tagLefts: seen.tagLefts.size };
  });
  expect(lines.tagLefts).toBeGreaterThanOrEqual(3); // the text did wrap differently
  expect(lines.together).toBeGreaterThan(0);
  expect(lines.apart).toEqual([]);
  // A18: tags and symbols are text, not controls.
  await expect(page.locator('app-card-facts, app-keyword-list').locator('button, a, input, [tabindex]')).toHaveCount(0);
});

test('A4 / SYM-011: selected and copied, Reckless Innovator has each word once, a line break only where the card has one, no brackets', async ({ page }) => {
  await openCard(page, ['reckless innovator']);
  await expect(page.locator('app-card-facts .rules svg').first()).toBeVisible();
  const copied = await page.locator('app-card-facts .rules app-card-text').evaluate((el) => {
    getSelection()!.selectAllChildren(el);
    return getSelection()!.toString();
  });
  const lines = copied.trim().split('\n').map((l) => l.trim());
  expect(lines[0]).toBe('Accelerate (You may pay 1 energy, 1 Chaos Power as an additional cost to have me enter ready.)');
  expect(lines).toHaveLength(snapshot.cards.find((c) => c.cardKey === 'reckless innovator')!.text!.split('\n').length);
  expect(copied).not.toMatch(/[[\]]/);
});

/**
 * A14: the art file is known by its content, the only script that defines `SYMBOL_ART`, because chunk names change per
 * build. The first test proves that the check finds it, so "never requested" in the second one means something.
 */
for (const how of ['blocked', 'switched off'] as const) {
  test(`A14 / A10 / SYM-031: the art ${how}: tokens in card text, tags still show, plain Card facts, domain dots in the filters and chips`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    const artRequests: string[] = [];
    let switchedOff = false;
    await blockFirebase(page.context());
    await page.route(isAppScript, async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      if (body.includes('var SYMBOL_ART = ')) {
        artRequests.push(route.request().url());
        if (how === 'blocked') return route.abort();
      }
      if (how === 'blocked') return route.fulfill({ response, body });
      const off = body.replace(/\bRIOT_SYMBOLS_ON = (?:false|true)/g, () => 'RIOT_SYMBOLS_ON = !1');
      if (off !== body) switchedOff = true;
      return route.fulfill({ response, body: off });
    });

    await openFirstCard(page, ['danger zone']);
    const dialog = page.locator('app-card-dialog');
    await expect(dialog.locator('app-card-facts .rules')).toBeVisible();
    if (how === 'blocked') await expect.poll(() => artRequests.length).toBeGreaterThan(0);
    await page.waitForLoadState('networkidle');
    await expect(dialog.locator('.rules app-keyword-tag', { hasText: 'Repeat' })).toHaveText('Repeat [1][C]');
    await expect(dialog.locator('app-card-facts .fact').first()).toBeVisible();
    await expect(dialog.locator('app-card-facts .value')).toHaveCount(0);
    await expect(dialog.locator('app-card-symbol')).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await page.locator('.filters-button').click();
    const domains = page.locator('app-card-filters-sheet').getByRole('group', { name: 'Domain', exact: true });
    await expect(domains.locator('app-domain-swatch')).toHaveCount(2); // Fury and Mind
    await domains.getByRole('checkbox', { name: 'Fury' }).click();
    await page.locator('app-card-filters-sheet .show').click();
    await expect(page.locator('app-card-search .chip app-domain-swatch')).toHaveCount(1);
    await expect(page.locator('app-card-symbol')).toHaveCount(0);

    if (how === 'switched off') {
      expect(switchedOff).toBe(true);
      expect(artRequests).toEqual([]);
    }
    // The browser itself reports each blocked request (the art, Firebase) as ERR_FAILED; the rest would be ours.
    expect(errors.filter((e) => !/ERR_FAILED|Couldn't sync/.test(e))).toEqual([]);
  });
}
