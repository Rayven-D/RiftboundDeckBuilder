import { Component, computed, input } from '@angular/core';
import { ZONE_ORDER, type DeckZone } from '../../core/decks';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import type { HistoryZones } from './deck-history';

interface ZoneBlock {
  readonly zone: DeckZone;
  readonly label: string;
  readonly count: number;
  readonly rows: readonly { readonly cardKey: string; readonly name: string; readonly qty: number }[];
}

/**
 * `app-version-cards` (SPEC-006 DECK-131; Brief H-706 Part C): one version's full card list by zone, read-only, in Riot
 * order (OWN-011), as the SPEC-005 List view rows **without ownership fill** (full colour). Zones with no card are left
 * out. Thumbnails come from the catalog at display time (DECK-095); a missing image shows the name.
 */
@Component({
  selector: 'app-version-cards',
  template: `
    @for (b of blocks(); track b.zone) {
      <section class="zone" [attr.aria-label]="b.label + ', ' + b.count + (b.count === 1 ? ' card' : ' cards')">
        <h3 class="zone-head">{{ b.label }} <span class="count">{{ b.count }}</span></h3>
        <ul class="rows">
          @for (r of b.rows; track r.cardKey) {
            <li class="row">
              <span class="thumb">
                @if (imageOf()(r.cardKey); as url) {
                  <img [src]="url" [alt]="r.name" loading="lazy" (error)="$any($event.target).style.display = 'none'" />
                }
                <span class="thumb-text" aria-hidden="true">{{ r.name }}</span>
              </span>
              <span class="qty">{{ r.qty }}</span>
              <span class="name" [attr.title]="r.name">{{ r.name }}</span>
            </li>
          }
        </ul>
      </section>
    } @empty {
      <p class="empty">No cards in this version.</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .zone + .zone {
      margin-top: var(--space-4);
    }
    .zone-head {
      display: flex;
      align-items: baseline;
      gap: var(--space-2);
      margin: 0 0 var(--space-1);
      font-size: var(--font-size-sm);
      font-weight: 600;
    }
    .count {
      color: var(--color-text-muted);
      font-variant-numeric: tabular-nums;
      font-weight: 400;
    }
    .rows {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-height: 44px;
    }
    .thumb {
      position: relative;
      flex: none;
      width: 28px;
      aspect-ratio: var(--card-aspect-ratio);
      overflow: hidden;
      border-radius: var(--radius-sm);
      background: var(--color-surface-raised);
    }
    .thumb img {
      position: absolute;
      inset: 0;
      z-index: 1;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .thumb-text {
      display: block;
      padding: 1px;
      overflow: hidden;
      color: var(--color-text-muted);
      font-size: 6px;
      line-height: 1.1;
    }
    .qty {
      min-width: 2ch;
      font-variant-numeric: tabular-nums;
      text-align: right;
      font-size: var(--font-size-sm);
    }
    .name {
      overflow: hidden;
      font-size: var(--font-size-sm);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .empty {
      margin: 0;
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
    }
  `,
})
export class VersionCards {
  readonly zones = input.required<HistoryZones>();
  readonly imageOf = input<(cardKey: string) => string | null>(() => null);
  /** H-1415: the shown name for a card (the catalog's display name), else null to keep the stored name. */
  readonly nameOf = input<(cardKey: string) => string | null>(() => null);

  protected readonly blocks = computed((): ZoneBlock[] => {
    const z = this.zones();
    return ZONE_ORDER.map((zone) => {
      const list = zone === 'legend' ? (z.legend ? [z.legend] : []) : zone === 'champion' ? (z.champion ? [z.champion] : []) : z[zone];
      return {
        zone,
        label: ZONE_LABEL[zone],
        count: list.reduce((s, e) => s + e.qty, 0),
        rows: list.map((e) => ({ cardKey: e.cardKey, name: this.nameOf()(e.cardKey) ?? e.name, qty: e.qty })),
      };
    }).filter((b) => b.rows.length > 0);
  });
}
