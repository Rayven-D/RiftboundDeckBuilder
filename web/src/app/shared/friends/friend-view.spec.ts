/**
 * H-860 SPEC-018 section E (FRND-050…059, FRND-064, FRND-070) and SPEC-006 DECK-148: the shared `buildFriendView()` and
 * `readFriendViewInput()` (repo-root `shared/friend-view.ts`, also run by the `getFriendView` callable) and the browser
 * helpers of the friend pages. The emulator tests of the callable are `functions/test/friend-view.test.ts`.
 */
import { buildFriendView, readFriendViewInput, type FriendViewInput, type FriendViewSource } from '@shared/friend-view';
import { computePlaces } from '../../core/copies/copies';
import type { CollectionCatalogView } from '../../core/decks/types';
import { withStandIns } from '../cards/stand-ins';
import { FURY, R01, RUNE, catalogWith, listDoc, riotPrinting } from '../cards/testing/stand-in-fixtures';
import type { StoredCollection } from '../storage/records';
import {
  addedToMyDecksText,
  asOfTime,
  FRIEND_TEXT,
  askQuery,
  deckFromFriend,
  deckListCopiedText,
  friendDeckListText,
  friendViewToStores,
  hiddenCardsText,
  legalityNotShownText,
  offerQuery,
  ownedByYou,
  ownedByYouText,
  sendable,
} from './friend-view';

const JINX = '11111111-1111-4111-8111-111111111111';
const KENNEN = '22222222-2222-4222-8222-222222222222';
const BINDER = 'f_Trade1';
const ASOF = '2026-12-05T14:32:00.000Z';

/**
 * B (`Zoë`): Ion Arc ×3 OGN-012 (1 Card Inbox, 2 held by Jinx Aggro); Gust ×5 (4 in Trade binder, 1 Card Inbox);
 * Hextech Ray ×2 in two printings, held by Jinx Aggro, which lists it ×3; Kennen Tempo locked, holding its Legend.
 */
function input(hidden: { decks?: string[]; folders?: string[]; cards?: string[] } = {}): FriendViewInput {
  const map = (ids: string[] = []) => Object.fromEntries(ids.map((id) => [id, { h: true, t: 1 }]));
  const deck = (id: string, name: string, updatedAt: string, extra: Partial<FriendViewInput['decks'][number]>) => ({
    id,
    name,
    format: 'standard' as const,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt,
    legend: null,
    champion: null,
    main: [],
    sideboard: [],
    runes: [],
    battlefields: [],
    ...extra,
  });
  return {
    uid: 'uB',
    username: 'Zoë',
    collection: {
      cards: {
        'ion arc': { quantity: 3, byPrinting: { 'OGN-012': 3 } },
        gust: { quantity: 5, byPrinting: { 'OGN-020': 5 } },
        'hextech ray': { quantity: 2, byPrinting: { 'OGN-030': 1, 'OGN-030a': 1 } },
        kennen: { quantity: 1, byPrinting: {} },
      },
    },
    folders: { folders: [{ id: BINDER, name: 'Trade binder', icon: 'binder', createdAt: '2026-12-01T00:00:00.000Z' }], placements: { [BINDER]: { gust: { 'OGN-020': 4 } } } },
    decks: [
      deck(KENNEN, 'Kennen Tempo', '2026-12-01T00:00:00.000Z', {
        legend: { cardKey: 'kennen', name: 'Kennen, Heart of the Tempest', qty: 1 },
        main: [
          { cardKey: 'ion arc', name: 'Ion Arc', qty: 3 },
          { cardKey: 'hextech ray', name: 'Hextech Ray', qty: 3 },
          { cardKey: 'gust', name: 'Gust', qty: 2 },
        ],
        copies: { kennen: { u: 1 } },
      }),
      deck(JINX, 'Jinx Aggro', '2026-12-03T00:00:00.000Z', {
        main: [
          { cardKey: 'ion arc', name: 'Ion Arc', qty: 2 },
          { cardKey: 'hextech ray', name: 'Hextech Ray', qty: 3 },
        ],
        copies: { 'ion arc': { 'OGN-012': 2 }, 'hextech ray': { 'OGN-030': 1, 'OGN-030a': 1 } },
      }),
    ],
    locks: { locks: [{ deckId: KENNEN }] },
    wishlist: {
      entries: [
        { id: 'w_hexray', cardKey: 'hextech ray', printingId: 'OGN-030', anyPrinting: true, want: 1, createdAt: '2026-12-01T00:00:00.000Z' },
        { id: 'w_gust01', cardKey: 'gust', printingId: 'OGN-020', anyPrinting: false, want: 2, createdAt: '2026-12-02T00:00:00.000Z' },
      ],
    },
    sharing: { hiddenDecks: map(hidden.decks), hiddenFolders: map(hidden.folders), hiddenCards: map(hidden.cards) },
  };
}

describe('SPEC-018 buildFriendView (H-860)', () => {
  it('FRND-041 / FRND-062 nothing hidden: every visible thing in contract shape, decks in OWN-005 order, wishlist newest first', () => {
    const v = buildFriendView(input(), ASOF);
    expect(v.collection).toEqual({
      'ion arc': { 'OGN-012': 3 },
      gust: { 'OGN-020': 5 },
      'hextech ray': { 'OGN-030': 1, 'OGN-030a': 1 },
      kennen: { u: 1 },
    });
    expect(v.folders).toEqual([{ id: BINDER, name: 'Trade binder', icon: 'binder', placements: { gust: { 'OGN-020': 4 } } }]);
    expect(v.decks.map((d) => [d.name, d.locked, d.hiddenCount])).toEqual([
      ['Jinx Aggro', false, 0],
      ['Kennen Tempo', true, 0],
    ]);
    expect(v.wishlist.map((e) => e.id)).toEqual(['w_gust01', 'w_hexray']);
    expect(v).toMatchObject({ uid: 'uB', username: 'Zoë', partial: false, asOf: ASOF });
  });

  it('FRND-057 no field outside the contract: no times, no sharing maps, no fromDecks, no useForDecks', () => {
    const json = JSON.stringify(buildFriendView(input({ cards: ['nothing'] }), ASOF));
    for (const s of ['createdAt', 'updatedAt', 'hiddenCards', 'useForDecks', 'fromDecks', '"nothing"']) expect(json).not.toContain(s);
  });

  it('FRND-050 / FRND-052 / AC 9 hidden deck: Ion Arc ×1 (Card Inbox), its held copies gone, the deck nowhere', () => {
    const v = buildFriendView(input({ decks: [JINX] }), ASOF);
    expect(v.collection['ion arc']).toEqual({ 'OGN-012': 1 });
    expect(v.collection['hextech ray']).toBeUndefined();
    expect(v.decks.map((d) => d.id)).toEqual([KENNEN]);
    const json = JSON.stringify(v);
    expect(json).not.toContain(JINX);
    expect(json).not.toContain('Jinx Aggro');
  });

  it('FRND-051 / AC 10 hidden folder: Gust ×1 in Card Inbox, no Trade binder', () => {
    const v = buildFriendView(input({ folders: [BINDER] }), ASOF);
    expect(v.collection['gust']).toEqual({ 'OGN-020': 1 });
    expect(v.folders).toEqual([]);
    expect(JSON.stringify(v)).not.toContain('Trade binder');
  });

  it('FRND-043 / FRND-053 / FRND-055 / AC 11 hidden card: gone everywhere; each deck counts its listed copies', () => {
    const v = buildFriendView(input({ cards: ['hextech ray'] }), ASOF);
    expect(v.collection['hextech ray']).toBeUndefined();
    const jinx = v.decks.find((d) => d.id === JINX)!;
    expect(jinx.main.map((c) => c.cardKey)).toEqual(['ion arc']);
    expect(jinx.copies).toEqual({ 'ion arc': { 'OGN-012': 2 } });
    expect(jinx.hiddenCount).toBe(3);
    expect(v.wishlist.map((e) => e.cardKey)).toEqual(['gust']);
    expect(JSON.stringify(v).toLowerCase()).not.toContain('hextech');
  });

  it('FRND-053 / AC 11 a hidden Legend counts 1; X sums every counted zone', () => {
    const v = buildFriendView(input({ cards: ['kennen', 'gust'] }), ASOF);
    const kennen = v.decks.find((d) => d.id === KENNEN)!;
    expect(kennen.legend).toBeNull();
    expect(kennen.hiddenCount).toBe(3); // Legend ×1 + Gust ×2
  });

  it('FRND-044 / FRND-052 / AC 12 lock state kept on a visible deck; a hidden locked deck is gone with its copies', () => {
    expect(buildFriendView(input(), ASOF).decks.find((d) => d.id === KENNEN)?.locked).toBe(true);
    const v = buildFriendView(input({ decks: [KENNEN] }), ASOF);
    expect(v.decks.map((d) => d.id)).toEqual([JINX]);
    expect(v.collection['kennen']).toBeUndefined();
  });

  it('FRND-050 a broken stored state never shows a negative count', () => {
    const i = input({ decks: [JINX] });
    i.collection.cards['ion arc'] = { quantity: 1, byPrinting: { 'OGN-012': 1 } }; // less than the hidden deck holds
    expect(buildFriendView(i, ASOF).collection['ion arc']).toBeUndefined();
  });

  it('FRND-041 a show tombstone (h: false) hides nothing; no sharing document hides nothing', () => {
    const i = input();
    i.sharing = { hiddenDecks: { [JINX]: { h: false, t: 2 } }, hiddenFolders: {}, hiddenCards: {} };
    expect(buildFriendView(i, ASOF).decks).toHaveLength(2);
    expect(buildFriendView({ ...input(), sharing: null }, ASOF).decks).toHaveLength(2);
  });
});

describe('SPEC-018 readFriendViewInput (FRND-063, FRND-064, H-860)', () => {
  const src = (over: Partial<FriendViewSource> = {}): FriendViewSource => ({
    uid: 'uB',
    username: 'Zoë',
    collection: { schemaVersion: 1, cards: { gust: { q: 2, t: 1, p: { 'OGN-020': 1 } }, gone: { q: 0, t: 1, p: {} } } },
    folders: {
      schemaVersion: 1,
      folders: { [BINDER]: { name: 'Trade binder', icon: 'binder', useForDecks: false, createdAt: 1, updatedAt: 1 }, f_Gone01: { deleted: true, updatedAt: 1 } },
      placements: { [`${BINDER}|gust`]: { c: { 'OGN-020': 1 }, t: 1 }, 'f_Gone01|gust': { c: { u: 1 }, t: 1 } },
    },
    locks: { schemaVersion: 1, locks: { [`d|${KENNEN}`]: { lockedAt: 1, updatedAt: 1 }, [`d|${JINX}`]: { lockedAt: null, updatedAt: 2 } } },
    wishlist: { schemaVersion: 1, entries: { w_gust01: { cardKey: 'gust', printingId: 'OGN-020', anyPrinting: true, want: 2, fromDecks: {}, createdAt: 1, updatedAt: 1 }, w_x: { deleted: true, updatedAt: 1 } } },
    sharing: null,
    decks: [
      { id: KENNEN, data: { schemaVersion: 1, deletedAt: null, name: 'Kennen Tempo', format: 'standard', createdAt: 1, updatedAt: 1, legend: null, champion: null, main: [], sideboard: [], runes: [], battlefields: [] } },
    ],
    ...over,
  });

  it('FRND-063 reads the SPEC-010 cloud shapes: q/p cards, u copies, live folders and placements, v3 locks, live entries', () => {
    const r = readFriendViewInput(src());
    if (!r.ok) throw new Error('expected ok');
    expect(r.partial).toBe(false);
    const v = buildFriendView(r.input, ASOF);
    expect(v.collection).toEqual({ gust: { 'OGN-020': 1, u: 1 } });
    expect(v.folders.map((f) => f.id)).toEqual([BINDER]);
    expect(v.decks).toEqual([expect.objectContaining({ id: KENNEN, locked: true })]);
    expect(v.wishlist.map((e) => e.id)).toEqual(['w_gust01']);
  });

  it('FRND-064 / AC 17 sharing of another schema, or a map that is not a map: the whole read fails (sharing-unreadable)', () => {
    expect(readFriendViewInput(src({ sharing: { schemaVersion: 2 } }))).toEqual({ ok: false, reason: 'sharing-unreadable' });
    expect(readFriendViewInput(src({ sharing: { schemaVersion: 1, hiddenCards: 'x' } }))).toEqual({ ok: false, reason: 'sharing-unreadable' });
  });

  it('FRND-064 fail closed: a sharing entry that is not { h: false } hides its item', () => {
    const r = readFriendViewInput(src({ sharing: { schemaVersion: 1, hiddenDecks: { [KENNEN]: { h: 'yes' } } } }));
    if (!r.ok) throw new Error('expected ok');
    expect(buildFriendView(r.input, ASOF).decks).toEqual([]);
  });

  it('FRND-064 / AC 17 a deck of schemaVersion 2 is left out and the view is partial; a newer collection is empty and partial', () => {
    const r = readFriendViewInput(src({ decks: [{ id: KENNEN, data: { schemaVersion: 2 } }], collection: { schemaVersion: 2 } }));
    if (!r.ok) throw new Error('expected ok');
    expect(r.partial).toBe(true);
    const v = buildFriendView(r.input, ASOF, r.partial);
    expect(v.decks).toEqual([]);
    expect(v.collection).toEqual({});
    expect(v.partial).toBe(true);
  });

  it('FRND-041 missing documents are empty, not partial', () => {
    const r = readFriendViewInput({ uid: 'uB', username: 'Zoë', collection: null, folders: null, locks: null, wishlist: null, sharing: null, decks: [] });
    expect(r).toMatchObject({ ok: true, partial: false });
  });
});

describe('SPEC-018 FRND-050 / FRND-064 hidden decks and folders that can’t be read', () => {
  const meta = { schemaVersion: 1 };
  const deckData = (extra: Record<string, unknown> = {}) => ({
    ...meta, name: 'Secret', format: 'standard', deletedAt: null, legend: null, champion: null, main: [], sideboard: [], runes: [], battlefields: [],
    copies: { 'ion arc': { 'OGN-012': 2 } }, ...extra,
  });
  const foldersData = (folder: unknown, placement: unknown, extra: Record<string, unknown> = {}) => ({
    ...meta, folders: { [BINDER]: folder }, placements: { [`${BINDER}|gust`]: placement }, ...extra,
  });
  const good = { name: 'Trade binder', icon: 'binder', createdAt: 1 };
  /** 3 Ion Arc (2 in the hidden deck) and 5 Gust (4 in the hidden folder). */
  const read = (deck: unknown, folders: unknown, hide = true) => {
    const r = readFriendViewInput({
      uid: 'uB', username: 'Zoë', locks: null, wishlist: null, folders, decks: [{ id: JINX, data: deck }],
      collection: { ...meta, cards: { 'ion arc': { q: 3, p: { 'OGN-012': 3 } }, gust: { q: 5, p: { 'OGN-020': 5 } } } },
      sharing: { ...meta, hiddenDecks: { [JINX]: { h: hide, t: 1 } }, hiddenFolders: { [BINDER]: { h: hide, t: 1 } }, hiddenCards: {} },
    });
    if (!r.ok) throw new Error(r.reason);
    const { collection, partial } = buildFriendView(r.input, ASOF, r.partial);
    return { collection, partial };
  };
  const place = { c: { 'OGN-020': 4 }, t: 1 };
  const rest = { 'ion arc': { 'OGN-012': 1 }, gust: { 'OGN-020': 1 } };

  it('readable: the hidden copies are taken off, not partial', () => {
    expect(read(deckData(), foldersData(good, place))).toEqual({ collection: rest, partial: false });
  });

  it('a deck or folder that is unreadable but tells its copies: the same collection, partial', () => {
    for (const d of [deckData({ schemaVersion: 2 }), deckData({ format: 'new' }), deckData({ main: 'x' })]) expect(read(d, foldersData(good, place))).toEqual({ collection: rest, partial: true });
    for (const f of [{ ...good, icon: 'new' }, { ...good, name: 7 }, 'x']) expect(read(deckData(), foldersData(f, place))).toEqual({ collection: rest, partial: true });
    expect(read(deckData(), foldersData(good, place, { schemaVersion: 2 }))).toEqual({ collection: rest, partial: true });
    expect(read(deckData(), foldersData(good, place, { folders: 'x' }))).toEqual({ collection: rest, partial: true });
  });

  it('a number that can’t be read: only that card is left out', () => {
    for (const row of ['x', null, { 'OGN-012': '2' }, { 'OGN-012': 1.5 }]) {
      expect(read(deckData({ copies: { 'ion arc': row } }), foldersData(good, place))).toEqual({ collection: { gust: rest.gust }, partial: true });
    }
    for (const p of ['x', {}, { c: { 'OGN-020': -4 } }]) expect(read(deckData(), foldersData(good, p))).toEqual({ collection: { 'ion arc': rest['ion arc'] }, partial: true });
  });

  it('nothing can be told: no collection, partial', () => {
    for (const d of [deckData({ copies: 'x' }), deckData({ schemaVersion: 2, copies: undefined })]) expect(read(d, foldersData(good, place))).toEqual({ collection: {}, partial: true });
    expect(read(deckData(), foldersData(good, place, { placements: 'x' }))).toEqual({ collection: {}, partial: true });
  });

  it('the same damage in a deck and folder that aren’t hidden takes nothing out of the collection', () => {
    const all = { 'ion arc': { 'OGN-012': 3 }, gust: { 'OGN-020': 5 } };
    expect(read(deckData({ copies: 'x' }), foldersData(good, place, { placements: 'x' }), false)).toEqual({ collection: all, partial: true });
  });

  it('a deleted hidden folder, a removed placement and an empty hidden deck hold nothing', () => {
    const { copies: _c, ...none } = deckData();
    void _c;
    const all = { 'ion arc': { 'OGN-012': 3 }, gust: { 'OGN-020': 5 } };
    expect(read(none, foldersData({ deleted: true, updatedAt: 1 }, 'x'))).toEqual({ collection: all, partial: false });
    expect(read(none, foldersData(good, { c: {}, t: 1 }))).toEqual({ collection: all, partial: false });
  });
});

describe('SPEC-018 friend pages, browser helpers (H-860)', () => {
  const view = buildFriendView(input({ cards: ['hextech ray'] }), ASOF);
  const catalog = {
    catalogVersion: 'cat-1',
    sets: [],
    printings: {},
    cards: { 'ion arc': { name: 'Ion Arc' }, gust: { name: 'Gust' }, kennen: { name: 'Kennen, Heart of the Tempest' } },
  } as unknown as CollectionCatalogView;

  it('FRND-053 "1 card hidden" / "N cards hidden"; nothing at 0', () => {
    expect(hiddenCardsText(0)).toBeNull();
    expect(hiddenCardsText(1)).toBe('1 card hidden');
    expect(hiddenCardsText(3)).toBe('3 cards hidden');
  });

  it('FRND-059 / AC 21 Copy deck list: the DECK-085 text of the visible cards; notice by hidden count', () => {
    const kennen = view.decks.find((d) => d.id === KENNEN)!;
    expect(friendDeckListText(kennen, catalog)).toBe(['Legend:', '1 Kennen, Heart of the Tempest', '', 'Main Deck:', '3 Ion Arc', '2 Gust'].join('\n'));
    expect(deckListCopiedText(kennen.hiddenCount)).toBe("Deck list copied. 3 hidden cards aren't in it.");
    expect(deckListCopiedText(0)).toBe('Deck list copied.');
    expect(deckListCopiedText(1)).toBe("Deck list copied. 1 hidden card isn't in it.");
  });

  it('FRND-059 / AC 21 a zone whose every card was hidden has no section', () => {
    const v = buildFriendView(input({ cards: ['ion arc', 'hextech ray', 'gust'] }), ASOF);
    expect(friendDeckListText(v.decks.find((d) => d.id === KENNEN)!, catalog)).toBe('Legend:\n1 Kennen, Heart of the Tempest');
  });

  it('DECK-148 / FRND-070 / AC 24 / DECK AC 66 Add to my decks: visible cards, name, source, manual, Created, unlocked, no links', () => {
    const kennen = view.decks.find((d) => d.id === KENNEN)!;
    const d = deckFromFriend(kennen, 'Zoë', 'new-id', ASOF, catalog);
    expect(d).toMatchObject({
      id: 'new-id',
      name: 'Kennen Tempo (from Zoë)',
      format: 'standard',
      notes: '',
      source: { kind: 'user', text: 'Copied from Zoë', url: null },
      sourceFormat: 'manual',
      catalogVersion: 'cat-1',
      createdAt: ASOF,
      updatedAt: ASOF,
      history: { current: { n: 1, kind: 'created', savedAt: ASOF }, older: [] },
    });
    expect(d.legend).toEqual({ cardKey: 'kennen', name: 'Kennen, Heart of the Tempest', qty: 1 });
    expect(d.main).toEqual([
      { cardKey: 'ion arc', name: 'Ion Arc', qty: 3 },
      { cardKey: 'gust', name: 'Gust', qty: 2 },
    ]);
    for (const k of ['duplicatedFrom', 'forkedFrom', 'cardsEditedAt', 'copies', 'importRemovedLines']) expect(d).not.toHaveProperty(k);
    expect(addedToMyDecksText(kennen.hiddenCount)).toBe("Added to your decks. 3 hidden cards weren't copied.");
    expect(addedToMyDecksText(1)).toBe("Added to your decks. 1 hidden card wasn't copied.");
    expect(addedToMyDecksText(0)).toBe('Added to your decks.');
  });

  it('DECK-148 (c) / DECK AC 66 a 78-character name: the first 80 characters of "<name> (from Zoë)"', () => {
    const long = { ...view.decks[0], name: 'x'.repeat(78) };
    expect(deckFromFriend(long, 'Zoë', 'id', ASOF, catalog).name).toBe(`${'x'.repeat(78)} (`);
  });

  it('FRND-056 / AC 14 Owned by you: every copy for Any, that printing for a specific entry; nothing at 0', () => {
    const mine: StoredCollection = {
      schemaVersion: 1,
      updatedAt: '',
      catalogVersion: '',
      cards: { 'ion arc': { quantity: 3, byPrinting: { 'OGN-012': 2, 'OGN-012a': 1 } } },
    };
    expect(ownedByYou({ cardKey: 'ion arc', printingId: 'OGN-012', anyPrinting: true }, mine)).toBe(3);
    expect(ownedByYou({ cardKey: 'ion arc', printingId: 'OGN-012a', anyPrinting: false }, mine)).toBe(1);
    expect(ownedByYou({ cardKey: 'gust', printingId: 'OGN-020', anyPrinting: true }, mine)).toBe(0);
    expect(ownedByYouText(3)).toBe('3 Owned by you');
    expect(ownedByYouText(0)).toBeNull();
  });

  it('FRND-052 / FRND-054 the view as records: held copies, locks and order survive; the friend own completion is what decks hold', () => {
    const st = friendViewToStores(buildFriendView(input(), ASOF));
    expect(st.decks.map((d) => d.name)).toEqual(['Jinx Aggro', 'Kennen Tempo']);
    expect(st.decks[0].updatedAt > st.decks[1].updatedAt).toBe(true);
    expect(st.locks.locks.map((l) => l.deckId)).toEqual([KENNEN]);
    expect(st.collection.cards['hextech ray']).toEqual({ quantity: 2, byPrinting: { 'OGN-030': 1, 'OGN-030a': 1 } });
    expect(st.collection.cards['kennen']).toEqual({ quantity: 1, byPrinting: {} });
    expect(st.folders.copiesMigratedAt).not.toBeNull();
    expect(st.wishlist.entries.every((e) => Object.keys(e.fromDecks).length === 0)).toBe(true);
    const places = computePlaces({ collection: st.collection, tags: { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} }, folders: st.folders, decks: st.decks, locks: st.locks, catalog: null });
    expect(places.byDeck[KENNEN].locked).toBe(true);
    expect(places.noneCounts.copies).toBe(2); // Ion Arc ×1 + Gust ×1
    // Brief §5.2: Ask for this card needs a copy not in a locked deck.
    expect(sendable(places, 'kennen', 'u')).toEqual({ count: 0, first: null, owned: 1 });
    expect(sendable(places, 'ion arc', 'OGN-012')).toMatchObject({ count: 3, first: 'OGN-012' });
  });

  it('SPEC-001 CARD-088, TRADE-004 (b) (H-1811): with the catalog, sendable copies under every id of the wanted printing count; `first` is a stored id, also for a foil copy; no other printing and no unassigned copy', () => {
    const riotId = 'SFD-R01/221';
    const cat = withStandIns(catalogWith({ ...riotPrinting(riotId, FURY, RUNE), collectorNumber: 'R01' }), listDoc()).view;
    const collection: StoredCollection = {
      schemaVersion: 1,
      updatedAt: '',
      catalogVersion: '',
      cards: { [FURY]: { quantity: 5, byPrinting: { [riotId]: 2, [R01]: 1, [RUNE]: 1 }, marks: { [riotId]: { f: 2 } } } },
    };
    const folders = { schemaVersion: 1 as const, updatedAt: '', folders: [], placements: {}, copiesMigratedAt: ASOF };
    const places = computePlaces({ collection, tags: { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} }, folders, decks: [], locks: { schemaVersion: 3, updatedAt: '', locks: [] }, catalog: cat });
    expect(sendable(places, FURY, R01, cat)).toEqual({ count: 3, first: riotId, owned: 3 });
    expect(sendable(places, FURY, RUNE, cat)).toEqual({ count: 1, first: RUNE, owned: 1 });
    expect(sendable(places, FURY, null, cat).count).toBe(5); // an Any entry
    expect(sendable(places, FURY, R01)).toEqual({ count: 1, first: R01, owned: 1 }); // without it: that id only (Ask)
  });

  it('SPEC-019 entry points (brief §7.8): Ask and Offer query parameters', () => {
    expect(askQuery('uB', 'ion arc', 'OGN-012')).toEqual({ with: 'uB', card: 'ion arc', ask: 'OGN-012' });
    expect(offerQuery('uB', 'gust', 'OGN-020', 2)).toEqual({ with: 'uB', card: 'gust', printing: 'OGN-020', count: '2' });
  });
  it('FRND-053 (b) / AC 11 legality line of a deck with hidden cards: X = 3, X = 1, X = 0 keeps the normal line', () => {
    expect(legalityNotShownText(3)).toBe('Legality not shown: 3 cards hidden');
    expect(legalityNotShownText(1)).toBe('Legality not shown: 1 card hidden');
    expect(legalityNotShownText(0)).toBeNull();
  });

  it('H-911 the friend header time has no leading zero: "8:15 PM" in en-US', () => {
    const iso = new Date(2026, 11, 5, 20, 15).toISOString();
    expect(asOfTime(iso, 'en-US')).toBe('8:15 PM');
    expect(FRIEND_TEXT.asOf(asOfTime(iso, 'en-US'))).toContain('8:15 PM');
  });

  it('H-903 / H-904 labels start with the visible text (WCAG 2.5.3)', () => {
    // F10 / F12 (H-1423): the friend's name is no longer repeated; the labels still start with the visible text.
    expect(FRIEND_TEXT.ask).toBe('Ask for this card');
    expect(FRIEND_TEXT.askName('Ion Arc', 'OGN-012')).toBe('Ask for this card, Ion Arc (OGN-012)');
    expect(FRIEND_TEXT.askName('Ion Arc', 'OGN-012').startsWith(FRIEND_TEXT.ask)).toBe(true);
    expect(FRIEND_TEXT.offer('Gust')).toBe('Trade: offer Gust');
  });
});
