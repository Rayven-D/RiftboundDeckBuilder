/**
 * SPEC-011 0.3.0 Keywords section in the Collection card dialog (KW-050…058, COLL-107) and the Wishlist details
 * (KW-057, WISH-033 (g)), on real cards from the committed snapshot `data/cards.json`.
 */
import { type Provider, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import committedSnapshot from '../../../../../data/cards.json';
import { CARD_SNAPSHOT } from '../../core/cards/card-data';
import type { CardSnapshotFile } from '../../core/cards/card-snapshot';
import { EMPTY_REMINDER_INDEX, ReminderIndex, buildReminderIndex } from '../../core/cards/keywords';
import type { CollectionCatalogView, PlayableCard } from '../../core/decks/types';
import type { WishlistEntryView } from '../../core/wishlist/types';
import { CARD_SYMBOLS, RIOT_SYMBOLS } from '../card-text/card-symbols';
import { TEST_SYMBOLS } from '../card-text/card-text-fixtures';
import { WishlistDetails } from '../wishlist/wishlist-details';
import { CardDialog, CardDialogData } from './card-dialog';
import { CardDetail } from './collection-view';
import { KEYWORD_INDEX } from './keyword-list';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const live = committedSnapshot as unknown as CardSnapshotFile;
const realIndex = buildReminderIndex(live);
const real = (name: string): PlayableCard => live.cards.find((c) => c.name === name)!;

function detail(card: PlayableCard): CardDetail {
  return {
    tile: { standIn: false, thumbnailUrl: null, fullUrl: null },
    card: { name: card.name, card },
    printingLabel: card.printingIds[0],
    printingCount: '1 copy',
    excludedLine: null,
    details: null,
    ownedHeading: null,
    printings: [],
    lockedIn: [],
    couldFit: [],
    couldFitEmpty: 'None of your decks use this card.',
    decksUnreadable: false,
    ban: null,
  } as unknown as CardDetail;
}

const dialogRef = () => ({
  close: () => undefined,
  disableClose: false,
  backdropClick: () => new Subject<MouseEvent>(),
  keydownEvents: () => new Subject<KeyboardEvent>(),
  afterClosed: () => new Subject<unknown>(),
});

/** `index`: a fixture index; `snapshot`: the default KEYWORD_INDEX, fed by this CARD_SNAPSHOT loader. */
function setup(card: PlayableCard, opts: { index?: ReminderIndex; snapshot?: () => Promise<CardSnapshotFile> } = {}) {
  const data: CardDialogData = { entryId: 'e1', detail: () => detail(card), neighbour: () => null, stepping: false };
  TestBed.configureTestingModule({
    imports: [CardDialog],
    providers: [
      provideRouter([]),
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: MatDialogRef, useValue: dialogRef() },
      { provide: RIOT_SYMBOLS, useValue: false },
      ...(opts.index ? [{ provide: KEYWORD_INDEX, useValue: signal(opts.index) }] : []),
      ...(opts.snapshot ? [{ provide: CARD_SNAPSHOT, useValue: opts.snapshot }] : []),
    ],
  });
  const fixture = TestBed.createComponent(CardDialog);
  fixture.detectChanges();
  return fixture;
}
const render = (card: PlayableCard, index: ReminderIndex = realIndex) => setup(card, { index }).nativeElement as HTMLElement;

const headings = (el: HTMLElement) => [...el.querySelectorAll('h3')].map(text);
const rows = (el: HTMLElement) =>
  [...el.querySelectorAll('app-keyword-list li')].map((li) => [text(li.querySelector('.chip')), text(li.querySelector('.definition'))]);

describe('SPEC-011 card dialog Keywords section (KW-050…058, COLL-107)', () => {
  it('AC 1 / KW-050 / KW-051: Blazing Scorcher shows the tag and the reminder as visible text, no source line', () => {
    const el = render(real('Blazing Scorcher'));
    expect(headings(el)).toContain('Keywords');
    expect(rows(el)).toEqual([
      ['Accelerate', 'You may pay [1][C] as an additional cost to have me enter ready.'],
    ]);
  });

  it('AC 20 / KW-055 / K1: tag, then reminder (no source line); nothing in the list is focusable', () => {
    const el = render(real('Blazing Scorcher'));
    const li = el.querySelector('app-keyword-list li')!;
    expect([...li.children].map((c) => c.className)).toEqual(['chip', 'definition']);
    expect(el.querySelector('app-keyword-list')!.querySelectorAll('button, a, input, [tabindex]').length).toBe(0);
  });

  it('AC 24 / KW-058: with the symbols off, [1][C] reads the same in the reminder and in the rules text line of the same dialog', () => {
    const el = render(real('Blazing Scorcher'));
    expect(text(el.querySelector('app-card-facts .rules'))).toContain('[1][C]');
    expect(text(el.querySelector('app-keyword-list .definition'))).toContain('You may pay [1][C] as');
  });

  it('AC 4 / KW-050: Akshan, Mischievous shows the Weaponmaster row with another card as the source', () => {
    const entry = realIndex.entries.find((e) => e.keywordId === 'weaponmaster')!;
    expect(rows(render(real('Akshan, Mischievous')))).toEqual([
      ['Weaponmaster', entry.template.replace('[Equip]', 'Equip')], // SYM-009: a keyword in a reminder is a tag too
    ]);
  });

  it('SYM-040 / SYM-043: the label is a tag with a plain end and its keyword color; the rules text shows the same keyword as a tag', () => {
    const el = render(real('Blazing Scorcher'));
    const label = el.querySelector<HTMLElement>('.chip > app-keyword-tag')!;
    expect([...label.classList]).toEqual([]);
    expect(label.style.backgroundColor).not.toBe('');
    const inRules = el.querySelector<HTMLElement>('.rules app-keyword-tag')!;
    expect(text(inRules)).toBe('Accelerate');
    expect(inRules.style.backgroundColor).toBe(label.style.backgroundColor);

    // Reaction is pointed in Honeyfruit's rules text, plain as a label.
    TestBed.resetTestingModule();
    const fruit = render(real('Honeyfruit'));
    const reaction = (place: string) => [...fruit.querySelectorAll(`${place} app-keyword-tag`)].find((t) => text(t) === 'Reaction')!;
    expect(reaction('.rules').classList).toContain('point');
    expect([...reaction('.chip').classList]).toEqual([]);
  });

  it('AC 6 / KW-052: Akali, Deadly Weapon shows only Empower; no Empowered row and RJ’s sentence nowhere', () => {
    const el = render(real('Akali, Deadly Weapon'));
    expect(rows(el).map((r) => r[0])).toEqual(['Empower']);
    expect(el.textContent).not.toContain('empowers a cards ability');
  });

  it('AC 18 / KW-053 / KW-056: no Keywords heading for a card with no reminder or with null text', () => {
    for (const card of [{ ...real('Blazing Scorcher'), text: 'Draw 2.' }, { ...real('Blazing Scorcher'), text: null as unknown as string }]) {
      TestBed.resetTestingModule();
      const el = render(card);
      expect(headings(el)).not.toContain('Keywords');
      expect(el.querySelector('app-keyword-list')).toBeNull();
    }
  });

  it('AC 18 / KW-056: the snapshot fails to load: no section, no error, and the rest of the dialog works', async () => {
    const fixture = setup(real('Blazing Scorcher'), { snapshot: () => Promise.reject(new Error('chunk failed')) });
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(headings(el)).not.toContain('Keywords');
    expect(text(el.querySelector('.title'))).toBe('Blazing Scorcher');
    expect(headings(el)).toContain('Card');
  });

  it('KW-010: the default index is derived from the card snapshot once it loads', async () => {
    const fixture = setup(real('Chemtech Enforcer'), { snapshot: () => Promise.resolve(live) });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(rows(fixture.nativeElement)).toEqual([
      ['Assault 2', "+2 [S] while I'm an attacker."],
    ]);
  });

  it('KW-056: an empty index hides the section', () => {
    expect(headings(render(real('Blazing Scorcher'), EMPTY_REMINDER_INDEX))).not.toContain('Keywords');
  });

  it('AC 19 / KW-054: a Legend and a token carrying the same text show the same rows', () => {
    const legend = real('Eye of Twilight');
    const legendRows = rows(render(legend));
    TestBed.resetTestingModule();
    const tokenRows = rows(render({ ...legend, category: 'token' }));
    expect(legendRows.length).toBeGreaterThan(0);
    expect(tokenRows).toEqual(legendRows);
  });
});

function renderWishlist(card: PlayableCard, providers: Provider[] = []): HTMLElement {
  const printingId = card.printingIds[0];
  const catalog: CollectionCatalogView = {
    catalogVersion: 't',
    sets: [],
    cards: { [card.cardKey]: card },
    printings: { [printingId]: live.printings.find((p) => p.printingId === printingId)! },
  };
  const view: WishlistEntryView = {
    entry: {
      id: 'w_000001',
      cardKey: card.cardKey,
      printingId,
      anyPrinting: true,
      want: 1,
      fromDecks: {},
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    },
    cardName: card.name,
    printingLabel: printingId,
    imageUrl: null,
    deckLinked: false,
    neededFor: [],
    chipText: null,
    owned: 0,
    ownedThisPrinting: null,
    places: null,
    ban: { status: 'not-banned' },
  };
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: KEYWORD_INDEX, useValue: signal(realIndex) }, ...providers] });
  const fixture = TestBed.createComponent(WishlistDetails);
  fixture.componentRef.setInput('view', view);
  fixture.componentRef.setInput('catalog', catalog);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('SPEC-011 KW-057 Wishlist details (WISH-033 (g))', () => {
  it('AC 23 / KW-057: Chemtech Enforcer shows the same "Assault 2" row after the rules text line', () => {
    const el = renderWishlist(real('Chemtech Enforcer'));
    expect(rows(el)).toEqual([
      ['Assault 2', "+2 [S] while I'm an attacker."],
    ]);
    const facts = el.querySelector('app-card-facts')!;
    const list = el.querySelector('app-keyword-list')!;
    expect(facts.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(text(list.closest('section')!.querySelector('h3'))).toBe('Keywords');
  });

  it('SYM-004 / SYM-009: with symbols on, [1][C] reads the same in the rules text and the reminder, by the open card', () => {
    const symbols = { provide: CARD_SYMBOLS, useValue: signal(TEST_SYMBOLS) };
    const el = renderWishlist({ ...real('Blazing Scorcher'), domains: ['calm'] }, [symbols]);
    for (const place of ['.rules', '.definition']) {
      expect(text(el.querySelector(place)), place).toContain('You may pay 1 energy, 1 Calm Power as');
    }
  });

  it('KW-053: no Keywords section in the Wishlist details for a card with none', () => {
    const el = renderWishlist({ ...real('Chemtech Enforcer'), text: 'When you play me, discard 1.' });
    expect(el.querySelector('app-keyword-list')).toBeNull();
  });
});
