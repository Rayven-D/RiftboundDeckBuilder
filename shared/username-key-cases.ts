// Test data only (pure, no imports): SPEC-010 AC 103 username-key cases (SYNC-167). The same list runs against the
// client build (web/src/app/shared/account/username-key.spec.ts) and the functions build
// (functions/test/username-key.test.ts), as AC 103 asks.

/** `usernameKey(input)` must equal `key`. */
export const USERNAME_KEY_EXPECTED: readonly { input: string; key: string }[] = [
  { input: 'RJ Smith', key: 'rj smith' },
  { input: 'rj smith', key: 'rj smith' },
  { input: 'RJ SMITH', key: 'rj smith' },
  { input: 'O\u2019Neil', key: "o'neil" },
  { input: "o'neil", key: "o'neil" },
  { input: 'Zo\u00EB', key: 'zo\u00EB' },
  { input: 'R.J. Smith', key: 'r.j. smith' },
];

/** Pairs whose keys must be equal (one name). */
export const USERNAME_KEY_SAME: readonly [string, string][] = [
  ['RJ Smith', 'rj smith'],
  ['O\u2019Neil', "O'Neil"],
  // Zoe with diaeresis precomposed and Zoe + U+0308: the key's own NFC step makes them one (AC 103).
  ['Zo\u00EB', 'Zoe\u0308'],
  ['Zo\u00EB', 'Zoe\u0308'.normalize('NFC')],
];

/** Pairs whose keys must differ (SYNC-167 (e): lower-casing is not full case folding; scripts differ). */
export const USERNAME_KEY_DIFFERENT: readonly [string, string][] = [
  ['Stra\u00DFe', 'STRASSE'],
  ['RJ Smith', 'R.J. Smith'],
  // Latin a and Cyrillic \u0430
  ['a', '\u0430'],
];
