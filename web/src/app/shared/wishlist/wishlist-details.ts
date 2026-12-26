import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatIsoDate } from '../../core/decks';
import { catalogId, printingOf } from '../../core/decks/printing-of';
import type { CollectionCatalogView } from '../../core/decks/types';
import type { WishlistEntryView } from '../../core/wishlist/types';
import { WISH_TEXT, printingLabelOf } from '../../core/wishlist/wishlist';
import { STAND_IN_PICTURE_TEXT } from '../cards/stand-in-text';
import { CardPrice } from '../prices/card-price';
import { WISH_MAX_WANT } from '../storage/wishlist-entries';
import type { Folder, UserDeck } from '../storage/records';
import { CardArt } from '../deck/card-art';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { StatusLabel } from '../status-label';
import { landscapeFor } from '../collection/collection-view';
import { CardFactsSection } from '../card-facts/card-facts-section';
import { KEYWORD_INDEX, KeywordList, keywordRowsFor } from '../collection/keyword-list';
import {
  WISH_PAGE_TEXT,
  entryName,
  neededRowText,
  ownLead,
  ownRows,
  printingChoice,
  printingOptions,
  wishBanLabel,
} from './wishlist-page-view';

/**
 * `app-wishlist-stepper` (WISH-040; Brief H-708 §4.1): − / n / +, 44 px targets. The section heading says Want, so the
 * value shows just the number (WISH-C3, H-1423); its text for screen readers stays "Want n". At 1 the − is Remove; at
 * 99 the + is `aria-disabled` with "Max 99." under it. The value is announced only when it changes.
 */
@Component({
  selector: 'app-wishlist-stepper',
  imports: [Icon],
  template: `
    <div class="row" role="group" [attr.aria-label]="'Want, ' + cardName()">
      @if (want() <= 1) {
        <button type="button" class="step" [attr.aria-label]="'Remove ' + cardName() + ' from wishlist'" (click)="remove.emit()">
          <app-icon name="delete" />
        </button>
      } @else {
        <button type="button" class="step" aria-label="Want one fewer" (click)="set.emit(want() - 1)">
          <app-icon name="remove" />
        </button>
      }
      <span class="value" [attr.aria-live]="announce() ? 'polite' : null"><span class="visually-hidden">Want </span>{{ want() }}</span>
      <button
        type="button"
        class="step"
        aria-label="Want one more"
        [attr.aria-disabled]="atMax() ? 'true' : null"
        [attr.aria-describedby]="atMax() ? 'wish-max-help' : null"
        (click)="!atMax() && set.emit(want() + 1)"
      >
        <app-icon name="add" />
      </button>
    </div>
    @if (atMax()) {
      <p id="wish-max-help" class="help">{{ maxText }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }
    .step {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      padding: 0;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
      font-size: 20px;
      cursor: pointer;
    }
    .step:hover:not([aria-disabled='true']) {
      background: var(--color-surface-raised);
    }
    .step[aria-disabled='true'] {
      color: var(--color-text-muted);
      cursor: not-allowed;
      opacity: 0.6;
    }
    .value {
      min-width: 3em;
      font-size: var(--font-size-md);
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      text-align: center;
    }
    .help {
      margin: var(--space-1) 0 0;
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
    }
  `,
})
export class WishlistStepper {
  readonly want = input.required<number>();
  readonly cardName = input.required<string>();
  /** False in the desktop sidebar, where the page's count line already speaks the changed total (H-757). */
  readonly announce = input(true);
  readonly set = output<number>();
  readonly remove = output<void>();
  protected readonly atMax = computed(() => this.want() >= WISH_MAX_WANT);
  protected readonly maxText = WISH_TEXT.atMax;
}

/**
 * `app-wishlist-details` (WISH-031, WISH-033; Brief H-708 §4): the one card-details content of the Wishlist, rendered
 * in the phone sheet, the tablet dialog and the desktop sidebar. In order: art with the ban label, (the name is the
 * container's title), Want, Printing, Needed for, You own, Card, Remove from wishlist.
 */
@Component({
  selector: 'app-wishlist-details',
  imports: [CardArt, Icon, MetaChip, RouterLink, StatusLabel, WishlistStepper, CardFactsSection, KeywordList, CardPrice],
  template: `
    @let v = view();
    <div class="art-block">
      <div class="art" [class.art--landscape]="landscape()">
        @if (v.cardName === null) {
          <div class="gone">{{ gone }}<span class="key">{{ v.entry.cardKey }}</span></div>
        } @else {
          <app-card-art [name]="name()" state="full" [fill]="1" [imageUrl]="artUrl()" [landscape]="landscape()" animateChange />
        }
      </div>
      @if (v.standInPicture) {
        <!-- WISH-086 / CARD-086 (b): directly under the art, above the ban label; it follows the Printing select. -->
        <p class="muted stand-in-note">{{ standInPictureText }}</p>
      }
      @if (ban(); as b) {
        <app-status-label class="ban" [variant]="b.variant" [text]="b.text" />
      }
    </div>

    @if (v.cardName !== null) {
      <!-- WISH-033 (i) / PRICE-060 (H-1513, Brief H-1511 §2): the entry's printing's link chip (an Any entry: its default
           printing), on its own line under the name; a Printing change or a step updates it. -->
      <app-card-price class="price" [cardName]="name()" [printingLabel]="v.printingLabel" [printingId]="priceId()" />
      <section class="section">
        <h3 [id]="ids + '-want'">Want</h3>
        <app-wishlist-stepper [want]="v.entry.want" [cardName]="name()" [announce]="announceWant()" (set)="want.emit($event)" (remove)="remove.emit()" />
      </section>

      <section class="section">
        <h3><label [for]="ids + '-printing'">Printing</label></h3>
        <select
          class="select"
          [id]="ids + '-printing'"
          [value]="chosen()"
          (change)="printing.emit($any($event.target).value)"
        >
          @for (o of options(); track o.value) {
            <option [value]="o.value" [selected]="o.value === chosen()">{{ o.label }}</option>
          }
        </select>
        <!-- W4 (H-1423): no "Any printing counts." hint; the select already says "Any printing". -->
        @if (!v.entry.anyPrinting && printingMissing()) {
          <p class="help">{{ v.printingLabel }}</p>
        }
      </section>

      <!-- W6 (H-1423): the Needed for section is hidden when no deck needs the card. -->
      @if (v.neededFor.length > 0) {
        <section class="section">
          <h3>Needed for</h3>
          <ul class="rows">
            @for (d of v.neededFor; track d.deckId) {
              <li>
                <a class="row-link" [routerLink]="['/decks', d.deckId]" [attr.aria-label]="neededText(d.deckName, d.needs)" (click)="navigated.emit()">
                  <span class="row-name">{{ d.deckName }}</span>
                  <span class="row-end"><span>needs {{ d.needs }}</span><app-icon name="chevron_right" class="chev" /></span>
                </a>
              </li>
            }
          </ul>
        </section>
      }

      <section class="section">
        <!-- WISH-033 (f); H-1056 (12): the lead ("You own 6") is the section heading, so "You own" is not said twice. -->
        <h3 class="own-lead chip-row">{{ lead().text }}@if (lead().chip; as c) {<app-meta-chip [text]="c" />}</h3>
        @if (rows().length > 0) {
          <ul class="rows">
            @for (r of rows(); track r.key) {
              <li class="own-row"><span class="row-name">{{ r.name }}</span><span class="row-end">{{ r.count }}</span></li>
            }
          </ul>
        }
      </section>

      @if (card(); as c) {
        <!-- WISH-033 (g) / SPEC-005 OWN-014a: the one Card facts block every card dialog shows. -->
        <app-card-facts class="section" [card]="c" />
        <!-- WISH-033 (g) "keywords per SPEC-011" / KW-057: the same Keywords rows as the Collection dialog, after the
             rules text; hidden when the card has none (KW-053). -->
        @if (keywordRows().length > 0) {
          <section class="section">
            <h3>Keywords</h3>
            <app-keyword-list [rows]="keywordRows()" [asOf]="keywordIndex().asOf" [domains]="c.domains" />
          </section>
        }
      }
    }

    <div class="section remove-section">
      <button type="button" class="remove" (click)="remove.emit()"><app-icon name="delete" />{{ removeText }}</button>
    </div>
  `,
  styles: `
    :host {
      display: block;
      color: var(--color-text);
    }
    .art-block {
      display: grid;
      justify-items: center;
      gap: var(--space-2);
    }
    .art {
      width: var(--wish-art-width, min(100%, 15rem));
    }
    .stand-in-note {
      margin: 0;
      font-size: var(--font-size-sm);
      text-align: center;
    }
    .art--landscape {
      width: var(--wish-art-width-landscape, min(100%, 20rem));
    }
    .gone {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--space-1);
      aspect-ratio: 63 / 88;
      padding: var(--space-3);
      border-radius: var(--radius-md);
      background: var(--color-art-placeholder);
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
      text-align: center;
      overflow-wrap: anywhere;
    }
    .section {
      margin-top: var(--space-4);
      padding-top: var(--space-4);
      border-top: 1px solid var(--color-border);
      /* WISH-033 (g): the shared Card block takes this sheet's heading size. */
      --card-facts-heading-size: var(--font-size-sm);
      --card-facts-heading-gap: var(--space-2);
    }
    h3 {
      margin: 0 0 var(--space-2);
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
      font-weight: 600;
    }
    h3 label {
      cursor: inherit;
    }
    p {
      margin: 0 0 var(--space-1);
    }
    .muted,
    .help {
      color: var(--color-text-muted);
    }
    .help {
      margin-top: var(--space-1);
      font-size: var(--font-size-xs);
    }
    .select {
      width: 100%;
      min-height: 44px;
      padding: 0 var(--space-3);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
      font: inherit;
    }
    .rows {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .rows li + li {
      border-top: 1px solid var(--color-border);
    }
    .row-link,
    .own-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 var(--space-2);
      min-height: 44px;
      padding-block: var(--space-1);
    }
    .row-link {
      color: var(--color-accent-text);
      text-decoration: none;
    }
    .row-link:hover .row-name {
      text-decoration: underline;
    }
    /* H-2158: a long name shows in full; where it would get narrower than 8em the count goes under it, at the right. */
    .row-name {
      flex: 1 1 8em;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .row-end {
      display: flex;
      flex: none;
      align-items: center;
      gap: var(--space-2);
      margin-left: auto;
      color: var(--color-text-muted);
      font-variant-numeric: tabular-nums;
    }
    .chev {
      color: var(--color-accent-text);
      font-size: 20px;
    }
    h3.own-lead {
      color: var(--color-text);
      font-size: var(--font-size-md);
      font-weight: 600;
    }
    .remove {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      min-height: 44px;
      padding: 0 var(--space-2);
      margin-left: calc(-1 * var(--space-2));
      border: 0;
      border-radius: var(--radius-md);
      background: none;
      color: var(--color-danger);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    .remove app-icon {
      font-size: 20px;
    }
    .remove:hover {
      background: var(--color-surface-raised);
    }
  `,
})
export class WishlistDetails {
  readonly view = input.required<WishlistEntryView>();
  readonly catalog = input.required<CollectionCatalogView>();
  readonly folders = input<readonly Folder[]>([]);
  readonly decks = input<readonly UserDeck[]>([]);
  /** A unique prefix for the ids inside (two containers can exist at once in tests). */
  readonly ids = input('wish');
  /** Whether the Want value is its own live region (true in the dialog and sheet; false beside the page's count line). */
  readonly announceWant = input(true);
  readonly want = output<number>();
  readonly printing = output<string>();
  readonly remove = output<void>();
  /** A "Needed for" link left the page. */
  readonly navigated = output<void>();

  protected readonly gone = WISH_PAGE_TEXT.gone;
  protected readonly standInPictureText = STAND_IN_PICTURE_TEXT;
  protected readonly removeText = WISH_PAGE_TEXT.remove;

  protected readonly name = computed(() => entryName(this.view()));
  protected readonly card = computed(() => this.catalog().cards[this.view().entry.cardKey] ?? null);
  protected readonly landscape = computed(() => landscapeFor(this.card()?.category));
  /** SPEC-011 KW-057: keyword rows of the card (tier 1 or tier 2 reminder text). */
  protected readonly keywordIndex = inject(KEYWORD_INDEX);
  protected readonly keywordRows = keywordRowsFor(this.keywordIndex, () => this.card());
  protected readonly ban = computed(() => wishBanLabel(this.view(), (iso) => formatIsoDate(iso).replace(/, \d{4}$/, '')));
  protected readonly lead = computed(() => ownLead(this.view()));
  protected readonly neededText = neededRowText;
  protected readonly rows = computed(() => ownRows(this.view().places, this.folders(), this.decks()));
  /** SPEC-001 CARD-088, CARD-087 (d): the printing the entry's stored id reads as. */
  private readonly printingShown = computed(() => printingOf(this.catalog(), this.view().entry.cardKey, this.view().entry.printingId));
  protected readonly priceId = computed(() => catalogId(this.catalog(), this.view().entry.cardKey, this.view().entry.printingId));
  protected readonly printingMissing = computed(() => !this.printingShown());
  /** WISH-012 (H-1774): the select's value, the entry's own printing also when it is no longer offered. */
  protected readonly chosen = computed(() => printingChoice(this.view(), this.catalog()));
  protected readonly options = computed(() => {
    const cat = this.catalog();
    return printingOptions(this.view(), cat, (id) => printingLabelOf(cat, id) ?? id);
  });

  /** Thumbnail first, the full image once loaded (no layout shift). */
  private readonly loadedFull = signal<string | null>(null);
  private readonly urls = computed(() => {
    const cat = this.catalog();
    const p = this.printingShown() ?? (this.card() ? cat.printings[this.card()!.defaultPrintingId] : undefined);
    return { thumb: p?.art.thumbnailUrl ?? null, full: p?.art.fullUrl ?? null };
  });
  protected readonly artUrl = computed(() => {
    const u = this.urls();
    return u.full && this.loadedFull() === u.full ? u.full : (u.thumb ?? u.full);
  });

  constructor() {
    effect(() => {
      const full = this.urls().full;
      if (full && full !== this.urls().thumb && typeof Image !== 'undefined') {
        const img = new Image();
        img.onload = () => this.loadedFull.set(full);
        img.src = full;
      }
    });
  }
}
