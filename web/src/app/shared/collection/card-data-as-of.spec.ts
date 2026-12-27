import committedSnapshot from '../../../../../data/cards.json';
import { cardDataAsOf, catalogDate } from './card-data-as-of';

describe('SPEC-007 COLL-124 cardDataAsOf (pure; SPEC-001 CARD-068 0.6.6 split at the first "+")', () => {
  it('COLL-124 (c) / CARD-068: the live catalogVersion 0.3+2026-12-07T17:46:38.192749+00:00 gives 2026-12-07, split at the first "+"', () => {
    expect(catalogDate('0.3+2026-12-07T17:46:38.192749+00:00')).toBe('2026-12-07');
    expect(cardDataAsOf('0.3+2026-12-07T17:46:38.192749+00:00')).toBe('Card data as of December 7, 2026');
  });

  it('COLL-124 (c) / CARD-062: the committed data/cards.json (lastUpdated verbatim, +00:00 form) shows December 16, 2026', () => {
    expect(committedSnapshot.source.lastUpdated).toBe('2026-12-16T18:33:16.417778+00:00');
    expect(cardDataAsOf(committedSnapshot.catalogVersion)).toBe('Card data as of December 16, 2026');
  });

  it('AC 57 / COLL-124 (b) (c): 0.2+2026-12-07 and 0.2+2026-12-07T09:30:00Z read as the calendar date, no time zone shift', () => {
    expect(cardDataAsOf('0.2+2026-12-07')).toBe('Card data as of December 7, 2026');
    expect(cardDataAsOf('0.2+2026-12-07T09:30:00Z')).toBe('Card data as of December 7, 2026');
    expect(cardDataAsOf('0.3+2026-01-01T00:00:00.000000+14:00')).toBe('Card data as of January 1, 2026');
  });

  it('AC 57 / COLL-124 (d): no real YYYY-MM-DD date after the first "+" gives null (the line is left out, never "unknown")', () => {
    for (const v of ['0.2+1733600000', '0.2+2026-02-30', 'generated', 'test-data-150', 'sample', '', null, undefined, '0.3+', '2026-12-07']) {
      expect(cardDataAsOf(v)).toBeNull();
    }
  });
});
