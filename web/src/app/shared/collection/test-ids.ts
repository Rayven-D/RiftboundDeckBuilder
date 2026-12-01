/** SPEC-013 reserved ids, on their own so the generator and the Load / Remove plans share them. */

/** Definitions: `sampleDeckId(1…3)`, written out so this file does not import the generator. */
export const TEST_DECK_IDS: readonly string[] = [1, 2, 3].map(
  (i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
);

/** TEST-026 (c): the two test folders: "Generated Binder" and "Generated Box". */
export const TEST_FOLDER_IDS: readonly string[] = ['f_test01', 'f_test02'];

/** TEST-026 (e): a folder is a test folder iff its id is one of the two reserved ids. */
export function isTestFolder(f: { id: string }): boolean {
  return TEST_FOLDER_IDS.includes(f.id);
}
