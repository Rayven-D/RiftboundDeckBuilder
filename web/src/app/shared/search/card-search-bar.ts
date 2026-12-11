import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatOption, MatSelect } from '@angular/material/select';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { DomainSwatch, domainSwatchColor } from './domain-swatch';
import {
  CardFilters,
  FilterChip,
  FilterGroup,
  FilterOption,
  MultiGroupId,
  emptyFilters,
  filterChips,
  groupValues,
  removeChip,
  setDomainMode,
  shownOptions,
  toggleValue,
} from './card-search';
import { SearchButton, buttonCount, searchButtons } from './search-sections';
import { CardFiltersSheetData, openFiltersSheet } from './card-filters-sheet';

export interface SearchSort {
  readonly value: string;
  readonly label: string;
}

const DEBOUNCE_MS = 150;
/** H-1056 (16): each bar's Sort by label gets its own id (Add cards opens a second bar over the page's). */
let nextSortLabel = 0;

/** SEARCH-021 and SEARCH-028 modes (brief A3 labels). */
export const DOMAIN_MODES = [
  { value: 'any', label: 'Any of' },
  { value: 'fits', label: 'Fits these domains' },
] as const;
export const KW_MODES = [
  { value: 'any', label: 'Has any' },
  { value: 'all', label: 'Has all' },
] as const;

/**
 * `app-card-search` (SPEC-014, Brief H-706 Part A): the name field, Sort, the filter group buttons with their menus
 * (desktop / tablet) or the Filters button and sheet (phone), the removable chips with Clear all, and an optional count
 * line. It never filters on its own (brief "Builder notes"): the host passes the groups of its base set
 * (`buildGroups`) and a count function for the sheet's live "Show n cards", and reads `text`, `filters` and `sort`.
 *
 * Hosts: Collection (H-710). The deck editor (H-711) and the Wishlist add mode (H-728) pass their own groups, sorts,
 * label and `countText`; nothing here is Collection-specific.
 */
@Component({
  selector: 'app-card-search',
  imports: [Icon, MetaChip, DomainSwatch, MatMenu, MatMenuItem, MatMenuTrigger, MatSelect, MatOption],
  templateUrl: './card-search-bar.html',
  styleUrl: './card-search-bar.scss',
})
export class CardSearchBar {
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** SEARCH-010 (v0.4.15, RJ 2026-12-09 "Just say search"): every card search box reads "Search"; no host passes its own. */
  readonly label = input('Search');
  /** The committed name text (150 ms after typing stops). */
  readonly text = model('');
  readonly filters = model<CardFilters>(emptyFilters());
  /** The base set's groups with data (SEARCH-004); hidden groups are simply not here. */
  readonly groups = input<readonly FilterGroup[]>([]);
  readonly sorts = input<readonly SearchSort[]>([]);
  readonly sort = model('');
  readonly disabled = input(false);
  /** At 40rem and below: Filters button, sheet and icon Sort (SEARCH-053). */
  readonly phone = input(false);
  /** The bar is stuck under the header (its bottom border fades in). */
  readonly stuck = input(false);
  /** Results for a filter set with the current text: the sheet's "Show n cards" (SEARCH-053). */
  readonly countMatches = input<(f: CardFilters) => number>(() => 0);
  /** Card-level hosts' count line (SEARCH-051); Collection keeps its own (COLL-010), so it passes null. */
  readonly countText = input<string | null>(null);
  /** Id the host's list can point `aria-describedby` at. */
  readonly countId = input('search-count');
  /** H-1056 (16): this instance's Sort by label id, so the combobox names itself from its own label. */
  protected readonly sortLabelId = `sort-label-${++nextSortLabel}`;

  /** What the field shows (before the debounce commits it). */
  protected readonly draft = signal('');
  private debounce: ReturnType<typeof setTimeout> | undefined;

  protected readonly buttons = computed(() => searchButtons(this.groups()));
  protected readonly chips = computed(() => filterChips(this.filters(), this.groups()));
  protected readonly activeFilters = computed(() => this.chips().length);
  protected readonly filtersLabel = computed(() =>
    this.activeFilters() > 0 ? `Filters, ${this.activeFilters()} active` : 'Filters',
  );
  protected readonly domainModes = DOMAIN_MODES;
  /** SEARCH-056 (d): a chip shows a swatch only for a domain that has a colour. */
  protected readonly hasSwatch = (d: string) => domainSwatchColor(d) !== null;
  protected readonly kwModes = KW_MODES;
  /** Keyword menus: the text typed in their "Filter keywords" field. */
  protected readonly kwFilter = signal('');

  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  private sheetOpen = false;
  private destroyed = false;

  constructor() {
    effect(() => {
      const t = this.text();
      untracked(() => {
        if (t !== this.draft()) {
          clearTimeout(this.debounce);
          this.draft.set(t);
        }
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      clearTimeout(this.debounce);
    });
  }

  // ---------------------------------------------------------------- name field

  /** Focuses the name field (the host's "/" shortcut, SEARCH-012). */
  focus(): void {
    this.field()?.nativeElement.focus();
  }

  /** Empties the field at once (no debounce) and focuses it. */
  clear(focus = true): void {
    clearTimeout(this.debounce);
    this.draft.set('');
    this.text.set('');
    if (focus) this.focus();
  }

  protected onInput(value: string): void {
    this.draft.set(value);
    clearTimeout(this.debounce);
    this.debounce = setTimeout(() => this.text.set(value), DEBOUNCE_MS);
  }

  /** Escape with text clears it; Escape when empty leaves the field (brief A2, *default, proposed*). */
  protected onFieldKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    if (this.draft()) this.clear();
    else this.field()?.nativeElement.blur();
  }

  // ---------------------------------------------------------------- menus (desktop, applied at once)

  protected count(b: SearchButton): number {
    return buttonCount(b, this.filters());
  }

  protected options(g: FilterGroup): readonly FilterOption[] {
    const all = shownOptions(g, this.filters());
    if (g.id !== 'kw') return all;
    const q = this.kwFilter().trim().toLowerCase();
    return q ? all.filter((o) => o.label.toLowerCase().includes(q)) : all;
  }

  protected isOn(id: string, value: string): boolean {
    return groupValues(this.filters(), id as MultiGroupId).includes(value);
  }

  protected choice(id: string): string {
    const f = this.filters();
    return id === 'ban' ? f.ban : f.owned;
  }

  /** Menu rows keep the menu open: the click never reaches the panel, which would close it (brief A3). */
  protected toggle(e: Event, id: string, value: string): void {
    e.stopPropagation();
    this.filters.update((f) => toggleValue(f, id as MultiGroupId, value));
  }

  protected setChoice(e: Event, id: string, value: string): void {
    e.stopPropagation();
    this.filters.update((f) => (id === 'ban' ? { ...f, ban: value as CardFilters['ban'] } : { ...f, owned: value as CardFilters['owned'] }));
  }

  protected setMode(e: Event, id: string, mode: string): void {
    e.stopPropagation();
    this.filters.update((f) =>
      id === 'domain' ? setDomainMode(f, mode as 'any' | 'fits') : { ...f, kw: { ...f.kw, mode: mode as 'any' | 'all' } },
    );
  }

  protected toggleRules(e: Event): void {
    e.stopPropagation();
    this.filters.update((f) => ({ ...f, includeRulesText: !f.includeRulesText }));
  }

  /**
   * The keyword field types into itself: the menu's typeahead and its close-on-click never see it. It is not a menu
   * item, so the arrow keys could never reach it (H-744): the Keywords menu opens with focus in it, and ArrowDown moves
   * on to the first row (Escape closes the menu as everywhere else).
   */
  protected onKwKey(e: KeyboardEvent): void {
    if (e.key.length === 1) e.stopPropagation();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      // Material's own focusFirstItem does nothing while focus is already inside the panel; native focus syncs its keys.
      (e.target as HTMLElement).closest('.mat-mdc-menu-panel')?.querySelector<HTMLElement>('[mat-menu-item]')?.focus();
    }
  }

  /** The Keywords menu opens on its filter field (desktop), after Material has put focus on its first row. */
  protected onMenuOpened(id: string): void {
    if (id !== 'kw') return;
    afterNextRender(
      () => document.querySelector<HTMLInputElement>('.search-menu .menu-filter')?.focus(),
      { injector: this.injector },
    );
  }

  protected stop(e: Event): void {
    e.stopPropagation();
  }

  protected statName(g: FilterGroup, o: FilterOption): string {
    return o.value === '_unknown' ? `Unknown ${g.label.toLowerCase()}` : `${g.label} ${o.label}`;
  }

  // ---------------------------------------------------------------- chips (SEARCH-050)

  /** Removing a chip moves focus to the next chip, else Clear all, else the name field (brief A4). */
  protected remove(chip: FilterChip, index: number): void {
    this.filters.update((f) => removeChip(f, chip.key));
    afterNextRender(
      () => {
        const chips = this.host.querySelectorAll<HTMLElement>('.chip');
        const next = chips.item(Math.min(index, chips.length - 1));
        (next ?? this.host.querySelector<HTMLElement>('.clear-all') ?? this.field()?.nativeElement)?.focus();
      },
      { injector: this.injector },
    );
  }

  /** Clear all: every filter and mode back to the defaults; the typed name stays (SEARCH-050, RJ H-715). */
  clearAll(): void {
    this.filters.set(emptyFilters());
    afterNextRender(() => this.focus(), { injector: this.injector });
  }

  // ---------------------------------------------------------------- phone sheet (SEARCH-053)

  protected openSheet(): void {
    if (this.sheetOpen) return;
    const data: CardFiltersSheetData = {
      groups: this.groups(),
      filters: this.filters(),
      count: this.countMatches(),
    };
    const opener = this.host.querySelector<HTMLElement>('.filters-button');
    const ref = openFiltersSheet(this.dialog, data);
    this.sheetOpen = true;
    ref.afterClosed().subscribe((result: CardFilters | undefined) => {
      this.sheetOpen = false;
      if (this.destroyed) return;
      if (result) this.filters.set(result);
      afterNextRender(() => opener?.focus(), { injector: this.injector });
    });
  }

  protected setSort(value: string): void {
    this.sort.set(value);
  }
}

