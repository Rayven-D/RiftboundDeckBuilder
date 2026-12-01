import { Component, computed, inject, signal } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { BanListFile, CollectionCatalogView } from '../../core/decks/types';
import { banStatus } from '../../core/decks';
import { WISH_TEXT } from '../../core/wishlist/wishlist';
import { WISH_MAX_WANT } from '../storage/wishlist-entries';
import { CardSheet } from '../card-sheet/card-sheet';
import { CardArt } from '../deck/card-art';
import { Icon } from '../icon';
import { EmptyState } from '../empty-state';
import { CardSearchBar, SearchSort } from '../search/card-search-bar';
import {
  CardFilters,
  CardSearchInput,
  NO_MATCH_FILTERS,
  buildGroups,
  cardCountLine,
  catalogItems,
  emptyFilters,
  hasFilters,
  matchItems,
} from '../search/card-search';
import { makePrintingComparator } from '../collection/printing-sort';

/** What the page gives the Add cards search (WISH-021). The functions read the page's live wishlist. */
export interface WishlistAddDialogData {
  readonly catalog: CollectionCatalogView;
  readonly bans: BanListFile | null;
  readonly today: string;
  readonly phone: boolean;
  /** SPEC-003 quantity per card (the Owned group, SEARCH-034). */
  ownedQuantity(cardKey: string): number;
  /** Σ want over the card's entries: the "Want n" badge (0 = none). */
  wanted(cardKey: string): number;
  /** The card's Any entry want, or null when it has none. */
  anyWant(cardKey: string): number | null;
  /** 2,000 entries (WISH-015). */
  full(): boolean;
  add(card: { cardKey: string; defaultPrintingId: string }): Promise<'added' | 'max' | 'full' | 'unavailable'>;
}

export const ADD_SORTS: readonly SearchSort[] = [
  { value: 'name', label: 'Name' },
  { value: 'set', label: 'Set & number' },
];
const PAGE = 60;
export const WISHLIST_ADD_TITLE_ID = 'wishlist-add-title';

/**
 * Add cards (WISH-021, WISH-022; Brief H-708 §3.5): the SPEC-014 search in add mode over the whole catalog (tokens
 * included, Owned group offered), per card, full colour, each result with an Add button that adds 1 to the card's Any
 * entry. A dialog on desktop and tablet, the H-698 sheet (handle, title, Close) on phones. The page returns focus to
 * Add cards on close.
 */
@Component({
  selector: 'app-wishlist-add-dialog',
  imports: [CardSearchBar, CardArt, Icon, EmptyState, MatButton, MatIconButton],
  template: `
    <div class="head" [class.head--scrolled]="sheet.scrolled()" (pointerdown)="sheet.onPointerDown($event)">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="head-row">
        <h2 class="title" [id]="titleId">Add cards</h2>
        <div class="head-actions">
          <button matIconButton type="button" class="close-button" aria-label="Close" (click)="closeClicked()">
            <app-icon name="close" />
          </button>
        </div>
      </div>
    </div>
    <div class="sheet-body" (scroll)="sheet.onBodyScroll($event)">
      <app-card-search
        [text]="text()"
        (textChange)="text.set($event)"
        [filters]="filters()"
        (filtersChange)="filters.set($event)"
        [groups]="groups()"
        [sorts]="sorts"
        [sort]="sort()"
        (sortChange)="sort.set($event)"
        [phone]="data.phone"
        [countMatches]="countMatches()"
        [countText]="countText()"
        label="Search by name"
        countId="wish-add-count"
      />
      <p class="visually-hidden" role="status" aria-live="polite">{{ status() }}</p>
      @if (results().length === 0) {
        @if (filtering()) {
          <app-empty-state [heading]="noMatch">
            <button type="button" class="button button--outlined" (click)="filters.set(empty())">Clear all</button>
          </app-empty-state>
        } @else if (text().trim()) {
          <app-empty-state [heading]="'No cards match “' + text().trim() + '”.'">
            <button type="button" class="button" (click)="text.set('')">Clear search</button>
          </app-empty-state>
        }
      } @else {
        <ul class="results" aria-describedby="wish-add-count">
          @for (r of shown(); track r.cardKey) {
            <li class="result">
              <span class="art">
                <app-card-art [name]="r.name" state="full" [fill]="1" [imageUrl]="r.imageUrl" [landscape]="r.landscape" decorative />
                @if (r.wanted > 0) {
                  <span class="badge">Want {{ r.wanted }}</span>
                }
              </span>
              <span class="name">{{ r.name }}</span>
              <button
                matButton="outlined"
                type="button"
                class="add"
                [attr.aria-label]="'Add ' + r.name + ' to wishlist'"
                [attr.aria-disabled]="r.blocked ? 'true' : null"
                [attr.aria-describedby]="r.blocked ? 'wish-add-help-' + $index : null"
                (click)="add(r)"
              >
                <app-icon name="add" />Add
              </button>
              @if (r.blocked; as why) {
                <span class="help" [id]="'wish-add-help-' + $index">{{ why }}</span>
              }
            </li>
          }
        </ul>
        @if (shown().length < results().length) {
          <button type="button" class="button button--outlined more" (click)="limit.set(limit() + page)">Show more cards</button>
        }
      }
    </div>
  `,
  styleUrl: './wishlist-add-dialog.scss',
})
export class WishlistAddDialog {
  protected readonly data = inject<WishlistAddDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<WishlistAddDialog>>(MatDialogRef);
  protected readonly sheet = new CardSheet(this.ref, () => this.ref.close());
  protected readonly titleId = WISHLIST_ADD_TITLE_ID;
  protected readonly sorts = ADD_SORTS;
  protected readonly noMatch = NO_MATCH_FILTERS;
  protected readonly page = PAGE;

  protected readonly text = signal('');
  protected readonly filters = signal<CardFilters>(emptyFilters());
  protected readonly sort = signal('name');
  protected readonly limit = signal(PAGE);
  protected readonly status = signal('');
  /** Bumped after each Add so the badges and limits re-read the wishlist. */
  private readonly version = signal(0);

  private readonly input: CardSearchInput = {
    host: 'wishlist',
    items: catalogItems(this.data.catalog, 'wishlist'),
    sets: this.data.catalog.sets,
    ownedQuantity: (k) => this.data.ownedQuantity(k),
    banStatus: this.data.bans ? (k) => banStatus(this.data.bans!, k, 'standard', 'global', this.data.today).status : null,
  };
  protected readonly groups = computed(() => buildGroups(this.input));
  protected readonly filtering = computed(() => hasFilters(this.filters()));
  private readonly matched = computed(() => {
    const ids = new Set(matchItems(this.input, this.groups(), { ...this.filters(), text: this.text() }));
    const items = this.input.items.filter((it) => ids.has(it.id));
    const cat = this.data.catalog;
    const byName = (a: { card: { name: string } }, b: { card: { name: string } }) => a.card.name.localeCompare(b.card.name);
    if (this.sort() !== 'set') return items.sort(byName);
    const cmp = makePrintingComparator(cat.sets);
    return items.sort((a, b) => {
      const pa = cat.printings[a.card.defaultPrintingId];
      const pb = cat.printings[b.card.defaultPrintingId];
      return (pa && pb ? cmp(pa, pb) : pa ? -1 : pb ? 1 : 0) || byName(a, b);
    });
  });
  protected readonly results = computed(() => {
    this.version();
    const cat = this.data.catalog;
    const full = this.data.full();
    return this.matched().map(({ card }) => {
      const any = this.data.anyWant(card.cardKey);
      const blocked = any !== null && any >= WISH_MAX_WANT ? WISH_TEXT.atMax : any === null && full ? WISH_TEXT.full : null;
      return {
        cardKey: card.cardKey,
        defaultPrintingId: card.defaultPrintingId,
        name: card.name,
        imageUrl: cat.printings[card.defaultPrintingId]?.art.thumbnailUrl ?? null,
        landscape: card.category === 'battlefield',
        wanted: this.data.wanted(card.cardKey),
        blocked,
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

  protected empty(): CardFilters {
    return emptyFilters();
  }

  protected closeClicked(): void {
    if (!this.sheet.swallowClick()) this.sheet.dismiss();
  }

  /** WISH-021: adds 1, keeps the search open, announces "Added <card name>." (polite status, no toast). */
  protected async add(r: { cardKey: string; defaultPrintingId: string; name: string; blocked: string | null }): Promise<void> {
    if (r.blocked) return;
    const out = await this.data.add(r);
    this.version.update((v) => v + 1);
    const text =
      out === 'added' ? `Added ${r.name}.` : out === 'max' ? WISH_TEXT.atMax : out === 'full' ? WISH_TEXT.full : WISH_TEXT.addMissingUnreadable;
    // Cleared first, so a second Add of the same card is announced again.
    this.status.set('');
    setTimeout(() => this.status.set(text), 50);
  }
}
