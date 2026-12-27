/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SignInGate } from '../../core/sync/sign-in-gate';
import type { GateState } from '../../shared/sync/gate';
import { environment } from '../../../environments/environment';
import { environment as devEnvironment } from '../../../environments/environment.development';
import { OWN_DECK_TITLE } from '../../shared/deck-detail/own-deck-title';
import { GUIDE_TEXT } from '../../shared/deck-editor/guided-deck';
import { FRIENDS_TEXT } from '../../shared/friends/friends';
import { ADD_MENU_ITEMS } from '../../shared/import/add-menu';
import { EXAMPLE_DECK_LIST, EXAMPLE_DECK_STATS, HERO_PICTURES, LEGEND_PICTURES } from './home-cards';
import { EXAMPLE_FRIENDS, EXAMPLE_GUIDE_CARDS, EXAMPLE_RAIL } from './home-examples';
import { HomePage, resetHeroEntranceForTests } from './home-page';
import { ENTRANCE_MS } from './ownership-fan';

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

/** A band's copy, its one action and its panel. */
function bandOf(el: HTMLElement, id: string) {
  const band = el.querySelector<HTMLElement>(`#${id}`)!;
  return {
    copy: [text(band.querySelector('.eyebrow')), text(band.querySelector('h2')), text(band.querySelector('.feature-text'))],
    icon: band.querySelector('.eyebrow app-icon')!.getAttribute('name') ?? '',
    actions: Array.from(band.querySelectorAll('.feature-copy a')).map((a) => [text(a), a.getAttribute('href')]),
    caption: flat(band.querySelector('.panel-caption')),
    alt: text(band.querySelector('figcaption > .sr-zero')),
    panel: band.querySelector<HTMLElement>('.panel-body')!,
  };
}

/** Pictures and panels in the test's hands: a picture arrives, a panel comes near, when the test says so. */
function stubPictures() {
  const asked: string[] = [];
  const arrive = new Map<string, () => void>();
  const near: ((el: Element) => void)[] = [];
  vi.stubGlobal(
    'Image',
    class {
      fetchPriority = 'auto';
      private url = '';
      get src() {
        return this.url;
      }
      set src(url: string) {
        this.url = url;
        if (url) asked.push(url);
      }
      decode = () => new Promise<void>((ok) => arrive.set(this.url, ok));
    },
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (e: { isIntersecting: boolean; target: Element }[]) => void) {
        near.push((target) => cb([{ isIntersecting: true, target }]));
      }
      observe = () => undefined;
      unobserve = () => undefined;
      disconnect = () => undefined;
    },
  );
  return { asked, arrive: (urls: readonly string[]) => urls.forEach((u) => arrive.get(u)!()), near: (el: Element) => near.forEach((n) => n(el)) };
}

describe('HomePage (SPEC-017)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, 'connection');
  });

  beforeEach(() => {
    // H-1313: `ng test` runs files without isolation (one shared jsdom per worker). A sync log with `sessionExpected`
    // left in localStorage by an earlier file made the gate read as not signed out, so the "first visit" got no
    // entrance (as H-486 in app.spec.ts). Home's signed-out tests start from empty storage.
    localStorage.clear();
    resetHeroEntranceForTests();
  });

  let settle: () => Promise<void>;
  async function render(gate: GateState = 'signed-out') {
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([])],
    });
    if (gate !== 'signed-out') TestBed.inject(SignInGate).set(gate);
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    settle = async () => {
      await Promise.resolve();
      await fixture.whenStable();
    };
    return fixture.nativeElement as HTMLElement;
  }

  /** The page's own sections, top to bottom (each labelled by its heading). */
  const sections = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>(':scope > section'));
  /** A band's own heading (not the headings of the components inside its panel). */
  const bandHeading = (s: HTMLElement) => s.querySelector(`#${s.getAttribute('aria-labelledby')}`);

  it('HOME-001 / HOME-002 / AC 1: one h1, then How it works, the six showcase bands and Winning decks last, each labelled by its own h2', async () => {
    const el = await render();
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(text(el.querySelector('h1'))).toBe('Know what you own. Own what you need.');
    expect(text(el.querySelector('h1 .accent'))).toBe('Own what you need.');
    const s = sections(el);
    expect(s.map((x) => text(bandHeading(x)))).toEqual([
      'Know what you own. Own what you need.',
      'How it works',
      'Build a deck and see how it plays out.',
      'Scan your cards with your camera.',
      'Keep your cards where they belong.',
      'Keep track of the cards you still need.',
      'See what your friends own.',
      'Lock a deck. Go back any time.',
      'Pick a winning deck to work towards.',
    ]);
    expect(s.slice(2).map((x) => bandHeading(x)!.tagName)).toEqual(Array(7).fill('H2'));
    expect(s.slice(2).map((x) => x.id)).toEqual(['deck-building', 'add-cards', 'collection-folders', 'wishlist', 'friends', 'locks-history', 'winning-decks']);
  });

  it('HOME-025: panels alternate from the right (bands 3, 5, 7, 9) to the left (4, 6, 8) (flip class only, no CSS order), copy before panel in the DOM', async () => {
    const el = await render();
    const bands = sections(el).slice(2);
    expect(bands.map((b) => b.classList.contains('feature--flip'))).toEqual([false, true, false, true, false, true, false]);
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
      ['Add cards', '/collection?add=1'],
      ['Open Collection', '/collection'],
      ['Open Wishlist', '/wishlist'],
      ['Open Friends', '/friends'],
      ['Open Decks', '/decks'],
    ]);
    for (const b of sections(el).slice(2, -1)) expect(b.querySelectorAll('.feature-actions a').length).toBe(1);
    // HOME-024 / AC 3 (v0.1.7, H-1193): the winning decks band has no action and no link; nothing on Home links to /tournaments.
    expect(el.querySelectorAll('#winning-decks a[href]').length).toBe(0);
    expect(el.querySelectorAll('#winning-decks .feature-actions').length).toBe(0);
    expect(Array.from(el.querySelectorAll('a')).filter((a) => (a.getAttribute('href') ?? '').startsWith('/tournaments'))).toEqual([]);
    expect(text(el.querySelector('#winning-decks .feature-text'))).toBe('The Top 8 of a Regional Championship.');
    const hrefs = Array.from(el.querySelectorAll('a')).map((a) => a.getAttribute('href') ?? '');
    expect(hrefs.filter((h) => h.startsWith('/import') || h.startsWith('/styleguide'))).toEqual([]);
  });

  it("HOME-020 / HOME-040 / AC 5: band 3 (Deck building) has its copy and one action, and its panel the New deck steps with Main Deck open, three guide cards at 3 copies and the compact stats card; no deck tile", async () => {
    const b = bandOf(await render(), 'deck-building');
    expect(b.copy).toEqual(['Deck building', 'Build a deck and see how it plays out.', 'Go step by step from Legend to finished deck, then test your opening hand.']);
    expect(b.actions).toEqual([['Build a deck', '/decks/new']]);
    expect(b.caption).toBe('Rift Builder / New deck, Example');
    expect(b.alt).toBe(". Example: the steps of a new deck with Main Deck open, three cards with 3 copies each, and the deck's stats: 40 cards, average might 1.8.");
    const steps = Array.from(b.panel.querySelectorAll('nav[app-guide-chain] .tag'));
    expect(steps.map((t) => [text(t.querySelector('.step-name')), t.className.replace('tag ', ''), t.querySelector('app-icon') !== null])).toEqual([
      ['Legend', 'tag--done', true],
      ['Champion', 'tag--done', true],
      ['Main Deck', 'tag--current', true],
      ['Battlefields', 'tag--done', true],
      ['Sideboard', 'tag--done', true],
      ['Review', 'tag--next', true],
    ]);
    const cards = Array.from(b.panel.querySelectorAll('app-guide-card'));
    expect(cards.map((c) => [text(c.querySelector('.name')), flat(c.querySelector('app-count-badge')), Array.from(c.querySelectorAll('.fact')).map(text)])).toEqual([
      ['Hextech Ray', expect.stringMatching(/^×3\s*Max$/), ['Own 3']],
      ['Falling Star', expect.stringMatching(/^×3\s*Max$/), ['3 missing', 'Not owned']],
      ['Thousand-Tailed Watcher', expect.stringMatching(/^×3\s*Max$/), ['2 missing', 'Own 1']],
    ]);
    const stats = b.panel.querySelector('app-deck-stats-compact')!;
    expect(flat(stats.querySelector('.line'))).toBe('40 cards, Average might 1.8');
    expect(Array.from(stats.querySelectorAll('.bars .level')).map(text)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8+']);
    expect(stats.querySelectorAll('.stack .seg').length).toBe(2);
    expect(stats.querySelector('.expand')).toBeNull();
    expect(b.panel.querySelector('app-deck-tile')).toBeNull();
  });

  it('HOME-020: the guide cards say what the guide itself says (missing copies, the copy limit)', () => {
    for (const c of EXAMPLE_GUIDE_CARDS) {
      expect(c.block).toEqual({ word: 'Max', text: GUIDE_TEXT.copies(3) });
      const owned = Number(/\d+/.exec(c.ownership!)?.[0] ?? 0);
      expect(c.facts.filter((f) => f.kind === 'missing').map((f) => f.text)).toEqual(owned < 3 ? [GUIDE_TEXT.missing(3 - owned)] : []);
    }
  });

  it('HOME-026 / SPEC-017 AC 15: band 4 (Add cards) shows Hextech Ray on the scan strip, twice, and the two other ways as look-alikes; no price, no "Not right?", no Foil tab, nothing to focus', async () => {
    const b = bandOf(await render(), 'add-cards');
    expect(b.copy).toEqual(['Add cards', 'Scan your cards with your camera.', 'Or add them by deck or by set.']);
    expect(b.actions).toEqual([['Add cards', '/collection?add=1']]);
    expect(b.caption).toBe('Rift Builder / Scan cards, Example');
    expect(b.alt).toBe('. Example: Hextech Ray scanned twice, and two other ways to add cards: I own this deck and Set checklist.');
    const strip = b.panel.querySelector('.ex-stage > [app-scan-strip-card]')!;
    expect([text(strip.querySelector('.strip-name')), text(strip.querySelector('.strip-code'))]).toEqual(['Hextech Ray', 'OGN-009/298']);
    expect(text(strip.querySelector('app-count-badge'))).toContain('×2');
    expect(Array.from(b.panel.querySelectorAll('.ex-buttons .button')).map(text)).toEqual([OWN_DECK_TITLE, ADD_MENU_ITEMS.find((i) => i.action === 'checklist')!.label]);
    expect(text(b.panel)).not.toMatch(/[$€]|Not right|Foil/i);
    expect(b.panel.hasAttribute('inert')).toBe(true);
    expect(b.panel.querySelector('a, button, input')).toBeNull();
  });

  it('HOME-021 / AC 5: band 5 (Collection) holds the place rail, its four lower rows adding up to Master collection, and two tiles: Hextech Ray ×3 FOIL and one Thousand-Tailed Watcher; no price, no deck band', async () => {
    const b = bandOf(await render(), 'collection-folders');
    expect(b.copy).toEqual(['Collection', 'Keep your cards where they belong.', 'Sort them into folders, see prices, and mark foils and promos.']);
    expect(b.caption).toBe('Rift Builder / Collection, Example');
    expect(b.alt).toBe('. Example: Master collection, Card Inbox, In decks and two folders, and two cards: 3 foil copies of Hextech Ray and 1 Thousand-Tailed Watcher.');
    const rows = Array.from(b.panel.querySelectorAll('app-place-rail .place-link')).map((a) => [text(a.querySelector('.row-name')), text(a.querySelector('.row-count'))]);
    expect(rows).toEqual([
      ['Master collection', '115'],
      ['Card Inbox', '4'],
      ['In decks', '61'],
      ['Main binder', '40'],
      ['Showcase', '10'],
    ]);
    expect(text(b.panel.querySelector('app-place-rail .new'))).toBe('New folder');
    expect(b.panel.querySelector('app-price-chip')).toBeNull();
    const tiles = Array.from(b.panel.querySelectorAll('app-collection-tile'));
    expect(tiles.map((t) => [text(t.querySelector('.placeholder')), text(t.querySelector('app-count-badge')), text(t.querySelector('.ribbon'))])).toEqual([
      ['Hextech Ray', '×3', 'FOIL'],
      ['Thousand-Tailed Watcher', '', ''],
    ]);
    expect(b.panel.querySelector('app-lock-band')).toBeNull();
  });

  it('HOME-022 / AC 5: band 6 (Missing cards and wishlist) shows "Missing", "5 copies", the "Add to wishlist" look-alike and two wishlist tiles, ×3 and ×2, with no deck chip', async () => {
    const b = bandOf(await render(), 'wishlist');
    expect(b.copy).toEqual(['Missing cards and wishlist', 'Keep track of the cards you still need.', "Add a deck's missing cards in one step."]);
    expect(b.caption).toBe('Rift Builder / Wishlist, Example');
    expect(b.alt).toBe(". Example: a deck's 5 missing copies on the wishlist: Falling Star and Thousand-Tailed Watcher.");
    expect(flat(b.panel.querySelector('.ex-buttons .chip-row'))).toBe('Missing, 5 copies');
    // Deck detail's button, not "I own this deck": the band is about adding the missing cards to the wishlist.
    expect(Array.from(b.panel.querySelectorAll('.ex-buttons .button')).map((x) => [x.tagName, text(x)])).toEqual([['SPAN', 'Add to wishlist']]);
    expect(b.panel.querySelector('.ex-buttons .button app-icon')).not.toBeNull();
    const tiles = Array.from(b.panel.querySelectorAll('app-wishlist-tile'));
    expect(tiles.map((t) => [text(t.querySelector('.name')), text(t.querySelector('app-count-badge')), t.querySelector('app-needed-for-chip')])).toEqual([
      ['Falling Star', '×3', null],
      ['Thousand-Tailed Watcher', '×2', null],
    ]);
  });

  it("HOME-027 / SPEC-017 AC 16: band 7 (Friends) shows PoroPal with two Legend pictures, 2 decks and a waiting trade, and RuneRider with one picture and 1 deck, each with a Trade look-alike and no ⋮", async () => {
    const b = bandOf(await render(), 'friends');
    expect(b.copy).toEqual(['Friends', 'See what your friends own.', 'Browse their cards and decks, then offer a trade.']);
    expect(b.actions).toEqual([['Open Friends', '/friends']]);
    expect(b.caption).toBe('Rift Builder / Friends, Example');
    expect(b.alt).toBe('. Example: two friends with the Legends of their decks and what they share. One sent a trade.');
    const tiles = Array.from(b.panel.querySelectorAll('.ex-friend'));
    expect(
      tiles.map((t) => [text(t.querySelector('.name')), t.querySelectorAll('app-card-thumb').length, Array.from(t.querySelectorAll('.counts > span')).map((c) => text(c).replace(/,.*$/, '').trim()), text(t.querySelector('.trade-chip')), text(t.querySelector('.trade'))]),
    ).toEqual([
      ['PoroPal', 2, ['2 decks', '412 copies', '7 wanted'], FRIENDS_TEXT.tradeWaiting(1), FRIENDS_TEXT.trade],
      ['RuneRider', 1, ['1 deck', '268 copies', '12 wanted'], '', FRIENDS_TEXT.trade],
    ]);
    // HOME-027: never fewer decks than pictures; HOME-041: look-alikes only.
    for (const f of EXAMPLE_FRIENDS) expect(parseInt(f.counts[0], 10)).toBeGreaterThanOrEqual(f.pictures.length);
    expect(b.panel.querySelector('a, button')).toBeNull();
  });

  it('HOME-023 / AC 5: band 8 holds "Kai\'Sa Spells", the lock badge and two version rows in Version history\'s own format', async () => {
    const el = await render();
    const panel = el.querySelector('#locks-history .panel')!;
    expect(text(panel.querySelector('.ex-deck-name'))).toBe("Kai'Sa Spells");
    expect(text(el.querySelector('#locks-history figcaption > .sr-zero'))).toBe('. Example: a locked deck with its last two saved versions.');
    expect(text(panel.querySelector('app-lock-badge'))).toBe('Locked');
    const rows = Array.from(panel.querySelectorAll('app-version-row'));
    expect(rows.map((r) => text(r.querySelector('.version-head')))).toEqual(['Version 3 Current', 'Version 2']);
    expect(rows.map((r) => Array.from(r.querySelectorAll('.lines li')).map(text))).toEqual([
      ['Added 3 Void Seeker to Main Deck', 'Falling Star: 2 → 3 in Main Deck'],
      ['Hextech Ray: 1 → 3 in Main Deck'],
    ]);
    // Cards of the example deck, ending at its own counts.
    const main = EXAMPLE_DECK_LIST.main.map(([n, name]) => `${n} ${name}`);
    for (const c of ['3 Void Seeker', '3 Falling Star', '3 Hextech Ray']) expect(main).toContain(c);
    expect(visibleText(el).toLowerCase()).not.toContain('unlimited');
  });

  it('HOME-024 / AC 5: Winning decks is last and shows the real Top 8 of one event, always open: Legends and placings, no player names, with its source and no action', async () => {
    const b = bandOf(await render(), 'winning-decks');
    expect(b.copy).toEqual(['Winning decks', 'Pick a winning deck to work towards.', 'The Top 8 of a Regional Championship.']);
    expect(b.actions).toEqual([]);
    expect(b.caption).toBe('Rift Builder / Tournaments, Real results');
    expect(text(b.panel.querySelector('.event-name'))).toBe('Riftbound Regional Championship: Europe');
    expect(text(b.panel.querySelector('.event-when'))).toBe('Nov 6, 2026 to Nov 8, 2026');
    expect(Array.from(b.panel.querySelectorAll('.entry')).map((e) => `${text(e.querySelector('.placing'))} ${text(e.querySelector('.legend'))}`)).toEqual([
      '1st Kennen',
      '2nd Riven',
      '3rd Riven',
      '4th Riven',
      "5th Kai'Sa",
      '6th Riven',
      '7th Kennen',
      '8th Kennen',
    ]);
    expect(b.panel.querySelector('details, summary, a, button')).toBeNull();
  });

  it('HOME-040 / HOME-041 / AC 5: every panel is a figure whose caption ends with its chip (Example, the last one Real results) and has a text alternative; its body is inert', async () => {
    const el = await render();
    const panels = Array.from(el.querySelectorAll('figure.panel'));
    expect(panels.length).toBe(7);
    expect(panels.map((p) => flat(p.querySelector('.panel-caption')))).toEqual([
      'Rift Builder / New deck, Example',
      'Rift Builder / Scan cards, Example',
      'Rift Builder / Collection, Example',
      'Rift Builder / Wishlist, Example',
      'Rift Builder / Friends, Example',
      'Rift Builder / Deck history, Example',
      'Rift Builder / Tournaments, Real results',
    ]);
    for (const p of panels) {
      const caption = p.querySelector('figcaption')!;
      expect(caption.closest('[inert]')).toBeNull();
      expect(text(caption.querySelector(':scope > .visually-hidden.sr-zero'))).toMatch(p.closest('#winning-decks') ? /^\. Results of .+\.$/ : /^\. Example: .+\.$/); // in flow, after the caption (H-1219)
      expect(caption.querySelector('.panel-caption .sr-zero')).toBeNull(); // CAT-080: the caption itself reads only "<place>, Example"
      const body = p.querySelector('.panel-body')!;
      expect(body.hasAttribute('inert')).toBe(true);
      // Nothing in a panel sits outside the inert body except the caption.
      expect(Array.from(p.children).map((c) => c.tagName)).toEqual(['FIGCAPTION', 'DIV']);
    }
  });

  it('HOME-041 / AC 5: the only focusable controls are the hero buttons, the step links and the six band actions', async () => {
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
      'Add cards',
      'Open Collection',
      'Open Wishlist',
      'Open Friends',
      'Open Decks',
    ]);
  });

  it('HOME-042: example numbers are consistent (40 = energy bars = domains; 115 = rail places)', () => {
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    expect(EXAMPLE_DECK_STATS.bars.map((b) => b.copies)).toEqual([7, 12, 8, 4, 0, 2, 3, 4]);
    expect(sum(EXAMPLE_DECK_STATS.bars.map((b) => b.copies))).toBe(EXAMPLE_DECK_STATS.counted);
    expect(sum(EXAMPLE_DECK_STATS.distribution.map((d) => d.copies))).toBe(40);
    for (const b of EXAMPLE_DECK_STATS.bars) expect(sum(b.segments.map((s) => s.copies))).toBe(b.copies);
    const [master, ...places] = EXAMPLE_RAIL;
    expect(sum(places.map((r) => r.count))).toBe(master.count);
  });

  it('HOME-044 / HOME-042 / AC 7: no meta wording, no percentage, no price, no middle dot and no player name, in the visible or the hidden text', async () => {
    const el = await render();
    const all = text(el);
    for (const word of ['win rate', 'play rate', 'trending', 'popular', 'best deck', 'coming soon']) expect(all.toLowerCase()).not.toContain(word);
    expect(all).not.toMatch(/\b(tier|meta)\b/i);
    expect(all).not.toMatch(/·|[$€]/);
    // The stats card's own text for screen readers has the deck's domain split in percent. It is in an inert
    // panel, so nobody gets it; everything seen or spoken has none.
    const reached = el.cloneNode(true) as HTMLElement;
    reached.querySelectorAll('[inert] .visually-hidden').forEach((n) => n.remove());
    expect(text(reached)).not.toMatch(/\d\s?%/);
    for (const player of ['ASC Evansrhim', 'Sonecon', 'DiamondHat', 'BQO Caravaggio', 'CTCG DZiden', 'lets see lol', 'HXN Gonkra', 'On Curve Willy']) expect(all).not.toContain(player);
  });

  it('HOME-050 / AC 8: no "coming soon", no stale Ownership actions, none of the invented examples, no /styleguide link', async () => {
    const el = await render();
    const all = text(el).toLowerCase();
    expect(all).not.toContain('coming soon');
    expect(all).not.toContain('deck view is coming soon');
    expect(all).not.toContain('import your cards');
    expect(all).not.toContain('see an example deck');
    for (const old of ['storm control', 'missing card,', 'rally banner', 'storm caller', 'regional qualifier', 'store championship', 'player 1']) expect(all).not.toContain(old);
    expect(Array.from(el.querySelectorAll('.placeholder')).map(text)).not.toContain('Missing card');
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

  it('HOME-010: the fan shows three real cards, back to front, in the three ownership states, each with a text label', async () => {
    const el = await render();
    const chips = Array.from(el.querySelectorAll('.fan app-ownership-chip')).map(text);
    expect(Array.from(el.querySelectorAll('.fan-art')).map((a) => text(a.querySelector('.placeholder')))).toEqual(['Falling Star', 'Thousand-Tailed Watcher', 'Hextech Ray']);
    expect(chips).toEqual(['0 of 3 available', '1 of 3 available', '3 of 3 available']);
  });

  it('HOME-040 / AC 6: Home reads no collection, deck or wishlist store and makes no network request; only the sync log is read (the gate)', async () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    try {
      const el = await render();
      expect(el.querySelectorAll('figure.panel').length).toBe(7);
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

  it('HOME-040 / AC 6: no file of Home imports card data, a store, Firebase or a whole screen', () => {
    const dir = resolve(process.cwd(), 'src/app/pages/home');
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'))) {
      const imports = Array.from(readFileSync(resolve(dir, file), 'utf8').matchAll(/^import (?!type)[^;]*? from '([^']+)'/gm), (m) => m[1]);
      expect(imports.filter((i) => /cards\.json|card-data|-stores?$|firebase|scan-screen|guide-view|guided-deck|friend-tile$|legality/.test(i)), file).toEqual([]);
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

  it('SPEC-017 AC 14 / H-1420 H4-H8: the showcase band texts', async () => {
    const el = await render();
    expect(Array.from(el.querySelectorAll('section.feature .feature-text')).map(text)).toEqual([
      'Go step by step from Legend to finished deck, then test your opening hand.',
      'Or add them by deck or by set.',
      'Sort them into folders, see prices, and mark foils and promos.',
      "Add a deck's missing cards in one step.",
      'Browse their cards and decks, then offer a trade.',
      "Lock a deck's copies. Restore any saved version.",
      'The Top 8 of a Regional Championship.',
    ]);
  });

  /** Every picture Home shows now, by address. */
  const shown = (el: HTMLElement, sel = '') => Array.from(el.querySelectorAll(`${sel} img.card-image:not(.dimmed)`)).map((i) => i.getAttribute('src'));

  it('HOME-080 / SPEC-017 AC 17: the hero\'s three pictures are asked for first, Hextech Ray before the others; the Legends once a panel that shows them is near, once for both panels; each place keeps its named placeholder until then', async () => {
    const p = stubPictures();
    const el = await render('open');
    expect(p.asked).toEqual([...HERO_PICTURES]);
    expect(shown(el)).toEqual([]);
    p.arrive(HERO_PICTURES);
    await settle();
    expect(new Set(shown(el))).toEqual(new Set(HERO_PICTURES));
    // The fan, the guide cards, the strip, the tiles and the wishes; the Legends still wait.
    expect(shown(el).length).toBe(3 + 3 + 1 + 2 + 2);
    p.near(el.querySelector('#friends .panel')!);
    p.near(el.querySelector('#winning-decks .panel')!);
    expect(p.asked).toEqual([...HERO_PICTURES, ...LEGEND_PICTURES]);
    p.arrive(LEGEND_PICTURES);
    await settle();
    expect(shown(el, '#friends').length).toBe(3);
    expect(shown(el, '#winning-decks').length).toBe(8);
    expect(Array.from(el.querySelectorAll('.placeholder:not(.dimmed)')).map(text)).toEqual([]);
  });

  it('HOME-081 / SPEC-017 AC 18: with data saver on, no picture is asked for and every place keeps its placeholder; the texts and actions are as usual', async () => {
    const p = stubPictures();
    Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true });
    const el = await render('open');
    p.near(el.querySelector('#friends .panel')!);
    p.near(el.querySelector('#winning-decks .panel')!);
    expect(p.asked).toEqual([]);
    expect(shown(el)).toEqual([]);
    expect(el.querySelectorAll('.feature-actions a').length).toBe(6);
  });

  it('HOME-070 / SPEC-017 AC 20: the fan fills once: pictures that come during the entrance wait for its end, and then show with the fill at rest', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const p = stubPictures();
    const el = await render();
    const fan = el.querySelector<HTMLElement>('app-ownership-fan')!;
    expect(fan.querySelectorAll('.art--fill-in').length).toBe(3);
    p.arrive(HERO_PICTURES);
    await settle();
    expect(shown(fan)).toEqual([]);
    vi.advanceTimersByTime(ENTRANCE_MS);
    await settle();
    expect(shown(fan).length).toBe(3);
    expect(fan.querySelectorAll('.art--fill-in').length).toBe(0);
    expect(fan.classList.contains('fan--deal')).toBe(true);
  });
});
