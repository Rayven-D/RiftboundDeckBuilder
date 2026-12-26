/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SignInGate } from '../../core/sync/sign-in-gate';
import type { GateState } from '../../shared/sync/gate';
import { environment } from '../../../environments/environment';
import { environment as devEnvironment } from '../../../environments/environment.development';
import { EXAMPLE_DECK_STATS, EXAMPLE_RAIL } from './home-examples';
import { HomePage, resetHeroEntranceForTests } from './home-page';

/** Text with a space between elements (Angular drops the whitespace between tags). */
function text(e: Element | null | undefined): string {
  if (!e) return '';
  const parts: string[] = [];
  const walk = e.ownerDocument.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) parts.push(n.textContent ?? '');
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/** textContent with whitespace collapsed (chips add their own hidden ", "). */
function flat(e: Element | null | undefined): string {
  if (!e) return '';
  const copy = e.cloneNode(true) as Element;
  copy.querySelectorAll('.sr-zero').forEach((h) => h.remove()); // a panel's text alternative ends its caption (H-1219)
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** The page text a sighted visitor reads: visually hidden sentences removed. */
function visibleText(el: HTMLElement): string {
  const copy = el.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('.visually-hidden').forEach((n) => n.remove());
  return text(copy);
}

describe('HomePage (SPEC-017)', () => {
  beforeEach(() => {
    // H-1313: `ng test` runs files without isolation (one shared jsdom per worker). A sync log with `sessionExpected`
    // left in localStorage by an earlier file made the gate read as not signed out, so the "first visit" got no
    // entrance (as H-486 in app.spec.ts). Home's signed-out tests start from empty storage.
    localStorage.clear();
    resetHeroEntranceForTests();
  });

  async function render(gate: GateState = 'signed-out') {
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([])],
    });
    if (gate !== 'signed-out') TestBed.inject(SignInGate).set(gate);
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  /** The page's own sections, top to bottom (each labelled by its heading). */
  const sections = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>(':scope > section'));
  /** A band's own heading (not the headings of the components inside its panel). */
  const bandHeading = (s: HTMLElement) => s.querySelector(`#${s.getAttribute('aria-labelledby')}`);

  it('HOME-001 / HOME-002 / AC 1: one h1, then How it works, the four showcase bands and Winning decks last, each labelled by its own h2', async () => {
    const el = await render();
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(text(el.querySelector('h1'))).toBe('Know what you own. Own what you need.');
    expect(text(el.querySelector('h1 .accent'))).toBe('Own what you need.');
    const s = sections(el);
    expect(s.map((x) => text(bandHeading(x)))).toEqual([
      'Know what you own. Own what you need.',
      'How it works',
      'Build a deck and see how it plays out.',
      'Keep your cards where they belong.',
      'Keep track of the cards you still need.',
      'Lock a deck. Go back any time.',
      'Pick a winning deck to work towards.',
    ]);
    expect(s.slice(2).map((x) => bandHeading(x)!.tagName)).toEqual(['H2', 'H2', 'H2', 'H2', 'H2']);
    expect(s.at(-1)!.id).toBe('winning-decks');
  });

  it('HOME-025: panels alternate right, left, right, left, right (flip class only, no CSS order), copy before panel in the DOM', async () => {
    const el = await render();
    const bands = sections(el).slice(2);
    expect(bands.map((b) => b.classList.contains('feature--flip'))).toEqual([false, true, false, true, false]);
    for (const b of bands) {
      const kids = Array.from(b.children).map((c) => c.className.split(' ')[0]);
      expect(kids).toEqual(['feature-copy', 'panel']);
    }
  });

  it('HOME-003 / AC 2: signed in, signed out, session lost or first sync: the same bands and buttons (H-1420 H1: no "Free account" note)', async () => {
    const snapshot = async (gate: GateState) => {
      TestBed.resetTestingModule();
      const el = await render(gate);
      return {
        sections: sections(el).map((s) => s.getAttribute('aria-labelledby')),
        links: Array.from(el.querySelectorAll('a[href]'))
          .filter((a) => !a.closest('[inert]'))
          .map((a) => `${text(a)} ${a.getAttribute('href')}`),
        note: text(el.querySelector('.hero-note')),
        signInPanel: el.querySelector('app-sign-in-panel') !== null,
      };
    };
    const out = await snapshot('signed-out');
    expect(out.note).toBe('');
    expect(out.signInPanel).toBe(false);
    for (const gate of ['open', 'session-lost', 'first-sync'] as const) {
      expect(await snapshot(gate)).toEqual(out);
    }
  });

  it('HOME-010 / HOME-011 / HOME-004 / HOME-051 / AC 3: hero, step and band actions are plain links to real routes with verb labels; one action per band', async () => {
    const el = await render();
    const links = (sel: string) => Array.from(el.querySelectorAll(sel)).map((a) => [text(a), a.getAttribute('href')]);
    expect(links('.hero-actions a')).toEqual([
      ['Add to your collection', '/collection?add=1'],
      ['Import deck', '/decks?import=1'],
    ]);
    expect(links('.steps a').map(([, h]) => h)).toEqual(['/collection?add=1', '/decks?import=1', '/decks']);
    expect(links('.feature-actions a')).toEqual([
      ['Build a deck', '/decks/new'],
      ['Open Collection', '/collection'],
      ['Open Wishlist', '/wishlist'],
      ['Open Decks', '/decks'],
    ]);
    for (const b of sections(el).slice(2, -1)) expect(b.querySelectorAll('.feature-actions a').length).toBe(1);
    // HOME-024 / AC 3 (v0.1.7, H-1193): the winning decks band has no action and no link; nothing on Home links to /tournaments.
    expect(el.querySelectorAll('#winning-decks a[href]').length).toBe(0);
    expect(el.querySelectorAll('#winning-decks .feature-actions').length).toBe(0);
    expect(Array.from(el.querySelectorAll('a')).filter((a) => (a.getAttribute('href') ?? '').startsWith('/tournaments'))).toEqual([]);
    expect(text(el.querySelector('#winning-decks .feature-text'))).toBe(
      'Top 8 decks from recent events.',
    );
    const hrefs = Array.from(el.querySelectorAll('a')).map((a) => a.getAttribute('href') ?? '');
    expect(hrefs.filter((h) => h.startsWith('/import') || h.startsWith('/styleguide'))).toEqual([]);
  });

  it('HOME-020 / HOME-040 / AC 5: band 3 (Deck building + stats) has its eyebrow, h2, copy and one action Build a deck → /decks/new, and holds the real deck tile and compact Deck stats card (no Expand)', async () => {
    const el = await render();
    const band = el.querySelector('#deck-building')!;
    expect(text(band.querySelector('.eyebrow'))).toBe('Deck building');
    expect(text(band.querySelector('h2'))).toBe('Build a deck and see how it plays out.');
    expect(text(band.querySelector('.feature-text'))).toBe(
      'Your own copies show in full color.',
    );
    const actions = Array.from(band.querySelectorAll('a[href]')).filter((a) => !a.closest('[inert]'));
    expect(actions.map((a) => [text(a), a.getAttribute('href')])).toEqual([['Build a deck', '/decks/new']]);
    expect(flat(band.querySelector('.panel-caption'))).toBe('Rift Builder / Decks, Example'); // OWN-170 / Brief No Middle Dot §4: the Example chip
    const panel = el.querySelector('#deck-building .panel')!;
    const tile = panel.querySelector('app-deck-tile')!;
    expect(text(tile.querySelector('.name'))).toBe('Storm Control (example)');
    expect(text(tile.querySelector('.copies'))).toBe('55 of 66 available');
    expect(text(tile.querySelector('.percent'))).toBe('83%');
    // H-1420 HOME-C1 / HOME-C2 / HOME-C3: no "Example deck" source line, no legality or "Updated" line, no ownership chip.
    expect(tile.querySelector('.source')).toBeNull();
    expect(tile.querySelector('.legality')).toBeNull();
    expect(tile.querySelector('.updated')).toBeNull();
    expect(text(tile.querySelector('app-deck-status-chip'))).toBe('');
    expect(text(tile)).not.toMatch(/Example deck|Legal in Standard|Updated|Partly available/);
    const stats = panel.querySelector('app-deck-stats-compact')!;
    expect(flat(stats.querySelector('.line'))).toBe('31 cards, Average might 2.4');
    expect(stats.querySelectorAll('.bars .col').length).toBe(8);
    expect(Array.from(stats.querySelectorAll('.bars .level')).map(text)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8+']);
    expect(stats.querySelectorAll('.stack .seg').length).toBe(2);
    expect(stats.querySelector('.expand')).toBeNull();
  });

  it('HOME-021 / AC 5: band 4 holds the place rail rows and one card tile x3 with "2 in Storm Control"', async () => {
    const el = await render();
    const panel = el.querySelector('#collection-folders .panel')!;
    const rows = Array.from(panel.querySelectorAll('app-place-rail .place-link')).map((a) => [
      text(a.querySelector('.row-name')),
      text(a.querySelector('.row-count')),
    ]);
    expect(rows).toEqual([
      ['Master collection', '120'],
      ['Card Inbox', '4'],
      ['In decks', '66'],
      ['Main binder', '40'],
      ['Showcase', '10'],
    ]);
    expect(text(panel.querySelector('app-place-rail .new'))).toBe('New folder');
    const tile = panel.querySelector('app-collection-tile')!;
    expect(text(tile.querySelector('app-count-badge'))).toBe('×3');
    // COLL-125 (b), H-1200: the badge is projected into the band (stacked above it), so read the band's own text.
    expect(text(tile.querySelector('app-lock-band .text'))).toBe('2 in Storm Control');
    expect(tile.querySelector('app-lock-band app-count-badge')).not.toBeNull();
  });

  it('HOME-022 / AC 5: band 5 holds two wishlist tiles: ×2 on the card, needed for 2 decks, and one that wants 1 with no tag and no chip', async () => {
    const el = await render();
    const tiles = Array.from(el.querySelectorAll('#wishlist .panel app-wishlist-tile'));
    expect(tiles.map((t) => [text(t.querySelector('.name')), text(t.querySelector('app-count-badge')), text(t.querySelector('app-needed-for-chip'))])).toEqual([
      ['Hextech Ray', '×2', 'Needed for 2 decks'],
      ['Storm Caller', '', ''],
    ]);
  });

  it('HOME-023: band 6 holds the lock badge and two version rows in Version history\'s own format', async () => {
    const el = await render();
    const panel = el.querySelector('#locks-history .panel')!;
    expect(text(panel.querySelector('app-lock-badge'))).toBe('Locked');
    const rows = Array.from(panel.querySelectorAll('app-version-row'));
    expect(rows.map((r) => text(r.querySelector('.version-head')))).toEqual(['Version 3 Current', 'Version 2']);
    expect(rows.map((r) => Array.from(r.querySelectorAll('.lines li')).map(text))).toEqual([
      ['Added 2 Storm Caller to Main Deck', 'Rally Banner: 3 → 1 in Main Deck'],
      ['Hextech Ray: 1 → 2 in Main Deck'],
    ]);
    expect(visibleText(el).toLowerCase()).not.toContain('unlimited');
  });

  it('HOME-024 / AC 5: Winning decks is last and lists example events, the first open with its Top 8', async () => {
    const el = await render();
    const events = Array.from(el.querySelectorAll<HTMLDetailsElement>('#winning-decks details.event'));
    expect(events.length).toBe(3);
    expect(events.map((e) => e.open)).toEqual([true, false, false]);
    const entries = events[0].querySelectorAll('.entry');
    expect(entries.length).toBe(8);
    expect(text(entries[0].querySelector('.placing'))).toBe('1st');
    expect(text(entries[0].querySelector('.player'))).toBe('Player 1');
  });

  it('HOME-040 / HOME-041 / AC 5: every panel is a figure whose caption ends with "example" and has a text alternative; its body is inert', async () => {
    const el = await render();
    const panels = Array.from(el.querySelectorAll('figure.panel'));
    expect(panels.length).toBe(5);
    expect(panels.map((p) => flat(p.querySelector('.panel-caption')))).toEqual([
      'Rift Builder / Decks, Example',
      'Rift Builder / Collection, Example',
      'Rift Builder / Wishlist, Example',
      'Rift Builder / Deck history, Example',
      'Rift Builder / Tournaments, Example',
    ]);
    for (const p of panels) {
      const caption = p.querySelector('figcaption')!;
      expect(caption.closest('[inert]')).toBeNull();
      expect(text(caption.querySelector(':scope > .visually-hidden.sr-zero'))).toMatch(/^\. Example: .+\.$/); // in flow, after the caption (H-1219)
      expect(caption.querySelector('.panel-caption .sr-zero')).toBeNull(); // CAT-080: the caption itself reads only "<place>, Example"
      const body = p.querySelector('.panel-body')!;
      expect(body.hasAttribute('inert')).toBe(true);
      // Nothing in a panel sits outside the inert body except the caption.
      expect(Array.from(p.children).map((c) => c.tagName)).toEqual(['FIGCAPTION', 'DIV']);
    }
  });

  it('HOME-041 / AC 5: the only focusable controls are the hero buttons, the step links and the four band actions', async () => {
    const el = await render();
    const focusable = Array.from(
      el.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]'),
    ).filter((n) => !n.closest('[inert]') && n.tabIndex >= 0);
    expect(focusable.map(text)).toEqual([
      'Add to your collection',
      'Import deck',
      'Add your cards',
      'Add a deck',
      "See what's missing",
      'Build a deck',
      'Open Collection',
      'Open Wishlist',
      'Open Decks',
    ]);
  });

  it('HOME-042: example numbers are consistent (31 = energy bars = domains; 120 = rail places; 55/66 rounds down to 83%)', () => {
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    expect(EXAMPLE_DECK_STATS.bars.map((b) => b.copies)).toEqual([3, 6, 8, 5, 4, 2, 2, 1]);
    expect(sum(EXAMPLE_DECK_STATS.bars.map((b) => b.copies))).toBe(EXAMPLE_DECK_STATS.counted);
    expect(sum(EXAMPLE_DECK_STATS.distribution.map((d) => d.copies))).toBe(31);
    for (const b of EXAMPLE_DECK_STATS.bars) expect(sum(b.segments.map((s) => s.copies))).toBe(b.copies);
    const [master, ...places] = EXAMPLE_RAIL;
    expect(sum(places.map((r) => r.count))).toBe(master.count);
    expect(Math.floor((55 / 66) * 100)).toBe(83);
  });

  it('HOME-044 / AC 7: no meta wording, and no visible percentage but the example deck\'s own 83%', async () => {
    const el = await render();
    const all = text(el).toLowerCase();
    for (const word of ['win rate', 'play rate', 'tier', 'meta', 'trending', 'popular', 'best deck']) {
      expect(all).not.toContain(word);
    }
    expect(visibleText(el).match(/\d+\s?%/g)).toEqual(['83%']);
  });

  it('HOME-050 / AC 8: no "coming soon", no stale Ownership actions, no /styleguide link', async () => {
    const el = await render();
    const all = text(el).toLowerCase();
    expect(all).not.toContain('coming soon');
    expect(all).not.toContain('deck view is coming soon');
    expect(all).not.toContain('import your cards');
    expect(all).not.toContain('see an example deck');
    expect(el.querySelector('a[href^="/styleguide"]')).toBeNull();
  });

  it('HOME-070 / AC 11: the entrance plays for a signed-out first visit only, never again in the same page load', async () => {
    const first = await render();
    expect(first.querySelector('.hero')!.classList.contains('hero--enter')).toBe(true);
    expect(first.querySelector('app-ownership-fan')!.classList.contains('fan--deal')).toBe(true);
    TestBed.resetTestingModule();
    const back = await render();
    expect(back.querySelector('.hero')!.classList.contains('hero--enter')).toBe(false);
    expect(back.querySelector('app-ownership-fan')!.classList.contains('fan--deal')).toBe(false);
  });

  it('HOME-070 / AC 11: a signed-in first visit shows the final state at once (no entrance)', async () => {
    const el = await render('open');
    expect(el.querySelector('.hero')!.classList.contains('hero--enter')).toBe(false);
    expect(el.querySelector('app-ownership-fan')!.classList.contains('fan--deal')).toBe(false);
  });

  it('HOME-010: the fan shows the three ownership states, each with a text label', async () => {
    const el = await render();
    const chips = Array.from(el.querySelectorAll('.fan app-ownership-chip')).map(text);
    expect(chips).toEqual(['0 of 2 available', '1 of 3 available', '3 of 3 available']);
  });

  it('HOME-040 / AC 6: Home reads no collection, deck or wishlist store and makes no network request; only the sync log is read (the gate)', async () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    try {
      const el = await render();
      expect(el.querySelectorAll('figure.panel').length).toBe(5);
      const read = new Set(getItem.mock.calls.map(([k]) => k));
      for (const k of read) expect(k).not.toMatch(/collection|deck|wishlist|folder|lock|tag|catalog|cards/i);
      expect(setItem.mock.calls.map(([k]) => k).filter((k) => /collection|deck|wishlist|folder/i.test(k))).toEqual([]);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      getItem.mockRestore();
      setItem.mockRestore();
      fetchSpy.mockRestore();
    }
  });

  it('HOME-060 / AC 9: no Home rule ties a height to the viewport (no 100svh / 100vh / 80svh in the stylesheets)', async () => {
    const el = await render();
    // The Home stylesheet and the fan's: the only viewport unit left is the band rhythm's 4vh gap, not a height.
    const css = Array.from(document.querySelectorAll('style'))
      .map((s) => s.textContent ?? '')
      .filter((t) => t.includes('hero-lede') || t.includes('fan-card'))
      .join('\n');
    expect(css).toContain('hero-lede');
    expect(css).toContain('fan-card');
    expect(css.replace(/--band-space:[^;]*;/g, '')).not.toMatch(/\d+(s|d|l)?v(h|min|max)\b/);
    expect(el.querySelector('.hero')).not.toBeNull();
  });

  it('HOME-071 / AC 11: nothing on Home listens to scroll, and no element animates on scroll', async () => {
    const add = vi.spyOn(window, 'addEventListener');
    const docAdd = vi.spyOn(document, 'addEventListener');
    try {
      await render();
      expect(add.mock.calls.filter(([t]) => t === 'scroll')).toEqual([]);
      expect(docAdd.mock.calls.filter(([t]) => t === 'scroll')).toEqual([]);
      const css = Array.from(document.querySelectorAll('style'))
        .map((s) => s.textContent ?? '')
        .join('\n');
      expect(css).not.toMatch(/animation-timeline|scroll-timeline|view-timeline/);
    } finally {
      add.mockRestore();
      docAdd.mockRestore();
    }
  });

  it('SPEC-010 AC 35 / AC 63 / SPEC-013 AC 34: no environment has a sign-in flag; production and development differ only in build settings', () => {
    // SPEC-013 TEST-001 (H-205): `testDataEnabled` is a feature flag for the test-data tool, not a sign-in flag.
    const keys = ['appVersion', 'authProviders', 'firebase', 'production', 'testDataEnabled'];
    expect(Object.keys(environment).sort()).toEqual(keys);
    expect(Object.keys(devEnvironment).sort()).toEqual(keys);
    expect(devEnvironment.authProviders).toEqual(environment.authProviders);
    // SPEC-013 AC 34 / TEST-080 / TEST-082 / TEST-083 (H-1183): off in production and preview, on in the dev config; nothing else differs.
    const prodEnvironmentSource = readFileSync(resolve(process.cwd(), 'src/environments/environment.ts'), 'utf8');
    // (the unit build swaps environment.ts for the dev file, so read the production file's source)
    expect(prodEnvironmentSource).toMatch(/^\s*testDataEnabled: false,/m);
    expect(prodEnvironmentSource).not.toMatch(/testDataEnabled: true/);
    expect(devEnvironment.testDataEnabled).toBe(true);
  });

  it('H-1420 H1 / H2: the hero has no "Free account" note and the lede reads "See which decks you can build and what\'s missing."', async () => {
    const el = await render();
    expect(el.querySelector('.hero-note')).toBeNull();
    expect(text(el.querySelector('.hero'))).not.toContain('Free account');
    expect(text(el.querySelector('.hero-lede'))).toBe("See which decks you can build and what's missing.");
  });

  it('H-1420 H3: the How it works tiles have no subtitle, so each link\'s accessible name is its title alone', async () => {
    const el = await render();
    const steps = Array.from(el.querySelectorAll<HTMLAnchorElement>('.steps a'));
    expect(steps.map((a) => a.querySelector('.step-subtitle'))).toEqual([null, null, null]);
    // No aria-label / labelledby: the name is the link's own text (the icons are aria-hidden).
    expect(steps.map((a) => a.getAttribute('aria-label'))).toEqual([null, null, null]);
    expect(steps.map((a) => (a.textContent ?? '').replace(/\s+/g, ' ').trim())).toEqual(['Add your cards', 'Add a deck', "See what's missing"]);
  });

  it('H-1420 H4-H8 / HOME-024 (Home finding 1): the showcase band texts', async () => {
    const el = await render();
    expect(Array.from(el.querySelectorAll('section.feature .feature-text')).map(text)).toEqual([
      'Your own copies show in full color.',
      'Sort your cards into folders.',
      "Add a deck's missing cards in one step.",
      "Lock a deck's copies. Restore any saved version.",
      'Top 8 decks from recent events.',
    ]);
    expect(text(el)).not.toContain('Add one to your decks');
  });

  it('H-1420 HOME-C4: the Top 8 rows drop the "Example " prefix and the per-row "Top 8" chip', async () => {
    const el = await render();
    const rows = Array.from(el.querySelectorAll('#winning-decks .event-summary'));
    expect(rows.map((r) => text(r.querySelector('.event-name')))).toEqual(['Regional Championship', 'Regional Qualifier', 'Store Championship']);
    for (const r of rows) expect(r.querySelector('app-meta-chip')).toBeNull();
  });
});
