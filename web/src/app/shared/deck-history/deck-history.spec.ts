/**
 * SPEC-006 section Q (DECK-130…144) and the SPEC-010 SYNC-018 / SYNC-047 history fields, pure functions (H-712).
 * ACs: SPEC-006 52, 53, 55, 57, 59; SPEC-005 53 (the list part); SPEC-010 94 (one write carries the history).
 */
import { makeDeck } from '../../core/decks/engine-fixtures';
import type { TournamentDeckSource, UserDeck } from '../../core/decks';
import { duplicateDeck } from '../deck-detail/detail-view';
import { savedRecord } from '../deck-editor/editor-draft';
import type { DeckCard } from '../storage/records';
import { deckFromDoc, deckToDoc } from '../sync/merge';
import { validDeck } from '../sync/validate';
import {
  HISTORY_TEXT,
  HISTORY_WINDOW,
  addedCopiesOf,
  changeLines,
  deltaBetween,
  effectiveHistory,
  forkName,
  forkedDeck,
  initialHistory,
  keptVersions,
  listVersions,
  restoredRecord,
  shownLines,
  versionLabel,
  versionZones,
  withNewVersion,
} from './deck-history';
import { validForkedFrom, validHistory } from './history-shape';

const ID = '0b7c0000-0000-4000-8000-0000000000a1';
const FORK = '0b7c0000-0000-4000-8000-0000000000a2';
const T = (i: number) => `2026-11-29T10:${String(i).padStart(2, '0')}:00.000Z`;
const c = (name: string, qty: number): DeckCard => ({ cardKey: name.toLowerCase(), name, qty });

const TOURNAMENT: TournamentDeckSource = {
  kind: 'tournament',
  eventId: '2026-11-rc-europe',
  eventName: 'Riftbound Regional Championship: Europe',
  eventStartDate: '2026-11-06',
  eventEndDate: '2026-11-08',
  region: 'eu',
  decklistId: '2026-11-rc-europe-1',
  publishedRank: 1,
  placingLabel: '1st',
  pilot: 'ASC Evansrhim',
  sourceUrl: 'https://example.test/decklist/1',
  addedAt: '2026-11-24T10:00:00.000Z',
};

/** An imported deck (version 1 "Imported"). */
function imported(over: Partial<UserDeck> = {}): UserDeck {
  return {
    ...makeDeck(ID, 'Storm test', { legend: [['Kennen, Heart of the Tempest', 1]], main: [['Lightning Rush', 3], ['Gust', 3]] }),
    history: initialHistory('imported', T(0)),
    ...over,
  };
}

/** Saves `edit(draft)` through the editor's Save record (DECK-119). */
function save(deck: UserDeck, edit: (d: UserDeck) => void, i: number): UserDeck {
  const draft = structuredClone(deck);
  edit(draft);
  return savedRecord(deck, draft, { id: deck.id, now: T(i), catalogVersion: deck.catalogVersion, name: deck.name });
}

const setMain = (name: string, qty: number) => (d: UserDeck) => {
  const k = name.toLowerCase();
  const i = d.main.findIndex((e) => e.cardKey === k);
  if (qty === 0) d.main = d.main.filter((e) => e.cardKey !== k);
  else if (i >= 0) d.main[i] = { ...d.main[i], qty };
  else d.main.push(c(name, qty));
};

describe('deck history (SPEC-006 section Q, H-712)', () => {
  it('DECK-130 DECK-134 DECK-136 AC 52 a card Save is version 2 with its change lines; no change, a rename or a format change adds none', () => {
    const v1 = imported();
    expect(listVersions(v1).map((r) => [r.n, r.label])).toEqual([[1, 'Imported']]);
    const v2 = save(
      v1,
      (d) => {
        d.main.push(c('Ion Arc', 2));
        d.main[0] = { ...d.main[0], qty: 2 }; // Lightning Rush 3 → 2
        d.main[1] = { ...d.main[1], qty: 2 }; // Gust 3 → 2 in Main Deck …
        d.sideboard.push(c('Gust', 1)); // … and 0 → 1 in Sideboard: one Moved line
      },
      1,
    );
    expect(v2.history!.current).toEqual({ n: 2, savedAt: T(1), kind: 'edit' });
    expect(v2.history!.older.length).toBe(1);
    const rows = listVersions(v2);
    expect(rows.map((r) => r.n)).toEqual([2, 1]);
    expect(rows[0].current).toBe(true);
    expect([...rows[0].lines].sort()).toEqual(
      ['Added 2 Ion Arc to Main Deck', 'Lightning Rush: 3 → 2 in Main Deck', 'Moved 1 Gust from Main Deck to Sideboard'].sort(),
    );
    expect(rows[1].lines).toEqual([]);
    // a Save with no card change records nothing
    const same = save(v2, () => undefined, 2);
    expect(same.history).toEqual(v2.history);
    // a format change is a change but no version (DECK-134)
    const fmt = save(v2, (d) => (d.format = '2v2'), 3);
    expect(fmt.format).toBe('2v2');
    expect(fmt.history).toEqual(v2.history);
    // a rename or a description change (DECK-081) keeps the history as it is
    const renamed: UserDeck = { ...v2, name: 'Renamed', notes: 'New notes', updatedAt: T(4) };
    expect(keptVersions(renamed)).toEqual([2, 1]);
  });

  it('DECK-130 change lines: added, removed, quantity change and moved (same amount down in one zone, up in another)', () => {
    expect(
      changeLines([
        { cardKey: 'ion arc', zone: 'main', oldQty: 0, newQty: 2, name: 'Ion Arc' },
        { cardKey: 'gust', zone: 'sideboard', oldQty: 2, newQty: 0, name: 'Gust' },
        { cardKey: 'lightning rush', zone: 'main', oldQty: 2, newQty: 3, name: 'Lightning Rush' },
      ]),
    ).toEqual(['Added 2 Ion Arc to Main Deck', 'Removed Gust from Sideboard', 'Lightning Rush: 2 → 3 in Main Deck']);
    // different amounts are not a move
    expect(
      changeLines([
        { cardKey: 'gust', zone: 'main', oldQty: 3, newQty: 1, name: 'Gust' },
        { cardKey: 'gust', zone: 'sideboard', oldQty: 0, newQty: 1, name: 'Gust' },
      ]),
    ).toEqual(['Gust: 3 → 1 in Main Deck', 'Added 1 Gust to Sideboard']);
  });

  it('DECK-131 the first 3 change lines, then "and n more"', () => {
    const lines = ['a', 'b', 'c', 'd', 'e'];
    expect(shownLines(lines, false)).toEqual({ lines: ['a', 'b', 'c'], more: 2 });
    expect(shownLines(lines, true)).toEqual({ lines, more: 0 });
    expect(shownLines(['a', 'b', 'c'], false)).toEqual({ lines: ['a', 'b', 'c'], more: 0 });
  });

  it('DECK-132 DECK-133 DECK-134 AC 53 restoring version 1 of 3 adds version 4 "Restored version 1"; version 3 can still be restored', () => {
    const v1 = imported({ notes: 'My notes' });
    const v2 = save(v1, setMain('Ion Arc', 2), 1);
    const v3 = save(v2, setMain('Gust', 0), 2);
    const r = restoredRecord(v3, 1, { now: T(3), catalogVersion: '0.4+new' });
    if (r === null || r === 'same') throw new Error('restore failed');
    expect(r.main).toEqual(v1.main);
    expect(r.legend).toEqual(v1.legend);
    expect(r.history!.current).toEqual({ n: 4, savedAt: T(3), kind: 'restore', restoredFrom: 1 });
    expect(listVersions(r)[0].label).toBe('Restored version 1');
    expect(r.name).toBe('Storm test');
    expect(r.notes).toBe('My notes');
    expect(r.format).toBe(v3.format);
    expect(r.updatedAt).toBe(T(3));
    expect(r.cardsEditedAt).toBe(T(3));
    expect(r.catalogVersion).toBe('0.4+new');
    expect(keptVersions(r)).toEqual([4, 3, 2, 1]);
    // version 3 is still there and restorable
    expect(versionZones(r, 3)!.main).toEqual(v3.main);
    const back = restoredRecord(r, 3, { now: T(4) });
    if (back === null || back === 'same') throw new Error('restore failed');
    expect(back.main).toEqual(v3.main);
    expect(back.history!.current.n).toBe(5);
    // restoring a version whose cards equal the current ones writes nothing
    expect(restoredRecord(r, 1, { now: T(5) })).toBe('same');
  });

  it('H-1422 E19 / E19b / E20 / Decks finding 7: the short history strings', () => {
    expect([HISTORY_TEXT.oldestKept, HISTORY_TEXT.restore, HISTORY_TEXT.fork, HISTORY_TEXT.restored, HISTORY_TEXT.forked]).toEqual([
      'Oldest',
      'Restore',
      'New deck from this',
      'Restored.',
      'Deck created.',
    ]);
    expect(HISTORY_TEXT.viewLabel(3)).toBe('View version 3');
    expect('restoreBody' in HISTORY_TEXT).toBe(false);
    expect('noLines' in HISTORY_TEXT).toBe(false);
  });

  it('DECK-137 AC 55 window of 15: saving version 16 drops version 1 and marks version 2 "Oldest kept version"; 14 deltas, no full copy', () => {
    let d = imported();
    for (let i = 1; i <= 14; i++) d = save(d, setMain('Lightning Rush', i % 2 === 0 ? 3 : 2), i);
    expect(keptVersions(d)).toEqual(Array.from({ length: 15 }, (_, i) => 15 - i));
    expect(listVersions(d).at(-1)).toMatchObject({ n: 1, label: 'Imported', oldestKept: false });
    d = save(d, setMain('Ion Arc', 1), 15);
    expect(keptVersions(d)).toEqual(Array.from({ length: 15 }, (_, i) => 16 - i));
    expect(d.history!.older.length).toBe(HISTORY_WINDOW - 1);
    const oldest = listVersions(d).at(-1)!;
    expect(oldest).toMatchObject({ n: 2, oldestKept: true, lines: [] });
    // only deltas: no older entry holds a full card list
    for (const o of d.history!.older) {
      expect(Object.keys(o).sort()).toEqual(['meta', 'toNext']);
      expect(o.toNext.length).toBeLessThanOrEqual(2);
    }
    expect(versionZones(d, 1)).toBeNull();
  });

  it('DECK-137 (b) AC 55 the delta between version 4 (Lightning Rush ×3) and 5 (×2) and viewing version 4 rebuilt from the current deck', () => {
    let d = imported(); // v1: Lightning Rush 3
    d = save(d, setMain('Ion Arc', 1), 1); // v2
    d = save(d, setMain('Gust', 2), 2); // v3
    d = save(d, setMain('Ion Arc', 2), 3); // v4: Lightning Rush still 3
    d = save(d, setMain('Lightning Rush', 2), 4); // v5
    d = save(d, setMain('Gust', 1), 5); // v6
    const between4and5 = d.history!.older.find((o) => o.meta.n === 4)!.toNext;
    expect(between4and5).toEqual([{ cardKey: 'lightning rush', zone: 'main', oldQty: 3, newQty: 2, name: 'Lightning Rush' }]);
    const v4 = versionZones(d, 4)!;
    expect(v4.main.find((e) => e.cardKey === 'lightning rush')!.qty).toBe(3);
    expect(v4.main.find((e) => e.cardKey === 'gust')!.qty).toBe(2);
    expect(versionZones(d, 1)!.main).toEqual(imported().main);
  });

  it('DECK-137 (b) a re-added entry goes to the end of its zone; a Legend that changed card rebuilds both ways', () => {
    let d = imported();
    d = save(
      d,
      (x) => {
        x.main = x.main.filter((e) => e.cardKey !== 'lightning rush');
        x.legend = c('Ahri, Nine-Tailed Fox', 1);
      },
      1,
    );
    const v1 = versionZones(d, 1)!;
    expect(v1.legend!.cardKey).toBe('kennen heart of the tempest');
    expect(v1.main.map((e) => e.cardKey)).toEqual(['gust', 'lightning rush']);
    expect(versionZones(d, 2)!.legend!.cardKey).toBe('ahri, nine-tailed fox');
  });

  it('DECK-144 a damaged history (a delta that does not fit the cards) cannot be rebuilt, restored or forked', () => {
    let d = imported();
    d = save(d, setMain('Ion Arc', 2), 1);
    const damaged: UserDeck = { ...d, main: d.main.filter((e) => e.cardKey !== 'ion arc') };
    expect(versionZones(damaged, 1)).toBeNull();
    expect(restoredRecord(damaged, 1, { now: T(2) })).toBeNull();
    expect(forkedDeck(damaged, 1, { id: FORK, now: T(2) })).toBeNull();
    expect(forkedDeck(d, 9, { id: FORK, now: T(2) })).toBeNull();
  });

  it('DECK-136 version 1 labels: Imported, Added from, Created, Duplicated from, Before version history, Forked from', () => {
    const d = imported();
    expect(versionLabel({ n: 1, savedAt: T(0), kind: 'imported' }, d)).toBe('Imported');
    expect(versionLabel({ n: 1, savedAt: T(0), kind: 'added' }, { ...d, source: TOURNAMENT })).toBe(
      'Added from Riftbound Regional Championship: Europe',
    );
    expect(versionLabel({ n: 1, savedAt: T(0), kind: 'created' }, d)).toBe('Created');
    expect(versionLabel({ n: 1, savedAt: T(0), kind: 'duplicated', fromName: 'Storm test' }, d)).toBe('Duplicated from Storm test');
    expect(versionLabel({ n: 1, savedAt: T(0), kind: 'baseline' }, d)).toBeNull(); // H-1422 DECK-C16: no label
    expect(versionLabel({ n: 1, savedAt: T(0), kind: 'forked', fromName: 'Storm test' }, { ...d, forkedFrom: { deckId: ID, version: 2 } })).toBe(
      'Forked from Storm test, version 2',
    );
    expect(versionLabel({ n: 5, savedAt: T(0), kind: 'edit' }, d)).toBeNull();
  });

  it('DECK-136 a deck saved before version history: its first card Save records version 1 "Before version history" and version 2', () => {
    const old = makeDeck(ID, 'Old deck', { main: [['Gust', 2]] });
    expect(listVersions(old).map((r) => [r.n, r.label, r.current])).toEqual([[1, null, true]]); // H-1422 DECK-C16
    expect(effectiveHistory(old).current.savedAt).toBe(old.updatedAt);
    const saved = save(old, setMain('Gust', 3), 1);
    expect(listVersions(saved).map((r) => [r.n, r.label])).toEqual([
      [2, null],
      [1, null],
    ]);
    expect(listVersions(saved)[0].lines).toEqual(['Gust: 2 → 3 in Main Deck']);
  });

  it('DECK-136 DECK-124 a New deck starts at version 1 "Created"; DECK-138 a Duplicate starts its own history and is no fork', () => {
    const draft = { ...imported(), id: '', history: undefined };
    const created = savedRecord(null, draft, { id: FORK, now: T(1), catalogVersion: 'x', name: 'New deck' });
    expect(created.history).toEqual({ current: { n: 1, savedAt: T(1), kind: 'created' }, older: [] });
    let d = imported();
    d = save(d, setMain('Ion Arc', 2), 1);
    const forked = forkedDeck(d, 1, { id: FORK, now: T(2) })!;
    const dup = duplicateDeck(forked, '0b7c0000-0000-4000-8000-0000000000a3', T(3));
    expect(dup.history).toEqual({ current: { n: 1, savedAt: T(3), kind: 'duplicated', fromName: forked.name }, older: [] });
    expect(dup.duplicatedFrom).toBe(FORK);
    expect('forkedFrom' in dup).toBe(false);
  });

  it('DECK-140 DECK-141 DECK-143 AC 57 new deck from version 2 of "Storm test" (at version 4); the original is unchanged', () => {
    let d = makeDeck(ID, 'Storm test', { main: [['Lightning Rush', 3]] });
    d = { ...d, history: initialHistory('imported', T(0)), notes: 'Tempo list', format: '2v2', importRemovedLines: ['1 Poro'] };
    d = save(d, setMain('Gust', 1), 1); // v2: Gust 1, no Ion Arc
    d = save(d, setMain('Lightning Rush', 2), 2); // v3
    d = save(
      d,
      (x) => {
        setMain('Gust', 0)(x);
        setMain('Ion Arc', 2)(x);
      },
      3,
    ); // v4: Gust 0, Ion Arc 2
    const before = structuredClone(d);
    const fork = forkedDeck(d, 2, { id: FORK, now: T(5) })!;
    expect(fork.name).toBe('Storm test (from version 2)');
    expect(fork.main).toEqual([c('Lightning Rush', 3), c('Gust', 1)]);
    expect(fork.forkedFrom).toEqual({ deckId: ID, version: 2 });
    expect(fork.history).toEqual({ current: { n: 1, savedAt: T(5), kind: 'forked', fromName: 'Storm test' }, older: [] });
    expect(listVersions(fork).map((r) => [r.n, r.label])).toEqual([[1, 'Forked from Storm test, version 2']]);
    expect(fork).toMatchObject({ id: FORK, createdAt: T(5), updatedAt: T(5), notes: 'Tempo list', format: '2v2', source: d.source });
    expect('importRemovedLines' in fork).toBe(false);
    expect('duplicatedFrom' in fork).toBe(false);
    expect('cardsEditedAt' in fork).toBe(false);
    expect(d).toEqual(before); // DECK-141: nothing about the original changes
    const fromCurrent = forkedDeck(d, 4, { id: FORK, now: T(6) })!;
    expect(fromCurrent.name).toBe('Storm test (from version 4)');
    expect(fromCurrent.main).toEqual(d.main);
  });

  it('DECK-142 (a) AC 59 a 78-character name: the name part is shortened with an ellipsis so the suffix stays whole, 80 at most', () => {
    const name = 'x'.repeat(78);
    const f = forkName(name, 3);
    expect(f.length).toBeLessThanOrEqual(80);
    expect(f.endsWith(' (from version 3)')).toBe(true);
    expect(f).toBe(`${'x'.repeat(62)}… (from version 3)`);
    expect(forkName('Storm test', 12)).toBe('Storm test (from version 12)');
  });

  it('DECK-142 (d) DECK-064 AC 59 fork of a tournament copy: version 1 (added) shows no Edited, version 3 does; the lookup skips forks', () => {
    let d: UserDeck = { ...imported({ source: TOURNAMENT, sourceFormat: 'tournament' }), history: initialHistory('added', T(0)) };
    expect(listVersions(d)[0].label).toBe('Added from Riftbound Regional Championship: Europe');
    d = save(d, setMain('Ion Arc', 1), 1);
    d = save(d, setMain('Gust', 1), 2);
    const f1 = forkedDeck(d, 1, { id: FORK, now: T(3) })!;
    expect(f1.source).toEqual(TOURNAMENT);
    expect('cardsEditedAt' in f1).toBe(false);
    const f3 = forkedDeck(d, 3, { id: '0b7c0000-0000-4000-8000-0000000000a3', now: T(4) })!;
    expect(f3.cardsEditedAt).toBe(T(4));
    // a tournament copy saved before version history: its baseline is the list as added
    const old: UserDeck = { ...makeDeck(ID, 'Old', { main: [['Gust', 1]] }), source: TOURNAMENT };
    expect('cardsEditedAt' in forkedDeck(old, 1, { id: FORK, now: T(5) })!).toBe(false);
    // DECK-064: Tournaments finds the original, never a fork; a Duplicate still counts (RJ, "Keep counting dupes")
    const dup = duplicateDeck(d, '0b7c0000-0000-4000-8000-0000000000a4', T(6));
    expect(addedCopiesOf([d, f1, f3, dup], TOURNAMENT.decklistId).map((x) => x.id)).toEqual([ID, dup.id]);
    // the original deleted: nothing counts, though the forks exist
    expect(addedCopiesOf([f1, f3], TOURNAMENT.decklistId)).toEqual([]);
  });

  it('DECK-137 deltaBetween covers the single slots and every zone; equal cards give no delta', () => {
    const a = imported();
    expect(deltaBetween(a, structuredClone(a))).toEqual([]);
    const b = { ...structuredClone(a), legend: null, champion: c('Kennen, Storm of Shuriken', 1), runes: [c('Calm Rune', 12)] };
    expect(deltaBetween(a, b).map((e) => [e.zone, e.cardKey, e.oldQty, e.newQty])).toEqual([
      ['legend', 'kennen heart of the tempest', 1, 0],
      ['champion', 'kennen, storm of shuriken', 0, 1],
      ['runes', 'calm rune', 0, 12],
    ]);
  });

  it('DECK-137 withNewVersion never changes its input and keeps counting past the window', () => {
    const d = imported({ history: { current: { n: 23, savedAt: T(0), kind: 'edit' }, older: [] } });
    const before = structuredClone(d);
    const h = withNewVersion(d, { ...d, main: [] }, { savedAt: T(1), kind: 'edit' });
    expect(h.current.n).toBe(24);
    expect(d).toEqual(before);
  });
});

describe('deck history in sync (SPEC-010 SYNC-018, SYNC-047, H-712)', () => {
  it('SYNC-018 (a) (b) AC 94 history and forkedFrom ride in the deck document as they are and come back unchanged', () => {
    let d = imported();
    d = save(d, setMain('Ion Arc', 2), 1);
    const fork = forkedDeck(d, 1, { id: FORK, now: T(2) })!;
    const doc = deckToDoc(fork);
    expect(doc.history).toEqual(fork.history);
    expect(doc.forkedFrom).toEqual({ deckId: ID, version: 1 });
    expect(validDeck(FORK, doc)).toBe(true);
    expect(deckFromDoc(FORK, doc)).toEqual(fork);
    const plain = deckToDoc(makeDeck(ID, 'Plain', { main: [['Gust', 1]] }));
    expect('history' in plain || 'forkedFrom' in plain).toBe(false);
    expect(validDeck(ID, deckToDoc(d))).toBe(true);
  });

  it('SYNC-047 a pulled deck with a bad history or forkedFrom is invalid', () => {
    const doc = deckToDoc(imported());
    expect(validDeck(ID, { ...doc, history: { current: { n: 1, savedAt: T(0), kind: 'merged' }, older: [] } })).toBe(false);
    expect(validDeck(ID, { ...doc, history: { current: { n: 0, savedAt: T(0), kind: 'edit' }, older: [] } })).toBe(false);
    const older = Array.from({ length: 15 }, (_, i) => ({ meta: { n: i + 1, savedAt: T(0), kind: 'edit' }, toNext: [] }));
    expect(validHistory({ current: { n: 16, savedAt: T(0), kind: 'edit' }, older })).toBe(false);
    expect(validHistory({ current: { n: 15, savedAt: T(0), kind: 'edit' }, older: older.slice(1) })).toBe(true);
    const badDelta = { cardKey: 'gust', zone: 'deck', oldQty: 1, newQty: 0, name: 'Gust' };
    expect(validHistory({ current: { n: 2, savedAt: T(0), kind: 'edit' }, older: [{ meta: { n: 1, savedAt: T(0), kind: 'imported' }, toNext: [badDelta] }] })).toBe(false);
    expect(validHistory({ current: { n: 1, savedAt: T(0), kind: 'forked', fromName: 'x'.repeat(81) }, older: [] })).toBe(false);
    expect(validForkedFrom({ deckId: ID, version: 2 })).toBe(true);
    expect(validForkedFrom({ deckId: ID, version: 0 })).toBe(false);
    expect(validForkedFrom({ deckId: 'x'.repeat(37), version: 1 })).toBe(false);
    expect(validDeck(ID, { ...doc, forkedFrom: { deckId: ID } })).toBe(false);
  });

  it('DECK-137 (c) worst case: 150 entries and 14 full-replacement deltas (300 entries each) stay well under 1 MiB', () => {
    // Realistic name lengths: about the longest card names in the catalog (the test names are 47 characters, longer than most).
    const deckOf = (round: number): DeckCard[] =>
      Array.from({ length: 150 }, (_, i) => c(`Card ${String(round).padStart(2, '0')} ${String(i).padStart(3, '0')} Longer Name Here`, 1));
    let d: UserDeck = { ...makeDeck(ID, 'x'.repeat(80), {}), main: deckOf(0), history: initialHistory('imported', T(0)) };
    for (let r = 1; r <= 14; r++) d = save(d, (x) => (x.main = deckOf(r)), r);
    expect(d.history!.older.length).toBe(14);
    expect(d.history!.older.every((o) => o.toNext.length === 300)).toBe(true);
    const bytes = new TextEncoder().encode(JSON.stringify(deckToDoc(d))).length;
    // Measured 506,395 bytes (≈ 495 KiB) as JSON with these 47-character names (API Contracts); spec estimate ≈ 441 KB.
    // Under the 1 MiB document limit and SYNC-123's 700 KB warning level.
    expect(bytes).toBeLessThan(700 * 1000);
    expect(bytes).toBeGreaterThan(300 * 1024);
    // the oldest kept version still rebuilds from the current deck through 14 deltas
    expect(versionZones(d, 1)!.main).toEqual(deckOf(0));
  });
});
