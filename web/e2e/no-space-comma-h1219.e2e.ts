/**
 * H-1219 (SPEC-005 OWN-170 (c), Brief No Middle Dot): a sweep of Chrome's own accessibility tree. Every round of H-1212
 * found one more place where Chrome inserts a space before a hidden comma (an absolute `.visually-hidden`, or a comma
 * next to a flex, block or inline-flex box), so this test reads every computed name (CDP `Accessibility.getFullAXTree`)
 * on every route that renders chips or hidden commas, at 1440 and 390, and fails on any name matching /\s,/.
 *
 * Real card snapshot seed (`buildRealSeed`, Small test set: "Generated Open" plus the locked decks), with a few wishlist
 * entries and one deck added from a tournament (the OWN-003 source line with dates). Firebase is blocked, so the friends pages show their signed-out or offline state; the friend deck and trade
 * rows need two users (friends-two-user.emu.ts, trades-two-user.emu.ts).
 */
import { expect, test, type Page } from '@playwright/test';
import { standInPictures } from './card-pictures';
import { blockFirebase, seedStorage, dismissNotice, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';

let seed: Seed;
test.beforeAll(async () => {
  seed = await buildRealSeed({ wishlist: 4, tournament: true });
});

interface Hit {
  where: string;
  role: string;
  name: string;
}

/**
 * Every computed name in Chrome's full accessibility tree that has a space before a comma, plus every line of the page's
 * ARIA snapshot that has one (the snapshot joins the text of unnamed blocks such as a paragraph, where Chrome's own
 * names are only the separate text runs).
 */
async function sweep(page: Page, where: string, hits: Hit[]): Promise<void> {
  await page.waitForTimeout(300); // animations and deferred blocks settle
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  for (const n of nodes) {
    if (n.ignored) continue;
    const name = (n.name?.value as string | undefined) ?? '';
    if (/\s,/.test(name)) hits.push({ where, role: (n.role?.value as string) ?? '', name });
  }
  // SPEC-022 (H-1791): the snapshot puts a space around every element that isn't `display: inline`, so a keyword tag before
  // a comma would read "Empowered , deal". The tags count as inline here; Chrome's own tree above is read as it is.
  const inlineTags = await page.addStyleTag({ content: 'app-keyword-tag { display: inline !important; }' });
  const snapshot = await page.locator('body').ariaSnapshot();
  await inlineTags.evaluate((style) => (style as Element).remove());
  for (const line of snapshot.split('\n')) {
    if (/\s,/.test(line)) hits.push({ where, role: 'ariaSnapshot', name: line.trim() });
  }
}

async function go(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.waitForTimeout(500);
  await dismissNotice(page);
}

async function closeDialogs(page: Page): Promise<void> {
  for (let i = 0; i < 3 && (await page.locator('mat-dialog-container, mat-bottom-sheet-container').count()); i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
}

for (const width of [1440, 390]) {
  test(`SPEC-005 OWN-170 (c): no space before a comma in any accessible name (${width})`, async ({ page }) => {
    test.setTimeout(480_000);
    const hits: Hit[] = [];
    await blockFirebase(page.context());
    await standInPictures(page.context());
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedStorage(page, seed);

    for (const path of ['/', '/decks', '/wishlist', '/friends', '/friends/trades', '/styleguide', '/privacy', '/changelog']) {
      await go(page, path);
      await sweep(page, path, hits);
    }

    // Deck detail (each deck, locked and unlocked), its card details (OWN-126 rows), Missing, editor and history.
    for (const deck of seed.decks) {
      const base = `/decks/${deck.id}`;
      await go(page, base);
      await sweep(page, `${base} (${deck.name})`, hits);
      const missing = width >= 1024 ? page.getByRole('tab', { name: 'Missing' }) : page.locator('[data-test="missing-toggle"]');
      if (await missing.count()) {
        await missing.first().click();
        await page.waitForTimeout(400);
        await sweep(page, `${base} Missing`, hits);
      }
      const cards = page.locator('[data-card]');
      const n = Math.min(await cards.count(), 6);
      for (let i = 0; i < n; i++) {
        await cards.nth(i).scrollIntoViewIfNeeded();
        await cards.nth(i).click();
        await page.waitForTimeout(400);
        await sweep(page, `${base} card ${i}`, hits);
        await closeDialogs(page);
      }
      await go(page, `${base}/edit`);
      await sweep(page, `${base}/edit`, hits);
      await go(page, `${base}/history`);
      await sweep(page, `${base}/history`, hits);
    }

    // Collection: the page, the card dialog with its details, Select mode with two cards selected, a filter group.
    await go(page, '/collection');
    await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
    await sweep(page, '/collection', hits);
    await page.locator('[data-entry]').nth(1).click();
    await page.waitForTimeout(500);
    const dialog = page.locator('mat-dialog-container, mat-bottom-sheet-container').first();
    const closed = dialog.locator('[aria-expanded="false"]');
    for (let i = 0; i < Math.min(await closed.count(), 4); i++) await closed.first().click().catch(() => undefined);
    await sweep(page, '/collection card dialog', hits);
    await closeDialogs(page);
    await page.getByRole('button', { name: width >= 1024 ? 'Select' : 'Select cards', exact: true }).click();
    await page.locator('[data-entry]').nth(0).click();
    await page.locator('[data-entry]').nth(1).click();
    await page.waitForTimeout(300);
    await sweep(page, '/collection select bar', hits);
    await page.keyboard.press('Escape');
    if (width >= 1024) {
      await go(page, '/collection');
      await page.locator('app-card-search .filter-button[data-group="cat"]').click();
      await page.locator('.mat-mdc-menu-panel').getByRole('menuitemcheckbox', { name: /^Unit/ }).click();
      await page.keyboard.press('Escape');
      await expect(page.locator('.mat-mdc-menu-panel')).toHaveCount(0);
      await page.waitForTimeout(300);
      await sweep(page, '/collection filter Type → Unit', hits);
    }

    console.log(`${width}: ${hits.length} hit(s)\n${hits.map((h) => `  ${h.where} | ${h.role} | ${JSON.stringify(h.name)}`).join('\n')}`);
    expect(hits.map((h) => `${h.where} | ${h.role} | ${h.name}`)).toEqual([]);
  });
}

/** Chrome's computed names of the nodes with `role` (CDP full tree). */
async function namesWithRole(page: Page, role: string): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes.filter((n) => !n.ignored && n.role?.value === role).map((n) => (n.name?.value as string) ?? '');
}

for (const width of [1440, 390]) {
  test(`SPEC-005 OWN-126 / OWN-003 (H-1219, ${width}): an "owned but not available" deck row reads "<deck name>, holds <h>", and the source line reads "1st, Riftbound Regional Championship: Europe, Nov 6, 2026 – Nov 8, 2026"`, async ({ page }) => {
    await blockFirebase(page.context());
    await standInPictures(page.context());
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedStorage(page, seed);
    // Deck 3 ("Generated Locked B"): its second card is also held by other decks (the sweep above).
    await go(page, `/decks/${seed.decks[2].id}`);
    await page.locator('[data-card]').nth(1).click();
    const rows = page.locator('a.attr-row');
    await expect(rows.first()).toBeVisible();
    const names = (await namesWithRole(page, 'link')).filter((n) => /holds \d+$/i.test(n));
    expect(names.length).toBeGreaterThan(0);
    for (const n of names) expect(n).toMatch(/^[^,]+[^\s,], holds \d+$/); // lowercase "holds", as the spec writes it
    await expect(rows.first().locator('.row-attr')).toHaveText(/^Holds \d+$/); // the visible text keeps its capital

    await go(page, '/styleguide');
    const source = page.locator('app-deck-heading .source');
    await source.evaluate((e) => e.setAttribute('role', 'heading')); // a role that names from content, so Chrome computes it
    expect(await namesWithRole(page, 'heading')).toContain('1st, Riftbound Regional Championship: Europe, Nov 6, 2026 – Nov 8, 2026');
    await expect(page.locator('app-deck-heading .dates')).toHaveCSS('display', 'block'); // the dates stay on their own line
  });
}

test('SEARCH-053 / Brief No Middle Dot §4 (H-1219, 1440): the filter group button reads "Type, 1 selected" and its label-to-chip gap is 6 to 8 px', async ({ page }) => {
  await blockFirebase(page.context());
  await standInPictures(page.context());
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedStorage(page, seed);
  await go(page, '/collection');
  const type = page.locator('app-card-search .filter-button[data-group="cat"]');
  await type.click();
  await page.locator('.mat-mdc-menu-panel').getByRole('menuitemcheckbox', { name: /^Unit/ }).click();
  await page.keyboard.press('Escape');
  await expect(type).toHaveAccessibleName('Type, 1 selected');
  const gap = await type.evaluate((b) => {
    const label = b.querySelector('span')!.firstChild as Text;
    const range = document.createRange();
    range.selectNodeContents(label);
    const rects = range.getClientRects();
    return b.querySelector('.mc')!.getBoundingClientRect().left - rects[rects.length - 1].right;
  });
  expect(gap).toBeGreaterThanOrEqual(6);
  expect(gap).toBeLessThanOrEqual(8);
});

/** Sweeps the page when `opened` is visible; notes the step as skipped otherwise (it must not pass silently). */
async function sweepIf(page: Page, where: string, opened: boolean, hits: Hit[], seen: string[]): Promise<void> {
  if (!opened) return;
  seen.push(where);
  await sweep(page, where, hits);
}

const visible = (l: ReturnType<Page['locator']>, ms = 3_000) => l.first().waitFor({ state: 'visible', timeout: ms }).then(() => true, () => false);

for (const width of [1440, 390]) {
  test(`SPEC-005 OWN-170 (c) (H-1219, ${width}): no space before a comma in the dialogs (card where-rows, Move, Tags, rule check, version, editor tray, import, Add cards, account menu)`, async ({ page }) => {
    test.setTimeout(480_000);
    const hits: Hit[] = [];
    const seen: string[] = [];
    await blockFirebase(page.context());
    await standInPictures(page.context());
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedStorage(page, seed);
    const dialogs = page.locator('mat-dialog-container, mat-bottom-sheet-container');

    // COLL-116 where-rows (with their printing line) and the Move dialog with each select open (OWN-170 (c) options).
    await go(page, '/collection');
    await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
    let moved = false;
    for (let i = 0; i < 4; i++) {
      await page.locator('[data-entry]').nth(i).click();
      await page.waitForTimeout(500);
      const closed = dialogs.first().locator('[aria-expanded="false"]');
      for (let k = 0; k < Math.min(await closed.count(), 4); k++) await closed.first().click().catch(() => undefined);
      await sweepIf(page, `/collection card ${i} where-rows`, true, hits, seen);
      const move = dialogs.first().getByRole('button', { name: 'Move…' });
      if (!moved && (await move.count())) {
        await move.first().click();
        const dlg = page.getByRole('dialog').last();
        await sweepIf(page, `/collection card ${i} Move`, await visible(dlg.getByRole('heading', { name: /^Move / })), hits, seen);
        const selects = dlg.locator('mat-select');
        for (let s = 0; s < (await selects.count()); s++) {
          await selects.nth(s).click();
          await sweepIf(page, `/collection card ${i} Move select ${s}`, await visible(page.locator('mat-option')), hits, seen);
          await page.keyboard.press('Escape');
          await page.waitForTimeout(300);
        }
        moved = true;
      }
      await closeDialogs(page);
    }

    // COLL-027: Select mode, two cards, Tags… (the "On 2 of 2 cards" count).
    await page.getByRole('button', { name: width >= 1024 ? 'Select' : 'Select cards', exact: true }).click();
    await page.locator('[data-entry]').nth(0).click();
    await page.locator('[data-entry]').nth(1).click();
    await page.getByRole('button', { name: 'Tags…' }).click();
    await sweepIf(page, '/collection Tags dialog', await visible(page.getByRole('dialog', { name: /^Tags for/ })), hits, seen);
    await closeDialogs(page);

    // SEARCH-065: Add cards (Search for a card), one card added to the list.
    await go(page, '/collection');
    await page.locator('app-page-fab button').click();
    await page.getByRole('menuitem', { name: 'Search for a card' }).click();
    const result = page.locator('mat-dialog-container ul.results > li').first();
    if (await visible(result, 10_000)) {
      await result.locator('button').first().click();
      await page.waitForTimeout(400);
      await sweepIf(page, '/collection Add cards list', true, hits, seen);
    }
    await closeDialogs(page);

    // Import (paste, no file): the live totals with an error count, then the review and the fill step if offered.
    await go(page, '/collection');
    await page.locator('app-page-fab button').click();
    await page.getByRole('menuitem', { name: 'Paste' }).click();
    const imp = page.locator('mat-dialog-container');
    await imp.locator('textarea').fill(`2 ${seed.decks[0].name}\nnot a card line ###\n`);
    await sweepIf(page, '/collection import totals', await visible(imp.locator('.totals-bad')), hits, seen);
    await closeDialogs(page);

    // Deck detail: Rule check; the editor (tray at 390); version history and a version.
    for (const deck of seed.decks) {
      await go(page, `/decks/${deck.id}`);
      const rc = page.getByRole('button', { name: 'Rule check', exact: true });
      if (await rc.count()) {
        await rc.first().click();
        await sweepIf(page, `/decks/${deck.id} Rule check`, await visible(page.getByRole('dialog')), hits, seen);
        await closeDialogs(page);
        break;
      }
    }
    const open = seed.decks.find((d) => d.name === 'Generated Open') ?? seed.decks[0];
    if (width < 1024) {
      await go(page, `/decks/${open.id}/edit`);
      const add = page.getByRole('button', { name: 'Add cards' });
      if (await visible(add, 10_000)) {
        await add.click();
        await sweepIf(page, `/decks/${open.id}/edit tray`, await visible(page.locator('.tray')), hits, seen);
        await closeDialogs(page);
      }
    }
    await go(page, `/decks/${open.id}/history`);
    const view = page.getByRole('button', { name: /^View version/ }); // H-1422: "View version N"
    if (await visible(view, 10_000)) {
      await view.first().click();
      await page.waitForTimeout(500);
      await sweepIf(page, `/decks/${open.id}/history version`, true, hits, seen);
      await closeDialogs(page);
    }

    // SYNC-084: the account menu (status lines, the phone Friends item).
    await go(page, '/decks');
    const account = page.locator('button[aria-haspopup="menu"]:visible').filter({ hasText: /Account|Sign in/i }).first();
    if (await account.count()) {
      await account.click();
      await sweepIf(page, '/decks account menu', await visible(page.locator('.mat-mdc-menu-panel')), hits, seen);
      await page.keyboard.press('Escape');
    }

    console.log(`${width}: swept ${seen.length}: ${seen.join('; ')}\n${hits.length} hit(s)\n${hits.map((h) => `  ${h.where} | ${h.role} | ${JSON.stringify(h.name)}`).join('\n')}`);
    for (const must of ['where-rows', 'Move select', 'Tags dialog', 'Rule check', 'version']) expect(seen.some((s) => s.includes(must)), must).toBe(true);
    if (width < 1024) expect(seen.some((s) => s.includes('tray'))).toBe(true);
    expect(hits.map((h) => `${h.where} | ${h.role} | ${h.name}`)).toEqual([]);
  });
}

/** Chrome's computed names of every non-ignored node (CDP full tree), as "role|name". */
async function allNames(page: Page): Promise<{ role: string; name: string }[]> {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes.filter((n) => !n.ignored).map((n) => ({ role: (n.role?.value as string) ?? '', name: (n.name?.value as string) ?? '' }));
}

for (const width of [1440, 390]) {
  test(`COPY-021 / COLL-116 / COLL-027 AC 85 (H-1219, ${width}): exact computed names of the Move To rows, the where-row deck links and the Tags remove radios`, async ({ page }) => {
    test.setTimeout(240_000);
    await blockFirebase(page.context());
    await standInPictures(page.context());
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedStorage(page, seed);
    await go(page, '/collection');
    await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 20_000 });
    const ids = [(await page.locator('[data-entry]').nth(0).getAttribute('data-entry'))!, (await page.locator('[data-entry]').nth(1).getAttribute('data-entry'))!];
    await page.evaluate(
      ([k, a, b]) =>
        localStorage.setItem(
          k,
          JSON.stringify({
            schemaVersion: 3,
            updatedAt: '2026-12-01T00:00:00.000Z',
            tags: [{ id: 't_stap00', label: 'Staples', key: 'staples', colour: null, excludeFromDecks: false, createdAt: '2026-12-01T00:00:00.000Z' }],
            assignments: { [a]: ['t_stap00'], [b]: ['t_stap00'] },
          }),
        ),
      [STORAGE_KEYS.tags, ids[0], ids[1]] as const,
    );

    // COLL-116: a deck link in a where-row reads the deck name alone, the printing line after it.
    // COPY-021: the Move dialog's To rows read "<place>, needs <n> more" where a deck needs the card.
    const dialogs = page.locator('mat-dialog-container, mat-bottom-sheet-container');
    let sawLink = false;
    let sawNeeds = false;
    await go(page, '/collection');
    for (let i = 0; i < 6 && !(sawLink && sawNeeds); i++) {
      await page.locator('[data-entry]').nth(i).click();
      await page.waitForTimeout(500);
      const closed = dialogs.first().locator('[aria-expanded="false"]');
      for (let k = 0; k < Math.min(await closed.count(), 4); k++) await closed.first().click().catch(() => undefined);
      for (const l of (await allNames(page)).filter((n) => n.role === 'link')) {
        expect(l.name, 'link name').not.toMatch(/,$/);
        if (await page.locator('a.deck-link', { hasText: l.name }).count()) sawLink = true;
      }
      const move = dialogs.first().getByRole('button', { name: 'Move…' });
      if (await move.count()) {
        await move.first().click();
        await page.getByRole('dialog').last().getByRole('heading', { name: /^Move / }).waitFor();
        for (const r of (await allNames(page)).filter((n) => n.role === 'radio' && /needs \d+ more/.test(n.name))) {
          expect(r.name).toMatch(/^.+[^\s,], needs \d+ more$/);
          sawNeeds = true;
        }
      }
      await closeDialogs(page);
    }
    expect(sawLink, 'a where-row deck link was read').toBe(true);
    expect(sawNeeds, 'a Move To row with a need was read').toBe(true);

    // OWN-170 (c) / COPY-021: every To row variant the data offers reads "<place>, <second line>" (Here now, Locked, complete,
    // Read-only, Tagged ..., not used for decks, needs n more); the visible second line is the expected tail.
    const reasons = new Set<string>();
    await go(page, '/collection');
    for (let i = 0; i < 8; i++) {
      await page.locator('[data-entry]').nth(i).click();
      await page.waitForTimeout(500);
      const closed = dialogs.first().locator('[aria-expanded="false"]');
      for (let k = 0; k < Math.min(await closed.count(), 4); k++) await closed.first().click().catch(() => undefined);
      const move = dialogs.first().getByRole('button', { name: 'Move…' });
      if (await move.count()) {
        await move.first().click();
        const mv = page.getByRole('dialog').last();
        await mv.getByRole('heading', { name: /^Move / }).waitFor();
        const rows = await mv.locator('label.dest').evaluateAll((ls) =>
          ls.map((l) => ({
            name: l.querySelector('.dest-name')?.firstChild?.textContent?.trim() ?? '',
            note: (l.querySelector('.dest-note')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
          })),
        );
        const radios = (await allNames(page)).filter((n) => n.role === 'radio').map((n) => n.name);
        for (const r of rows) {
          if (!r.note) continue;
          reasons.add(r.note.replace(/\d+/, 'n').replace(/^Tagged .*/, 'Tagged'));
          expect(radios, `${r.name}, ${r.note}`).toContain(`${r.name}, ${r.note}`);
        }
      }
      await closeDialogs(page);
    }
    expect([...reasons], 'Move rows with a second line were read').toContain('Here now');

    // COLL-027 AC 85: Remove lists each tag with "on <k> of <n> cards" in lowercase.
    await go(page, '/collection');
    await page.getByRole('button', { name: width >= 1024 ? 'Select' : 'Select cards', exact: true }).click();
    await page.locator('[data-entry]').nth(0).click();
    await page.locator('[data-entry]').nth(1).click();
    await page.getByRole('button', { name: 'Tags…' }).click();
    const dlg = page.getByRole('dialog', { name: /^Tags for/ });
    await dlg.getByRole('radio', { name: 'Remove' }).check();
    await expect(dlg.locator('label[data-tag]')).toHaveCount(1);
    expect((await allNames(page)).map((n) => n.name)).toContain('Staples, on 2 of 2 cards');
    await expect(dlg.getByRole('radio', { name: 'Staples, on 2 of 2 cards' })).toBeVisible();
  });
}
