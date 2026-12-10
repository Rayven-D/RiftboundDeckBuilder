import { Component, computed, input, output } from '@angular/core';
import { cardTypeLabel } from '../../core/cards/display-names';
import type { OwnershipCard } from '../../core/decks';
import { CountBadge } from '../collection/count-badge';
import { CardArt } from '../deck/card-art';
import { OwnershipChip } from '../deck/ownership-chip';
import { Icon } from '../icon';
import { StatusLabel } from '../status-label';
import { DETAIL_TEXT, banText, cardAccessibleName, cardId, labelParts, shortBanText, shortCount } from './detail-view';

/**
 * One card of a deck section in Card view (SPEC-005 OWN-115; Decks Components §9 `app-deck-card-tile`): art with the
 * ownership fill (OWN-030…036), `×N` from 2 (OWN-040), name, type, the count chip and its deck-total line (OWN-033),
 * the ban label (OWN-015) and the Preview flag (OWN-017); H-665 (SHARE-094 (b)): a small lock icon after the count chip
 * when the name is locked in this deck, no other lock text. H-663 (RJ 2026-11-26): no other-deck information (the
 * SHARE-042 "Also in N other decks" line); that stays in the card dialog / panel. The whole tile is one button
 * (OWN-038) that selects the card in the panel (desktop) or opens the card dialog (below 64rem).
 */
@Component({
  selector: 'app-deck-card-tile',
  imports: [CardArt, CountBadge, OwnershipChip, StatusLabel, Icon],
  template: `
    <button
      type="button"
      class="tile lift"
      [attr.data-card]="id()"
      [attr.aria-label]="name()"
      [attr.aria-haspopup]="opensDialog() ? 'dialog' : null"
      [attr.aria-current]="selected() ? 'true' : null"
      [class.tile--selected]="selected()"
      [tabIndex]="focusable() ? 0 : -1"
      (click)="pressed.emit()"
    >
      <div class="frame" [class.frame--dim]="card().state !== 'full'" [class.frame--chip]="!!parts()" [class.frame--ban]="!!ban()">
        <app-card-art
          [name]="card().name"
          [state]="card().state"
          [fill]="card().fill"
          [imageUrl]="card().imageUrl"
          [landscape]="landscape()"
          [variant]="card().variantKind"
          animateChange
          [eager]="eager()"
          decorative
        />
        <app-count-badge [count]="card().required" />
      </div>
      <span class="name full" [attr.title]="card().name">{{ card().name }}</span>
      @if (unknown()) {
        <span class="type type--unknown full">{{ text.unknownCard }}</span>
      } @else if (typeLabel(); as type) {
        <span class="type full">{{ type }}</span>
      }
      @if (parts(); as p) {
        <span class="labels full"
          ><app-ownership-chip [state]="card().state" [label]="p.count" />@if (card().nameLocked) {
            <!-- H-665 (SHARE-094 (b), OWN-121 (a)): a locked name shows only a small lock icon; its name is in the tile's. -->
            <app-icon name="lock" class="name-lock" data-name-lock />
          }</span
        >
        @if (p.total) {
          <span class="split full">{{ p.total }}</span>
        }
      }
      @if (ban(); as b) {
        <app-status-label class="full" [variant]="b.variant" [text]="b.text" />
      }
      @if (preview()) {
        <span class="flag full">Preview</span>
      }
      <!-- OWN-158 (b) (R-03): the compact phone tile's overlays on the art (the tile is only its art there), shown at
           40rem and below only (CSS); hidden from assistive technology, the tile's accessible name has the full text. -->
      @if (ban(); as b) {
        <span [class]="'compact compact-ban compact-ban--' + b.variant" aria-hidden="true"
          ><app-status-label [variant]="b.variant" [text]="b.short" /></span>
      }
      @if (parts(); as p) {
        <app-ownership-chip class="compact compact-chip" [state]="card().state" [label]="p.short" aria-hidden="true" />
      }
    </button>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .tile {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--space-1);
      width: 100%;
      padding: 0 0 var(--space-1);
      border: 0;
      border-radius: var(--radius-md);
      background: none;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .tile:focus-visible {
      outline-offset: 4px;
    }
    .frame {
      position: relative;
      width: 100%;
      margin-bottom: var(--space-1);
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-rest);
    }
    /* Decks Components §0: a darkened or partial card keeps its edge on the dark page. */
    .frame--dim {
      outline: 1px solid var(--color-border-strong);
    }
    /* OWN-111 (b): the selected card is marked by a visible outline (plus aria-current). */
    .tile--selected .frame {
      outline: 3px solid var(--color-accent-text);
      outline-offset: 2px;
    }
    .name {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      overflow: hidden;
      font-size: var(--font-size-sm);
      font-weight: 600;
      line-height: 1.3;
    }
    .type {
      font-size: var(--font-size-xs);
      color: var(--color-text-muted);
    }
    .type--unknown {
      color: var(--color-text);
    }
    .labels {
      display: flex;
      max-width: 100%;
    }
    .labels app-ownership-chip {
      white-space: normal;
    }
    .labels {
      align-items: center;
      gap: var(--space-1);
    }
    .name-lock {
      flex: none;
      font-size: 16px;
      color: var(--color-accent-text);
    }
    .split {
      font-size: var(--font-size-xs);
      color: var(--color-text-muted);
    }
    .flag {
      padding: 0 var(--space-1);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      font-size: var(--font-size-xs);
    }
    /* OWN-158 (R-03; Brief H-786 §3.1): at 40rem and below the tile is compact: the art with the ban label (top left)
       and the short ownership chip (bottom left), each 20 px at 12 px text, 4 px in from the art's edge, and ×N at the
       bottom right stacked above the chip (COLL-125, H-1200); no name, type or deck-total line (all in the accessible
       name and the card sheet). */
    .compact {
      display: none;
    }
    @media (max-width: 40rem) {
      .full {
        display: none;
      }
      .tile {
        position: relative;
        padding: 0;
      }
      .frame {
        margin-bottom: 0;
      }
      /* COLL-125 (b) / SPEC-005 AC 91: the chip (20 px, 4 px in) is the art's bottom overlay, so ×N's bottom edge is at
         28 px (24 px lift + 4 px); the chip stays where it is. No chip (ownership unavailable): 4 px. */
      .frame--chip {
        --count-badge-lift: 24px;
      }
      /* COLL-131 (f) / OWN-164 (b): the variant ribbon sits 4 px below the 20 px compact ban label. */
      .frame--ban {
        --ribbon-shift: 24px;
      }
      .compact {
        position: absolute;
        z-index: 1;
        display: inline-flex;
        align-items: center;
        max-width: calc(100% - 8px);
        height: 20px;
        overflow: hidden;
      }
      .compact-chip {
        bottom: 4px;
        left: 4px;
        padding: 0 6px 0 4px;
        gap: 2px;
        line-height: 1;
      }
      .compact-ban {
        top: 4px;
        left: 4px;
        max-width: calc(100% - 8px); /* 4 px in on both sides; ×N is at the bottom now (COLL-125) */
        padding: 0 6px 0 4px;
        border: 1px solid currentColor;
        border-radius: var(--radius-sm);
        background: var(--color-surface-raised);
      }
      .compact-ban--banned {
        color: var(--color-danger);
      }
      .compact-ban--upcoming {
        color: var(--color-warning);
      }
      .compact-ban app-status-label {
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
    }
    @media (forced-colors: active) {
      .tile--selected .frame {
        outline-color: Highlight;
      }
    }
  `,
})
export class DeckCardTile {
  readonly card = input.required<OwnershipCard>();
  /** OWN-111 (b): this card is the one the panel shows (desktop only). */
  readonly selected = input(false);
  /** Below 64rem the press opens the card dialog (`aria-haspopup="dialog"`, OWN-038). */
  readonly opensDialog = input(false);
  /** Roving tabindex: one Tab stop per section (OWN-038). */
  readonly focusable = input(false);
  readonly eager = input(false);
  readonly pressed = output<void>();

  protected readonly text = DETAIL_TEXT;
  protected readonly id = computed(() => cardId(this.card()));
  protected readonly name = computed(() => cardAccessibleName(this.card()));
  protected readonly unknown = computed(() => this.card().flags.includes('unknown-card'));
  protected readonly preview = computed(() => this.card().flags.includes('preview'));
  /** CARD-058 (b), (d2) (H-999): the type line is `cardTypeLabel` ("Spell"), never Riot's raw `type` slug. */
  protected readonly typeLabel = computed(() => {
    const c = this.card().card;
    return c ? cardTypeLabel(c) : null;
  });
  protected readonly landscape = computed(() => (this.card().card?.category === 'battlefield' ? true : null));
  /** OWN-115: no chip or split line while ownership is unavailable (label ''). */
  protected readonly parts = computed(() => {
    const label = this.card().label;
    return label ? { ...labelParts(label), short: shortCount(label) } : null;
  });
  /** OWN-015 (v0.9): unknown ban status has no label on the face; the page notice covers it. */
  protected readonly ban = computed(() => {
    const b = this.card().banStatus;
    if (b.status !== 'banned' && b.status !== 'upcoming') return null;
    return { variant: b.status, text: banText(b)!, short: shortBanText(b)! };
  });
}
