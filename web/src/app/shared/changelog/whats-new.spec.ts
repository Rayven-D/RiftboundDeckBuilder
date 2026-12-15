/**
 * SPEC-012 v0.3.0 section H (H-1507): the What's new decision as pure functions, with the spec's test data (ACs 14 to
 * 23): `0.0.8` undated on top of `0.0.7` (2026-12-20, Price lists), `0.0.6`, `0.0.5`, down to `0.0.1`.
 */
import { SPEC_WHATS_NEW_DATA, testEntry } from './testing/whats-new-data';
import { isNewerRelease, mergeSeenRelease, newestDatedRelease, seenRelease, whatsNewFor } from './whats-new';

const SPEC_DATA = SPEC_WHATS_NEW_DATA;
const entry = testEntry;

const titles = (w: ReturnType<typeof whatsNewFor>) => w?.entries.map((e) => e.title) ?? [];

describe("What's new decision (SPEC-012 LOG-081, LOG-084 (c), LOG-086 (b))", () => {
  it('LOG-081 the newest dated release skips the undated entry; none when no entry is dated or valid', () => {
    expect(newestDatedRelease(SPEC_DATA)?.version).toBe('0.0.7');
    expect(newestDatedRelease([entry('0.0.1', null, 'Soon')])).toBeNull();
    expect(newestDatedRelease([{ version: '0.0.2', date: '2026-13-40', title: 'Bad', bullets: ['x'] }])).toBeNull();
    expect(newestDatedRelease('not an array')).toBeNull();
    expect(whatsNewFor([entry('0.0.1', null, 'Soon')], null)).toBeNull();
  });

  it('LOG-081 / Definitions "older": compared as numbers, so 0.0.9 is older than 0.0.12', () => {
    expect(isNewerRelease('0.0.12', '0.0.9')).toBe(true);
    expect(isNewerRelease('0.0.9', '0.0.12')).toBe(false);
    expect(isNewerRelease('0.0.7', '0.0.7')).toBe(false);
    expect(isNewerRelease('0.0.7', null)).toBe(true);
    expect(isNewerRelease('0.0.07', '0.0.1')).toBe(false);
  });

  it('AC 14 last seen 0.0.6: exactly one entry, Price lists (no Coming next)', () => {
    const w = whatsNewFor(SPEC_DATA, '0.0.6');
    expect(w?.version).toBe('0.0.7');
    expect(titles(w)).toEqual(['Price lists']);
  });

  it('AC 15 last seen 0.0.7: no dialog; 0.0.9 (a newer build elsewhere): no dialog', () => {
    expect(whatsNewFor(SPEC_DATA, '0.0.7')).toBeNull();
    expect(whatsNewFor(SPEC_DATA, '0.0.9')).toBeNull();
  });

  it('AC 19 last seen 0.0.4: Price lists, Sign in with a password, Scan your cards, in that order, nothing older', () => {
    expect(titles(whatsNewFor(SPEC_DATA, '0.0.4'))).toEqual(['Price lists', 'Sign in with a password', 'Scan your cards']);
  });

  it('AC 19 no lastSeenRelease (an account from before v0.3.0): Price lists only', () => {
    expect(titles(whatsNewFor(SPEC_DATA, null))).toEqual(['Price lists']);
    expect(titles(whatsNewFor(SPEC_DATA, undefined))).toEqual(['Price lists']);
  });

  it('LOG-084 (c) a stored value not in the LOG-031 form counts as missing', () => {
    for (const bad of ['0.0.07', '1.0.0', '', 7, '0.0.0']) {
      expect(seenRelease(bad)).toBeNull();
      expect(titles(whatsNewFor(SPEC_DATA, bad))).toEqual(['Price lists']);
    }
  });

  it('LOG-086 (b) / LOG-024 an entry that fails the run-time check never shows', () => {
    const data = [SPEC_DATA[1], { version: '0.0.6', date: '2026-12-13', title: '', bullets: [] }, SPEC_DATA[3]];
    expect(titles(whatsNewFor(data, '0.0.4'))).toEqual(['Price lists', 'Scan your cards']);
  });

  it('LOG-089 / SYNC-188 (b) an account read keeps a newer pending dismissal, and takes the cloud value otherwise', () => {
    expect(mergeSeenRelease('0.0.7', true, '0.0.6')).toEqual({ value: '0.0.7', pending: true });
    expect(mergeSeenRelease('0.0.7', true, '0.0.7')).toEqual({ value: '0.0.7', pending: false });
    expect(mergeSeenRelease('0.0.7', true, '0.0.9')).toEqual({ value: '0.0.9', pending: false });
    expect(mergeSeenRelease('0.0.7', false, '0.0.6')).toEqual({ value: '0.0.6', pending: false });
    expect(mergeSeenRelease(null, false, undefined)).toEqual({ value: null, pending: false });
    expect(mergeSeenRelease(null, false, '0.0.07')).toEqual({ value: null, pending: false });
  });
});
