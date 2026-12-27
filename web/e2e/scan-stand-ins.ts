/**
 * H-1777, H-1765 (SPEC-020 0.9.0 section U): what the browser tests of the scanner's stand-ins and Promo box share. The stand-in
 * list is INVENTED test data (product ids 900xxx, made-up prices) held as this browser's cached read; Firebase is blocked.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { holdExtraCopy, installFakeCamera, installHeldReader, showCard, type FakeCard } from './fake-camera';
import { COLLECTION_KEY, blockFirebase, pressPauseOver, seedStorage, type Seed } from './fixtures';

export const W = 'OGN-055/298';
export const JA = 'OGN-030a/298';
export const WIELDER: FakeCard = { code: 'OGN • 055/298', name: ['Wielder of Water'] };
export const JINX: FakeCard = { code: 'OGN • 030a/298', name: ['Jinx', 'DEMOLITIONIST'] };
export const KAISA: FakeCard = { code: 'OGN • 247/298', name: ['Daughter of the Void'] };
export const FURY_RUNE: FakeCard = { code: 'UNL • R01', name: ['Fury Rune'] };
export const BLOOM: FakeCard = { code: 'SGN • 001/003', name: ['Bashful Bloom'] };
export const KEPT_KEY = 'rift.scan-list.e2e-local-only-user';

const entry = (set: string, number: string, cardKey: string, id: number, extra: object = {}) => ({ set, number, name: `product ${id}`, cardKey, id, ...extra });
/** A part of the spec's list S, with `promo` as in AC 208. `SGN-001/003` has no price. */
export const LIST = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  buildAt: '2026-12-24T20:06:31.000Z',
  syncedAt: '2026-12-24T21:00:00.000Z',
  s: {
    'UNL-R01': entry('UNL', 'R01', 'fury rune', 900047, { n: 0.2, f: 0.6 }),
    'SFD-R01': entry('SFD', 'R01', 'fury rune', 900033, { n: 0.3, f: 0.9 }),
    'OGN-007b/298': entry('OGN', '007b/298', 'fury rune', 900035, { f: 5, promo: true }),
    'RAD-171*/167': entry('RAD', '171*/167', 'lady of clockwork', 900036, { f: 5 }),
    'RAD-179*/167': entry('RAD', '179*/167', 'aphelios exalted', 900037, { f: 5 }),
    'RAD-179*/167!exemplar of demacia': entry('RAD', '179*/167', 'exemplar of demacia', 900038, { f: 5 }),
    'SGN-001/003': entry('SGN', '001/003', 'bashful bloom', 900041),
  },
  was: {},
  promo: [W, JA],
};
export const PRICES = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: '2026-12-22T20:06:31+0000',
  syncedAt: '2026-12-22T21:00:00.000Z',
  p: { [W]: { id: 900055, n: 0.25, f: 1.5 }, [JA]: { id: 900030, f: 5.57 } },
  stats: { linked: 2, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
};

export const screen = (page: Page) => page.locator('app-scan-screen');
export const strip = (page: Page) => screen(page).locator('.strip');
export const guide = (page: Page) => screen(page).locator('.guide');
export const tab = (page: Page) => screen(page).locator('.foil-tab');
export const box = (page: Page, name: 'Foil' | 'Promo') => tab(page).getByRole('checkbox', { name });
export const rows = (page: Page) => screen(page).locator('.row');
export const live = (page: Page) => screen(page).locator('p[role="status"]');
export const kept = (page: Page) =>
  page.evaluate((k) => (JSON.parse(sessionStorage.getItem(k) ?? '{}') as { lines?: { p: string; n: number }[] }).lines ?? [], KEPT_KEY);
export const rect = async (l: Locator) => (await l.boundingBox())!;
export const cardOf = (page: Page, key: string) =>
  page.evaluate(([k, c]) => (JSON.parse(localStorage.getItem(k) ?? 'null') as { cards?: Record<string, { quantity: number; byPrinting: Record<string, number>; marks?: object }> } | null)?.cards?.[c] ?? null, [COLLECTION_KEY, key] as const);

export interface ScanOptions {
  readonly scheme?: 'dark' | 'light';
  readonly motion?: 'reduce' | 'no-preference';
  readonly list?: object;
  readonly pricesOff?: boolean;
  /** The list kept from an earlier visit (SCAN-063). */
  readonly keptLines?: readonly object[];
  /** Every answer of the reader has `from` replaced by `to`: a `*` the reader would otherwise miss or not (the read is not what is tested). */
  readonly reads?: { from: string; to: string };
}

/** Opens Scan cards on the fake camera with the stand-in list, and waits until it looks for a card. */
export async function openScan(page: Page, seed: Seed, size: { width: number; height: number }, o: ScanOptions = {}): Promise<void> {
  await blockFirebase(page.context());
  await installHeldReader(page, { hold: 'none', confidence: 90, misread: o.reads });
  await installFakeCamera(page, { fixed: true });
  await holdExtraCopy(page);
  if (o.keptLines) await page.addInitScript(([k, lines]) => sessionStorage.setItem(k, JSON.stringify({ v: 1, lines })), [KEPT_KEY, o.keptLines] as const);
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: o.scheme ?? 'dark', reducedMotion: o.motion ?? 'reduce' });
  await seedStorage(page, seed);
  await page.evaluate(
    ([prices, list, off]) => {
      localStorage.setItem('riftPrices.tcgplayer', prices);
      localStorage.setItem('riftPrices.standins', list);
      if (off) localStorage.setItem('rift.syncLog', JSON.stringify({ ...JSON.parse(localStorage.getItem('rift.syncLog')!), showPrices: false }));
    },
    [JSON.stringify({ readAt: Date.now(), doc: PRICES }), JSON.stringify({ readAt: Date.now(), doc: o.list ?? LIST }), !!o.pricesOff] as const,
  );
  await page.goto('/collection');
  await expect(page.locator('app-collection-tile').first()).toBeVisible({ timeout: 30_000 });
  await page.locator('app-page-fab button').click();
  await page.getByRole('menuitem').filter({ hasText: 'Scan cards' }).click();
  await expect(screen(page).locator('.pill')).toHaveText(/^(Looking for a card|Hold the card steady)$/, { timeout: 60_000 });
  if (o.reads) await page.evaluate(() => void ((window as unknown as { __reader: { misread: boolean } }).__reader.misread = true));
  await page.waitForTimeout(400);
}

export async function lock(page: Page, card: FakeCard, code: string): Promise<void> {
  await showCard(page, card);
  await expect(strip(page).locator('.strip-code')).toContainText(code, { timeout: 30_000 });
}

/** L-034: every finite animation (the guide's and the strip's entrance, the tab's fade) has ended. */
export async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running' || (a.effect?.getComputedTiming().iterations ?? 1) === Infinity),
  );
  await page.waitForTimeout(100);
}

/** Opens the list (a phone's tray; on desktop it is always open). */
export async function showList(page: Page): Promise<void> {
  const toggle = screen(page).locator('.tray-row .toggle');
  if ((await toggle.count()) && (await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
  await expect(rows(page).first()).toBeVisible();
}

/** Adds the list to the collection through the review step. */
export async function addAll(page: Page): Promise<void> {
  await screen(page).getByRole('button', { name: /^Add \d+ cop(y|ies)$/ }).click();
  const review = page.getByRole('dialog', { name: 'Add to your collection' });
  await expect(review.locator('.review-heading')).toHaveText('Check the cards');
  await pressPauseOver(page);
  await review.getByRole('button', { name: 'Add cards' }).click();
  await expect(review).toBeHidden({ timeout: 20_000 });
}

export const sameRect = (a: object, b: object, what: string, by = 1) => {
  for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs((a as Record<string, number>)[k] - (b as Record<string, number>)[k]), `${what}: ${k}`).toBeLessThanOrEqual(by);
};
