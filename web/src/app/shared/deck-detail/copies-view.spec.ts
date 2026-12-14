import { computePlaces } from '../../core/copies';
import type { PlacesInput } from '../../core/copies/types';
import { deckCardCopies, fillableCopies } from './copies-view';
import { freeHintText } from '../deck/deck-list';
import { freeCopies, ownershipText } from '../deck-editor/editor-draft';
import { computeCopiesPool } from '../../core/decks/copies-pool';
import { canLock } from '../../core/decks/shared-pool';
import { cantLockDeckNotice } from '../deck/deck-locks';
import { deleteCopiesLine } from './deck-dialogs';
import {
  ION,
  ION_CATALOG,
  JINX,
  KENNEN,
  MAIN_BINDER,
  SHOWCASE,
  ac3,
  ionDeck,
  ionFolders,
  ionOwnershipCard,
  lockedDecks,
} from './copies-fixtures';

function view(input: PlacesInput, deckId = KENNEN, opts: { canMove?: boolean; foldersUnreadable?: boolean } = {}) {
  return deckCardCopies({
    places: computePlaces(input),
    deckId,
    card: ionOwnershipCard(),
    folders: input.folders.folders,
    tags: input.tags,
    canMove: opts.canMove ?? true,
    foldersUnreadable: opts.foldersUnreadable ?? false,
  })!;
}

describe('H-722 Deck detail copies (SPEC-005 section P, SPEC-015 COPY-077…081)', () => {
  it('SPEC-005 AC 60 / OWN-142 / COPY-079 (SPEC-015 AC 3), H-1422 K4 / DECK-C6: no "In this deck" line, "1 × OGN-012", short shortfall lines with Move here on both', () => {
    const v = view(ac3());
    expect('heldLine' in v).toBe(false);
    expect(v.keyLines).toEqual(['1 × OGN-012']);
    expect(v.shortfall.map((l) => l.text)).toEqual(['1 in Showcase (not for decks)', '2 in Jinx Aggro']);
    expect(v.shortfall.map((l) => l.move)).toEqual([
      { kind: 'folder', folderId: SHOWCASE },
      { kind: 'deck', deckId: JINX },
    ]);
    expect(v.shortfall.some((l) => l.fill)).toBe(false); // nothing free
  });

  it('SPEC-005 AC 61 / SPEC-015 AC 15 / OWN-126 / COPY-078: "3 owned but not available", "Jinx Aggro" with "Holds 2", "Showcase" with "1 copy" and "Not used for decks"', () => {
    const na = view(ac3()).notAvailable!;
    expect(na.heading).toBe('3 owned but not available');
    expect(na.rows.map((r) => [r.name, r.attr, r.note ?? null])).toEqual([
      ['Jinx Aggro', 'Holds 2', null],
      ['Showcase', '1 copy', 'Not used for decks'],
    ]);
    expect(na.rows[0]).toMatchObject({ deckId: JINX, locked: false });
    expect(na.rows[1].deckId).toBeNull();
    expect(na.excluded).toBeNull();
  });

  it('SPEC-005 AC 63 / OWN-144 / SPEC-015 AC 4, H-1422 DECK-C9: a locked deck\'s row carries the lock; it has no shortfall line (no Move here, listed once)', () => {
    const input = ac3({ locks: lockedDecks(JINX) });
    const v = view(input);
    expect(v.notAvailable!.rows[0]).toMatchObject({ name: 'Jinx Aggro', attr: 'Holds 2', locked: true });
    expect(v.shortfall.some((l) => l.text.includes('Jinx Aggro'))).toBe(false);
    expect(v.shortfall.some((l) => l.move?.kind === 'deck')).toBe(false);
  });

  it('SPEC-005 AC 59 / OWN-140 / COPY-079: a 4th copy in Card Inbox does not change held until it is moved in; it shows as free', () => {
    const input = ac3({ collection: { ...ac3().collection, cards: { [ION]: { quantity: 5, byPrinting: { 'OGN-012': 4, 'OGN-012a': 1 } } as never } } });
    const places = computePlaces(input);
    expect(places.byDeck[KENNEN].cards[ION]).toMatchObject({ held: 1, need: 2, missing: 1 });
    const v = view(input);
    expect(v.shortfall[0]).toMatchObject({ text: '1 free copy', fill: true });
  });

  it('SPEC-005 AC 62 / OWN-143 / COPY-080: Fill with free copies shows only when an unlocked deck misses a card that has free copies', () => {
    const extra = ac3({ collection: { ...ac3().collection, cards: { [ION]: { quantity: 5, byPrinting: { 'OGN-012': 4, 'OGN-012a': 1 } } as never } } });
    expect(fillableCopies(computePlaces(ac3()), KENNEN)).toBe(0);
    expect(fillableCopies(computePlaces(extra), KENNEN)).toBe(1);
    expect(fillableCopies(computePlaces(extra), JINX)).toBe(0); // complete
    expect(fillableCopies(computePlaces({ ...extra, locks: lockedDecks(KENNEN) }), KENNEN)).toBe(0); // AC 19: locked
  });

  it('SPEC-005 AC 64 / OWN-146 / COPY-055: after Jinx is deleted (window over) Kennen reads "1 free copy"; the confirmation counts its copies', () => {
    const input = ac3();
    expect(deleteCopiesLine(2)).toBe('Its 2 copies go back to Card Inbox.');
    expect(deleteCopiesLine(1)).toBe('Its 1 copy goes back to Card Inbox.');
    const gone = { ...input, decks: input.decks.filter((d) => d.id !== JINX) };
    const v = view(gone);
    expect(v.shortfall[0]).toMatchObject({ text: '1 free copy', fill: true }); // min(free 2, missing 1)
  });

  it('COPY-041 (c) / COPY-079: a tagged copy in a deck-allowed folder reads "1 tagged Collector" (SPEC-015 AC 5, H-1422 K4)', () => {
    const input = ac3({
      folders: ionFolders({ [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } }, true),
      tags: {
        schemaVersion: 3,
        updatedAt: '',
        tags: [{ id: 't1', label: 'Collector', key: 'collector', colour: null, excludeFromDecks: true, createdAt: '' }],
        assignments: { 'p:OGN-012a': ['t1'] } as never,
      },
    });
    const v = view(input);
    expect(v.shortfall.map((l) => l.text)).toEqual(['1 tagged Collector', '2 in Jinx Aggro']);
    expect(v.shortfall[0].move).toBeUndefined(); // COPY-042: never moved into a deck by hand
  });

  it('OWN-147 / COPY-026: with the folders record unreadable, free counts and folder lines are hidden and nothing offers a move', () => {
    const v = view(ac3(), KENNEN, { canMove: false, foldersUnreadable: true });
    // H-1422 DECK-C9: with no move possible, Jinx is in the "owned but not available" list only.
    expect(v.shortfall.map((l) => l.text)).toEqual([]);
    expect(v.notAvailable!.rows.map((r) => r.name)).toContain('Jinx Aggro');
  });

  it('SPEC-015 AC 14 / COPY-077 / DECK-125: Kennen\'s editor reads "Own 4", "2 in deck", "1 free" (F = held + free)', () => {
    const input = ac3();
    const pool = computeCopiesPool({
      decks: input.decks,
      locks: input.locks,
      folders: input.folders,
      ownership: { collection: input.collection, tags: input.tags, printingCodes: { schemaVersion: 1, updatedAt: '', codes: {} }, catalog: ION_CATALOG },
    });
    // Kennen holds 1, nothing is free; the editor draft has 2 Ion Arc.
    const f = freeCopies(pool, KENNEN, ION, 3);
    expect(f).toBe(1);
    expect(ownershipText(4, 2, f)).toEqual(['Own 4', '2 in deck', '1 free']);
    // A new deck (holds 0) with another deck holding all copies: "0 free".
    expect(freeCopies(pool, 'new', ION, 3)).toBe(0);
  });

  it('SPEC-015 AC 20 / COPY-052, H-1422 DECK-C5: Kennen holding 1 of 2 can\'t be locked: "Can\'t lock. Missing 1 copy."', () => {
    const input = ac3();
    const pool = computeCopiesPool({
      decks: input.decks,
      locks: input.locks,
      folders: input.folders,
      ownership: { collection: input.collection, tags: input.tags, printingCodes: { schemaVersion: 1, updatedAt: '', codes: {} }, catalog: ION_CATALOG },
    });
    const kennen = input.decks.find((d) => d.id === KENNEN)!;
    const check = canLock(pool, kennen, false, false);
    expect(check.ok).toBe(false);
    expect(cantLockDeckNotice(1)).toBe("Can't lock. Missing 1 copy.");
    expect(cantLockDeckNotice(11)).toBe("Can't lock. Missing 11 copies.");
    expect(canLock(pool, input.decks.find((d) => d.id === JINX)!, false, false).ok).toBe(true);
  });

  it('OWN-145 / COPY-081, H-1422 D12: the tile hint text', () => {
    expect(freeHintText(1)).toBe('1 free copy');
    expect(freeHintText(3)).toBe('3 free copies');
  });

  it('COPY-079: unknown deck or card gives no view; Main binder is never a not-for-decks line', () => {
    const input = { ...ac3(), folders: ionFolders({ [MAIN_BINDER]: { [ION]: { 'OGN-012': 1 } }, [SHOWCASE]: { [ION]: { 'OGN-012a': 1 } } }) };
    const v = view({ ...input, decks: [ionDeck(KENNEN, 'Kennen Tempo', 2, { [ION]: { 'OGN-012': 1 } })], collection: { ...input.collection, cards: { [ION]: { quantity: 3, byPrinting: { 'OGN-012': 2, 'OGN-012a': 1 } } as never } } });
    expect(v.shortfall.map((l) => l.text)).toEqual(['1 free copy', '1 in Showcase (not for decks)']);
    expect(deckCardCopies({ places: computePlaces(input), deckId: 'nope', card: ionOwnershipCard(), folders: [], tags: null, canMove: true, foldersUnreadable: false })).toBeNull();
  });
});
