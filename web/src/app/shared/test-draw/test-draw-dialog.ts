import { Component, computed, inject, InjectionToken, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose } from '@angular/material/dialog';
import { displayName } from '../../core/cards/display-names';
import { drawHand, drawPile, HAND_SIZE, mulligan, mulliganLimit, type DrawCard, type RandomSource } from '../../core/decks/test-draw';
import { CardArt } from '../deck/card-art';
import { DialogShell } from '../dialog/dialog-shell';
import { Icon } from '../icon';
import type { TestDrawData } from './open-test-draw';

/** The shuffle's random source; tests give a fixed one. */
export const TEST_DRAW_RANDOM = new InjectionToken<RandomSource>('TEST_DRAW_RANDOM', {
  providedIn: 'root',
  factory: () => Math.random,
});

/** SPEC-023 DRAW-013 (*default, proposed*). */
export const TEST_DRAW_TEXT = {
  choose: (limit: number) => `Choose ${limit === 1 ? '1 card' : `up to ${limit} cards`} to mulligan.`,
  full: (limit: number) => `${limit} chosen. Unselect ${limit === 1 ? 'it' : 'one'} to choose another.`,
  nothingLeft: 'No cards left in the deck to mulligan.',
  used: 'Mulligan used. One per hand.',
  tooFew: `Add at least ${HAND_SIZE} Main Deck cards to test a draw. The Chosen Champion doesn't count.`,
  energy: (n: number | null | undefined) => (n == null ? 'Energy unknown' : `Energy ${n}`),
  newHand: (names: readonly string[]) => `New hand: ${names.join('; ')}.`,
  drew: (names: readonly string[]) => `Drew ${names.join('; ')}.`,
} as const;

/** SPEC-023 (RJ 2026-12-24): "Test draw": 4 random Main Deck cards, one mulligan of up to 2, and New draw. Saves nothing. */
@Component({
  selector: 'app-test-draw-dialog',
  imports: [CardArt, DialogShell, Icon, MatButton, MatDialogClose],
  template: `
    <app-dialog-shell title="Test draw">
      @if (hand()) {
        <!-- First, not last: absolutely placed after long content it would give the sheet a second scroll area. -->
        <p class="visually-hidden" role="status">{{ status() }}</p>
        <p class="hint" id="test-draw-hint">{{ hint() }}</p>
        <ul class="hand" role="list">
          @for (c of cards(); track c.id) {
            <li>
              <button
                type="button"
                class="card"
                [class.card--chosen]="chosen().has(c.id)"
                [attr.aria-label]="c.name + ', ' + c.energy"
                [attr.aria-pressed]="chosen().has(c.id)"
                [attr.aria-disabled]="canToggle(c.id) ? null : 'true'"
                [attr.aria-describedby]="canToggle(c.id) ? null : 'test-draw-hint'"
                (click)="toggle(c.id)"
              >
                <span class="frame">
                  <app-card-art [name]="c.name" state="full" [fill]="1" [imageUrl]="c.imageUrl" [landscape]="false" decorative eager />
                  @if (chosen().has(c.id)) {
                    <app-icon name="check_circle" class="check" />
                  }
                </span>
                <span class="energy">{{ c.energy }}</span>
              </button>
            </li>
          }
        </ul>
      } @else {
        <p class="hint">{{ text.tooFew }}</p>
      }
      <ng-container dialogActions>
        <button matButton type="button" mat-dialog-close>Close</button>
        @if (hand()) {
          <button matButton="outlined" type="button" (click)="newDraw()">New draw</button>
          <button matButton="filled" type="button" disabledInteractive [disabled]="chosen().size === 0" (click)="mulligan()">Mulligan</button>
        }
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .hint {
      margin: 0 0 var(--space-3);
    }
    /* DRAW-015: four across; two by two on phones, so the art stays readable. */
    .hand {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: var(--space-3);
      margin: 0;
      /* Room for the focus ring inside the scrolling content. */
      padding: 4px;
      list-style: none;
    }
    @media (max-width: 40rem) {
      .hand {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        /* H-2142: in a low window (a phone browser with its bars showing) both rows' energies still show. 290px is all but
           the pictures, 20px the gap and padding across; from about 740px high at 390 wide this limits nothing. */
        max-width: max(240px, calc((100dvh - 290px) * var(--card-aspect-ratio) + 20px));
        margin-inline: auto;
      }
      /* Material caps a phone dialog's content at 65vh, which cut off the second row's energy; the sheet's own height
         (OWN-163) is the limit here. */
      :host ::ng-deep .mat-mdc-dialog-content {
        max-height: none;
        min-height: 0;
      }
      /* 320 px wide: the three actions may take two rows. */
      :host ::ng-deep .mat-mdc-dialog-actions {
        row-gap: var(--space-2);
      }
    }
    .card {
      display: block;
      width: 100%;
      padding: 0;
      border: 0;
      border-radius: var(--radius-md);
      background: none;
      color: inherit;
      font: inherit;
      text-align: center;
      cursor: pointer;
    }
    .card[aria-disabled='true'] {
      cursor: default;
    }
    .frame {
      position: relative;
      display: block;
      border-radius: var(--radius-md);
    }
    .card--chosen .frame {
      box-shadow: 0 0 0 3px var(--color-accent);
    }
    @media (forced-colors: active) {
      .card--chosen .frame {
        outline: 3px solid Highlight;
      }
    }
    .check {
      position: absolute;
      top: 50%;
      left: 50%;
      border-radius: 50%;
      background: var(--color-surface);
      color: var(--color-accent-text);
      font-size: 40px;
      transform: translate(-50%, -50%);
    }
    .energy {
      display: block;
      margin-top: var(--space-2);
      font-size: var(--font-size-md);
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class TestDrawDialog {
  private readonly data = inject<TestDrawData>(MAT_DIALOG_DATA);
  private readonly random = inject(TEST_DRAW_RANDOM);
  private readonly pile = drawPile(this.data.main);

  protected readonly text = TEST_DRAW_TEXT;
  protected readonly hand = signal(drawHand(this.pile, this.random));
  /** The ids chosen for the mulligan. */
  protected readonly chosen = signal<ReadonlySet<number>>(new Set());
  /** DRAW-014: what a screen reader hears after New draw and Mulligan. */
  protected readonly status = signal('');

  protected readonly cards = computed(() =>
    (this.hand()?.cards ?? []).map((c) => {
      const card = this.data.catalog?.cards[c.cardKey];
      return {
        id: c.id,
        name: this.nameOf(c),
        energy: TEST_DRAW_TEXT.energy(card?.stats.energy),
        imageUrl: (card && this.data.catalog?.printings[card.defaultPrintingId]?.art.thumbnailUrl) ?? null,
      };
    }),
  );
  private readonly limit = computed(() => {
    const h = this.hand();
    return h ? mulliganLimit(h) : 0;
  });
  protected readonly hint = computed(() => {
    if (this.hand()?.mulliganed) return TEST_DRAW_TEXT.used;
    const limit = this.limit();
    if (limit === 0) return TEST_DRAW_TEXT.nothingLeft;
    return this.chosen().size < limit ? TEST_DRAW_TEXT.choose(limit) : TEST_DRAW_TEXT.full(limit);
  });

  protected canToggle(id: number): boolean {
    return this.chosen().has(id) || this.chosen().size < this.limit();
  }

  protected toggle(id: number): void {
    if (!this.canToggle(id)) return;
    const next = new Set(this.chosen());
    if (!next.delete(id)) next.add(id);
    this.chosen.set(next);
  }

  protected newDraw(): void {
    const next = drawHand(this.pile, this.random);
    this.hand.set(next);
    this.chosen.set(new Set());
    this.status.set(TEST_DRAW_TEXT.newHand((next?.cards ?? []).map((c) => this.nameOf(c))));
  }

  protected mulligan(): void {
    const before = this.hand();
    if (!before || this.chosen().size === 0) return; // disabledInteractive still sends the press
    const next = mulligan(before, this.chosen());
    this.hand.set(next);
    this.chosen.set(new Set());
    this.status.set(TEST_DRAW_TEXT.drew(next.cards.filter((c) => !before.cards.includes(c)).map((c) => this.nameOf(c))));
  }

  private nameOf(c: DrawCard): string {
    const card = this.data.catalog?.cards[c.cardKey];
    return card ? displayName(card) : c.name;
  }
}
