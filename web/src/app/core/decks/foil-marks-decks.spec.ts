/**
 * SPEC-005 0.49 OWN-173, AC 99 (H-1641; RJ 2026-12-23: "But they'll still count as the named card in decks"; the list of
 * figures and that `deckOwnership()` never reads `marks` are *default, proposed*, Open question 46): a foil-marked copy
 * (IMP-083 (m), set by the Collection Foil copies control or the scan Foil tab) counts exactly like an unmarked copy in
 * every deck figure. Data: AC 99's Ion Arc OGN-012 ×3 with 2 foil, all in Card Inbox; own deck "Jinx Aggro" needs ×3.
 */
import type { CollectionCard, StoredCollection, StoredFolders, UserDeck } from '../../shared/storage/records';
import { ION, ION_CATALOG, JINX, NO_LOCKS, NO_TAGS, ionDeck, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { copyPrice, deckTotals } from '../../shared/prices/prices';
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { autoFill, computePlaces } from '../copies/copies';
import { planSetMark } from '../copies/set-mark';
import { deckOwnership } from './deck-ownership';
import { computeDeckPool } from './copies-pool';
import { availability } from './shared-pool';
import { tileOwnership } from './tile-ownership';
import type { DeckOwnershipInput } from './types';

const P = 'OGN-012';
const card = (marks?: CollectionCard['marks']): CollectionCard => ({ quantity: 3, byPrinting: { [P]: 3 }, ...(marks ? { marks } : {}) });
const coll = (c: CollectionCard): StoredCollection => ({ schemaVersion: 1, updatedAt: '', catalogVersion: 'test', cards: { [ION]: c } });
const ownership = (c: CollectionCard): DeckOwnershipInput => ({ collection: coll(c), tags: NO_TAGS, printingCodes: { schemaVersion: 1, updatedAt: '', codes: {} } as unknown as DeckOwnershipInput['printingCodes'], catalog: ION_CATALOG });

/** Every deck figure of AC 99 for one collection: ownership, pool, availability, the tile fill and the deck's prices. */
function figures(c: CollectionCard, folders: StoredFolders, decks: UserDeck[]) {
  const own = ownership(c);
  const o = deckOwnership(own, ION);
  const pool = computeDeckPool({ decks, locks: [], ownership: own, folders });
  const av = availability(pool, JINX, ION);
  const places = computePlaces({ collection: own.collection, tags: NO_TAGS, folders, decks, locks: NO_LOCKS, catalog: ION_CATALOG });
  const h = places.byDeck[JINX]?.cards[ION];
  const doc = { p: { [P]: { id: 1, n: 0.4, f: 0.7 } } } as unknown as TcgPriceDoc;
  const totals = deckTotals(doc, { [ION]: { need: h?.need ?? 0, held: h?.held ?? 0, missing: h?.missing ?? 0, heldByCopyKey: h?.heldByCopyKey ?? {} } }, () => P);
  return {
    owned: o.owned,
    ownedForDecks: o.ownedForDecks,
    entries: o.entries.map((e) => [e.entryId, e.count]),
    available: av.available,
    need: av.need,
    held: h?.held,
    missing: h?.missing,
    complete: places.byDeck[JINX]?.complete,
    tile: tileOwnership(Math.min(av.available, av.need), av.need),
    collected: totals.collected,
    missingTotal: totals.missing,
  };
}

describe('SPEC-005 0.49 OWN-173 / AC 99: a foil copy fills a deck slot like any copy (H-1641)', () => {
  it('OWN-173 (a): deckOwnership() never reads marks (a card whose marks throw when read gives the same figures)', () => {
    let reads = 0;
    const plain = card();
    const spy = new Proxy(card({ [P]: { f: 2 } }), {
      get(t, k, r) {
        if (k === 'marks') {
          reads++;
          throw new Error('deckOwnership read marks');
        }
        return Reflect.get(t, k, r);
      },
    });
    expect(deckOwnership(ownership(spy), ION)).toEqual(deckOwnership(ownership(plain), ION));
    expect(reads).toBe(0);
  });

  it('AC 99 / OWN-173 (a), (c): with 2 of 3 copies foil, every figure equals the unmarked data: Owned 3, Available 3, Needs 3, full, not missing, Collected priced at Normal ($0.40 x 3)', () => {
    const folders = ionFolders({});
    const filled = (c: CollectionCard) => {
      const deck = ionDeck(JINX, 'Jinx Aggro', 3);
      const fill = autoFill({ collection: coll(c), tags: NO_TAGS, folders, decks: [deck], locks: NO_LOCKS, catalog: ION_CATALOG }, JINX);
      return [{ ...deck, copies: { [ION]: { [P]: fill.taken } } }];
    };
    const marked = figures(card({ [P]: { f: 2 } }), folders, filled(card({ [P]: { f: 2 } })));
    expect(marked).toEqual(figures(card(), folders, filled(card())));
    expect(marked.owned).toBe(3);
    expect(marked.available).toBe(3);
    expect(marked.need).toBe(3);
    expect(marked.missing).toBe(0);
    expect(marked.complete).toBe(true);
    expect(marked.tile.state).toBe('full');
    expect(marked.collected.cents).toBe(3 * 40); // PRICE-033: no Foil price in a deck
    expect(copyPrice({ p: { [P]: { id: 1, n: 0.4, f: 0.7 } } } as unknown as TcgPriceDoc, P).cents).toBe(40);
  });

  it('AC 99 / OWN-173 (b): marking the third copy foil (setMark, foil 3) changes no deck figure and no copy the deck holds', () => {
    const folders = ionFolders({});
    const deck = { ...ionDeck(JINX, 'Jinx Aggro', 3), copies: { [ION]: { [P]: 3 } } };
    const input = { collection: coll(card({ [P]: { f: 2 } })), tags: NO_TAGS, folders, decks: [deck], locks: NO_LOCKS, catalog: ION_CATALOG };
    const plan = planSetMark(input, ION, P, { kind: 'master' }, 'foil', 3, false, '2026-12-23T12:00:00.000Z');
    if (!plan || plan === 'refused') throw new Error('no plan');
    const after = plan.decks.find((d) => d.id === JINX) ?? deck;
    expect(after.copies).toEqual(deck.copies);
    expect(figures(plan.collection.cards[ION], folders, [after])).toEqual(figures(card({ [P]: { f: 2 } }), folders, [deck]));
  });

  it('AC 99 / OWN-173 (b), COPY-108 (d): Fill with free copies takes the unmarked copy first, then foil ones; the held count reads the same either way', () => {
    const folders = ionFolders({});
    const input = (c: CollectionCard) => ({ collection: coll(c), tags: NO_TAGS, folders, decks: [ionDeck(JINX, 'Jinx Aggro', 3)], locks: NO_LOCKS, catalog: ION_CATALOG });
    const fill = autoFill(input(card({ [P]: { f: 2 } })), JINX);
    expect(fill.moves.map((m) => [m.mark, m.count])).toEqual([['n', 1], ['f', 2]]);
    expect(fill.taken).toBe(autoFill(input(card()), JINX).taken);
  });

  it('AC 99 / OWN-173 (a): a deck needs ×4 with 3 owned (1 foil): filled 3 of 4, identical to the same data with no mark', () => {
    const folders = ionFolders({});
    const deck = { ...ionDeck(JINX, 'Jinx Aggro', 4), copies: { [ION]: { [P]: 3 } } };
    const marked = figures(card({ [P]: { f: 1 } }), folders, [deck]);
    expect(marked).toEqual(figures(card(), folders, [deck]));
    expect(marked.tile.fill).toBe(0.75);
    expect(marked.missing).toBe(1);
  });
});

describe('SPEC-003 0.39 IMP-083 (m7): decks and counts are unchanged by an in-app foil mark (H-1652)', () => {
  it('IMP-083 (m7): with 0, 1, 2 and 3 of 3 copies set foil by setMark, the owned count and every deck figure equal the unmarked data (a foil copy is the same card); the deck\'s copies are untouched', () => {
    const folders = ionFolders({});
    const deck = { ...ionDeck(JINX, 'Jinx Aggro', 3), copies: { [ION]: { [P]: 3 } } };
    const plain = figures(card(), folders, [deck]);
    for (const n of [0, 1, 2, 3]) {
      const input = { collection: coll(card()), tags: NO_TAGS, folders, decks: [deck], locks: NO_LOCKS, catalog: ION_CATALOG };
      const plan = planSetMark(input, ION, P, { kind: 'master' }, 'foil', n, false, '2026-12-23T12:00:00.000Z');
      if (plan === 'refused') throw new Error('refused');
      const c = plan ? plan.collection.cards[ION] : card();
      const decks = plan ? [plan.decks.find((d) => d.id === JINX) ?? deck] : [deck];
      expect(c.quantity).toBe(3); // the Collection's owned count
      expect(c.byPrinting).toEqual({ [P]: 3 });
      expect(n === 0 ? c.marks : c.marks?.[P]?.f).toEqual(n === 0 ? undefined : n);
      expect(decks[0].copies).toEqual(deck.copies);
      expect(figures(c, folders, decks)).toEqual(plain);
    }
  });
});
