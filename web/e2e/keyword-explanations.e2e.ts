/**
 * H-1001 (SPEC-011 0.3.0, ADR-0008 option A2; RJ 2026-12-09: "All keywords can be used"): the Collection card dialog
 * explains a card's keywords with the reminder text Riot prints in its card text, with a source line naming the card
 * and the snapshot date. Real cards from the bundled snapshot (data/cards.json): a collection of Blazing Scorcher
 * (OGN-001/298, `[Accelerate] (...)`, tier 1) and Akshan, Mischievous (SFD-109/221, a bare `[Weaponmaster]`, tier 2),
 * saved through the app's own stores with no test marker, so the catalog is the snapshot. At 1440 (dialog) and 390
 * (bottom sheet). Test data and the sign-in gate: fixtures.ts.
 */
import { expect, test, type Page } from '@playwright/test';
import snapshot from '../../data/cards.json';
import { MemoryBackend } from '../src/app/core/storage/kv-backend';
import { createBrowserStores } from '../src/app/core/storage/browser-stores';
import { emptySyncLog } from '../src/app/shared/sync/sync-log';
import { SEEN_RELEASE, blockFirebase, seedStorage, type Seed } from './fixtures';

async function realSeed(): Promise<Seed> {
  const backend = new MemoryBackend();
  const now = Date.now();
  const stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
  await stores.log.save({ ...emptySyncLog(), uid: 'e2e-local-only-user', sessionExpected: true, lastFullSyncAt: now, lastSyncAt: now, lastSeenRelease: SEEN_RELEASE });
  await stores.raw.collection.save({
    schemaVersion: 1,
    updatedAt: new Date(now).toISOString(),
    catalogVersion: snapshot.catalogVersion,
    cards: {
      'blazing scorcher': { quantity: 2, byPrinting: { 'OGN-001/298': 2 } },
      'akshan mischievous': { quantity: 1, byPrinting: { 'SFD-109/221': 1 } },
    },
  });
  const collection = (await stores.collection.load())!;
  return { entries: Object.fromEntries(backend.data), collection, decks: [] };
}

async function openCard(page: Page, name: string): Promise<ReturnType<Page['locator']>> {
  await page.locator(`button[data-entry][aria-label^="${name}"]`).first().click();
  const dialog = page.locator('mat-dialog-container');
  await expect(dialog.getByRole('heading', { name, exact: true })).toBeVisible();
  return dialog;
}

for (const size of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`SPEC-011 AC 1 / AC 4 / AC 20 / AC 24 (H-1001) Collection card dialog shows keyword reminder text and its source at ${size.width}`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await blockFirebase(page.context());
    await page.setViewportSize(size);
    await seedStorage(page, await realSeed());
    await page.goto('/collection');
    await expect(page.locator('[data-entry]')).toHaveCount(2);

    // AC 1: tier 1, the card's own reminder.
    let dialog = await openCard(page, 'Blazing Scorcher');
    const section = dialog.locator('section', { has: page.getByRole('heading', { name: 'Keywords', exact: true }) });
    await expect(section).toBeVisible();
    const row = section.locator('app-keyword-list li');
    await expect(row).toHaveCount(1);
    await expect(row.locator('.chip')).toHaveText('Accelerate');
    await expect(row.locator('.definition')).toHaveText('You may pay 1 energy, 1 Fury Power as an additional cost to have me enter ready.');
    await expect(row.locator('.source')).toHaveCount(0); // K1: no source line
    await expect(section).not.toContainText('Source: reminder text');
    // SPEC-022 SYM-040: the label and the keyword in the rules text are tags, no brackets.
    await expect(row.locator('.chip app-keyword-tag')).toHaveCount(1);
    await expect(dialog.locator('app-card-facts .rules app-keyword-tag').first()).toHaveText('Accelerate');
    // AC 24: the symbol tokens read as in the rules text line of the same dialog (the hidden words of the symbols).
    await expect(dialog.locator('app-card-facts .rules')).toContainText('1 energy, 1 Fury Power');
    // SPEC-005 OWN-014a v0.47.1 (RJ 2026-12-14, K2 reverted): the facts are labelled rows again (power 0 is left out).
    await expect(dialog.locator('app-card-facts .fact')).toHaveText(['Card Type: Unit', 'Domain: Fury', 'Energy: 5', 'Might: 5']);
    // AC 20 / K1: reading order tag, reminder (no source line); nothing in the list takes focus.
    expect(await row.evaluate((li) => [...li.children].map((c) => c.className))).toEqual(['chip', 'definition']);
    await expect(section.locator('app-keyword-list').locator('button, a, input, [tabindex]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);

    // AC 4: tier 2, a bare [Weaponmaster] explained by another card's reminder.
    dialog = await openCard(page, 'Akshan, Mischievous');
    const akshan = dialog.locator('app-keyword-list li');
    await expect(akshan).toHaveCount(1);
    await expect(akshan.locator('.chip')).toHaveText('Weaponmaster');
    await expect(akshan.locator('.definition')).toHaveText(
      "When you play me, you may Equip one of your Equipment to me for 1 Power of any domain less, even if it's already attached.",
    );
    await expect(akshan.locator('.source')).toHaveCount(0); // K1
    expect(errors).toEqual([]);
  });
}
