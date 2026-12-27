import { Component, ElementRef, Injector, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { ZONE_ORDER, zoneEntries, type DeckZone } from '../../core/decks';
import { CardSheet, SHEET_HEIGHT, cardDialogConfig } from '../card-sheet/card-sheet';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import { DeckStatsSection } from '../deck-stats/deck-stats';
import { Icon } from '../icon';
import { copiesInDeck, zoneCount } from './editor-draft';
import type { RowMove } from './editor-row';
import { type GuideActions, shownName } from './guide-actions';
import type { GuideHost } from './guide-host';
import { GuidePanel, type GuidePanelMenu } from './guide-panel';
import { GUIDE_TEXT, addBlock, guideMoves, mainCount, missingOf, zoneCountText } from './guided-deck';

/**
 * `app-guide-deck-list` (SPEC-006 DECK-172, H-1829; Brief A8): the deck so far in the guided New deck, all six zones.
 * A row is one button; it opens the panel under itself, the Legend's opens Card details. Beside the step from 64rem,
 * else in the Deck sheet or dialog (`openGuideDeck`).
 */
@Component({
  selector: 'app-guide-deck-list',
  imports: [DeckStatsSection, GuidePanel],
  template: `
    @for (z of zones(); track z.zone) {
      <section class="zone" [attr.aria-label]="label[z.zone]">
        <h3 tabindex="-1" [attr.data-zone]="z.zone">{{ label[z.zone] }} <span class="count">{{ z.count }}</span></h3>
        @for (r of z.rows; track r.cardKey) {
          @let id = z.zone + '|' + r.cardKey;
          <button
            type="button"
            class="row"
            [class.row--open]="open() === id"
            [attr.data-row]="id"
            [attr.aria-label]="r.label"
            [attr.aria-haspopup]="z.zone === 'legend' ? 'dialog' : null"
            [attr.aria-expanded]="z.zone === 'legend' ? null : open() === id"
            (click)="press(z.zone, r.cardKey)"
          >
            <span class="thumb">
              @if (r.imageUrl; as url) {
                <img [src]="url" alt="" loading="lazy" (error)="$any($event.target).style.display = 'none'" />
              }
            </span>
            <span class="name">{{ r.name }}</span>
            @if (r.missing) {
              <span class="missing">{{ r.missing }}</span>
            }
            @if (r.count !== null) {
              <span class="qty">×{{ r.count }}</span>
            }
          </button>
          @if (open() === id) {
            <app-guide-panel
              [name]="r.name"
              [count]="r.count"
              [block]="r.block"
              [menu]="r.menu"
              (inc)="actions().inc(z.zone, r.cardKey)"
              (dec)="lose(z.zone, r.cardKey, 'dec')"
              (details)="actions().details(r.cardKey)"
              (move)="move(z.zone, r.cardKey, $event)"
              (remove)="lose(z.zone, r.cardKey, 'remove')"
            />
          }
        }
      </section>
    }
    <app-deck-stats class="stats" [stats]="host().stats()" [disclosure]="true" />
  `,
  host: { '(keydown.escape)': 'onEscape($event)' },
  styles: `
    :host {
      display: block;
    }
    .stats {
      display: block;
      margin-top: var(--space-3);
    }
    .zone + .zone {
      padding-top: var(--space-3);
    }
    h3 {
      margin: 0 0 var(--space-1);
      font-size: var(--font-size-sm);
      font-weight: 600;
    }
    .count {
      color: var(--color-text-muted);
      font-weight: 400;
      font-variant-numeric: tabular-nums;
    }
    .row {
      display: flex;
      flex-wrap: wrap; /* large text: the numbers go under the name */
      align-items: center;
      gap: var(--space-2);
      width: 100%;
      min-height: 44px;
      padding: 2px var(--space-2);
      border: 0;
      border-radius: var(--radius-control-inner);
      background: none;
      color: inherit;
      font: inherit;
      font-size: var(--font-size-sm);
      text-align: left;
      cursor: pointer;
    }
    .row:hover,
    .row--open {
      background: var(--color-surface-raised);
    }
    .row:focus-visible {
      outline-offset: -2px;
    }
    .thumb {
      flex: none;
      width: 1.75rem;
      aspect-ratio: var(--card-aspect-ratio);
      overflow: hidden;
      border-radius: 3px;
      background: var(--color-art-placeholder);
    }
    .thumb img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: top;
    }
    /* The whole name, on more lines if needed: names that start the same can be told apart. */
    .name {
      flex: 1 1 5rem;
      min-width: 0;
      overflow-wrap: anywhere;
      font-weight: 500;
      line-height: 1.3;
    }
    .missing,
    .name + .qty {
      margin-left: auto;
    }
    .missing {
      flex: none;
      font-size: var(--font-size-xs);
      font-weight: 600;
    }
    .qty {
      flex: none;
      min-width: 1.5rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      text-align: right;
    }
    app-guide-panel {
      padding-left: calc(1.75rem + var(--space-2));
    }
  `,
})
export class GuideDeckList {
  readonly host = input.required<GuideHost>();
  readonly actions = input.required<GuideActions>();
  protected readonly label = ZONE_LABEL;
  /** "main|ion arc": the row whose panel is open. */
  protected readonly open = signal<string | null>(null);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly zones = computed(() => {
    const h = this.host();
    const d = h.draft();
    const g = h.rules();
    const own = h.ownership();
    const cat = h.catalog();
    const r = g?.rules;
    const size: Partial<Record<DeckZone, number>> = { main: r?.mainDeckSize, battlefields: r?.battlefieldCount, runes: r?.runeDeckSize, sideboard: r?.sideboardMax };
    return ZONE_ORDER.map((zone) => {
      const n = zone === 'main' ? mainCount(d) : zoneCount(d, zone);
      const single = zone === 'legend' || zone === 'champion';
      const target = size[zone];
      return {
        zone,
        count: target ? zoneCountText(zone, n, target) : `${n}`,
        rows: zoneEntries(d, zone).map((e) => {
          const card = cat?.cards[e.cardKey];
          const name = shownName(card, e.name);
          const lacking = own ? missingOf(copiesInDeck(d, e.cardKey), own.free(e.cardKey)) : 0;
          const missing = lacking > 0 ? GUIDE_TEXT.missing(lacking) : null;
          const moves = g ? guideMoves(g, d, zone, e.cardKey) : { all: [], one: [] };
          const menu: GuidePanelMenu | null = zone === 'champion' || zone === 'main' || zone === 'sideboard' ? { all: moves.all, one: e.qty > 1 ? moves.one : [] } : null;
          return {
            cardKey: e.cardKey,
            name,
            missing,
            count: single ? null : e.qty,
            label: [name, ...(single ? [] : [`${e.qty} in ${ZONE_LABEL[zone]}`]), ...(missing ? [missing] : [])].join(', '),
            imageUrl: card ? (cat?.printings[card.defaultPrintingId]?.art.thumbnailUrl ?? null) : null,
            block: g && !single ? addBlock(g, d, e.cardKey, zone) : null,
            menu,
          };
        }),
      };
    });
  });

  protected press(zone: DeckZone, cardKey: string): void {
    if (zone === 'legend') return void this.actions().details(cardKey);
    const id = `${zone}|${cardKey}`;
    this.open.update((o) => (o === id ? null : id));
  }

  protected onEscape(e: Event): void {
    const id = this.open();
    if (id === null || e.defaultPrevented) return;
    e.preventDefault(); // the Deck sheet stays open for the first Escape
    this.open.set(null);
    this.focus(`[data-row="${CSS.escape(id)}"]`);
  }

  /** − or Remove; when the row goes, focus moves to its zone's heading (DECK-172 (d)). */
  protected lose(zone: DeckZone, cardKey: string, how: 'dec' | 'remove'): void {
    this.actions()[how](zone, cardKey);
    if (!this.holds(zone, cardKey)) this.leave(zone);
  }

  protected move(zone: DeckZone, cardKey: string, m: RowMove): void {
    this.actions().move(zone, cardKey, m);
    if (!this.holds(zone, cardKey)) return this.leave(zone);
    this.open.set(null);
    this.focus(`[data-row="${CSS.escape(`${zone}|${cardKey}`)}"]`);
  }

  private holds(zone: DeckZone, cardKey: string): boolean {
    return zoneEntries(this.host().draft(), zone).some((e) => e.cardKey === cardKey);
  }

  private leave(zone: DeckZone): void {
    this.open.set(null);
    this.focus(`[data-zone="${zone}"]`);
  }

  private focus(selector: string): void {
    afterNextRender(() => this.el.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }
}

interface GuideDeckData {
  readonly host: GuideHost;
  readonly actions: GuideActions;
}

/** Below 64rem: the deck list as a sheet (phones) or a dialog (tablets), in the shell of `editor-sheets.ts`. */
@Component({
  selector: 'app-guide-deck-sheet',
  imports: [GuideDeckList, Icon, MatIconButton],
  template: `
    <div class="head" [class.head--scrolled]="sheet.scrolled()" (pointerdown)="sheet.onPointerDown($event)">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="head-row">
        <h2 class="title" id="guide-deck-title">Deck</h2>
        <div class="head-actions">
          <button matIconButton type="button" class="close-button" aria-label="Close" (click)="closeClicked()"><app-icon name="close" /></button>
        </div>
      </div>
    </div>
    <div class="sheet-body" (scroll)="sheet.onBodyScroll($event)">
      <app-guide-deck-list class="deck-list" [host]="data.host" [actions]="data.actions" />
    </div>
  `,
  styleUrl: './editor-sheets.scss',
  styles: `
    @media (max-width: 40rem) {
      .deck-list {
        padding: 0 var(--space-4) calc(var(--space-4) + env(safe-area-inset-bottom));
      }
    }
  `,
})
export class GuideDeckSheet {
  protected readonly data = inject<GuideDeckData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<GuideDeckSheet>>(MatDialogRef);
  protected readonly sheet = new CardSheet(this.ref, () => this.ref.close());

  constructor() {
    this.ref.disableClose = true;
    this.ref.backdropClick().subscribe(() => this.sheet.dismiss());
    this.ref.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        this.sheet.dismiss();
      }
    });
  }

  protected closeClicked(): void {
    if (!this.sheet.swallowClick()) this.sheet.dismiss();
  }
}

export function openGuideDeck(dialog: MatDialog, phone: boolean, data: GuideDeckData): MatDialogRef<GuideDeckSheet> {
  return dialog.open(GuideDeckSheet, {
    ...cardDialogConfig(phone, { width: 'min(32rem, calc(100vw - 2 * var(--content-gutter)))', maxHeight: phone ? SHEET_HEIGHT : 'min(90svh, 48rem)' }),
    ariaLabelledBy: 'guide-deck-title',
    data,
  });
}
