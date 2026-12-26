import { STORAGE_KEYS } from '../../core/storage/local-stores';
import { accountLeft, sessionStore, signedInUid } from '../scan/scan-list';
import { clearKeptDrafts } from './kept-draft';

/**
 * DECK-166 (c): this tab keeps no new-deck draft of an account that is not signed in here, now and whenever another tab
 * signs out or switches account (as `guardScanLists`). Returns the way to stop. Loaded by the app after its first frame.
 */
export function guardKeptDrafts(): () => void {
  const clear = (log: string | null) => clearKeptDrafts(sessionStore(), signedInUid(log));
  clear(globalThis.localStorage?.getItem(STORAGE_KEYS.syncLog) ?? null);
  const onStorage = (e: StorageEvent) => {
    if (accountLeft(e, STORAGE_KEYS.syncLog)) clear(e.key === null ? null : e.newValue);
  };
  addEventListener('storage', onStorage);
  return () => removeEventListener('storage', onStorage);
}
