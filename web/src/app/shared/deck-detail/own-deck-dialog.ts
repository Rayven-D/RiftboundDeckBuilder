import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, type MatDialog, MatDialogRef } from '@angular/material/dialog';
import { CardCountTile } from '../add-cards/card-count-tile';
import { DialogShell } from '../dialog/dialog-shell';
import { dialogConfig } from '../dialog/dialog-sizes';
import { Icon } from '../icon';
import { type OwnDeckList, type OwnDeckOutcome, ownDeckTotals, setOwnDeckCount } from '../import/own-deck';
import { OWN_DECK_TEXT, type OwnDeckAbout, leftOutLines } from './own-deck-view';

/** What Deck detail gives the review. */
export interface OwnDeckDialogData {
  readonly list: OwnDeckList;
  /** The free copies and each card's picture and muted line, as the page shows the deck now. */
  about(): OwnDeckAbout;
  /** `CollectionImport.commitOwnDeck` for this deck; never rejects. */
  commit(list: OwnDeckList): Promise<OwnDeckOutcome>;
  /** Reads the page again after a change from elsewhere (OWN-176 (d)). */
  reload(): Promise<void>;
  /** OWN-176 (b): the review was closed while the write ran; this is how it ended. */
  endedAfterClose(out: OwnDeckOutcome): void;
}

/** `added`: written. `refused`: the action is no longer offered (OWN-176 (d)). Nothing: a way out, nothing written. */
export type OwnDeckDialogResult = 'added' | 'refused';

/** Rapid presses announce only the latest number (OWN-177 (d)). */
const STATUS_COALESCE_MS = 300;

interface Tile {
  readonly cardKey: string;
  readonly name: string;
  readonly count: number;
  readonly amount: number;
  readonly imageUrl: string | null;
  readonly landscape: boolean;
  readonly note: string | null;
}

/**
 * SPEC-005 OWN-175 to OWN-177 (H-1104, Brief H-1104): the "I own this deck" review. One tile per card to add, each number
 * between 0 and what the deck lacks; **Add n copies** writes them through the import commit (SPEC-003 IMP-085). Escape,
 * Back, the backdrop and a swipe close it at any time, also while the write runs, which then goes on.
 */
@Component({
  selector: 'app-own-deck-dialog',
  imports: [CardCountTile, DialogShell, Icon, MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog-shell [title]="text.title">
      <p class="lede">{{ lede() }}</p>
      @for (line of leftOut(); track line) {
        <p class="left-out">{{ line }}</p>
      }
      @if (tiles().length) {
        <ul class="tiles">
          @for (t of tiles(); track t.cardKey) {
            <li [attr.data-own]="t.cardKey">
              <app-card-count-tile
                [name]="t.name"
                [count]="t.count"
                [imageUrl]="t.imageUrl"
                [landscape]="t.landscape"
                [note]="t.note"
                [dimmed]="t.count === 0"
                [addLabel]="'Add 1 ' + t.name"
                [removeLabel]="'Remove 1 ' + t.name"
                [addDisabled]="busy() || t.count >= t.amount"
                [removeDisabled]="busy() || t.count === 0"
                (add)="change(t, 1)"
                (remove)="change(t, -1)"
              />
            </li>
          }
        </ul>
      }
      <p class="visually-hidden count-status" role="status" aria-live="polite">{{ status() }}</p>
      <ng-container dialogActions>
        <div class="state">
          <div role="status">
            @if (changed()) {
              <p class="changed"><app-icon name="warning" />{{ text.changed }}</p>
            }
          </div>
          @if (error(); as err) {
            <p class="error" role="alert"><app-icon name="error" />{{ err }}</p>
          }
        </div>
        <button matButton type="button" class="own-deck-cancel" [disabled]="busy()" disabledInteractive (click)="cancel()">{{ text.cancel }}</button>
        <button matButton="filled" type="button" class="own-deck-confirm" [disabled]="busy() || copies() === 0" disabledInteractive (click)="confirm()">
          {{ busy() ? text.saving : text.add(copies()) }}
        </button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .lede,
    .left-out {
      margin: 0 0 var(--space-3);
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
      overflow-wrap: anywhere;
    }
    .tiles {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    @media (min-width: 40rem) {
      .tiles {
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: var(--space-3);
      }
    }
    /* A full row above the two buttons, no height while empty. */
    .state {
      flex: 1 0 100%;
      min-width: 0;
    }
    /* Material's height is fixed: a label that wraps (large text on a narrow phone) would lie over the button above. */
    .own-deck-cancel,
    .own-deck-confirm {
      height: auto;
      min-height: 40px;
      padding-block: 4px;
    }
    .changed,
    .error {
      display: flex;
      align-items: center;
      gap: var(--space-1);
      margin: 0 0 var(--space-2);
      font-size: var(--font-size-sm);
    }
    .changed app-icon {
      color: var(--color-warning);
    }
    .error {
      color: var(--color-danger);
    }
  `,
})
export class OwnDeckDialog {
  private readonly data = inject<OwnDeckDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<OwnDeckDialog, OwnDeckDialogResult>>(MatDialogRef);
  protected readonly text = OWN_DECK_TEXT;

  private readonly list = signal(this.data.list);
  /** As the list was made: a page update under the open review doesn't change its text or lines (OWN-175 (b)). */
  private readonly about = signal(this.data.about());
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly changed = signal(false);
  protected readonly status = signal('');
  private statusTimer: ReturnType<typeof setTimeout> | undefined;
  private closed = false;

  protected readonly lede = computed(() => OWN_DECK_TEXT.lede(this.about().free));
  protected readonly leftOut = computed(() => leftOutLines(this.list().leftOut));
  protected readonly copies = computed(() => ownDeckTotals(this.list()).copies);
  protected readonly tiles = computed<Tile[]>(() =>
    this.list().cards.map((c) => {
      const info = this.about().cards.get(c.cardKey);
      return {
        cardKey: c.cardKey,
        name: c.name,
        count: c.count,
        amount: c.amount,
        imageUrl: info?.imageUrl ?? null,
        landscape: info?.landscape ?? false,
        note: info?.note ?? null,
      };
    }),
  );

  constructor() {
    // From the start of the closing motion: a write that ends during it has nobody left to show its message here.
    this.ref.beforeClosed().subscribe(() => (this.closed = true));
    inject(DestroyRef).onDestroy(() => {
      this.closed = true;
      clearTimeout(this.statusTimer);
    });
  }

  /** OWN-175 (d): one more or one less, between 0 and what the deck lacks; nothing while saving. */
  protected change(t: Tile, by: 1 | -1): void {
    // The number now, not the one last drawn: two quick presses can come before a redraw.
    const count = (this.list().cards.find((c) => c.cardKey === t.cardKey)?.count ?? 0) + by;
    if (this.busy() || count < 0 || count > t.amount) return;
    this.list.set(setOwnDeckCount(this.list(), t.cardKey, count));
    clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(() => this.status.set(OWN_DECK_TEXT.status(t.name, count)), STATUS_COALESCE_MS);
  }

  protected cancel(): void {
    if (!this.busy()) this.ref.close();
  }

  /** OWN-176 (a) to (d). */
  protected async confirm(): Promise<void> {
    if (this.busy() || this.copies() === 0) return;
    this.busy.set(true);
    this.error.set(null);
    this.changed.set(false);
    const out = await this.data.commit(this.list());
    if (this.closed) return this.data.endedAfterClose(out);
    if (out.status === 'written') return this.ref.close('added');
    if (out.status === 'refused') return this.ref.close('refused');
    if (out.status === 'error') {
      this.error.set(out.message);
    } else {
      await this.data.reload();
      if (this.closed) return this.data.endedAfterClose(out);
      this.list.set(out.list);
      this.about.set(this.data.about());
      this.changed.set(true);
    }
    this.busy.set(false);
  }
}

/** Opens the review: the large plain dialog (a sheet on phones), focus on the primary; the page places focus on close. */
export function openOwnDeckDialog(dialog: MatDialog, data: OwnDeckDialogData): MatDialogRef<OwnDeckDialog, OwnDeckDialogResult> {
  return dialog.open<OwnDeckDialog, OwnDeckDialogData, OwnDeckDialogResult>(
    OwnDeckDialog,
    dialogConfig('large', { data, autoFocus: '.own-deck-confirm', restoreFocus: false }),
  );
}
