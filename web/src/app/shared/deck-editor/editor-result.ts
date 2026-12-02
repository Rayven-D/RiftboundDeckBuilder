import { Component, effect, input, output, signal, untracked } from '@angular/core';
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
 * `app-editor-result` (Brief H-706 B5): a full-colour result tile in the deck editor, never darkened or filled
 * (RJ, DECK-125). The body (art and name) opens Card details; Add is a separate button after it.
 */
@Component({
  selector: 'app-editor-result',
  imports: [CardArt, Icon, StatusLabel],
  template: `
    @let r = result();
    <button type="button" class="body" [attr.aria-label]="r.name + ', card details'" (click)="details.emit()">
      <span class="art">
        <app-card-art [name]="r.name" state="full" [fill]="1" [imageUrl]="r.imageUrl" [landscape]="r.landscape" decorative />
        @if (r.inDeck > 0) {
          <span class="badge" [class.bump]="bump()" aria-hidden="true">×{{ r.inDeck }}</span>
        }
      </span>
      <span class="name">{{ r.name }}</span>
    </button>
    @if (r.banned; as b) {
      <app-status-label variant="banned" [text]="b" />
    }
    <p class="own">
      {{ r.ownership }}@if (r.inDeck > 0) {
        <span class="visually-hidden">, {{ r.inDeck }} in this deck</span>
      }
    </p>
    <button type="button" class="add" [attr.aria-label]="r.addLabel" (click)="add.emit()"><app-icon name="add" />Add</button>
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
    @media (max-width: 40rem) {
      .add {
        align-self: stretch;
        justify-content: center;
      }
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
  `,
})
export class EditorResult {
  readonly result = input.required<EditorResultView>();
  readonly add = output<void>();
  readonly details = output<void>();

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
