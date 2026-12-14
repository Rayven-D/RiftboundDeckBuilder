import { type NamedCard, displayName } from '../../core/cards/display-names';
import { Component, ElementRef, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { BanListFile, CollectionCatalogView } from '../../core/decks/types';
import { banStatus } from '../../core/decks';
import { WISH_TEXT } from '../../core/wishlist/wishlist';
import { WISH_MAX_WANT } from '../storage/wishlist-entries';
import { CardSheet } from '../card-sheet/card-sheet';
import { TapReveal } from './tap-reveal';
import { ADD_CARDS_SORTS, AddCardsBody, AddCardsResultDef } from '../add-cards/add-cards-body';
import { AddCardsShell } from '../add-cards/add-cards-shell';
import { AddCardsTile } from '../add-cards/add-cards-tile';
import { CardFilters, CardSearchInput, buildGroups, cardCountLine, catalogItems, emptyFilters, hasFilters, matchItems } from '../search/card-search';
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
  n > 0 ? `${name}: ${n.toLocaleString('en-US')}.` : `${name} removed from your wishlist.`;

const NO_MATCHES = 'No matches.';

/** Note H-977 §4: rapid taps speak only the latest count. */
const STATUS_COALESCE_MS = 300;

/** The Add cards sorts (SEARCH-066 host table; the shared element's). */
export const ADD_SORTS = ADD_CARDS_SORTS;
/** H-1056 (10): the Name sort is natural, as the wishlist page's ("Recruit 13" before "Recruit 1013"). */
const nameCollator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
export const WISHLIST_ADD_TITLE_ID = 'wishlist-add-title';

/**
 * Add cards (WISH-021…028; Brief H-708 §3.5; Note H-977): the SPEC-014 search in add mode over the whole catalog (tokens
 * included, Owned group offered), per card, full colour. No button under a result: a full-card overlay reads "Add 1"
 * while none of the card is on the wishlist and splits into "Add 1" (top) / "Remove 1" (bottom) from one on; the ×N
 * count (`app-count-badge`, from ×1) sits middle right. Desktop (hover): the overlay shows on hover and focus. Touch
 * (WISH-025 v0.2.4, RJ: "On the phone, it only shows the overlay when that card is in focus (the user taps the card).
 * It goes away once focus is lost"): hidden until a card is tapped; that first tap only reveals it; a tap on another
 * card moves it, a tap outside the cards or focus leaving the card hides it (*default, proposed*). Keyboard focus
 * still reveals it (`:focus-within`). Every tap saves at once (RJ "Save on every tap"). The shell, body and tile are the
 * shared Add cards element (SPEC-014 SEARCH-066 to SEARCH-069, H-1191): a dialog on
 * desktop and tablet, the H-698 sheet (handle, title, Close) on phones. The page returns focus to Add cards on close.
 */
@Component({
  selector: 'app-wishlist-add-dialog',
  imports: [AddCardsShell, AddCardsBody, AddCardsResultDef, AddCardsTile],
  host: { '(click)': 'reveal.tapped($event)', '(focusout)': 'reveal.focusLeft($event)' },
  template: `
    <app-add-cards-shell heading="Add cards" [headingId]="titleId" [sheet]="sheet">
      <app-add-cards-body
        [(text)]="text"
        [(filters)]="filters"
        [(sort)]="sort"
        [groups]="groups()"
        [phone]="data.phone"
        [countMatches]="countMatches()"
        [countText]="countText()"
        countId="wish-add-count"
        [results]="results()"
        [trackKey]="key"
      >
        <p addCardsStatus class="visually-hidden tap-status" role="status" aria-live="polite">{{ status() }}</p>
        @if (unreadable()) {
          <p addCardsNotice class="unreadable" id="wish-add-unreadable">{{ unreadableText }}</p>
        }
        <ng-template appAddCardsResult let-r let-i="index">
          <li class="result" [class.result--split]="r.wanted > 0" [class.result--revealed]="reveal.revealed() === r.cardKey" [attr.data-card]="r.cardKey">
            <app-add-cards-tile
              [name]="r.name"
              [imageUrl]="r.imageUrl"
              [landscape]="r.landscape"
              [count]="r.wanted"
              [addLabel]="'Add 1 ' + r.name + ' to wishlist'"
              [removeLabel]="'Remove 1 ' + r.name + ' from wishlist'"
              [addKey]="r.cardKey"
              [addDisabled]="!!r.blocked"
              [removeDisabled]="unreadable()"
              [addDescribedBy]="unreadable() ? 'wish-add-unreadable' : r.blocked ? 'wish-add-help-' + i : null"
              [help]="unreadable() ? null : r.blocked"
              [helpId]="'wish-add-help-' + i"
              [revealed]="reveal.revealed() === r.cardKey"
              (add)="add(r)"
              (remove)="remove(r, $event)"
            />
          </li>
        </ng-template>
      </app-add-cards-body>
    </app-add-cards-shell>
  `,
  styles: `
    /* Wishlist finding 3 (H-1423): while a split tile's half has the keyboard ring, the overlay rises above the ×N badge,
       so the 3 px ring is never covered (the badge stays visible under the scrim). Scoped to this dialog; the shared
       tile (shared/add-cards) is not this item's file. */
    :host ::ng-deep .add-cards-tile--split .face:has(.half:focus-visible) .overlay {
      z-index: 3;
    }
    /* Note H-977 §6: the notice's words; its place is the shared body's notice slot (SEARCH-068 (b)). */
    .unreadable {
      margin: 0;
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
    }
  `,
})
export class WishlistAddDialog implements OnDestroy {
  protected readonly data = inject<WishlistAddDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<WishlistAddDialog>>(MatDialogRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly sheet = new CardSheet(this.ref, () => this.ref.close());
  protected readonly titleId = WISHLIST_ADD_TITLE_ID;
  protected readonly key = (r: Result) => r.cardKey;

  protected readonly text = signal('');
  protected readonly filters = signal<CardFilters>(emptyFilters());
  protected readonly sort = signal('name');
  protected readonly status = signal('');
  /** WISH-025 v0.2.4: the card whose overlay a tap revealed (touch only; CSS reads it under `(hover: none)`). */
  protected readonly reveal = new TapReveal('card');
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
    const byName = (a: { card: NamedCard }, b: { card: NamedCard }) => nameCollator.compare(displayName(a.card), displayName(b.card));
    if (this.sort() !== 'set') return items.sort(byName);
    const cmp = makePrintingComparator(cat.sets);
    return items.sort((a, b) => {
      const pa = cat.printings[a.card.defaultPrintingId];
      const pb = cat.printings[b.card.defaultPrintingId];
      return (pa && pb ? cmp(pa, pb) : pa ? -1 : pb ? 1 : 0) || byName(a, b);
    });
  });
  protected readonly results = computed<Result[]>(() => {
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
        name: displayName(card),
        imageUrl: cat.printings[card.defaultPrintingId]?.art.thumbnailUrl ?? null,
        landscape: card.category === 'battlefield',
        wanted: this.data.wanted(card.cardKey),
        blocked,
      };
    });
  });
  /** WISH-C2 (H-1423): no count line at 0 ("Showing 0 of …" repeated the no-match message). */
  protected readonly countText = computed(() =>
    this.results().length === 0
      ? null
      : cardCountLine(this.results().length, this.input.items.length, this.filtering() || this.text().trim() !== ''),
  );
  protected readonly countMatches = computed(() => {
    const t = this.text();
    return (f: CardFilters) => matchItems(this.input, this.groups(), { ...f, text: t }).length;
  });

  constructor() {
    // WISH-C2: with the count line gone at 0, the polite status says "No matches." so a screen reader still hears it.
    effect(() => {
      if (this.results().length === 0) this.announce(NO_MATCHES);
    });
    this.ref.disableClose = true;
    this.ref.backdropClick().subscribe(() => this.sheet.dismiss());
    this.ref.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.sheet.dismiss();
      }
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.statusTimer);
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
  readonly cardKey: string;
  readonly defaultPrintingId: string;
  readonly name: string;
  readonly imageUrl: string | null;
  readonly landscape: boolean;
  readonly wanted: number;
  readonly blocked: string | null;
}
