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
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CdkConnectedOverlay, CdkOverlayOrigin, type ConnectedPosition } from '@angular/cdk/overlay';
import { MatDialog } from '@angular/material/dialog';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatOption, MatSelect } from '@angular/material/select';
import { Router } from '@angular/router';
import { addressSettled } from '../address-settled';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { CardSymbolIcon } from '../card-text/card-symbol';
import { CARD_SYMBOLS } from '../card-text/card-symbols';
import { chipSymbols, optionSymbol } from '../card-text/symbol-names';
import { DomainSwatch, domainSwatchColor } from './domain-swatch';
import { PriceFilterBody } from '../collection/price-filter-body';
import { NO_PRICE_RANGE, type PriceRange, priceActive, priceChipText } from '../collection/price-filter';
import {
  CardFilters,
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
import { OnePress } from '../second-press';
import { SearchButton, buttonCount, searchButtons } from './search-sections';
import { CardFiltersSheetData, CardFiltersSheetResult, FILTER_AND_SORT, openFiltersSheet } from './card-filters-sheet';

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

/** Brief H-1733 §2: the price panel 4 px under its button, left edges aligned; above it when there is no room. */
const PANEL_POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
];

/**
 * `app-card-search` (SPEC-014, Brief H-706 Part A): the name field, Sort, the filter group buttons with their menus
 * (desktop / tablet) or the Filters button and sheet (phone), the removable chips with Clear all, and an optional count
 * line. It never filters on its own (brief "Builder notes"): the host passes the groups of its base set
 * (`buildGroups`) and a count function for the sheet's live "Show n cards", and reads `text`, `filters` and `sort`.
 *
 * Hosts: Collection (H-710). The deck editor (H-711) and the Wishlist add mode (H-728) pass their own groups, sorts,
 * label and `countText`. The one Collection-only part is the price filter (SPEC-007 COLL-142, H-1733): a host that
 * passes `price` gets a "Price" button before More (a section of the sheet on phones) and its chip.
 */
@Component({
  selector: 'app-card-search',
  imports: [
    Icon,
    MetaChip,
    CardSymbolIcon,
    DomainSwatch,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    OnePress,
    MatSelect,
    MatOption,
    CdkConnectedOverlay,
    CdkOverlayOrigin,
    NgTemplateOutlet,
    PriceFilterBody,
  ],
  templateUrl: './card-search-bar.html',
  styleUrl: './card-search-bar.scss',
  host: { '[class.tools]': 'tools()' },
})
export class CardSearchBar {
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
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
  /**
   * SPEC-014 SEARCH-074 (H-1829): the guided New deck's layout. One row, not sticky, with the host's heading
   * (`searchLead`) and switch (`searchSwitch`), the field behind an icon on phones, and one Filter and sort button for
   * the sheet (a dialog above phones) with the sort in it.
   */
  readonly tools = input(false);
  /** The bar is stuck under the header (its bottom border fades in). */
  readonly stuck = input(false);
  /** Results for a filter set with the current text: the sheet's "Show n cards" (SEARCH-053). */
  readonly countMatches = input<(f: CardFilters, price?: PriceRange | null) => number>(() => 0);
  /** COLL-142: the price range as applied; null = the host has no price filter (or prices aren't shown). */
  readonly price = input<PriceRange | null>(null);
  readonly priceChange = output<PriceRange>();
  /** Clear all was pressed here or in the sheet (the host clears its own filters too). */
  readonly cleared = output<void>();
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
  protected readonly chips = computed((): { key: string; text: string; swatches?: readonly string[] }[] => {
    const chips = filterChips(this.filters(), this.groups());
    const price = this.price();
    if (!price || !priceActive(price)) return chips;
    // At the Price button's place: before the chips of the More groups.
    const more = new Set<string>(['rules', ...this.groups().filter((g) => g.more).map((g) => g.id)]);
    const at = chips.findIndex((c) => more.has(c.group));
    const out: { key: string; text: string; swatches?: readonly string[] }[] = [...chips];
    out.splice(at < 0 ? out.length : at, 0, { key: 'price', text: priceChipText(price) });
    return out;
  });
  protected readonly priceOn = computed(() => {
    const p = this.price();
    return !!p && priceActive(p);
  });
  protected readonly priceOpen = signal(false);
  protected readonly panelPositions = PANEL_POSITIONS;
  protected readonly activeFilters = computed(() => this.chips().length);
  protected readonly filtersLabel = computed(() =>
    `${this.tools() ? FILTER_AND_SORT : 'Filters'}${this.activeFilters() > 0 ? `, ${this.activeFilters()} active` : ''}`,
  );
  protected readonly domainModes = DOMAIN_MODES;
  /** SEARCH-056 (d): a chip shows a swatch only for a domain that has a colour. */
  protected readonly hasSwatch = (d: string) => domainSwatchColor(d) !== null;
  /** SPEC-022 SYM-020: null = today's look. Read here, so the art loads with the bar, before a menu opens. */
  protected readonly symbols = inject(CARD_SYMBOLS);
  protected readonly optionSymbol = optionSymbol;
  protected readonly chipSymbols = chipSymbols;
  protected readonly kwModes = KW_MODES;
  /** Keyword menus: the text typed in their "Filter keywords" field. */
  protected readonly kwFilter = signal('');

  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  /** SEARCH-074 (f), phones: the field shows while it was opened or has text. */
  private readonly opened = signal(false);
  protected readonly fieldOpen = computed(() => this.opened() || this.draft() !== '');
  protected readonly searching = computed(() => this.draft().trim() !== '' || this.activeFilters() > 0);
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
    // COLL-142 (g): the panel goes with the price filter (prices switched off) and with the phone layout.
    effect(() => {
      if (!this.price() || this.phone()) untracked(() => this.priceOpen.set(false));
    });
  }

  // ---------------------------------------------------------------- price panel (COLL-142, desktop and tablet)

  /** Brief H-1733 §2: focus starts on the panel, so the first Tab reaches "Lowest price". */
  protected focusPanel(): void {
    afterNextRender(() => document.querySelector<HTMLElement>('.price-panel')?.focus(), {
      injector: this.injector,
    });
  }

  /** Escape, a press outside or the button again: the panel closes and focus is on the Price button. */
  protected closePrice(): void {
    if (!this.priceOpen()) return;
    this.priceOpen.set(false);
    this.host.querySelector<HTMLElement>('.price-button')?.focus();
  }

  /** Escape closes; Tab stays inside the panel. */
  protected onPanelKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation(); // the page's own Escape (Select mode) must not see it
      this.closePrice();
      return;
    }
    if (e.key !== 'Tab') return;
    const panel = e.currentTarget as HTMLElement;
    const stops = Array.from(panel.querySelectorAll<HTMLElement>('input, button'));
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (!first) return;
    if (e.shiftKey && (e.target === first || e.target === panel)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && e.target === last) {
      e.preventDefault();
      first.focus();
    }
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
    if (!focus) return;
    this.opened.set(true); // an emptied field stays while it is used
    this.focus();
  }

  protected onInput(value: string): void {
    this.opened.set(true);
    this.draft.set(value);
    clearTimeout(this.debounce);
    this.debounce = setTimeout(() => this.text.set(value), DEBOUNCE_MS);
  }

  /** Escape with text clears it; Escape when empty leaves the field (brief A2, *default, proposed*). */
  protected onFieldKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    if (this.draft()) this.clear();
    else if (this.tools() && this.phone()) this.toggleField();
    else this.field()?.nativeElement.blur();
  }

  /** SEARCH-074 (f): the icon opens the field with the cursor in it; an empty field closes, with focus on the icon. */
  protected toggleField(): void {
    const close = this.opened() && this.draft() === '';
    this.opened.set(!close);
    afterNextRender(() => (close ? this.host.querySelector<HTMLElement>('.search-button') : this.field()?.nativeElement)?.focus(), {
      injector: this.injector,
    });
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
  protected remove(chip: { key: string }, index: number): void {
    if (chip.key === 'price') this.priceChange.emit(NO_PRICE_RANGE);
    else this.filters.update((f) => removeChip(f, chip.key));
    afterNextRender(
      () => {
        const chips = this.host.querySelectorAll<HTMLElement>('.chip');
        const next = chips.item(Math.min(index, chips.length - 1));
        (next ?? this.host.querySelector<HTMLElement>('.clear-all') ?? this.field()?.nativeElement ?? this.host.querySelector<HTMLElement>('.filters-button'))?.focus();
      },
      { injector: this.injector },
    );
  }

  /** Clear all: every filter and mode back to the defaults; the typed name stays (SEARCH-050, RJ H-715). */
  clearAll(): void {
    this.filters.set(emptyFilters());
    this.cleared.emit();
    // With the field behind its icon, the chips' own button is the nearest one left.
    afterNextRender(() => (this.field()?.nativeElement ?? this.host.querySelector<HTMLElement>('.filters-button'))?.focus(), { injector: this.injector });
  }

  // ---------------------------------------------------------------- phone sheet (SEARCH-053)

  protected openSheet(): void {
    if (this.sheetOpen) return;
    this.sheetOpen = true;
    if (this.draft() === this.text()) return this.showSheet();
    // H-2177 (b): text still waiting for its 150 ms is applied first, and the sheet waits until the host has written it.
    clearTimeout(this.debounce);
    this.text.set(this.draft());
    void addressSettled(this.router).then(() => this.destroyed || afterNextRender(() => this.showSheet(), { injector: this.injector }));
  }

  private showSheet(): void {
    const data: CardFiltersSheetData = {
      groups: this.groups(),
      filters: this.filters(),
      count: this.countMatches(),
      price: this.price(),
      ...(this.tools() && { sort: { options: this.sorts(), value: this.sort() } }),
    };
    const opener = this.host.querySelector<HTMLElement>('.filters-button');
    const ref = openFiltersSheet(this.dialog, data, this.phone() || !this.tools());
    ref.afterClosed().subscribe((result) => {
      this.sheetOpen = false;
      if (this.destroyed) return;
      // H-1825: the host puts the filters in the address, so the sheet's history entry goes first (H-2177: and the router).
      if (result) void addressSettled(this.router).then(() => this.destroyed || this.apply(result));
      afterNextRender(() => opener?.focus(), { injector: this.injector });
    });
  }

  private apply(result: CardFiltersSheetResult): void {
    this.filters.set(result.filters);
    if (result.sort !== undefined) this.sort.set(result.sort);
    if (result.cleared) this.cleared.emit();
    if (result.price) this.priceChange.emit(result.price);
  }

  protected setSort(value: string): void {
    this.sort.set(value);
  }
}

