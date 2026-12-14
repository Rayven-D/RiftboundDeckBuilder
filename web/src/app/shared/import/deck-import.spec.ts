/**
 * SPEC-006 Deck Import review and draft (H-253): pure logic, named by requirement and acceptance criterion.
 * Card data is a small hand-made catalog with the SPEC-001 attributes the ACs assume (Deck Import, "Acceptance
 * criteria" preamble): categories, `isChampionUnit`, `championTag`, `isSignature`.
 */
import committedSnapshot from '../../../../../data/cards.json';
import { type CardSnapshotFile, catalogFromSnapshot } from '../../core/cards/card-snapshot';
import { makeCard, makeCatalog } from '../../core/decks/engine-fixtures';
import type { UserDeck } from '../../core/decks/types';
import { exportDeckText } from '../deck-detail/detail-view';
import type { CardCategory, CollectionCatalogView, PlayableCard, Printing } from '../../core/decks/types';
import {
  DECK_REVIEW_TEXT,
  type DeckReviewState,
  EMPTY_REVIEW_STATE,
  type PreparedDeck,
  carryReviewAnswers,
  lineIdentities,
  deckSource,
  displayDate,
  prepareDeckImport,
  questionKey,
  reviewDeck,
} from './deck-import';
import { parseCardText, sourceLines } from './parse-card-list';

const TODAY = new Date(2026, 10, 23); // local Nov 23, 2026

function card(name: string, category: CardCategory, extra: Partial<PlayableCard> = {}) {
  const { card: c, printings } = makeCard({ name, category });
  return { card: { ...c, ...extra }, printings };
}

const LONG_LEGEND = 'Kennen, Heart of the Tempest and the Very Long Name That Goes On and On Beyond Eighty Chars';

function makeTestCatalog(): CollectionCatalogView {
  const kennen = { championTag: 'Kennen' };
  const riven = { championTag: 'Riven' };
  const entries = [
    card('Kennen, Heart of the Tempest', 'legend', kennen),
    card('Kennen, Storm of Shuriken', 'unit', { ...kennen, isChampionUnit: true, isSignature: false }),
    card('Kennen, Second Form', 'champion', { ...kennen, isSignature: false }),
    card('Riven, The Exile', 'legend', riven),
    card('Riven, Broken Blade', 'champion', { ...riven, isSignature: false }),
    card(LONG_LEGEND, 'legend'),
    card('Lightning Rush', 'spell'),
    card('Gust', 'spell'),
    card('Hextech Ray', 'spell'),
    card("An Offer You Can't Refuse", 'spell'),
    card('Decree of Unity', 'spell'),
    card('Nocturne, Horrifying', 'unit', { isChampionUnit: false }),
    card('Rhasa the Sunderer', 'unit', { isChampionUnit: false }),
    card('Chaos Rune', 'rune'),
    card('Order Rune', 'rune'),
    card('Calm Rune', 'rune'),
    card('Minefield', 'battlefield'),
    card('Veiled Temple', 'battlefield'),
    card('Zaun Warrens', 'battlefield'),
    card('Spark Token', 'token'),
    card('Mystery Card', 'unknown'),
  ];
  const catalog: CollectionCatalogView = { catalogVersion: '0.3+test', sets: [], cards: {}, printings: {} };
  for (const e of entries) {
    catalog.cards[e.card.cardKey] = e.card;
    for (const p of e.printings) catalog.printings[p.printingId] = p;
  }
  // SPEC-003 fixture F1-style codes (hypothetical collector numbers).
  const add = (printingId: string, cardKey: string, setCode: string, collectorNumber: string) =>
    (catalog.printings[printingId] = {
      printingId,
      cardKey,
      setCode,
      collectorNumber,
      publicCode: null,
      rarity: null,
      variant: { kind: 'unknown', label: null, evidence: null },
      art: { thumbnailUrl: null, fullUrl: null, artist: null },
    } satisfies Printing);
  add('rad-001', 'lightning rush', 'RAD', '001');
  add('rad-001a', 'lightning rush', 'RAD', '001a');
  add('ogn-299', 'kennen heart of the tempest', 'OGN', '299');
  return catalog;
}

const CATALOG = makeTestCatalog();

const prep = (text: string, catalog = CATALOG): PreparedDeck =>
  prepareDeckImport(parseCardText(text), sourceLines(text), catalog);
const review = (p: PreparedDeck, s: Partial<DeckReviewState> = {}, today = TODAY) =>
  reviewDeck(p, { ...EMPTY_REVIEW_STATE, ...s }, today);
const qtyOf = (list: { cardKey: string; qty: number }[], key: string) => list.find((c) => c.cardKey === key)?.qty;

const KENNEN_RIOT = [
  'Legend:',
  '1 Kennen, Heart of the Tempest',
  'Champion:',
  '1 Kennen, Storm of Shuriken',
  'Main Deck:',
  "1 An Offer You Can't Refuse",
  '3 Lightning Rush',
  '3 Nocturne, Horrifying',
  '3 Rhasa the Sunderer',
  'Battlefields:',
  '1 Minefield',
  '1 Veiled Temple',
  '1 Zaun Warrens',
  'Rune Pool:',
  '9 Chaos Rune',
  '3 Order Rune',
  'Sideboard:',
  "1 An Offer You Can't Refuse",
  '2 Gust',
].join('\n');

describe('SPEC-006 Deck Import review (H-253)', () => {
  describe('C. Sections to deck zones', () => {
    it('DECK-020 / DECK-021 / AC 1: Riot sections map to zones, merged within a zone and separate across zones', () => {
      const p = prep(KENNEN_RIOT);
      const r = review(p);
      expect(p.sourceFormat).toBe('riot-text');
      expect(r.lines.every((l) => l.zoneMethod === 'section')).toBe(true);
      expect(r.byZone).toEqual({ legend: 1, champion: 1, main: 10, battlefields: 3, runes: 12, sideboard: 3 });
      expect(qtyOf(r.draft.main, "an offer you cant refuse")).toBe(1);
      expect(qtyOf(r.draft.sideboard, "an offer you cant refuse")).toBe(1);
      expect(r.questions).toEqual([]);
      expect(r.canSave).toBe(true);
      expect(r.name).toBe('Kennen, Heart of the Tempest');
      expect(r.draft.legend).toEqual({ cardKey: 'kennen heart of the tempest', name: 'Kennen, Heart of the Tempest', qty: 1 });
      expect(r.draft.champion).toEqual({ cardKey: 'kennen storm of shuriken', name: 'Kennen, Storm of Shuriken', qty: 1 });
    });

    it('DECK-021: the same card twice in one zone is merged, quantities summed', () => {
      const r = review(prep('Legend: 1 Kennen, Heart of the Tempest\nMain Deck:\n2 Gust\n1 gust'));
      expect(r.draft.main).toEqual([{ cardKey: 'gust', name: 'Gust', qty: 3 }]);
    });

    it('DECK-024: a section label that appears twice appends to the same zone', () => {
      const r = review(prep('Legend: 1 Kennen, Heart of the Tempest\nSideboard:\n1 Gust\nMain Deck:\n3 Lightning Rush\nSideboard:\n2 Hextech Ray'));
      expect(r.draft.sideboard.map((c) => [c.name, c.qty])).toEqual([
        ['Gust', 1],
        ['Hextech Ray', 2],
      ]);
    });

    it('DECK-022 / DECK-023 / AC 7: a section beats card data, with ZONE_CATEGORY_MISMATCH and a Move to action', () => {
      const p = prep('Legend: 1 Kennen, Heart of the Tempest\nChampion: 1 Kennen, Storm of Shuriken\nMain Deck:\n1 Zaun Warrens');
      const r = review(p);
      expect(qtyOf(r.draft.main, 'zaun warrens')).toBe(1);
      expect(r.issues).toContainEqual({
        code: 'ZONE_CATEGORY_MISMATCH',
        severity: 'warning',
        message: 'Zaun Warrens is a Battlefield',
        line: 4,
      });
      const line = r.lines.find((l) => l.name === 'Zaun Warrens')!;
      expect(line.mismatch?.moveTo).toBe('battlefields');
      expect(r.canSave).toBe(true); // saving is allowed without moving it
      // Nothing moves without the click; the click moves it.
      const moved = review(p, { zones: new Map([[line.id, 'battlefields']]) });
      expect(moved.draft.main).toEqual([]);
      expect(qtyOf(moved.draft.battlefields, 'zaun warrens')).toBe(1);
      expect(moved.issues.some((i) => i.code === 'ZONE_CATEGORY_MISMATCH')).toBe(false);
    });

    it('DECK-022: unknown category never warns; a known non-Champion under Champion does', () => {
      const r = review(prep('Legend: 1 Kennen, Heart of the Tempest\nMain Deck:\n1 Mystery Card\nChampion:\n1 Gust'));
      expect(r.issues.filter((i) => i.code === 'ZONE_CATEGORY_MISMATCH').map((i) => i.message)).toEqual(['Gust is a Spell']);
    });

    it('DECK-025: the champion under Champion and again in Main Deck is kept as written', () => {
      const r = review(prep('Legend: 1 Kennen, Heart of the Tempest\nChampion:\n1 Kennen, Storm of Shuriken\nMain Deck:\n1 Kennen, Storm of Shuriken'));
      expect(r.draft.champion?.qty).toBe(1);
      expect(qtyOf(r.draft.main, 'kennen storm of shuriken')).toBe(1);
    });

    describe('DECK-027: the champion slot holds one copy (H-410)', () => {
      const MAIN_38 = ['Main Deck:', '12 Lightning Rush', '12 Gust', '12 Hextech Ray', '2 Rhasa the Sunderer'];
      const KENNEN = 'kennen storm of shuriken';

      it('DECK-027 / AC 32: Champion: 2 X gives champion x1 and main +1 (39 in all), no question, nothing removed, Save enabled', () => {
        const text = ['Legend:', '1 Kennen, Heart of the Tempest', 'Champion:', '2 Kennen, Storm of Shuriken', ...MAIN_38].join('\n');
        const r = review(prep(text));
        expect(r.questions).toEqual([]);
        expect(r.draft.champion).toEqual({ cardKey: KENNEN, name: 'Kennen, Storm of Shuriken', qty: 1 });
        expect(qtyOf(r.draft.main, KENNEN)).toBe(1);
        expect(r.byZone).toMatchObject({ legend: 1, champion: 1, main: 39 });
        // LEGAL-005 counts the champion slot and main together: 2 copies, none dropped (DECK-025).
        expect(r.draft.champion!.qty + qtyOf(r.draft.main, KENNEN)!).toBe(2);
        expect(r.draft.importRemovedLines).toBeUndefined();
        const line = r.lines.find((l) => l.name === 'Kennen, Storm of Shuriken')!;
        expect([line.zone, line.zoneMethod, line.zoneReason]).toEqual(['main', 'section', '1 copy is the Chosen Champion; the other copy moves to the Main Deck']);
        expect(r.slots.champion?.name).toBe('Kennen, Storm of Shuriken');
        expect(r.canSave).toBe(true);
      });

      it('DECK-027: the same card on two lines under Champion: keeps 1 in champion and merges the rest into main by cardKey', () => {
        const text = ['Legend: 1 Kennen, Heart of the Tempest', 'Champion:', '1 Kennen, Storm of Shuriken', '2 Kennen, Storm of Shuriken', 'Main Deck:', '1 Kennen, Storm of Shuriken', '3 Gust'].join('\n');
        const r = review(prep(text));
        expect(r.questions).toEqual([]);
        expect(r.draft.champion?.qty).toBe(1);
        expect(r.draft.main.filter((c) => c.cardKey === KENNEN)).toEqual([{ cardKey: KENNEN, name: 'Kennen, Storm of Shuriken', qty: 3 }]);
        expect(r.draft.importRemovedLines).toBeUndefined();
        expect(r.canSave).toBe(true);
      });

      it('DECK-027 / DECK-025 / AC 32: Champion: 1 X and Main Deck: 1 X stay as written (champion 1, main +1)', () => {
        const r = review(prep('Legend: 1 Kennen, Heart of the Tempest\nChampion:\n1 Kennen, Storm of Shuriken\nMain Deck:\n1 Kennen, Storm of Shuriken'));
        expect(r.draft.champion?.qty).toBe(1);
        expect(qtyOf(r.draft.main, KENNEN)).toBe(1);
        const champ = r.lines.find((l) => l.line === 3)!;
        expect([champ.zone, champ.zoneMethod]).toEqual(['champion', 'section']);
      });

      it('DECK-027 / DECK-105: a 3-copy line the user puts in Chosen Champion keeps 1 there and 2 in main (zoneMethod user)', () => {
        const p = prep('Legend: 1 Kennen, Heart of the Tempest\n3 Mystery Card');
        const id = p.lines.find((l) => l.card?.name === 'Mystery Card')!.id;
        const r = review(p, { zones: new Map([[id, 'champion']]) });
        expect(r.draft.champion?.qty).toBe(1);
        expect(qtyOf(r.draft.main, 'mystery card')).toBe(2);
        expect(r.lines.find((l) => l.id === id)?.zoneMethod).toBe('user');
      });
    });

    describe('DECK-034: several cards under Champion: (H-253 follow-up, Deck Construction Rules #1, #4)', () => {
      // Precon style: 4 "Champion Unit Options" next to a 36-card main deck.
      const PRECON = [
        'Legend:',
        '1 Kennen, Heart of the Tempest',
        'Champion:',
        '1 Kennen, Storm of Shuriken',
        '1 Kennen, Second Form',
        '2 Riven, Broken Blade',
        'Main Deck:',
        '12 Lightning Rush',
        '12 Gust',
        '12 Hextech Ray',
      ].join('\n');
      const mainPlusChampion = (r: ReturnType<typeof review>) => r.byZone.main + r.byZone.champion;

      it('DECK-034: several cards under Champion: ask PICK_CHAMPION and block Save until answered', () => {
        const r = review(prep(PRECON));
        const q = r.questions.find((x) => x.kind === 'PICK_CHAMPION')!;
        expect(q.answer).toBeNull();
        expect(q.kind === 'PICK_CHAMPION' && q.candidates.map((c) => c.name)).toEqual([
          'Kennen, Storm of Shuriken',
          'Kennen, Second Form',
          'Riven, Broken Blade',
        ]);
        expect(r.draft.champion).toBeNull();
        expect(r.byZone.main).toBe(36);
        expect(r.canSave).toBe(false);
      });

      it('DECK-034: unpicked cards under Champion: stay in the Main Deck (precon: 4 options + 36 main = 40)', () => {
        const r = review(prep(PRECON), { champion: 'kennen second form' });
        expect(r.draft.champion).toEqual({ cardKey: 'kennen second form', name: 'Kennen, Second Form', qty: 1 });
        expect(qtyOf(r.draft.main, 'kennen second form')).toBeUndefined();
        expect(qtyOf(r.draft.main, 'kennen storm of shuriken')).toBe(1);
        expect(qtyOf(r.draft.main, 'riven broken blade')).toBe(2);
        expect(r.byZone).toMatchObject({ legend: 1, champion: 1, main: 39 });
        expect(mainPlusChampion(r)).toBe(40);
        expect(r.draft.importRemovedLines).toBeUndefined();
        const lines = Object.fromEntries(r.lines.map((l) => [l.name, [l.zone, l.zoneMethod, l.zoneReason]]));
        expect(lines['Kennen, Second Form']).toEqual(['champion', 'user', null]);
        expect(lines['Kennen, Storm of Shuriken']).toEqual(['main', 'user', DECK_REVIEW_TEXT.championNotPicked]);
        expect(lines['Riven, Broken Blade']).toEqual(['main', 'user', DECK_REVIEW_TEXT.championNotPicked]);
        expect(r.slots.champion).toEqual({ name: 'Kennen, Second Form', method: 'user', reason: null });
        expect(r.canSave).toBe(true);
      });

      it('DECK-034: the picked line with quantity > 1 gives one copy to champion and the extra copies to main', () => {
        const r = review(prep(PRECON), { champion: 'riven broken blade' });
        expect(r.draft.champion).toEqual({ cardKey: 'riven broken blade', name: 'Riven, Broken Blade', qty: 1 });
        expect(qtyOf(r.draft.main, 'riven broken blade')).toBe(1);
        expect(qtyOf(r.draft.main, 'kennen storm of shuriken')).toBe(1);
        expect(qtyOf(r.draft.main, 'kennen second form')).toBe(1);
        expect(mainPlusChampion(r)).toBe(40);
        const riven = r.lines.find((l) => l.name === 'Riven, Broken Blade')!;
        expect([riven.zone, riven.zoneReason]).toEqual(['main', '1 copy is the Chosen Champion; the other copy moves to the Main Deck']);
      });

      it('DECK-034 / DECK-036: "Leave empty" on PICK_CHAMPION puts every card under Champion: in the Main Deck', () => {
        const r = review(prep(PRECON), { champion: 'empty' });
        expect(r.questions.find((x) => x.kind === 'PICK_CHAMPION')?.answer).toBe('empty');
        expect(r.draft.champion).toBeNull();
        expect(r.byZone).toMatchObject({ champion: 0, main: 40 });
        expect(r.draft.importRemovedLines).toBeUndefined();
        expect(r.lines.filter((l) => l.line >= 4 && l.line <= 6).every((l) => l.zone === 'main')).toBe(true);
        expect(r.canSave).toBe(true);
      });

      it('DECK-034 / DECK-022: a known non-Champion under Champion: that is not picked goes to main without a warning', () => {
        const r = review(prep('Legend: 1 Kennen, Heart of the Tempest\nChampion:\n1 Kennen, Storm of Shuriken\n1 Gust'), {
          champion: 'kennen storm of shuriken',
        });
        expect(qtyOf(r.draft.main, 'gust')).toBe(1);
        expect(r.issues.filter((i) => i.code === 'ZONE_CATEGORY_MISMATCH')).toEqual([]);
      });

      it('DECK-033: unpicked Legends are still left out of the deck (Legends are never Main Deck cards)', () => {
        const r = review(prep('Legend:\n1 Kennen, Heart of the Tempest\n1 Riven, The Exile\nMain Deck:\n3 Gust'), {
          legend: 'kennen heart of the tempest',
          champion: 'empty',
        });
        expect(r.draft.legend?.name).toBe('Kennen, Heart of the Tempest');
        expect(r.draft.importRemovedLines).toEqual(['1 Riven, The Exile']);
        expect(qtyOf(r.draft.main, 'riven the exile')).toBeUndefined();
      });
    });

    it('DECK-026 / AC 20: a token is rejected with TOKEN_NOT_DECK_CARD, kept in importRemovedLines, and does not block', () => {
      const r = review(prep('3 Lightning Rush\n1 Spark Token'), { legend: 'empty' });
      expect(r.issues).toContainEqual({
        code: 'TOKEN_NOT_DECK_CARD',
        severity: 'warning',
        message: "Spark Token is a token and can't be put in a deck",
        line: 2,
      });
      expect(r.draft.main.map((c) => c.name)).toEqual(['Lightning Rush']);
      expect(r.draft.importRemovedLines).toEqual(['1 Spark Token']);
      expect(r.canSave).toBe(true);
    });

    it('AC 25 / DECK-020: bold Riot labels are labels (format riot-text, the four label lines are not entries), all zones from sections', () => {
      const text = '**Legend:**\n1 Kennen, Heart of the Tempest\n**Main Deck:**\n3 Gust\n**Rune Pool:**\n9 Chaos Rune\n**Sideboard:**\n2 Decree of Unity';
      const parsed = parseCardText(text, { deck: true });
      expect(parsed.format).toBe('riot-text');
      expect(parsed.issues).toEqual([]);
      expect(parsed.entries.map((e) => e.line)).toEqual([2, 4, 6, 8]);
      const r = review(prep(text));
      expect(r.lines.map((l) => [l.name, l.zone, l.zoneMethod])).toEqual([
        ['Kennen, Heart of the Tempest', 'legend', 'section'],
        ['Gust', 'main', 'section'],
        ['Chaos Rune', 'runes', 'section'],
        ['Decree of Unity', 'sideboard', 'section'],
      ]);
    });
  });

  describe('D. Reconstructing missing zones', () => {
    const PLAIN = [
      '1 Kennen, Heart of the Tempest',
      '1 Kennen, Storm of Shuriken',
      '3 Lightning Rush',
      '2 Gust',
      '9 Chaos Rune',
      '3 Order Rune',
      '1 Minefield',
      '1 Veiled Temple',
      '1 Zaun Warrens',
    ].join('\n');

    it('DECK-030 / DECK-032 / DECK-033 / DECK-034 / AC 4: a plain list is rebuilt from card data, each with its reason', () => {
      const r = review(prep(PLAIN));
      expect(r.questions).toEqual([]);
      expect(r.slots.legend).toEqual({ name: 'Kennen, Heart of the Tempest', method: 'inferred', reason: 'Card type is Legend' });
      expect(r.slots.champion).toEqual({
        name: 'Kennen, Storm of Shuriken',
        method: 'inferred',
        reason: 'Only Champion Unit matching the Legend',
      });
      expect(r.draft.main.map((c) => [c.name, c.qty])).toEqual([
        ['Lightning Rush', 3],
        ['Gust', 2],
      ]);
      expect(r.byZone).toEqual({ legend: 1, champion: 1, main: 5, battlefields: 3, runes: 12, sideboard: 0 });
      const reasons = Object.fromEntries(r.lines.map((l) => [l.name, [l.zone, l.zoneMethod, l.zoneReason]]));
      expect(reasons['Chaos Rune']).toEqual(['runes', 'inferred', 'Card type is Rune']);
      expect(reasons['Minefield']).toEqual(['battlefields', 'inferred', 'Card type is Battlefield']);
      expect(reasons['Gust']).toEqual(['main', 'inferred', 'Card type is Spell']);
      expect(r.canSave).toBe(true);
    });

    it('DECK-030: an inferred zone can be changed before saving', () => {
      const p = prep(PLAIN);
      const gust = review(p).lines.find((l) => l.name === 'Gust')!;
      const r = review(p, { zones: new Map([[gust.id, 'sideboard']]) });
      expect(r.draft.sideboard).toEqual([{ cardKey: 'gust', name: 'Gust', qty: 2 }]);
      expect(r.lines.find((l) => l.id === gust.id)?.zoneMethod).toBe('user');
    });

    it('DECK-033: two unsectioned Legends ask PICK_LEGEND; the one not picked is left out and listed', () => {
      const p = prep('1 Kennen, Heart of the Tempest\n1 Riven, The Exile\n3 Gust');
      const open = review(p);
      expect(open.questions[0]).toMatchObject({ kind: 'PICK_LEGEND', answer: null });
      expect(open.questions[0].kind === 'PICK_LEGEND' && open.questions[0].candidates.map((c) => c.name)).toEqual([
        'Kennen, Heart of the Tempest',
        'Riven, The Exile',
      ]);
      expect(open.canSave).toBe(false);
      const r = review(p, { legend: 'riven the exile', champion: 'empty' });
      expect(r.draft.legend?.name).toBe('Riven, The Exile');
      expect(r.draft.importRemovedLines).toEqual(['1 Kennen, Heart of the Tempest']);
    });

    it('DECK-033: one unsectioned Legend with quantity 2 is asked, not inferred', () => {
      const r = review(prep('2 Kennen, Heart of the Tempest\n3 Gust'));
      expect(r.questions.map((q) => q.kind)).toEqual(['PICK_LEGEND']);
    });

    it('DECK-034 / AC 21: several champion candidates ask PICK_CHAMPION; one copy of the pick moves, the rest stays in main', () => {
      const p = prep('1 Kennen, Heart of the Tempest\n3 Kennen, Storm of Shuriken\n2 Kennen, Second Form\n3 Gust');
      const open = review(p);
      const q = open.questions.find((x) => x.kind === 'PICK_CHAMPION')!;
      expect(q.kind === 'PICK_CHAMPION' && q.candidates.map((c) => c.name)).toEqual([
        'Kennen, Storm of Shuriken',
        'Kennen, Second Form',
      ]);
      expect(open.draft.champion).toBeNull(); // nothing goes to champion silently
      const r = review(p, { champion: 'kennen second form' });
      expect(r.draft.champion).toEqual({ cardKey: 'kennen second form', name: 'Kennen, Second Form', qty: 1 });
      expect(r.slots.champion?.method).toBe('user');
      expect(qtyOf(r.draft.main, 'kennen second form')).toBe(1);
      expect(qtyOf(r.draft.main, 'kennen storm of shuriken')).toBe(3);
      expect(r.canSave).toBe(true);
    });

    it('DECK-034: a candidate whose championTag differs from the Legend is not offered', () => {
      const r = review(prep('1 Kennen, Heart of the Tempest\n1 Riven, Broken Blade\n3 Gust'));
      const q = r.questions.find((x) => x.kind === 'PICK_CHAMPION')!;
      expect(q.kind === 'PICK_CHAMPION' && q.candidates).toEqual([]);
      expect(qtyOf(r.draft.main, 'riven broken blade')).toBe(1);
    });

    it('DECK-035 / AC 6: an unknown category asks PICK_ZONE; "Put all in Main Deck" answers with zoneMethod user', () => {
      // Unsectioned: before the first label (a later line keeps the label in effect, IMP-018).
      const p = prep('2 Mystery Card\nLegend: 1 Kennen, Heart of the Tempest\nChampion: 1 Kennen, Storm of Shuriken');
      const open = review(p);
      expect(open.questions).toEqual([{ kind: 'PICK_ZONE', lineIds: [0], answer: null }]);
      expect(open.canSave).toBe(false);
      expect(open.blockers.openQuestions).toBe(1);
      const r = review(p, { zones: new Map([[0, 'main']]) });
      expect(r.lines.find((l) => l.id === 0)).toMatchObject({ zone: 'main', zoneMethod: 'user' });
      expect(r.canSave).toBe(true);
    });

    it('DECK-036 / DECK-038 / AC 3: no Legend asks PICK_LEGEND (catalog), then PICK_CHAMPION; answering enables Save', () => {
      const body = '## Main deck\n3 Gust\n## Runes\n6 Calm Rune\n6 Chaos Rune\n## Battlefields\n1 Minefield\n## Sideboard\n2 Hextech Ray';
      const p = prep(body);
      const open = review(p);
      expect(open.questions).toEqual([{ kind: 'PICK_LEGEND', lineIds: [], candidates: [], answer: null }]);
      expect(open.byZone).toMatchObject({ main: 3, runes: 12, battlefields: 1, sideboard: 2 });
      expect(open.canSave).toBe(false);
      expect(DECK_REVIEW_TEXT.questions(open.blockers.openQuestions)).toBe('1 question to answer');
      expect(p.legends.map((c) => c.name)).toContain('Riven, The Exile');

      const legendPicked = review(p, { legend: 'riven the exile' });
      expect(legendPicked.questions.map((q) => [q.kind, q.answer])).toEqual([
        ['PICK_LEGEND', 'riven the exile'],
        ['PICK_CHAMPION', null],
      ]);
      expect(legendPicked.canSave).toBe(false);

      const r = review(p, { legend: 'riven the exile', champion: 'riven broken blade' });
      expect(r.draft.legend?.name).toBe('Riven, The Exile');
      expect(r.draft.champion).toEqual({ cardKey: 'riven broken blade', name: 'Riven, Broken Blade', qty: 1 });
      expect(r.canSave).toBe(true);
      expect(r.name).toBe('Riven, The Exile');
    });

    it('DECK-036 / DECK-038: "Leave empty" is an answer; the deck saves without a Legend', () => {
      const r = review(prep('3 Gust'), { legend: 'empty' });
      expect(r.draft.legend).toBeNull();
      expect(r.questions).toEqual([{ kind: 'PICK_LEGEND', lineIds: [], candidates: [], answer: 'empty' }]);
      expect(r.canSave).toBe(true);
    });

    it('DECK-037 / AC 5: no Sideboard section puts everything in main with NO_SIDEBOARD_SECTION', () => {
      const lines = ['1 Kennen, Heart of the Tempest', '1 Kennen, Storm of Shuriken', "1 An Offer You Can't Refuse"];
      for (let i = 0; i < 13; i++) lines.push('3 Lightning Rush');
      lines.push("1 An Offer You Can't Refuse");
      const r = review(prep(lines.join('\n')));
      expect(qtyOf(r.draft.main, 'an offer you cant refuse')).toBe(2);
      expect(r.draft.sideboard).toEqual([]);
      expect(r.issues).toContainEqual({ code: 'NO_SIDEBOARD_SECTION', severity: 'info', message: DECK_REVIEW_TEXT.noSideboard });
    });

    it('DECK-037: no info while the Main Deck is 39 or fewer', () => {
      const r = review(prep('1 Kennen, Heart of the Tempest\n3 Gust'));
      expect(r.issues.some((i) => i.code === 'NO_SIDEBOARD_SECTION')).toBe(false);
    });
  });

  describe('B / E. Names, printing codes and unresolved lines', () => {
    it('DECK-041 / AC 8: a name not in the card data blocks Save with "1 card needs attention"', () => {
      const r = review(prep('Legend: 1 Kennen, Heart of the Tempest\nMain Deck:\n3 Lightnig Rush'));
      expect(r.attention.map((l) => l.attention)).toEqual([
        { code: 'UNKNOWN_CARD', message: 'No card named "Lightnig Rush" in the card data.' },
      ]);
      expect(r.blockers.unresolvedLines).toBe(1);
      expect(DECK_REVIEW_TEXT.needAttention(r.blockers.unresolvedLines)).toBe('1 card needs attention');
      expect(r.canSave).toBe(false);
    });

    it('DECK-041 / DECK-042 / AC 9: removing the line enables Save and keeps its text in importRemovedLines', () => {
      const text =
        'Legend: 1 Kennen, Heart of the Tempest\nChampion: 1 Kennen, Storm of Shuriken\nMain Deck:\n3 Gust\nSideboard:\n2 Totally Fake Card';
      const p = prep(text);
      const bad = review(p).attention[0];
      expect(bad.line).toBe(6);
      const r = review(p, { removed: new Set([bad.id]) });
      expect(r.canSave).toBe(true);
      expect(r.draft.importRemovedLines).toEqual(['2 Totally Fake Card']);
      expect(r.draft.sideboard).toEqual([]);
    });

    it('DECK-015 / DECK-096 / AC 23: printing codes resolve the cardKey only; a code-name mismatch needs a pick', () => {
      const text = [
        'Legend: 1 Kennen, Heart of the Tempest (OGN 299/298)',
        'Main Deck:',
        'Lightning Rush x3 RAD 001 /167',
        'x2 Hextech Ray',
        '2 RAD 001a',
        '1 Hextech Ray RAD 001',
      ].join('\n');
      const p = prep(text);
      const open = review(p);
      expect(open.draft.legend?.name).toBe('Kennen, Heart of the Tempest');
      expect(qtyOf(open.draft.main, 'lightning rush')).toBe(5);
      expect(qtyOf(open.draft.main, 'hextech ray')).toBe(2);
      expect(open.attention).toHaveLength(1);
      expect(open.attention[0]).toMatchObject({ line: 6, attention: { code: 'PRINTING_NAME_MISMATCH' } });
      expect(open.attention[0].choices.map((c) => c.name)).toEqual(['Lightning Rush', 'Hextech Ray']);
      expect(open.canSave).toBe(false);

      // No Champion section and a known Legend: DECK-034 also asks PICK_CHAMPION (not part of AC 23).
      const r = review(p, { picks: new Map([[open.attention[0].id, 'hextech ray']]), champion: 'empty' });
      expect(qtyOf(r.draft.main, 'hextech ray')).toBe(3);
      expect(r.canSave).toBe(true);
      for (const c of [r.draft.legend!, ...r.draft.main]) expect(Object.keys(c).sort()).toEqual(['cardKey', 'name', 'qty']);
    });

    it('DECK-015 / AC 23: an unknown code with a known name falls back to the name and does not block', () => {
      const r = review(prep('Legend: 1 Kennen, Heart of the Tempest\nMain Deck:\n3 Lightning Rush RAD 999'), { champion: 'empty' });
      expect(qtyOf(r.draft.main, 'lightning rush')).toBe(3);
      expect(r.notes).toEqual([{ id: 1, line: 3, message: "RAD 999 isn't in the card data, so the card name was used.", removable: false }]);
      expect(r.canSave).toBe(true);
    });

    it('DECK-015: a code-only line with an unknown code blocks Save', () => {
      const r = review(prep('Legend: 1 Kennen, Heart of the Tempest\nMain Deck:\n3 RAD 999'));
      expect(r.attention[0].attention?.code).toBe('UNKNOWN_PRINTING');
      expect(r.canSave).toBe(false);
    });

    describe('DECK-040: optional leading article (CARD-034, IMP-025, H-343)', () => {
      /** The test catalog plus hypothetical names from SPEC-001 AC 6 and AC 21 and the real-name case. */
      function articleCatalog(...names: string[]): CollectionCatalogView {
        const c = makeTestCatalog();
        for (const n of names) {
          const e = card(n, 'spell');
          c.cards[e.card.cardKey] = e.card;
        }
        return c;
      }
      const ARTICLES = articleCatalog('The Dreaming Tree', 'A Pit', 'The Pit', 'The Echo', 'Echo');
      const deck = (main: string) => `Legend: 1 Kennen, Heart of the Tempest\nMain Deck:\n${main}`;

      it('DECK-040 / CARD-034: Dreaming Tree resolves to The Dreaming Tree with no review, and Save is not blocked', () => {
        const r = review(prep(deck('3 Dreaming Tree'), ARTICLES), { champion: 'empty' });
        expect(r.attention).toEqual([]);
        expect(r.notes).toEqual([]);
        expect(r.draft.main).toEqual([{ cardKey: 'the dreaming tree', name: 'The Dreaming Tree', qty: 3 }]);
        expect(r.canSave).toBe(true);
      });

      it('DECK-040 / CARD-034: The Dreaming Tree finds a card named Dreaming Tree', () => {
        const r = review(prep(deck('2 The Dreaming Tree'), articleCatalog('Dreaming Tree')), { champion: 'empty' });
        expect(r.attention).toEqual([]);
        expect(r.draft.main).toEqual([{ cardKey: 'dreaming tree', name: 'Dreaming Tree', qty: 2 }]);
      });

      it('DECK-040 / CARD-034: Pit with A Pit and The Pit is AMBIGUOUS_NAME; picking one enables Save', () => {
        const p = prep(deck('2 Pit'), ARTICLES);
        const open = review(p, { champion: 'empty' });
        expect(open.attention).toHaveLength(1);
        expect(open.attention[0].attention).toEqual({
          code: 'AMBIGUOUS_NAME',
          message: '"Pit" matches more than one card. Pick one.',
        });
        expect(open.attention[0].choices.map((c) => c.name)).toEqual(['A Pit', 'The Pit']);
        expect(open.canSave).toBe(false);
        const r = review(p, { picks: new Map([[open.attention[0].id, 'the pit']]), champion: 'empty' });
        expect(r.draft.main).toEqual([{ cardKey: 'the pit', name: 'The Pit', qty: 2 }]);
        expect(r.canSave).toBe(true);
      });

      it('DECK-040 / CARD-034: an exact name wins over the article rule (Echo with The Echo and Echo)', () => {
        const r = review(prep(deck('1 Echo\n2 The Echo\n1 A Pit'), ARTICLES), { champion: 'empty' });
        expect(r.attention).toEqual([]);
        expect(r.draft.main).toEqual([
          { cardKey: 'echo', name: 'Echo', qty: 1 },
          { cardKey: 'the echo', name: 'The Echo', qty: 2 },
          { cardKey: 'a pit', name: 'A Pit', qty: 1 },
        ]);
      });

      it('DECK-040 / CARD-034: a bare "The" is UNKNOWN_CARD', () => {
        const r = review(prep(deck('1 The'), ARTICLES), { champion: 'empty' });
        expect(r.attention.map((l) => l.attention)).toEqual([
          { code: 'UNKNOWN_CARD', message: 'No card named "The" in the card data.' },
        ]);
      });

      it('DECK-040 / IMP-069 (a): an unknown code falls back to the name through the article rule', () => {
        const r = review(prep(deck('1 Dreaming Tree RAD 999\n1 Pit RAD 998'), ARTICLES), { champion: 'empty' });
        expect(qtyOf(r.draft.main, 'the dreaming tree')).toBe(1);
        expect(r.notes).toEqual([{ id: 1, line: 3, message: "RAD 999 isn't in the card data, so the card name was used.", removable: false }]);
        expect(r.attention.map((l) => l.attention?.code)).toEqual(['AMBIGUOUS_NAME']);
      });
    });

    it('AC 16a / DECK-001: a line without a quantity is left out by the parser; the rest goes on', () => {
      const r = review(prep('Legend: 1 Kennen, Heart of the Tempest\nMain Deck:\nLightning Rush\n3 Hextech Ray'));
      expect(r.draft.main).toEqual([{ cardKey: 'hextech ray', name: 'Hextech Ray', qty: 3 }]);
    });
  });

  describe('G. Deck metadata', () => {
    it('DECK-070 / AC 26: the default name is the Legend and follows it until the user types', () => {
      const p = prep('3 Gust');
      expect(review(p, { legend: 'riven the exile', champion: 'empty' }).name).toBe('Riven, The Exile');
      const typed = review(p, { typedName: 'My Riven', legend: 'riven the exile', champion: 'empty' });
      expect(typed.name).toBe('My Riven');
      expect(typed.draft.name).toBe('My Riven');
    });

    it('DECK-070 / AC 26: no Legend ("Leave empty") gives "Imported deck Nov 23, 2026"', () => {
      const r = review(prep('3 Gust'), { legend: 'empty' });
      expect(r.name).toBe('Imported deck Nov 23, 2026');
      expect(r.draft.name).toBe('Imported deck Nov 23, 2026');
      expect(displayDate(new Date(2026, 0, 5))).toBe('Jan 5, 2026');
    });

    it('DECK-070 / AC 26: a Legend name over 80 characters is trimmed to 80', () => {
      expect(LONG_LEGEND.length).toBeGreaterThan(80);
      const r = review(prep(`Legend: 1 ${LONG_LEGEND}\nMain Deck:\n3 Gust`), { champion: 'empty' });
      expect(r.name).toBe(LONG_LEGEND.slice(0, 80));
      expect(r.draft.name.length).toBe(80);
    });

    it('DECK-070: an empty name blocks Save; a typed name is trimmed', () => {
      const p = prep(KENNEN_RIOT);
      const empty = review(p, { typedName: '   ' });
      expect(empty.nameError).toBe('Give the deck a name.');
      expect(empty.canSave).toBe(false);
      expect(review(p, { typedName: '  Kennen tempo  ' }).draft.name).toBe('Kennen tempo');
    });

    it('DECK-071 / AC 12: an http(s) link is kept as a URL; javascript: gives SOURCE_URL_INVALID and is kept as text', () => {
      expect(deckSource('Forum post', 'https://example.com/kennen-list')).toEqual({
        text: 'Forum post',
        url: 'https://example.com/kennen-list',
        urlInvalid: false,
        error: null,
      });
      expect(deckSource('', 'javascript:alert(1)')).toEqual({ text: 'javascript:alert(1)', url: null, urlInvalid: true, error: null });
      const r = review(prep(KENNEN_RIOT), { sourceUrl: 'javascript:alert(1)' });
      expect(r.issues.map((i) => i.code)).toContain('SOURCE_URL_INVALID');
      expect(r.draft.source).toEqual({ kind: 'user', text: 'javascript:alert(1)', url: null });
      expect(review(prep(KENNEN_RIOT)).draft.source).toEqual({ kind: 'user', text: null, url: null });
    });

    it('DECK-071: source text over 200 characters blocks Save', () => {
      const r = review(prep(KENNEN_RIOT), { sourceText: 'x'.repeat(201) });
      expect(r.sourceError).toBe(DECK_REVIEW_TEXT.sourceTooLong);
      expect(r.canSave).toBe(false);
    });

    it('DECK-073 / DECK-075 / DECK-076 / DECK-091 / AC 27: notes start empty, format standard, catalogVersion and sourceFormat recorded, schemaVersion 1', () => {
      const r = review(prep(KENNEN_RIOT));
      expect(r.draft).toMatchObject({
        schemaVersion: 1,
        format: 'standard',
        notes: '',
        catalogVersion: '0.3+test',
        sourceFormat: 'riot-text',
      });
      expect(Object.keys(r.draft).sort()).toEqual(
        ['battlefields', 'catalogVersion', 'champion', 'format', 'legend', 'main', 'name', 'notes', 'runes', 'schemaVersion', 'sideboard', 'source', 'sourceFormat'],
      );
      expect(review(prep('3 Gust'), { legend: 'empty' }).draft.sourceFormat).toBe('plain-text');
    });

    it('DECK-011 / DECK-076 / AC 16: an uploaded CSV keeps its sections and records sourceFormat csv', () => {
      const text = 'Legend:\n1 Kennen, Heart of the Tempest\nMainDeck\n3 Lightning Rush\n2x Hextech Ray\nRune Pool:\n9 Chaos Rune';
      const parse = parseCardText(text, { upload: { fileName: 'deck.csv', fileType: 'csv' } });
      const p = prepareDeckImport(parse, sourceLines(text), CATALOG);
      const r = reviewDeck(p, { ...EMPTY_REVIEW_STATE, champion: 'empty' }, TODAY);
      expect(r.draft.sourceFormat).toBe('csv');
      expect(r.lines.every((l) => l.zoneMethod === 'section')).toBe(true);
      expect(r.byZone).toMatchObject({ legend: 1, main: 5, runes: 9 });
    });
  });

  describe('J. Storage shape', () => {
    it('DECK-096 / DECK-095: deck entries hold only cardKey, name and qty', () => {
      const r = review(prep(KENNEN_RIOT));
      const all = [r.draft.legend!, r.draft.champion!, ...r.draft.main, ...r.draft.sideboard, ...r.draft.runes, ...r.draft.battlefields];
      for (const c of all) expect(Object.keys(c).sort()).toEqual(['cardKey', 'name', 'qty']);
    });

    it('DECK-003: building the review writes nothing (pure; the draft has no id or timestamps)', () => {
      const r = review(prep(KENNEN_RIOT));
      expect('id' in r.draft || 'createdAt' in r.draft || 'updatedAt' in r.draft).toBe(false);
    });
  });
});

describe('H-450 questionKey (stable track for the review questions)', () => {
  it('H-450 / DECK-033…035: a question is keyed by its kind and first line, so it keeps its key when others leave', () => {
    const catalog = makeCatalog([
      { name: 'Mystery Card', category: 'unknown' },
      { name: 'Other Mystery', category: 'unknown' },
      { name: 'Kennen, Heart of the Tempest', category: 'legend' },
      { name: 'Riven, The Exile', category: 'legend' },
    ]);
    const p = prep('3 Mystery Card\n2 Other Mystery\n1 Kennen, Heart of the Tempest\n1 Riven, The Exile', catalog);
    const keys = review(p).questions.map(questionKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain('PICK_ZONE:0');
    expect(keys).toContain('PICK_ZONE:1');
    // Answering line 0 removes its question; line 1's question keeps its key.
    const after = review(p, { zones: new Map([[0, 'main']]) }).questions.map(questionKey);
    expect(after).not.toContain('PICK_ZONE:0');
    expect(after).toContain('PICK_ZONE:1');
  });

  it('H-450 / DECK-036: a question with no lines (no Legend in the input) still has a key', () => {
    expect(questionKey({ kind: 'PICK_LEGEND', lineIds: [], candidates: [], answer: null })).toBe('PICK_LEGEND:');
    expect(questionKey({ kind: 'PICK_ZONE', lineIds: [4], answer: null })).toBe('PICK_ZONE:4');
  });
});

describe('H-452 where the cards went (critique H-341 findings 5, 8, 10; §4 strings)', () => {
  it('H-452 / DECK-034 (b): the two champion reason lines use the §4 wording; championExtraToMain counts the copies', () => {
    expect(DECK_REVIEW_TEXT.championNotPicked).toBe('Not picked as Chosen Champion, so it moves to the Main Deck');
    expect(DECK_REVIEW_TEXT.championExtraToMain(1)).toBe('1 copy is the Chosen Champion; the other copy moves to the Main Deck');
    expect(DECK_REVIEW_TEXT.championExtraToMain(2)).toBe('1 copy is the Chosen Champion; the other 2 move to the Main Deck');
  });

  it('H-452 / DECK-034 (b) / AC 31: after the pick, movedToMain gives each moved line its copies in main (Variant B: 3 copies)', () => {
    const text = 'Legend: 1 Kennen, Heart of the Tempest\nChampion:\n2 Kennen, Storm of Shuriken\n1 Kennen, Second Form\n1 Riven, Broken Blade\nMain Deck:\n3 Gust';
    const open = review(prep(text));
    expect(open.lines.filter((l) => l.movedToMain > 0)).toEqual([]);
    const r = review(prep(text), { champion: 'kennen storm of shuriken' });
    const moved = r.lines.filter((l) => l.movedToMain > 0).map((l) => [l.name, l.movedToMain, l.zoneReason]);
    expect(moved).toEqual([
      ['Kennen, Storm of Shuriken', 1, '1 copy is the Chosen Champion; the other copy moves to the Main Deck'],
      ['Kennen, Second Form', 1, DECK_REVIEW_TEXT.championNotPicked],
      ['Riven, Broken Blade', 1, DECK_REVIEW_TEXT.championNotPicked],
    ]);
    expect(moved.reduce((n, m) => n + (m[1] as number), 0)).toBe(3);
  });

  it('H-452 / DECK-027: Champion: 3 X moves 2 copies, with "the other 2 move to the Main Deck"', () => {
    const r = review(prep('Legend: 1 Kennen, Heart of the Tempest\nChampion:\n3 Kennen, Storm of Shuriken\nMain Deck:\n3 Gust'));
    expect(r.lines.filter((l) => l.movedToMain > 0).map((l) => [l.movedToMain, l.zoneReason])).toEqual([
      [2, '1 copy is the Chosen Champion; the other 2 move to the Main Deck'],
    ]);
  });

  it('H-452 / DECK-042, H-1422: removedLines names every line left out (card name, no count), in line order', () => {
    const p = prep('Legend:\n1 Kennen, Heart of the Tempest\n1 Riven, The Exile\nMain Deck:\n3 Gust\n2 Nothing Like It\n1 Spark Token');
    const unknown = p.lines.find((l) => l.raw === '2 Nothing Like It')!.id;
    const r = review(p, { legend: 'kennen heart of the tempest', champion: 'empty', removed: new Set([unknown]) });
    expect(r.draft.importRemovedLines).toEqual(['2 Nothing Like It', '1 Spark Token', '1 Riven, The Exile']);
    expect(r.removedLines).toEqual([
      { line: 3, name: 'Riven, The Exile' },
      { line: 6, name: 'Nothing Like It' },
      { line: 7, name: 'Spark Token' },
    ]);
  });

  it('H-1422 Editor finding 7: the review lists every left-out line, also a line the parser skipped (no number)', () => {
    const p = prep('Legend: 1 Kennen, Heart of the Tempest\nMain Deck:\n3 Gust\nAshen Hauler 21\n2 Nothing Like It');
    const unknown = p.lines.find((l) => l.raw === '2 Nothing Like It')!.id;
    const r = review(p, { champion: 'empty', removed: new Set([unknown]) });
    expect(p.skippedLines).toEqual([{ line: 4, raw: 'Ashen Hauler 21' }]);
    expect(r.removedLines).toEqual([
      { line: 4, name: 'Ashen Hauler 21' },
      { line: 5, name: 'Nothing Like It' },
    ]);
  });

  it('H-452 / DECK-015 / IMP-068 (c): a code-used warning can be removed; a name-used one cannot', () => {
    const p = prep('Legend: 1 Kennen, Heart of the Tempest\nMain Deck:\n3 Quiet Harbor RAD 001\n2 Gust RAD 999');
    const r = review(p, { champion: 'empty' });
    expect(r.notes.map((n) => [n.line, n.message, n.removable])).toEqual([
      [3, 'Used Lightning Rush.', true], // H-1422 I8
      [4, "RAD 999 isn't in the card data, so the card name was used.", false],
    ]);
    const gone = review(p, { champion: 'empty', removed: new Set([r.notes[0].id]) });
    expect(qtyOf(gone.draft.main, 'lightning rush')).toBeUndefined();
    expect(gone.draft.importRemovedLines).toEqual(['3 Quiet Harbor RAD 001']);
    expect(gone.notes.map((n) => n.line)).toEqual([4]);
  });

  it('H-452 / DECK-015 / IMP-068 (b): picking the code\'s card on a mismatch line shows a removable code-used warning', () => {
    const p = prep('Legend: 1 Kennen, Heart of the Tempest\nMain Deck:\n1 Hextech Ray RAD 001');
    const id = p.lines[1].id;
    const code = review(p, { champion: 'empty', picks: new Map([[id, 'lightning rush']]) });
    expect(code.notes).toEqual([{ id, line: 3, message: 'Used Lightning Rush.', removable: true }]);
    const named = review(p, { champion: 'empty', picks: new Map([[id, 'hextech ray']]) });
    expect(named.notes).toEqual([]);
  });
});

describe('SPEC-006 M. Back keeps the answers for unchanged lines (DECK-100, DECK-101; H-480)', () => {
  // AC 34 has Gust with `category: 'unknown'`, so its line gets a PICK_ZONE.
  const GUST_UNKNOWN: CollectionCatalogView = {
    ...CATALOG,
    cards: { ...CATALOG.cards, gust: { ...CATALOG.cards['gust'], category: 'unknown' } },
  };
  const prepG = (text: string) => prep(text, GUST_UNKNOWN);
  /** Back → the text box now holds `text` → Continue: the kept answers, and the review they give. */
  const backAndContinue = (p: PreparedDeck, s: Partial<DeckReviewState>, text: string, catalog = CATALOG) => {
    const next = prep(text, catalog);
    const state = carryReviewAnswers(p, { ...EMPTY_REVIEW_STATE, ...s }, next, TODAY);
    return { next, state, r: reviewDeck(next, state, TODAY) };
  };
  const AC34 = ['1 Kennen, Heart of the Tempest', '1 Kennen, Storm of Shuriken', '3 Lightning Rush', '2 Gust'];
  const gustId = (p: PreparedDeck, n = 0) => p.lines.filter((l) => l.raw.endsWith('Gust'))[n].id;
  const answeredAc34 = () => {
    const p = prepG(AC34.join('\n'));
    expect(review(p).questions.map((q) => q.kind)).toEqual(['PICK_ZONE']);
    return { p, s: { zones: new Map([[gustId(p), 'sideboard' as const]]) } };
  };
  const gustLine = (r: ReturnType<typeof review>) => r.lines.find((l) => l.name === 'Gust');
  /** The PICK_ZONE questions still listed (all open: an answered PICK_ZONE leaves the list). */
  const zoneAnswers = (r: ReturnType<typeof review>) => r.questions.filter((q) => q.kind === 'PICK_ZONE').map((q) => q.answer);

  it('DECK-101: a line is identified by trimmed text, section context and occurrence, not by position', () => {
    const a = prep('Main Deck:\n2 Gust\n  2 Gust  \nSideboard:\n2 Gust');
    expect(lineIdentities(a)).toEqual(['main\n2 Gust\n1', 'main\n2 Gust\n2', 'sideboard\n2 Gust\n1']);
    const b = prep('\n\nMain Deck:\n1 Lightning Rush\n2 Gust');
    expect(lineIdentities(b)[1]).toBe(lineIdentities(a)[0]);
    // Unsectioned lines have no context; case matters.
    expect(lineIdentities(prep('2 Gust\n2 gust'))).toEqual(['\n2 Gust\n1', '\n2 gust\n1']);
  });

  it('DECK-100 (a) / AC 34: editing another line keeps the PICK_ZONE answer; Gust stays in sideboard and Lightning Rush is x4', () => {
    const { p, s } = answeredAc34();
    const edited = [...AC34];
    edited[2] = '4 Lightning Rush';
    const { r } = backAndContinue(p, s, edited.join('\n'), GUST_UNKNOWN);
    expect([gustLine(r)?.zone, gustLine(r)?.zoneMethod]).toEqual(['sideboard', 'user']);
    expect(r.questions.filter((q) => q.kind === 'PICK_ZONE')).toEqual([]);
    expect(qtyOf(r.draft.main, 'lightning rush')).toBe(4);
    expect(qtyOf(r.draft.sideboard, 'gust')).toBe(2);
    expect(r.canSave).toBe(true);
  });

  it('DECK-101 / AC 34: a blank line added above line 1 keeps the answer (position does not matter)', () => {
    const { p, s } = answeredAc34();
    const { r } = backAndContinue(p, s, ['', ...AC34].join('\n'), GUST_UNKNOWN);
    expect([gustLine(r)?.zone, gustLine(r)?.zoneMethod]).toEqual(['sideboard', 'user']);
    expect(r.blockers.openQuestions).toBe(0);
  });

  it('DECK-100 / AC 36: an edited line drops its answer; `2 Gust` → `3 Gust` asks PICK_ZONE again, unanswered', () => {
    const { p, s } = answeredAc34();
    const edited = [...AC34];
    edited[3] = '3 Gust';
    const { r, state } = backAndContinue(p, s, edited.join('\n'), GUST_UNKNOWN);
    expect(state.zones.size).toBe(0);
    expect(r.questions).toEqual([{ kind: 'PICK_ZONE', lineIds: [3], answer: null }]);
    expect(r.canSave).toBe(false);
  });

  it('DECK-101 / AC 36: a changed section label drops the "Move to" under it; ZONE_CATEGORY_MISMATCH comes back', () => {
    const p = prep('Legend: 1 Kennen, Heart of the Tempest\nMain Deck:\n1 Zaun Warrens');
    const id = p.lines.find((l) => l.raw === '1 Zaun Warrens')!.id;
    const zones = new Map([[id, 'battlefields' as const]]);
    expect(review(p, { zones }).draft.battlefields.map((c) => c.cardKey)).toEqual(['zaun warrens']);
    // `Main:` gives the same zone, so the context is unchanged.
    const same = backAndContinue(p, { zones }, 'Legend: 1 Kennen, Heart of the Tempest\nMain:\n1 Zaun Warrens');
    expect(same.r.draft.battlefields.map((c) => c.cardKey)).toEqual(['zaun warrens']);
    const { r } = backAndContinue(p, { zones }, 'Legend: 1 Kennen, Heart of the Tempest\nSideboard:\n1 Zaun Warrens');
    expect(r.draft.sideboard.map((c) => c.cardKey)).toEqual(['zaun warrens']);
    expect(r.draft.battlefields).toEqual([]);
    expect(r.issues.map((i) => i.code)).toContain('ZONE_CATEGORY_MISMATCH');
  });

  it('DECK-101 / AC 36: of two identical `2 Gust` lines, deleting the answered first one gives its answer to the other', () => {
    // Unsectioned lines come before the first label (a label holds until the next one).
    const text = ['2 Gust', '3 Lightning Rush', '2 Gust', 'Legend: 1 Kennen, Heart of the Tempest'];
    const p = prepG(text.join('\n'));
    const s = { zones: new Map([[gustId(p, 0), 'sideboard' as const]]) };
    expect(zoneAnswers(review(p, s))).toEqual([null]);
    const { r, next } = backAndContinue(p, s, text.slice(1).join('\n'), GUST_UNKNOWN);
    expect(r.lines.find((l) => l.id === gustId(next))?.zone).toBe('sideboard');
    expect(zoneAnswers(r)).toEqual([]);
  });

  it('DECK-100 (a) / DECK-035: "Put all in Main Deck" answers are kept for the unchanged lines only', () => {
    const text = ['2 Gust', '1 Mystery Card', 'Legend: 1 Kennen, Heart of the Tempest'];
    const p = prepG(text.join('\n'));
    const s = { zones: new Map(p.lines.filter((l) => l.section === null).map((l) => [l.id, 'main' as const])) };
    expect(zoneAnswers(review(p, s))).toEqual([]);
    const { r } = backAndContinue(p, s, [text[0], '2 Mystery Card', text[2]].join('\n'), GUST_UNKNOWN);
    expect(zoneAnswers(r)).toEqual([null]);
    expect(gustLine(r)?.zoneMethod).toBe('user');
  });

  const AC30 = ['Legend:', '1 Kennen, Heart of the Tempest', '1 Riven, The Exile', 'Champion:', '1 Kennen, Storm of Shuriken', 'Main Deck:', '3 Lightning Rush'];

  it('DECK-100 (b) / AC 35: a whitespace-only edit keeps the Legend pick; Riven stays out and the name is the Legend', () => {
    const p = prep(AC30.join('\n'));
    const edited = [...AC30];
    edited[2] = '   1 Riven, The Exile  ';
    const { r } = backAndContinue(p, { legend: 'kennen heart of the tempest' }, edited.join('\n'));
    expect(r.questions.map((q) => [q.kind, q.answer])).toEqual([['PICK_LEGEND', 'kennen heart of the tempest']]);
    expect(r.draft.legend?.name).toBe('Kennen, Heart of the Tempest');
    expect(r.draft.importRemovedLines).toEqual(['1 Riven, The Exile']);
    expect(r.name).toBe('Kennen, Heart of the Tempest');
    expect(r.canSave).toBe(true);
  });

  it('DECK-101 / AC 35: a third Legend line opens PICK_LEGEND again, unanswered, with three candidates; Save is disabled', () => {
    const p = prep(AC30.join('\n'));
    const added = [...AC30.slice(0, 3), `1 ${LONG_LEGEND}`, ...AC30.slice(3)];
    const { r, state } = backAndContinue(p, { legend: 'kennen heart of the tempest' }, added.join('\n'));
    expect(state.legend).toBeNull();
    const q = r.questions.find((x) => x.kind === 'PICK_LEGEND')!;
    expect(q.answer).toBeNull();
    expect(q.candidates.length).toBe(3);
    expect(r.canSave).toBe(false);
  });

  it('DECK-100 (b) / AC 35: an edited candidate line drops the Legend answer', () => {
    const p = prep(AC30.join('\n'));
    const edited = [...AC30];
    edited[2] = '2 Riven, The Exile';
    const { state } = backAndContinue(p, { legend: 'kennen heart of the tempest' }, edited.join('\n'));
    expect(state.legend).toBeNull();
  });

  it('DECK-100 (b) / AC 35: "Leave empty" on the no-Legend question is kept while the input still has no Legend line', () => {
    const text = ['Main Deck:', '3 Lightning Rush', '2 Gust'];
    const p = prep(text.join('\n'));
    expect(review(p).questions[0]).toMatchObject({ kind: 'PICK_LEGEND', lineIds: [] });
    const kept = backAndContinue(p, { legend: 'empty' }, [...text, '1 Hextech Ray'].join('\n'));
    expect(kept.state.legend).toBe('empty');
    expect(kept.r.questions.find((q) => q.kind === 'PICK_LEGEND')?.answer).toBe('empty');
    const withLegend = backAndContinue(p, { legend: 'empty' }, ['Legend: 1 Kennen, Heart of the Tempest', ...text].join('\n'));
    expect(withLegend.state.legend).toBeNull();
    expect(withLegend.r.questions.find((q) => q.kind === 'PICK_LEGEND')).toBeUndefined();
  });

  it('DECK-100 (b) / AC 35 with AC 31: the Chosen Champion pick and "Leave empty" are kept; a new Champion line asks again', () => {
    const text = ['Legend:', '1 Kennen, Heart of the Tempest', 'Champion:', '2 Kennen, Storm of Shuriken', '2 Riven, Broken Blade', 'Main Deck:', '12 Gust'];
    const p = prep(text.join('\n'));
    for (const champion of ['kennen storm of shuriken', 'empty'] as const) {
      const { r } = backAndContinue(p, { champion }, [...text, '1 Hextech Ray'].join('\n'));
      expect(r.questions.find((q) => q.kind === 'PICK_CHAMPION')?.answer).toBe(champion);
      expect(r.canSave).toBe(true);
    }
    const more = [...text.slice(0, 5), '1 Kennen, Second Form', ...text.slice(5)];
    const { r } = backAndContinue(p, { champion: 'kennen storm of shuriken' }, more.join('\n'));
    expect(r.questions.find((q) => q.kind === 'PICK_CHAMPION')?.answer).toBeNull();
    expect(r.canSave).toBe(false);
  });

  const AC9 = ['Legend: 1 Kennen, Heart of the Tempest', 'Main Deck:', '3 Lightning Rush', 'Sideboard:', '2 Totally Fake Card'];

  it('DECK-100 (c) / DECK-042 / AC 37: a removed line stays removed with no edit and is saved in importRemovedLines', () => {
    const p = prep(AC9.join('\n'));
    const id = p.lines.find((l) => l.raw === '2 Totally Fake Card')!.id;
    const { r } = backAndContinue(p, { removed: new Set([id]), champion: 'empty' }, AC9.join('\n'));
    expect(r.attention).toEqual([]);
    expect(r.draft.importRemovedLines).toEqual(['2 Totally Fake Card']);
  });

  it('DECK-100 (c) / AC 37: a removed line that is edited is in Lines to fix again', () => {
    const p = prep(AC9.join('\n'));
    const id = p.lines.find((l) => l.raw === '2 Totally Fake Card')!.id;
    const edited = [...AC9.slice(0, 4), '3 Totally Fake Card'];
    const { r } = backAndContinue(p, { removed: new Set([id]) }, edited.join('\n'));
    expect(r.attention.map((l) => l.raw)).toEqual(['3 Totally Fake Card']);
    expect(r.draft.importRemovedLines).toBeUndefined();
    expect(r.canSave).toBe(false);
  });

  it('DECK-100 / open-question defaults (1), (2): suggestion picks, the typed name, Source and Link are not kept', () => {
    const text = 'Legend: 1 Kennen, Heart of the Tempest\nMain Deck:\n1 Hextech Ray RAD 001';
    const p = prep(text);
    const s: Partial<DeckReviewState> = {
      picks: new Map([[p.lines[1].id, 'lightning rush']]),
      typedName: 'My deck',
      sourceText: 'A friend',
      sourceUrl: 'https://example.com/list',
    };
    const { state, r } = backAndContinue(p, s, text);
    expect([state.picks.size, state.typedName, state.sourceText, state.sourceUrl]).toEqual([0, null, '', '']);
    expect(r.attention.map((l) => l.line)).toEqual([3]);
    expect(r.name).toBe('Kennen, Heart of the Tempest');
  });
});

describe('SPEC-006 N. Legend line that did not resolve; single-slot picks (DECK-104, DECK-105; H-500)', () => {
  const AC39 = ['Legend:', '1 Kennen, Heart of the Tempst', 'Champion:', '1 Kennen, Storm of Shuriken', 'Main Deck:', '3 Lightning Rush'];
  const legendQuestions = (r: ReturnType<typeof review>) => r.questions.filter((q) => q.kind === 'PICK_LEGEND');

  it('DECK-104 / AC 39: a typo Legend line holds PICK_LEGEND: line to fix, Save blocked, no question, fallback name', () => {
    const r = review(prep(AC39.join('\n')));
    expect(r.attention.map((l) => [l.line, l.attention?.message])).toEqual([
      [2, 'No card named "Kennen, Heart of the Tempst" in the card data.'],
    ]);
    expect(r.blockers).toEqual({ unresolvedLines: 1, openQuestions: 0 });
    expect(DECK_REVIEW_TEXT.needAttention(r.blockers.unresolvedLines)).toBe('1 card needs attention');
    expect(legendQuestions(r)).toEqual([]);
    expect(r.questions).toEqual([]);
    expect(r.canSave).toBe(false);
    expect(r.name).toBe('Imported deck Nov 23, 2026');
    expect(r.draft.legend).toBeNull();
    expect(r.draft.champion?.name).toBe('Kennen, Storm of Shuriken');
  });

  it('DECK-104 / AC 39: once the line is fixed in the list (Back, type the name, Continue), it is the Legend and Save is enabled', () => {
    const fixed = [...AC39];
    fixed[1] = '1 Kennen, Heart of the Tempest';
    const p = prep(AC39.join('\n'));
    const next = prep(fixed.join('\n'));
    const r = reviewDeck(next, carryReviewAnswers(p, EMPTY_REVIEW_STATE, next, TODAY), TODAY);
    expect(r.attention).toEqual([]);
    expect(r.questions).toEqual([]);
    expect(r.draft.legend?.name).toBe('Kennen, Heart of the Tempest');
    expect(r.name).toBe('Kennen, Heart of the Tempest');
    expect(r.canSave).toBe(true);
  });

  it('DECK-104 / DECK-033: a Legend line fixed by a pick in Lines to fix becomes the Legend (DECK-041)', () => {
    // RAD 001 is Lightning Rush in the fixture, so the line asks which card is meant.
    const p = prep(['Legend:', '1 Kennen, Heart of the Tempest RAD 001', ...AC39.slice(2)].join('\n'));
    const id = p.lines[0].id;
    expect(p.lines[0].attention?.code).toBe('PRINTING_NAME_MISMATCH');
    expect(legendQuestions(review(p))).toEqual([]);
    const r = review(p, { picks: new Map([[id, 'kennen heart of the tempest']]) });
    expect(r.draft.legend?.name).toBe('Kennen, Heart of the Tempest');
    expect(r.questions).toEqual([]);
    expect(r.canSave).toBe(true);
  });

  it('DECK-104 / DECK-036 / AC 39: removing the line asks PICK_LEGEND "no Legend"; importRemovedLines keeps its text', () => {
    const p = prep(AC39.join('\n'));
    const id = p.lines.find((l) => l.raw === '1 Kennen, Heart of the Tempst')!.id;
    const r = review(p, { removed: new Set([id]) });
    expect(legendQuestions(r)).toEqual([{ kind: 'PICK_LEGEND', lineIds: [], candidates: [], answer: null }]);
    expect(DECK_REVIEW_TEXT.questions(r.blockers.openQuestions)).toBe('1 question to answer');
    expect(r.canSave).toBe(false);
    const saved = review(p, { removed: new Set([id]), legend: 'empty' });
    expect(saved.canSave).toBe(true);
    expect(saved.draft.importRemovedLines).toEqual(['1 Kennen, Heart of the Tempst']);
  });

  it('DECK-104: the question is held while any Legend line is unresolved, also next to one that resolved', () => {
    const p = prep(['Legend:', '1 Kennen, Heart of the Tempest', '1 Riven, The Exle', ...AC39.slice(2)].join('\n'));
    const r = review(p);
    expect(r.questions).toEqual([]);
    expect(r.draft.legend).toBeNull();
    expect(r.name).toBe('Imported deck Nov 23, 2026');
    // Removing the unresolved line leaves one Legend: it is the Legend (DECK-033), no question.
    const gone = review(p, { removed: new Set([p.lines.find((l) => l.raw === '1 Riven, The Exle')!.id]) });
    expect(gone.questions).toEqual([]);
    expect(gone.draft.legend?.name).toBe('Kennen, Heart of the Tempest');
  });

  it('DECK-104 / AC 39 / AC 3 / AC 33: with no Legend line at all, PICK_LEGEND is asked at once; an unsectioned unknown line is no Legend line', () => {
    const r = review(prep('Main Deck:\n3 Lightnig Rush'));
    expect(legendQuestions(r)).toHaveLength(1);
    expect(r.blockers).toEqual({ unresolvedLines: 1, openQuestions: 1 });
    const plain = review(prep('1 Kennen, Heart of the Tempst\n3 Lightning Rush'));
    expect(legendQuestions(plain)).toHaveLength(1);
  });

  it('DECK-105 / DECK-027 / DECK-025 / AC 40: Chosen Champion picked in a Section select on a 2-copy line keeps 1 there, 1 in main', () => {
    const MAIN_38 = ['12 Lightning Rush', '12 Hextech Ray', '12 Decree of Unity', '2 Rhasa the Sunderer'];
    // The Section select is a PICK_ZONE, so the line is unsectioned (under `Main Deck:` the section would place it).
    const p = prep(['2 Mystery Card', 'Legend:', '1 Kennen, Heart of the Tempest', 'Main Deck:', ...MAIN_38].join('\n'));
    const id = p.lines.find((l) => l.raw === '2 Mystery Card')!.id;
    expect(review(p).questions.map((q) => q.kind)).toContain('PICK_ZONE');
    const r = review(p, { zones: new Map([[id, 'champion']]) });
    expect(r.draft.champion).toEqual({ cardKey: 'mystery card', name: 'Mystery Card', qty: 1 });
    expect(qtyOf(r.draft.main, 'mystery card')).toBe(1);
    expect(r.byZone.main).toBe(39);
    const line = r.lines.find((l) => l.id === id)!;
    expect([line.zoneMethod, line.zoneReason, line.movedToMain]).toEqual([
      'user',
      '1 copy is the Chosen Champion; the other copy moves to the Main Deck',
      1,
    ]);
    expect(r.slots.champion?.method).toBe('user');
    expect(r.draft.importRemovedLines).toBeUndefined();
    expect(r.draft.champion!.qty + qtyOf(r.draft.main, 'mystery card')!).toBe(2);
  });
});

describe('H-1412 AC11: a Legend with a friendlyName in Deck Import (live snapshot)', () => {
  const live = catalogFromSnapshot(committedSnapshot as unknown as CardSnapshotFile)!;

  it("DECK-085 / DECK-070 H-1412: a deck with Legend Agony's Embrace exports Legend:\\n1 Evelynn, Agony's Embrace, and Deck Import reads the text back to the same cards", () => {
    const deck = {
      legend: { cardKey: 'agonys embrace', name: "Agony's Embrace", qty: 1 },
      champion: { cardKey: 'evelynn consuming', name: 'Evelynn, Consuming', qty: 1 },
      main: [{ cardKey: 'last caress', name: 'Last Caress', qty: 3 }],
      sideboard: [],
      runes: [],
      battlefields: [],
    } as unknown as UserDeck;
    const text = exportDeckText(deck, live);
    expect(text.startsWith("Legend:\n1 Evelynn, Agony's Embrace\n\n")).toBe(true);
    const r = review(prep(text, live));
    expect(r.lines.every((l) => l.zoneMethod === 'section')).toBe(true);
    expect(r.questions).toEqual([]);
    expect(r.draft.legend?.cardKey).toBe('agonys embrace');
    expect(r.draft.champion?.cardKey).toBe('evelynn consuming');
    expect(r.draft.main).toEqual([{ cardKey: 'last caress', name: 'Last Caress', qty: 3 }]);
    // DECK-070: no name in the text, so the deck is named after the Legend's displayName.
    expect(r.name).toBe("Evelynn, Agony's Embrace");
  });

  it("H-1412 / DECK-070 (Legend-only text, so PICK_CHAMPION is expected): Legend lines in either form resolve to agonys embrace; review and default deck name show Evelynn, Agony's Embrace", () => {
    for (const legendLine of ["1 Evelynn, Agony's Embrace", "1 Agony's Embrace"]) {
      const r = review(prep(`Legend:\n${legendLine}`, live));
      expect(r.draft.legend?.cardKey, legendLine).toBe('agonys embrace');
      expect(r.lines.every((l) => l.zoneMethod === 'section'), legendLine).toBe(true);
      // The stored entry keeps the card's name; screens look the card up and show displayName.
      expect(r.draft.legend?.name).toBe("Agony's Embrace");
      expect(r.lines[0].name).toBe("Evelynn, Agony's Embrace");
      expect(r.name).toBe("Evelynn, Agony's Embrace");
    }
  });

  it("DECK-070 / H-1412: a deck whose Legend is OGN-299/298 with no name is named Kai'Sa, Daughter of the Void", () => {
    const card = live.cards['daughter of the void'];
    expect(card.printingIds).toContain('OGN-299/298');
    for (const legendLine of ["1 Kai'Sa, Daughter of the Void", '1 Daughter of the Void']) {
      const r = review(prep(`Legend:\n${legendLine}`, live));
      expect(r.draft.legend?.cardKey, legendLine).toBe('daughter of the void');
      expect(r.name, legendLine).toBe("Kai'Sa, Daughter of the Void");
    }
  });
});
