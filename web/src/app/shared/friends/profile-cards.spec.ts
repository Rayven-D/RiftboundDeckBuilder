/** SPEC-018 FRND-062, FRND-063, FRND-084 (b), (c) (H-1892): the picked cards in the shared `buildFriendView()`. */
import { buildFriendView, readFriendViewInput, readProfileCards, type FriendViewInput } from '@shared/friend-view';

const DECK = '11111111-1111-4111-8111-111111111111';
const GUST = { cardKey: 'gust', printingId: 'OGN-020' };
const ARC = { cardKey: 'ion arc', printingId: 'OGN-012' };
const VEX = { cardKey: 'vex', printingId: 'OGN-040' };
const ZED = { cardKey: 'zed', printingId: 'OGN-050' };

const doc = (cards: unknown) => ({ schemaVersion: 1, updatedAt: 1, syncedAt: 1, cards });

/** Gust, Ion Arc (2 of one printing, 1 of another), Vex, Zed, and Riptide with no printing. */
function input(profile?: unknown, hidden: { cards?: string[]; decks?: string[]; folders?: string[] } = {}): FriendViewInput {
  const map = (ids: string[] = []) => Object.fromEntries(ids.map((id) => [id, { h: true, t: 1 }]));
  return {
    uid: 'uB',
    username: 'Bo',
    collection: {
      cards: {
        gust: { quantity: 1, byPrinting: { 'OGN-020': 1 } },
        'ion arc': { quantity: 3, byPrinting: { 'OGN-012': 2, 'OGN-012a': 1 } },
        vex: { quantity: 1, byPrinting: { 'OGN-040': 1 } },
        zed: { quantity: 1, byPrinting: { 'OGN-050': 1 } },
        riptide: { quantity: 1, byPrinting: {} },
      },
    },
    folders: {
      folders: [{ id: 'f_1', name: 'Binder', icon: 'binder', createdAt: '2026-12-01T00:00:00.000Z' }],
      placements: { f_1: { vex: { 'OGN-040': 1 } } },
    },
    decks: [
      {
        id: DECK,
        name: 'Deck',
        format: 'standard',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        legend: null,
        champion: null,
        main: [],
        sideboard: [],
        runes: [],
        battlefields: [],
        copies: { 'ion arc': { 'OGN-012': 2 } },
      },
    ],
    locks: { locks: [] },
    wishlist: { entries: [] },
    sharing: { hiddenDecks: map(hidden.decks), hiddenFolders: map(hidden.folders), hiddenCards: map(hidden.cards) },
    profile,
  };
}
const view = (...args: Parameters<typeof input>) => buildFriendView(input(...args), '2026-12-25T10:00:00.000Z');

describe('buildFriendView profileCards (FRND-084)', () => {
  it('FRND-084 (b) the picks come in the owner order; two printings of one card may both be picked', () => {
    expect(view(doc([VEX, GUST])).profileCards).toEqual([VEX, GUST]);
    const other = { cardKey: 'ion arc', printingId: 'OGN-012a' };
    expect(view(doc([ARC, other])).profileCards).toEqual([ARC, other]);
  });

  it('FRND-062 / FRND-084 (b), (c) no document, no picks, another schema or an unreadable one: no profileCards key, not partial, the rest unchanged', () => {
    const without = view();
    expect('profileCards' in without).toBe(false);
    const bad = [null, doc([]), { ...doc([GUST]), schemaVersion: 2 }, { cards: [GUST] }, 'text', 7, [GUST], doc('gust'), doc(null), doc({ 0: GUST })];
    for (const d of bad) expect(view(d), JSON.stringify(d)).toEqual(without);
    expect(without.partial).toBe(false);
  });

  it('FRND-084 (b) a malformed entry is dropped and the good ones stay', () => {
    const bad = [
      null,
      'gust',
      [GUST],
      {},
      { cardKey: 'gust' },
      { printingId: 'OGN-020' },
      { cardKey: '', printingId: 'OGN-020' },
      { cardKey: 'gust', printingId: '' },
      { cardKey: 'gust', printingId: 20 },
      { cardKey: ['gust'], printingId: 'OGN-020' },
      { cardKey: 'x'.repeat(201), printingId: 'OGN-020' },
      { cardKey: 'gust', printingId: 'x'.repeat(41) },
    ];
    for (const b of bad) expect(view(doc([b, VEX])).profileCards, JSON.stringify(b)).toEqual([VEX]);
    expect(readProfileCards(doc(bad))).toEqual([]);
  });

  it('FRND-084 (b) the names of built-in object members are not cards the owner has', () => {
    for (const cardKey of ['constructor', 'toString', '__proto__']) {
      expect(view(doc([{ cardKey, printingId: 'length' }])).profileCards).toBeUndefined();
    }
    expect(view(doc([{ cardKey: 'gust', printingId: 'constructor' }])).profileCards).toBeUndefined();
  });

  it('FRND-084 (b) only the two ids are sent, never another field of the entry', () => {
    expect(JSON.stringify(view(doc([{ ...GUST, note: 'secret' }])))).not.toContain('secret');
  });

  it('AC 45 not owned, a repeat, a u entry and four good ones: the first three that pass', () => {
    const cards = [
      { cardKey: 'teemo', printingId: 'OGN-099' },
      { cardKey: 'gust', printingId: 'OGN-021' },
      GUST,
      { ...GUST },
      { cardKey: 'riptide', printingId: 'u' },
      ARC,
      VEX,
      ZED,
    ];
    expect(view(doc(cards)).profileCards).toEqual([GUST, ARC, VEX]);
  });

  it('FRND-063 / AC 45 a picked card that is hidden is nowhere in the response, and nothing says one was dropped', () => {
    const v = view(doc([GUST, ARC, VEX]), { cards: ['gust'] });
    expect(v.profileCards).toEqual([ARC, VEX]);
    expect(JSON.stringify(v)).not.toMatch(/gust|OGN-020/i);
    expect(v).toEqual(view(doc([ARC, VEX]), { cards: ['gust'] }));
  });

  it('AC 45 a pick whose every copy is in a hidden deck or folder is dropped; another copy elsewhere keeps it', () => {
    expect(view(doc([GUST, ARC, VEX]), { decks: [DECK] }).profileCards).toEqual([GUST, VEX]);
    expect(view(doc([GUST, ARC, VEX]), { folders: ['f_1'] }).profileCards).toEqual([GUST, ARC]);
    const spare = input(doc([ARC]), { decks: [DECK] });
    spare.collection.cards['ion arc'] = { quantity: 4, byPrinting: { 'OGN-012': 3, 'OGN-012a': 1 } };
    expect(buildFriendView(spare, '').profileCards).toEqual([ARC]);
  });

  it('FRND-084 (b) every pick dropped: the same response as with no picks', () => {
    expect(view(doc([GUST]), { cards: ['gust'] })).toEqual(view(undefined, { cards: ['gust'] }));
  });

  it('FRND-084 (c) readFriendViewInput passes the document on and never marks the view partial for it', () => {
    const src = { uid: 'uB', username: 'Bo', collection: null, folders: null, locks: null, wishlist: null, sharing: null, decks: [] };
    for (const profile of [undefined, null, doc([GUST]), { schemaVersion: 2 }, 'text']) {
      const r = readFriendViewInput({ ...src, profile });
      expect(r).toMatchObject({ ok: true, partial: false });
      if (r.ok) expect(r.input.profile).toEqual(profile);
    }
  });
});
