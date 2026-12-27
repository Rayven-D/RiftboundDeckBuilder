import { Component, computed, input } from '@angular/core';
import { type CardTextPiece, cardTextPieces } from './card-text-pieces';
import { KeywordTag } from './keyword-tag';
import { SymbolRun } from './symbol-run';

/** A piece and how it sits beside its neighbors. */
type PieceView = CardTextPiece & {
  /** A text piece without what its neighbors keep. */
  text: string;
  /** The marks touching a tag or symbol ("+", "(", a comma), on one line with it (Brief H-1791 §6). */
  lead: string;
  trail: string;
  /** Two pieces that touch and would read as one word: a hidden space goes between them (SYM-011). */
  space: boolean;
  /** A bracket, letter or punctuation mark touches this side. */
  touchStart: boolean;
  touchEnd: boolean;
};

/** Neither a space, a letter nor a digit. */
const MARKS_BEFORE = /[^\s\p{L}\p{N}]+$/u;
const MARKS_AFTER = /^[^\s\p{L}\p{N}]+/u;

function pieceViews(pieces: readonly CardTextPiece[]): PieceView[] {
  /** Marks go to the tag or symbol before them, then to the one after them. */
  const split = pieces.map((piece, i) => {
    if (piece.kind !== 'text') return { trail: '', text: '', lead: '' };
    const trail = i > 0 ? (MARKS_AFTER.exec(piece.raw)?.[0] ?? '') : '';
    const rest = piece.raw.slice(trail.length);
    const lead = i < pieces.length - 1 ? (MARKS_BEFORE.exec(rest)?.[0] ?? '') : '';
    return { trail, text: rest.slice(0, rest.length - lead.length), lead };
  });
  return pieces.map((piece, i) => {
    const before = pieces[i - 1];
    const next = pieces[i + 1];
    return {
      ...piece,
      text: split[i].text,
      lead: split[i - 1]?.lead ?? '',
      trail: split[i + 1]?.trail ?? '',
      space: !!before && before.kind !== 'text' && piece.kind !== 'text',
      touchStart: before?.kind === 'text' && /\S$/.test(before.raw),
      touchEnd: next?.kind === 'text' && /^\S/.test(next.raw),
    };
  });
}

/**
 * SPEC-022 SYM-001: a card's rules text or a keyword reminder, with its keywords as tags and its tokens as symbols
 * (token text without symbols). Everything is a text binding, never markup. The template is written tight: a space or
 * line break in it would be shown and copied.
 */
@Component({
  selector: 'app-card-text',
  imports: [KeywordTag, SymbolRun],
  template: `@for (p of view(); track $index) {@if (p.space) {<span class="visually-hidden sr-zero join">{{ ' ' }}</span>}@if (p.kind === 'text') {<ng-container>{{ p.text }}</ng-container>} @else {<span class="keep">{{ p.lead }}@if (p.kind === 'symbols') {<app-symbol-run [symbols]="p.symbols" [class.touch-start]="p.touchStart" [class.touch-end]="p.touchEnd" />} @else {<app-keyword-tag [label]="p.label" [keywordId]="p.keywordId" [costs]="p.costs" [point]="p.point" [joined]="p.joined" [after]="p.after" />}{{ p.trail }}</span>}}`,
  host: { '[class.tagged]': 'tagged()' },
  styles: `
    :host {
      display: block;
      white-space: pre-line;
    }
    /* One line height for the whole text, so its lines are evenly spaced. */
    :host(.tagged) {
      line-height: 1.75;
    }
    .keep {
      white-space: nowrap;
    }
    /* A line may break at the hidden space between joined tags. */
    .join {
      white-space: normal;
    }
  `,
})
export class CardText {
  readonly text = input.required<string | null | undefined>();
  /** The open card's domains (`[C]`, SYM-004). */
  readonly domains = input<readonly string[] | null>();

  protected readonly view = computed(() => pieceViews(cardTextPieces(this.text(), this.domains())));
  protected readonly tagged = computed(() => this.view().some((p) => p.kind === 'tag'));
}
