/**
 * H-2182: a collection of invented cards, 1,200 tiles over Card Inbox, two folders, an unlocked deck and two locked ones, and where
 * every copy of it is. For select-all-h2182.e2e.ts and select-all-h2182.emu.ts. SELECT_ALL_TILES sets another number of tiles.
 */
import { expect, type Page } from '@playwright/test';
import { STORAGE_KEYS } from '../src/app/core/storage/local-stores';
import { generateLargeSample } from '../src/app/shared/collection/sample-data';
import { TEST_DECK_IDS, TEST_FOLDER_IDS, planTestLoad, type TestLoadPlan } from '../src/app/shared/collection/test-data';
import type { CopyCounts, StoredCollection, StoredDeckLocks, StoredFolders, UserDeck } from '../src/app/shared/storage/records';
import { readStored } from './deck-seeds';

export const TILES = Number(process.env['SELECT_ALL_TILES'] ?? 1200);
export const [BINDER, BOX] = TEST_FOLDER_IDS;
export const [LOCKED_A, LOCKED_B, OPEN] = TEST_DECK_IDS;

/** Copies per place, card and printing: `<place>|<card>|<printing>`. */
export type Places = Record<string, number>;
export interface State {
  collection: StoredCollection;
  folders: StoredFolders;
  decks: UserDeck[];
}

/** Where every copy is. Card Inbox holds what no folder or deck holds; a number below 0 there is a copy placed twice. */
export function placesOf(s: State): Places {
  const out: Places = {};
  for (const [card, c] of Object.entries(s.collection.cards)) for (const [p, n] of Object.entries(c.byPrinting)) out[`inbox|${card}|${p}`] = n;
  const put = (place: string, counts: CopyCounts | undefined) => {
    for (const [card, by] of Object.entries(counts ?? {}))
      for (const [p, n] of Object.entries(by)) {
        out[`${place}|${card}|${p}`] = n;
        out[`inbox|${card}|${p}`] = (out[`inbox|${card}|${p}`] ?? 0) - n;
      }
  };
  for (const [id, counts] of Object.entries(s.folders.placements)) put(id, counts);
  for (const d of s.decks) put(d.id, d.copies);
  return Object.fromEntries(Object.entries(out).filter(([, n]) => n !== 0));
}
export const inLockedDeck = (key: string) => key.startsWith(LOCKED_A) || key.startsWith(LOCKED_B);
export const only = (p: Places, keep: (key: string) => boolean): Places => Object.fromEntries(Object.entries(p).filter(([k]) => keep(k)));
export const sum = (p: Places) => Object.values(p).reduce((s, n) => s + n, 0);
/** Copies per card and printing, wherever they are. */
export function printings(p: Places): Places {
  const out: Places = {};
  for (const [k, n] of Object.entries(p)) {
    const key = k.slice(k.indexOf('|') + 1);
    out[key] = (out[key] ?? 0) + n;
  }
  return out;
}

/** The test decks and folders of the Large set on a smaller catalog, with many more copies in the binder. */
export function selectAllPlan(nowIso: string): TestLoadPlan {
  const plan = planTestLoad(generateLargeSample(TILES), TILES, null, nowIso);
  const held = new Set([...plan.decks.map((d) => d.copies), ...Object.values(plan.folders.placements)].flatMap((c) => Object.values(c ?? {}).flatMap((by) => Object.keys(by))));
  const binder: CopyCounts = { ...plan.folders.placements[BINDER] };
  let i = 0;
  for (const [card, c] of Object.entries(plan.collection.cards))
    for (const [p, n] of Object.entries(c.byPrinting)) {
      if (held.has(p)) continue;
      // Of every four free printings one is in the binder whole, and one has a copy there and the rest in Card Inbox.
      const copies = i % 4 === 0 ? n : i % 4 === 1 && n > 1 ? 1 : 0;
      i++;
      if (copies) binder[card] = { ...binder[card], [p]: copies };
    }
  return { ...plan, folders: { ...plan.folders, placements: { ...plan.folders.placements, [BINDER]: binder } } };
}

/** The places of a plan; every place holds something and no copy is placed twice. */
export function startOf(plan: Pick<TestLoadPlan, 'collection' | 'folders' | 'decks'>): Places {
  const start = placesOf(plan);
  for (const place of ['inbox', BINDER, BOX, OPEN, LOCKED_A, LOCKED_B]) expect(sum(only(start, (k) => k.startsWith(place))), `copies in ${place}`).toBeGreaterThan(0);
  expect(Object.values(start).every((n) => n > 0), 'no copy placed twice').toBe(true);
  expect(Object.keys(printings(start))).toHaveLength(TILES);
  return start;
}

/** After Move to Generated Box: every copy that isn't in a locked deck is in it. */
export const boxedOf = (start: Places): Places => ({
  ...only(start, inLockedDeck),
  ...Object.fromEntries(Object.entries(printings(only(start, (k) => !inLockedDeck(k)))).map(([k, n]) => [`${BOX}|${k}`, n])),
});

export async function stateOf(page: Page): Promise<State & { locks: StoredDeckLocks }> {
  const decks = await page.evaluate(
    (prefix) => Object.keys(localStorage).filter((k) => k.startsWith(prefix)).map((k) => JSON.parse(localStorage.getItem(k)!) as unknown),
    STORAGE_KEYS.deckPrefix,
  );
  return {
    collection: (await readStored<StoredCollection>(page, STORAGE_KEYS.collection))!,
    folders: (await readStored<StoredFolders>(page, STORAGE_KEYS.folders))!,
    locks: (await readStored<StoredDeckLocks>(page, STORAGE_KEYS.locks))!,
    decks: decks as UserDeck[],
  };
}

/** The places as they are stored now; each card's total must be the sum of its printings. */
export async function placesNow(page: Page): Promise<Places> {
  const s = await stateOf(page);
  const wrong = Object.entries(s.collection.cards).filter(([, c]) => c.quantity !== Object.values(c.byPrinting).reduce((t, n) => t + n, 0));
  expect(wrong, "cards whose total isn't their printings' sum").toEqual([]);
  expect(s.locks.locks.map((l) => l.deckId).sort()).toEqual([LOCKED_A, LOCKED_B].sort());
  return placesOf(s);
}

/** The Move dialog and its notice write 3,000; the selection bar and the Delete question 3000. */
export const spaced = (n: number) => n.toLocaleString('en-US');
