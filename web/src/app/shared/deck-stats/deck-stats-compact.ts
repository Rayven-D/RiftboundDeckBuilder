import { Component, booleanAttribute, computed, inject, input, output, type Signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogClose } from '@angular/material/dialog';
import { barLevelLabel, segmentLine, statsShowable, statsSummary, STATS_TEXT, type DeckStats } from '../../core/decks/deck-stats';
import { DialogShell } from '../dialog/dialog-shell';
import { dialogConfig } from '../dialog/dialog-sizes';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { DeckStatsSection } from './deck-stats';
import { barHeightPercent, categoryFill } from './deck-stats-view';

let nextId = 0;

/**
 * RJ 2026-12-01: the Deck stats as a small card in the Deck detail header (count, average might, a mini energy chart and
 * the domain bar). It draws only; the full section with tooltips, legend and table opens in a dialog from "Expand".
 */
@Component({
  selector: 'app-deck-stats-compact',
  imports: [Icon, MetaChip],
  templateUrl: './deck-stats-compact.html',
  styleUrl: './deck-stats-compact.scss',
})
export class DeckStatsCompact {
  /** The figures; null = the card data isn't loaded. */
  readonly stats = input.required<DeckStats | null>();
  /** Show "Expand" (default). Home passes false: its example card is a picture, not a control (Brief H-786 §1.4). */
  readonly expandable = input(true, { transform: booleanAttribute });
  /** "Expand": the page opens the Deck stats dialog. */
  readonly expand = output<void>();

  protected readonly uid = `deck-stats-compact-${++nextId}`;
  protected readonly text = STATS_TEXT;
  protected readonly fill = categoryFill;
  protected readonly barLevelLabel = barLevelLabel;

  protected readonly ready = computed(() => {
    const s = this.stats();
    return statsShowable(s) ? s : null;
  });
  /** "40 cards · Average might 2.2", or the empty / not loaded line. */
  protected readonly summary = computed(() => statsSummary(this.stats()));
  protected readonly hasEnergy = computed(() => {
    const s = this.ready();
    return s !== null && s.noEnergy < s.counted;
  });
  protected readonly bars = computed(() => {
    const s = this.ready();
    if (!s) return [];
    return s.bars.map((b) => ({ label: barLevelLabel(b), copies: b.copies, height: barHeightPercent(b, s.bars) }));
  });
  /** One sentence per chart for screen readers; the drawn charts are hidden from them. */
  protected readonly energyText = computed(() =>
    `Energy: ${this.bars()
      .map((b) => `${b.label}: ${b.copies}`)
      .join(', ')}.`,
  );
  protected readonly domainText = computed(() => {
    const s = this.ready();
    return s ? `Domains: ${s.distribution.map((d) => segmentLine(d, s.counted)).join('; ')}.` : '';
  });
}

export interface DeckStatsDialogData {
  /** Live: the dialog follows the deck if it changes while open. */
  stats: Signal<DeckStats | null>;
}

/** RJ 2026-12-01: the full Deck stats (SPEC-005 OWN-130…138) in a dialog, opened from the compact card. */
@Component({
  selector: 'app-deck-stats-dialog',
  imports: [DialogShell, MatDialogClose, MatButton, DeckStatsSection],
  template: `
    <app-dialog-shell title="Deck stats">
      <app-deck-stats [stats]="data.stats()" [embedded]="true" />
      <ng-container dialogActions>
        <button matButton="filled" type="button" mat-dialog-close>Close</button>
      </ng-container>
    </app-dialog-shell>
  `,
})
export class DeckStatsDialog {
  protected readonly data = inject<DeckStatsDialogData>(MAT_DIALOG_DATA);
}

export function openDeckStats(dialog: MatDialog, stats: Signal<DeckStats | null>) {
  return dialog.open(DeckStatsDialog, dialogConfig('wide', { data: { stats } satisfies DeckStatsDialogData, autoFocus: 'dialog' }));
}
