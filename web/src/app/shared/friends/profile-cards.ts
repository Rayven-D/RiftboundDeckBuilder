/** SPEC-010 SYNC-192, SPEC-018 FRND-084 (H-1892): the port for the user's own displayed cards. Pure: no Angular, no Firebase. */
import type { ProfileCard } from '@shared/friend-view';

export { PROFILE_CARDS_MAX, readProfileCards, type ProfileCard } from '@shared/friend-view';

/** `users/{uid}/profile/cards`, read and written directly. Both throw a `RemoteError` when they fail. */
export interface ProfileCardsRemote {
  /** The document as stored, or null when there is none. */
  read(uid: string): Promise<unknown>;
  /** Replaces all cards at once, in this order. Resolves only when the server has accepted them. */
  write(uid: string, cards: readonly ProfileCard[]): Promise<void>;
}
