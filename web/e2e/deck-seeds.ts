/**
 * The real card snapshot and five decks for the deck pages: one with 16 cards you don't own, one whose 18 cards lie free in Card
 * Inbox (so many that a card takes the place of the button that fills it), one complete, one complete and locked, and one with two versions. No card pictures are needed.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { catalogFromSnapshot, type CardSnapshotFile } from '../src/app/core/cards/card-snapshot';
import { displayName } from '../src/app/core/cards/display-names';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { sampleDeckId } from '../src/app/shared/collection/sample-data';
import { savedRecord } from '../src/app/shared/deck-editor/editor-draft';
import { initialHistory } from '../src/app/shared/deck-history/deck-history';
import type { StoredCollection, StoredDeckLocks, UserDeck } from '../src/app/shared/storage/records';
import { blockFirebase, dismissNotice, seedStorage, type Seed } from './fixtures';
import { buildRealSeed } from './real-cards';

export const MISSING = { id: sampleDeckId(201), name: 'E2E Missing' };
export const FREE = { id: sampleDeckId(202), name: 'E2E Free' };
export const READY = { id: sampleDeckId(203), name: 'E2E Ready' };
export const LOCKED = { id: sampleDeckId(204), name: 'E2E Locked' };
export const VERSIONS = { id: sampleDeckId(205), name: 'E2E Versions' };

const AT = '2026-12-01T10:00:00.000Z';

/** A Legend and a Champion of its own, so Import deck has nothing to ask. */
function legendAndChampion() {
  const file = JSON.parse(readFileSync(resolve(__dirname, '../../data/cards.json'), 'utf8')) as CardSnapshotFile;
  const cards = Object.values(catalogFromSnapshot(file)!.cards).sort((a, b) => a.cardKey.localeCompare(b.cardKey));
  for (const legend of cards.filter((c) => c.category === 'legend')) {
    const champion = cards.find((c) => c.isChampionUnit && c.tags.some((t) => legend.tags.includes(t)));
    if (champion) return { legend, champion };
  }
  throw new Error('no Legend with a Champion');
}

/** `list` is a deck list that Import deck can save as it is. */
export async function deckSeed(): Promise<Seed & { list: string }> {
  const real = await buildRealSeed({ units: 400, battlefields: 0 });
  const unowned = Object.values(real.catalog.cards).filter((c) => !c.isChampionUnit && !real.collection.cards[c.cardKey]);
  if (unowned.length < 37) throw new Error(`only ${unowned.length} cards the seed doesn't own`);
  const [ready, locked, versions, ...others] = unowned;
  const free = others.slice(0, 18);
  const missing = others.slice(18, 34);
  type Card = (typeof unowned)[number];
  const line = (c: Card, qty: number) => ({ cardKey: c.cardKey, name: c.name, qty });
  const held = (c: Card, n: number) => ({ [c.cardKey]: { [c.defaultPrintingId]: n } });
  const deck = (d: { id: string; name: string }, main: UserDeck['main'], over: Partial<UserDeck> = {}): UserDeck => ({
    ...real.decks[0],
    ...d,
    createdAt: AT,
    updatedAt: AT,
    copies: undefined,
    history: undefined,
    legend: null,
    champion: null,
    main,
    sideboard: [],
    runes: [],
    battlefields: [],
    ...over,
  });
  const first = deck(VERSIONS, [line(versions, 1)], { history: initialHistory('created', AT) });
  const second = savedRecord(first, { ...first, main: [line(versions, 2)] }, { id: first.id, now: '2026-12-02T10:00:00.000Z', catalogVersion: first.catalogVersion, name: first.name });
  const decks = [
    ...real.decks,
    deck(MISSING, missing.map((c) => line(c, 3))),
    deck(FREE, free.map((c) => line(c, 2))),
    deck(READY, [line(ready, 2)], { copies: held(ready, 2) }),
    deck(LOCKED, [line(locked, 2)], { copies: held(locked, 2) }),
    second,
  ];
  const two = Object.fromEntries([...free, ready, locked].map((c) => [c.cardKey, { quantity: 2, byPrinting: { [c.defaultPrintingId]: 2 } }]));
  const collection: StoredCollection = { ...real.collection, cards: { ...real.collection.cards, ...two } };
  const { legend, champion } = legendAndChampion();
  const locks = JSON.parse(real.entries[STORAGE_KEYS.locks]) as StoredDeckLocks;
  return {
    entries: {
      ...real.entries,
      [STORAGE_KEYS.collection]: JSON.stringify(collection),
      [STORAGE_KEYS.locks]: JSON.stringify({ ...locks, locks: [...locks.locks, { deckId: LOCKED.id, lockedAt: AT }] }),
      ...Object.fromEntries(decks.map((d) => [`${STORAGE_KEYS.deckPrefix}${d.id}`, JSON.stringify(d)])),
    },
    collection,
    decks,
    list: ['Legend:', `1 ${displayName(legend)}`, 'Champion:', `1 ${displayName(champion)}`, 'Main Deck:', ...missing.slice(0, 3).map((c) => `3 ${displayName(c)}`)].join('\n'),
  };
}

/** `path` with the seed, its heading there and the "Couldn't sync." notice of a blocked Firebase gone. */
export async function openSeeded(
  page: Page,
  seed: Seed,
  size: { width: number; height: number },
  path: string,
  motion: 'reduce' | 'no-preference' = 'reduce',
): Promise<void> {
  await blockFirebase(page.context());
  await page.context().route(/rgpub\.io/, (r) => r.abort());
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: motion });
  await seedStorage(page, seed);
  await page.goto(path);
  await expect(page.locator('main h1').first()).toBeVisible({ timeout: 20_000 });
  await page.locator('mat-snack-bar-container').waitFor({ timeout: 5_000 }).catch(() => undefined);
  await dismissNotice(page);
}

/** Opens the Missing area of a deck page. */
export async function showMissing(page: Page): Promise<void> {
  if (page.viewportSize()!.width >= 1024) await page.getByRole('tab', { name: 'Missing' }).click();
  else await page.locator('[data-test="missing-toggle"]').click();
  await expect(page.locator('app-deck-missing .lines').first()).toBeVisible();
  await page.waitForTimeout(400);
}

/** What a storage entry holds now. */
export const readStored = <T>(page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null') as unknown, key) as Promise<T | null>;

export const deckCount = (page: Page) =>
  page.evaluate((prefix) => Object.keys(localStorage).filter((k) => k.startsWith(prefix)).length, STORAGE_KEYS.deckPrefix);
