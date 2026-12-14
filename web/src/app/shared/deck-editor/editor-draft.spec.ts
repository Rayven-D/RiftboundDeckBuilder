/**
 * SPEC-006 section P (DECK-112…125) as pure functions (H-711): default and allowed zones, add / move / quantities,
 * what counts as a change, New deck's name, what Save writes, and the result ownership text.
 */
import { makeCatalog, makeDeck } from '../../core/decks/engine-fixtures';
import type { PlayableCard, UserDeck } from '../../core/decks';
import {
  addCard,
  addLabel,
  addToZone,
  allowedZones,
  copiesInDeck,
  defaultZone,
  hasChanges,
  isCardChange,
  moveCard,
  newDeckName,
  newDraft,
  ownershipText,
  removeEntry,
  savedRecord,
  setQty,
  totalCopies,
} from './editor-draft';

const CATALOG = makeCatalog([
  { name: 'Kennen, Heart of the Tempest', category: 'legend' },
  { name: 'Ahri, Nine-Tailed Fox', category: 'legend' },
  { name: 'Zaun Warrens', category: 'battlefield' },
  { name: 'Calm Rune', category: 'rune' },
  { name: 'Kennen, Storm of Shuriken', category: 'unit' },
  { name: 'Mystery Card', category: 'unknown' },
  { name: 'Lightning Rush', category: 'spell' },
  { name: 'Gust', category: 'spell' },
  { name: 'Poro Token', category: 'token' },
  { name: 'Plain Unit', category: 'unit' },
  { name: 'Hextech Gear', category: 'gear' },
]);
const card = (name: string): PlayableCard => Object.values(CATALOG.cards).find((c) => c.name === name)!;
// AC 45: `Kennen, Storm of Shuriken` is a Champion Unit, not a Signature card.
Object.assign(card('Kennen, Storm of Shuriken'), { isChampionUnit: true, isSignature: false });
Object.assign(card('Plain Unit'), { isChampionUnit: false });

const ID = '0b7c0000-0000-4000-8000-0000000000e1';
const kennen1 = (): UserDeck =>
  makeDeck(ID, 'Kennen Tempo', {
    legend: [['Kennen, Heart of the Tempest', 1]],
    main: [['Lightning Rush', 3]],
  });

describe('Deck editor draft (SPEC-006 DECK-112…125)', () => {
  it('DECK-113 AC 45 default zone by category; a token cannot be added; Add never sets the Chosen Champion', () => {
    expect(defaultZone(card('Kennen, Heart of the Tempest'))).toBe('legend');
    expect(defaultZone(card('Zaun Warrens'))).toBe('battlefields');
    expect(defaultZone(card('Calm Rune'))).toBe('runes');
    expect(defaultZone(card('Kennen, Storm of Shuriken'))).toBe('main');
    expect(defaultZone(card('Mystery Card'))).toBe('main');
    expect(defaultZone(card('Hextech Gear'))).toBe('main');
    expect(defaultZone(card('Poro Token'))).toBeNull();
    expect(addCard(kennen1(), card('Poro Token')).zone).toBeNull();
  });

  it('DECK-113 AC 45 each fixture card lands in Legend, Battlefields, Runes, Main Deck and Main Deck', () => {
    let d = newDraft('0.3+test');
    for (const n of ['Kennen, Heart of the Tempest', 'Zaun Warrens', 'Calm Rune', 'Kennen, Storm of Shuriken', 'Mystery Card']) {
      d = addCard(d, card(n)).deck;
    }
    expect(d.legend?.name).toBe('Kennen, Heart of the Tempest');
    expect(d.battlefields.map((e) => e.name)).toEqual(['Zaun Warrens']);
    expect(d.runes.map((e) => e.name)).toEqual(['Calm Rune']);
    expect(d.main.map((e) => e.name)).toEqual(['Kennen, Storm of Shuriken', 'Mystery Card']);
    expect(d.champion).toBeNull();
  });

  it('DECK-114 AC 45 allowed zones: a battlefield only Battlefields; a Champion Unit Main, Chosen Champion, Sideboard; unknown every zone', () => {
    expect(allowedZones(card('Zaun Warrens'))).toEqual(['battlefields']);
    expect(allowedZones(card('Kennen, Heart of the Tempest'))).toEqual(['legend']);
    expect(allowedZones(card('Calm Rune'))).toEqual(['runes']);
    expect(allowedZones(card('Kennen, Storm of Shuriken'))).toEqual(['champion', 'main', 'sideboard']);
    expect(allowedZones(card('Plain Unit'))).toEqual(['main', 'sideboard']);
    expect(allowedZones(card('Lightning Rush'))).toEqual(['main', 'sideboard']);
    expect(allowedZones(card('Mystery Card'))).toEqual(['legend', 'champion', 'main', 'battlefields', 'runes', 'sideboard']);
    expect(allowedZones(null)).toHaveLength(6);
    // a known Signature card is never offered the Chosen Champion
    expect(allowedZones({ ...card('Kennen, Storm of Shuriken'), isSignature: true })).toEqual(['main', 'sideboard']);
  });

  it('DECK-115 AC 45 moving 1 of 2 Kennen, Storm of Shuriken into Chosen Champion leaves 1 in Main Deck', () => {
    let d = addCard(addCard(kennen1(), card('Kennen, Storm of Shuriken')).deck, card('Kennen, Storm of Shuriken')).deck;
    expect(d.main.find((e) => e.name === 'Kennen, Storm of Shuriken')?.qty).toBe(2);
    d = moveCard(d, 'main', card('Kennen, Storm of Shuriken').cardKey, 'champion', 1).deck;
    expect(d.champion).toEqual({ cardKey: card('Kennen, Storm of Shuriken').cardKey, name: 'Kennen, Storm of Shuriken', qty: 1 });
    expect(d.main.find((e) => e.name === 'Kennen, Storm of Shuriken')?.qty).toBe(1);
  });

  it('DECK-115 a card already in Chosen Champion goes to Main Deck (+1, merged); moving it out merges into the target', () => {
    const a = card('Kennen, Storm of Shuriken');
    let d: UserDeck = { ...kennen1(), champion: { cardKey: 'other champ', name: 'Other Champ', qty: 1 }, main: [{ cardKey: a.cardKey, name: a.name, qty: 2 }, { cardKey: 'other champ', name: 'Other Champ', qty: 1 }] };
    d = moveCard(d, 'main', a.cardKey, 'champion', 'all').deck; // into a slot only one copy goes
    expect(d.champion?.cardKey).toBe(a.cardKey);
    expect(d.main.find((e) => e.cardKey === a.cardKey)?.qty).toBe(1);
    expect(d.main.find((e) => e.cardKey === 'other champ')?.qty).toBe(2);
    d = moveCard(d, 'champion', a.cardKey, 'sideboard', 'all').deck;
    expect(d.champion).toBeNull();
    expect(d.sideboard).toEqual([{ cardKey: a.cardKey, name: a.name, qty: 1 }]);
  });

  it('DECK-113 AC 45 a second Legend replaces the first, which leaves the deck', () => {
    const r = addCard(kennen1(), card('Ahri, Nine-Tailed Fox'));
    expect(r.deck.legend?.name).toBe('Ahri, Nine-Tailed Fox');
    expect(r.replacedLegend?.name).toBe('Kennen, Heart of the Tempest');
    expect(copiesInDeck(r.deck, card('Kennen, Heart of the Tempest').cardKey)).toBe(0);
    // adding the Legend it already is changes nothing
    expect(addCard(r.deck, card('Ahri, Nine-Tailed Fox')).zone).toBeNull();
  });

  it('DECK-112 AC 43 a new card is appended at the end of its zone; an existing one goes up by 1 in place; no copy cap (AC 44)', () => {
    let d = addCard(kennen1(), card('Gust')).deck;
    expect(d.main.map((e) => [e.name, e.qty])).toEqual([['Lightning Rush', 3], ['Gust', 1]]);
    d = addCard(d, card('Lightning Rush')).deck;
    expect(d.main.map((e) => [e.name, e.qty])).toEqual([['Lightning Rush', 4], ['Gust', 1]]);
    expect(copiesInDeck(d, card('Lightning Rush').cardKey)).toBe(4);
  });

  it('DECK-116 + stops at 999; − at 1 removes the entry; Remove from deck removes it at once', () => {
    let d = setQty(kennen1(), 'main', card('Lightning Rush').cardKey, 5000);
    expect(d.main[0].qty).toBe(999);
    expect(addCard(d, card('Lightning Rush')).zone).toBeNull();
    d = setQty(d, 'main', card('Lightning Rush').cardKey, 0);
    expect(d.main).toEqual([]);
    d = removeEntry(kennen1(), 'legend', card('Kennen, Heart of the Tempest').cardKey);
    expect(d.legend).toBeNull();
  });

  it('DECK-116 Move to and Move 1 to merge into the target (DECK-021)', () => {
    const lr = card('Lightning Rush').cardKey;
    let d = moveCard(kennen1(), 'main', lr, 'sideboard', 1).deck;
    expect([d.main[0].qty, d.sideboard[0].qty]).toEqual([2, 1]);
    d = moveCard(d, 'main', lr, 'sideboard', 'all').deck;
    expect(d.main).toEqual([]);
    expect(d.sideboard).toEqual([{ cardKey: lr, name: 'Lightning Rush', qty: 3 }]);
    expect(addToZone(d, card('Gust'), 'sideboard').deck.sideboard.map((e) => e.name)).toEqual(['Lightning Rush', 'Gust']);
  });

  it('DECK-121 a card change compares (zone, cardKey, qty) sets; order alone is no change; a format change is a change but not a card change', () => {
    const stored = makeDeck(ID, 'X', { main: [['Lightning Rush', 2], ['Gust', 1]] });
    const reordered = { ...stored, main: [...stored.main].reverse() };
    expect(isCardChange(stored, reordered)).toBe(false);
    expect(hasChanges(stored, reordered)).toBe(false);
    expect(isCardChange(stored, setQty(stored, 'main', card('Gust').cardKey, 2))).toBe(true);
    const other = { ...stored, format: '2v2' as const };
    expect(isCardChange(stored, other)).toBe(false);
    expect(hasChanges(stored, other)).toBe(true);
    // New deck: any card is a change
    expect(hasChanges(null, newDraft('v'))).toBe(false);
    expect(hasChanges(null, addCard(newDraft('v'), card('Gust')).deck)).toBe(true);
  });

  it('DECK-124 AC 49 New deck: empty draft, manual, user source, Standard; the name follows the Legend until typed', () => {
    const d = newDraft('0.3+test');
    expect(d).toMatchObject({ sourceFormat: 'manual', source: { kind: 'user', text: null, url: null }, format: 'standard', notes: '', main: [], legend: null });
    expect(totalCopies(d)).toBe(0);
    expect(newDeckName(null, null)).toBe('New deck');
    const withLegend = addCard(d, card('Kennen, Heart of the Tempest')).deck;
    expect(newDeckName(withLegend.legend, null)).toBe('Kennen, Heart of the Tempest');
    expect(newDeckName(withLegend.legend, '  Storm test ')).toBe('Storm test');
    expect(newDeckName(addCard(withLegend, card('Ahri, Nine-Tailed Fox')).deck.legend, 'Storm test')).toBe('Storm test');
    expect(newDeckName({ cardKey: 'x', name: 'L'.repeat(90), qty: 1 }, null)).toHaveLength(80);
    expect(newDeckName(null, '   ')).toBe('New deck');
  });

  it('DECK-119 DECK-122 AC 48 Save keeps name, notes, source, sourceFormat and createdAt; a card change sets cardsEditedAt, a format change alone does not', () => {
    const stored: UserDeck = {
      ...kennen1(),
      notes: 'my notes',
      source: { kind: 'tournament', eventId: 'e', eventName: 'E', eventStartDate: '2026-11-06', eventEndDate: '2026-11-08', region: 'eu', decklistId: 'd1', publishedRank: 1, placingLabel: '1st', pilot: 'P', sourceUrl: 'https://example.test', addedAt: '2026-11-24T10:00:00.000Z' },
      sourceFormat: 'tournament',
    };
    const draft = addCard(structuredClone(stored), card('Gust')).deck;
    const now = '2026-11-29T12:00:00.000Z';
    const rec = savedRecord(stored, { ...draft, name: 'ignored', notes: 'ignored' }, { id: stored.id, now, catalogVersion: '0.4', name: stored.name });
    expect(rec).toMatchObject({ name: 'Kennen Tempo', notes: 'my notes', sourceFormat: 'tournament', createdAt: stored.createdAt, updatedAt: now, catalogVersion: '0.4', cardsEditedAt: now });
    expect(JSON.stringify(rec.source)).toBe(JSON.stringify(stored.source));
    expect(rec.main.map((e) => e.name)).toEqual(['Lightning Rush', 'Gust']);
    const formatOnly = savedRecord(stored, { ...structuredClone(stored), format: '2v2' }, { id: stored.id, now, catalogVersion: '0.4', name: stored.name });
    expect(formatOnly.format).toBe('2v2');
    expect(formatOnly.cardsEditedAt).toBeUndefined();
    // the label stays once set (DECK-122): a later format-only save keeps the old time
    const again = savedRecord(rec, { ...structuredClone(rec), format: '2v2' }, { id: rec.id, now: '2026-11-30T00:00:00.000Z', catalogVersion: '0.4', name: rec.name });
    expect(again.cardsEditedAt).toBe(now);
  });

  it('DECK-124 AC 49 Save of a New deck creates id, createdAt = updatedAt and the name; no cardsEditedAt', () => {
    const draft = addCard(newDraft('0.3+test'), card('Lightning Rush')).deck;
    const rec = savedRecord(null, draft, { id: ID, now: '2026-11-29T12:00:00.000Z', catalogVersion: '0.4', name: 'Storm test' });
    expect(rec).toMatchObject({ id: ID, name: 'Storm test', sourceFormat: 'manual', source: { kind: 'user' }, format: 'standard', createdAt: '2026-11-29T12:00:00.000Z', updatedAt: '2026-11-29T12:00:00.000Z', catalogVersion: '0.4' });
    expect(rec.cardsEditedAt).toBeUndefined();
  });

  it('DECK-125 AC 50 ownership parts (OWN-170 chips): "Own 3", "2 in deck", "2 free"; no free part when F = N, "Not owned" at 0; H-1422 EDIT-C10 no "0 in deck"', () => {
    expect(ownershipText(3, 2, 2)).toEqual(['Own 3', '2 in deck', '2 free']);
    expect(ownershipText(3, 2, 3)).toEqual(['Own 3', '2 in deck']);
    expect(ownershipText(3, 0, 1)).toEqual(['Own 3', '1 free']);
    expect(ownershipText(0, 1, 0)).toEqual(['Not owned']);
    expect(addLabel(card('Gust'))).toBe('Add Gust to Main Deck');
    expect(addLabel(card('Zaun Warrens'))).toBe('Add Zaun Warrens to Battlefields');
  });

  it('DECK-111 every change returns a new deck and never changes its input', () => {
    const d = kennen1();
    const before = JSON.stringify(d);
    addCard(d, card('Gust'));
    setQty(d, 'main', card('Lightning Rush').cardKey, 1);
    moveCard(d, 'main', card('Lightning Rush').cardKey, 'sideboard', 1);
    removeEntry(d, 'legend', card('Kennen, Heart of the Tempest').cardKey);
    expect(JSON.stringify(d)).toBe(before);
  });
});
