/** SPEC-010 privacy notice page `/privacy` (SYNC-101, SYNC-103, SYNC-104 b, g; ACs 65, 66), H-180. */
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { PRIVACY_NOTICE_TEXT } from '../../core/privacy/privacy-notice-text';
import committedSnapshot from '../../../../../data/cards.json';
import { PrivacyPage } from './privacy-page';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const DATE_MARKER = '[set on release: date dev → main ships sign-in]';
/** SYNC-174 (b, c): "Effective" stays; the text changed since the last release (H-1892, H-1829), so "Last updated" waits for the next one's date. */
const NEXT_MARKER = '[set on release: date dev → main ships the next release]';
/** H-1420 Home finding 5: shown in What's new's date style (the source keeps the ISO dates). */
const EFFECTIVE = 'Effective November 25, 2026';
const UPDATED = `Last updated ${NEXT_MARKER}`;
/** The notice source holds the two date paragraphs stacked, a blank line between (H-1215). */
const SHIPPED_LINES = /Effective 2026-11-25\r?\n\r?\nLast updated \[set on release: date dev → main ships the next release\]/;
/** AC 66 (v0.17.2, H-249): case-sensitive strings the notice text must not contain. */
const ABSENT = ['Dallas', 'Texas', 'us-south1', 'Firestore', 'Firebase Authentication', 'Firebase Hosting', 'or system'];

async function render(notice?: string): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    imports: [PrivacyPage],
    providers: [
      provideRouter([{ path: 'changelog', children: [] }]),
      ...(notice !== undefined ? [{ provide: PRIVACY_NOTICE_TEXT, useValue: notice }] : []),
    ],
  });
  const fixture = TestBed.createComponent(PrivacyPage);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('SPEC-010 PrivacyPage (SYNC-104)', () => {
  it('SYNC-104 (b, g) / AC 65 one h1 "Privacy notice", then the effective and last-updated date line', async () => {
    const el = await render();
    expect(Array.from(el.querySelectorAll('h1')).map(text)).toEqual(['Privacy notice']);
    const dates = el.querySelectorAll('h1 + p.dates, h1 + p.dates + p.dates');
    expect(Array.from(dates).map(text)).toEqual([EFFECTIVE, UPDATED]);
    expect(text(el)).not.toContain('·');
  });

  it('SYNC-103 / AC 66 a notice still holding the release-day date marker shows it as written, nothing invented', async () => {
    const real = TestBed.inject(PRIVACY_NOTICE_TEXT);
    TestBed.resetTestingModule();
    expect(real).toMatch(SHIPPED_LINES);
    const el = await render(real.replace(SHIPPED_LINES, `Effective ${DATE_MARKER}\n\nLast updated ${DATE_MARKER}`));
    expect(text(el).split(DATE_MARKER)).toHaveLength(3); // exactly twice
    expect(text(el)).not.toMatch(/Effective \d{4}-\d{2}-\d{2}/);
  });

  it('SYNC-174 (b, c) / AC 66 / H-1420 Home finding 5 / H-1622 the page keeps the effective date 2026-11-25 as "November 25, 2026" (What\'s new\'s style); "Last updated" shows the release marker as written (the release step dates it)', async () => {
    const el = await render();
    expect(Array.from(el.querySelectorAll('p.dates')).map(text)).toEqual([EFFECTIVE, UPDATED]);
    expect(text(el).split('November 25, 2026')).toHaveLength(2); // effective date
    expect(text(el).split('[set on release')).toHaveLength(2); // only the last-updated marker
    expect(text(el)).not.toMatch(/\d{4}-\d{2}-\d{2}/); // no ISO date shown
  });

  it('SPEC-021 / SYNC-187 (H-1622) the page carries Privacy Notice 0.12, 0.15 for the browser and 0.16 for the price link, word for word: the stored price switch, prices from our own database with nothing sent to TCGplayer, and the browser\'s copies of the public lists of extra cards and of prices', async () => {
    const all = text(await render());
    expect(all).toContain('your "Show TCGplayer prices" choice (on or off, nothing else), once you change it;');
    expect(all).toContain("Card prices come from our own database, not from TCGplayer: we copy TCGplayer's public prices there once a day, and showing them sends TCGplayer nothing about you. The price in a card's details is also a link to TCGplayer's website; only if you press it does your browser open TCGplayer's page, which then sees what any website sees. Card pictures are loaded straight from Riot Games' picture server");
    expect(all).toContain('Your browser also keeps a copy of a public list of extra cards and, when prices are shown, of the public price list (no personal data in either) in its local storage on this device; both stay when you sign out.');
    expect(all).not.toContain('When prices are shown, your browser also keeps');
    expect(all).not.toContain('it stays when you sign out');
  });

  it('SPEC-020 AC 28 / SCAN-084 (H-1229) the page carries Privacy Notice 0.9 word for word: the "no pictures" bullet, "Your camera" after "What we do not collect", the session-storage, chime and chosen-camera (SCAN-107, H-1266) sentences, and the "Who receives it" sentence', async () => {
    const el = await render();
    const all = text(el);
    const heads = Array.from(el.querySelectorAll('h2')).map(text);
    expect(heads.indexOf('Your camera')).toBe(heads.indexOf('What we do not collect') + 1);
    expect(all).toContain("No pictures or recordings. If you use Scan cards, your phone's or computer's camera is read on your device, only while the scan screen is open. The pictures, and the text read from them, are never sent to us or to anyone else and are never saved.");
    expect(all).toContain("Scan cards asks your browser for permission to use your camera, and only when you open it. While the scan screen is open, Rift Builder looks at the camera's pictures on your device to read the number printed on each card and match it to a card in our card list. Nothing from the camera is uploaded, saved or shared: the pictures and the text read from them exist only in your browser while you scan and are gone when you close the screen. What is kept is what you choose to add: the cards on your list, once you press Add. The text-reading tool runs from our own pages, not from another company's server, so using Scan cards sends no information to anyone but us and, for card pictures, Riot Games (see \"Who receives it\"). You can stop the camera at any time by closing the scan screen, and you can turn the permission off in your browser's settings. If you don't use Scan cards, the camera is never used.");
    expect(all).toContain("Signing out or deleting your account clears the copy of your account's data from the device. While you scan, your list of scanned cards (card identifiers and counts only) is also kept in your browser's session storage, so a reload doesn't lose it; it is removed when you add, discard, sign out or close the tab. If you turn the Scan cards chime off, that choice (on or off, nothing else) is kept in your browser's local storage on this device and stays when you sign out. If you choose a camera for Scan cards, that choice (the browser's ID for the camera, nothing else) is kept in your browser's local storage on this device and stays when you sign out.");
    expect(all).toContain("Scan cards sends nobody any camera picture; the text-reading tool is loaded from Rift Builder's own pages. No one else receives it, and no one buys it.");
  });

  it('SPEC-006 DECK-166 / SYNC-103 (12) (H-1829) the page carries the kept new-deck draft sentence word for word, as its own paragraph after the scan list one', async () => {
    const el = await render();
    const paragraphs = Array.from(el.querySelectorAll('p')).map(text);
    const at = paragraphs.indexOf(
      "While you make a new deck, your unsaved deck (its card identifiers, counts and name) is kept in your browser's session storage, so a reload doesn't lose it; it is removed when you save, discard, sign out or close the tab.",
    );
    expect(at).toBeGreaterThan(0);
    expect(paragraphs[at - 1]).toContain('While you scan, your list of scanned cards');
  });

  it('SYNC-174 (b) (H-891) the page carries the approved friends and trades text: stored data, who can read it, retention, choices', async () => {
    const all = text(await render());
    for (const s of [
      'your friends list and your friend requests (who you asked, and who asked you);',
      'what you chose to hide from friends (decks, folders and cards);',
      'trades you propose, receive, accept or decline with a friend: the cards in them and their status.',
      'Your friends can see your collection, your decks (with which copies each deck holds and whether it is locked), your folders and your wishlist, except the decks, folders and cards you hide.',
      'other than showing it to the friends you accept, so there is nothing to opt out of.',
      "A finished trade stays in your trade history and your friend's for one year after it ends, then it is deleted.",
      'shown as "Deleted account" without your username, until that year is over.',
      'Hide decks, folders or single cards from your friends, and remove a friend, at any time.',
    ]) {
      expect(all, s).toContain(s);
    }
  });

  it('SYNC-174 (f) / SPEC-010 AC 145 (H-1892) the page holds the three displayed-cards changes word for word, each in its place, with the dates as before', async () => {
    const el = await render();
    const all = text(el);
    const items = Array.from(el.querySelectorAll('li')).map(text);
    const hide = items.indexOf('what you chose to hide from friends (decks, folders and cards);');
    expect(hide).toBeGreaterThan(-1);
    expect(items[hide + 1]).toBe('the cards you pick to show your friends (up to three);');
    expect(all).toContain(
      'Everything is visible to your friends until you hide it. Your friends also see the cards you pick to show, unless you hide them or no longer have them. Friends never see your email address',
    );
    expect(all).toContain('wishlist, friends, friend requests, the cards you picked to show and username saved in it');
    expect(Array.from(el.querySelectorAll('p.dates')).map(text)).toEqual([EFFECTIVE, UPDATED]);
  });

  it('SYNC-183 (e) (H-1311) the page carries Privacy Notice 0.10: the hashed password line and "Sign-in and password reset emails are sent from"', async () => {
    const all = text(await render());
    expect(all).toContain(
      'your password, which Google keeps for us only in a scrambled (hashed) form that no one, including us, can read;',
    );
    expect(all).toContain('Sign-in and password reset emails are sent from');
    expect(all).not.toContain('Sign-in emails are sent from');
  });

  it('SYNC-101 / SYNC-103 / AC 66 the page states every checklist string the AC names', async () => {
    const el = await render();
    const all = text(el);
    for (const s of [
      'Rift Builder, an independent fan project',
      'riftbuilder.support@gmail.com',
      'IP address and user agent',
      'United States',
      '180 days',
      'Do Not Track',
      'Global Privacy Control',
      'no cookies',
      'Riot Games does not endorse or sponsor this project.',
      'under 16',
      'request logs',
      'Google (Firebase)',
      'light or dark',
      'public changelog',
      'No Riot account, Riot login or Riot account data.',
    ]) {
      expect(all, s).toContain(s);
    }
  });

  it('SYNC-104 (e) / SYNC-103 items 9, 13, 22 / AC 116 (H-1176, H-1177) the page holds the General Policies line, the picture-server sentence and the narrowed Do Not Track ending, verbatim', async () => {
    const all = text(await render());
    const L = "Rift Builder isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.";
    const jibber = 'Riot Games does not endorse or sponsor this project.';
    expect(all).toContain(jibber + ' ' + L);
    expect(all).toContain("Card pictures are loaded straight from Riot Games' picture server, map.rgpub.io, not from us. When your browser fetches them, that server sees your IP address and your browser's user agent, as any web server does. Scan cards sends nobody any camera picture; the text-reading tool is loaded from Rift Builder's own pages. No one else receives it, and no one buys it.");
    expect(all).toContain(`No other party tracks you on this site through us. Riot's picture server only sees what any web server sees when it sends you the pictures (see "Who receives it").`);
    expect(all).not.toMatch(/\[RJ|\[builder/);
  });

  it('SYNC-103 item 9 / AC 116 the host the notice names is the host of the card snapshot mediaBaseUrl', () => {
    const base = (committedSnapshot as unknown as { source: { mediaBaseUrl: string } }).source.mediaBaseUrl;
    expect(new URL(base).host).toBe('map.rgpub.io');
  });

  it('SYNC-103 item 15 the delete line names folders and the wishlist', async () => {
    expect(text(await render())).toContain(
      'This deletes your account and the collection, folders, tags, decks, locks, wishlist, friends, friend requests, the cards you picked to show and username saved in it, on every device, and cancels your open trades.',
    );
  });

  it('SYNC-103 items 5, 6, 9, 10, 12 / AC 66 (v0.17.2) the page names no city, region or Firebase product and no "system" theme', async () => {
    const all = text(await render());
    for (const s of ABSENT) {
      expect(all, s).not.toContain(s);
    }
  });

  it('SYNC-104 (e) / AC 118 the Who we are heading has id who-we-are, and no other heading does', async () => {
    const el = await render();
    const ids = Array.from(el.querySelectorAll('h2')).filter((h) => h.id);
    expect(ids).toHaveLength(1);
    expect(ids[0].id).toBe('who-we-are');
    expect(ids[0].textContent?.trim()).toBe('Who we are');
    expect(ids[0].getAttribute('tabindex')).toBe('-1'); // H-1420 Home finding 6: a focus target
  });

  it('H-1420 Home finding 6: opening /privacy#who-we-are moves focus to the "Who we are" heading', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'privacy', component: PrivacyPage }])] });
    const { RouterTestingHarness } = await import('@angular/router/testing');
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/privacy#who-we-are');
    await harness.fixture.whenStable();
    const h = harness.routeNativeElement!.querySelector<HTMLElement>('#who-we-are')!;
    expect(document.activeElement).toBe(h);
    // From /privacy itself (the footer link on this page): the same.
    h.blur();
    await harness.navigateByUrl('/privacy');
    await harness.navigateByUrl('/privacy#who-we-are');
    await harness.fixture.whenStable();
    expect(document.activeElement).toBe(harness.routeNativeElement!.querySelector('#who-we-are'));
  });

  it('SYNC-103 items 1–22 / AC 66 each item has its own heading, in the order of the draft', async () => {
    const el = await render();
    expect(Array.from(el.querySelectorAll('h2')).map(text)).toEqual([
      'Who we are',
      'What we store',
      'What Google collects for us',
      'What we do not collect',
      'Your camera', // SCAN-084 (0.8, H-1229)
      'Why we use it',
      'Legal basis (for people in the EU and UK)',
      'Who receives it',
      'Where it is stored',
      'Who can read it',
      'What your browser keeps',
      'Do Not Track and Global Privacy Control',
      'How long we keep it',
      'Your choices',
      'Your rights (people in the EU and UK)',
      'Is giving us data required?',
      'No automated decisions',
      'Children',
      'Security',
      'Changes',
      'Contact',
    ]);
  });

  it('Privacy Notice Draft approval rule: the built page shows no Confirm marker, no RJ note and no Google sign-in (SYNC-103 item 24)', async () => {
    const el = await render();
    const all = text(el);
    expect(all).not.toMatch(/Confirm/i);
    expect(all).not.toMatch(/\bRJ\b/);
    expect(all).not.toContain('research note');
    expect(all).not.toContain('AC 70');
    expect(all).not.toMatch(/Google sign-in|Sign in with Google/i);
    expect(all).not.toContain('[builder');
  });

  it('SYNC-103 item 3 the "What\'s new page" text links to /changelog in the same tab', async () => {
    const el = await render();
    const link = Array.from(el.querySelectorAll<HTMLAnchorElement>('a')).find((a) => text(a) === "the What's new page")!;
    expect(link.getAttribute('href')).toBe('/changelog');
    expect(link.getAttribute('target')).toBeNull();
    link.click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/changelog'));
  });

  it('SYNC-103 item 1 the contact address is a mailto link; text is bound as text (no HTML from the file)', async () => {
    const el = await render('# Privacy notice\n\nP <b>bold</b> [mail](mailto:a@b.c)\n');
    expect(el.querySelector('b')).toBeNull();
    expect(text(el.querySelector('p'))).toContain('<b>bold</b>');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('mailto:a@b.c');
  });
});
