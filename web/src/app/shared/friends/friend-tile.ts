import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import type { CollectionCatalogView } from '../../core/decks/types';
import { FriendTileLoads } from '../../core/friends/friend-tile-loads';
import { FriendViews } from '../../core/friends/friend-view.service';
import { usernameInitial } from '../account/username';
import { Icon } from '../icon';
import { FriendTileFace } from './friend-tile-face';
import { tileCounts, tilePictures } from './friend-tile-view';
import { FRIENDS_TEXT, type FriendRow } from './friends';

/** FRND-005 (f): the trades from this friend that wait for you, and where the chip goes. */
export interface WaitingTrades {
  readonly count: number;
  readonly link: string[];
  readonly query: Record<string, string> | null;
}

let nextId = 0;

/**
 * SPEC-018 FRND-075, FRND-076 (H-1883; Brief H-1883 §1.2 to §1.4): one friend on `/friends`: up to three card pictures
 * (else the initial), the name, the counts, the "Trade waiting for you" chip, Trade and the ⋮ menu. The name is the
 * tile's one link, stretched over it; the chip, Trade and ⋮ sit above it. The pictures and counts come from the
 * friend's view, which `FriendTileLoads` asks for while the tile is on screen or within 200 px of it (FRND-077).
 */
@Component({
  // An attribute on the list's own <li>: the observed, skipped-when-off-screen box is the list item itself.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'li[app-friend-tile]',
  imports: [FriendTileFace, Icon, MatIconButton, MatMenu, MatMenuItem, MatMenuTrigger, RouterLink],
  templateUrl: './friend-tile.html',
  styleUrl: './friend-tile.scss',
  host: { class: 'lift' },
})
export class FriendTile {
  readonly friend = input.required<FriendRow>();
  /** Null until the card data is there: the initial shows. */
  readonly catalog = input<CollectionCatalogView | null>(null);
  readonly waiting = input<WaitingTrades | null | undefined>(null);
  readonly online = input.required<boolean>();
  /** Another action on the page is running. */
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly remove = output();

  protected readonly text = FRIENDS_TEXT;
  protected readonly countsId = `friend-tile-counts-${++nextId}`;
  protected readonly initial = computed(() => usernameInitial(this.friend().username) || '?');
  private readonly views = inject(FriendViews);
  private readonly view = computed(() => this.views.state(this.friend().uid)().view);
  protected readonly counts = computed(() => {
    const view = this.view();
    return view ? tileCounts(view) : [];
  });
  protected readonly pictures = computed(() => {
    const view = this.view();
    const catalog = this.catalog();
    return view && catalog ? tilePictures(view, catalog) : [];
  });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const loads = inject(FriendTileLoads);
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') return;
      const uid = this.friend().uid;
      const io = new IntersectionObserver((entries) => loads.setNear(uid, entries[entries.length - 1].isIntersecting), {
        rootMargin: '200px',
      });
      io.observe(host);
      destroyRef.onDestroy(() => {
        io.disconnect();
        loads.setNear(uid, false);
      });
    });
  }
}
