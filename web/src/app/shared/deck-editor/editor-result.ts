import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { CountBadge } from '../collection/count-badge';
import { CardArt } from '../deck/card-art';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { StatusLabel } from '../status-label';
import type { AddBlock } from './guided-deck';

/** SPEC-006 DECK-157 to DECK-161 (H-1829): what the tile adds in the guided New deck. */
export interface GuideTile {
  /** `choose`: Legend and champion; `toggle`: Add / Remove (battlefields); `split`: Add, then − and +. */
  readonly mode: 'choose' | 'toggle' | 'split';
  /** `choose`: the chosen card; `toggle`: the battlefield is in the deck. */
  readonly on: boolean;
  /** `split`: the copies in this step's zone (the ×n badge and what − lowers). */
  readonly count: number;
  /** DECK-159: why one more can't be added; null = it can. */
  readonly block: AddBlock | null;
  readonly banSoon: boolean;
  /** DECK-160 (f), DECK-161 (a): the one line under the art on phones; null = ownership not known. */
  readonly phoneLine: string | null;
  /** Phones: two across with the name (Legend, Chosen Champion, Battlefields). */
  readonly named: boolean;
}

/** What one result tile shows (SPEC-006 DECK-125; Brief H-706 B5). */
export interface EditorResultView {
  readonly cardKey: string;
  readonly name: string;
  readonly imageUrl: string | null;
  readonly landscape: boolean;
  /** Copies already in the draft, any zone (badge hidden at 0). */
  readonly inDeck: number;
  /** ["Own 3", "2 in deck", "1 free"] / ["Not owned"] (DECK-125 v0.36: the first part text, the rest chips). */
  readonly ownership: readonly string[];
  /** "Add Ion Arc to Main Deck". */
  readonly addLabel: string;
  /** "Banned" under the name when banned in the draft's format; null otherwise. */
  readonly banned: string | null;
  /** The guided New deck's tile; absent = the full editor's. */
  readonly guide?: GuideTile;
}

/**
 * The result's accessible name (DECK-146, DECK-147; SPEC-006 AC 65): the name, "Banned" when banned, the ownership
 * text parts as a list ("Own 6, 2 in deck"), then ", in deck" when the draft holds the card. The compact phone tile
 * shows neither the name nor that text, so the name carries both.
 */
export function resultAccessibleName(r: Pick<EditorResultView, 'name' | 'ownership' | 'inDeck' | 'banned' | 'guide'>): string {
  const parts = [r.name];
  if (r.banned) parts.push(r.banned);
  if (r.guide?.banSoon) parts.push('Ban soon');
  parts.push(...r.ownership);
  if (r.guide?.mode === 'choose') {
    if (r.guide.on) parts.push('chosen');
  } else if (r.inDeck > 0) parts.push('in deck');
  return parts.join(', ');
}

let nextReason = 0;

/**
 * `app-editor-result` (Brief H-706 B5): a full-colour result tile in the deck editor, never darkened or filled
 * (RJ, DECK-125). The body (art and name) opens Card details; Add is a separate button after it.
 *
 * H-789 (Brief H-786 §3.1, §3.5): DECK-146 an "In deck" badge (accent pill with a check, bottom-left of the art, a
 * badge and not a ribbon, apart from `×n`) while the draft holds the card (H-1200: `×n` is the shared `app-count-badge`, at the
 * bottom right stacked above the pill, COLL-125); DECK-147 at 40rem and below the compact
 * tile: art with its badges and a full-width 44 px icon-only Add, no name or ownership line.
 *
 * H-1829 (DECK-157 to DECK-161): with `result.guide` it is the guided New deck's tile: Choose / Chosen, Add / Remove, or
 * Add that becomes − and +, a word in place of the plus at a limit, and one line under the art on phones.
 */
@Component({
  selector: 'app-editor-result',
  imports: [CardArt, CountBadge, Icon, MetaChip, StatusLabel],
  template: `
    @let r = result();
    <button type="button" class="body" aria-haspopup="dialog" [attr.aria-label]="label()" (click)="details.emit()">
      <span class="art">
        <app-card-art [name]="r.name" state="full" [fill]="1" [imageUrl]="r.imageUrl" [landscape]="r.landscape" decorative />
        @if (r.guide; as g) {
          @if (g.mode === 'split' && g.count > 0) {
            <app-count-badge [count]="g.count" [from]="1" [bump]="bump()" />
          }
          @if (g.mode === 'choose' ? g.on : r.inDeck > 0) {
            <span class="in-deck" aria-hidden="true"><app-icon name="check" />{{ g.mode === 'choose' ? 'Chosen' : 'In deck' }}</span>
          }
        } @else if (r.inDeck > 0) {
          <!-- DECK-125 / COLL-125: the shared ×n badge, from 1 copy, bottom right stacked above the pill (DECK-146). -->
          <app-count-badge [count]="r.inDeck" [from]="1" [bump]="bump()" />
          <!-- DECK-146: appears and goes with the draft, no animation. -->
          <span class="in-deck" aria-hidden="true"><app-icon name="check" />In deck</span>
        }
      </span>
      <span class="name" aria-hidden="true">{{ r.name }}</span>
    </button>
    @if (r.banned; as b) {
      <app-status-label variant="banned" [text]="b" />
    }
    @if (r.guide?.banSoon) {
      <app-status-label variant="upcoming" text="Ban soon" />
    }
    <p class="own chip-row" aria-hidden="true">{{ r.ownership[0] }}@for (o of r.ownership.slice(1); track $index) {<app-meta-chip [text]="o" [lead]="false" />}</p>
    @if (r.guide; as g) {
      @if (g.phoneLine) {
        <p class="own-phone" aria-hidden="true">{{ g.phoneLine }}</p>
      }
      @if (g.block; as b) {
        <span hidden [id]="reasonId">{{ b.text }}</span>
      }
      <div class="acts">
        @if (g.mode === 'split' && g.count > 0) {
          <button type="button" class="act minus" [attr.aria-label]="'Remove one ' + r.name" (click)="less(g.count)"><app-icon name="remove" /></button>
        }
        <!-- One element for Add and +, so focus stays on it when − appears beside it (DECK-159). -->
        <button
          #plus
          type="button"
          class="act plus"
          [class.act--on]="g.on"
          [attr.aria-label]="actLabel()"
          [attr.aria-disabled]="g.block || (g.mode === 'choose' && g.on) ? 'true' : null"
          [attr.aria-describedby]="g.block ? reasonId : null"
          (click)="press()"
        >
          @if (g.mode === 'choose') {
            {{ g.on ? 'Chosen' : 'Choose' }}
          } @else if (g.mode === 'toggle' && g.on) {
            Remove
          } @else if (g.block) {
            {{ g.block.word }}
          } @else {
            <app-icon name="add" />
            @if (g.count === 0) {
              <span>Add</span>
            }
          }
        </button>
      </div>
    } @else {
      <button type="button" class="add" [attr.aria-label]="r.addLabel" (click)="add.emit()"><app-icon name="add" /><span class="add-text">Add</span></button>
    }
  `,
  host: { '[class.guide]': '!!result().guide', '[class.guide--named]': '!!result().guide?.named' },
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
      /* COLL-125 (b) / DECK-146 overlay rule: ×n shows only with the "In deck" pill (20 px, 4 px in), so its bottom
         edge is at 28 px (24 px lift + 4 px); the pill keeps its place. */
      --count-badge-lift: 24px;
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
      column-gap: var(--space-1);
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
    /* DECK-157 to DECK-161 (H-1829): the guided New deck's buttons, each at least 44 px. */
    .acts {
      display: flex;
      gap: 2px;
      margin-top: auto;
    }
    .act {
      display: inline-flex;
      flex: 1 1 44px;
      align-items: center;
      justify-content: center;
      gap: var(--space-1);
      min-width: 44px;
      min-height: 44px;
      padding: 0 var(--space-1);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-control);
      background: none;
      color: var(--color-accent-text);
      font: inherit;
      font-size: var(--font-size-sm);
      font-weight: 600;
      cursor: pointer;
    }
    .act app-icon {
      font-size: 20px;
    }
    .act:hover {
      background: var(--color-surface-raised);
    }
    .act[aria-disabled='true'] {
      background: none;
      color: var(--color-text-muted);
      cursor: default;
    }
    .own-phone {
      display: none;
      margin: 0;
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
    }
    @media (max-width: 40rem) {
      .own-phone {
        display: block;
      }
      :host(.guide) app-status-label {
        display: inline-flex;
      }
      :host(.guide--named) .name {
        display: -webkit-box;
      }
    }
  `,
})
export class EditorResult {
  readonly result = input.required<EditorResultView>();
  readonly add = output<void>();
  readonly details = output<void>();
  /** The guide's −. */
  readonly dec = output<void>();
  protected readonly reasonId = `add-reason-${++nextReason}`;
  private readonly plus = viewChild<ElementRef<HTMLButtonElement>>('plus');
  private readonly injector = inject(Injector);
  /** DECK-168: "Choose X", "Add X to Main Deck", "Add one X", "Remove X". */
  protected readonly actLabel = computed(() => {
    const r = this.result();
    const g = r.guide;
    if (g?.mode === 'choose') return g.on ? `Chosen, ${r.name}` : `Choose ${r.name}`;
    if (g?.mode === 'toggle' && g.on) return `Remove ${r.name}`;
    return g && g.count > 0 ? `Add one ${r.name}` : r.addLabel;
  });
  protected readonly label = computed(() => resultAccessibleName(this.result()));

  /** The badge bumps when the count goes up (Brief H-706 B5). */
  protected readonly bump = signal(false);
  private last = -1;

  constructor() {
    effect(() => {
      const n = this.result().guide?.count ?? this.result().inDeck;
      untracked(() => {
        if (this.last >= 0 && n > this.last) {
          this.bump.set(false);
          queueMicrotask(() => this.bump.set(true));
        }
        this.last = n;
      });
    });
  }

  /** Add, +, Choose or Remove. At a limit the page shows the reason (DECK-159); the chosen card's button does nothing. */
  protected press(): void {
    const g = this.result().guide;
    if (g?.mode === 'choose' && g.on) return;
    if (g?.mode === 'toggle' && g.on) this.dec.emit();
    else this.add.emit();
  }

  /** −; when the last copy goes, so does this button, and focus moves to Add. */
  protected less(count: number): void {
    this.dec.emit();
    if (count <= 1) afterNextRender(() => this.plus()?.nativeElement.focus(), { injector: this.injector });
  }
}
