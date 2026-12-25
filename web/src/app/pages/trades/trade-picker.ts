import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, ElementRef, computed, inject, signal, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { map } from 'rxjs';
import type { CollectionCatalogView } from '../../core/decks';
import { ADD_CARDS_PAGE, AddCardsBody, AddCardsResultDef } from '../../shared/add-cards/add-cards-body';
import { AddCardsShell } from '../../shared/add-cards/add-cards-shell';
import { AddCardsLine, AddCardsTile } from '../../shared/add-cards/add-cards-tile';
import { CardSheet, PHONE } from '../../shared/card-sheet/card-sheet';
import { STAND_IN_LINE_TEXT } from '../../shared/cards/stand-in-text';
import { makePrintingComparator } from '../../shared/collection/printing-sort';
import { buildGroups, cardCountLine, emptyFilters, hasFilters, matchItems, type CardFilters, type CardSearchInput } from '../../shared/search/card-search';
import { TRADE_TEXT, pickId, pickSearchItems, type CountParts } from '../../shared/trades/trade-screen';
import { TapReveal } from '../../shared/wishlist/tap-reveal';

/** One printing a picker offers (TRADE-011, TRADE-012). */
export interface PickRow {
  readonly cardKey: string;
  readonly copyKey: string;
  readonly name: string;
  readonly printing: string;
  /** TRADE-020: "Stand-in picture" after the printing label. */
  readonly standIn?: boolean;
  readonly thumb: string | null;
  /** "3 available" with the chip "1 in locked decks" / "Can send 3" (TRADE-011, TRADE-012; FRND-C10, FRND-C11). */
  readonly countText: CountParts;
  /** Why Add is `aria-disabled` ("Locked", FRND-C10), or null. */
  readonly blocked: string | null;
  /** Copies of this printing already on the trade (this side). */
  readonly onTrade: number;
  /** Add would go past the stepper's maximum (TRADE-013) or the 50-line limit (TRADE-140). */
  readonly full: string | null;
}

export interface TradePickerData {
  readonly title: string;
  readonly rows: Signal<readonly PickRow[]>;
  /** The card data: the Domain / Type / Set filters read it (null while it loads: those groups are hidden). */
  readonly catalog: Signal<CollectionCatalogView | null>;
  /** Adds one copy; the rows signal follows. */
  readonly add: (row: PickRow) => void;
  /** "Remove 1" (SEARCH-069 (e), AC 25i): lowers the trade line by 1, removing it at 0; the rows signal follows. */
  readonly remove: (row: PickRow) => void;
  /** Shown when there is nothing at all to pick. */
  readonly none: string;
}

export const TRADE_PICKER_TITLE_ID = 'trade-pick-title';

/** Results shown at once; "Show more cards" adds as many again (the shared Add cards page, SEARCH-068 (d)). */
export const PICKER_LIMIT = ADD_CARDS_PAGE;


/**
 * SPEC-019 TRADE-011 / TRADE-012 (brief H-830 §7.2): "Add your cards" / "Add `<friend>`'s cards". The SPEC-014 search
 * in add mode (host `trade`: name search, Domain, Type and Set; Owned is off since everything listed is owned) over the
 * side's results, **per printing**, full colour, with the counts and the locked-deck reason (results are shown, never
 * hidden). Since H-1191 (RJ 2026-12-10: "if you're searching for any card to add it somewhere, that will look the same
 * no matter where you're searching it from") it is the shared Add cards element (SPEC-014 0.7 SEARCH-066 to SEARCH-069, TRADE-011, TRADE-012 0.1.17): the same
 * dialog / phone sheet, grid and tile as the Wishlist's Add cards, with the tap-to-add overlay (**Add 1**, split into
 * **Add 1** / **Remove 1** once the printing is on the trade; Remove 1 lowers the line, removing it at 0, H-1201), the
 * ×N on-trade count, and the locked-deck or limit reason on the art's
 * bottom edge; the footer keeps its Close. **Add 1** adds one copy and keeps the picker open with a polite "Added `<card>`." status. The Name /
 * Set & number sort is the shared element's (*default, proposed*).
 */
@Component({
  selector: 'app-trade-picker',
  imports: [AddCardsShell, AddCardsBody, AddCardsResultDef, AddCardsTile, MatButton],
  host: { '(click)': 'reveal.tapped($event)', '(focusout)': 'reveal.focusLeft($event)' },
  template: `
    <app-add-cards-shell [heading]="data.title" [headingId]="titleId" [sheet]="sheet" [footer]="true">
      <!-- First in the content, so it is the picker's own status (the search's count line follows). -->
      <p class="visually-hidden pick-status" role="status" aria-live="polite">{{ status() }}</p>
      @if (data.rows().length === 0) {
        <p class="none">{{ data.none }}</p>
      } @else {
        <app-add-cards-body
          [(text)]="text"
          [(filters)]="filters"
          [(sort)]="sort"
          [groups]="groups()"
          [phone]="phone()"
          [countMatches]="countMatches()"
          [countText]="countText()"
          countId="trade-pick-count"
          [results]="matches()"
          [trackKey]="key"
        >
          <ng-template appAddCardsResult let-r let-i="index">
            <li class="result" [class.result--revealed]="reveal.revealed() === key(r)" [attr.data-pick]="key(r)">
              <app-add-cards-tile
                [name]="r.name"
                [imageUrl]="r.thumb"
                [lines]="lines(r)"
                [count]="r.onTrade"
                [addLabel]="words.add + ' ' + r.name + ' (' + r.printing + ')'"
                [removeLabel]="'Remove 1 ' + r.name + ' (' + r.printing + ') from the trade'"
                [addKey]="key(r)"
                [addDisabled]="!!(r.blocked || r.full)"
                [addDescribedBy]="r.blocked || r.full ? 'pick-why-' + i : null"
                [help]="r.blocked || r.full"
                [helpIcon]="r.blocked ? 'lock' : null"
                [helpId]="'pick-why-' + i"
                [revealed]="reveal.revealed() === key(r)"
                (add)="add(r)"
                (remove)="remove(r, $event)"
              />
            </li>
          </ng-template>
        </app-add-cards-body>
      }
      <!-- SEARCH-066 host table: the footer as built (the Close text button, Dialog Conventions 2). -->
      <div addCardsFoot class="actions">
        <button matButton type="button" class="close-text" (click)="sheet.dismiss()">{{ words.close }}</button>
      </div>
    </app-add-cards-shell>
  `,
  styles: `
    .none {
      margin: 0;
      color: var(--color-text-muted);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
    }
    @media (max-width: 40rem) {
      .actions button {
        min-height: 44px;
      }
    }
  `,
})
export class TradePicker {
  protected readonly data = inject<TradePickerData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<TradePicker>>(MatDialogRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly sheet = new CardSheet(this.ref, () => this.ref.close());
  protected readonly titleId = TRADE_PICKER_TITLE_ID;
  protected readonly words = TRADE_TEXT;
  protected readonly phone = toSignal(inject(BreakpointObserver).observe(PHONE).pipe(map((s) => s.matches)), { initialValue: false });
  protected readonly key = (r: PickRow) => pickId(r);
  /** WISH-025 (touch): the overlay shows on the tapped result, as in every Add cards host. */
  protected readonly reveal = new TapReveal('pick');

  protected readonly text = signal('');
  protected readonly filters = signal<CardFilters>(emptyFilters());
  protected readonly sort = signal('name');
  protected readonly status = signal('');

  /** The base set: the side's results, one per printing (SEARCH-002 as the trade host reads it). */
  private readonly input = computed(
    (): CardSearchInput => ({
      host: 'trade',
      items: pickSearchItems(this.data.rows(), this.data.catalog()),
      sets: this.data.catalog()?.sets ?? [],
      banStatus: null,
    }),
  );
  protected readonly groups = computed(() => buildGroups(this.input()));
  protected readonly filtering = computed(() => hasFilters(this.filters()));
  /** The matching results: Name keeps the host's order (name, then printing); Set & number sorts by the printing. */
  protected readonly matches = computed(() => {
    const items = this.input().items;
    const ids = new Set(matchItems(this.input(), this.groups(), { ...this.filters(), text: this.text() }));
    const rows = this.data.rows().filter((r) => ids.has(pickId(r)));
    if (this.sort() !== 'set') return rows;
    const cmp = makePrintingComparator(this.data.catalog()?.sets ?? []);
    const printingOf = new Map(items.map((it) => [it.id, it.printings[0]]));
    return [...rows].sort((a, b) => {
      const pa = printingOf.get(pickId(a));
      const pb = printingOf.get(pickId(b));
      return (pa && pb ? cmp(pa, pb) : pa ? -1 : pb ? 1 : a.printing.localeCompare(b.printing)) || a.name.localeCompare(b.name);
    });
  });
  protected readonly countText = computed(() =>
    cardCountLine(this.matches().length, this.data.rows().length, this.filtering() || this.text().trim() !== ''),
  );
  protected readonly countMatches = computed(() => {
    const t = this.text();
    return (f: CardFilters) => matchItems(this.input(), this.groups(), { ...f, text: t }).length;
  });

  constructor() {
    this.ref.disableClose = true;
    this.ref.backdropClick().subscribe(() => this.sheet.dismiss());
    this.ref.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.sheet.dismiss();
      }
    });
  }

  /**
   * The lines under the name: the printing and its counts (TRADE-011, TRADE-012). FRND-C11 (H-1423): no "On trade: n"
   * line (the ×N badge says it).
   */
  protected lines(r: PickRow): AddCardsLine[] {
    // H-1212 (idea B): the printing (TRADE-020: then "Stand-in picture"), then the count with its "in locked decks" chip, each on its own line.
    return [
      { text: r.printing, cls: 'printing' },
      ...(r.standIn ? [{ text: STAND_IN_LINE_TEXT, cls: 'stand-in' }] : []),
      { text: r.countText.text, chip: r.countText.chip, cls: 'counts' },
    ];
  }

  /** "Remove 1": one copy off the line; at 0 the split closes and focus moves to "Add 1" (as Note H-977 §3). */
  protected remove(r: PickRow, event: Event): void {
    const hadFocus = document.activeElement === event.currentTarget;
    this.data.remove(r);
    if (r.onTrade <= 1 && hadFocus) this.host.nativeElement.querySelector<HTMLElement>(`[data-add="${CSS.escape(pickId(r))}"]`)?.focus();
    this.status.set('');
    queueMicrotask(() => this.status.set(TRADE_TEXT.removed(r.name)));
  }

  protected add(r: PickRow): void {
    if (r.blocked || r.full) return;
    this.data.add(r);
    // A new text each time, so a second Add of the same card is announced too.
    this.status.set('');
    queueMicrotask(() => this.status.set(TRADE_TEXT.added(r.name)));
  }
}
