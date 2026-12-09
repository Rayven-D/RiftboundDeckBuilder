import { describe, expect, it } from 'vitest';
import { collectorKey } from '../src/domain/collector.ts';

describe('CARD-037 collectorKey', () => {
  it('plain form, leading zeros and suffix', () => {
    expect(collectorKey(' 007a')).toEqual({ key: '7', block: null, number: 7, suffix: 'A', form: 'plain' });
    expect(collectorKey('001').key).toBe(collectorKey('1').key);
    expect(collectorKey('01').key).toBe('1');
  });
  it('block form', () => {
    expect(collectorKey('sp1/005')).toEqual({ key: 'SP1/5', block: 'SP1', number: 5, suffix: null, form: 'block' });
    expect(collectorKey('SP1/005').key).toBe(collectorKey('sp1/5').key);
  });
  it('fraction form ignores the total', () => {
    expect(collectorKey('300/250')).toEqual({ key: '300', block: null, number: 300, suffix: null, form: 'fraction' });
    expect(collectorKey('005/298').key).toBe('5');
  });
  it('leading # is removed', () => {
    expect(collectorKey('#12').key).toBe('12');
  });
  it('CARD-037 (e) prefixed form: runes and tokens', () => {
    expect(collectorKey('R01a')).toEqual({ key: 'R1', block: 'R', number: 1, suffix: 'A', form: 'prefixed' });
    expect(collectorKey('T01')).toEqual({ key: 'T1', block: 'T', number: 1, suffix: null, form: 'prefixed' });
    expect(collectorKey('t1').key).toBe(collectorKey('T01').key);
  });
  it('CARD-037: every live id form parses with a, b or e', () => {
    expect(collectorKey('205a/298')).toMatchObject({ key: '205', suffix: 'A', form: 'fraction' });
    expect(collectorKey('310*/298')).toMatchObject({ key: '310', suffix: '*', form: 'fraction' });
    expect(collectorKey('SP2/005')).toMatchObject({ key: 'SP2/5', form: 'block' });
  });
  it('anything else is a code', () => {
    expect(collectorKey('promo-x')).toEqual({ key: '#PROMO-X', block: null, number: null, suffix: null, form: 'code' });
  });
  it('star suffix', () => {
    expect(collectorKey('12*').suffix).toBe('*');
  });
});
