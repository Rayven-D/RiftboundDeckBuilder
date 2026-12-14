import { barHeading, computeDeckStats, deckDomainsLine, roundHalfUp1, segmentLine, statsHaveNoData, statsShowable, statsSummary, STATS_TEXT, type DeckStats } from './deck-stats';
import { statsCard, statsFixtureCatalog, statsFixtureDeck } from './deck-stats-fixtures';
import type { DeckCard } from './types';

const cat = statsFixtureCatalog();
const deck = statsFixtureDeck();
const stats = () => computeDeckStats(deck, cat.cards);
const bar = (s: DeckStats, label: string) => s.bars.find((b) => (b.plus ? '8+' : String(b.level)) === label)!;
const segs = (s: DeckStats, label: string) => bar(s, label).segments.map((x) => [x.label, x.copies]);

describe('SPEC-005 OWN-130…132 deck stats: counted set, energy bars, domain segments (AC 54)', () => {
  it('OWN-130 counts the Main Deck plus the Chosen Champion by qty (13), not Legend, Sideboard, Runes, Battlefields', () => {
    expect(stats().counted).toBe(13);
  });

  it('OWN-131 bars read 0: 2, 1: 3, 2: 4, 3: 2, 4: 1, 5–7: 0, 8+: 1, with the 0 bar first', () => {
    const s = stats();
    expect(s.bars.map((b) => [b.plus ? '8+' : String(b.level), b.copies])).toEqual([
      ['0', 2], ['1', 3], ['2', 4], ['3', 2], ['4', 1], ['5', 0], ['6', 0], ['7', 0], ['8+', 1],
    ]);
  });

  it('OWN-132 bar 2 splits Fury 1, Calm 2, "Fury + Calm" 1 in that order (the dual card is its own segment)', () => {
    expect(segs(stats(), '2')).toEqual([['Fury', 1], ['Calm', 2], ['Fury + Calm', 1]]);
    expect(bar(stats(), '2').segments[2].kind).toBe('dual');
  });

  it('OWN-132 bar 3 is one "No domain" segment; bar 8+ is one Chaos segment outside the deck domains', () => {
    const s = stats();
    expect(segs(s, '3')).toEqual([['No domain', 2]]);
    expect(bar(s, '8+').segments).toEqual([{ kind: 'outside', domains: ['Chaos'], label: 'Chaos', copies: 1, outsideDeck: true }]);
  });

  it('OWN-131 (b) removing G drops the 0 bar; 1 to 8+ remain with 5, 6, 7 empty', () => {
    const s = computeDeckStats({ ...deck, main: deck.main.filter((e) => e.cardKey !== 'st-g') }, cat.cards);
    expect(s.bars.map((b) => b.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(s.bars.filter((b) => b.copies === 0).map((b) => b.level)).toEqual([5, 6, 7]);
    expect(bar(s, '5').segments).toEqual([]);
  });

  it('OWN-131 (d) a null, negative or fractional energy is in no bar and counts as no energy', () => {
    const extra = [statsCard({ key: 'n1', name: 'N1', energy: null }), statsCard({ key: 'n2', name: 'N2', energy: -1 }), statsCard({ key: 'n3', name: 'N3', energy: 1.5 })];
    const c = statsFixtureCatalog(extra);
    const s = computeDeckStats({ legend: null, champion: null, main: extra.map((x) => ({ cardKey: x.cardKey, name: x.name, qty: 1 })) }, c.cards);
    expect(s.noEnergy).toBe(3);
    expect(s.bars.every((b) => b.copies === 0)).toBe(true);
  });

  it('OWN-132 (c) order: deck domains, dual, No domain, other sets alphabetical, Unknown domain last', () => {
    const extra = [
      statsCard({ key: 'u', name: 'U', energy: 1, domains: null }),
      statsCard({ key: 'o', name: 'O', energy: 1, domains: ['Order'] }),
      statsCard({ key: 'mc', name: 'MC', energy: 1, domains: ['Mind', 'Chaos'] }),
      statsCard({ key: 'n', name: 'N', energy: 1, domains: [] }),
      statsCard({ key: 'cf', name: 'CF', energy: 1, domains: ['Calm', 'Fury'] }),
      statsCard({ key: 'c', name: 'C', energy: 1, domains: ['Calm'] }),
      statsCard({ key: 'f', name: 'F', energy: 1, domains: ['Fury'] }),
    ];
    const c = statsFixtureCatalog(extra);
    const s = computeDeckStats({ legend: { cardKey: 'st-legend', name: 'L', qty: 1 }, champion: null, main: extra.map((x) => ({ cardKey: x.cardKey, name: x.name, qty: 1 })) }, c.cards);
    expect(s.distribution.map((x) => x.label)).toEqual(['Fury', 'Calm', 'Fury + Calm', 'No domain', 'Chaos + Mind', 'Order', 'Unknown domain']);
    expect(s.distribution.filter((x) => x.outsideDeck).map((x) => x.label)).toEqual(['Chaos + Mind', 'Order']);
  });
});

describe('SPEC-005 OWN-133 tooltip text (AC 55)', () => {
  it('OWN-133 (b) bar 2 reads "Energy 2: 4 cards" and the exact ratios', () => {
    const b = bar(stats(), '2');
    expect(barHeading(b)).toBe('Energy 2: 4 cards');
    expect(b.segments.map((x) => segmentLine(x, b.copies))).toEqual(['Fury: 1 of 4 (25%)', 'Calm: 2 of 4 (50%)', 'Fury + Calm: 1 of 4 (25%)']);
  });

  it('OWN-133 (b) an empty bar reads "Energy 5: 0 cards"; 8+ and singular "1 card"; outside note appended', () => {
    const s = stats();
    expect(barHeading(bar(s, '5'))).toBe('Energy 5: 0 cards');
    expect(barHeading(bar(s, '8+'))).toBe('Energy 8+: 1 card');
    expect(segmentLine(bar(s, '8+').segments[0], 1)).toBe('Chaos: 1 of 1 (100%), off-domain'); // H-1422 E16
  });
});

describe('SPEC-005 OWN-134 average might (AC 56)', () => {
  it('OWN-134 AC 54 deck: 28 / 13 = 2.15… → 2.2 (no might counts as 0, still in N)', () => {
    expect(stats().averageMight).toBe(2.2);
    expect(STATS_TEXT.mightNote(13)).toBe('Over 13 cards.'); // H-1422 E15
    expect(STATS_TEXT.mightNote(1)).toBe('Over 1 card.');
  });

  const mk = (mights: (number | null)[]) => {
    const cards = mights.map((m, i) => statsCard({ key: `m${i}`, name: `M${i}`, energy: 1, might: m }));
    const c = statsFixtureCatalog(cards);
    return computeDeckStats({ legend: null, champion: null, main: cards.map((x) => ({ cardKey: x.cardKey, name: x.name, qty: 1 })) }, c.cards).averageMight;
  };

  it('OWN-134 (b) 1, 2, 2, null → 1.3 (half up); 3, 3 → 3 shown as "3.0"', () => {
    expect(mk([1, 2, 2, null])).toBe(1.3);
    expect(mk([3, 3])).toBe(3);
    expect(mk([3, 3])!.toFixed(1)).toBe('3.0');
    expect(roundHalfUp1(1.25)).toBe(1.3);
    expect(roundHalfUp1(28 / 13)).toBe(2.2);
  });

  it('OWN-134 (d) every might null → null ("Not in the card data yet.", not 0.0)', () => {
    expect(mk([null, null])).toBeNull();
    expect(STATS_TEXT.noMight).toBe('Not in the card data yet.');
  });
});

describe('SPEC-005 OWN-135 domain distribution (AC 57)', () => {
  it('OWN-135 rows Fury 5, Calm 4, Fury + Calm 1, No domain 2, Chaos 1 (outside) over 13 copies; Fury counts the Champion', () => {
    const s = stats();
    expect(s.distribution.map((x) => [x.label, x.copies, x.outsideDeck])).toEqual([
      ['Fury', 5, false], ['Calm', 4, false], ['Fury + Calm', 1, false], ['No domain', 2, false], ['Chaos', 1, true],
    ]);
    expect(s.distribution.map((x) => Math.round((x.copies / s.counted) * 100))).toEqual([38, 31, 8, 15, 8]);
  });

  it('OWN-135 / CARD-029 a null domain is "Unknown domain", separate from "No domain"', () => {
    const c = statsFixtureCatalog([statsCard({ key: 'q', name: 'Q', energy: 1, domains: null })]);
    const s = computeDeckStats({ ...deck, main: [...deck.main, { cardKey: 'q', name: 'Q', qty: 1 }] }, c.cards);
    expect(s.distribution.map((x) => x.label)).toContain('Unknown domain');
    expect(s.distribution.map((x) => x.label)).toContain('No domain');
  });

  it('OWN-132 (e) no Legend: deck domains unknown, every known set its own row alphabetically, no outside note', () => {
    const s = computeDeckStats({ ...deck, legend: null }, cat.cards);
    expect(s.deckDomains).toBeNull();
    expect(deckDomainsLine(s.deckDomains)).toBe('Deck domains unknown: this deck has no known Legend.');
    expect(s.distribution.map((x) => x.label)).toEqual(['No domain', 'Calm', 'Calm + Fury', 'Chaos', 'Fury']);
    expect(s.distribution.some((x) => x.outsideDeck)).toBe(false);
    expect(deckDomainsLine(['Fury', 'Calm'])).toBe('Deck domains: Fury and Calm');
  });
});

describe('SPEC-005 OWN-137 states and OWN-138 one computation (AC 58)', () => {
  it('OWN-137 (a) only a Legend and Runes: nothing counted', () => {
    const s = computeDeckStats({ legend: deck.legend, champion: null, main: [] }, cat.cards);
    expect(s.counted).toBe(0);
    expect(s.averageMight).toBeNull();
    expect(statsSummary(s)).toEqual({ text: 'No Main Deck cards yet.', chip: null });
  });

  it('OWN-137 (c) 3 counted cards not in the card data are in no figure', () => {
    const missing: DeckCard = { cardKey: 'not-a-card', name: 'Ghost', qty: 3 };
    const s = computeDeckStats({ ...deck, main: [...deck.main, missing] }, cat.cards);
    expect(s.notInCatalog).toBe(3);
    expect(s.counted).toBe(13);
    expect(STATS_TEXT.notInCatalog(3)).toBe('3 cards not counted.'); // H-1422 E15
    expect(STATS_TEXT.notInCatalog(1)).toBe('1 card not counted.');
    expect(STATS_TEXT.noEnergy(2)).toBe('2 cards have no energy.');
    expect(STATS_TEXT.noEnergy(1)).toBe('1 card has no energy.');
  });

  it('OWN-139 the live payload (no energy, might or domains): all no energy, no might, one Unknown domain row', () => {
    const live = Object.fromEntries(Object.values(cat.cards).map((c) => [c.cardKey, { ...c, domains: null, stats: { energy: null, might: null, cost: null, power: null } }]));
    const s = computeDeckStats(deck, live);
    expect(s.noEnergy).toBe(s.counted);
    expect(s.averageMight).toBeNull();
    expect(s.deckDomains).toBeNull();
    expect(s.distribution.map((x) => x.label)).toEqual(['Unknown domain']);
    // H-1422 E15 / DECK-C13: no stat can show, so the section is one line and the compact card hides.
    expect(statsHaveNoData(s)).toBe(true);
    expect(statsShowable(s)).toBe(false);
    expect(statsSummary(s)).toEqual({ text: "Stats need card data that isn't loaded yet.", chip: null });
    expect(statsHaveNoData(stats())).toBe(false);
    expect(statsShowable(stats())).toBe(true);
    expect(statsShowable(null)).toBe(false);
  });

  it('OWN-138 (a) reads only the zones and the catalog; the summary line', () => {
    expect(computeDeckStats({ legend: deck.legend, champion: deck.champion, main: deck.main }, cat.cards)).toEqual(stats());
    expect(statsSummary(stats())).toEqual({ text: '13 cards', chip: 'Average might 2.2' }); // OWN-170: the average is a chip
    expect(statsSummary(null)).toEqual({ text: "Stats need card data that isn't loaded yet.", chip: null });
  });

  it('DECK-145 / SPEC-006 AC 60 adding one Gust: Energy 1 = 4 (Fury 4 of 4), Fury 6 cards, average 28 / 14 = 2.0', () => {
    const s = computeDeckStats({ ...deck, main: [...deck.main, { cardKey: 'st-gust', name: 'Gust', qty: 1 }] }, cat.cards);
    expect(bar(s, '1').copies).toBe(4);
    expect(segmentLine(bar(s, '1').segments[0], 4)).toBe('Fury: 4 of 4 (100%)');
    expect(s.distribution[0]).toMatchObject({ label: 'Fury', copies: 6 });
    expect(s.averageMight).toBe(2);
  });
});
