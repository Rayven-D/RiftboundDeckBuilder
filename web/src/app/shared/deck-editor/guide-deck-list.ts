import { Component, ElementRef, Injector, afterNextRender, computed, inject, input } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { ZONE_ORDER, zoneEntries, type DeckZone } from '../../core/decks';
import { CardSheet, SHEET_HEIGHT, cardDialogConfig } from '../card-sheet/card-sheet';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import { zoneTarget } from '../deck-detail/format-legality';
import { DeckStatsSection } from '../deck-stats/deck-stats';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { zoneCount } from './editor-draft';
import { EditorRow, type GuideRow } from './editor-row';
import { addBlock, guideMoves, mainCount } from './guided-deck';
import { type GuideActions, shownName } from './guide-actions';
import type { GuideHost } from './guide-host';

/**
 * `app-guide-deck-list` (SPEC-006 DECK-155 (g), DECK-158 (d), DECK-159, H-1829): the deck so far in the guided New deck,
 * all six zones with the editor's rows and the guide's limits, and Deck stats closed at the top. Beside the step from
 * 64rem, else in the Deck sheet or dialog (`openGuideDeck`).
 */
@Component({
  selector: 'app-guide-deck-list',
  imports: [DeckStatsSection, EditorRow, MetaChip],
  template: `
    <app-deck-stats class="stats" [stats]="host().stats()" [disclosure]="true" />
    @for (z of zones(); track z.zone) {
      <section class="zone" [attr.aria-label]="label[z.zone]">
        <h3 class="zone-heading chip-row" tabindex="-1" [attr.data-zone]="z.zone">{{ label[z.zone] }}<app-meta-chip [text]="z.count" /></h3>
        @for (r of z.rows; track r.entry.cardKey) {
          <app-editor-row
            [attr.data-row]="z.zone + '|' + r.entry.cardKey"
            [entry]="r.entry"
            [zone]="z.zone"
            [imageUrl]="r.imageUrl"
            [moves]="r.moves"
            [guide]="r.guide"
            (inc)="actions().inc(z.zone, r.entry.cardKey)"
            (dec)="lose(z.zone, r.entry.cardKey, 'dec')"
            (remove)="lose(z.zone, r.entry.cardKey, 'remove')"
            (move)="actions().move(z.zone, r.entry.cardKey, $event)"
            (details)="actions().details(r.entry.cardKey)"
          />
        }
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .stats {
      display: block;
      margin-bottom: var(--space-2);
    }
    .zone {
      padding-top: var(--space-3);
    }
    .zone-heading {
      margin: 0 0 var(--space-1);
      font-size: var(--font-size-sm);
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class GuideDeckList {
  readonly host = input.required<GuideHost>();
  readonly actions = input.required<GuideActions>();
  protected readonly label = ZONE_LABEL;
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly zones = computed(() => {
    const h = this.host();
    const d = h.draft();
    const g = h.rules();
    const cat = h.catalog();
    return ZONE_ORDER.map((zone) => {
      const n = zone === 'main' ? mainCount(d) : zoneCount(d, zone);
      const target = zoneTarget(g?.rules ?? null, zone);
      return {
        zone,
        count: target ? `${n} / ${target}` : `${n}`,
        rows: zoneEntries(d, zone).map((entry) => {
          const card = cat?.cards[entry.cardKey];
          const moves = g ? guideMoves(g, d, zone, entry.cardKey) : { all: [], one: [] };
          const guide: GuideRow = { block: g ? addBlock(g, d, entry.cardKey, zone) : null, moveOne: moves.one, removable: zone !== 'legend' };
          return {
            entry: { ...entry, name: shownName(card, entry.name) },
            imageUrl: card ? (cat?.printings[card.defaultPrintingId]?.art.thumbnailUrl ?? null) : null,
            moves: moves.all,
            guide,
          };
        }),
      };
    });
  });

  /** − or Remove; when the row goes, focus moves to its zone's heading (DECK-168). */
  protected lose(zone: DeckZone, cardKey: string, how: 'dec' | 'remove'): void {
    this.actions()[how](zone, cardKey);
    if (zoneEntries(this.host().draft(), zone).some((e) => e.cardKey === cardKey)) return;
    afterNextRender(() => this.el.nativeElement.querySelector<HTMLElement>(`[data-zone="${zone}"]`)?.focus(), { injector: this.injector });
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
      if (e.key === 'Escape') {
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
