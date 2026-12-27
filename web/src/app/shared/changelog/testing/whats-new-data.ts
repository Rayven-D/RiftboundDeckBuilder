import type { ChangelogEntry } from '../changelog';

const entry = (version: string, date: string | null, title: string, bullets = [`${title} bullet.`]): ChangelogEntry => ({
  version,
  date,
  title,
  bullets,
});

/**
 * SPEC-012 ACs 14 to 23 test data (H-1507): `0.0.8` undated (`Coming next`) on top of `0.0.7` (2026-12-20, `Price
 * lists`), `0.0.6` (`Sign in with a password`), `0.0.5` (`Scan your cards`), down to `0.0.1`. Newest dated: `0.0.7`.
 */
export const SPEC_WHATS_NEW_DATA: ChangelogEntry[] = [
  entry('0.0.8', null, 'Coming next'),
  entry('0.0.7', '2026-12-20', 'Price lists', ['See what your missing cards cost.', 'Prices update once a week.']),
  entry('0.0.6', '2026-12-13', 'Sign in with a password'),
  entry('0.0.5', '2026-12-13', 'Scan your cards'),
  entry('0.0.4', '2026-12-10', 'Friends, trades and real cards'),
  entry('0.0.3', '2026-12-01', 'Three'),
  entry('0.0.2', '2026-11-28', 'Two'),
  entry('0.0.1', '2026-11-27', 'Accounts are here'),
];

export const testEntry = entry;

/** SPEC-012 test entry T of ACs 25 to 37 (H-1980): one feature with a short line, one without. */
export const FEATURE_ENTRY = {
  version: '0.0.2',
  date: '2026-12-20',
  title: 'Test release',
  features: [
    { title: 'Add cards faster', short: 'By deck or by set', lines: ['First line.', 'Second line.'] },
    { title: 'Test your opening hand', lines: ['Only line.'] },
  ],
  bullets: ['General app improvements and bug fixes'],
} satisfies ChangelogEntry;

/** T above the first release, so an account on `0.0.1` gets T alone in the dialog. */
export const FEATURE_DATA: ChangelogEntry[] = [FEATURE_ENTRY, entry('0.0.1', '2026-11-27', 'Accounts are here')];
