import { spreadMoves, spreadOutsideDecks } from './collection-select';
import type { CopyMove } from '../../core/copies/types';

const NONE = { kind: 'none' } as const;
const folder = (folderId: string) => ({ kind: 'folder', folderId }) as const;
const deck = (deckId: string) => ({ kind: 'deck', deckId }) as const;
const src = (count: number, from: CopyMove['from']): CopyMove => ({ cardKey: 'k', copyKey: 'p', count, from, to: NONE });

describe('RJ 2026-12-10 spreadMoves (Select mode Move to… in every place)', () => {
  it('takes the count from Card Inbox, then folders, then decks, skipping the place the copies go to', () => {
    const sources = [src(1, NONE), src(2, folder('a')), src(3, folder('b')), src(2, deck('d'))];
    const picked: CopyMove[] = [{ cardKey: 'k', copyKey: 'p', count: 6, from: NONE, to: folder('b') }];
    expect(spreadMoves(picked, sources).map((m) => [m.from, m.count, m.to])).toEqual([
      [NONE, 1, folder('b')],
      [folder('a'), 2, folder('b')],
      [deck('d'), 2, folder('b')],
    ]);
  });

  it('takes nothing from deck copies when the free copies cover the count, and ignores other printings', () => {
    const sources = [src(3, NONE), src(2, deck('d')), { ...src(5, NONE), copyKey: 'q' }];
    const picked: CopyMove[] = [{ cardKey: 'k', copyKey: 'p', count: 2, from: NONE, to: folder('a') }];
    expect(spreadMoves(picked, sources)).toEqual([{ cardKey: 'k', copyKey: 'p', count: 2, from: NONE, to: folder('a') }]);
  });
});

describe('COLL-118 (h) (3) / COPY-024 (a) / H-2196: spreadOutsideDecks (Skip cards in decks)', () => {
  const sources = [src(1, NONE), src(2, folder('a')), src(2, deck('d')), src(1, deck('e'))];
  const pick = (count: number, to: CopyMove['to']): CopyMove[] => [{ cardKey: 'k', copyKey: 'p', count, from: NONE, to }];
  const taken = (picked: CopyMove[], from: readonly CopyMove[] = sources) => spreadOutsideDecks(picked, from).map((m) => [m.from, m.count]);

  it('takes from Card Inbox, then folders, never decks; the number stays the limit', () => {
    expect(taken(pick(6, folder('b')))).toEqual([[NONE, 1], [folder('a'), 2]]);
    expect(taken(pick(5, folder('b')))).toEqual([[NONE, 1], [folder('a'), 2]]);
    expect(taken(pick(2, folder('b')))).toEqual([[NONE, 1], [folder('a'), 1]]);
    expect(taken(pick(0, folder('b')))).toEqual([]);
  });

  it('is empty when every copy is in decks or already in the chosen place', () => {
    expect(taken(pick(3, NONE), [src(2, deck('d')), src(1, deck('e'))])).toEqual([]);
    expect(taken(pick(4, folder('a')), [src(2, folder('a')), src(2, deck('d'))])).toEqual([]);
  });
});
