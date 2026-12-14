/**
 * SPEC-005 0.45 OWN-171 / OWN-112 (a) (H-1471): the art of the deck card content (the desktop Card tab and the deck
 * card dialog / sheet) is always full colour, whatever the card's fill; and SPEC-018 0.3 FRND-071 (c): the content's
 * friend mode for a card of a friend's deck (zone and held copies as the tile shows them, Card facts, Keywords; none of
 * the viewer's own sections or actions).
 */
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import committedSnapshot from '../../../../../data/cards.json';
import type { CardSnapshotFile } from '../../core/cards/card-snapshot';
import { buildReminderIndex } from '../../core/cards/keywords';
import type { OwnershipCard, PlayableCard } from '../../core/decks/types';
import { KEYWORD_INDEX } from '../collection/keyword-list';
import { DeckCardContent } from './deck-card-content';
import { detailDeck, detailView } from './detail-fixtures';

const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const live = committedSnapshot as unknown as CardSnapshotFile;
const realIndex = buildReminderIndex(live);
const scorcher = live.cards.find((c) => c.name === 'Blazing Scorcher') as PlayableCard;

function render(card: OwnershipCard, friend = false): HTMLElement {
  const fixture = TestBed.createComponent(DeckCardContent);
  fixture.componentRef.setInput('card', card);
  fixture.componentRef.setInput('friend', friend);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

/** OWN-171 (b): full state, no dimmed copy, no fill edge, no dim class on the frame. */
function expectFullColour(el: HTMLElement): void {
  const art = el.querySelector('app-card-art .art')!;
  expect(art.classList).toContain('art--full');
  expect(art.classList).not.toContain('art--partial');
  expect(art.classList).not.toContain('art--none');
  expect((art as HTMLElement).style.getPropertyValue('--fill')).toBe('1');
  expect(el.querySelector('.art-frame--dim')).toBeNull();
  expect(el.querySelector('.art-frame')!.className.trim()).toBe('art-frame');
}

describe('SPEC-005 OWN-171 details art in full colour; SPEC-018 FRND-071 friend deck details (H-1471)', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: KEYWORD_INDEX, useValue: signal(realIndex) }] }),
  );

  const cards = () => detailView(detailDeck()).sections.flatMap((s) => s.cards);

  it('OWN-171 AC 95: a partly held card (partial fill on its tile) shows full-colour art in the details; the count label is unchanged', () => {
    const partial = cards().find((c) => c.state === 'partial');
    expect(partial).toBeDefined();
    const el = render(partial!);
    expectFullColour(el);
    expect(text(el.querySelector('.lead'))).toContain(partial!.label);
  });

  it('OWN-171 AC 95: a card held 0 times (darkened tile) shows full-colour art in the details', () => {
    const none = { ...cards()[0], state: 'none', fill: 0, allocated: 0, label: `0 of ${cards()[0].required} available` } as OwnershipCard;
    expectFullColour(render(none));
  });

  it('OWN-171 AC 95: the text placeholder (no image) has no state treatment', () => {
    const none = { ...cards()[0], state: 'none', fill: 0, imageUrl: null } as OwnershipCard;
    const el = render(none);
    expectFullColour(el);
    expect(el.querySelector('.placeholder')).not.toBeNull();
  });

  it('FRND-071 AC 27: friend mode shows the zone and the held copies as the tile, Card facts and Keywords; no This deck, Your printings, Other decks, Fill or Move here', () => {
    const base = cards()[0];
    const card = { ...base, card: scorcher, name: scorcher.name, zone: 'main', allocated: 2, required: 3, state: 'partial', fill: 2 / 3, label: '2 of 3 locked in' } as OwnershipCard;
    const el = render(card, true);
    expectFullColour(el);
    // The tile's text: "2 of 3 available" (the friend tile never says "locked in").
    expect(text(el.querySelector('.lead'))).toContain('Main Deck');
    expect(text(el.querySelector('.lead'))).toContain('2 of 3 available');
    expect(el.querySelector('app-card-facts')).not.toBeNull();
    expect([...el.querySelectorAll('h3')].map(text)).toContain('Keywords');
    expect(text(el.querySelector('app-keyword-list'))).toContain('Accelerate');
    for (const absent of ['This deck', 'Your printings', 'Other decks using this card', 'Fill with free copies', 'Move here', "You don't own this card"]) {
      expect(text(el)).not.toContain(absent);
    }
    expect(el.querySelectorAll('a, button')).toHaveLength(0);
  });

  it('FRND-071 (c): the own deck content (not friend mode) has no Keywords section (OWN-112 unchanged)', () => {
    const card = { ...cards()[0], card: scorcher, name: scorcher.name } as OwnershipCard;
    const el = render(card);
    expect([...el.querySelectorAll('h3')].map(text)).not.toContain('Keywords');
    expect(text(el)).toContain('Your printings');
  });
});
