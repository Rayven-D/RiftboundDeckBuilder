import { Component, inject, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { SignInPanel } from '../../core/sync/sign-in-panel';
import { GuestLoad } from '../collection/guest-load';
import { DeckEditor } from './deck-editor';

/**
 * `/decks/:id/edit` and `/decks/new` (SPEC-006 DECK-110, DECK-124). Behind the SYNC-009 gate like Deck detail: while
 * the gate is not open it shows the page header and the sign-in panel and does not create `DeckEditor`, so nothing is
 * read. `id` is absent on `/decks/new`.
 */
@Component({
  selector: 'app-deck-editor-page',
  imports: [DeckEditor, GuestLoad, RouterLink, SignInPanel],
  template: `
    @if (gate.content()) {
      <app-deck-editor [deckId]="id() ?? null" [stepParam]="step()" [editorParam]="editor()" />
    } @else {
      <header class="page-header">
        <p class="page-eyebrow"><a routerLink="/decks">&larr; Decks</a></p>
        <h1>{{ id() ? 'Edit cards' : 'New deck' }}</h1>
      </header>
      <app-sign-in-panel><app-guest-load /></app-sign-in-panel>
    }
  `,
})
export class DeckEditorPage {
  /** Bound from the `:id` route parameter (withComponentInputBinding); undefined on `/decks/new`. */
  readonly id = input<string | undefined>(undefined);
  /** `?step=` and `?editor=full` (DECK-153, H-1829): the guide's step, and the full editor chosen by hand. */
  readonly step = input<string | undefined>(undefined);
  readonly editor = input<string | undefined>(undefined);
  protected readonly gate = inject(SignInGate);
  private readonly deckEditor = viewChild(DeckEditor);

  /** DECK-120: the leave warning for every in-app route away from the editor. */
  canLeave(): Promise<boolean> | boolean {
    return this.deckEditor()?.canLeave() ?? true;
  }
}
