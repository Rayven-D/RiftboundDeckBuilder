/**
 * H-272: near-miss names in the Owned Cards Import (SPEC-003 IMP-025…030, IMP-067, IMP-068; AC 5, 6, 7, 8, 23, 31,
 * 34). Pure logic: `resolveCollectionImport` lists the lines that wait for a pick, `applyPicks` counts the picks.
 */
import committedSnapshot from '../../../../../data/cards.json';
import { type CardSnapshotFile, catalogFromSnapshot } from '../../core/cards/card-snapshot';
import { makeCatalog } from '../../core/decks/engine-fixtures';
import type { CollectionCatalogView } from '../../core/decks/types';
import { addToCollection, applyPicks, pickAllPreselected, resolveCollectionImport } from './collection-commit';
import { editDistance, fuzzySuggestions, sharedPrefixCards, similarity } from './fuzzy-match';
import { parseCardText } from './parse-card-list';

/** SPEC-003 F1-like catalog: Lightning Rush at RAD 001/167 (`p_lr_001`), Hextech Ray at RAD 002. */
function catalog(extra: string[] = []): CollectionCatalogView {
  const c = makeCatalog([
    'Lightning Rush',
    'Hextech Ray',
    'Kennen, Heart of the Tempest',
    'Kennen, Storm of Shuriken',
    'Gust',
    ...extra,
  ]);
  c.printings = {};
  const add = (printingId: string, cardKey: string, setCode: string, collectorNumber: string) =>
    (c.printings[printingId] = {
      printingId,
      cardKey,
      setCode,
      collectorNumber,
      publicCode: null,
      rarity: null,
      variant: { kind: 'unknown', label: null, evidence: null },
      art: { thumbnailUrl: null, fullUrl: null, artist: null },
    });
  add('p_lr_001', 'lightning rush', 'RAD', '001/167');
  add('p_hr_002', 'hextech ray', 'RAD', '002/167');
  // Two cards share OGN 010 (IMP-067 `ambiguous`).
  add('p_gust_010', 'gust', 'OGN', '010');
  add('p_hr_010', 'hextech ray', 'OGN', '010');
  return c;
}

const resolve = (text: string, cat = catalog()) => resolveCollectionImport(parseCardText(text), cat);

describe('H-272 similarity (SPEC-003 Definitions, IMP-026)', () => {
  it('IMP-026: Damerau–Levenshtein counts a swap of two neighbours as one edit', () => {
    expect(editDistance('ab', 'ba')).toBe(1);
    expect(editDistance('lightnig rush', 'lightning rush')).toBe(1);
    expect(editDistance('', 'abc')).toBe(3);
  });

  it('IMP-026 / AC 23: similarity is 1 − d / max length of the name keys (Star Crossed vs Star-Crossed ≈ 0.92)', () => {
    expect(similarity('Star Crossed', 'Star-Crossed')).toBeCloseTo(1 - 1 / 12, 10);
    expect(similarity('KAI’SA', "kai'sa")).toBe(1);
  });

  it('IMP-026: high from 0.85, low from 0.60, below 0.60 discarded (thresholds inclusive)', () => {
    const at085 = fuzzySuggestions('abcdefghijklmnopqrst', [{ cardKey: 'abcdefghijklmnopqxyz', name: 'X' }]);
    expect(at085[0].similarity).toBeCloseTo(0.85, 10);
    expect(at085[0].confidence).toBe('high');
    const at060 = fuzzySuggestions('abcdefghij', [{ cardKey: 'abcdefwxyz', name: 'Y' }]);
    expect(at060[0].similarity).toBeCloseTo(0.6, 10);
    expect(at060[0].confidence).toBe('low');
    expect(fuzzySuggestions('abcdefghij', [{ cardKey: 'abcdevwxyz', name: 'Z' }])).toEqual([]);
  });

  it('IMP-026: at most 3 suggestions, by similarity desc, then name asc', () => {
    const cards = ['Gustd', 'Gustc', 'Gusta', 'Gustb', 'Gus'].map((name) => ({ cardKey: name.toLowerCase(), name }));
    // gust vs gusta…gustd = 0.8 (a tie, so name order); vs gus = 0.75, so Gus is 5th and cut.
    const s = fuzzySuggestions('Gust', cards);
    expect(s.map((x) => x.displayName)).toEqual(['Gusta', 'Gustb', 'Gustc']);
    expect(s.every((x) => Math.abs(x.similarity - 0.8) < 1e-9)).toBe(true);
    expect(fuzzySuggestions('Gust', cards.slice(4)).map((x) => x.displayName)).toEqual(['Gus']);
  });

  it('IMP-028: the top one is pre-selected only when high and 0.05 ahead of the next; low never', () => {
    const two = (names: string[]) => names.map((name) => ({ cardKey: name.toLowerCase(), name }));
    // Tie at 13/14: not pre-selected, name order.
    const tie = fuzzySuggestions('Lightning Rosh', two(['Lightning Rush', 'Lightning Rash']));
    expect(tie.map((x) => [x.displayName, x.preselected])).toEqual([
      ['Lightning Rash', false],
      ['Lightning Rush', false],
    ]);
    const clear = fuzzySuggestions('Lightnig Rush', two(['Lightning Rush', 'Hextech Ray']));
    expect(clear.map((x) => [x.displayName, x.confidence, x.preselected])).toEqual([['Lightning Rush', 'high', true]]);
    const low = fuzzySuggestions('Hextek Rai', two(['Hextech Ray']));
    expect(low[0].preselected).toBe(false);
  });

  it('IMP-029: shared-prefix cards come from the canonical name cut at its first comma', () => {
    const cards = [
      { cardKey: 'kennen storm of shuriken', name: 'Kennen, Storm of Shuriken' },
      { cardKey: 'kennen heart of the tempest', name: 'Kennen, Heart of the Tempest' },
      { cardKey: 'kennens ward', name: "Kennen's Ward" },
    ];
    expect(sharedPrefixCards('kennen', cards).map((c) => c.name)).toEqual([
      'Kennen, Heart of the Tempest',
      'Kennen, Storm of Shuriken',
    ]);
    expect(sharedPrefixCards('', cards)).toEqual([]);
  });
});

describe('H-272 near-miss lines in the Owned Cards Import (SPEC-003)', () => {
  it('AC 4 / IMP-025: case and apostrophe folding is exact, never a suggestion', () => {
    const r = resolve('1 kai’sa, survivor', catalog(["Kai'Sa, Survivor"]));
    expect(r.cards).toEqual({ 'kaisa survivor': { quantity: 1, byPrinting: {} } });
    expect(r.toPick).toEqual([]);
  });

  it('AC 5 / IMP-026 / IMP-027 / IMP-028: a typo is FUZZY_MATCH, high and pre-selected, and not counted until picked', () => {
    const r = resolve('3 Lightnig Rush');
    expect(r.cards).toEqual({});
    expect(r.toPick).toHaveLength(1);
    const [line] = r.toPick;
    expect(line).toEqual(expect.objectContaining({ line: 1, quantity: 3, code: 'FUZZY_MATCH' }));
    expect(line.suggestions[0]).toEqual(
      expect.objectContaining({ displayName: 'Lightning Rush', confidence: 'high', preselected: true }),
    );
    // the user accepts
    const picked = applyPicks(r, new Map([[0, 'lightning rush']]));
    expect(picked.cards).toEqual({ 'lightning rush': { quantity: 3, byPrinting: {} } });
    expect(picked.copies).toBe(3);
    expect(picked.cardCount).toBe(1);
  });

  it('AC 6 / IMP-026 / IMP-028: a low-confidence suggestion is never pre-selected', () => {
    const r = resolve('2 Hextek Rai');
    const s = r.toPick[0].suggestions.find((x) => x.displayName === 'Hextech Ray')!;
    expect(s.similarity).toBeGreaterThanOrEqual(0.6);
    expect(s.similarity).toBeLessThan(0.85);
    expect(s).toEqual(expect.objectContaining({ confidence: 'low', preselected: false }));
    expect(pickAllPreselected(r.toPick, new Map()).size).toBe(0);
  });

  it('AC 7 / IMP-029: Kennen is AMBIGUOUS_NAME with both Kennen cards, none pre-selected; a pick counts', () => {
    const r = resolve('1 Kennen');
    expect(r.toPick[0]).toEqual(
      expect.objectContaining({ code: 'AMBIGUOUS_NAME', message: '"Kennen" matches more than one card. Pick one.', more: 0 }),
    );
    expect(r.toPick[0].suggestions.map((s) => [s.displayName, s.preselected])).toEqual([
      ['Kennen, Heart of the Tempest', false],
      ['Kennen, Storm of Shuriken', false],
    ]);
    expect(applyPicks(r, new Map([[0, 'kennen storm of shuriken']])).cards).toEqual({
      'kennen storm of shuriken': { quantity: 1, byPrinting: {} },
    });
  });

  it('IMP-029: more than 3 cards sharing the name show 3, then "+N more"', () => {
    const cat = catalog(['Kennen, Alpha', 'Kennen, Beta']);
    const r = resolve('1 Kennen', cat);
    expect(r.toPick[0].suggestions.map((s) => s.displayName)).toEqual([
      'Kennen, Alpha',
      'Kennen, Beta',
      'Kennen, Heart of the Tempest',
    ]);
    expect(r.toPick[0].more).toBe(1);
  });

  it('AC 8 / IMP-030: an unknown card is left out with no suggestions; the other lines still resolve', () => {
    const r = resolve('1 Gust\n2 Hextech Ray\n3 Lightning Rush\n2 Totally Fake Card');
    expect(r.leftOut).toEqual([{ line: 4, message: 'No card named "Totally Fake Card" in the card data.', code: 'UNKNOWN_CARD' }]);
    expect(r.toPick).toEqual([]);
    expect(r.copies).toBe(6);
  });

  it('AC 23 / IMP-025 / IMP-027: Star Crossed is a high suggestion for Star-Crossed, not counted until accepted', () => {
    const r = resolve('2 Star Crossed', catalog(['Star-Crossed']));
    expect(r.cards).toEqual({});
    expect(r.toPick[0].suggestions[0]).toEqual(
      expect.objectContaining({ displayName: 'Star-Crossed', confidence: 'high' }),
    );
    expect(r.toPick[0].suggestions[0].similarity).toBeCloseTo(1 - 1 / 12, 10);
    expect(applyPicks(r, new Map([[0, 'starcrossed']])).cards).toEqual({ starcrossed: { quantity: 2, byPrinting: {} } });
  });

  it('IMP-026 (old hypothetical Lightning Rush, RAD, 001a; AC 34 on F1: collection-import-f1.spec.ts): separate set and number cells stay in the name, so it is a low suggestion (≈ 0.61)', () => {
    const r = resolve('1 Lightning Rush, RAD, 001a');
    const s = r.toPick[0].suggestions[0];
    expect(s.displayName).toBe('Lightning Rush');
    expect(s.confidence).toBe('low');
    expect(s.similarity).toBeCloseTo(0.61, 2);
  });

  it('IMP-068 (b) (hypothetical ids; AC 31 on F1: collection-import-f1.spec.ts): code and name name two cards; picking the code\'s card keeps its printing, the name\'s card does not', () => {
    const r = resolve('3 Hextech Ray RAD 001/167');
    expect(r.cards).toEqual({});
    expect(r.toPick[0]).toEqual(
      expect.objectContaining({
        code: 'PRINTING_NAME_MISMATCH',
        message: 'RAD 001/167 is Lightning Rush, but the line says Hextech Ray. Pick one.',
      }),
    );
    expect(r.toPick[0].suggestions.map((s) => [s.displayName, s.similarity, s.confidence, s.preselected])).toEqual([
      ['Lightning Rush', 1, 'high', false],
      ['Hextech Ray', 1, 'high', false],
    ]);
    expect(applyPicks(r, new Map([[0, 'lightning rush']])).cards).toEqual({
      'lightning rush': { quantity: 3, byPrinting: { p_lr_001: 3 } },
    });
    expect(applyPicks(r, new Map([[0, 'hextech ray']])).cards).toEqual({ 'hextech ray': { quantity: 3, byPrinting: {} } });
  });

  it('IMP-068 (c) (hypothetical ids; AC 31 on F1: collection-import-f1.spec.ts): a name that is no card resolves to the code\'s card with the spec\'s warning', () => {
    const r = resolve('3 Lightnig Rush RAD 001/167');
    expect(r.cards).toEqual({ 'lightning rush': { quantity: 3, byPrinting: { p_lr_001: 3 } } });
    expect(r.toPick).toEqual([]);
    expect(r.notes).toEqual([
      { line: 1, message: `RAD 001/167 is Lightning Rush; "Lightnig Rush" isn't a card name, so the code was used.`, code: 'PRINTING_NAME_MISMATCH' },
    ]);
  });

  it('IMP-067: a code two cards share asks which one (none pre-selected); a pick counts on that card\'s printing', () => {
    const r = resolve('2 OGN 010');
    expect(r.toPick[0]).toEqual(
      expect.objectContaining({ code: 'AMBIGUOUS_PRINTING', message: 'OGN 010 matches more than one card. Pick one.' }),
    );
    expect(r.toPick[0].suggestions.map((s) => [s.displayName, s.preselected])).toEqual([
      ['Gust', false],
      ['Hextech Ray', false],
    ]);
    expect(applyPicks(r, new Map([[0, 'hextech ray']])).cards).toEqual({
      'hextech ray': { quantity: 2, byPrinting: { p_hr_010: 2 } },
    });
  });

  it('IMP-067: a name that is exactly one of the code\'s cards settles an ambiguous code', () => {
    const r = resolve('2 Gust OGN 010');
    expect(r.cards).toEqual({ gust: { quantity: 2, byPrinting: { p_gust_010: 2 } } });
    expect(r.toPick).toEqual([]);
  });

  it('IMP-069 (a) / IMP-026: an unknown code with a near-miss name waits for a pick and says the name was used', () => {
    const r = resolve('2 Lightnig Rush RAD 999');
    expect(r.toPick[0].message).toBe(
      `RAD 999 isn't in the card data, so the card name was used. No card is named "Lightnig Rush". Pick the card you meant.`,
    );
    expect(applyPicks(r, new Map([[0, 'lightning rush']])).cards).toEqual({
      'lightning rush': { quantity: 2, byPrinting: {} },
    });
  });

  it('IMP-027: unpicked lines are not imported; taking a pick back removes its copies; the same pick twice counts once', () => {
    const r = resolve('1 Gust\n3 Lightnig Rush\n2 Hextek Rai');
    expect(applyPicks(r, new Map()).cards).toEqual({ gust: { quantity: 1, byPrinting: {} } });
    const one = new Map([[0, 'lightning rush']]);
    const picked = applyPicks(r, one);
    expect(picked.copies).toBe(4);
    // same pick again: the map holds one pick per line, so nothing doubles
    one.set(0, 'lightning rush');
    expect(applyPicks(r, one).copies).toBe(4);
    // removal ("Leave it out")
    one.delete(0);
    expect(applyPicks(r, one).cards).toEqual({ gust: { quantity: 1, byPrinting: {} } });
    // the resolved import itself is never changed
    expect(r.cards).toEqual({ gust: { quantity: 1, byPrinting: {} } });
    expect(r.copies).toBe(1);
  });

  it('IMP-027: a pick that is not one of the line\'s suggestions is ignored (no guessing)', () => {
    const r = resolve('3 Lightnig Rush');
    expect(applyPicks(r, new Map([[0, 'gust']])).cards).toEqual({});
    expect(applyPicks(r, new Map([[5, 'lightning rush']])).cards).toEqual({});
  });

  it('IMP-047: a picked line merges with the same card on other lines', () => {
    const r = resolve('2 Lightning Rush RAD 001/167\n3 Lightnig Rush');
    const picked = applyPicks(r, new Map([[0, 'lightning rush']]));
    expect(picked.cards).toEqual({ 'lightning rush': { quantity: 5, byPrinting: { p_lr_001: 2 } } });
    expect(addToCollection(null, picked, '2026-12-06T00:00:00.000Z').cards['lightning rush'].quantity).toBe(5);
  });

  it('IMP-028: "Accept all pre-selected" fills only lines with a pre-selected suggestion and keeps the user\'s picks', () => {
    const r = resolve('3 Lightnig Rush\n1 Hextech Rayy\n2 Hextek Rai\n1 Kennen');
    const preselected = r.toPick.map((l) => l.suggestions.some((s) => s.preselected));
    expect(preselected).toEqual([true, true, false, false]);
    const all = pickAllPreselected(r.toPick, new Map([[1, 'gust']]));
    expect([...all]).toEqual([
      [1, 'gust'],
      [0, 'lightning rush'],
    ]);
  });
});

describe('H-1412 AC11: Legend friendlyName in the Owned Cards Import (live snapshot)', () => {
  const live = catalogFromSnapshot(committedSnapshot as unknown as CardSnapshotFile)!;

  it("CARD-039 / IMP-025 H-1412: Evelynn, Agony's Embrace, Agony's Embrace and agonys embrace all count for agonys embrace", () => {
    const r = resolve("1 Evelynn, Agony's Embrace\n1 Agony's Embrace\n1 agonys embrace", live);
    expect(r.toPick).toEqual([]);
    expect(r.cards).toEqual({ 'agonys embrace': { quantity: 3, byPrinting: {} } });
  });

  it('IMP-029 H-1412: a bare Kennen also matches the Legend by its friendlyName, so three cards are offered', () => {
    const r = resolve('1 Kennen', live);
    expect(r.toPick[0]).toEqual(expect.objectContaining({ code: 'AMBIGUOUS_NAME', more: 0 }));
    expect(r.toPick[0].suggestions.map((s) => [s.cardKey, s.displayName])).toEqual([
      ['heart of the tempest', 'Kennen, Heart of the Tempest'],
      ['kennen keeper of balance', 'Kennen, Keeper of Balance'],
      ['kennen storm of shuriken', 'Kennen, Storm of Shuriken'],
    ]);
  });
});
