/**
 * H-1942 (H-1221): the Move dialog says its rows as OWN-170 (c) has them ("Generated Binder, Here now") at 1440 and 390,
 * and at 390 "Generated Binder" isn't cut off in the From field.
 */
import { expect, test, type Page } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { TEST_FOLDER_IDS } from '../src/app/shared/collection/test-ids';
import { blockFirebase, buildSeed, dismissNotice, seedStorage, type Seed } from './fixtures';

const NAME = 'Generated Binder';
let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
  // The test data puts every copy of the binder's cards in it: take one copy out, so that card is in the Card Inbox too.
  const record = JSON.parse(seed.entries[STORAGE_KEYS.folders]) as { placements: Record<string, Record<string, Record<string, number>>> };
  const held = Object.values(record.placements[TEST_FOLDER_IDS[0]]).find((byKey) => Object.values(byKey)[0] >= 2)!;
  held[Object.keys(held)[0]] -= 1;
  seed.entries[STORAGE_KEYS.folders] = JSON.stringify(record);
});

/** Chrome's own names of the nodes with this role (CDP), with runs of spaces as one. */
async function names(page: Page, role: string): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes.filter((n) => !n.ignored && n.role?.value === role).map((n) => String(n.name?.value ?? '').replace(/\s+/g, ' ').trim());
}

/**
 * Opens Move for a card that has copies in the binder and in another place, and picks the binder in From. The cards come
 * from the binder's own page; Move is opened from the whole collection, because only there From is a choice.
 */
async function moveFromBinder(page: Page): Promise<string[]> {
  const tiles = page.locator('app-collection-tile button.tile');
  await page.goto(`/collection?in=${TEST_FOLDER_IDS[0]}`);
  await expect(tiles.first()).toBeVisible();
  await dismissNotice(page);
  const cards = await tiles.evaluateAll((bs) => bs.map((b) => ({ entry: b.getAttribute('data-entry')!, name: b.getAttribute('aria-label')!.split(',')[0] })));
  await page.goto('/collection');
  const from = page.locator('app-move-dialog').getByRole('combobox', { name: 'From', exact: true });
  for (const { entry, name } of cards) {
    await page.getByRole('searchbox').fill(name);
    await page.locator(`app-collection-tile button.tile[data-entry="${entry}"]`).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Move…' }).click();
    await expect(page.locator('app-move-dialog').getByRole('heading', { name: `Move ${name}` })).toBeVisible();
    if (await from.count()) {
      await from.click();
      const option = page.locator('mat-option', { hasText: NAME });
      await expect(option).toBeVisible();
      const options = await names(page, 'option');
      await option.click();
      await expect(page.locator('mat-option')).toHaveCount(0);
      await expect(from).toContainText(NAME);
      return options;
    }
    // This card is only in the binder: close both dialogs and try the next one.
    await page.goto('/collection');
  }
  throw new Error(`no card of ${NAME} is in another place too: ${cards.map((c) => c.name).join(', ')}`);
}

for (const width of [1440, 390]) {
  test(`H-1942 / OWN-170 (c): the Move dialog's names at ${width}, and "${NAME}" in full`, async ({ page }) => {
    test.setTimeout(120_000);
    await blockFirebase(page.context());
    await page.setViewportSize({ width, height: 900 });
    await seedStorage(page, seed);
    const options = await moveFromBinder(page);
    expect(options.filter((n) => n.startsWith(NAME))).toEqual([expect.stringMatching(new RegExp(`^${NAME}, \\d+ cop(y|ies)$`))]);
    expect((await names(page, 'combobox')).filter((n) => n === 'From')).toHaveLength(1);
    const radios = await names(page, 'radio');
    expect(radios).toContain(`${NAME}, Here now`);
    expect([...options, ...radios].filter((n) => !n || / ,|·/.test(n)), 'no empty name, no space before a comma, no dot').toEqual([]);

    // Not cut: the text of the name, and of the count beside it, is no wider than its box (half a pixel for rounding).
    const row = page.locator('app-move-dialog').getByRole('combobox', { name: 'From', exact: true }).locator('.opt-row');
    const cut = await row.evaluate((r) => [...r.querySelectorAll<HTMLElement>('.opt-name, .opt-attr')].map((e) => {
      const words = document.createRange();
      words.selectNodeContents(e);
      return [e.textContent!.trim(), words.getBoundingClientRect().width, e.getBoundingClientRect().width] as const;
    }));
    console.log(`Move at ${width}: ${JSON.stringify(cut)}`);
    expect(cut.map(([words]) => words)).toEqual([`${NAME},`, expect.stringMatching(/^\d+ cop(y|ies)$/)]);
    expect(cut.filter(([, words, box]) => words > box + 0.5)).toEqual([]);
  });
}
