/** SPEC-012 "What's new" page (LOG-020…LOG-029, LOG-070; ACs 4, 5, 6, 25 to 29, 33, 36). Real layout: e2e/whats-new-h1980.e2e.ts. */
import { TestBed } from '@angular/core/testing';
import { CHANGELOG_DATA } from '../../core/changelog/changelog-data';
import CHANGELOG_JSON from '../../core/changelog/changelog.json';
import { formatReleaseDate, type ChangelogEntry } from '../../shared/changelog/changelog';
import { FEATURE_DATA, FEATURE_ENTRY } from '../../shared/changelog/testing/whats-new-data';
import { WHATS_NEW_LEAD } from '../../shared/changelog/whats-new';
import { ChangelogPage } from './changelog-page';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

async function render(data?: unknown[]): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    imports: [ChangelogPage],
    providers: data ? [{ provide: CHANGELOG_DATA, useValue: data }] : [],
  });
  const fixture = TestBed.createComponent(ChangelogPage);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

const AC4 = [
  { version: '0.0.3', date: '2026-12-04', title: 'Faster Collection', bullets: ['Pages open faster.'] },
  { version: '0.0.2', date: '2026-11-28', title: 'Deck tweaks', bullets: ['Decks sort by name.', 'Deck names wrap.'] },
  { version: '0.0.1', date: null, title: 'Accounts are here', bullets: ['Sign in with your email.'] },
];

describe('SPEC-012 ChangelogPage', () => {
  it('LOG-002 / LOG-023 / H-1420 H12 one h1 "What\'s new" and no lede under it', async () => {
    const el = await render();
    expect(Array.from(el.querySelectorAll('h1')).map(text)).toEqual(["What's new"]);
    expect(el.querySelector('.page-lede')).toBeNull();
    expect(text(el)).not.toContain("What's changed in Rift Builder");
  });

  it('H-1420 H13 the meta line is the date only: no version number, no word "Version", no "·"', async () => {
    const el = await render(AC4);
    const metas = Array.from(el.querySelectorAll('ol.entries > li .meta'));
    expect(metas.map(text)).toEqual(['December 4, 2026', 'November 28, 2026', 'Coming soon']);
    expect(text(el)).not.toMatch(/Version|0\.0\.\d|·/);
  });

  it('LOG-020 / LOG-021 / LOG-070 / AC 4 entries in file order: h2 title, <time> date (H-1420 H13: no version), bullets as a nested <ul>', async () => {
    const el = await render(AC4);
    const items = Array.from(el.querySelectorAll('ol.entries > li'));
    expect(items).toHaveLength(3);
    const first = items[0];
    expect(text(first.querySelector('h2'))).toBe('Faster Collection');
    const time = first.querySelector('time')!;
    expect(time.getAttribute('datetime')).toBe('2026-12-04');
    expect(text(time)).toBe('December 4, 2026');
    expect(Array.from(first.querySelectorAll('ul > li')).map(text)).toEqual(['Pages open faster.']);
    expect(text(items[1].querySelector('h2'))).toBe('Deck tweaks');
    // AC 10: heading order h1, h2, h2, h2
    expect(Array.from(el.querySelectorAll('h1, h2, h3, h4')).map((h) => h.tagName)).toEqual(['H1', 'H2', 'H2', 'H2']);
  });

  it('LOG-070 / H-222 the nested bullet list uses filled disc markers, not the second-level hollow circle', async () => {
    const el = await render(AC4);
    const bullets = el.querySelector('ol.entries ul.bullets')!;
    expect(getComputedStyle(bullets).listStyleType).toBe('disc');
  });

  it('LOG-021 / LOG-052 / AC 4 a null date shows "Coming soon" and no <time> element', async () => {
    const el = await render(AC4);
    const last = el.querySelectorAll('ol.entries > li')[2];
    expect(text(last.querySelector('.meta'))).toContain('Coming soon');
    expect(last.querySelector('time')).toBeNull();
  });

  it('LOG-024 / AC 5 skips an entry with no bullets and one with version 1.0.0, shows the valid one, and does not throw', async () => {
    const el = await render([
      { version: '0.0.3', date: '2026-12-04', title: 'Empty', bullets: [] },
      { version: '1.0.0', date: '2026-12-01', title: 'Wrong version', bullets: ['Something.'] },
      { version: '0.0.1', date: '2026-11-27', title: 'Valid', bullets: ['Something real.'] },
    ]);
    expect(Array.from(el.querySelectorAll('h2')).map(text)).toEqual(['Valid']);
    expect(el.textContent).not.toContain('Nothing to show yet.');
  });

  it('LOG-023 / LOG-024 / AC 5 an empty array, or only bad entries, shows "Nothing to show yet."', async () => {
    for (const data of [[], [{ version: 'x' }, null]]) {
      TestBed.resetTestingModule();
      const el = await render(data);
      expect(text(el.querySelector('.empty'))).toBe('Nothing to show yet.');
      expect(el.querySelector('ol')).toBeNull();
    }
  });

  it('LOG-022 title and bullet text is plain text, never HTML', async () => {
    const el = await render([{ version: '0.0.1', date: null, title: '<b>Bold</b>', bullets: ['<img src=x>'] }]);
    expect(el.querySelector('b, img')).toBeNull();
    expect(text(el.querySelector('h2'))).toBe('<b>Bold</b>');
  });

  it('LOG-055 / LOG-059 / LOG-050 / LOG-020 / AC 6 / AC 11 / AC 13 with the shipped file the entries below 0.0.10 are 0.0.9 TCGplayer prices (December 23, 2026), 0.0.8 Faster stack scanning (December 18, 2026), 0.0.7 Better scanning and card details (December 15, 2026), 0.0.6 Sign in with a password (December 13, 2026), 0.0.5 Scan your cards (December 13, 2026), 0.0.4 (December 10, 2026), 0.0.3 (December 1, 2026), then 0.0.2 Decks are here (November 26, 2026) then 0.0.1 Accounts are here (November 25, 2026)', async () => {
    const el = await render();
    const all = Array.from(el.querySelectorAll('ol.entries > li')).slice(-9);
    expect(el.querySelectorAll('ol.entries > li')).toHaveLength(CHANGELOG_JSON.length);
    expect(text(all[0].querySelector('h2'))).toBe('TCGplayer prices');
    expect(text(all[0].querySelector('.meta'))).not.toContain('Coming soon');
    expect(all[0].querySelector('time')!.getAttribute('datetime')).toBe('2026-12-23');
    expect(all[0].querySelectorAll('ul > li')).toHaveLength(4);
    expect(text(all[1].querySelector('h2'))).toBe('Faster stack scanning');
    expect(text(all[1].querySelector('.meta'))).not.toContain('Coming soon');
    expect(all[1].querySelector('time')!.getAttribute('datetime')).toBe('2026-12-18');
    expect(all[1].querySelectorAll('ul > li')).toHaveLength(3);
    expect(text(all[2].querySelector('h2'))).toBe('Better scanning and card details');
    expect(text(all[2].querySelector('.meta'))).not.toContain('Coming soon');
    expect(all[2].querySelector('time')!.getAttribute('datetime')).toBe('2026-12-15');
    expect(all[2].querySelectorAll('ul > li')).toHaveLength(5);
    expect(text(all[3].querySelector('h2'))).toBe('Sign in with a password');
    expect(text(all[3].querySelector('.meta'))).not.toContain('Coming soon');
    expect(all[3].querySelector('time')!.getAttribute('datetime')).toBe('2026-12-13');
    expect(all[3].querySelectorAll('ul > li')).toHaveLength(5);
    expect(text(all[4].querySelector('h2'))).toBe('Scan your cards');
    expect(text(all[4].querySelector('.meta'))).not.toContain('Coming soon');
    expect(all[4].querySelector('time')!.getAttribute('datetime')).toBe('2026-12-13');
    expect(all[4].querySelectorAll('ul > li')).toHaveLength(5);
    expect(text(all[5].querySelector('h2'))).toBe('Friends, trades and real cards');
    expect(text(all[5].querySelector('.meta'))).not.toContain('Coming soon');
    expect(all[5].querySelector('time')!.getAttribute('datetime')).toBe('2026-12-10');
    expect(all[5].querySelectorAll('ul > li')).toHaveLength(5);
    expect(text(all[6].querySelector('h2'))).toBe('Build and edit your decks');
    expect(text(all[6].querySelector('.meta'))).not.toContain('Coming soon');
    expect(all[6].querySelector('time')!.getAttribute('datetime')).toBe('2026-12-01');
    const items = [all[7], all[8]];
    expect(text(items[0].querySelector('h2'))).toBe('Decks are here');
    expect(items[0].querySelector('time')!.getAttribute('datetime')).toBe('2026-11-26');
    expect(text(items[0].querySelector('time'))).toBe('November 26, 2026');
    expect(items[0].querySelectorAll('ul > li')).toHaveLength(5);
    expect(text(items[1].querySelector('h2'))).toBe('Accounts are here');
    const meta = items[1].querySelector('.meta');
    expect(text(meta)).not.toContain('Coming soon');
    const time = items[1].querySelector('time')!;
    expect(time.getAttribute('datetime')).toBe('2026-11-25');
    expect(text(time)).toBe('November 25, 2026');
    expect(items[1].querySelectorAll('ul > li')).toHaveLength(5);
  });

  it('LOG-052 / AC 6 before release (the shipped 0.0.1 with a null date) the same entry shows "Coming soon" and no <time>', async () => {
    const el = await render([{ ...CHANGELOG_JSON.at(-1)!, date: null }]);
    const items = el.querySelectorAll('ol.entries > li');
    expect(items).toHaveLength(1);
    expect(text(items[0].querySelector('h2'))).toBe('Accounts are here');
    expect(text(items[0].querySelector('.meta'))).toContain('Coming soon');
    expect(items[0].querySelector('time')).toBeNull();
  });

  it('LOG-061 / LOG-020 / AC 33 the shipped 0.0.10 is first of the pinned entries: 8 closed rows, its 7 features and Other small things with its 2 bullets, its date as in the file', async () => {
    const el = await render();
    const entry = Array.from(el.querySelectorAll('ol.entries > li')).at(-10)!;
    const file: ChangelogEntry = CHANGELOG_JSON.at(-10)!;
    expect(text(entry.querySelector('h2'))).toBe('Guided decks, a smarter scanner and more');
    const rows = Array.from(entry.querySelectorAll('details'));
    expect(rows).toHaveLength(8);
    expect(rows.map((r) => text(r.querySelector('.feature-title')))).toEqual([...file.features!.map((f) => f.title), 'Other small things']);
    expect(entry.querySelectorAll('details[open]')).toHaveLength(0);
    expect(file.bullets).toHaveLength(2);
    expect(Array.from(rows[7].querySelectorAll('ul.feature-lines > li')).map(text)).toEqual(file.bullets);
    expect(entry.querySelector('ul.bullets')).toBeNull();
    expect(text(entry.querySelector('.meta'))).toBe(file.date === null ? 'Coming soon' : formatReleaseDate(file.date));
  });

  it('LOG-052 / LOG-021 / AC 33 an undated entry with features shows "Coming soon" and no <time>', async () => {
    const el = await render([{ ...CHANGELOG_JSON.at(-10)!, date: null }]);
    expect(text(el.querySelector('.meta'))).toBe('Coming soon');
    expect(el.querySelector('time')).toBeNull();
    expect(el.querySelectorAll('details')).toHaveLength(8);
  });

  it('LOG-026 / LOG-027 / AC 26 closed: title, date, the features in file order, then Other small things as the last row; a headline, a short line where there is one, one hidden chevron per row', async () => {
    const el = await render(FEATURE_DATA);
    const entry = el.querySelector('ol.entries > li')!;
    expect(Array.from(entry.children).map((c) => c.className.split(' ')[0])).toEqual(['entry-title', 'meta', 'features']);
    expect(text(entry.querySelector('h2'))).toBe('Test release');
    expect(text(entry.querySelector('time'))).toBe('December 20, 2026');
    const details = Array.from(entry.querySelectorAll('ul.features > li > details'));
    expect(details).toHaveLength(3);
    expect(details.some((d) => d.hasAttribute('open'))).toBe(false);
    expect(details.map((d) => d.firstElementChild!.tagName)).toEqual(['SUMMARY', 'SUMMARY', 'SUMMARY']);
    expect(details.map((d) => text(d.querySelector('summary .feature-title')))).toEqual(['Add cards faster', 'Test your opening hand', 'Other small things']);
    expect(details.map((d) => d.querySelectorAll('summary .feature-short').length)).toEqual([1, 0, 0]);
    expect(text(details[0].querySelector('.feature-short'))).toBe('By deck or by set');
    for (const d of details) {
      const icons = d.querySelectorAll('summary app-icon');
      expect(icons).toHaveLength(1);
      expect(icons[0].getAttribute('aria-hidden')).toBe('true');
    }
    expect(entry.querySelector('ul.bullets')).toBeNull();
  });

  it("LOG-026 / AC 27 Other small things, the last row, opens on its own and shows exactly the entry's bullets, in order", async () => {
    const bullets = ['Small one.', 'Small two.', 'Small three.'];
    const el = await render([{ ...FEATURE_ENTRY, bullets }]);
    const rows = Array.from(el.querySelectorAll<HTMLDetailsElement>('ul.features > li > details'));
    const last = rows.at(-1)!;
    expect(text(last.querySelector('.feature-title'))).toBe('Other small things');
    expect(rows.map((r) => r.open)).toEqual([false, false, false]);
    last.querySelector('summary')!.click();
    expect(rows.map((r) => r.open)).toEqual([false, false, true]);
    expect(Array.from(last.querySelectorAll('li')).map(text)).toEqual(bullets);
    expect(text(last.querySelector('summary'))).toBe('Other small things');
    last.querySelector('summary')!.click();
    expect(rows.map((r) => r.open)).toEqual([false, false, false]);
  });

  it('LOG-026 / AC 27 a row opens and closes on its own: all its lines, and the short line only while closed', async () => {
    const el = await render(FEATURE_DATA);
    const [f1, f2] = Array.from(el.querySelectorAll<HTMLDetailsElement>('details'));
    const short = () => getComputedStyle(f1.querySelector('.feature-short')!).display;
    expect(short()).not.toBe('none');
    f1.querySelector('summary')!.click();
    expect([f1.open, f2.open]).toEqual([true, false]);
    expect(short()).toBe('none');
    expect(Array.from(f1.querySelectorAll('ul.feature-lines > li')).map(text)).toEqual(['First line.', 'Second line.']);
    f2.querySelector('summary')!.click();
    expect([f1.open, f2.open]).toEqual([true, true]);
    expect(Array.from(f2.querySelectorAll('ul.feature-lines > li')).map(text)).toEqual(['Only line.']);
    f1.querySelector('summary')!.click();
    expect([f1.open, f2.open]).toEqual([false, true]);
    expect(short()).not.toBe('none');
  });

  it('LOG-026 / LOG-032 / AC 28 an entry without features has the DOM it had before: title, meta and bullets only, no new class or attribute', async () => {
    const el = await render(CHANGELOG_JSON.slice(-9));
    const entries = Array.from(el.querySelectorAll('ol.entries > li'));
    expect(entries).toHaveLength(9);
    for (const entry of entries) {
      expect(Array.from(entry.children).map((c) => `${c.tagName} ${c.className}`)).toEqual(['H2 entry-title', 'P meta', 'UL bullets']);
      expect(entry.className).toBe('entry');
      expect(entry.querySelector('h2')!.hasAttribute('id')).toBe(false);
      expect(entry.querySelector('ul')!.hasAttribute('role')).toBe(false);
    }
    expect(el.querySelector('details, app-icon, h3, h4')).toBeNull();
    expect(text(el)).not.toContain('Other small things');
  });

  it('LOG-028 / LOG-070 / AC 29 on the page: h1, h2, h3 headlines with Other small things last, no hidden heading; the marker-less lists keep role="list"', async () => {
    const el = await render([FEATURE_ENTRY]);
    expect(Array.from(el.querySelectorAll('h1, h2, h3, h4')).map((h) => `${h.tagName} ${text(h)}`)).toEqual([
      "H1 What's new",
      'H2 Test release',
      'H3 Add cards faster',
      'H3 Test your opening hand',
      'H3 Other small things',
    ]);
    expect(el.querySelector('ol.entries .visually-hidden')).toBeNull();
    expect(el.querySelector('ul.features')!.getAttribute('role')).toBe('list');
    expect(Array.from(el.querySelectorAll('ul.feature-lines')).map((l) => l.getAttribute('role'))).toEqual(['list', 'list', 'list']);
  });

  it('LOG-024 / AC 25 one bad feature skips the whole entry on the page, and the other entry shows', async () => {
    const el = await render([{ ...FEATURE_ENTRY, features: [...FEATURE_ENTRY.features, { title: 'No lines', lines: [] }] }, FEATURE_DATA[1]]);
    expect(Array.from(el.querySelectorAll('h2')).map(text)).toEqual(['Accounts are here']);
    expect(el.querySelector('details')).toBeNull();
  });

  it('LOG-022 feature text is plain text, never HTML', async () => {
    const el = await render([{ ...FEATURE_ENTRY, features: [{ title: '<b>Bold</b>', short: '<i>x</i>', lines: ['<img src=x>'] }] }]);
    expect(el.querySelector('b, i, img')).toBeNull();
    expect(text(el.querySelector('.feature-title'))).toBe('<b>Bold</b>');
  });

  it("LOG-086 (a) / LOG-095 / LOG-002 / AC 36 the page never shows the dialog's line and its titles keep their normal look, with one entry too", async () => {
    for (const data of [undefined, [FEATURE_ENTRY]]) {
      TestBed.resetTestingModule();
      const el = await render(data);
      expect(text(el.querySelector('h1'))).toBe("What's new");
      expect(text(el)).not.toContain(WHATS_NEW_LEAD);
      expect(el.querySelector('.entry-title.quiet')).toBeNull();
    }
  });

  it('LOG-025 shows no appVersion, build id or statistic', async () => {
    const el = await render();
    expect(el.textContent).not.toMatch(/web-(prod|preview|dev)|win rate|play rate|tier/i);
  });
});
