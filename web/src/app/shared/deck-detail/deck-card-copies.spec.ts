import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { computePlaces } from '../../core/copies';
import { DeckCardContent } from './deck-card-content';
import { DeckMissing } from './deck-missing';
import { deckCardCopies } from './copies-view';
import { DETAIL_DECK_ID, detailDeck, detailView } from './detail-fixtures';
import { JINX, KENNEN, SHOWCASE, ac3, ionOwnershipCard } from './copies-fixtures';

const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

describe('H-722 card details and Missing area render the copies (SPEC-005 OWN-142, OWN-143)', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('SPEC-005 AC 60 / AC 61 / OWN-142: "This deck" lists held and shortfall lines with Move here; "Other decks using this card" is gone', () => {
    const input = ac3();
    const copies = deckCardCopies({
      places: computePlaces(input),
      deckId: KENNEN,
      card: ionOwnershipCard(),
      folders: input.folders.folders,
      tags: input.tags,
      canMove: true,
      foldersUnreadable: false,
    })!;
    const view = detailView(detailDeck());
    const card = view.sections.flatMap((s) => s.cards)[0];
    const fixture = TestBed.createComponent(DeckCardContent);
    fixture.componentRef.setInput('card', card);
    fixture.componentRef.setInput('copies', copies);
    const moved: unknown[] = [];
    fixture.componentInstance.moveHere.subscribe((p) => moved.push(p));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const thisDeck = text(el.querySelector('[data-test="this-deck"]'));
    expect(thisDeck).toContain('In this deck: 1 of 2');
    expect(thisDeck).toContain('1 × OGN-012');
    expect(thisDeck).toContain('1 more in Showcase (not used for decks)');
    expect(thisDeck).toContain('2 more are in Jinx Aggro');
    const moveButtons = Array.from(el.querySelectorAll<HTMLButtonElement>('[data-test="shortfall"] button'));
    expect(moveButtons.map((b) => b.getAttribute('aria-label'))).toEqual(['Move here from Showcase', 'Move here from Jinx Aggro']);
    moveButtons[0].click();
    expect(moved).toEqual([{ kind: 'folder', folderId: SHOWCASE }]);
    expect(text(el.querySelector('[data-test="not-available"]'))).toContain('3 owned but not available');
    // OWN-126: spoken "Jinx Aggro, holds 2" (a zero-size hidden text after the name, H-1219); "Holds 2" shown, aria-hidden.
    const deckRow = el.querySelector(`a[href="/decks/${JINX}"]`)!;
    expect(text(deckRow.querySelector('.sr-zero'))).toBe(', holds 2');
    expect(text(deckRow.querySelector('.link-text'))).toBe('Jinx Aggro, holds 2');
    expect(deckRow.querySelector('.row-attr')!.getAttribute('aria-hidden')).toBe('true');
    expect(text(deckRow.querySelector('.row-attr'))).toBe('Holds 2');
    expect(text(el.querySelector('[data-test="not-available"]'))).toContain('Showcase, 1 copy, Not used for decks');
    expect(el.querySelector(`a[href="/decks/${JINX}"]`)).not.toBeNull();
    expect(text(el)).not.toContain('Other decks using this card');
  });

  it('SPEC-005 AC 62 / OWN-143: the Missing area shows Fill with free copies only when copies can move', () => {
    const view = detailView(detailDeck(DETAIL_DECK_ID));
    const fixture = TestBed.createComponent(DeckMissing);
    fixture.componentRef.setInput('view', view);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-test="fill-free"]')).toBeNull();
    expect(view.missing.length).toBeGreaterThan(0); // DETAIL_OWNED leaves the deck short
    let fired = 0;
    fixture.componentInstance.fillRequested.subscribe(() => fired++);
    fixture.componentRef.setInput('fillable', 2);
    fixture.detectChanges();
    const button = el.querySelector<HTMLButtonElement>('[data-test="fill-free"]')!;
    expect(text(button)).toContain('Fill with free copies');
    button.click();
    expect(fired).toBe(1);
  });
});
