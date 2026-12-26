import { Component, ElementRef, afterNextRender, computed, inject, viewChild } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { KEYWORD_FILLS } from '../../shared/card-text/keyword-colors';
import { CollectionTile } from '../../shared/collection/collection-tile';
import { PlaceRail } from '../../shared/collection/place-rail';
import { OWN_DECK_TITLE } from '../../shared/deck-detail/own-deck-title';
import { GuideCard } from '../../shared/deck-editor/guide-card';
import { GuideChain } from '../../shared/deck-editor/guide-chain';
import { DeckVersionRow } from '../../shared/deck-history/version-row';
import { DeckStatsCompact } from '../../shared/deck-stats/deck-stats-compact';
import { LockBadge } from '../../shared/deck/lock-badge';
import { FriendTileFace } from '../../shared/friends/friend-tile-face';
import { Icon, IconName } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
import { ScanStripCard } from '../../shared/scan/scan-strip-card';
import { WishlistTile } from '../../shared/wishlist/wishlist-tile';
import { EXAMPLE_COUNTS, EXAMPLE_DECK_STATS, LEGEND_PICTURES } from './home-cards';
import {
  EXAMPLE_ACTIVE_PLACE,
  EXAMPLE_DECK,
  EXAMPLE_FRIENDS,
  EXAMPLE_GUIDE_CARDS,
  EXAMPLE_RAIL,
  EXAMPLE_SCAN,
  EXAMPLE_SCAN_COUNT,
  EXAMPLE_STEPS,
  EXAMPLE_TILES,
  EXAMPLE_VERSIONS,
  EXAMPLE_WISHLIST,
} from './home-examples';
import { HomePictures } from './home-pictures';
import { OwnershipFan } from './ownership-fan';
import { TopEightFigure } from './top-eight-figure';

/** HOME-070: the entrance plays at most once per page load (the first Home render), never on a return. */
let heroEntrancePlayed = false;

interface StepTile {
  readonly icon: IconName;
  readonly title: string;
  readonly link: string;
  readonly query?: Record<string, string>;
}

/**
 * SPEC-017 Home (H-787, H-2000; Brief H-2000): compact hero, How it works, six showcase bands (Deck building, Add cards,
 * Collection, Missing cards and wishlist, Friends, Locks and history) and Winning decks last. The same page signed in or
 * out (HOME-003): Home reads no user data and no card data; its panels are the app's own components fed with static
 * examples of real cards (`home-examples.ts`, `home-cards.ts`), inert and captioned "Example" (HOME-040, HOME-041).
 * No meta statistics (HOME-044).
 */
@Component({
  selector: 'app-home-page',
  imports: [
    RouterLink,
    MatButton,
    Icon,
    MetaChip,
    OwnershipFan,
    GuideChain,
    GuideCard,
    DeckStatsCompact,
    ScanStripCard,
    PlaceRail,
    CollectionTile,
    WishlistTile,
    FriendTileFace,
    LockBadge,
    DeckVersionRow,
    TopEightFigure,
  ],
  providers: [HomePictures],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
})
export class HomePage {
  /**
   * HOME-070: the hero entrance plays only for a signed-out first Home visit in this page load. The sign-in state is
   * read once from the sync log (synchronous, SYNC-009); Home never waits for it. Reduced motion is handled in CSS.
   */
  protected readonly enter = !heroEntrancePlayed && inject(SignInGate).state() === 'signed-out';

  private readonly pictures = inject(HomePictures);
  private readonly friendsPanel = viewChild.required<ElementRef<HTMLElement>>('friendsPanel');

  constructor() {
    heroEntrancePlayed = true;
    // The other panels show the hero's three cards; the Top 8 figure asks for its own.
    afterNextRender(() => this.pictures.loadNear(this.friendsPanel().nativeElement, LEGEND_PICTURES));
  }

  /** HOME-011: the three steps, each one link named by its title alone (H-1420 H3: no subtitle; SYNC-159 (d) one-shot parameters). */
  protected readonly steps: readonly StepTile[] = [
    {
      icon: 'stacks',
      title: 'Add your cards',
      link: '/collection',
      query: { add: '1' },
    },
    {
      icon: 'playing_cards',
      title: 'Add a deck',
      link: '/decks',
      query: { import: '1' },
    },
    {
      icon: 'content_copy',
      title: "See what's missing",
      link: '/decks',
    },
  ];

  protected readonly ex = {
    deckName: EXAMPLE_DECK,
    stats: EXAMPLE_DECK_STATS,
    missing: EXAMPLE_COUNTS.missing,
    steps: EXAMPLE_STEPS,
    scanCount: EXAMPLE_SCAN_COUNT,
    rail: EXAMPLE_RAIL,
    activePlace: EXAMPLE_ACTIVE_PLACE,
    versions: EXAMPLE_VERSIONS,
    ownDeck: OWN_DECK_TITLE,
    /** The open step's color, as the New deck guide sets it. */
    tagGreen: KEYWORD_FILLS.timing,
  };

  // HOME-080: every picture stays null (its placeholder) until the whole picture is there.
  protected readonly guideCards = computed(() => EXAMPLE_GUIDE_CARDS.map((c) => ({ ...c, imageUrl: this.shown(c.imageUrl) })));
  protected readonly scanCard = computed(() => ({ ...EXAMPLE_SCAN, imageUrl: this.shown(EXAMPLE_SCAN.imageUrl) }));
  protected readonly tiles = computed(() => EXAMPLE_TILES.map((t) => ({ ...t, thumbnailUrl: this.shown(t.thumbnailUrl) })));
  protected readonly wishes = computed(() => EXAMPLE_WISHLIST.map((w) => ({ ...w, imageUrl: this.shown(w.imageUrl) })));
  protected readonly friends = computed(() =>
    EXAMPLE_FRIENDS.map((f) => ({ ...f, pictures: f.pictures.map((p) => ({ ...p, imageUrl: this.shown(p.imageUrl) })) })),
  );

  private shown(address: string | null): string | null {
    return address && this.pictures.url(address);
  }
}

/** For tests: forget that the entrance played (a new page load). */
export function resetHeroEntranceForTests(): void {
  heroEntrancePlayed = false;
}
