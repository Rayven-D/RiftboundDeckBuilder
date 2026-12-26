import { displayName } from '../../core/cards/display-names';
import { Component, DestroyRef, ElementRef, Injector, OnDestroy, afterNextRender, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import type { CollectionCatalogView } from '../../core/decks/types';
import { STAND_IN_LINE_TEXT } from '../cards/stand-in-text';
import { CardSheet } from '../card-sheet/card-sheet';
import { TapReveal } from '../wishlist/tap-reveal';
import { printingCode } from '../collection/collection-view';
import { makePrintingComparator } from '../collection/printing-sort';
import { confirmDialog } from '../dialog/confirm-dialog';
import { Icon } from '../icon';
import { OnePress } from '../second-press';
import { AddCardsBody, AddCardsResultDef } from '../add-cards/add-cards-body';
import { AddCardsShell } from '../add-cards/add-cards-shell';
import { AddCardsLine, AddCardsTile } from '../add-cards/add-cards-tile';
import { CardFilters, CardSearchInput, buildGroups, cardCountLine, emptyFilters, hasFilters, matchItems, printingItems } from '../search/card-search';
import {
  ADD_LIST_TEXT,
  AddList,
  addOne,
  atLimit,
  listCount,
  listTotals,
  listTotalsText,
  preparedFromList,
  printingLabel,
  removeLine,
  removeOne,
} from './add-list';
import type { CommitHooks, CommitOutcome, PreparedOk } from './collection-commit';
import { FILL_TEXT, type FillAnswer, type FillNote, type FillStep } from './fill-step';

/** What the Collection page gives the add search (SEARCH-065). */
export interface CollectionAddDialogData {
  /** The card snapshot catalog the import commit resolves against (ADR-0013). */
  readonly catalog: CollectionCatalogView;
  readonly phone: boolean;
  /** SEARCH-065 (f): copies of this printing the user owns now (0 = none). */
  ownedCopies(printingId: string): number;
  /** IMP-082 (c): the list, as an Add, through the existing import commit (`CollectionImport.commit`). */
  commit(prepared: PreparedOk, hooks: CommitHooks): Promise<CommitOutcome>;
  /** SEARCH-065 (e): the write failed after the search was closed, so the page says it. */
  failedAfterClose(message: string): void;
}

/** What the search closes with: `'committed'` after a written commit; nothing otherwise. */
export type CollectionAddResult = 'committed';

export const COLLECTION_ADD_TITLE_ID = 'collection-add-title';
/** Rapid taps speak only the latest count (as Note H-977 §4). */
const STATUS_COALESCE_MS = 300;

interface Result {
  readonly printingId: string;
  readonly cardKey: string;
  readonly name: string;
  readonly label: string;
  readonly imageUrl: string | null;
  readonly landscape: boolean;
  readonly count: number;
  readonly owned: number;
  readonly atMax: boolean;
  /** SEARCH-065 (b), (f): the printing label, "Stand-in picture" for a stand-in (SEARCH-073), then "You own <n>" (text colour, weight 600) from 1. */
  readonly lines: readonly AddCardsLine[];
}

interface Row {
  readonly printingId: string;
  readonly cardKey: string;
  readonly name: string;
  readonly code: string;
  readonly count: number;
  readonly atMax: boolean;
}

/**
 * SPEC-014 SEARCH-065 (H-1106; RJ 2026-12-09: "Search for a card, which pulls up the same dialog llto add a card to
 * wishlist"; "Per printing"; "Build a list first"): the Collection Add menu's search. The Wishlist's Add cards dialog
 * (WISH-021 to WISH-025: the dialog / phone sheet, the "Add 1" / "Remove 1" overlay over the card face, the ×N count middle
 * right from 1 (WISH-024), on touch the overlay hidden until a card is tapped (WISH-025, `TapReveal`)) over the whole catalog, one
 * result per printing, full colour. The shell (with the list footer), body and tile frame are the shared Add cards element
 * (SEARCH-066 to SEARCH-069, H-1191); the sort is Name or Set & number (SEARCH-065 (c) v0.6). Each tap changes a list;
 * nothing is written until **Add `<c>` copies**, which commits the list through the import commit as an Add (SPEC-003
 * IMP-082 (c)): no review, no Replace, the IMP-081 fill step inside this dialog, notice and Undo. Closing a non-empty
 * list asks "Discard your list?" (SEARCH-065 (e)), but not while a write runs, which goes on after the close. Everything beyond RJ's three answers is *default, proposed*.
 */
@Component({
  selector: 'app-collection-add-dialog',
  imports: [AddCardsShell, AddCardsBody, AddCardsResultDef, AddCardsTile, Icon, MatButton, OnePress],
  host: { '(click)': 'reveal.tapped($event)', '(focusout)': 'reveal.focusLeft($event)' },
  template: `
    <app-add-cards-shell [heading]="words.title" [headingId]="titleId" [sheet]="sheet" [footer]="true">
      @if (fill(); as f) {
        <!-- SPEC-003 IMP-081 / IMP-082 (c): "Fill your decks?" in place of the list (H-959 brief layout). -->
        <section class="fill-content">
          <h3 class="fill-heading" id="add-fill-heading" tabindex="-1">{{ fillWords.title }}</h3>
          <p class="lede">{{ fillWords.lede }}</p>
          <p class="fill-total"><strong>{{ f.step.total }}</strong></p>
          <div role="status" class="fill-status">
            @if (f.note.changed) {
              <p class="fill-changed"><app-icon name="warning" /><span>{{ fillWords.changed }}</span></p>
            }
          </div>
          <ul class="fill-decks" aria-labelledby="add-fill-heading">
            @for (g of f.step.groups; track g.deckId) {
              <li class="fill-deck">
                <h4 class="fill-deck-name">{{ g.deckName }}</h4>
                <ul class="fill-rows">
                  @for (row of g.rows; track $index) {
                    <!-- IMP-081 (b) v0.30 (H-1212): the card and its count at the right, "From <place>" on a second line. -->
                    <li class="fill-row"><span class="fill-card">{{ row.card }}<span class="visually-hidden sr-zero">, </span></span><span class="fill-count">{{ row.count }}<span class="visually-hidden sr-zero">, </span></span><span class="fill-from" aria-hidden="true">{{ row.from }}</span><span class="visually-hidden">{{ 'f' + row.from.slice(1) }}</span></li>
                  }
                </ul>
              </li>
            }
          </ul>
          @if (f.note.error; as err) {
            <p class="error commit-error" role="alert"><app-icon name="error" />{{ err }}</p>
          }
        </section>
      } @else {
        <app-add-cards-body
          [(text)]="text"
          [(filters)]="filters"
          [(sort)]="sort"
          [groups]="groups()"
          [phone]="data.phone"
          [countMatches]="countMatches()"
          [countText]="countText()"
          countId="collection-add-count"
          [results]="results()"
          [trackKey]="key"
        >
          <p addCardsStatus class="visually-hidden tap-status" role="status" aria-live="polite">{{ status() }}</p>
          <ng-template appAddCardsResult let-r let-i="index">
            <li class="result" [class.result--split]="r.count > 0" [class.result--revealed]="reveal.revealed() === r.printingId" [attr.data-printing]="r.printingId">
              <app-add-cards-tile
                [name]="r.name"
                [imageUrl]="r.imageUrl"
                [landscape]="r.landscape"
                [lines]="r.lines"
                [count]="r.count"
                [addLabel]="'Add 1 ' + r.name + ' ' + r.label + ' to your list'"
                [removeLabel]="'Remove 1 ' + r.name + ' ' + r.label + ' from your list'"
                [addKey]="r.printingId"
                [addDisabled]="r.atMax"
                [addDescribedBy]="r.atMax ? 'collection-add-help-' + i : null"
                [help]="r.atMax ? words.atMax : null"
                [helpId]="'collection-add-help-' + i"
                [revealed]="reveal.revealed() === r.printingId"
                (add)="add(r)"
                (remove)="remove(r, $event)"
              />
            </li>
          </ng-template>
        </app-add-cards-body>
      }
      <div addCardsFoot class="foot-content">
        @if (fill(); as f) {
          <div class="actions">
            <button matButton type="button" class="fill-back" [disabled]="busy()" disabledInteractive appOnePress (click)="answerFill('back')">
              {{ fillWords.back }}
            </button>
            <span class="grow"></span>
            <button
              matButton="outlined"
              type="button"
              class="fill-skip"
              [disabled]="busy()"
              disabledInteractive
              appOnePress
              (click)="answerFill('skip')"
            >
              {{ busy() && fillPressed() === 'skip' ? words.saving : fillWords.skip.add }}
            </button>
            <button
              matButton="filled"
              type="button"
              class="fill-accept"
              [disabled]="busy()"
              disabledInteractive
              appOnePress
              (click)="answerFill('fill')"
            >
              {{ busy() && fillPressed() === 'fill' ? words.saving : fillWords.fill.add }}
            </button>
          </div>
        } @else {
          @if (listOpen() && rows().length) {
            <ul class="list" id="collection-add-list" aria-label="Your list">
              @for (row of rows(); track row.printingId) {
                <li class="list-row" [attr.data-line]="row.printingId">
                  <!-- SEARCH-065 v0.8 (H-1212, B3): the name over its code (muted second line); the count sits between
                       the steppers, as their value. -->
                  <span class="row-text"><span>{{ row.name }}<span class="visually-hidden sr-zero">, </span></span><span class="row-code">{{ row.code }}</span></span>
                  <span class="steppers">
                    <button
                      type="button"
                      class="icon-button step step--down"
                      [attr.aria-label]="'Remove 1 ' + row.name + ' ' + row.code"
                      (click)="stepDown(row)"
                    >
                      <app-icon name="remove" />
                    </button>
                    <span class="row-count">{{ row.count }}</span>
                    <button
                      type="button"
                      class="icon-button step step--up"
                      [attr.aria-label]="'Add 1 ' + row.name + ' ' + row.code"
                      [attr.aria-disabled]="row.atMax ? 'true' : null"
                      [attr.title]="row.atMax ? words.atMax : null"
                      (click)="stepUp(row)"
                    >
                      <app-icon name="add" />
                    </button>
                    <button matButton type="button" class="remove-line" (click)="dropLine(row)">{{ words.removeLine }}</button>
                  </span>
                </li>
              }
            </ul>
          }
          @if (error(); as err) {
            <p class="error commit-error" role="alert"><app-icon name="error" />{{ err }}</p>
          }
          <div class="actions">
            <p class="totals">{{ totalsText() }}</p>
            <button
              matButton
              type="button"
              class="show-list"
              aria-controls="collection-add-list"
              [attr.aria-expanded]="listOpen() && rows().length > 0"
              [disabled]="rows().length === 0"
              (click)="listOpen.set(!listOpen())"
            >
              {{ listOpen() && rows().length ? words.hideList : words.showList }}
            </button>
            <span class="grow"></span>
            <button matButton type="button" class="close-text" (click)="closeClicked()">{{ words.close }}</button>
            <button
              matButton="filled"
              type="button"
              class="commit"
              [disabled]="totals().copies === 0 || busy()"
              disabledInteractive
              appOnePress
              (click)="commit()"
            >
              {{ busy() ? words.saving : words.add(totals().copies || 1) }}
            </button>
          </div>
        }
      </div>
    </app-add-cards-shell>
  `,
  styleUrl: './collection-add-dialog.scss',
})
export class CollectionAddDialog implements OnDestroy {
  protected readonly data = inject<CollectionAddDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<CollectionAddDialog, CollectionAddResult>>(MatDialogRef);
  private readonly dialog = inject(MatDialog);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly words = ADD_LIST_TEXT;
  protected readonly fillWords = FILL_TEXT;
  protected readonly titleId = COLLECTION_ADD_TITLE_ID;
  protected readonly key = (r: Result) => r.printingId;
  private readonly nameOf = (cardKey: string): string => {
    const c = this.data.catalog.cards[cardKey];
    return c ? displayName(c) : cardKey;
  };
  /** SEARCH-065 (e): asked before any close while the list holds copies. */
  protected readonly sheet = new CardSheet(
    this.ref,
    () => this.ref.close(this.written ? 'committed' : undefined),
    {},
    () => this.mayClose(),
  );

  protected readonly text = signal('');
  protected readonly filters = signal<CardFilters>(emptyFilters());
  /** SEARCH-065 (c) v0.6 (H-1190, *default, proposed*): Name (name, then printing order) or Set & number. */
  protected readonly sort = signal('name');
  protected readonly status = signal('');
  /** SEARCH-065 (d): the list; lives only while the dialog is open. */
  protected readonly list = signal<AddList>([]);
  protected readonly listOpen = signal(false);
  /** SEARCH-065 (a) v0.5.1, WISH-025 v0.2.4 (touch): the printing whose overlay a tap revealed. */
  protected readonly reveal = new TapReveal('printing');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  /** IMP-081 inside this dialog (IMP-082 (c)): the step while the commit waits for the answer. */
  protected readonly fill = signal<{ readonly step: FillStep; readonly note: FillNote } | null>(null);
  protected readonly fillPressed = signal<FillAnswer | null>(null);
  private fillAnswer: ((a: FillAnswer) => void) | null = null;
  /** The search is going away (it may still slide down): nothing more is asked or shown in it. */
  private leaving = false;
  private written = false;
  private statusTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly input: CardSearchInput = {
    host: 'collection-add',
    items: printingItems(this.data.catalog),
    sets: this.data.catalog.sets,
    banStatus: null,
  };
  protected readonly groups = computed(() => buildGroups(this.input));
  protected readonly filtering = computed(() => hasFilters(this.filters()));
  private readonly byPrinting = makePrintingComparator(this.data.catalog.sets);
  /**
   * SEARCH-065 (c): Name keeps the base set's order (name, then printing order); Set & number sorts by the result's
   * own printing (`printingSortKey`, CARD-070), then name.
   */
  private readonly matched = computed(() => {
    const ids = new Set(matchItems(this.input, this.groups(), { ...this.filters(), text: this.text() }));
    const items = this.input.items.filter((it) => ids.has(it.id));
    if (this.sort() !== 'set') return items;
    return items.sort((a, b) => this.byPrinting(a.printings[0], b.printings[0]) || displayName(a.card).localeCompare(displayName(b.card)));
  });
  protected readonly results = computed<Result[]>(() => {
    const list = this.list();
    const cat = this.data.catalog;
    return this.matched().map(({ card, printings }) => {
      const p = printings[0];
      const label = printingLabel(p);
      const owned = this.data.ownedCopies(p.printingId);
      const lines: AddCardsLine[] = [{ text: label, cls: 'printing' }];
      if (p.standIn) lines.push({ text: STAND_IN_LINE_TEXT, cls: 'stand-in' }); // SEARCH-073
      if (owned > 0) lines.push({ text: ADD_LIST_TEXT.owned(owned), kind: 'strong', cls: 'owned' });
      return {
        printingId: p.printingId,
        cardKey: card.cardKey,
        name: displayName(card),
        label,
        imageUrl: cat.printings[p.printingId]?.art.fullUrl ?? p.art.thumbnailUrl ?? null,
        landscape: card.category === 'battlefield',
        count: listCount(list, p.printingId),
        owned,
        atMax: atLimit(list, p.printingId),
        lines,
      };
    });
  });
  protected readonly countText = computed(() =>
    cardCountLine(this.results().length, this.input.items.length, this.filtering() || this.text().trim() !== ''),
  );
  protected readonly countMatches = computed(() => {
    const t = this.text();
    return (f: CardFilters) => matchItems(this.input, this.groups(), { ...f, text: t }).length;
  });
  protected readonly totals = computed(() => listTotals(this.list()));
  protected readonly totalsText = computed(() => listTotalsText(this.list()));
  protected readonly rows = computed<Row[]>(() =>
    this.list().map((l) => {
      const p = this.data.catalog.printings[l.printingId];
      return {
        printingId: l.printingId,
        cardKey: l.cardKey,
        name: this.nameOf(l.cardKey),
        code: p ? printingCode(p) : l.printingId,
        count: l.count,
        atMax: atLimit(this.list(), l.printingId),
      };
    }),
  );

  constructor() {
    // Close, Escape, Back and the backdrop all go through the sheet, which asks first (SEARCH-065 (e)).
    this.ref.disableClose = true;
    this.ref.backdropClick().subscribe(() => this.sheet.dismiss());
    this.ref.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.sheet.dismiss();
      }
    });
    // A page change closes without asking; a write that runs still finishes.
    this.ref.beforeClosed().subscribe(() => (this.leaving = true));
    // IMP-081 (c): a close on the fill step writes nothing.
    inject(DestroyRef).onDestroy(() => this.fillAnswer?.('cancel'));
  }

  ngOnDestroy(): void {
    clearTimeout(this.statusTimer);
  }

  protected closeClicked(): void {
    if (!this.sheet.swallowClick()) this.sheet.dismiss();
  }

  /** SEARCH-065 (e): at once while a write runs and with an empty list; otherwise "Discard your list?" (Keep adding focused). */
  private async mayClose(): Promise<boolean> {
    const t = this.totals();
    const ok =
      this.busy() ||
      t.copies === 0 ||
      (await confirmDialog(this.dialog, {
        title: ADD_LIST_TEXT.discardTitle,
        body: ADD_LIST_TEXT.discardBody(t.copies, t.cards),
        cancel: ADD_LIST_TEXT.keepAdding,
        confirm: ADD_LIST_TEXT.discard,
        danger: true,
      }));
    if (ok) this.leaving = true;
    return ok;
  }

  /** SEARCH-065 (d) "Add 1": +1 on the list (nothing is written); at 99 the limit is announced instead. A list being saved stays as it is. */
  protected add(r: Result): void {
    if (this.busy()) return;
    if (r.atMax) return this.announce(ADD_LIST_TEXT.atMax);
    this.change(addOne(this.list(), r), r.name, r.printingId);
  }

  /** "Remove 1": −1; at 1 the line leaves and focus moves to its "Add 1" (as Note H-977 §3). */
  protected remove(r: Result, event: Event): void {
    if (this.busy()) return;
    const hadFocus = document.activeElement === event.currentTarget;
    const next = removeOne(this.list(), r.printingId);
    if (listCount(next, r.printingId) === 0 && hadFocus)
      this.host.nativeElement.querySelector<HTMLElement>(`[data-add="${CSS.escape(r.printingId)}"]`)?.focus();
    this.change(next, r.name, r.printingId);
  }

  protected stepUp(row: Row): void {
    if (this.busy()) return;
    if (row.atMax) return this.announce(ADD_LIST_TEXT.atMax);
    this.change(addOne(this.list(), row), row.name, row.printingId);
  }

  protected stepDown(row: Row): void {
    if (this.busy()) return;
    const next = removeOne(this.list(), row.printingId);
    if (listCount(next, row.printingId) === 0) this.focusListEnd();
    this.change(next, row.name, row.printingId);
  }

  protected dropLine(row: Row): void {
    if (this.busy()) return;
    this.focusListEnd();
    this.change(removeLine(this.list(), row.printingId), row.name, row.printingId);
  }

  /** A row that leaves takes its buttons with it: focus goes to Show list / Hide list, never to <body>. */
  private focusListEnd(): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.show-list')?.focus(), { injector: this.injector });
  }

  private change(next: AddList, name: string, printingId: string): void {
    this.list.set(next);
    this.error.set(null);
    if (next.length === 0) this.listOpen.set(false);
    this.announce(ADD_LIST_TEXT.status(name, listCount(next, printingId)));
  }

  /**
   * IMP-082 (c): the list as an Add through the import commit. The dialog closes only after a written commit; a failed
   * write keeps it open with the message and the list (IMP-072, IMP-080). Closed meanwhile, the page says a failure.
   */
  protected async commit(): Promise<void> {
    if (this.busy() || this.totals().copies === 0) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const out = await this.data.commit(preparedFromList(this.list(), this.data.catalog), {
        askFill: (step, note) => this.askFill(step, note),
      });
      this.written = out.status === 'written';
      if (this.leaving) {
        if (out.status === 'error') this.data.failedAfterClose(out.message);
        return;
      }
      if (out.status === 'written') return this.ref.close('committed');
      if (out.status === 'error') this.error.set(out.message);
      if (this.fill()) this.leaveFill();
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * IMP-081: shows the step (again with a note) in place of the list; the heading takes focus. Closed while saving, before
   * the step could show: the write goes on without filling a deck; after a failed write the page says it.
   */
  private askFill(step: FillStep, note: FillNote): Promise<FillAnswer> {
    if (this.leaving) {
      if (note.error) this.data.failedAfterClose(note.error);
      return Promise.resolve(note.error ? 'cancel' : 'skip');
    }
    this.fillAnswer?.('cancel');
    this.fill.set({ step, note });
    this.fillPressed.set(null);
    this.busy.set(false);
    afterNextRender(
      () => {
        const root = this.host.nativeElement;
        if (note.error) root.querySelector<HTMLElement>('.fill-content .commit-error')?.scrollIntoView?.({ block: 'nearest' });
        else root.querySelector<HTMLElement>('.fill-heading')?.focus();
      },
      { injector: this.injector },
    );
    return new Promise<FillAnswer>((resolve) => (this.fillAnswer = resolve));
  }

  /** The step's actions: fill or skip write ("Saving…" on the pressed one); Back returns to the list, nothing written. */
  protected answerFill(answer: FillAnswer): void {
    if (this.busy() || !this.fillAnswer) return;
    const resolve = this.fillAnswer;
    this.fillAnswer = null;
    if (answer === 'back') this.leaveFill();
    else {
      this.fillPressed.set(answer);
      this.busy.set(true);
    }
    resolve(answer);
  }

  /** Back on the list with every count kept (IMP-082 (c)); focus on the primary button. */
  private leaveFill(): void {
    this.fill.set(null);
    this.fillPressed.set(null);
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.commit')?.focus(), { injector: this.injector });
  }

  /** Cleared first (two equal taps are announced twice); rapid taps speak only the latest. */
  private announce(text: string): void {
    this.status.set('');
    clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(() => this.status.set(text), STATUS_COALESCE_MS);
  }
}
