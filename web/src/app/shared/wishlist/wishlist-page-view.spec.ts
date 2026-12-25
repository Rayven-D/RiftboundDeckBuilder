/**
 * H-728 (SPEC-016 WISH-004 (b), WISH-005, WISH-006, WISH-020, WISH-033; Brief H-708 §7 strings): the Wishlist page's
 * pure helpers. Example data of the spec's ACs: Ion Arc OGN-012 (default) and OGN-012a (Showcase); Lightning Rush
 * OGN-030; decks Jinx Aggro and Kennen Tempo.
 */
import type { CardPlaces } from '../../core/copies/types';
import type { CollectionCatalogView, PlayableCard, Printing } from '../../core/decks/types';
import type { WishlistEntryView } from '../../core/wishlist/types';
import { withStandIns } from '../cards/stand-ins';
import { APHELIOS, ENTRIES, FURY, JARVAN, R01, REAL, RUNE, catalogWith, listDoc, riotPrinting } from '../cards/testing/stand-in-fixtures';
import type { Folder, UserDeck, WishlistEntry } from '../storage/records';
import {
  WISHLIST_SORTS,
  WISH_PAGE_TEXT,
  neighbourEntry,
  ownLead,
  ownRows,
  parseWishSort,
  printingChoice,
  printingOptions,
  sortWishlist,
  tileAccessibleName,
  wantLine,
  wishBanLabel,
  wishCountLine,
  wishlistSearchItems,
} from './wishlist-page-view';

const ION = 'ion arc';
const RUSH = 'lightning rush';

function printing(id: string, cardKey: string, setCode = 'OGN', n = id.slice(4)): Printing {
  return {
    printingId: id,
    cardKey,
    setCode,
    collectorNumber: n,
    publicCode: id,
    rarity: null,
    variant: { kind: 'base', label: null, evidence: null },
    art: { thumbnailUrl: null, fullUrl: null, artist: null },
  };
}
function playable(cardKey: string, name: string, printingIds: string[]): PlayableCard {
  return {
    cardKey,
    name,
    type: 'Spell',
    category: 'spell',
    domains: null,
    isChampionUnit: null,
    championTag: null,
    isSignature: null,
    isPreview: null,
    stats: { energy: null, might: null, cost: null, power: null },
    keywords: [],
    tags: [],
    text: '',
    flavorText: null,
    printingIds,
    defaultPrintingId: printingIds[0],
  };
}
const CATALOG: CollectionCatalogView = {
  catalogVersion: 't',
  sets: [{ code: 'OGN', name: 'Origins', setOrder: 0, releaseStatus: null, printingCount: 3 }],
  cards: { [ION]: playable(ION, 'Ion Arc', ['OGN-012', 'OGN-012a']), [RUSH]: playable(RUSH, 'Lightning Rush', ['OGN-030']) },
  printings: { 'OGN-012': printing('OGN-012', ION), 'OGN-012a': printing('OGN-012a', ION), 'OGN-030': printing('OGN-030', RUSH) },
};

function entry(over: Partial<WishlistEntry>): WishlistEntry {
  return {
    id: 'w_000001',
    cardKey: ION,
    printingId: 'OGN-012',
    anyPrinting: true,
    want: 2,
    fromDecks: {},
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...over,
  };
}
function view(e: Partial<WishlistEntry>, over: Partial<WishlistEntryView> = {}): WishlistEntryView {
  const en = entry(e);
  return {
    entry: en,
    cardName: CATALOG.cards[en.cardKey]?.name ?? null,
    printingLabel: en.printingId,
    imageUrl: null,
    deckLinked: false,
    neededFor: [],
    chipText: null,
    owned: 0,
    ownedThisPrinting: en.anyPrinting ? null : 0,
    places: null,
    ban: { status: 'not-banned' },
    ...over,
  };
}

describe('Wishlist page helpers (H-728)', () => {
  it('WISH-004 (b) / AC 3: the count line counts the shown entries: cards and copies, singular and plural', () => {
    expect(wishCountLine([])).toEqual({ text: '0 cards', chip: '0 copies wanted' }); // OWN-170 / WISH-004 v0.x: the copies are a chip
    expect(wishCountLine([view({ want: 1 })])).toEqual({ text: '1 card', chip: '1 copy wanted' });
    expect(
      wishCountLine([
        view({ id: 'w_000001', want: 2 }),
        view({ id: 'w_000002', anyPrinting: false, printingId: 'OGN-012a', want: 1 }),
        view({ id: 'w_000003', cardKey: RUSH, printingId: 'OGN-030', want: 38 }),
      ]),
    ).toEqual({ text: '2 cards', chip: '41 copies wanted' });
  });

  it('WISH-005 / OWN-170: "Want n" (also at 1), the printing label only for a specific entry', () => {
    expect(wantLine(view({ want: 1 }))).toEqual({ want: 'Want 1', printing: null });
    expect(wantLine(view({ want: 2, anyPrinting: false, printingId: 'OGN-012a' }, { printingLabel: 'OGN-012a Showcase' }))).toEqual({ want: 'Want 2', printing: 'OGN-012a Showcase' });
  });

  it('WISH-005 / AC 32 (v0.2.5): the tile line drops the variant word for alt-art and overnumbered; showcase keeps its label; the accessible name keeps the full label', () => {
    const alt = view({ want: 2, anyPrinting: false, printingId: 'OGN-010' }, { printingLabel: 'OGN-010 Alt art', variantKind: 'alt-art' });
    const on = view({ want: 2, anyPrinting: false, printingId: 'OGN-031' }, { printingLabel: 'OGN-031 Overnumbered', variantKind: 'overnumbered' });
    const show = view({ want: 1, anyPrinting: false, printingId: 'OGN-012a' }, { printingLabel: 'OGN-012a Showcase', variantKind: 'showcase' });
    const unknown = view({ want: 1, anyPrinting: false, printingId: 'OGN-012' }, { printingLabel: 'OGN-012', variantKind: 'unknown' });
    expect(wantLine(alt)).toEqual({ want: 'Want 2', printing: 'OGN-010' });
    expect(wantLine(on)).toEqual({ want: 'Want 2', printing: 'OGN-031' });
    const sig = view({ want: 1, anyPrinting: false, printingId: 'OGN-040' }, { printingLabel: 'OGN-040 Signature', variantKind: 'signature' });
    expect(wantLine(sig)).toEqual({ want: 'Want 1', printing: 'OGN-040' }); // RJ 2026-12-09: SIG ribbon, so the word goes
    expect(wantLine(show)).toEqual({ want: 'Want 1', printing: 'OGN-012a Showcase' });
    expect(wantLine(unknown)).toEqual({ want: 'Want 1', printing: 'OGN-012' });
    expect(tileAccessibleName(alt)).toBe('Ion Arc, OGN-010 Alt art, want 2');
    expect(tileAccessibleName(on)).toBe('Ion Arc, OGN-031 Overnumbered, want 2');
  });

  it('WISH-005 / WISH-084: the tile accessible name: printing or any printing, want, needed for, banned (Standard only)', () => {
    expect(tileAccessibleName(view({ want: 2 }))).toBe('Ion Arc, any printing, want 2');
    const one = [{ deckId: 'd1', deckName: 'Jinx Aggro', needs: 2 }];
    const two = [...one, { deckId: 'd2', deckName: 'Kennen Tempo', needs: 2 }];
    expect(
      tileAccessibleName(
        view({ anyPrinting: false, printingId: 'OGN-012a', want: 1 }, { printingLabel: 'OGN-012a Showcase', neededFor: one }),
      ),
    ).toBe('Ion Arc, OGN-012a Showcase, want 1, needed for Jinx Aggro');
    expect(
      tileAccessibleName(view({}, { neededFor: two, ban: { status: 'banned', waveId: 'w', waveName: null, bannedSince: '2026-11-23' } })),
    ).toBe('Ion Arc, any printing, want 2, needed for 2 decks, banned');
    // Ban data not loaded: no "banned".
    expect(tileAccessibleName(view({}, { ban: 'unknown' }))).toBe('Ion Arc, any printing, want 2');
  });

  it('WISH-082 (b): a card no longer in the card data shows the placeholder name', () => {
    expect(tileAccessibleName(view({ cardKey: 'gone card' }, { cardName: null }))).toBe(`${WISH_PAGE_TEXT.gone}, any printing, want 2`);
  });

  it('WISH-006: the four sorts, Recently added first; an unknown `sort` falls back to Recently added', () => {
    expect(WISHLIST_SORTS.map((s) => s.label)).toEqual(['Recently added', 'Name', 'Set & number', 'Deck']);
    expect(parseWishSort('name')).toBe('name');
    expect(parseWishSort('copies')).toBe('recent');
    expect(parseWishSort(null)).toBe('recent');
  });

  it('WISH-006: Recently added (createdAt desc, then id), Name, Set & number (Any before specific), Deck (needing first)', () => {
    const rush = view({ id: 'w_000003', cardKey: RUSH, printingId: 'OGN-030', createdAt: '2026-12-01T09:00:00.000Z' });
    const ionAny = view({ id: 'w_000001', createdAt: '2026-12-01T11:00:00.000Z' }, { neededFor: [{ deckId: 'k', deckName: 'Kennen Tempo', needs: 2 }] });
    const ionShow = view({ id: 'w_000002', anyPrinting: false, printingId: 'OGN-012', createdAt: '2026-12-01T10:00:00.000Z' }, {
      neededFor: [{ deckId: 'j', deckName: 'Jinx Aggro', needs: 2 }],
    });
    const ids = (vs: WishlistEntryView[]) => vs.map((v) => v.entry.id);
    const all = [rush, ionAny, ionShow];
    expect(ids(sortWishlist(all, 'recent', CATALOG))).toEqual(['w_000001', 'w_000002', 'w_000003']);
    expect(ids(sortWishlist(all, 'name', CATALOG))).toEqual(['w_000001', 'w_000002', 'w_000003']);
    // OGN-012 (both Ion Arc entries, Any first), then OGN-030.
    expect(ids(sortWishlist(all, 'set', CATALOG))).toEqual(['w_000001', 'w_000002', 'w_000003']);
    // Jinx Aggro before Kennen Tempo; no deck last.
    expect(ids(sortWishlist(all, 'deck', CATALOG))).toEqual(['w_000002', 'w_000001', 'w_000003']);
  });

  it('WISH-020 / SEARCH-062: one search item per entry, on its printing (an Any entry on the default printing)', () => {
    const items = wishlistSearchItems(
      [view({ id: 'w_000001' }), view({ id: 'w_000002', anyPrinting: false, printingId: 'OGN-012a' }), view({ id: 'w_000009', cardKey: 'gone' }, { cardName: null })],
      CATALOG,
    );
    expect(items.map((i) => [i.id, i.printings.map((p) => p.printingId)])).toEqual([
      ['w_000001', ['OGN-012']],
      ['w_000002', ['OGN-012a']],
    ]);
  });

  it('WISH-006, WISH-020, SPEC-001 CARD-087 (d): an entry whose stored id is now another card’s sorts and is searched by its own printing', () => {
    const own = 'OGN-012a!ion arc';
    const catalog: CollectionCatalogView = {
      ...CATALOG,
      printings: { ...CATALOG.printings, [own]: { ...printing('OGN-012a', ION), printingId: own }, 'OGN-012a': printing('OGN-012a', RUSH, 'OGN', '500') },
    };
    const ion = view({ id: 'w_000002', anyPrinting: false, printingId: 'OGN-012a' });
    const rush = view({ id: 'w_000003', cardKey: RUSH, printingId: 'OGN-030' });
    expect(sortWishlist([rush, ion], 'set', catalog).map((v) => v.entry.id)).toEqual(['w_000002', 'w_000003']);
    expect(wishlistSearchItems([ion], catalog)[0].printings.map((p) => [p.cardKey, p.collectorNumber])).toEqual([[ION, '012a']]);
  });

  it('WISH-032 (e) / WISH-034: previous and next in the shown order, null at the ends', () => {
    const order = ['a', 'b', 'c'];
    expect(neighbourEntry(order, 'b', -1)).toBe('a');
    expect(neighbourEntry(order, 'b', 1)).toBe('c');
    expect(neighbourEntry(order, 'c', 1)).toBeNull();
    expect(neighbourEntry(order, 'x', 1)).toBeNull();
  });

  it('WISH-033 (a) / C33: the ban label: Banned (no date shown), Banned from <month day>, Ban status unknown, none', () => {
    const fmt = (iso: string) => `[${iso}]`;
    expect(wishBanLabel(view({}, { ban: { status: 'banned', waveId: 'w', waveName: null, bannedSince: '2026-11-23' } }), fmt)).toEqual({
      variant: 'banned',
      text: 'Banned',
    });
    expect(wishBanLabel(view({}, { ban: { status: 'banned', waveId: 'w', waveName: null, bannedSince: null } }), fmt)?.text).toBe('Banned');
    expect(
      wishBanLabel(view({}, { ban: { status: 'upcoming', waveId: 'w', waveName: 'x', announced: '2026-11-01', effective: '2026-12-10' } }), fmt)
        ?.text,
    ).toBe('Banned from [2026-12-10]');
    expect(wishBanLabel(view({}, { ban: 'unknown' }), fmt)?.text).toBe('Ban status unknown');
    expect(wishBanLabel(view({}), fmt)).toBeNull();
  });

  it('WISH-033 (f) / AC 15: "You own n", "You own p of this printing" with the "n in all" chip, "You don\'t own any yet"', () => {
    expect(ownLead(view({}, { owned: 0 }))).toEqual({ text: "You don't own any yet", chip: null });
    expect(ownLead(view({}, { owned: 1 }))).toEqual({ text: 'You own 1', chip: null });
    expect(ownLead(view({ anyPrinting: false, printingId: 'OGN-012a' }, { owned: 3, ownedThisPrinting: 1 }))).toEqual({ text: 'You own 1 of this printing', chip: '3 in all' });
  });

  it('WISH-033 (f) / AC 15: place rows Card Inbox, folders, decks, counts summed per place', () => {
    const places: CardPlaces = {
      cardKey: ION,
      owned: 5,
      free: 3,
      excludedFree: 0,
      inFoldersNotForDecks: 0,
      rows: [
        { place: { kind: 'none' }, copyKey: 'OGN-012', count: 1, excluded: false, excludedByTagIds: [] },
        { place: { kind: 'folder', folderId: 'f_Main01' }, copyKey: 'OGN-012', count: 1, excluded: false, excludedByTagIds: [] },
        { place: { kind: 'folder', folderId: 'f_Main01' }, copyKey: 'OGN-012a', count: 1, excluded: false, excludedByTagIds: [] },
        { place: { kind: 'deck', deckId: 'j' }, copyKey: 'OGN-012', count: 2, excluded: false, excludedByTagIds: [] },
      ],
    };
    const folders = [{ id: 'f_Main01', name: 'Main binder' }] as unknown as Folder[];
    const decks = [{ id: 'j', name: 'Jinx Aggro' }] as unknown as UserDeck[];
    expect(ownRows(places, folders, decks).map((r) => [r.name, r.count])).toEqual([
      ['Card Inbox', 1],
      ['Main binder', 2],
      ['Jinx Aggro', 2],
    ]);
    expect(ownRows(null, [], [])).toEqual([]);
  });

  it('WISH-012: the Printing options are Any printing first, then every printing in printingSortKey order', () => {
    expect(printingOptions(view({}), CATALOG, (id) => `${id}!`)).toEqual([
      { value: 'any', label: 'Any printing' },
      { value: 'OGN-012', label: 'OGN-012!' },
      { value: 'OGN-012a', label: 'OGN-012a!' },
    ]);
  });

  describe('H-1774: a specific entry never reads "Any printing"', () => {
    const e = (cardKey: string, printingId: string, printingLabel: string) => view({ cardKey, printingId, anyPrinting: false }, { printingLabel });
    const last = (v: WishlistEntryView, catalog: CollectionCatalogView) => printingOptions(v, catalog, (id) => id).at(-1);
    const values = (v: WishlistEntryView, catalog: CollectionCatalogView) => printingOptions(v, catalog, (id) => id).map((o) => o.value);

    it('WISH-012, CARD-090: a stand-in that is gone is the last option, with its label, and is the one chosen', () => {
      const gone = withStandIns(REAL, listDoc({ s: { [R01]: { ...ENTRIES[R01], gone: true } } })).view;
      const v = e(FURY, R01, 'SFD-R01');
      expect(gone.cards[FURY].printingIds).not.toContain(R01);
      expect(printingChoice(v, gone)).toBe(R01);
      expect(last(v, gone)).toEqual({ value: R01, label: 'SFD-R01' });
      expect(values(view({ cardKey: FURY, printingId: R01, anyPrinting: true }), gone)).not.toContain(R01); // an Any entry adds none
    });

    it('WISH-012, CARD-091: with the list off the Riot printing the entry shows as is chosen, with no second option', () => {
      const off = withStandIns(REAL, listDoc({ enabled: false })).view;
      const v = e(FURY, R01, 'x');
      expect(printingChoice(v, off)).toBe(REAL.cards[FURY].defaultPrintingId);
      expect(values(v, off)).toEqual(['any', ...REAL.cards[FURY].printingIds]);
    });

    it('WISH-012, CARD-088: an id Riot replaced chooses Riot’s printing', () => {
      const riot = withStandIns(catalogWith({ ...riotPrinting('SFD-R01/221', FURY, RUNE), collectorNumber: 'R01' }), listDoc()).view;
      const v = e(FURY, R01, 'x');
      expect(printingChoice(v, riot)).toBe('SFD-R01/221');
      expect(values(v, riot)).not.toContain(R01);
    });

    it('WISH-012, CARD-087 (d): an id Riot gave to another card chooses this card’s own printing', () => {
      const id = 'RAD-179*/167';
      const reused = withStandIns(catalogWith(riotPrinting(id, JARVAN, 'RAD-176/167')), listDoc()).view;
      const v = e(APHELIOS, id, 'x');
      expect(printingChoice(v, reused)).toBe(`${id}!${APHELIOS}`);
      expect(values(v, reused).filter((x) => x.startsWith(id))).toEqual([`${id}!${APHELIOS}`]);
    });

    it('WISH-012, CARD-082: an id found nowhere is an option by its code, never with the part from "!"', () => {
      const v = e(ION, 'OGN-999!ion arc', 'Printing no longer found: OGN-999');
      expect(printingChoice(v, CATALOG)).toBe('OGN-999!ion arc');
      expect(last(v, CATALOG)).toEqual({ value: 'OGN-999!ion arc', label: 'OGN-999' });
    });
  });

  it('Brief H-708 §7: the page strings', () => {
    expect(WISH_PAGE_TEXT.emptyHeading).toBe('Your wishlist is empty');
    // W1 / W3 (H-1423); W2 removed the "Select a card to see its details." hint.
    expect(WISH_PAGE_TEXT.emptyMessage).toBe("Add cards or a deck's missing cards.");
    expect(WISH_PAGE_TEXT.noMatch).toBe('No matches.');
    expect('hint' in WISH_PAGE_TEXT).toBe(false);
    expect(WISH_PAGE_TEXT.remove).toBe('Remove from wishlist');
  });
});
