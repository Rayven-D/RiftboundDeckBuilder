import type { SharedPool, UserDeck } from '../../core/decks';

export interface NameLockContext {
  readonly deck: UserDeck;
  /** The shared pool (SHARE-081 needs it); null while ownership is unavailable. */
  readonly pool: SharedPool | null;
  readonly readOnly: boolean;
  readonly locksUnreadable: boolean;
}

/*
 * SPEC-015 COPY-050 / SPEC-005 OWN-144 (H-721): the per-card-name Lock / Unlock control (SHARE-094 (a), OWN-121 (b))
 * is withdrawn: locks are per deck only. The context type stays for the card dialog until H-722 reworks it.
 */
