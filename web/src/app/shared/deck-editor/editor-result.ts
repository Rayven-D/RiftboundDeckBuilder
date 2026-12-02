import { Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { CardArt } from '../deck/card-art';
import { Icon } from '../icon';
import { StatusLabel } from '../status-label';

/** What one result tile shows (SPEC-006 DECK-125; Brief H-706 B5). */
export interface EditorResultView {
  readonly cardKey: string;
  readonly name: string;
  readonly imageUrl: string | null;
  readonly landscape: boolean;
  /** Copies already in the draft, any zone (badge hidden at 0). */
  readonly inDeck: number;
  /** "Own 3 · 2 in deck · 1 free" / "Not owned". */
  readonly ownership: string;
  /** "Add Ion Arc to Main Deck". */
  readonly addLabel: string;
  /** "Banned" under the name when banned in the draft's format; null otherwise. */
  readonly banned: string | null;
}

/**
 * The result's accessible name (DECK-146, DECK-147; SPEC-006 AC 65): the name, "Banned" when banned, the ownership
 * text as a list ("Own 6 · 2 in deck" → "Own 6, 2 in deck"), then ", in deck" when the draft holds the card. The compact phone tile
 * shows neither the name nor that text, so the name carries both.
 */
export function resultAccessibleName(r: Pick<EditorResultView, 'name' | 'ownership' | 'inDeck' | 'banned'>): string {
  const parts = [r.name];
  if (r.banned) parts.push(r.banned);
  parts.push(...r.ownership.split(' · '));
  if (r.inDeck > 0) parts.push('in deck');
  return parts.join(', ');
}

/**
 * `app-editor-result` (Brief H-706 B5): a full-colour result tile in the deck editor, never darkened or filled
 * (RJ, DECK-125). The body (art and name) opens Card details; Add is a separate button after it.
 *
 * H-789 (Brief H-786 §3.1, §3.5): DECK-146 an "In deck" badge (accent pill with a check, bottom-left of the art, a
 * badge and not a ribbon, apart from `×n`) while the draft holds the card; DECK-147 at 40rem and below the compact
 * tile: art with its badges and a full-width 44 px icon-only Add, no name or ownership line.
 */
@Component({
  selector: 'app-editor-result',
  imports: [CardArt, Icon, StatusLabel],
  template: `
    @let r = result();
    <button type="button" class="body" aria-haspopup="dialog" [attr.aria-label]="label()" (click)="details.emit()">
      <span class="art">
        <app-card-art [name]="r.name" state="full" [fill]="1" [imageUrl]="r.imageUrl" [landscape]="r.landscape" decorative />
        @if (r.inDeck > 0) {
          <span class="badge" [class.bump]="bump()" aria-hidden="true">×{{ r.inDeck }}</span>
          <!-- DECK-146: appears and goes with the draft, no animation. -->
          <span class="in-deck" aria-hidden="true"><app-icon name="check" />In deck</span>
        }
      </span>
      <span class="name" aria-hidden="true">{{ r.name }}</span>
    </button>
    @if (r.banned; as b) {
      <app-status-label variant="banned" [text]="b" />
    }
    <p class="own" aria-hidden="true">{{ r.ownership }}</p>
    <button type="button" class="add" [attr.aria-label]="r.addLabel" (click)="add.emit()"><app-icon name="add" /><span class="add-text">Add</span></button>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
      min-width: 0;
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
      border-radius: var(--radius-sm);
    }
    .art {
      position: relative;
      display: block;
    }
    .badge {
      position: absolute;
      top: var(--space-1);
      right: var(--space-1);
      z-index: 2;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: 20px;
      min-width: 28px;
      padding: 0 var(--space-1);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      background: var(--color-surface-raised);
      box-shadow: var(--shadow-rest);
      color: var(--color-text);
      font-size: var(--font-size-xs);
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .badge.bump {
      animation: bump var(--dur-fast) var(--ease-out);
    }
    @keyframes bump {
      50% {
        transform: scale(1.15);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .badge.bump {
        animation: none;
      }
    }
    /* DECK-146 (Brief H-786 §3.5): 20 px, 12 px weight 600, accent fill with its contrast label (5.81:1 dark, 5.47:1
       light), 4 px in from the art's bottom-left so it never covers the printed name or cost at the top. */
    .in-deck {
      position: absolute;
      bottom: 4px;
      left: 4px;
      z-index: 2;
      display: inline-flex;
      align-items: center;
      gap: 2px;
      max-width: calc(100% - 8px);
      height: 20px;
      padding: 0 6px 0 4px;
      overflow: hidden;
      border-radius: var(--radius-sm);
      background: var(--color-accent);
      color: var(--color-accent-contrast);
      font-size: var(--font-size-xs);
      font-weight: 600;
      line-height: 1;
      white-space: nowrap;
    }
    .in-deck app-icon {
      flex: none;
      font-size: 14px;
    }
    @media (forced-colors: active) {
      .in-deck {
        border: 1px solid CanvasText;
      }
    }
    .name {
      display: -webkit-box;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      font-size: var(--font-size-sm);
      font-weight: 600;
      line-height: 1.3;
    }
    .own {
      margin: 0;
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
    }
    .add {
      display: inline-flex;
      align-items: center;
      align-self: flex-start;
      gap: var(--space-1);
      min-height: 44px;
      padding: 0 var(--space-2);
      border: 0;
      border-radius: var(--radius-sm);
      background: none;
      color: var(--color-accent-text, var(--color-accent));
      font: inherit;
      font-size: var(--font-size-sm);
      font-weight: 600;
      cursor: pointer;
    }
    .add:hover {
      background: var(--color-surface-raised);
    }
    /* DECK-147 (R-03; Brief H-786 §3.1): the compact phone tile: the art (whole tile width) and under it a 44 px,
       full-width, outlined icon-only Add; the name, ban and ownership lines are in the accessible names and the
       details. */
    @media (max-width: 40rem) {
      .name,
      .own,
      app-status-label,
      .add-text {
        display: none;
      }
      .add {
        align-self: stretch;
        justify-content: center;
        border: 1px solid var(--color-border-strong);
        font-size: 20px;
      }
    }
  `,
})
export class EditorResult {
  readonly result = input.required<EditorResultView>();
  readonly add = output<void>();
  readonly details = output<void>();
  protected readonly label = computed(() => resultAccessibleName(this.result()));

  /** The badge bumps when the count goes up (Brief H-706 B5). */
  protected readonly bump = signal(false);
  private last = -1;

  constructor() {
    effect(() => {
      const n = this.result().inDeck;
      untracked(() => {
        if (this.last >= 0 && n > this.last) {
          this.bump.set(false);
          queueMicrotask(() => this.bump.set(true));
        }
        this.last = n;
      });
    });
  }
}
