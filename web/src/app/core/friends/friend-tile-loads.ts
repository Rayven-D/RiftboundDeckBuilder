import { Injectable, effect, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { SyncService } from '../sync/sync.service';
import { FriendViews } from './friend-view.service';
import { FriendsService } from './friends.service';

/** FRND-077 (b): at most this many `getFriendView` calls run at once for the tiles. */
export const MAX_TILE_CALLS = 3;

/**
 * SPEC-018 FRND-077 (H-1883): loads the friend views the tiles on `/friends` show. (a) Only friends whose tile is near
 * the screen (the tile says so); (b) at most 3 calls at once, in list order; (c) a held view of any age needs no call;
 * (d) one try per friend per visit, and a visit lasts until the user leaves `/friends` and `/friends/trades` (or the
 * account changes).
 */
@Injectable({ providedIn: 'root' })
export class FriendTileLoads {
  private readonly views = inject(FriendViews);
  private readonly friends = inject(FriendsService);
  private readonly near = new Set<string>();
  private readonly tried = new Set<string>();
  private running = 0;

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((e) => {
        if (e instanceof NavigationEnd && !/^\/friends(\/trades)?([?#]|$)/.test(e.urlAfterRedirects)) this.tried.clear();
      });
    const sync = inject(SyncService);
    let account = sync.uid();
    effect(() => {
      const uid = sync.uid();
      if (uid === account) return;
      account = uid;
      this.tried.clear();
    });
  }

  /** A tile came near the screen, or left it (then it no longer waits for a call). */
  setNear(uid: string, near: boolean): void {
    if (near) this.near.add(uid);
    else this.near.delete(uid);
    this.next();
  }

  /** FRND-069: this friend's view was dropped after a trade: a tile near the screen loads it once more. */
  again(uid: string): void {
    this.tried.delete(uid);
    this.next();
  }

  private next(): void {
    for (const { uid } of this.friends.friends()) {
      if (this.running >= MAX_TILE_CALLS) return;
      if (!this.near.has(uid) || this.tried.has(uid) || this.views.state(uid)().view) continue;
      this.tried.add(uid);
      this.running++;
      void this.views.preload(uid).finally(() => {
        this.running--;
        this.next();
      });
    }
  }
}
