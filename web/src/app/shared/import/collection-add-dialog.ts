import { Component, DestroyRef, ElementRef, Injector, OnDestroy, afterNextRender, computed, inject, signal } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import type { CollectionCatalogView } from '../../core/decks/types';
import { CardSheet } from '../card-sheet/card-sheet';
import { CardArt } from '../deck/card-art';
import { CountBadge } from '../collection/count-badge';
import { TapReveal } from '../wishlist/tap-reveal';
import { printingCode } from '../collection/collection-view';
import { confirmDialog } from '../dialog/confirm-dialog';
import { EmptyState } from '../empty-state';
import { Icon } from '../icon';
import { CardSearchBar } from '../search/card-search-bar';
import {
  CardFilters,
  CardSearchInput,
  NO_MATCH_FILTERS,
  buildGroups,
  cardCountLine,
  emptyFilters,
  hasFilters,
  hasNoMatchFilters,
  matchItems,
  printingItems,
} from '../search/card-search';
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
}

/** What the search closes with: `'committed'` after a written commit; nothing otherwise. */
export type CollectionAddResult = 'committed';

export const COLLECTION_ADD_TITLE_ID = 'collection-add-title';
const PAGE = 60;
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
 * right from 1 (WISH-024), on touch the overlay hidden until a card is tapped (WISH-025, `TapReveal`), shared styles) over the whole catalog, one result per printing, full colour. Each tap changes a list;
 * nothing is written until **Add `<c>` copies**, which commits the list through the import commit as an Add (SPEC-003
 * IMP-082 (c)): no review, no Replace, the IMP-081 fill step inside this dialog, notice and Undo. Closing a non-empty
 * list asks "Discard your list?" (SEARCH-065 (e)). Everything beyond RJ's three answers is *default, proposed*.
 */
@Component({
  selector: 'app-collection-add-dialog',
  imports: [CardSearchBar, CardArt, CountBadge, Icon, EmptyState, MatIconButton, MatButton],
  host: { '(click)': 'reveal.tapped($event)', '(focusout)': 'reveal.focusLeft($event)' },
  template: `
    <div class="head" [class.head--scrolled]="sheet.scrolled()" (pointerdown)="sheet.onPointerDown($event)">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="head-row">
        <h2 class="title" [id]="titleId">{{ words.title }}</h2>
        <div class="head-actions">
          <button matIconButton type="button" class="close-button" aria-label="Close" (click)="closeClicked()">
            <app-icon name="close" />
          </button>
        </div>
      </div>
    </div>
    <div class="sheet-body" (scroll)="sheet.onBodyScroll($event)">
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
                    <li><span class="fill-card">{{ row.card }}</span>{{ row.rest }}</li>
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
        <app-card-search
          [text]="text()"
          (textChange)="setText($event)"
          [filters]="filters()"
          (filtersChange)="setFilters($event)"
          [groups]="groups()"
          [phone]="data.phone"
          [countMatches]="countMatches()"
          [countText]="countText()"
          countId="collection-add-count"
        />
        <p class="visually-hidden tap-status" role="status" aria-live="polite">{{ status() }}</p>
        @if (results().length === 0) {
          @if (noMatchFiltered()) {
            <app-empty-state [heading]="noMatch">
              <button type="button" class="button button--outlined" (click)="setFilters(empty())">Clear all</button>
            </app-empty-state>
          } @else if (text().trim()) {
            <app-empty-state [heading]="'No cards match “' + text().trim() + '”.'">
              <button type="button" class="button" (click)="setText('')">Clear search</button>
            </app-empty-state>
          }
        } @else {
          <ul class="results" aria-describedby="collection-add-count">
            @for (r of shown(); track r.printingId) {
              <li class="result" [class.result--split]="r.count > 0" [class.result--revealed]="reveal.revealed() === r.printingId" [attr.data-printing]="r.printingId">
                <span class="face">
                  <app-card-art [name]="r.name" state="full" [fill]="1" [imageUrl]="r.imageUrl" [landscape]="r.landscape" decorative />
                  <span class="overlay">
                    <button
                      type="button"
                      class="half half--add"
                      [attr.data-add]="r.printingId"
                      [attr.aria-label]="'Add 1 ' + r.name + ' ' + r.label + ' to your list'"
                      [attr.aria-disabled]="r.atMax ? 'true' : null"
                      [attr.aria-describedby]="r.atMax ? 'collection-add-help-' + $index : null"
                      (click)="add(r)"
                    >
                      <span class="label"><app-icon [name]="r.atMax ? 'info' : 'add'" />Add 1</span>
                    </button>
                    @if (r.count > 0) {
                      <button
                        type="button"
                        class="half half--remove"
                        [attr.aria-label]="'Remove 1 ' + r.name + ' ' + r.label + ' from your list'"
                        (click)="remove(r, $event)"
                      >
                        <span class="label"><app-icon name="remove" />Remove 1</span>
                      </button>
                    }
                  </span>
                  <span class="badge-slot"><app-count-badge [count]="r.count" [from]="1" [middle]="true" /></span>
                </span>
                <span class="name">{{ r.name }}</span>
                <span class="printing">{{ r.label }}</span>
                @if (r.owned > 0) {
                  <span class="owned">{{ words.owned(r.owned) }}</span>
                }
                @if (r.atMax) {
                  <span class="help" [id]="'collection-add-help-' + $index">{{ words.atMax }}</span>
                }
              </li>
            }
          </ul>
          @if (shown().length < results().length) {
            <button type="button" class="button button--outlined more" (click)="limit.set(limit() + page)">Show more cards</button>
          }
        }
      }
    </div>
    <div class="foot">
      @if (fill(); as f) {
        <div class="actions">
          <button matButton type="button" class="fill-back" [disabled]="busy()" disabledInteractive (click)="answerFill('back')">
            {{ fillWords.back }}
          </button>
          <span class="grow"></span>
          <button
            matButton="outlined"
            type="button"
            class="fill-skip"
            [disabled]="busy()"
            disabledInteractive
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
                <span class="row-text">{{ row.name }} · {{ row.code }} · {{ row.count }}</span>
                <span class="steppers">
                  <button
                    type="button"
                    class="icon-button step step--down"
                    [attr.aria-label]="'Remove 1 ' + row.name + ' ' + row.code"
                    (click)="stepDown(row)"
                  >
                    <app-icon name="remove" />
                  </button>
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
            (click)="commit()"
          >
            {{ busy() ? words.saving : words.add(totals().copies || 1) }}
          </button>
        </div>
      }
    </div>
  `,
  styleUrls: ['../wishlist/wishlist-add-dialog.scss', './collection-add-dialog.scss'],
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
  protected readonly noMatch = NO_MATCH_FILTERS;
  protected readonly page = PAGE;
  /** SEARCH-065 (e): asked before any close while the list holds copies. */
  protected readonly sheet = new CardSheet(this.ref, () => this.ref.close(), {}, () => this.confirmClose());

  protected readonly text = signal('');
  protected readonly filters = signal<CardFilters>(emptyFilters());
  protected readonly limit = signal(PAGE);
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
  private statusTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly input: CardSearchInput = {
    host: 'collection-add',
    items: printingItems(this.data.catalog),
    sets: this.data.catalog.sets,
    banStatus: null,
  };
  protected readonly groups = computed(() => buildGroups(this.input));
  protected readonly filtering = computed(() => hasFilters(this.filters()));
  /** SEARCH-052 (c): which no-match state shows (Include rules text and a mode with no value are not filters). */
  protected readonly noMatchFiltered = computed(() => hasNoMatchFilters(this.filters()));
  /** SEARCH-065 (c): no sort; the base set is already in name, then printing order. */
  private readonly matched = computed(() => {
    const ids = new Set(matchItems(this.input, this.groups(), { ...this.filters(), text: this.text() }));
    return this.input.items.filter((it) => ids.has(it.id));
  });
  protected readonly results = computed<Result[]>(() => {
    const list = this.list();
    const cat = this.data.catalog;
    return this.matched().map(({ card, printings }) => {
      const p = printings[0];
      return {
        printingId: p.printingId,
        cardKey: card.cardKey,
        name: card.name,
        label: printingLabel(p),
        imageUrl: cat.printings[p.printingId]?.art.fullUrl ?? p.art.thumbnailUrl ?? null,
        landscape: card.category === 'battlefield',
        count: listCount(list, p.printingId),
        owned: this.data.ownedCopies(p.printingId),
        atMax: atLimit(list, p.printingId),
      };
    });
  });
  protected readonly shown = computed(() => this.results().slice(0, this.limit()));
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
        name: this.data.catalog.cards[l.cardKey]?.name ?? l.cardKey,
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
    // IMP-081 (c): a close on the fill step writes nothing.
    inject(DestroyRef).onDestroy(() => this.fillAnswer?.('cancel'));
  }

  ngOnDestroy(): void {
    clearTimeout(this.statusTimer);
  }

  protected empty(): CardFilters {
    return emptyFilters();
  }

  protected setText(t: string): void {
    this.text.set(t);
    this.limit.set(PAGE);
  }

  protected setFilters(f: CardFilters): void {
    this.filters.set(f);
    this.limit.set(PAGE);
  }

  protected closeClicked(): void {
    if (!this.sheet.swallowClick()) this.sheet.dismiss();
  }

  /** SEARCH-065 (e): an empty list closes at once; otherwise "Discard your list?" (Keep adding focused). */
  private async confirmClose(): Promise<boolean> {
    if (this.busy()) return false;
    const t = this.totals();
    if (t.copies === 0) return true;
    return confirmDialog(this.dialog, {
      title: ADD_LIST_TEXT.discardTitle,
      body: ADD_LIST_TEXT.discardBody(t.copies, t.cards),
      cancel: ADD_LIST_TEXT.keepAdding,
      confirm: ADD_LIST_TEXT.discard,
      danger: true,
    });
  }

  /** SEARCH-065 (d) "Add 1": +1 on the list (nothing is written); at 99 the limit is announced instead. */
  protected add(r: Result): void {
    if (r.atMax) return this.announce(ADD_LIST_TEXT.atMax);
    this.change(addOne(this.list(), r), r.name, r.printingId);
  }

  /** "Remove 1": −1; at 1 the line leaves and focus moves to its "Add 1" (as Note H-977 §3). */
  protected remove(r: Result, event: Event): void {
    const hadFocus = document.activeElement === event.currentTarget;
    const next = removeOne(this.list(), r.printingId);
    if (listCount(next, r.printingId) === 0 && hadFocus)
      this.host.nativeElement.querySelector<HTMLElement>(`[data-add="${CSS.escape(r.printingId)}"]`)?.focus();
    this.change(next, r.name, r.printingId);
  }

  protected stepUp(row: Row): void {
    if (row.atMax) return this.announce(ADD_LIST_TEXT.atMax);
    this.change(addOne(this.list(), row), row.name, row.printingId);
  }

  protected stepDown(row: Row): void {
    const next = removeOne(this.list(), row.printingId);
    if (listCount(next, row.printingId) === 0) this.focusListEnd();
    this.change(next, row.name, row.printingId);
  }

  protected dropLine(row: Row): void {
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
   * write keeps it open with the message and the list (IMP-072, IMP-080).
   */
  protected async commit(): Promise<void> {
    if (this.busy() || this.totals().copies === 0) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const out = await this.data.commit(preparedFromList(this.list(), this.data.catalog), {
        askFill: (step, note) => this.askFill(step, note),
      });
      if (out.status === 'written') this.ref.close('committed');
      else if (out.status === 'error') this.error.set(out.message);
      if (out.status !== 'written' && this.fill()) this.leaveFill();
    } finally {
      this.busy.set(false);
    }
  }

  /** IMP-081: shows the step (again with a note) in place of the list; the heading takes focus. */
  private askFill(step: FillStep, note: FillNote): Promise<FillAnswer> {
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
