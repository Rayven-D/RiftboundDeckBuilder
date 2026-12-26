import { signal, type Signal } from '@angular/core';
import type { CollectionCatalogView, UserDeck } from '../../core/decks';
import type { DeckStats } from '../../core/decks/deck-stats';
import { emptyFilters, type CardFilters } from '../search/card-search';
import type { StoredTags } from '../storage/records';
import type { EditorLegality } from './editor-legality';
import type { EditorCardData } from './editor-sheets';
import type { CardStep, GuideRules, GuideStep } from './guided-deck';

/** What the user owns; null in `GuideHost.ownership` when the collection can't be read (DECK-167). */
export interface GuideOwned {
  /** Copies owned, any printing. */
  owned(cardKey: string): number;
  /** Copies free for this deck (F of DECK-125). */
  free(cardKey: string): number;
}

/**
 * What the guided New deck (`app-guide`, SPEC-006 P2, H-1829) uses of the deck editor page, which owns the one draft,
 * loading, Save, the leave guard and the kept draft for both views (DECK-110, DECK-153).
 */
export interface GuideHost {
  readonly draft: Signal<UserDeck>;
  readonly catalog: Signal<CollectionCatalogView | null>;
  /** null = the rules or ban data (or the card data) are not loaded (DECK-167). */
  readonly rules: Signal<GuideRules | null>;
  readonly ownership: Signal<GuideOwned | null>;
  readonly tags: Signal<{ readonly tags: StoredTags | null; readonly ownedTargets: ((cardKey: string) => readonly string[]) | null }>;
  readonly step: Signal<GuideStep>;
  readonly isNew: Signal<boolean>;
  readonly phone: Signal<boolean>;
  readonly desktop: Signal<boolean>;
  readonly saving: Signal<boolean>;
  readonly name: Signal<string>;
  /** "Earlier deck kept." shows (DECK-166 (b)). */
  readonly kept: Signal<boolean>;
  readonly legality: Signal<EditorLegality | null>;
  readonly stats: Signal<DeckStats | null>;
  readonly queries: GuideQueries;
  change(deck: UserDeck): void;
  /** A name typed for a new deck; empty = follows the Legend. */
  rename(name: string): void;
  go(step: GuideStep): void;
  fullEditor(): void;
  save(): void;
  startOver(): void;
  retryCatalog(): void;
  retryRules(): void;
  /** The one polite line, about 1 s after the last call (DECK-168). */
  say(text: string): void;
  /** Wait for this before opening a dialog: no step change is running any more. False when the page is gone. */
  settled(): Promise<boolean>;
  /** The same before a dialog the user opens with a press; also false for a second press while the first waits. */
  mayOpen(): Promise<boolean>;
  /** An info notice for this step (DECK-155 (b), DECK-159); it closes with the step, or once `holds` no longer does. */
  notice(text: string, holds: () => boolean): void;
  /** Card details as the full editor opens them; the guide replaces what its limits change. */
  cardData(cardKey: string): EditorCardData;
}

/** DECK-160 (c), DECK-165 (e): the switch and each step's search, kept until the guide closes. */
export class GuideQueries {
  readonly scope = signal<'mine' | 'all'>('mine');
  /** DECK-169 (c): the panel already opened by itself in this visit to the guide. */
  panelShown = false;
  readonly steps: Readonly<Record<CardStep, ReturnType<typeof newQuery>>> = {
    legend: newQuery(),
    champion: newQuery(),
    main: newQuery(),
    battlefields: newQuery(),
    sideboard: newQuery(),
  };

  /** A new Legend empties the other steps' text and filters; its own stay, so the list doesn't jump under the press. */
  clear(all = false): void {
    for (const [step, q] of Object.entries(this.steps)) {
      if (step === 'legend' && !all) continue;
      q.text.set('');
      q.filters.set(emptyFilters());
    }
  }

  /** Start over: as when the guide first opens. */
  reset(): void {
    this.clear(true);
    this.scope.set('mine');
    this.panelShown = false;
    for (const q of Object.values(this.steps)) q.sort.set('name');
  }
}

const newQuery = () => ({ text: signal(''), filters: signal<CardFilters>(emptyFilters()), sort: signal('name') });
