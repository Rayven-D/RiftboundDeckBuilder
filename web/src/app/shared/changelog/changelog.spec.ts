/** SPEC-012 Changelog: the data test over changelog.json (LOG-041, AC 7) and the pure entry rules. */
import changelog from '../../core/changelog/changelog.json';
import {
  type ChangelogEntry,
  entryErrors,
  formatReleaseDate,
  hasHashLikeToken,
  isIsoDate,
  showableEntries,
  validateChangelog,
  versionNumber,
} from './changelog';

const entry = (over: Partial<ChangelogEntry> = {}): ChangelogEntry => ({
  version: '0.0.1',
  date: '2026-11-27',
  title: 'Accounts are here',
  bullets: ['Pages open faster.'],
  ...over,
});

describe('SPEC-012 changelog.json (LOG-041 data test)', () => {
  it('LOG-041 / AC 7 the shipped file passes every rule, with 0.0.1 dated by the sign-in release', () => {
    expect(validateChangelog(changelog)).toEqual([]);
  });

  it('LOG-041 / LOG-052 / AC 7 the same file before release, with a null date on the newest entry only, also passes every rule', () => {
    expect(validateChangelog(changelog.map((e, i) => (i === 0 ? { ...e, date: null } : e)))).toEqual([]);
  });

  it('LOG-055 / LOG-056 / LOG-059 / AC 11 / AC 13 the file ships the 0.0.9 release (2026-12-23) on top, word for word, then the 0.0.8 release (2026-12-18), then the 0.0.7 release (2026-12-15), the 0.0.6 release (2026-12-13), the 0.0.5 release (2026-12-13), the 0.0.4 release (2026-12-10), the dated release 0.0.3 above the Decks release 0.0.2 (2026-11-26) and the sign-in release 0.0.1 (2026-11-25)', () => {
    expect(changelog).toEqual([
      {
        version: '0.0.9',
        date: '2026-12-23',
        title: 'TCGplayer prices',
        bullets: [
          'See TCGplayer prices on your cards, decks, folders and Wishlist. Turn them on or off with Show TCGplayer prices.',
          'Prices update once a day.',
          "Foil and promo copies now remember which folder or deck they're in.",
          'The privacy notice now covers prices.',
        ],
      },
      {
        version: '0.0.8',
        date: '2026-12-18',
        title: 'Faster stack scanning',
        bullets: [
          "Scan a stack without tapping: put the next card down and it's picked up after the countdown.",
          'Scanning keeps your phone cooler.',
          'Battlefields are easier to scan.',
        ],
      },
      {
        version: '0.0.7',
        date: '2026-12-15',
        title: 'Better scanning and card details',
        bullets: [
          'The last card you scanned stays on screen. Tap Not right? to fix it, or Scan anyway to add another copy.',
          "Open card details on your friends' cards too, and move between cards with Previous and Next.",
          "Legends now show their champion's name with their title.",
          "What's new now pops up once after each update.",
          "The privacy notice now covers the latest update you've seen.",
        ],
      },
      {
        version: '0.0.6',
        date: '2026-12-13',
        title: 'Sign in with a password',
        bullets: [
          'Sign in with your email and a password. You can still email yourself a sign-in link instead.',
          'New accounts choose a password when they sign up.',
          "Signed in with email links before? You'll set a password the next time you sign in.",
          'Forgot your password? Use Forgot password? on the sign-in screen, or Set a new password in Account Information.',
          'The privacy notice now covers passwords.',
        ],
      },
      {
        version: '0.0.5',
        date: '2026-12-13',
        title: 'Scan your cards',
        bullets: [
          'Scan cards with your camera from the Add menu. Each one joins a list you can check before adding.',
          'Scanning several copies of the same card? Tap Add another.',
          'Choose which camera to use, and turn on its light if it has one.',
          'Pictures are read on your device and never sent or stored. The privacy notice now covers the camera.',
          'Radiance cards now show the right type and domains.',
        ],
      },
      {
        version: '0.0.4',
        date: '2026-12-10',
        title: 'Friends, trades and real cards',
        bullets: [
          'Add friends by username, choose what they can see, and trade cards with them. Usernames are now unique.',
          'Real card data and pictures, and an Add menu to paste a list, import a file or search for cards.',
          'Import collection exports from riftbound.gg, RiftMana and Piltover Archive, and decks from deck codes.',
          'Tag many cards at once, and use Select mode to move or remove copies.',
          'The privacy notice now covers friends and trades and names the server that sends the card pictures.',
        ],
      },
      {
        version: '0.0.3',
        date: '2026-12-01',
        title: 'Build and edit your decks',
        bullets: [
          'Build decks with New deck and the editor, see deck stats, and open any saved version or start a New deck from this version.',
          'Search and filter your Collection, and keep copies in the Card Inbox or folders. Move them and see which decks your copies are in.',
          "Keep a Wishlist of cards you want, and add a deck's missing cards to it with Add to wishlist.",
          'Dialogs close with Back or Escape, and open as bottom sheets on phones.',
          'The privacy notice and the Delete account box now say that folders and your wishlist are deleted with your account.',
        ],
      },
      {
        version: '0.0.2',
        date: '2026-11-26',
        title: 'Decks are here',
        bullets: [
          'Import a deck list and check it before you save: fix lines, answer a few questions and see a rule check.',
          "Each deck shows how many of its cards you own, and can copy the list of cards you're missing.",
          "Lock a card's copies to one deck so your other decks don't count them. A deck locks itself once every card is locked.",
          'Removing cards from your collection asks first if it would unlock any of your decks.',
          'Your changes now sync right away when you import, add, lock or unlock, and notices now appear at the top of the screen.',
        ],
      },
      {
        version: '0.0.1',
        date: '2026-11-25',
        title: 'Accounts are here',
        bullets: [
          'Create a free account with just your email. We send you a sign-in link, no password needed.',
          'Your collection and decks are saved to your account, so they follow you to every device.',
          'Pick a username and choose a light or dark theme.',
          'Read how your data is handled in the new Privacy notice.',
          "New: this What's new page.",
        ],
      },
    ]);
  });
});

describe('SPEC-012 validateChangelog (LOG-041, AC 7)', () => {
  const v = (version: string, date: string | null = '2026-11-27') => entry({ version, date });

  it('LOG-041 (a) an empty file or a non-array is an error', () => {
    expect(validateChangelog([])).not.toEqual([]);
    expect(validateChangelog({})).not.toEqual([]);
  });

  it('LOG-041 (c) accepts strictly decreasing consecutive versions down to 0.0.1, dates never increasing', () => {
    expect(validateChangelog([v('0.0.3', null), v('0.0.2', '2026-11-28'), v('0.0.1', '2026-11-28')])).toEqual([]);
  });

  it.each<[string, ChangelogEntry[]]>([
    ['duplicate versions 0.0.2, 0.0.2', [v('0.0.2'), v('0.0.2')]],
    ['increasing versions 0.0.1, 0.0.2', [v('0.0.1'), v('0.0.2')]],
    ['a gap 0.0.3, 0.0.1', [v('0.0.3'), v('0.0.1')]],
    ['an oldest entry that is not 0.0.1', [v('0.0.3'), v('0.0.2')]],
    ['an impossible date 2026-02-30', [v('0.0.1', '2026-02-30')]],
    ['a 6-bullet entry', [entry({ bullets: ['a', 'b', 'c', 'd', 'e', 'f'] })]],
    ['a 61-character title', [entry({ title: 'x'.repeat(61) })]],
    ['a bullet containing a1b2c3d4e5', [entry({ bullets: ['Fixed in a1b2c3d4e5.'] })]],
    ['a null date on a non-first entry', [v('0.0.2', '2026-11-28'), v('0.0.1', null)]],
    ['two null dates', [v('0.0.2', null), v('0.0.1', null)]],
    ['a date that increases going down', [v('0.0.2', '2026-11-27'), v('0.0.1', '2026-11-28')]],
  ])('LOG-041 / AC 7 reports %s as an error', (_label, data) => {
    expect(validateChangelog(data).length).toBeGreaterThan(0);
  });
});

describe('SPEC-012 entry rules (LOG-031, LOG-022)', () => {
  it('LOG-031 version is exactly 0.0.X with X >= 1 and no leading zeros', () => {
    expect(versionNumber('0.0.1')).toBe(1);
    expect(versionNumber('0.0.12')).toBe(12);
    for (const bad of ['0.0.0', '0.0.01', '1.0.0', '0.1.1', '0.0.', ' 0.0.1', 0.1, null]) expect(versionNumber(bad)).toBeNull();
  });

  it('LOG-031 date is a real YYYY-MM-DD calendar date', () => {
    expect(isIsoDate('2026-11-27')).toBe(true);
    expect(isIsoDate('2028-02-29')).toBe(true);
    for (const bad of ['2026-02-30', '2027-02-29', '2026-13-01', '2026-1-01', '2026-11-27T00:00:00Z', '', null]) {
      expect(isIsoDate(bad)).toBe(false);
    }
  });

  it('LOG-022 limits: title 1 to 60, 1 to 5 bullets, each 1 to 140 characters', () => {
    expect(entryErrors(entry({ title: 'x'.repeat(60), bullets: ['y'.repeat(140), 'b', 'c', 'd', 'e'] }))).toEqual([]);
    expect(entryErrors(entry({ title: '' }))).not.toEqual([]);
    expect(entryErrors(entry({ bullets: [] }))).not.toEqual([]);
    expect(entryErrors(entry({ bullets: [''] }))).not.toEqual([]);
    expect(entryErrors(entry({ bullets: ['y'.repeat(141)] }))).not.toEqual([]);
  });

  it('LOG-041 (b) hash guard: a 7 to 40 hex token with a digit, never a plain word', () => {
    expect(hasHashLikeToken('build 5c2292c')).toBe(true);
    expect(hasHashLikeToken('a1b2c3d4e5')).toBe(true);
    expect(hasHashLikeToken('Your decks are defaced')).toBe(false); // hex letters, no digit
    expect(hasHashLikeToken('Up to 1234567 cards')).toBe(true); // all digits counts as hex
    expect(hasHashLikeToken('abc123')).toBe(false); // 6 characters
  });

  it('LOG-021 formats the calendar date in American long form with no time zone shift', () => {
    expect(formatReleaseDate('2026-11-27')).toBe('November 27, 2026');
    expect(formatReleaseDate('2026-12-04')).toBe('December 4, 2026');
    expect(formatReleaseDate('2027-01-01')).toBe('January 1, 2027');
  });

  it('LOG-024 / AC 5 showableEntries keeps valid entries in file order and skips the rest without throwing', () => {
    const valid = entry({ version: '0.0.2' });
    expect(
      showableEntries([entry({ bullets: [] }), entry({ version: '1.0.0' }), valid, null, 'x', { version: '0.0.1' }]),
    ).toEqual([valid]);
    expect(showableEntries('not an array')).toEqual([]);
    const older = entry({ version: '0.0.1' });
    expect(showableEntries([older, valid])).toEqual([older, valid]); // never re-sorted
  });
});
