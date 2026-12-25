/**
 * SPEC-007 0.49 COLL-143, COLL-144 (d), (e), ACs 103 and 106 (H-1765; RJ 2026-12-24: "add a promo control beside the foil
 * one"; names, order and queue *default, proposed*, Open question 34) in the rendered card dialog: the Promo copies row,
 * and both controls together. The page is a fake with one place (Card Inbox) that applies every change with the app's own
 * `planSetMark`; which printings show the row is foil-option.spec.ts and collection-marks.spec.ts.
 */
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { MARK_KINDS, type MarkKind, kindCount } from '@shared/marks';
import { Subject } from 'rxjs';
import { type MarkName, markCount, planSetMark } from '../../core/copies/set-mark';
import type { PlayableCard } from '../../core/decks/types';
import { ION, ION_CATALOG, ionFolders } from '../deck-detail/copies-fixtures';
import type { StoredCollection } from '../storage/records';
import { CardDialog, CardDialogData } from './card-dialog';
import { CardDetail, baseEntryId, markEntryId, markOfEntryId, markedLabel, tileHasMark } from './collection-view';
import type { CardPlaceDetail } from './places-view';

const P = 'OGN-012';
const BASE = `p:${P}`;
const NONE = { kind: 'none' } as const;
const card = ION_CATALOG.cards[ION] as PlayableCard;

interface Opts {
  /** Copies of OGN-012 (default 3) and their marks. */
  copies?: number;
  marks?: Partial<Record<MarkKind, number>>;
  /** A second printing after OGN-012 (Next): OGN-012a, one copy. */
  second?: boolean;
  entryId?: string;
  foilHidden?: boolean;
  promoHidden?: boolean;
  /** The first `fail` saves fail. */
  fail?: number;
}

function render(o: Opts = {}) {
  const A = 'OGN-012a';
  const stored = signal<StoredCollection>({
    schemaVersion: 1,
    updatedAt: '',
    catalogVersion: 'test',
    cards: {
      [ION]: {
        quantity: (o.copies ?? 3) + (o.second ? 1 : 0),
        byPrinting: { [P]: o.copies ?? 3, ...(o.second ? { [A]: 1 } : {}) },
        ...(o.marks ? { marks: { [P]: o.marks } } : {}),
      },
    },
  });
  const input = () => ({ collection: stored(), folders: ionFolders({}), decks: [] });
  const ckOf = (id: string) => baseEntryId(id).slice(2);
  const copies = (id: string) => {
    const c = stored().cards[ION];
    return kindCount(c.byPrinting[ckOf(id)] ?? 0, c.marks?.[ckOf(id)], markOfEntryId(id) ?? 'n');
  };
  const tiles = () => [P, A].flatMap((ck) => [null, ...MARK_KINDS].map((k) => markEntryId(`p:${ck}`, k))).filter((id) => copies(id) > 0);
  const calls: [string, MarkName, number][] = [];
  const closed: unknown[] = [];
  /** OGN-012's Foil row goes away while the dialog is open (as when the price list arrives). */
  const foilGone = signal(false);
  const announced: string[] = [];
  let fail = o.fail ?? 0;
  const control = (id: string, mark: MarkName) => ({ ...markCount(input(), ION, ckOf(id), NONE, mark), printingLabel: ckOf(id) });
  const data: CardDialogData = {
    entryId: o.entryId ?? BASE,
    detail: (id) =>
      copies(id) < 1
        ? null
        : ({
            tile: { entryId: id, standIn: false, thumbnailUrl: null, fullUrl: null, cardKey: ION, printingLabel: ckOf(id), printingId: ckOf(id), mark: markOfEntryId(id) ?? undefined },
            card: { name: card.name, card },
            printingLabel: markedLabel(ckOf(id), markOfEntryId(id)),
            printingCount: `${copies(id)} copies`,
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
          } as unknown as CardDetail),
    neighbour: (id, step) => tiles()[tiles().indexOf(id) + step] ?? null,
    stepping: true,
    places: () => ({ lead: 'In Card Inbox', unavailable: null, canMove: true, remove: 0, deleteLabel: 'Delete from collection…', where: [], needs: [] }) as unknown as CardPlaceDetail,
    foil: (id) => (o.foilHidden || (foilGone() && ckOf(id) === P) ? null : control(id, 'foil')),
    promo: (id) => (o.promoHidden ? null : control(id, 'promo')),
    onSetMark: async (id, mark, n) => {
      calls.push([id, mark, n]);
      await new Promise((r) => setTimeout(r, 1)); // the save takes a moment
      if (fail-- > 0) return; // the page shows its notice; nothing changed
      const plan = planSetMark(input(), ION, ckOf(id), NONE, mark, n, tileHasMark(id, mark === 'foil' ? 'promo' : 'foil'), '');
      if (plan && plan !== 'refused') stored.set(plan.collection);
    },
    shownHere: (id) => copies(id) > 0,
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
          keydownEvents: () => new Subject<KeyboardEvent>(),
          afterClosed: () => new Subject<unknown>(),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(CardDialog);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
  return {
    el,
    q,
    calls,
    closed,
    announced,
    foilGone,
    settle: async () => {
      for (let i = 0; i < 8; i++) {
        await new Promise((r) => setTimeout(r, 2));
        fixture.detectChanges();
      }
    },
    detect: () => fixture.detectChanges(),
    press: (mark: MarkName, step: 1 | -1) => q<HTMLButtonElement>(`.${mark}-${step > 0 ? 'more' : 'fewer'}`).click(),
    type: (mark: MarkName, text: string, then?: 'Enter' | 'Escape' | 'blur') => {
      const box = q<HTMLInputElement>(`.${mark}-box`);
      box.focus();
      box.value = text;
      box.dispatchEvent(new Event('input'));
      if (then === 'blur') box.dispatchEvent(new FocusEvent('blur'));
      else if (then) box.dispatchEvent(new KeyboardEvent('keydown', { key: then, cancelable: true }));
    },
    /** "1 of 3, 2 of 3": what Foil and Promo read. */
    reads: () => (['foil', 'promo'] as const).map((m) => `${q<HTMLInputElement>(`.${m}-box`).value} ${q(`.${m}-of`).textContent!.trim()}`).join(', '),
    /** [unmarked, foil only, promo only, both] copies of OGN-012. */
    kinds: () => ['', '~f', '~p', '~fp'].map((k) => copies(BASE + k)),
    shown: () => fixture.componentInstance.entryId(),
    open: async (id: string) => {
      fixture.componentInstance.entryId.set(id);
      fixture.detectChanges();
    },
  };
}

describe('SPEC-007 0.49 COLL-143 the Promo copies control in the card dialog (H-1765)', () => {
  it('COLL-143 (a), (c), (e) / AC 106: directly under "Foil copies", above the place block; the same stepper, names and caption; the tab order', () => {
    const t = render({ marks: { p: 1 } });
    const [foil, promo] = [t.q('.foil-row'), t.q('.promo-row')];
    expect(foil.nextElementSibling).toBe(promo);
    expect(t.el.querySelector('.info > .section')!.lastElementChild).toBe(promo);
    expect([foil.getAttribute('aria-label'), promo.getAttribute('aria-label')]).toEqual(['Foil copies of OGN-012', 'Promo copies of OGN-012']);
    expect(promo.getAttribute('role')).toBe('group');
    const box = t.q<HTMLInputElement>('.promo-box');
    expect(box.value).toBe('1');
    expect(box.getAttribute('inputmode')).toBe('numeric');
    expect(t.el.querySelector(`#${box.getAttribute('aria-labelledby')}`)!.textContent!.trim()).toBe('Promo copies');
    expect(t.el.querySelector(`#${box.getAttribute('aria-describedby')}`)!.textContent!.trim()).toBe('of 3');
    const order = [...t.el.querySelectorAll('app-card-price, .mark-row button, .mark-row input, .place-block')];
    expect(order).toEqual(['app-card-price', '.foil-fewer', '.foil-box', '.foil-more', '.promo-fewer', '.promo-box', '.promo-more', '.place-block'].map((s) => t.q(s)));
    expect([t.q('.promo-fewer').getAttribute('aria-label'), t.q('.promo-more').getAttribute('aria-label')]).toEqual(['Fewer promo copies', 'More promo copies']);
  });

  it('COLL-143 (a): where the Foil row is hidden the Promo row stands alone; where the Promo row is hidden nothing of it is rendered', () => {
    const alone = render({ foilHidden: true });
    expect(alone.q('.foil-row')).toBeNull();
    expect(alone.el.querySelectorAll('.mark-row').length).toBe(1);
    expect(alone.q('.promo-row')).not.toBeNull();
    TestBed.resetTestingModule();
    const none = render({ promoHidden: true });
    expect(none.el.querySelectorAll('.mark-row').length).toBe(1);
    expect(none.q('.promo-box')).toBeNull();
    expect(none.el.textContent).not.toContain('Promo copies');
  });

  it('COLL-143 (d), (e) / AC 106: a typed 7 becomes 3 of 3 on Enter, announced once; a typed number and Escape saves nothing; − is disabled at 0, + at <m>', async () => {
    const t = render();
    expect(t.q('.promo-fewer').getAttribute('aria-disabled')).toBe('true');
    t.type('promo', '2', 'Escape');
    t.q('.promo-box').dispatchEvent(new FocusEvent('blur'));
    await t.settle();
    expect(t.calls).toEqual([]);
    t.type('promo', '7', 'Enter');
    await t.settle();
    expect(t.reads()).toBe('0 of 3, 3 of 3');
    expect(t.announced).toEqual(['Promo copies: 3 of 3']);
    expect(t.q('.promo-more').getAttribute('aria-disabled')).toBe('true');
    t.press('promo', 1);
    await t.settle();
    expect(t.calls.length).toBe(1);
  });
});

describe('SPEC-007 0.49 COLL-144 both controls together (H-1765)', () => {
  it('AC 103 / COLL-144 (a), (b), (d): the seven steps: the copies, what both rows read and the tile shown', async () => {
    const t = render();
    expect([t.kinds(), t.reads(), t.shown()]).toEqual([[3, 0, 0, 0], '0 of 3, 0 of 3', BASE]);
    const steps: [string | null, () => void, number[], string, string][] = [
      [null, () => t.press('foil', 1), [2, 1, 0, 0], '1 of 3, 0 of 3', BASE],
      [null, () => t.press('promo', 1), [1, 1, 1, 0], '1 of 3, 1 of 3', BASE],
      [`${BASE}~f`, () => t.press('promo', 1), [1, 0, 1, 1], '1 of 3, 2 of 3', `${BASE}~fp`],
      [null, () => t.press('foil', -1), [1, 0, 2, 0], '0 of 3, 2 of 3', `${BASE}~p`],
      [null, () => t.press('foil', 1), [1, 0, 1, 1], '1 of 3, 2 of 3', `${BASE}~p`],
      [BASE, () => t.type('foil', '3', 'Enter'), [0, 1, 0, 2], '3 of 3, 2 of 3', `${BASE}~f`],
      [null, () => t.type('promo', '0', 'Enter'), [0, 3, 0, 0], '3 of 3, 0 of 3', `${BASE}~f`],
    ];
    for (const [i, [open, act, kinds, reads, shown]] of steps.entries()) {
      if (open) await t.open(open);
      act();
      await t.settle();
      expect([t.kinds(), t.reads(), t.shown()], `step ${i + 1}`).toEqual([kinds, reads, shown]);
    }
    expect(t.closed).toEqual([]);
  });

  it('AC 106 / COLL-144 (e): one unmarked copy, Foil + and Promo + before the first save ends: the copy is both, both rows "1 of 1", the PROMO foil tile, focus kept', async () => {
    const t = render({ copies: 1 });
    t.press('foil', 1);
    t.q('.promo-more').focus();
    t.press('promo', 1);
    t.detect();
    expect(t.reads()).toBe('1 of 1, 1 of 1'); // both shown at once, before the saves end
    await t.settle();
    expect(t.kinds()).toEqual([0, 0, 0, 1]);
    expect(t.reads()).toBe('1 of 1, 1 of 1');
    expect(t.shown()).toBe(`${BASE}~fp`);
    // Each change applied from the tile then shown: the second one from the FOIL tile the first led to.
    expect(t.calls).toEqual([[BASE, 'foil', 1], [`${BASE}~f`, 'promo', 1]]);
    expect(t.announced).toEqual(['Foil copies: 1 of 1', 'Promo copies: 1 of 1']);
    expect(document.activeElement).toBe(t.q('.promo-more'));
    expect(t.closed).toEqual([]);
  });

  it('COLL-144 (e): ten quick presses on both controls all count, in the order made', async () => {
    const t = render();
    for (const [mark, step] of [['foil', 1], ['foil', 1], ['promo', 1], ['foil', 1], ['promo', 1], ['promo', 1], ['foil', -1], ['promo', -1], ['promo', -1], ['foil', -1]] as const) t.press(mark, step);
    await t.settle();
    await t.settle();
    expect(t.calls.map(([, m, n]) => `${m} ${n}`)).toEqual(['foil 1', 'foil 2', 'promo 1', 'foil 3', 'promo 2', 'promo 3', 'foil 2', 'promo 2', 'promo 1', 'foil 1']);
    expect(t.reads()).toBe('1 of 3, 1 of 3');
  });

  it('COLL-144 (e): a typed number not yet committed in one box is saved before a press on the other control', async () => {
    const t = render();
    t.type('foil', '2');
    t.press('promo', 1);
    await t.settle();
    expect(t.calls.map(([, m, n]) => [m, n])).toEqual([['foil', 2], ['promo', 1]]);
    expect(t.reads()).toBe('2 of 3, 1 of 3');
  });

  it('COLL-144 (e): a press still waiting when Next leaves the printing changes that printing, not the one now shown', async () => {
    const t = render({ copies: 1, second: true });
    t.press('foil', 1);
    t.press('promo', 1);
    t.q<HTMLButtonElement>('button[aria-label="Next card"]').click();
    t.detect();
    expect(t.shown()).toBe('p:OGN-012a');
    expect(t.reads()).toBe('0 of 1, 0 of 1'); // its own numbers, not the ones being saved
    await t.settle();
    expect(t.kinds()).toEqual([0, 0, 0, 1]);
    expect(t.shown()).toBe('p:OGN-012a');
    expect(t.reads()).toBe('0 of 1, 0 of 1');
  });

  it('COLL-139 (d), COLL-144 (e) (H-1773): a number typed in a row that then goes away never reaches the next card', async () => {
    const t = render({ second: true });
    t.type('foil', '2');
    t.foilGone.set(true);
    t.detect();
    expect(t.q('.foil-row')).toBeNull();
    t.q<HTMLButtonElement>('button[aria-label="Next card"]').click();
    t.detect();
    expect([t.shown(), t.reads()]).toEqual(['p:OGN-012a', '0 of 1, 0 of 1']);
    t.press('foil', 1);
    await t.settle();
    expect(t.calls).toEqual([['p:OGN-012a', 'foil', 1]]);
    expect(t.reads()).toBe('1 of 1, 0 of 1');
  });

  it.each([
    ['before the page has drawn it', false],
    ['after the page has drawn it', true],
  ])('COLL-139 (d), COLL-144 (e) (H-1773): a typed number not yet committed is saved to the card shown when Next is pressed (%s), and stays there', async (_, drawn) => {
    const t = render({ second: true });
    t.type('foil', '2');
    if (drawn) t.detect();
    t.q<HTMLButtonElement>('button[aria-label="Next card"]').click();
    t.detect();
    expect([t.shown(), t.reads()]).toEqual(['p:OGN-012a', '0 of 1, 0 of 1']);
    t.q('.foil-box').dispatchEvent(new FocusEvent('blur')); // leaving the box saves nothing to this card
    await t.settle();
    expect(t.calls).toEqual([[BASE, 'foil', 2]]);
    expect(t.kinds()).toEqual([1, 2, 0, 0]);
    expect([t.shown(), t.reads()]).toEqual(['p:OGN-012a', '0 of 1, 0 of 1']);
  });

  it('COLL-139 (d), COLL-143 (d) / AC 106: a save that fails: both rows show the stored numbers again, the dialog stays', async () => {
    const t = render({ marks: { p: 1 }, fail: 2 });
    t.press('foil', 1);
    t.press('promo', 1);
    t.detect();
    expect(t.reads()).toBe('1 of 3, 2 of 3');
    await t.settle();
    expect(t.reads()).toBe('0 of 3, 1 of 3');
    expect(t.shown()).toBe(BASE);
    expect(t.closed).toEqual([]);
  });
});
