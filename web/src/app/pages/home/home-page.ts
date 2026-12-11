import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { CollectionTile } from '../../shared/collection/collection-tile';
import { PlaceRail } from '../../shared/collection/place-rail';
import { DeckVersionRow } from '../../shared/deck-history/version-row';
import { DeckStatsCompact } from '../../shared/deck-stats/deck-stats-compact';
import { DeckTile } from '../../shared/deck/deck-tile';
import { LockBadge } from '../../shared/deck/lock-badge';
import { Icon, IconName } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
import { WishlistTile } from '../../shared/wishlist/wishlist-tile';
import {
  EXAMPLE_ACTIVE_PLACE,
  EXAMPLE_COLLECTION_TILE,
  EXAMPLE_DECK_BAND,
  EXAMPLE_DECK_STATS,
  EXAMPLE_DECK_TILE,
  EXAMPLE_RAIL,
  EXAMPLE_VERSIONS,
  EXAMPLE_WISHLIST,
} from './home-examples';
import { OwnershipFan } from './ownership-fan';
import { TopEightExample } from './top-eight-example';

export interface FanCard {
  readonly name: string;
  readonly owned: number;
  readonly required: number;
  readonly color: string;
}

/** HOME-070: the entrance plays at most once per page load (the first Home render), never on a return. */
let heroEntrancePlayed = false;

interface StepTile {
  readonly icon: IconName;
  readonly title: string;
  readonly subtitle: string;
  readonly link: string;
  readonly query?: Record<string, string>;
}

/**
 * SPEC-017 Home (H-787; Brief H-786 §1): compact hero, How it works, four showcase bands (Deck building + stats,
 * Collection folders, Wishlist, Locks + version history) and Winning decks last. The same page signed in or out
 * (HOME-003): Home reads no user data; its panels are the real shared components fed with static example data
 * (`home-examples.ts`), inert and captioned "example" (HOME-040, HOME-041). No meta statistics (HOME-044).
 */
@Component({
  selector: 'app-home-page',
  imports: [
    RouterLink,
    MatButton,
    Icon,
    MetaChip,
    OwnershipFan,
    TopEightExample,
    DeckTile,
    DeckStatsCompact,
    PlaceRail,
    CollectionTile,
    WishlistTile,
    LockBadge,
    DeckVersionRow,
  ],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
})
export class HomePage {
  /**
   * HOME-070: the hero entrance plays only for a signed-out first Home visit in this page load. The sign-in state is
   * read once from the sync log (synchronous, SYNC-009); Home never waits for it. Reduced motion is handled in CSS.
   */
  protected readonly enter = !heroEntrancePlayed && inject(SignInGate).state() === 'signed-out';

  /** HOME-003 / SYNC-007 text: the hero note is "Free account" for everyone. */
  protected readonly heroNote = 'Free account';

  constructor() {
    heroEntrancePlayed = true;
  }

  /** HOME-011: the three steps, each one link (SYNC-159 (d) one-shot parameters). */
  protected readonly steps: readonly StepTile[] = [
    {
      icon: 'stacks',
      title: 'Add your cards',
      subtitle: 'Paste a list, CSV or Excel',
      link: '/collection',
      query: { add: '1' },
    },
    {
      icon: 'playing_cards',
      title: 'Add a deck',
      subtitle: 'Paste any deck list',
      link: '/decks',
      query: { import: '1' },
    },
    {
      icon: 'content_copy',
      title: "See what's missing",
      subtitle: 'Card by card, for every deck',
      link: '/decks',
    },
  ];

  protected readonly ex = {
    deckTile: EXAMPLE_DECK_TILE,
    deckStats: EXAMPLE_DECK_STATS,
    rail: EXAMPLE_RAIL,
    activePlace: EXAMPLE_ACTIVE_PLACE,
    collectionTile: EXAMPLE_COLLECTION_TILE,
    deckBand: EXAMPLE_DECK_BAND,
    wishlist: EXAMPLE_WISHLIST,
    versions: EXAMPLE_VERSIONS,
  };
}

/** For tests: forget that the entrance played (a new page load). */
export function resetHeroEntranceForTests(): void {
  heroEntrancePlayed = false;
}
