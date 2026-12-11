/**
 * SPEC-007 COLL-103 (c) v0.40 and COLL-004 / AC 88 in the rendered Collection card dialog (H-1207, H-1212 idea B):
 * the printing heading is the label with a copies chip (no middle dot), the details line has no "#" or dot,
 * and the rarity sits on its own line only when the printing has one. `cardDetail` itself is covered in
 * collection-view.spec.ts; this file checks what the dialog puts in the DOM.
 */
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import committedSnapshot from '../../../../../data/cards.json';
import type { CardSnapshotFile } from '../../core/cards/card-snapshot';
import type { PlayableCard } from '../../core/decks/types';
import { CardDialog, CardDialogData } from './card-dialog';
import { CardDetail } from './collection-view';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const card = (committedSnapshot as unknown as CardSnapshotFile).cards[0] as PlayableCard;

function detail(over: Partial<CardDetail>): CardDetail {
  return {
    tile: { standIn: false, thumbnailUrl: null, fullUrl: null },
    card: { name: card.name, card },
    printingLabel: 'OGN-042',
    printingCount: '3 copies',
    rarityLine: null,
    excludedLine: null,
    details: null,
    ownedHeading: null,
    printings: [],
    lockedIn: [],
    couldFit: [],
    couldFitEmpty: 'None of your decks use this card.',
    decksUnreadable: false,
    ban: null,
    ...over,
  } as unknown as CardDetail;
}

const dialogRef = () => ({
  close: () => undefined,
  disableClose: false,
  backdropClick: () => new Subject<MouseEvent>(),
  keydownEvents: () => new Subject<KeyboardEvent>(),
  afterClosed: () => new Subject<unknown>(),
});

function render(d: CardDetail): HTMLElement {
  const data: CardDialogData = { entryId: 'e1', detail: () => d, neighbour: () => null, stepping: false };
  TestBed.configureTestingModule({
    imports: [CardDialog],
    providers: [provideRouter([]), { provide: MAT_DIALOG_DATA, useValue: data }, { provide: MatDialogRef, useValue: dialogRef() }],
  });
  const fixture = TestBed.createComponent(CardDialog);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('SPEC-007 card dialog printing lines (COLL-103 (c) v0.40, COLL-004, H-1207, H-1212)', () => {
  it('SPEC-007 COLL-004 / AC 88: the rarity "Epic" renders on its own line under the details line "Origins (OGN) 042/298"', () => {
    const el = render(detail({ details: 'Origins (OGN) 042/298', rarityLine: 'Epic' }));
    const details = el.querySelector('p.details-line');
    const rarity = el.querySelector('p.rarity-line');
    expect(text(details)).toBe('Origins (OGN) 042/298');
    expect(text(rarity)).toBe('Epic');
    // Its own <p>, right after the details line, and not part of it.
    expect(details!.nextElementSibling).toBe(rarity);
    expect(text(details)).not.toContain('Epic');
    expect(text(details)).not.toMatch(/[#·]/);
  });

  it('SPEC-007 COLL-004 / AC 88: a printing with no rarity renders no rarity line (and no empty paragraph)', () => {
    const el = render(detail({ details: 'Origins (OGN) 042/298', rarityLine: null }));
    expect(text(el.querySelector('p.details-line'))).toBe('Origins (OGN) 042/298');
    expect(el.querySelector('p.rarity-line')).toBeNull();
    expect([...el.querySelectorAll('.info p')].filter((p) => text(p) === '')).toEqual([]);
  });

  it('SPEC-007 COLL-103 (c) v0.40 / OWN-170: the heading is "OGN-042" with the "3 copies" chip, read as "OGN-042, 3 copies"; no middle dot', () => {
    const el = render(detail({ details: 'Origins (OGN) 042/298', rarityLine: 'Epic' }));
    const heading = el.querySelector('p.printing')!;
    expect(heading.firstChild!.textContent!.trim()).toBe('OGN-042');
    const chip = heading.querySelector('app-meta-chip')!;
    expect(text(chip.querySelector('.t'))).toBe('3 copies');
    expect(text(chip.querySelector('.visually-hidden'))).toBe(',');
    expect(text(heading)).toBe('OGN-042, 3 copies');
    expect(text(el.querySelector('.info'))).not.toContain('·');
  });

  it('SPEC-007 COLL-103 (c) v0.40: a Showcase printing reads "OGN-007a Showcase" with its "1 copy" chip', () => {
    const el = render(detail({ printingLabel: 'OGN-007a Showcase', printingCount: '1 copy', details: 'Origins (OGN) 007a', rarityLine: 'Epic' }));
    const heading = el.querySelector('p.printing')!;
    expect(heading.firstChild!.textContent!.trim()).toBe('OGN-007a Showcase');
    expect(text(heading.querySelector('app-meta-chip .t'))).toBe('1 copy');
    expect(text(el.querySelector('p.details-line'))).toBe('Origins (OGN) 007a');
  });
});
