/**
 * H-1942 (H-1221): the Move dialog says its rows as OWN-170 (c) has them ("Generated Binder, Here now") at 1440 and 390,
 * and at 390 "Generated Binder" isn't cut off in the From field.
 */
import { expect, test, type Page } from '@playwright/test';
import { blockFirebase, buildSeed, dismissNotice, seedStorage, type Seed } from './fixtures';

const NAME = 'Generated Binder';
let seed: Seed;
test.beforeAll(async () => {
  seed = await buildSeed();
});

/** Chrome's own names of the nodes with this role (CDP). */
async function names(page: Page, role: string): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes.filter((n) => !n.ignored && n.role?.value === role).map((n) => String(n.name?.value ?? ''));
}

/** Opens Move from the first card that has copies in the binder and in another place, and picks the binder in From. */
async function moveFromBinder(page: Page): Promise<string[]> {
  for (let i = 0; i < 12; i++) {
    await page.locator('app-collection-tile button.tile').nth(i).click();
    const card = page.getByRole('dialog').first();
    await card.getByRole('button', { name: 'Move…' }).click();
    const move = page.locator('app-move-dialog');
    await expect(move.getByRole('heading', { name: /^Move / })).toBeVisible();
    const from = move.locator('mat-select[aria-labelledby="move-from-label"]');
    if (await from.count()) {
      await from.click();
      const option = page.locator('mat-option', { hasText: NAME });
      await expect(page.locator('mat-option').first()).toBeVisible();
      if (await option.count()) {
        const options = await names(page, 'option');
        await option.first().click();
        await expect(page.locator('mat-option')).toHaveCount(0);
        await expect(from).toContainText(NAME);
        return options;
      }
      await page.keyboard.press('Escape');
      await expect(page.locator('mat-option')).toHaveCount(0);
    }
    await page.keyboard.press('Escape');
    await expect(move).toHaveCount(0);
    if (await page.getByRole('dialog').count()) await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  throw new Error(`none of the first 12 cards is in ${NAME} and in another place`);
}

for (const width of [1440, 390]) {
  test(`H-1942 / OWN-170 (c): the Move dialog's names at ${width}, and "${NAME}" in full`, async ({ page }) => {
    test.setTimeout(120_000);
    await blockFirebase(page.context());
    await page.setViewportSize({ width, height: 900 });
    await seedStorage(page, seed);
    await page.goto('/collection');
    await expect(page.locator('app-collection-tile').first()).toBeVisible();
    await dismissNotice(page);

    const options = await moveFromBinder(page);
    expect(options.filter((n) => n.startsWith(NAME))).toEqual([expect.stringMatching(new RegExp(`^${NAME}, \\d+ cop(y|ies)$`))]);
    expect((await names(page, 'combobox')).filter((n) => /^From\b/.test(n))).toHaveLength(1);
    const radios = await names(page, 'radio');
    expect(radios).toContain(`${NAME}, Here now`);
    expect([...options, ...radios].filter((n) => !n.trim() || / ,|·/.test(n)), 'no empty name, no space before a comma, no dot').toEqual([]);

    // Not cut: the name's text is no wider than its box, and the count beside it is whole too.
    const row = page.locator('app-move-dialog mat-select[aria-labelledby="move-from-label"] .opt-row');
    const cut = await row.evaluate((r) => [...r.querySelectorAll<HTMLElement>('.opt-name, .opt-attr')].map((e) => [e.textContent!.trim(), e.scrollWidth - e.clientWidth]));
    console.log(`Move at ${width}: ${JSON.stringify(cut)}`);
    expect(cut.filter(([, over]) => Number(over) > 0)).toEqual([]);
  });
}
