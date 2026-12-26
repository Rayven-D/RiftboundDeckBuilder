import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatOption, MatSelect } from '@angular/material/select';
import { Router } from '@angular/router';
import { SHEET_HEIGHT } from '../card-sheet/card-sheet';
import { addressSettled } from '../address-settled';
import { Icon } from '../icon';
import { DIALOG_MOTION } from '../motion';
import { stuckUnderHeader } from '../search/sticky-bar';
import { DeckFiltersDialog, type DeckFiltersDialogData } from './deck-filters-dialog';
import {
  DECK_SORTS,
  type DeckFilterKey,
  type DeckListEntry,
  type DeckListQuery,
  type DeckSort,
  LOCK_OPTIONS,
  type LockOption,
  OWN_OPTIONS,
  type OwnOption,
  SOURCE_OPTIONS,
  activeFilters,
  clearFilters,
  legalityOptions,
  menuFilterCount,
  ownershipCounts,
  queryDecks,
} from './deck-list';
import { OWNERSHIP_OPTION_ICON, OWNERSHIP_OPTION_LABEL } from './deck-status-chip';

/** OWN-008 / OWN-105 (d): the no-match block's words, on your own Decks and a friend's (SPEC-018 FRND-058 (f)). */
export const DECK_FILTER_TEXT = {
  noMatch: 'No decks match these filters',
  clearFilters: 'Clear filters',
  showLocked: 'Show locked decks',
} as const;

/**
 * Applies a new query. `tiles: false` (the phone Filters sheet) asks for a plain fade of the list. Resolves once the
 * change is in the DOM: true when it is rendered already (a view transition), false when it was only applied.
 */
export type DeckQueryChange = (query: DeckListQuery, opts: { readonly tiles: boolean }) => Promise<boolean>;

const SEARCH_DEBOUNCE_MS = 150;

/**
 * `app-deck-toolbar` (SPEC-005 OWN-006, OWN-102, OWN-105 (a), (c); [[Decks Components]] §4): the sticky Decks toolbar
 * (search, ownership chips with counts, Lock, Filters, Sort; on phones search, Filters and Sort) and the row of active
 * filter chips. Taken out of the Decks page (H-1881) so a friend's Decks shows the same bar (SPEC-018 FRND-058 (d)).
 * It holds no query: the page passes `query` and gets every change through `change`.
 */
@Component({
  selector: 'app-deck-toolbar',
  imports: [Icon, MatMenu, MatMenuItem, MatMenuTrigger, MatSelect, MatOption],
  templateUrl: './deck-toolbar.html',
  styleUrl: './deck-toolbar.scss',
})
export class DeckToolbar {
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly query = input.required<DeckListQuery>();
  readonly change = input.required<DeckQueryChange>();
  /** Every deck of the list: the counts are of these. */
  readonly entries = input.required<readonly DeckListEntry[]>();
  /** LEGAL-R08: the format the Legality options name. */
  readonly formatName = input.required<string>();
  readonly phone = input(false);
  /** The list isn't there yet. */
  readonly disabled = input(false);
  /** OWN-065 (d) / OWN-105 (f): ownership is unavailable. */
  readonly ownershipDisabled = input(false);
  /** SHARE-061: the lock store is unreadable. */
  readonly lockDisabled = input(false);
  /** The page shows its no-match block, which has Clear filters itself (H-1422 DECK-C1). */
  readonly noMatch = input(false);
  readonly sorts = input<readonly { readonly value: DeckSort; readonly label: string }[]>(DECK_SORTS);
  /** False without the Source filter (a friend's decks carry no source, FRND-057). */
  readonly showSource = input(true);

  protected readonly text = DECK_FILTER_TEXT;
  protected readonly ownOptions = OWN_OPTIONS;
  protected readonly ownLabel = OWNERSHIP_OPTION_LABEL;
  protected readonly ownIcon = OWNERSHIP_OPTION_ICON;
  protected readonly lockOptions = LOCK_OPTIONS;
  protected readonly sourceOptions = SOURCE_OPTIONS;
  protected readonly legalityOptions = computed(() => legalityOptions(this.formatName()));

  private readonly search = viewChild<ElementRef<HTMLInputElement>>('search');
  private readonly filtersButton = viewChild<ElementRef<HTMLButtonElement>>('filtersButton');
  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
  protected readonly stuck = stuckUnderHeader(this.sentinel);

  /** What the search field shows; the query follows 150 ms after typing stops. Every new query resets it. */
  protected readonly draft = linkedSignal(() => this.query().text);
  private debounce: ReturnType<typeof setTimeout> | undefined;
  /** The filters sheet can close after the page is gone. */
  private destroyed = false;

  protected readonly counts = computed(() => ownershipCounts(this.entries(), this.query()));
  protected readonly chips = computed(() => activeFilters(this.query(), this.formatName()));
  /** Brief H-733 S5 (2): what the filter row shows; the last chips stay while the row closes (it is inert then). */
  protected readonly shownChips = linkedSignal<ReturnType<typeof activeFilters>, ReturnType<typeof activeFilters>>({
    source: this.chips,
    computation: (c, prev) => (c.length > 0 ? c : (prev?.value ?? c)),
  });
  protected readonly menuCount = computed(() => menuFilterCount(this.query()));
  /** Phone Filters badge: every filter in the dialog (Ownership, Lock, Legality, Source). */
  protected readonly phoneFilterCount = computed(() => this.chips().length);

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      clearTimeout(this.debounce);
    });
  }

  /** The search field, for the page's "/" shortcut; null while it can't be used. */
  searchField(): HTMLInputElement | null {
    const el = this.search()?.nativeElement;
    return el && !el.disabled ? el : null;
  }

  /** Clear filters: the filters and the search (OWN-105 (c)); focus goes to the search field. */
  clearAll(): void {
    this.afterChange(this.apply(clearFilters(this.query())), () => this.search()?.nativeElement.focus());
  }

  /**
   * OWN-105 (d) "Show locked decks" (in the no-match state only, H-1422 D3 / DECK-C1): `lock=locked`, `own` cleared.
   * The button goes away with the no-match card, so focus moves to the search field, as after Clear filters.
   */
  showLocked(): void {
    this.afterChange(this.apply({ lock: 'locked', own: null }), () => this.search()?.nativeElement.focus());
  }

  /** Text still waiting for its 150 ms goes along with a filter or sort change. */
  protected apply(patch: Partial<DeckListQuery>, tiles = true): Promise<boolean> {
    const typed = this.debounce === undefined ? {} : { text: this.draft() };
    clearTimeout(this.debounce);
    this.debounce = undefined;
    const query = { ...this.query(), ...typed, ...patch };
    this.draft.set(query.text);
    return this.change()(query, { tiles });
  }

  /** Focus work after a query change, once the change is in the DOM (S5 (3): it may run in a view transition). */
  private afterChange(applied: Promise<boolean>, fn: () => void): void {
    void applied.then((rendered) => {
      if (this.destroyed) return;
      if (rendered) fn();
      else afterNextRender(fn, { injector: this.injector });
    });
  }

  protected onSearchInput(value: string): void {
    this.draft.set(value);
    clearTimeout(this.debounce);
    // `apply` reads the waiting text from `draft`, so a query that came from the address meanwhile wins.
    this.debounce = setTimeout(() => void this.apply({}), SEARCH_DEBOUNCE_MS);
  }

  protected clearSearch(): void {
    void this.apply({ text: '' });
    this.search()?.nativeElement.focus();
  }

  protected onSearchKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    if (this.draft()) this.clearSearch();
    else this.search()?.nativeElement.blur();
  }

  protected setOwn(own: OwnOption | null): Promise<boolean> {
    if (this.ownershipDisabled()) return Promise.resolve(false);
    return this.apply({ own });
  }

  /** The ownership chips are one radio group: arrows move and select (one Tab stop). */
  protected onOwnKey(e: KeyboardEvent): void {
    const order: (OwnOption | null)[] = [null, ...OWN_OPTIONS];
    const i = order.indexOf(this.query().own);
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % order.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + order.length) % order.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = order.length - 1;
    if (next === null || this.ownershipDisabled()) return;
    e.preventDefault();
    const applied = this.setOwn(order[next]);
    const group = (e.currentTarget as HTMLElement | null)?.closest('.own-chips') ?? null;
    this.afterChange(applied, () => group?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
  }

  protected setLock(lock: LockOption | 'all'): void {
    void this.apply({ lock: lock === 'all' ? null : lock });
  }

  protected setSort(sort: DeckSort): void {
    void this.apply({ sort });
  }

  /** OWN-105 (c): remove one filter chip; focus moves to the next chip, or the search field. */
  protected removeFilter(key: DeckFilterKey, index: number): void {
    this.afterChange(this.apply({ [key]: null } as Partial<DeckListQuery>), () => {
      const chips = this.host.querySelectorAll<HTMLElement>('.active-filters-reveal.open .filter-chip');
      (chips[Math.min(index, chips.length - 1)] ?? this.search()?.nativeElement)?.focus();
    });
  }

  /** OWN-105 (a) phone: the Filters dialog, a tall sheet (OWN-163); Show applies and focus returns to the Filters button. */
  protected openFilters(): void {
    const entries = this.entries();
    const query = { ...this.query(), text: this.draft() };
    if (this.debounce !== undefined) void this.apply({}); // H-2177 (b): the waiting text, before the sheet's history entry
    const data: DeckFiltersDialogData = {
      query,
      formatName: this.formatName(),
      count: (q) => queryDecks(entries, q).length,
      ownCounts: (q) => ownershipCounts(entries, q),
      ownershipDisabled: this.ownershipDisabled(),
      lockDisabled: this.lockDisabled(),
      showSource: this.showSource(),
    };
    const ref = this.dialog.open<DeckFiltersDialog, DeckFiltersDialogData, DeckListQuery>(DeckFiltersDialog, {
      ...DIALOG_MOTION,
      data,
      ariaLabelledBy: 'deck-filters-title',
      width: '100vw',
      maxWidth: '100vw',
      height: SHEET_HEIGHT,
      maxHeight: SHEET_HEIGHT,
      autoFocus: 'first-tabbable',
      restoreFocus: false,
      panelClass: 'deck-filters-panel',
    });
    ref.afterClosed().subscribe((q) => {
      if (this.destroyed) return;
      // H-1822: the filters go in the address, so the sheet's history entry goes first (H-2177: and the router).
      if (q) void addressSettled(this.router).then(() => this.destroyed || this.apply(q, false));
      afterNextRender(() => this.filtersButton()?.nativeElement.focus(), { injector: this.injector });
    });
  }
}
