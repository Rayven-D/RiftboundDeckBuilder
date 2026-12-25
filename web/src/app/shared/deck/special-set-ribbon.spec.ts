/**
 * SPEC-007 0.50 COLL-135 (m), COLL-140 (2) (H-1769 part B): the chip of a special set's printing and of a promo stand-in,
 * and which stand-ins are foil only. Invented stand-in list on the committed card data.
 */
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { withStandIns } from '../cards/stand-ins';
import { ENTRIES, REAL, listDoc } from '../cards/testing/stand-in-fixtures';
import { hasNonFoilVersion } from '../collection/foil-option';
import { VARIANT_CHIP_TEXT, variantChipKey } from './variant-chip';

const { printings } = withStandIns(REAL, listDoc()).view;
const chip = (id: string, mark: 'f' | 'p' | 'fp' | null = null) => {
  const key = variantChipKey(printings[id].recordTypes, printings[id].variant.kind, mark);
  return key && VARIANT_CHIP_TEXT[key];
};

describe('SPEC-007 COLL-135 (m): the chip of a stand-in (H-1769)', () => {
  it('COLL-135 (m) / AC 107: a special set shows its code, also on a foil, promo or promo foil tile', () => {
    for (const [id, code] of [['SGN-001/003', 'SGN'], ['T1A-001/005', 'T1A'], ['T1S-001/005', 'T1S'], ['KDA-001*/005', 'KDA']])
      for (const mark of [null, 'f', 'p', 'fp'] as const) expect(chip(id, mark), `${id} ${mark}`).toBe(code);
  });

  it('COLL-135 (m) (7) / AC 108: a promo stand-in shows PROMO, not AA; a foil copy of it too', () => {
    expect(chip('OGN-276a/298')).toBe('PROMO');
    expect(chip('OGN-276a/298', 'f')).toBe('PROMO');
    expect(chip('OGN-007b/298')).toBe('PROMO');
  });

  it('COLL-135 (k), (l): the other stand-ins and Riot’s printings keep their chips', () => {
    expect(chip('RAD-171*/167')).toBe('SIG');
    expect(chip('SFD-R01')).toBeNull();
    expect(chip('SFD-R01', 'f')).toBe('FOIL');
    expect(chip('RAD-176/167')).toBe('ON');
  });
});

describe('SPEC-007 COLL-140: which stand-ins are foil only (H-1769)', () => {
  const doc = (p: TcgPriceDoc['p']) => ({ p }) as TcgPriceDoc;

  it('COLL-140 (2) / AC 107, AC 108: with prices off: special sets, promo-flagged and suffix B stand-ins have no non-foil version; suffix C and a base stand-in have', () => {
    const nonFoil = (id: string) => hasNonFoilVersion(printings[id], null);
    for (const id of ['SGN-001/003', 'T1A-001/005', 'T1S-001/005', 'KDA-001*/005', 'KDA-005/005', 'OGN-276a/298', 'RAD-164a/167', 'OGN-007b/298', 'RAD-171*/167']) expect(nonFoil(id), id).toBe(false);
    for (const id of ['UNL-R01c', 'SFD-R01']) expect(nonFoil(id), id).toBe(true);
    const flagged = withStandIns(REAL, listDoc({ s: { 'OGN-007b/298': { ...ENTRIES['OGN-007b/298'], promo: true } } })).view.printings;
    expect(hasNonFoilVersion(flagged['OGN-007b/298'], null)).toBe(false);
  });

  it('COLL-140 (1), PRICE-144: with prices on the stand-in’s own entry decides; an entry with no price falls back to rule (2)', () => {
    const T1S = 'T1S-001/005';
    expect(hasNonFoilVersion(printings[T1S], doc({ [T1S]: { id: 1, n: 2 } }))).toBe(true);
    expect(hasNonFoilVersion(printings[T1S], doc({ [T1S]: { id: 1, f: 2 } }))).toBe(false);
    expect(hasNonFoilVersion(printings[T1S], doc({ [T1S]: { id: 1 } }))).toBe(false);
    expect(hasNonFoilVersion(printings['SFD-R01'], doc({ 'SFD-R01': { id: 1, f: 2 } }))).toBe(false);
  });
});
