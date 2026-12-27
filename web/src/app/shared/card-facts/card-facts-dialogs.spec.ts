/**
 * H-980 (RJ 2026-12-09, H-979 / H-981: "Keep it consistent between every card dialog"): every card dialog renders the
 * one SPEC-005 OWN-014a Card block: the Deck detail card content (OWN-112 (g)), the deck editor card sheet (SPEC-006
 * DECK-149), the Wishlist details (SPEC-016 WISH-033 (g)) and the Collection card dialog (SPEC-007 COLL-103 (i)).
 */
import { type Provider, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import type { CollectionCatalogView, PlayableCard, Printing } from '../../core/decks/types';
import type { WishlistEntryView } from '../../core/wishlist/types';
import { CARD_SYMBOLS, RIOT_SYMBOLS } from '../card-text/card-symbols';
import { TEST_ART, TEST_SYMBOLS } from '../card-text/card-text-fixtures';
import { CardDialog, type CardDialogData } from '../collection/card-dialog';
import type { CardDetail } from '../collection/collection-view';
import { KEYWORD_INDEX } from '../collection/keyword-list';
import { DeckCardContent } from '../deck-detail/deck-card-content';
import { detailDeck, detailView } from '../deck-detail/detail-fixtures';
import { EditorCardDialog, type EditorCardData } from '../deck-editor/editor-sheets';
import { WishlistDetails } from '../wishlist/wishlist-details';
import type { CardFactsInput } from './card-facts';
import { BODY_SPELL, KAISA, factsCard } from './card-facts-fixtures';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** The Card block's lines, rules text last. */
function factLines(root: HTMLElement): string[] {
  const block = root.querySelector('app-card-facts');
  if (!block) return [];
  return Array.from(block.querySelectorAll('p')).map(text);
}

function playable(f: CardFactsInput, name = 'Test Card'): PlayableCard {
  return {
    cardKey: 'test card',
    name,
    championTag: null,
    isSignature: null,
    isPreview: null,
    keywords: [],
    tags: [],
    flavorText: null,
    printingIds: ['OGN-001'],
    defaultPrintingId: 'OGN-001',
    ...f,
  };
}

const dialogRef = () => ({
  close: () => undefined,
  disableClose: false,
  backdropClick: () => new Subject<MouseEvent>(),
  keydownEvents: () => new Subject<KeyboardEvent>(),
  afterClosed: () => new Subject<unknown>(),
});

function renderDeckView(f: CardFactsInput): HTMLElement {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const card = detailView(detailDeck()).sections.flatMap((s) => s.cards)[0];
  const fixture = TestBed.createComponent(DeckCardContent);
  fixture.componentRef.setInput('card', { ...card, card: { ...card.card!, ...f } });
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

function renderEditor(f: CardFactsInput): HTMLElement {
  const data: EditorCardData = {
    cardKey: 'test card',
    card: () => playable(f),
    name: () => 'Test Card',
    imageUrl: () => null,
    inZones: () => [],
    addable: () => [],
    setQty: () => undefined,
    addTo: () => undefined,
  };
  TestBed.configureTestingModule({
    imports: [EditorCardDialog],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: MatDialogRef, useValue: dialogRef() },
    ],
  });
  const fixture = TestBed.createComponent(EditorCardDialog);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

function renderCollection(f: CardFactsInput): HTMLElement {
  const d = {
    tile: { standIn: false, thumbnailUrl: null, fullUrl: null, cardKey: 'test card' },
    card: { name: 'Test Card', card: playable(f) },
    printingLine: 'OGN-001 · 1 copy',
    rarityLine: 'Common',
    excludedLine: null,
    details: 'Origins (OGN) 001',
    ownedHeading: null,
    printings: [],
    lockedIn: [],
    couldFit: [],
    couldFitEmpty: 'None of your decks use this card.',
    decksUnreadable: false,
    ban: null,
  } as unknown as CardDetail;
  const data: CardDialogData = { entryId: 'e1', detail: () => d, neighbour: () => null, stepping: false };
  TestBed.configureTestingModule({
    imports: [CardDialog],
    providers: [
      provideRouter([]),
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: MatDialogRef, useValue: dialogRef() },
    ],
  });
  const fixture = TestBed.createComponent(CardDialog);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

function renderWishlist(f: CardFactsInput, name = 'Ion Arc'): HTMLElement {
  const printing: Printing = {
    printingId: 'OGN-001',
    cardKey: 'test card',
    setCode: 'OGN',
    collectorNumber: '001',
    publicCode: 'OGN-001',
    rarity: null,
    variant: { kind: 'base', label: null, evidence: null },
    art: { thumbnailUrl: null, fullUrl: null, artist: null },
  };
  const catalog: CollectionCatalogView = {
    catalogVersion: 't',
    sets: [{ code: 'OGN', name: 'Origins', setOrder: 0, releaseStatus: null, printingCount: 1 }],
    cards: { 'test card': playable(f, name) },
    printings: { 'OGN-001': printing },
  };
  const view: WishlistEntryView = {
    entry: {
      id: 'w_000001',
      cardKey: 'test card',
      printingId: 'OGN-001',
      anyPrinting: true,
      want: 1,
      fromDecks: {},
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    },
    cardName: name,
    printingLabel: 'OGN-001',
    imageUrl: null,
    deckLinked: false,
    neededFor: [],
    chipText: null,
    owned: 0,
    ownedThisPrinting: null,
    places: null,
    ban: { status: 'not-banned' },
  };
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(WishlistDetails);
  fixture.componentRef.setInput('view', view);
  fixture.componentRef.setInput('catalog', catalog);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const BODY_LINES = ['Card Type: Spell', 'Domain: Body', 'Energy: 1 | Power: 2 Body', 'Deal 2 to a unit.'];
const KAISA_LINES = ['Card Type: Champion Unit', 'Domain: Fury', 'Energy: 4 | Power: 1 Fury', 'Might: 4'];

function expectClean(el: HTMLElement): void {
  const block = text(el.querySelector('app-card-facts'));
  expect(block).not.toContain('·');
  expect(block).not.toContain('Cost');
  expect(block).not.toMatch(/\bbody\b/);
}

const symbolsOff: Provider = { provide: RIOT_SYMBOLS, useValue: false };
const symbolsOn: Provider = { provide: CARD_SYMBOLS, useValue: signal(TEST_SYMBOLS) };
const renderers = [renderDeckView, renderEditor, renderWishlist, renderCollection];

describe('SPEC-022 symbols in Card facts, every card dialog (H-1794)', () => {
  /** A token, so the symbol shows only when the dialog passes the stored `type` (SYM-022). */
  const token = factsCard({ category: 'token', type: 'unit', domains: ['fury', 'calm'], stats: { energy: 12, power: 1, might: 5 }, text: 'Pay [1].' });
  const lines = ['Card Type: Token', 'Domain: Fury, Calm', 'Energy: 12 | Power: 1 Fury / Calm', 'Might: 5'];

  it('A11 / SYM-021 / SYM-022: symbols on: every dialog draws the same symbols and reads and copies the same words, the energy once', () => {
    for (const render of renderers) {
      TestBed.configureTestingModule({ providers: [symbolsOn] });
      const el = render(token);
      const facts = [...el.querySelectorAll('app-card-facts .fact')];
      expect(facts.map((f) => f.textContent), render.name).toEqual(lines);
      const drawn = facts.map((f) => [...f.querySelectorAll('svg')].map((s) => s.querySelector('.disc')?.getAttribute('fill') ?? s.getAttribute('viewBox')));
      const [fury, calm] = [TEST_ART.fury.disc, TEST_ART.calm.disc];
      expect(drawn, render.name).toEqual([[TEST_ART.unit.viewBox], [fury, calm], ['0 0 24 24', fury, calm], [TEST_ART.might.viewBox]]);
      // SYM-013: silent, and only the energy number is hidden text (the circle draws it).
      expect(facts.flatMap((f) => [...f.querySelectorAll('svg')]).every((s) => s.getAttribute('aria-hidden') === 'true')).toBe(true);
      expect(facts.flatMap((f) => [...f.querySelectorAll('.sr-zero')]).map(text)).toEqual(['12']);
      expect(text(el.querySelector('app-card-facts .rules'))).toBe('Pay 1 energy.');
      TestBed.resetTestingModule();
    }
  });

  it('A10 / A14: symbols off: every dialog shows plain lines and token text, nothing drawn or hidden', () => {
    for (const render of renderers) {
      TestBed.configureTestingModule({ providers: [symbolsOff] });
      const block = render(token).querySelector('app-card-facts')!;
      expect([...block.querySelectorAll('.fact')].map((f) => f.innerHTML), render.name).toEqual(lines);
      expect(text(block.querySelector('.rules'))).toBe('Pay [1].');
      expect(block.querySelector('app-card-symbol, .sr-zero')).toBeNull();
      TestBed.resetTestingModule();
    }
  });
});

describe('H-980 Card facts in every card dialog (OWN-014a)', () => {
  it('OWN-112 (g) / OWN-014a / AC 90: the Deck detail card dialog shows the Card block, one Label: value line each, then the rules text', () => {
    const el = renderDeckView(BODY_SPELL);
    expect(text(el.querySelector('app-card-facts h3'))).toBe('Card');
    expect(factLines(el)).toEqual(BODY_LINES);
    expectClean(el);
  });

  it("OWN-112 (g) / AC 90: Kai'Sa, Survivor in the Deck detail card dialog", () => {
    expect(factLines(renderDeckView(KAISA))).toEqual(KAISA_LINES);
  });

  it('OWN-060 / AC 10: domains null and category unknown read "Card Type: Unknown", "Domain: Unknown", no Might line', () => {
    const el = renderDeckView(factsCard({ category: 'unknown', domains: null }));
    expect(factLines(el)).toEqual(['Card Type: Unknown', 'Domain: Unknown']);
  });

  it('DECK-149 / AC 67: the editor card sheet shows the OWN-014a lines; no Domains dt/dd, no bare "Power 2", no Cost, no "·"', () => {
    const el = renderEditor(BODY_SPELL);
    expect(factLines(el)).toEqual(BODY_LINES);
    expect(el.querySelector('dl, dt, dd')).toBeNull();
    expect(text(el)).not.toContain('Domains');
    expect(text(el)).not.toMatch(/Power 2/);
    expectClean(el);
    TestBed.resetTestingModule();
    expect(factLines(renderEditor(KAISA))).toEqual(KAISA_LINES);
  });

  it('WISH-033 (g) / AC 15: the Wishlist details show the OWN-014a Card lines (Ion Arc: Spell, Fury, Energy 2 | Power 1 Fury)', () => {
    const ion = factsCard({ domains: ['fury'], stats: { energy: 2, power: 1 } });
    const el = renderWishlist(ion);
    expect(factLines(el)).toEqual(['Card Type: Spell', 'Domain: Fury', 'Energy: 2 | Power: 1 Fury']);
    // In order: after "You own", before Remove from wishlist (WISH-033 (f), (g), (h)).
    const all = text(el);
    expect(all.indexOf("You don't own any yet")).toBeLessThan(all.indexOf('Card Type: Spell'));
    expect(all.indexOf('Card Type: Spell')).toBeLessThan(all.indexOf('Remove from wishlist'));
    TestBed.resetTestingModule();
    expect(factLines(renderWishlist(BODY_SPELL))).toEqual(BODY_LINES);
  });

  it('COLL-103 (i) / AC 61: the Collection dialog has a Card section with the same lines the deck view shows, after the entry details', () => {
    const body = factsCard({ category: 'unit', isChampionUnit: true, domains: ['body'], stats: { energy: 3, power: 1, might: 4 }, text: 'Rules.' });
    const el = renderCollection(body);
    const lines = factLines(el);
    expect(text(el.querySelector('app-card-facts h3'))).toBe('Card');
    expect(lines).toEqual(['Card Type: Champion Unit', 'Domain: Body', 'Energy: 3 | Power: 1 Body', 'Might: 4', 'Rules.']);
    const all = text(el);
    expect(all.indexOf('Origins (OGN) 001')).toBeLessThan(all.indexOf('Card Type: Champion Unit'));
    TestBed.resetTestingModule();
    expect(factLines(renderDeckView(body))).toEqual(lines);
  });

  it('H-980: the four dialogs render the Body spell identically', () => {
    const results: string[][] = [];
    for (const render of [renderDeckView, renderEditor, renderWishlist, renderCollection]) {
      results.push(factLines(render(BODY_SPELL)));
      TestBed.resetTestingModule();
    }
    for (const r of results) expect(r).toEqual(BODY_LINES);
  });

  it('OWN-014b / AC 90a (H-1799): every card dialog shows a gear\'s Might as "+3" and its second text as its own line under the rules text, keywords as tags', () => {
    const gear = factsCard({ category: 'gear', stats: { might: 3, mightBonus: 3 }, text: 'Attach this.', effect: '[Tank] (I must be assigned combat damage first.)' });
    for (const render of renderers) {
      const el = render(gear);
      expect(factLines(el).slice(-3), render.name).toEqual(['Might: +3', 'Attach this.', 'Tank (I must be assigned combat damage first.)']);
      expect(el.querySelectorAll('app-card-facts .rules')[1].querySelector('app-keyword-tag'), render.name).not.toBeNull();
      TestBed.resetTestingModule();
    }
  });

  it('SPEC-007 COLL-143 (a) / AC 105 (H-1765): the deck view, deck editor and Wishlist details have no Foil copies or Promo copies row, for a printing on the promo list', () => {
    const doc = { schemaVersion: 1, enabled: true, s: {}, was: {}, promo: ['OGN-001', 'OGN-012'] };
    localStorage.setItem('riftPrices.standins', JSON.stringify({ readAt: Date.now(), doc }));
    try {
      for (const render of [renderDeckView, renderEditor, renderWishlist]) {
        const el = render(BODY_SPELL);
        expect(factLines(el)).toEqual(BODY_LINES); // the details are there
        expect(el.querySelector('.mark-row')).toBeNull();
        expect(text(el)).not.toMatch(/Promo copies|Foil copies/);
        TestBed.resetTestingModule();
      }
    } finally {
      localStorage.removeItem('riftPrices.standins');
    }
  });

  it('SPEC-011 AC 23 / KW-057: a host that does not say "keywords per SPEC-011" (the deck editor) shows no Keywords section', async () => {
    const tank = factsCard({ category: 'unit', text: '[Tank] (I must be assigned combat damage first.)' });
    const el = renderEditor(tank);
    expect(factLines(el)).toContain('Tank (I must be assigned combat damage first.)'); // SYM-040: a tag, no brackets
    // Checked with the keyword index loaded: before that no host shows the section (H-1492).
    const index = TestBed.inject(KEYWORD_INDEX);
    await vi.waitFor(() => expect(index().entries.length).toBeGreaterThan(0));
    TestBed.tick();
    expect(el.querySelector('app-keyword-list')).toBeNull();
    expect([...el.querySelectorAll('h3')].map(text)).not.toContain('Keywords');
  });
});
