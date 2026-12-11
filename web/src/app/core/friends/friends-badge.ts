import { Injectable, computed, signal } from '@angular/core';

/**
 * SPEC-018 FRND-003 (H-832): the Friends badge count, b = pending incoming requests + trades awaiting me. Small on
 * purpose: the app shell reads it without loading the sync engine or `firebase`. `FriendsService` (started by the
 * deferred account menu) sets `requests` and `active`; the trades side (SPEC-019, H-834) sets `trades`.
 */
@Injectable({ providedIn: 'root' })
export class FriendsBadge {
  /** FRND-003 (d): the badge shows only while the gate is open and the user has a username (FRND-004). */
  readonly active = signal(false);
  /** FRND-015: pending incoming friend requests. */
  readonly requests = signal(0);
  /** SPEC-019: trades awaiting me. H-834 sets it; 0 until trades exist. */
  readonly trades = signal(0);
  /** FRND-003: what waits for you; 0 (no badge) while not active. */
  readonly count = computed(() => (this.active() ? this.requests() + this.trades() : 0));
}
