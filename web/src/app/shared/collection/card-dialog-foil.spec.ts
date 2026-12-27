/**
 * SPEC-007 0.47 COLL-139 (a), (b), (d), (f), ACs 95 and 96 (H-1641; RJ 2026-12-23: "Yes, add a foil option to the card
 * dialog. A user can mark any number of their copies of a card as foiled."; the control's look, bounds, typed commit,
 * names and switch in place are *default, proposed*, Open question 32) in the rendered card dialog. A fake page holds AC
 * 95's OGN-012 (3 copies, Master) in a signal; which prints show the control (COLL-140) is foil-option.spec.ts, the
 * page's wiring the e2e set.
 */
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import committedSnapshot from '../../../../../data/cards.json';
import type { CardSnapshotFile } from '../../core/cards/card-snapshot';
import type { PlayableCard } from '../../core/decks/types';
import { CardDialog, CardDialogData } from './card-dialog';
import { CardDetail } from './collection-view';
import type { CardPlaceDetail } from './places-view';

const card = (committedSnapshot as unknown as CardSnapshotFile).cards[0] as PlayableCard;
const BASE = 'p:OGN-012';
const FOIL = 'p:OGN-012~f';

function detail(id: string, count: number): CardDetail {
  return {
    tile: { entryId: id, standIn: false, thumbnailUrl: null, fullUrl: null, cardKey: card.cardKey, printingLabel: 'OGN-012', printingId: 'OGN-012', ...(id === FOIL ? { mark: 'f' } : {}) },
    card: { name: card.name, card },
    printingLabel: id === FOIL ? 'OGN-012 Foil' : 'OGN-012',
    printingCount: `${count} copies`,
    rarityLine: null,
    excludedLine: null,
    details: null,
    ownedHeading: null,
    printings: [],
    lockedIn: [],
    couldFit: [],
    couldFitEmpty: '',
    decksUnreadable: false,
    ban: null,
  } as unknown as CardDetail;
}

function render(opts: { entryId?: string; foil0?: number; hidden?: boolean; places?: boolean } = {}) {
  const foil = signal(opts.foil0 ?? 0);
  const max = 3;
  const calls: number[] = [];
  const closed: unknown[] = [];
  const announced: string[] = [];
  const keys = new Subject<KeyboardEvent>();
  const data: CardDialogData = {
    entryId: opts.entryId ?? BASE,
    // The Master tiles: the unmarked tile while an unmarked copy is left, the FOIL tile while a foil copy is.
    detail: (id) => (id === BASE && foil() < max ? detail(id, max - foil()) : id === FOIL && foil() > 0 ? detail(id, foil()) : null),
    neighbour: () => null,
    stepping: false,
    ...(opts.places
      ? { places: () => ({ lead: 'In Master', unavailable: null, canMove: true, remove: 0, deleteLabel: 'Delete from collection…', where: [], needs: [] }) as unknown as CardPlaceDetail }
      : {}),
    foil: () => (opts.hidden ? null : { count: foil(), max, printingLabel: 'OGN-012' }),
    onSetMark: async (_id, _mark, n) => {
      calls.push(n);
      await Promise.resolve();
      foil.set(n);
    },
    shownHere: (id) => data.detail(id) !== null,
  };
  TestBed.configureTestingModule({
    imports: [CardDialog],
    providers: [
      provideRouter([]),
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: LiveAnnouncer, useValue: { announce: (m: string) => (announced.push(m), Promise.resolve()) } },
      {
        provide: MatDialogRef,
        useValue: {
          close: (r: unknown) => closed.push(r),
          disableClose: false,
          backdropClick: () => new Subject<MouseEvent>(),
          keydownEvents: () => keys,
          afterClosed: () => new Subject<unknown>(),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(CardDialog);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const settle = async () => {
    for (let i = 0; i < 6; i++) {
      await Promise.resolve();
      fixture.detectChanges();
    }
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return {
    el,
    fixture,
    calls,
    closed,
    announced,
    foil,
    settle,
    row: () => el.querySelector<HTMLElement>('.foil-row'),
    fewer: () => el.querySelector<HTMLButtonElement>('.foil-fewer')!,
    more: () => el.querySelector<HTMLButtonElement>('.foil-more')!,
    box: () => el.querySelector<HTMLInputElement>('.foil-box')!,
    heading: () => (el.querySelector('p.printing')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
  };
}

async function type(t: ReturnType<typeof render>, text: string, then: 'Enter' | 'blur' | 'Escape') {
  const box = t.box();
  box.focus();
  box.value = text;
  box.dispatchEvent(new Event('input'));
  if (then === 'blur') box.dispatchEvent(new FocusEvent('blur'));
  else box.dispatchEvent(new KeyboardEvent('keydown', { key: then, cancelable: true }));
  await t.settle();
}

describe('SPEC-007 0.47 COLL-139 the Foil copies control in the card dialog (H-1641)', () => {
  it('COLL-139 (a), (b), (f) / AC 95: under the heading block, above the place block: "Foil copies", − box +, "of 3", the group and button names', () => {
    const t = render({ places: true });
    const row = t.row()!;
    expect(row).not.toBeNull();
    expect(row.getAttribute('role')).toBe('group');
    expect(row.getAttribute('aria-label')).toBe('Foil copies of OGN-012');
    expect(row.querySelector('.foil-label')!.textContent!.trim()).toBe('Foil copies');
    expect(row.querySelector('.foil-of')!.textContent!.trim()).toBe('of 3');
    expect(t.fewer().getAttribute('aria-label')).toBe('Fewer foil copies');
    expect(t.more().getAttribute('aria-label')).toBe('More foil copies');
    expect(t.box().value).toBe('0');
    expect(t.box().getAttribute('type')).toBe('text');
    expect(t.box().getAttribute('inputmode')).toBe('numeric');
    expect(t.box().getAttribute('aria-labelledby')).toBe('foil-copies-label');
    expect(t.box().getAttribute('aria-describedby')).toBe('foil-copies-of');
    // COLL-139 (a), (f): the last row of the heading section, so the Tab order is the price chip, −, box, +, then the place block.
    const heading = t.el.querySelector('.info > .section')!;
    expect(heading.lastElementChild).toBe(row);
    const order = [...t.el.querySelectorAll('app-card-price, .foil-fewer, .foil-box, .foil-more, .place-block')];
    expect(order).toEqual([t.el.querySelector('app-card-price'), t.fewer(), t.box(), t.more(), t.el.querySelector('.place-block')]);
  });

  it('COLL-139 (a) / AC 96: where it is hidden nothing is rendered (no row, no reserved height or gap)', () => {
    const t = render({ hidden: true });
    expect(t.row()).toBeNull();
    expect(t.el.querySelector('.foil-box, .foil-label')).toBeNull();
  });

  it('COLL-139 (d) / AC 95: − is disabled at 0 (it keeps focus: disabledInteractive); + twice gives "2 of 3", saved at once, announced "Foil copies: 2 of 3" once', async () => {
    const t = render();
    expect(t.fewer().getAttribute('aria-disabled')).toBe('true');
    t.fewer().click();
    t.more().click();
    t.fixture.detectChanges();
    t.more().click();
    t.fixture.detectChanges();
    expect(t.box().value).toBe('2'); // shown at once, before the writes end
    await t.settle();
    expect(t.calls).toEqual([1, 2]);
    expect(t.box().value).toBe('2');
    expect(t.announced).toEqual(['Foil copies: 2 of 3']);
    expect(t.closed).toEqual([]);
  });

  it('COLL-139 (d) / AC 95: + is disabled at <m>; the press does nothing', async () => {
    const t = render({ entryId: FOIL, foil0: 3 });
    expect(t.more().getAttribute('aria-disabled')).toBe('true');
    t.more().click();
    await t.settle();
    expect(t.calls).toEqual([]);
  });

  it('COLL-139 (d) / AC 95: a typed "3" is accepted on Enter', async () => {
    const t = render();
    await type(t, '3', 'Enter');
    expect(t.calls).toEqual([3]);
    expect(t.announced).toEqual(['Foil copies: 3 of 3']);
  });

  it('COLL-139 (d) / AC 95: a typed "7" becomes 3 (<m>) and the box shows 3', async () => {
    const t = render({ foil0: 1 });
    await type(t, '7', 'Enter');
    expect(t.calls).toEqual([3]);
    expect(t.box().value).toBe('3');
  });

  it('COLL-139 (d): on blur a typed number is committed', async () => {
    const t = render();
    await type(t, '2', 'blur');
    expect(t.calls).toEqual([2]);
  });

  it('COLL-139 (d): empty or unchanged writes nothing; leading zeros are dropped; other keys do nothing (digits only); Escape discards the typed value', async () => {
    const t = render({ foil0: 1, entryId: FOIL });
    await type(t, '', 'Enter');
    await type(t, '1', 'Enter');
    await type(t, '01', 'blur');
    expect(t.calls).toEqual([]);
    expect(t.box().value).toBe('1');
    await type(t, 'a2b', 'Enter');
    expect(t.calls).toEqual([2]);
    t.foil.set(1);
    t.fixture.detectChanges();
    await type(t, '3', 'Escape');
    t.box().dispatchEvent(new FocusEvent('blur')); // the dialog closing blurs the box: nothing is saved
    await t.settle();
    expect(t.calls).toEqual([2]);
  });

  it('COLL-139 (d) / AC 95: on the FOIL tile, − to 0 removes that tile: the dialog shows the unmarked tile in place, not closed, the user still owns 3', async () => {
    const t = render({ entryId: FOIL, foil0: 2 });
    expect(t.heading()).toContain('OGN-012 Foil');
    t.fewer().focus();
    t.fewer().click();
    t.fixture.detectChanges();
    t.fewer().click();
    await t.settle();
    expect(t.calls).toEqual([1, 0]);
    expect(t.closed).toEqual([]);
    expect(t.fixture.componentInstance.entryId()).toBe(BASE);
    expect(t.heading()).toContain('3 copies');
    expect(t.heading()).not.toContain('Foil');
    expect(t.box().value).toBe('0');
    expect(t.fewer().getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(t.fewer()); // COLL-139 (d): focus stays on the control used
  });

  it('COLL-139 (d): on the unmarked tile, + to <m> switches to the FOIL tile in place', async () => {
    const t = render({ foil0: 2 });
    t.more().click();
    await t.settle();
    expect(t.closed).toEqual([]);
    expect(t.fixture.componentInstance.entryId()).toBe(FOIL);
    expect(t.heading()).toContain('OGN-012 Foil');
  });
});
