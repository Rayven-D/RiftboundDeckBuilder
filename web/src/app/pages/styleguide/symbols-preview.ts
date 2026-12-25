import { Component } from '@angular/core';
import { CardSymbolIcon } from '../../shared/card-text/card-symbol';
import { SYMBOL_NAMES } from '../../shared/card-text/card-symbols';
import { CardText } from '../../shared/card-text/card-text';
import { KeywordTag } from '../../shared/card-text/keyword-tag';

/** Invented lines, one for each way a keyword and its costs can sit in card text. */
const TEXTS: readonly { label: string; text: string }[] = [
  { label: 'Pointed end', text: '[Reaction][>] [T]: Draw 1.' },
  { label: 'Joined pair', text: '[Level 6][>][>>] [Reaction][>] [T]: Draw 2.' },
  { label: 'Cost inside a tag', text: '[Repeat] [1][C]' },
  { label: 'Cost outside', text: '[Accelerate] (You may pay [1][C] to have me enter ready.)' },
];

/** Styleguide: every card symbol, energy circles, and keyword tags in card text (Brief H-1791 section 3). */
@Component({
  selector: 'app-styleguide-symbols',
  imports: [CardSymbolIcon, CardText, KeywordTag],
  template: `
    <section class="sg-symbols" aria-labelledby="sg-symbols-title">
      <h2 id="sg-symbols-title" class="zone">Card symbols and keyword tags</h2>

      <h3 class="sub">Symbols</h3>
      <ul class="items symbols">
        @for (s of symbols; track s.name) {
          <li><app-card-symbol [draw]="s.name" />{{ s.label }}</li>
        }
      </ul>

      <h3 class="sub">Energy circles</h3>
      <ul class="items energy">
        @for (n of energies; track n) {
          <li><app-card-symbol [draw]="n" />{{ n }} energy</li>
        }
      </ul>

      <h3 class="sub">Keyword tags, one for each color</h3>
      <ul class="items tags">
        @for (t of tags; track t.id) {
          <li><app-keyword-tag [label]="t.label" [keywordId]="t.id" />{{ t.group }}</li>
        }
      </ul>

      <h3 class="sub">Card text</h3>
      <dl class="texts">
        @for (t of texts; track t.label) {
          <dt>{{ t.label }}</dt>
          <dd><app-card-text [text]="t.text" [domains]="domains" /></dd>
        }
      </dl>
    </section>
  `,
  styles: `
    .sg-symbols {
      margin-top: 2rem;
    }
    .zone {
      margin: 0 0 var(--space-3);
      padding-bottom: var(--space-1);
      border-bottom: 1px solid var(--color-border);
      font-size: var(--font-size-md);
    }
    .sub {
      margin: var(--space-4) 0 var(--space-2);
      font-size: var(--font-size-sm);
    }
    .items {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-4);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .items app-card-symbol,
    .items app-keyword-tag {
      margin-right: var(--space-2);
    }
    .texts {
      margin: 0;
    }
    .texts dt {
      font-size: var(--font-size-sm);
      color: var(--color-text-muted);
    }
    .texts dd {
      margin: 0 0 var(--space-3);
    }
  `,
})
export class StyleguideSymbols {
  protected readonly symbols = SYMBOL_NAMES.map((name) => ({
    name,
    label: name === 'any' ? 'Any domain' : name[0].toUpperCase() + name.slice(1),
  }));
  protected readonly energies = [0, 1, 9, 10, 12];
  protected readonly tags = [
    { id: 'hidden', label: 'Hidden', group: 'Timing' },
    { id: 'shield', label: 'Shield 3', group: 'Combat' },
    { id: 'deflect', label: 'Deflect', group: 'Ongoing' },
    { id: 'stun', label: 'Stun', group: 'Other' },
  ];
  protected readonly texts = TEXTS;
  /** What `[C]` stands for in the sample lines. */
  protected readonly domains = ['fury'];
}
