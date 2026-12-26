import { Component, Injector, computed, effect, inject, input, output, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import type { PlaceRef } from '../../core/copies/types';
import type { DeckCardCopiesView } from './copies-view';
import type { CardUse, OwnershipCard } from '../../core/decks';
import { CardArt } from '../deck/card-art';
import { CardFactsSection } from '../card-facts/card-facts-section';
import { NgTemplateOutlet } from '@angular/common';
import { CardPrice } from '../prices/card-price';
import { Icon } from '../icon';
import { StatusLabel, StatusVariant } from '../status-label';
import type { NameLockContext } from './name-lock-action';
import {
  DETAIL_TEXT,
  ZONE_LABEL,
  allocationLines,
  banText,
  breakdownLines,
  labelParts,
  notAvailableView,
  otherUseParts,
  otherUseText,
  printingRowLabel,
  printingRowTags,
  printingRowText,
} from './detail-view';
import { MetaChip } from '../meta-chip';
import { KEYWORD_INDEX, KeywordList } from '../collection/keyword-list';
import { cardKeywords } from '../../core/cards/keywords';
import { tileOwnership } from '../deck/ownership';

/**
 * The card content of SPEC-005 OWN-112, shown in the Card tab of the desktop panel (OWN-111) and in the card dialog
 * below 64rem (OWN-113), in this order: (a) art with its fill, (b) ban label, (c) zone and count label with the
 * per-zone allocation, (d) This deck (SHARE-043 word for word), (e) Your printings (OWN-041, rows link to Collection,
 * OWN-044), (f) Other decks using this card (each a link to that deck), (g) Card facts (OWN-014a, OWN-060). It never
 * shows the completion percentage (OWN-101 (d)). H-665: under "This deck", the per-name "Lock these copies" /
 * "Unlock these copies" control (SHARE-094 (a), `app-name-lock-action`), the only place it appears.
 */
@Component({
  selector: 'app-deck-card-content',
  imports: [CardArt, StatusLabel, Icon, MetaChip, RouterLink, MatButton, CardFactsSection, KeywordList, CardPrice, NgTemplateOutlet],
  template: `
    @let c = card();
    <ng-template #priceTpl>
      @if (pricePrinting(); as pid) {
        <!-- SPEC-021 PRICE-060 / OWN-172 (a) / FRND-071 (g) (H-1513): the link chip of the printing the art shows (the
             default printing, OWN-016); decks ignore marks (PRICE-033). -->
        <app-card-price [cardName]="c.name" [printingLabel]="pid" [printingId]="pid" />
      }
    </ng-template>
    @if (headingLevel() === 2) {
      <h2 class="title" [id]="titleId()">{{ c.name }}</h2>
    }
    <div class="body" [class.body--wide]="wide()">
      <div class="art-col">
        <!-- OWN-171 / OWN-112 (a) (v0.45): the details art is always full colour; the tile behind keeps its fill. -->
        <div class="art-frame">
          <app-card-art [name]="c.name" state="full" [fill]="1" [imageUrl]="artUrl()" [landscape]="landscape()" animateChange />
        </div>
        @if (ban(); as b) {
          <app-status-label class="ban" [variant]="b.variant" [text]="b.text" />
        }
        @if (c.flags.includes('preview')) {
          <span class="flag">Preview</span>
        }
      </div>
      <div class="info">
        @if (unknown()) {
          <p class="lead">{{ text.unknownCard }}</p>
        } @else {
          @if (friend()) {
            <!-- FRND-071 (c): a friend's deck shows the zone and the friend's held copies as the tile does, nothing of the
                 viewer's own data and no data-changing control. -->
            <div class="section">
              <p class="lead chip-row">{{ zoneLabel() }}<app-meta-chip [text]="friendCount()" /></p>
              @for (line of splitLines(); track $index) {
                <p class="muted">{{ line }}</p>
              }
              <ng-container [ngTemplateOutlet]="priceTpl" />
            </div>
          } @else if (!ownershipAvailable()) {
            <p class="lead lead--plain">{{ zoneLabel() }}</p>
            <ng-container [ngTemplateOutlet]="priceTpl" />
            <p class="muted">{{ text.ownershipUnavailable }}</p>
          } @else {
            <div class="section">
              <!-- OWN-033 / OWN-042 v0.42 (H-1212): "<zone>" [count chip]; a split card's lines one per line, muted. -->
              <p class="lead chip-row">{{ zoneLabel() }}<app-meta-chip [text]="parts().count" /></p>
              @for (line of splitLines(); track $index) {
                <p class="muted">{{ line }}</p>
              }
              <ng-container [ngTemplateOutlet]="priceTpl" />
            </div>
            <section class="section" data-test="this-deck">
              <h3>This deck</h3>
              @if (copies(); as cv) {
                <!-- OWN-142 / COPY-079 (H-722): held copies, then the shortfall lines with Fill / Move here. -->
                <ul class="plain lines">
                  @for (line of cv.keyLines; track $index) {
                    <li>{{ line }}</li>
                  }
                  @if (cv.excludedHeldLine) {
                    <li class="muted">{{ cv.excludedHeldLine }}</li>
                  }
                </ul>
                @if (cv.shortfall.length > 0) {
                  <ul class="plain lines shortfall" data-test="shortfall">
                    @for (line of cv.shortfall; track $index) {
                      <li>
                        <span>{{ line.text }}</span>
                        @if (line.fill) {
                          <button matButton type="button" class="act" (click)="fill.emit()">{{ text.fillFree }}</button>
                        }
                        @if (line.move; as from) {
                          <button
                            matButton
                            type="button"
                            class="act"
                            [attr.aria-label]="text.moveHere + ' from ' + line.placeName"
                            (click)="moveHere.emit(from)"
                          >
                            {{ text.moveHere }}
                          </button>
                        }
                      </li>
                    }
                  </ul>
                }
              } @else {
                <ul class="plain lines">
                  @for (line of breakdown(); track $index) {
                    <li>{{ line }}</li>
                  }
                </ul>
              }
              <!-- SPEC-015 COPY-050 / OWN-144: per-name locks are withdrawn; the deck lock is the only lock (H-721). -->
            </section>
            <section class="section">
              <h3>Your printings</h3>
              @if (c.printingsOwned.length === 0) {
                <p class="muted">{{ text.notOwned }}</p>
              } @else {
                <ul class="plain links">
                  @for (row of c.printingsOwned; track $index) {
                    <li>
                      <a
                        routerLink="/collection"
                        [queryParams]="{ q: c.name }"
                        [attr.aria-label]="rowLabel(row)"
                        (click)="navigated.emit()"
                        ><span class="link-text">{{ rowText(row) }}@for (t of rowTags(row); track $index) {<app-meta-chip [text]="t" />}</span><app-icon name="chevron_right" class="chev" aria-hidden="true"
                      /></a>
                    </li>
                  }
                </ul>
              }
              @if (c.excludedPrintings.length > 0) {
                <p class="group chip-row">Owned<app-meta-chip text="Excluded from decks" /></p>
                <ul class="plain links links--excluded">
                  @for (row of c.excludedPrintings; track $index) {
                    <li>
                      <a
                        routerLink="/collection"
                        [queryParams]="{ q: c.name }"
                        [attr.aria-label]="rowLabel(row)"
                        (click)="navigated.emit()"
                        ><span class="link-text">{{ rowText(row) }}@for (t of rowTags(row); track $index) {<app-meta-chip [text]="t" />}</span><app-icon name="chevron_right" class="chev" aria-hidden="true"
                      /></a>
                    </li>
                  }
                </ul>
              }
            </section>
            @if (notAvailable(); as na) {
              <section class="section" data-test="not-available">
                @if (na.heading) {
                  <h3>{{ na.heading }}</h3>
                }
                @if (na.rows.length > 0) {
                  <ul class="plain links">
                    @for (row of na.rows; track $index) {
                      <li>
                        <!-- OWN-126 v0.42 (H-1212, B3): the name left, the attribute muted at the right ("Holds 2"); a
                             folder adds "Not used for decks" on a muted second line. Spoken "<deck name>, holds <h>":
                             the visible attribute is aria-hidden and a zero-size .sr-zero span right after the name, in
                             the same inline span (not a flex item of its own), carries the spoken text, so Chrome adds
                             no space before its comma (H-1219). -->
                        @if (row.deckId) {
                          <a class="attr-row" [routerLink]="['/decks', row.deckId]" (click)="navigated.emit()"
                            ><span class="link-text"
                              >@if (row.locked) {
                                <app-icon name="lock" class="lock" aria-label="Locked" />
                              }<span>{{ row.name }}<span class="visually-hidden sr-zero">, {{ row.attr.toLowerCase() }}</span></span></span
                            ><span class="row-attr" aria-hidden="true">{{ row.attr }}</span
                            ><app-icon name="chevron_right" class="chev" aria-hidden="true"
                          /></a>
                        } @else {
                          <span class="attr-row"
                            ><span class="link-text stack"
                              ><span>{{ row.name }}<span class="visually-hidden sr-zero">, {{ row.attr }}@if (row.note) {, {{ row.note }}}</span></span
                              >@if (row.note) {<span class="muted note" aria-hidden="true">{{ row.note }}</span>}</span
                            ><span class="row-attr" aria-hidden="true">{{ row.attr }}</span></span
                          >
                        }
                      </li>
                    }
                  </ul>
                }
                @if (na.excluded) {
                  <p class="muted">{{ na.excluded }}</p>
                }
              </section>
            }
            @if (!copies() && c.otherUses.length > 0) {
            <!-- H-1422 (Copy Review K5): no empty section when no other deck uses the card. -->
            <section class="section">
              <h3>Other decks using this card</h3>
              <ul class="plain links">
                @for (use of c.otherUses; track use.deckId) {
                  <li>
                    <!-- SHARE-043 v0.42 (H-1212, B3 + B2): the deck name, then "Needs 2" muted and a status chip. -->
                    @let u = useParts(use);
                    <a [routerLink]="['/decks', use.deckId]" (click)="navigated.emit()"
                      ><span class="link-text stack"
                        ><span>{{ u.name }}<span class="visually-hidden sr-zero">{{ spoken(use) }}</span></span
                        ><span class="use-line" aria-hidden="true"
                          ><span class="muted">{{ u.need }}</span
                          ><app-meta-chip [text]="u.status" [lead]="false" [icon]="use.locked ? 'lock' : null" /></span></span
                      ><app-icon name="chevron_right" class="chev" aria-hidden="true"
                    /></a>
                  </li>
                }
              </ul>
            </section>
            }
          }
          @if (card().card; as c) {
            <!-- OWN-112 (g) / OWN-014a: the one Card facts block every card dialog shows. -->
            <app-card-facts class="section" [card]="c" />
          }
          @if (keywordRows().length > 0) {
            <!-- OWN-112 (h) / FRND-071 (c): the Keywords section on any deck's card details (SPEC-011; catalog data,
                 no source line, K1), after the Card facts as in the Collection card dialog. -->
            <section class="section">
              <h3>Keywords</h3>
              <app-keyword-list [rows]="keywordRows()" [asOf]="keywordAsOf()" [domains]="card().card?.domains" />
            </section>
          }
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .title {
      margin: 0 0 var(--space-3);
      font-size: var(--font-size-lg);
      line-height: 1.2;
    }
    .body {
      display: grid;
      gap: var(--space-4);
    }
    /* In the dialog at tablet width: art beside the facts. */
    .body--wide {
      grid-template-columns: 14rem minmax(0, 1fr);
      align-items: start;
    }
    @media (max-width: 40rem) {
      .body--wide {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .art-col {
      display: grid;
      justify-items: center;
      gap: var(--space-2);
    }
    .art-frame {
      width: min(100%, 14rem);
      border-radius: var(--radius-md);
    }
    .flag {
      padding: 0 var(--space-1);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      font-size: var(--font-size-xs);
    }
    .section + .section {
      margin-top: var(--space-4);
    }
    h3 {
      margin: 0 0 var(--space-1);
      font-family: var(--font-sans);
      font-size: var(--font-size-xs);
      font-weight: 600;
      letter-spacing: 0;
      color: var(--color-text-muted);
    }
    p {
      margin: 0;
      font-size: var(--font-size-sm);
    }
    .lead {
      font-size: var(--font-size-md);
      font-weight: 600;
    }
    .muted {
      color: var(--color-text-muted);
    }
    .group {
      margin-top: var(--space-1);
      font-size: var(--font-size-xs);
      color: var(--color-text-muted);
    }
    .plain {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .lines li {
      font-size: var(--font-size-sm);
      font-variant-numeric: tabular-nums;
    }
    .links li {
      display: flex;
      align-items: center;
      min-height: 32px;
      font-size: var(--font-size-sm);
    }
    .links a {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      min-height: 32px;
      overflow-wrap: anywhere;
    }
    @media (pointer: coarse), (max-width: 40rem) {
      .links li,
      .links a {
        min-height: 44px;
      }
    }
    .link-text {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-1);
    }
    /* OWN-170 B3 / B5 (H-1212): stacked parts (name over a muted line) and a right-aligned muted attribute. */
    .link-text.stack {
      flex-direction: column;
      align-items: flex-start;
      gap: 0;
    }
    .use-line {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: var(--space-1) var(--space-2);
    }
    .note {
      font-size: var(--font-size-xs);
    }
    .links .attr-row {
      display: flex;
      flex: 1;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
    }
    .row-attr {
      display: inline-block;
      flex: none;
      margin-left: auto;
      color: var(--color-text-muted);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .chev {
      display: none;
    }
    /* Brief H-698 S3 (phones, the dialog only: the desktop panel is 64rem and wider): one rhythm for both card
       dialogs. Every section after the lead starts with a hairline; headings sm / 600 / muted; every list one row
       style (>= 44 px, hairlines between rows, full-width tap target, no underline); rows that leave the dialog end
       in a chevron. */
    @media (max-width: 40rem) {
      .art-frame {
        width: min(60vw, 15rem);
      }
      .info > section.section {
        margin-top: var(--space-4);
        padding-top: var(--space-4);
        border-top: 1px solid var(--color-border);
      }
      .info > .lead--plain + .muted {
        margin-top: var(--space-1);
      }
      h3 {
        margin-bottom: var(--space-2);
        font-size: var(--font-size-sm);
      }
      .lines li {
        display: flex;
        align-items: center;
        min-height: 44px;
      }
      .lines li + li,
      .links li + li {
        border-top: 1px solid var(--color-border);
      }
      .links a {
        flex: 1;
        justify-content: space-between;
        gap: var(--space-2);
        text-decoration: none;
      }
      .chev {
        display: inline-block;
        flex: none;
        font-size: 20px;
        color: var(--color-text-muted);
      }
    }
    .links--excluded a {
      color: var(--color-text-muted);
    }
    .lock {
      font-size: 14px;
    }
    .shortfall {
      margin-top: var(--space-2);
    }
    .shortfall li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-1) var(--space-2);
    }
    .act {
      min-height: 36px;
    }
    @media (pointer: coarse), (max-width: 40rem) {
      .act {
        min-height: 44px;
      }
    }
  `,
})
export class DeckCardContent {
  readonly card = input.required<OwnershipCard>();
  /** Kept for the page's bindings; v0.6 the breakdown follows the card's own name lock (`card.nameLocked`). */
  readonly locked = input(false);
  /** H-665: the deck and lock facts for the per-name control (SHARE-094 (a)); null = no control (e.g. previews). */
  readonly lockContext = input<NameLockContext | null>(null);
  readonly ownershipAvailable = input(true);
  /** OWN-016: the full art of the default printing; the thumbnail shows until it has loaded. */
  readonly fullUrl = input<string | null>(null);
  /** 2 in the panel (the card name is the panel's heading); 0 in the dialog (its title is the dialog's). */
  readonly headingLevel = input<0 | 2>(2);
  readonly titleId = input<string | null>(null);
  /** Art beside the facts (the dialog at 40rem and wider). */
  readonly wide = input(false);
  /** A link was followed (the dialog closes, OWN-113). */
  readonly navigated = output<void>();
  /**
   * H-722 (OWN-142, COPY-079): the copies part of "This deck" and OWN-126 from SPEC-015's places; null = the SPEC-008
   * breakdown (before the copies migration). When set, "Other decks using this card" is not shown (OWN-142).
   */
  readonly copies = input<DeckCardCopiesView | null>(null);
  /** COPY-080 / OWN-143: Fill with free copies for this card. */
  readonly fill = output<void>();
  /** COPY-079: Move here from a place. */
  readonly moveHere = output<PlaceRef>();
  /**
   * FRND-071 (c): the read-only details of a card in a friend's deck: the zone with the friend's held copies as the
   * tile shows them, the per-zone lines, Card facts and Keywords; no This deck, Your printings, other-deck rows or
   * actions.
   */
  readonly friend = input(false);

  protected readonly text = DETAIL_TEXT;
  private readonly injector = inject(Injector);
  protected readonly friendCount = computed(() => tileOwnership(this.card().allocated, Math.max(1, this.card().required)).label);
  /**
   * OWN-112 (h) (v0.47.2, RJ 2026-12-14) and FRND-071 (c): Keywords on every deck's card details, own and friend's. The
   * index is read lazily, when a card's details first render, so a deck page that never opens a card never reads it.
   */
  private readonly keywordIndex = computed(() => this.injector.get(KEYWORD_INDEX)());
  protected readonly keywordRows = computed(() => {
    return cardKeywords(this.card().card, this.keywordIndex());
  });
  protected readonly keywordAsOf = computed(() => this.keywordIndex().asOf);
  protected readonly unknown = computed(() => this.card().flags.includes('unknown-card'));
  /** PRICE-060 (H-1513): the printing the details art shows (OWN-016: the default printing); none for an unknown card. */
  protected readonly pricePrinting = computed(() => this.card().card?.defaultPrintingId ?? null);
  protected readonly zoneLabel = computed(() => ZONE_LABEL[this.card().zone]);
  /** The tile's own count, "available" or "locked in", also for a friend's deck (FRND-071 (c), H-2150). */
  protected readonly parts = computed(() => labelParts(this.card()));
  protected readonly landscape = computed(() => (this.card().card?.category === 'battlefield' ? true : null));
  /** OWN-042 v0.42 (B5): "2 of 3 in this deck", "Main Deck 2 of 2", "Sideboard 0 of 1", one per line (only when split). */
  protected readonly splitLines = computed(() => {
    const total = this.parts().total;
    return [...(total ? [total] : []), ...allocationLines(this.card())];
  });
  protected readonly breakdown = computed(() => breakdownLines(this.card()));
  /** OWN-015: the ban label in every case, "Ban status unknown" included. */
  protected readonly ban = computed((): { variant: StatusVariant; text: string } | null => {
    const b = this.card().banStatus;
    const t = banText(b);
    // FRND-071 (c): a friend's deck shows the ban label its tiles show (none for "unknown").
    if (!t || (this.friend() && b.status === 'unknown')) return null;
    return { variant: b.status === 'banned' ? 'banned' : b.status === 'upcoming' ? 'upcoming' : 'unknown', text: t };
  });
  protected readonly rowText = printingRowText;
  protected readonly rowLabel = printingRowLabel;
  protected readonly rowTags = printingRowTags;
  protected readonly useParts = otherUseParts;
  /** SPEC-005 AC 40: the link reads "Kennen Tempo, needs 3, locked, holds 3" (the visible lines are aria-hidden). */
  protected spoken = (use: CardUse): string => otherUseText(use).slice(use.deckName.length);
  protected readonly notAvailable = computed(() => {
    const cv = this.copies();
    return cv ? cv.notAvailable : notAvailableView(this.card());
  });

  /** Thumbnail first, swapped for the full image once it has loaded (no layout shift; as Collection's dialog). */
  private readonly loadedFull = signal<string | null>(null);
  protected readonly artUrl = computed(() => {
    const full = this.fullUrl();
    return full && this.loadedFull() === full ? full : (this.card().imageUrl ?? full);
  });

  constructor() {
    effect(() => {
      const full = this.fullUrl();
      if (!full || full === this.card().imageUrl || typeof Image === 'undefined') return;
      const img = new Image();
      img.onload = () => this.loadedFull.set(full);
      img.src = full;
    });
  }
}
