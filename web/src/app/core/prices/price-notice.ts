/**
 * SPEC-021 PRICE-090, HOME-005 v0.2.2 (H-1513): the light side of the price data that the app shell needs on every page:
 * this browser's cached read and the user's switch, with Home's notice rule. It must not import `SyncService` (that would
 * pull the whole sync side into the initial bundle); `SyncService` keeps `switchOn` current once it is loaded.
 */
import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { docAllowsPrices, readPriceDoc } from '../../shared/prices/price-doc';

/** PRICE-112: the cache key. No `rift.` prefix, so sign-out (which clears `rift.*`) keeps this public data. */
export const PRICE_CACHE_KEY = 'riftPrices.tcgplayer';
/** `STORAGE_KEYS.syncLog` (SYNC-187 (c): the cached switch), repeated here to keep the stores out of the shell. */
export const SYNC_LOG_KEY = 'rift.syncLog';

/** Tests only: replaces the read of `prices/tcgplayer` (`src/test-providers.ts`); not provided in the app. */
export const PRICE_READER = new InjectionToken<() => Promise<unknown>>('PRICE_READER');

/** The cache: when this browser last read the document, and what it read (null = missing or malformed). */
export interface PriceCache {
  readonly readAt: number;
  readonly doc: unknown;
}

type PriceStorage = Pick<Storage, 'getItem' | 'setItem'> | null;

/** The clock and storage the service uses (tests replace them). */
export const PRICE_ENV = new InjectionToken<{ now(): number; storage: PriceStorage }>('PRICE_ENV', {
  providedIn: 'root',
  factory: () => ({ now: () => Date.now(), storage: typeof localStorage === 'undefined' ? null : localStorage }),
});

function readJson<T>(storage: PriceStorage, key: string): T | null {
  try {
    const raw = storage?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class PriceNotice {
  private readonly env = inject(PRICE_ENV);
  /** The cached read, or null when there is none or it can't be parsed. */
  readonly cache = signal<PriceCache | null>(this.readCache());
  /** SYNC-187 (c): the switch as the sync log has it (absent = on; signed out there is no log field, so on). */
  readonly switchOn = signal(readJson<{ showPrices?: boolean }>(this.env.storage, SYNC_LOG_KEY)?.showPrices !== false);
  /** Home's footer notice: shown unless the switch is off or the document last read is off or malformed. Never reads. */
  readonly homeNotice = computed(() => {
    const c = this.cache();
    return this.switchOn() && (!c || docAllowsPrices(readPriceDoc(c.doc)));
  });

  private readCache(): PriceCache | null {
    const c = readJson<PriceCache>(this.env.storage, PRICE_CACHE_KEY);
    return typeof c?.readAt === 'number' ? c : null;
  }
}
