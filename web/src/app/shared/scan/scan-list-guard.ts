import { STORAGE_KEYS } from '../../core/storage/local-stores';
import { accountLeft, clearOtherScanLists, sessionStore, signedInUid } from './scan-list';

/**
 * SCAN-004, SCAN-063 (AC 38): this tab keeps no scan list of an account that is not signed in here, now and whenever
 * another tab signs out or switches account. Returns the way to stop. The app loads this file after its first frame.
 */
export function guardScanLists(): () => void {
  const clear = (log: string | null) => clearOtherScanLists(sessionStore(), signedInUid(log));
  clear(globalThis.localStorage?.getItem(STORAGE_KEYS.syncLog) ?? null);
  const onStorage = (e: StorageEvent) => {
    if (accountLeft(e, STORAGE_KEYS.syncLog)) clear(e.key === null ? null : e.newValue);
  };
  addEventListener('storage', onStorage);
  return () => removeEventListener('storage', onStorage);
}
