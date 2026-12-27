/**
 * SPEC-001 CARD-086 (ACs 24, 37), SPEC-007 COLL-145 (ACs 110, 111), SPEC-016 WISH-086 (AC 35) (H-1810): which pictures
 * carry the stand-in label, on the rendered Collection tile, Wishlist tile and Wishlist details. Invented stand-in list on
 * the committed card data. jsdom has no layout: place, size and overlap are in e2e/stand-in-label-h1810.e2e.ts.
 */
import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { computePlaces } from '../../core/copies/copies';
import type { BanStatus, CollectionCatalogView, OwnershipCard } from '../../core/decks/types';
import type { WishlistEntryView } from '../../core/wishlist/types';
import { computeWishlistView, setPrinting } from '../../core/wishlist/wishlist';
import { CollectionTile } from '../collection/collection-tile';
import { type CollectionTile as TileModel, buildCollectionView, queryTiles } from '../collection/collection-view';
import { DeckCardRow } from '../deck-detail/deck-card-row';
import { DeckCardTile } from '../deck-detail/deck-card-tile';
import { NO_TAGS, ionFolders } from '../deck-detail/copies-fixtures';
import type { CollectionCard, StoredWishlist } from '../storage/records';
import { WishlistDetails } from '../wishlist/wishlist-details';
import { WishlistTile } from '../wishlist/wishlist-tile';
import { STAND_IN_CHIP_TEXT, STAND_IN_LINE_TEXT, STAND_IN_PICTURE_TEXT } from './stand-in-text';
import { withStandIns } from './stand-ins';
import { ENTRIES, FURY, JARVAN, JARVAN_ID, R01, REAL, RUNE, catalogWith, listDoc, riotPrinting } from './testing/stand-in-fixtures';

const T0 = '2026-12-25T10:00:00.000Z';
const B = 'OGN-007b/298';
const LISTED = withStandIns(REAL, listDoc()).view;
const GONE = withStandIns(REAL, listDoc({ s: { [R01]: { ...ENTRIES[R01], gone: true } } })).view;
const OFF = withStandIns(REAL, listDoc({ enabled: false })).view;
const RIOT_HAS_IT = withStandIns(catalogWith(riotPrinting(R01, FURY, RUNE)), listDoc()).view;
const RENUMBERED = withStandIns(REAL, listDoc({ s: { 'SFD-R09': { ...ENTRIES[R01], number: 'R09' } }, was: { [R01]: 'SFD-R09' } })).view;
const RIOT_SIGNED = withStandIns(catalogWith(riotPrinting('RAD-176*/167', JARVAN, 'RAD-176/167')), listDoc()).view;

const collectionOf = (cards: Record<string, CollectionCard>) => ({ schemaVersion: 1 as const, updatedAt: T0, catalogVersion: '', cards });
const viewOf = (catalog: CollectionCatalogView, cards: Record<string, CollectionCard>) =>
  buildCollectionView({
    ownership: { collection: collectionOf(cards), tags: NO_TAGS, printingCodes: { schemaVersion: 1, updatedAt: '', codes: {} }, catalog },
    decks: [],
    locks: [],
    banData: null,
    today: '2026-12-25',
    splitMarks: true,
  });
/** The one tile of `n` copies of a printing. */
const tileOf = (catalog: CollectionCatalogView, cardKey: string, id: string, n = 2): TileModel =>
  viewOf(catalog, { [cardKey]: { quantity: n, byPrinting: { [id]: n } } }).tiles[0];

function render<T>(component: Type<T>, inputs: Record<string, unknown>) {
  const f = TestBed.createComponent(component);
  const set = (more: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(more)) f.componentRef.setInput(k, v);
    f.detectChanges();
  };
  set(inputs);
  const el = f.nativeElement as HTMLElement;
  return {
    f,
    el,
    set,
    chip: () => el.querySelector('app-stand-in-chip'),
    chipText: () => el.querySelector('app-stand-in-chip')?.textContent?.trim() ?? null,
    name: () => el.querySelector('button.tile')!.getAttribute('aria-label')!,
  };
}
const collectionTile = (tile: TileModel, more: Record<string, unknown> = {}) => render(CollectionTile, { tile, band: null, showBand: false, ribbon: true, ...more });

it('CARD-086: the three texts', () => {
  expect([STAND_IN_CHIP_TEXT, STAND_IN_LINE_TEXT, STAND_IN_PICTURE_TEXT]).toEqual([
    'Stand-in',
    'Stand-in picture',
    'Stand-in picture. This printing may look different.',
  ]);
});

describe('Collection tile: the "Stand-in" chip (COLL-145)', () => {
  it('COLL-145, CARD-086 (c) / AC 110: the SFD-R01 tile has the chip, aria-hidden and inside the button; the OGN-007 tile has none; exact names', () => {
    const r01 = collectionTile(tileOf(LISTED, FURY, R01));
    expect(r01.chipText()).toBe('Stand-in');
    expect(r01.chip()!.getAttribute('aria-hidden')).toBe('true');
    expect(r01.el.querySelector('button.tile .frame > app-stand-in-chip')).not.toBeNull();
    expect(r01.el.querySelector('button.tile')!.classList).not.toContain('tile--stand-in');
    expect(r01.name()).toBe('Fury Rune, SFD-R01, stand-in picture, 2 copies');
    const rune = collectionTile(tileOf(LISTED, FURY, RUNE));
    expect(rune.chip()).toBeNull();
    expect(rune.name()).toBe('Fury Rune, OGN-007/298, 2 copies');
  });

  it('COLL-145 / AC 111: a promo stand-in, hidden, with a price: chip, PROMO, ×2, price and hidden mark; the name; the chip and the Select name in Select mode', () => {
    const t = collectionTile(tileOf(LISTED, FURY, B), { hiddenFromFriends: true, price: { cents: 1234, productId: 900035 } });
    expect(t.chipText()).toBe('Stand-in');
    expect(t.el.querySelector('.ribbon')!.textContent!.trim()).toBe('PROMO');
    expect(t.el.querySelector('app-count-badge .badge')!.textContent).toBe('×2');
    expect(t.el.querySelector('app-price-chip')!.textContent).toContain('$12.34');
    expect(t.el.querySelector('.hidden-dot')).not.toBeNull();
    expect(t.name()).toBe('Fury Rune, OGN-007b/298 Promo, stand-in picture, 2 copies, hidden from friends, price $12.34');
    t.set({ selecting: true });
    expect(t.chipText()).toBe('Stand-in');
    expect(t.el.querySelector('.check')).not.toBeNull();
    expect(t.el.querySelector('.hidden-dot')).toBeNull();
    expect(t.name()).toBe('Select Fury Rune, OGN-007b/298 Promo, stand-in picture, price $12.34');
  });

  it('COLL-145, COLL-137 (c): after the mark word; each mark tile has the chip', () => {
    const { tiles } = viewOf(LISTED, { gust: { quantity: 2, byPrinting: { 'T1S-001/005': 2 }, marks: { 'T1S-001/005': { f: 1 } } } });
    const shown = tiles.map((tile) => collectionTile(tile));
    expect(shown.map((t) => t.chipText())).toEqual(['Stand-in', 'Stand-in']);
    expect(shown[1].name()).toBe('Gust, T1S-001/005 T1 Signature Edition, foil, stand-in picture, 1 copy');
  });

  it.each<[string, CollectionCatalogView, string, string, string, boolean]>([
    ['gone (AC 28): stays', GONE, FURY, R01, 'SFD-R01', true],
    ['list off (AC 29): none', OFF, FURY, R01, 'OGN-007/298', false],
    ['no list: a missing-printing entry has none', REAL, FURY, R01, 'Printing no longer found', false],
    ['Riot has SFD-R01 (AC 27): none', RIOT_HAS_IT, FURY, R01, 'SFD-R01', false],
    ['renumbered (AC 31): stays, under the new code', RENUMBERED, FURY, R01, 'SFD-R09', true],
    ['Jarvan IV on its "!" id', LISTED, JARVAN, JARVAN_ID, 'RAD-179*/167', true],
    ['Jarvan IV replaced by Riot’s 176* (CARD-087 (c)): none', RIOT_SIGNED, JARVAN, JARVAN_ID, 'RAD-176*/167', false],
  ])('CARD-086 (a), COLL-145 / AC 37: %s', (_what, catalog, cardKey, id, label, has) => {
    const t = collectionTile(tileOf(catalog, cardKey, id));
    expect(t.chip() !== null).toBe(has);
    expect(t.name()).toContain(`, ${label}`);
    expect(t.name().split(', stand-in picture')).toHaveLength(has ? 2 : 1);
  });

  it('CARD-086 (a), COLL-101 (a) / AC 37: copies with no printing have the dashed frame and no chip', () => {
    const t = collectionTile(viewOf(LISTED, { [FURY]: { quantity: 1, byPrinting: {} } }).tiles[0]);
    expect(t.el.querySelector('button.tile')!.classList).toContain('tile--stand-in');
    expect(t.chip()).toBeNull();
    expect(t.name()).toBe('Fury Rune, Printing not specified, 1 copy');
  });

  it('CARD-086 (a) / AC 37: the picture fails to load: the placeholder shows and the chip stays', () => {
    const t = collectionTile(tileOf(LISTED, FURY, R01));
    t.el.querySelector('img.card-image')!.dispatchEvent(new Event('error'));
    t.f.detectChanges();
    expect(t.el.querySelector('.placeholder')!.textContent).toContain('Fury Rune');
    expect(t.el.querySelector('img')).toBeNull();
    expect(t.chipText()).toBe('Stand-in');
  });

  it('CARD-086 (e) / AC 37: the label is not searched, and changes no order or count', () => {
    const { tiles } = viewOf(LISTED, { [FURY]: { quantity: 5, byPrinting: { [R01]: 2, [RUNE]: 3 } } });
    expect(tiles.map((t) => [t.printingId, t.count, !!t.standInPicture])).toEqual([[RUNE, 3, false], [R01, 2, true]]);
    const plain = tiles.map((t) => ({ ...t, standInPicture: undefined }));
    for (const sort of ['set', 'name', 'copies'] as const)
      expect(queryTiles(tiles, '', sort).map((t) => t.entryId)).toEqual(queryTiles(plain, '', sort).map((t) => t.entryId));
    expect(queryTiles(tiles, 'stand-in', 'set')).toEqual([]);
  });

  it('CARD-086 (a) / AC 37: a deck’s Fury Rune shows a Riot picture, with no chip on the Deck detail tile and row', () => {
    const def = LISTED.printings[LISTED.cards[FURY].defaultPrintingId];
    expect(def.standIn).toBeUndefined();
    const card = {
      cardKey: FURY, zone: 'runes', name: 'Fury Rune', required: 3, allocated: 2, fill: 2 / 3, state: 'partial', label: '2 of 3 available',
      banStatus: { status: 'unknown' }, card: null, imageUrl: def.art.thumbnailUrl, variantKind: def.variant.kind, variantRecordTypes: def.recordTypes,
      flags: [], nameLocked: false,
    } as unknown as OwnershipCard;
    for (const deck of [DeckCardTile, DeckCardRow]) {
      const t = render<unknown>(deck, { card });
      expect(t.el.querySelector('app-card-art')).not.toBeNull();
      expect(t.chip()).toBeNull();
      expect(t.el.textContent).not.toContain('Stand-in');
    }
  });
});

// ---------------------------------------------------------------- Wishlist

const entry = (id: string, printingId: string, want: number, anyPrinting = false) => ({
  id, cardKey: FURY, printingId, anyPrinting, want, fromDecks: {}, createdAt: T0, updatedAt: T0,
});
const WISHLIST: StoredWishlist = { schemaVersion: 1, updatedAt: T0, entries: [entry('w_000001', R01, 2), entry('w_000002', B, 1), entry('w_000003', RUNE, 1, true)] };

function wishViews(catalog: CollectionCatalogView, wishlist = WISHLIST, ban: BanStatus | 'unknown' = 'unknown'): WishlistEntryView[] {
  const places = computePlaces({ collection: collectionOf({}), tags: NO_TAGS, folders: ionFolders({}), decks: [], locks: null, catalog });
  return computeWishlistView({ wishlist, decks: [], places, catalog, banStatus: () => ban }).entries;
}
const wishTile = (view: WishlistEntryView) => render(WishlistTile, { view });
function details(view: WishlistEntryView, catalog: CollectionCatalogView) {
  const t = render(WishlistDetails, { view, catalog });
  return { ...t, note: () => t.el.querySelector('.stand-in-note')?.textContent?.trim() ?? null };
}

describe('Wishlist: the chip and the sentence (WISH-086)', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('WISH-086, CARD-086 (c) / AC 35: chip and exact names of SFD-R01, OGN-007b (with PROMO) and an Any entry', () => {
    const [r01, promo, any] = wishViews(LISTED).map(wishTile);
    expect(r01.chipText()).toBe('Stand-in');
    expect(r01.chip()!.getAttribute('aria-hidden')).toBe('true');
    expect(r01.el.querySelector('button.tile .art > app-stand-in-chip')).not.toBeNull();
    expect(r01.name()).toBe('Fury Rune, SFD-R01, stand-in picture, want 2');
    expect(promo.chipText()).toBe('Stand-in');
    expect(promo.el.querySelector('.ribbon')!.textContent!.trim()).toBe('PROMO');
    expect(promo.name()).toBe('Fury Rune, OGN-007b/298 Promo, stand-in picture, want 1');
    expect(any.chip()).toBeNull();
    expect(any.name()).toBe('Fury Rune, any printing, want 1');
  });

  it('WISH-086, WISH-033 (a), CARD-086 (b) / AC 35: the sentence is directly under the art, above the ban label; an Any entry has none', () => {
    const banned: BanStatus = { status: 'banned', waveId: 'w', waveName: null, bannedSince: '2026-11-23' };
    const [r01, , any] = wishViews(LISTED, WISHLIST, banned);
    const d = details(r01, LISTED);
    expect(d.note()).toBe('Stand-in picture. This printing may look different.');
    expect(Array.from(d.el.querySelector('.art-block')!.children).map((c) => ['art', 'stand-in-note', 'ban'].find((k) => c.classList.contains(k)))).toEqual(['art', 'stand-in-note', 'ban']);
    expect(details(any, LISTED).note()).toBeNull();
  });

  it('WISH-086, WISH-012 / AC 35: both follow the Printing select: gone on OGN-007, back on SFD-R01', () => {
    const at = (w: StoredWishlist) => wishViews(LISTED, w)[0];
    const [tile, d] = [wishTile(at(WISHLIST)), details(at(WISHLIST), LISTED)];
    const pick = (w: StoredWishlist, id: string) => {
      const next = setPrinting(w, 'w_000001', id, LISTED, [], T0).wishlist;
      tile.set({ view: at(next) });
      d.set({ view: at(next) });
      return next;
    };
    const plain = pick(WISHLIST, RUNE);
    expect([tile.chip(), d.note()]).toEqual([null, null]);
    expect(tile.name()).toBe('Fury Rune, OGN-007/298, want 2');
    pick(plain, R01);
    expect([tile.chipText(), d.note()]).toEqual(['Stand-in', STAND_IN_PICTURE_TEXT]);
  });

  it.each<[string, CollectionCatalogView, boolean]>([
    ['gone: both stay', GONE, true],
    ['list off: neither', OFF, false],
    ['no list (missing printing): neither', REAL, false],
    ['Riot has SFD-R01: neither', RIOT_HAS_IT, false],
    ['renumbered to SFD-R09: both', RENUMBERED, true],
  ])('WISH-086, CARD-086 (a) / AC 35, AC 37: %s', (_what, catalog, has) => {
    const [r01] = wishViews(catalog);
    const tile = wishTile(r01);
    expect(tile.chip() !== null).toBe(has);
    expect(tile.name().includes(', stand-in picture')).toBe(has);
    expect(details(r01, catalog).note()).toBe(has ? STAND_IN_PICTURE_TEXT : null);
  });
});
