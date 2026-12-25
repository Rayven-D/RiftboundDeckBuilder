import { Injectable, effect, inject, signal } from '@angular/core';
import type { FriendSection } from '../../shared/friends/friend-view';

/** The count line of a friend's Collection, Decks or Wishlist, in the words of your own page. */
export interface FriendCount {
  readonly section: FriendSection;
  /** The id the section's search bar and list point at. */
  readonly id: 'count-line' | 'wish-count';
  readonly text: string;
  readonly chip?: string;
  /** Spoken only: the page already shows it as its no-match heading (WISH-081). */
  readonly spokenOnly?: boolean;
}

/** FRND-025 (b) (H-1885): the one count line in the header of a friend's pages. The section sets it; provided by the page. */
@Injectable()
export class FriendHeader {
  readonly count = signal<FriendCount | null>(null);
}

/** Keeps the header's count line on `count`; null = nothing to count. Call it in the section's constructor. */
export function showFriendCount(count: () => FriendCount | null): void {
  const header = inject(FriendHeader);
  effect(() => header.count.set(count()));
}
