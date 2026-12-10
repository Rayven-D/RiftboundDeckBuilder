import { Component, ElementRef, OnDestroy, computed, inject, signal } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { BanListFile, CollectionCatalogView } from '../../core/decks/types';
import { banStatus } from '../../core/decks';
import { WISH_TEXT } from '../../core/wishlist/wishlist';
import { WISH_MAX_WANT } from '../storage/wishlist-entries';
import { CardSheet } from '../card-sheet/card-sheet';
import { CardArt } from '../deck/card-art';
import { CountBadge } from '../collection/count-badge';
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
  /** Σ want over the card's entries: the ×N count (WISH-024; 0 = none). */
  wanted(cardKey: string): number;
  /** The card's Any entry want, or null when it has none. */
  anyWant(cardKey: string): number | null;
  /** 2,000 entries (WISH-015). */
  full(): boolean;
  add(card: { cardKey: string; defaultPrintingId: string }): Promise<'added' | 'max' | 'full' | 'unavailable'>;
  /** WISH-028 "Remove 1": lowers one entry of the card by 1 (the Any entry first). */
  remove(cardKey: string): Promise<'lowered' | 'removed' | 'none' | 'unavailable'>;
}

/** WISH-027: the polite status after a tap. */
export const wishAddStatus = (name: string, n: number): string =>
  n > 0 ? `${name}: ${n.toLocaleString('en-US')} on your wishlist.` : `${name} removed from your wishlist.`;

/** Note H-977 §4: rapid taps speak only the latest count. */
const STATUS_COALESCE_MS = 300;

export const ADD_SORTS: readonly SearchSort[] = [
  { value: 'name', label: 'Name' },
  { value: 'set', label: 'Set & number' },
];
const PAGE = 60;
export const WISHLIST_ADD_TITLE_ID = 'wishlist-add-title';

/**
 * Add cards (WISH-021…028; Brief H-708 §3.5; Note H-977): the SPEC-014 search in add mode over the whole catalog (tokens
 * included, Owned group offered), per card, full colour. No button under a result: a full-card overlay reads "Add 1"
 * while none of the card is on the wishlist and splits into "Add 1" (top) / "Remove 1" (bottom) from one on; the ×N
 * count (`app-count-badge`, from ×1) sits middle right. Desktop (hover): the overlay shows on hover and focus. Touch
 * (WISH-025 v0.2.4, RJ: "On the phone, it only shows the overlay when that card is in focus (the user taps the card).
 * It goes away once focus is lost"): hidden until a card is tapped; that first tap only reveals it; a tap on another
 * card moves it, a tap outside the cards or focus leaving the card hides it (*default, proposed*). Keyboard focus
 * still reveals it (`:focus-within`). Every tap saves at once (RJ "Save on every tap"). A dialog on
 * desktop and tablet, the H-698 sheet (handle, title, Close) on phones. The page returns focus to Add cards on close.
 */
@Component({
  selector: 'app-wishlist-add-dialog',
  imports: [CardSearchBar, CardArt, CountBadge, Icon, EmptyState, MatIconButton],
  host: { '(click)': 'tapped($event)', '(focusout)': 'focusLeft($event)' },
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
        countId="wish-add-count"
      />
      <p class="visually-hidden tap-status" role="status" aria-live="polite">{{ status() }}</p>
      @if (unreadable()) {
        <p class="unreadable" id="wish-add-unreadable">{{ unreadableText }}</p>
      }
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
            <li class="result" [class.result--split]="r.wanted > 0" [class.result--revealed]="revealed() === r.cardKey" [attr.data-card]="r.cardKey">
              <span class="face">
                <app-card-art [name]="r.name" state="full" [fill]="1" [imageUrl]="r.imageUrl" [landscape]="r.landscape" decorative />
                <span class="overlay">
                  <button
                    type="button"
                    class="half half--add"
                    [attr.data-add]="r.cardKey"
                    [attr.aria-label]="'Add 1 ' + r.name + ' to wishlist'"
                    [attr.aria-disabled]="r.blocked ? 'true' : null"
                    [attr.aria-describedby]="unreadable() ? 'wish-add-unreadable' : r.blocked ? 'wish-add-help-' + $index : null"
                    (click)="add(r)"
                  >
                    <span class="label"><app-icon [name]="r.blocked ? 'info' : 'add'" />Add 1</span>
                  </button>
                  @if (r.wanted > 0) {
                    <button
                      type="button"
                      class="half half--remove"
                      [attr.aria-label]="'Remove 1 ' + r.name + ' from wishlist'"
                      [attr.aria-disabled]="unreadable() ? 'true' : null"
                      (click)="remove(r, $event)"
                    >
                      <span class="label"><app-icon name="remove" />Remove 1</span>
                    </button>
                  }
                </span>
                <span class="badge-slot"><app-count-badge [count]="r.wanted" [from]="1" [middle]="true" /></span>
              </span>
              <span class="name">{{ r.name }}</span>
              @if (!unreadable() && r.blocked; as why) {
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
export class WishlistAddDialog implements OnDestroy {
  protected readonly data = inject<WishlistAddDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<WishlistAddDialog>>(MatDialogRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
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
  /** WISH-025 v0.2.4: the card whose overlay a tap revealed (touch only; CSS reads it under `(hover: none)`). */
  protected readonly revealed = signal<string | null>(null);
  /** Note H-977 §6: the wishlist turned unreadable while the dialog is open; both halves are disabled. */
  protected readonly unreadable = signal(false);
  protected readonly unreadableText = WISH_TEXT.addMissingUnreadable;
  private statusTimer: ReturnType<typeof setTimeout> | undefined;
  /** Bumped after each tap so the badges and limits re-read the wishlist. */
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
      const blocked = this.unreadable()
        ? WISH_TEXT.addMissingUnreadable
        : any !== null && any >= WISH_MAX_WANT
          ? WISH_TEXT.atMax
          : any === null && full
            ? WISH_TEXT.full
            : null;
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

  ngOnDestroy(): void {
    clearTimeout(this.statusTimer);
  }

  /**
   * WISH-025 v0.2.4 (touch): a tap on a card reveals its overlay (the hidden overlay takes no tap, so the first tap lands
   * on the card and adds nothing); a tap on another card moves it; a tap anywhere else in the dialog hides it. A scroll
   * is no click, so scrolling over the cards reveals nothing. Desktop never reads `revealed` (hover / focus rule).
   */
  protected tapped(e: MouseEvent): void {
    const card = (e.target as Element | null)?.closest<HTMLElement>('li.result');
    this.revealed.set(card?.dataset['card'] ?? null);
  }

  /** WISH-025 v0.2.4: focus moving off the revealed card (to another element) hides its overlay. */
  protected focusLeft(e: FocusEvent): void {
    const to = e.relatedTarget as Element | null;
    const key = this.revealed();
    if (!to || key === null) return;
    if (to.closest<HTMLElement>('li.result')?.dataset['card'] !== key) this.revealed.set(null);
  }

  /** WISH-023 / WISH-026 / WISH-028: "Add 1" saves at once and keeps the search open; a limit is announced instead. */
  protected async add(r: Result): Promise<void> {
    if (r.blocked) {
      if (!this.unreadable()) this.announce(r.blocked);
      return;
    }
    const out = await this.data.add(r);
    if (out === 'unavailable') this.unreadable.set(true);
    this.version.update((v) => v + 1);
    this.announce(
      out === 'added' ? wishAddStatus(r.name, this.data.wanted(r.cardKey)) : out === 'max' ? WISH_TEXT.atMax : out === 'full' ? WISH_TEXT.full : WISH_TEXT.addMissingUnreadable,
    );
  }

  /** WISH-028 "Remove 1": lowers by 1; at 1 the card leaves and focus moves to its "Add 1" (Note H-977 §3). */
  protected async remove(r: Result, event: Event): Promise<void> {
    if (this.unreadable()) return;
    const hadFocus = document.activeElement === event.currentTarget;
    const out = await this.data.remove(r.cardKey);
    if (out === 'unavailable') {
      this.unreadable.set(true);
      this.version.update((v) => v + 1);
      this.announce(WISH_TEXT.addMissingUnreadable);
      return;
    }
    const n = this.data.wanted(r.cardKey);
    // Move focus before the split closes, so it never falls to the dialog or the body.
    if (n === 0 && hadFocus) this.host.nativeElement.querySelector<HTMLElement>(`[data-add="${CSS.escape(r.cardKey)}"]`)?.focus();
    this.version.update((v) => v + 1);
    this.announce(wishAddStatus(r.name, n));
  }

  /** WISH-027: cleared first (two equal taps are announced twice); rapid taps speak only the latest. */
  private announce(text: string): void {
    this.status.set('');
    clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(() => this.status.set(text), STATUS_COALESCE_MS);
  }
}

interface Result {
  cardKey: string;
  defaultPrintingId: string;
  name: string;
  blocked: string | null;
}
