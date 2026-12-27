import { Component, input, output } from '@angular/core';
import { Icon } from '../icon';

/** One tag of the step chain; what it says is worked out by its host (DECK-154). */
export interface GuideChainStep<T extends string = string> {
  readonly id: T;
  readonly number: number;
  /** The short name on the tag. */
  readonly name: string;
  readonly done: boolean;
  /** Can't be opened yet. */
  readonly off: boolean;
  readonly current: boolean;
  readonly look: 'off' | 'current' | 'done' | 'next' | 'todo';
  /** The button's accessible name. */
  readonly label: string;
}

/**
 * `app-guide-chain` (SPEC-006 DECK-154; Brief H-1829 A1; Brief H-2000 §4): the chain of step tags of the guided New deck,
 * plain data in, no services, so Home can show it too. Use it on the host's own `nav`. The host sets two things around
 * it: a container named `guide` (`container: guide / inline-size`), whose width decides which names show, and
 * `--tag-green`, the current tag's color.
 */
@Component({
  // An attribute, so the host's nav (sticky in New deck) stays the chain's one box.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: '[app-guide-chain]',
  imports: [Icon],
  template: `
    <ol>
      @for (s of steps(); track s.id) {
        <li [class.at]="s.current">
          <button
            type="button"
            [class]="'tag tag--' + s.look"
            [attr.data-step]="s.id"
            [attr.aria-label]="s.label"
            [attr.aria-current]="s.current ? 'step' : null"
            [attr.aria-disabled]="s.off ? 'true' : null"
            [attr.aria-describedby]="s.off ? offReasonId() : null"
            (click)="open.emit(s.id)"
          >
            <span class="shape" aria-hidden="true"></span>
            @if (s.done) {
              <app-icon name="check" />
            } @else if (s.look === 'next') {
              <app-icon name="chevron_right" />
            } @else {
              <span class="number">{{ s.number }}</span>
            }
            <span class="step-name">{{ s.name }}</span>
          </button>
        </li>
      }
    </ol>
  `,
  styleUrl: './guide-chain.scss',
})
export class GuideChain<T extends string = string> {
  readonly steps = input.required<readonly GuideChainStep<T>[]>();
  /** The id of the text that says why an `off` step can't be opened; null = none. */
  readonly offReasonId = input<string | null>(null);
  /** A tag was pressed, an `off` one too: the host decides. */
  readonly open = output<T>();
}
