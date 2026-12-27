/**
 * H-1513: SPEC-021 TCGplayer Prices, the browser's pure price rules (`prices.ts`). Prices are the spec's made-up
 * fixture values (Acceptance criteria header): OGN-012 n 0.40 f 1.10, OGN-012a f 2.50, OGN-030 n 5.57, Darius
 * OGN-099a productId 652799 f 2.35; UNL-T01 absent. Nothing here is a live TCGplayer price.
 */
import { describe, expect, it } from 'vitest';
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { computePlaces } from '../../core/copies/copies';
import type { PlacesInput } from '../../core/copies/types';
import type { StoredCollection, UserDeck } from '../storage/records';
import { ION, ION_CATALOG, JINX, MAIN_BINDER, NO_LOCKS, NO_TAGS, ionDeck, ionFolders } from '../deck-detail/copies-fixtures';
import {
  NO_PRICE_INFO,
  TCGPLAYER_NOTICE,
  attributionLine,
  chipText,
  collectionTotal,
  copyPrice,
  deckChipName,
  deckChipText,
  deckTotalOnly,
  deckTotals,
  docAllowsPrices,
  formatUsd,
  linkChipName,
  nextStep,
  noPricePart,
  placeTotal,
  productUrl,
  readPriceDoc,
  wishlistTotal,
} from './prices';

const RUSH = 'lightning rush';
const DOC: TcgPriceDoc = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: '2026-12-14T20:06:31+0000',
  syncedAt: '2026-12-14T21:00:00.000Z',
  p: {
    'OGN-012': { id: 900012, n: 0.4, f: 1.1 },
    'OGN-012a': { id: 900013, f: 2.5 },
    'OGN-030': { id: 900030, n: 5.57 },
    'OGN-099a': { id: 652799, f: 2.35 },
    'OGN-033': { id: 900001 },
  },
  stats: { linked: 5, nameMismatch: [], noMatch: ['UNL-T01'], unlinkedProducts: 0, requests: 1 },
};
const def = (k: string) => ({ [ION]: 'OGN-012', [RUSH]: 'OGN-030', token: 'UNL-T01' })[k];
const usd = (t: { cents: number }) => formatUsd(t.cents);

describe('SPEC-021 PRICE-030, PRICE-031, PRICE-032: which price a copy gets', () => {
  it('PRICE-030 / AC 9: Normal else Foil ("$0.40" for OGN-012, "$2.50" for OGN-012a)', () => {
    expect(chipText(copyPrice(DOC, 'OGN-012'))).toBe('$0.40');
    expect(chipText(copyPrice(DOC, 'OGN-012a'))).toBe('$2.50');
  });

  it('PRICE-031 / AC 10: a foil-marked copy uses Foil ("$1.10"), else Normal ("$5.57"); promo changes nothing', () => {
    expect(chipText(copyPrice(DOC, 'OGN-012', 'f'))).toBe('$1.10');
    expect(chipText(copyPrice(DOC, 'OGN-012', 'fp'))).toBe('$1.10');
    expect(chipText(copyPrice(DOC, 'OGN-012', 'p'))).toBe('$0.40');
    expect(chipText(copyPrice(DOC, 'OGN-012', 'n'))).toBe('$0.40');
    expect(chipText(copyPrice(DOC, 'OGN-030', 'f'))).toBe('$5.57');
  });

  it('PRICE-032 / AC 26: copy key u at the default printing; 2 copies, one foil-marked, total $1.50', () => {
    const c: StoredCollection['cards'] = { [ION]: { quantity: 2, byPrinting: {}, marks: { u: { f: 1 } } } as StoredCollection['cards'][string] };
    expect(usd(collectionTotal(DOC, c, def))).toBe('$1.50');
  });
});

describe('SPEC-021 PRICE-040 to PRICE-042, PRICE-051 to PRICE-053: chip text, link and name', () => {
  it('PRICE-040 / PRICE-042 / AC 12, AC 29: a printing not in the document has no price and no link ("No Price Info")', () => {
    const p = copyPrice(DOC, 'UNL-T01');
    expect(p).toEqual({ cents: null, productId: null });
    expect(chipText(p)).toBe(NO_PRICE_INFO);
    expect(linkChipName('Token', 'UNL-T01', p)).toBeNull();
    expect(copyPrice(null, 'OGN-012')).toEqual({ cents: null, productId: null });
  });

  it('PRICE-041 / AC 28: linked with no market price keeps its link, "No Price Info", and its own accessible name', () => {
    const p = copyPrice(DOC, 'OGN-033');
    expect(p).toEqual({ cents: null, productId: 900001 });
    expect(chipText(p)).toBe('No Price Info');
    expect(productUrl(900001)).toBe('https://www.tcgplayer.com/product/900001');
    expect(linkChipName('Gust', 'OGN-033', p)).toBe('Gust, OGN-033: no price info on TCGplayer, opens in a new tab');
  });

  it('PRICE-051: dollars with two decimals and a thousands comma, from whole cents', () => {
    expect(formatUsd(8)).toBe('$0.08');
    expect(formatUsd(180)).toBe('$1.80');
    expect(formatUsd(123450)).toBe('$1,234.50');
    // whole cents: 3 × 0.10 is 30 cents, not 0.30000000000000004
    expect(usd(wishlistTotal({ ...DOC, p: { X: { id: 1, n: 0.1 } } }, [{ printingId: 'X', want: 3 }]))).toBe('$0.30');
  });

  it('PRICE-052 / PRICE-053 / AC 11: the product URL has no query string; the link name reads the price on TCGplayer', () => {
    const p = copyPrice(DOC, 'OGN-099a');
    expect(productUrl(p.productId!)).toBe('https://www.tcgplayer.com/product/652799');
    expect(linkChipName('Darius, Trifarian', 'OGN-099a Alt art', p)).toBe('Darius, Trifarian, OGN-099a Alt art: $2.35 on TCGplayer, opens in a new tab');
  });
});

describe('SPEC-021 PRICE-062, PRICE-063, PRICE-071: the deck chip', () => {
  const holding = (need: number, held: number, heldByCopyKey: Record<string, number>) => ({ need, held, missing: need - held, heldByCopyKey });

  it('PRICE-062 / AC 13: Deck total $12.34, Collected $1.20, Missing $11.14; a press cycles deck, collected, missing, deck', () => {
    const t = deckTotals(DOC, { [ION]: holding(3, 3, { 'OGN-012': 3 }), [RUSH]: holding(2, 0, {}) }, def);
    expect([usd(t.deck), usd(t.collected), usd(t.missing)]).toEqual(['$12.34', '$1.20', '$11.14']);
    expect(deckChipText('deck', t.deck)).toBe('Deck total: $12.34');
    expect(deckChipName('deck', t.deck)).toBe('Deck total: $12.34. Show collected total');
    expect(deckChipText('collected', t.collected)).toBe('Collected total: $1.20');
    expect(deckChipText('missing', t.missing)).toBe('Missing total: $11.14');
    expect([nextStep('deck'), nextStep('collected'), nextStep('missing')]).toEqual(['collected', 'missing', 'deck']);
  });

  it('PRICE-063 / AC 14: print specific, Collected $3.30 for 2 OGN-012 and 1 OGN-012a, Deck total $14.44', () => {
    const t = deckTotals(DOC, { [ION]: holding(3, 3, { 'OGN-012': 2, 'OGN-012a': 1 }), [RUSH]: holding(2, 0, {}) }, def);
    expect([usd(t.collected), usd(t.missing), usd(t.deck)]).toEqual(['$3.30', '$11.14', '$14.44']);
  });

  it('PRICE-071 / AC 15: a held no-price card adds $0.00; the name puts the count between amount and action', () => {
    const t = deckTotals(DOC, { [ION]: holding(3, 3, { 'OGN-012': 3 }), [RUSH]: holding(2, 0, {}), token: holding(1, 1, { 'UNL-T01': 1 }) }, def);
    expect(usd(t.deck)).toBe('$12.34');
    expect(deckChipName('deck', t.deck)).toBe('Deck total: $12.34, 1 copy with no price info. Show collected total');
    expect(noPricePart(2)).toBe(', 2 copies with no price info');
  });

  it('PRICE-063 / OWN-172 (d): with ownership unavailable the deck total only, every copy at the default printing, no action', () => {
    const t = deckTotalOnly(DOC, { [ION]: 3, [RUSH]: 2 }, def);
    expect(usd(t)).toBe('$12.34');
    expect(deckChipName('deck', t, false)).toBe('Deck total: $12.34');
  });

  it('PRICE-033 / AC 27: decks ignore marks (a held copy is priced at price(p), $0.40, not the Foil $1.10)', () => {
    const t = deckTotals(DOC, { [ION]: holding(1, 1, { 'OGN-012': 1 }) }, def);
    expect(usd(t.collected)).toBe('$0.40');
  });
});

describe('SPEC-021 PRICE-064, PRICE-065, PRICE-070: Collection place totals with marks per place', () => {
  const base = (over: Partial<PlacesInput>): PlacesInput => ({
    collection: { schemaVersion: 1, updatedAt: '', catalogVersion: 'test', cards: {} },
    tags: NO_TAGS,
    folders: ionFolders({}),
    decks: [],
    locks: NO_LOCKS,
    catalog: ION_CATALOG,
    ...over,
  });
  const totals = (places: ReturnType<typeof computePlaces>) => ({
    master: usd(placeTotal(DOC, places, { kind: 'master' }, def)),
    inbox: usd(placeTotal(DOC, places, { kind: 'none' }, def)),
    decks: usd(placeTotal(DOC, places, { kind: 'decks' }, def)),
    binder: usd(placeTotal(DOC, places, { kind: 'folder', folderId: MAIN_BINDER }, def)),
  });

  it('PRICE-064 / PRICE-065 / AC 16: Master $4.40, Card Inbox $3.60, In decks $0.00, Main binder $0.80; the places add up to Master', () => {
    const places = computePlaces(
      base({
        collection: { schemaVersion: 1, updatedAt: '', catalogVersion: 'test', cards: { [ION]: { quantity: 4, byPrinting: { 'OGN-012': 3, 'OGN-012a': 1 }, marks: { 'OGN-012': { f: 1 } } } } },
        folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 2 } } }),
      }),
    );
    expect(totals(places)).toEqual({ master: '$4.40', inbox: '$3.60', decks: '$0.00', binder: '$0.80' });
    // The folders-unreadable fallback (COLL-119) gives Master the same total from the collection record alone.
    expect(usd(collectionTotal(DOC, { [ION]: { quantity: 4, byPrinting: { 'OGN-012': 3, 'OGN-012a': 1 }, marks: { 'OGN-012': { f: 1 } } } }, def))).toBe('$4.40');
  });

  it('COLL-138 (b) / SPEC-007 AC 94: Master $15.54, Main binder $0.80, Card Inbox $14.74, In decks $0.00; the places add up to Master', () => {
    const places = computePlaces(
      base({
        collection: {
          schemaVersion: 1,
          updatedAt: '',
          catalogVersion: 'test',
          cards: {
            [ION]: { quantity: 4, byPrinting: { 'OGN-012': 3, 'OGN-012a': 1 }, marks: { 'OGN-012': { f: 1 } } },
            [RUSH]: { quantity: 2, byPrinting: { 'OGN-030': 2 }, marks: { 'OGN-030': { fp: 1 } } },
          },
        },
        folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 2 } } }),
      }),
    );
    expect(totals(places)).toEqual({ master: '$15.54', inbox: '$14.74', decks: '$0.00', binder: '$0.80' });
  });

  it('PRICE-065 / PRICE-070 / AC 34: Master $3.00, Card Inbox $1.10, In decks $1.50, Main binder $0.40', () => {
    const deck: UserDeck = { ...ionDeck(JINX, 'Jinx Aggro', 2, { [ION]: { 'OGN-012': 2 } }), copyMarks: { [ION]: { 'OGN-012': { f: 1 } } } };
    const places = computePlaces(
      base({
        collection: { schemaVersion: 1, updatedAt: '', catalogVersion: 'test', cards: { [ION]: { quantity: 4, byPrinting: { 'OGN-012': 4 }, marks: { 'OGN-012': { f: 2 } } } } },
        folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 1 } } }),
        decks: [deck],
      }),
    );
    expect(totals(places)).toEqual({ master: '$3.00', inbox: '$1.10', decks: '$1.50', binder: '$0.40' });
  });

  it('PRICE-071 / SPEC-021 AC 46: copies of a card the catalog lacks add nothing to a place\'s no-price part; its amount, and a deck\'s total, stay as they are', () => {
    const cards = {
      token: { quantity: 2, byPrinting: { 'UNL-T01': 2 } },
      gone: { quantity: 8, byPrinting: { 'XXX-001': 5, 'OGN-030': 1 }, marks: { 'XXX-001': { f: 1 } } },
    } as StoredCollection['cards'];
    const collection: StoredCollection = { schemaVersion: 1, updatedAt: '', catalogVersion: 'test', cards };
    const places = computePlaces(base({ collection, folders: ionFolders({ [MAIN_BINDER]: { token: { 'UNL-T01': 2 }, gone: { 'XXX-001': 4 } } }) }));
    const known = (k: string) => k !== 'gone';
    const own = (_: string, ck: string) => ck;
    const at = (place: Parameters<typeof placeTotal>[2]) => placeTotal(DOC, places, place, def, own, known);
    expect(at({ kind: 'folder', folderId: MAIN_BINDER })).toEqual({ cents: 0, noPrice: 2 }); // 2 known, 4 unknown
    expect(at({ kind: 'none' })).toEqual({ cents: 557, noPrice: 0 }); // only unknown ones, one of them with a price
    expect(at({ kind: 'master' })).toEqual({ cents: 557, noPrice: 2 });
    expect(collectionTotal(DOC, cards, def, own, known)).toEqual({ cents: 557, noPrice: 2 });
    const deck = deckTotals(DOC, { gone: { need: 1, held: 0, missing: 1, heldByCopyKey: {} } }, def);
    expect(deckChipName('deck', deck.deck)).toBe('Deck total: $0.00, 1 copy with no price info. Show collected total');
  });
});

describe('SPEC-021 PRICE-066, PRICE-090, PRICE-100, PRICE-101', () => {
  it('PRICE-066 / AC 17: Wishlist total $23.08 for Ion Arc want 2 and Lightning Rush want 4; empty is $0.00', () => {
    expect(usd(wishlistTotal(DOC, [{ printingId: 'OGN-012', want: 2 }, { printingId: 'OGN-030', want: 4 }]))).toBe('$23.08');
    expect(usd(wishlistTotal(DOC, []))).toBe('$0.00');
  });

  it('PRICE-090 / AC 21, AC 33: "Prices from TCGplayer, updated Dec 14, 2026" and TCGplayer\'s notice word for word', () => {
    expect(attributionLine('2026-12-14T20:06:31+0000')).toBe('Prices from TCGplayer, updated Dec 14, 2026');
    expect(TCGPLAYER_NOTICE).toBe('This product uses TCGplayer data but is not endorsed or certified by TCGplayer.');
  });

  it('PRICE-100 / AC 22: enabled false turns every price off', () => {
    expect(docAllowsPrices(readPriceDoc(DOC))).toBe(true);
    expect(docAllowsPrices(readPriceDoc({ ...DOC, enabled: false }))).toBe(false);
  });

  it('PRICE-101 / AC 22: no document, another schemaVersion or a malformed one is treated as missing', () => {
    expect(readPriceDoc(null)).toBeNull();
    expect(readPriceDoc({ ...DOC, schemaVersion: 2 })).toBeNull();
    expect(readPriceDoc({ ...DOC, p: [] })).toBeNull();
    expect(readPriceDoc({ ...DOC, buildAt: 5 })).toBeNull();
    expect(readPriceDoc('x')).toBeNull();
    // a bad entry is left out, a non-numeric price is absent
    const d = readPriceDoc({ ...DOC, p: { A: { id: 'x' }, B: { id: 2, n: 'free', f: 1 } } });
    expect(d?.p).toEqual({ B: { id: 2, f: 1 } });
  });
});
