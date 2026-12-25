/**
 * SPEC-021 PRICE-145, PRICE-146, SPEC-001 CARD-092 (H-1765): the stand-in list `prices/standins` in the browser, held here
 * for the whole app. Signed-in users only (PRICE-143); read at most once a day, whatever the price switch says, and
 * cached in this browser under a key sign-out does not clear, as the price document (public data, SYNC-091, SYNC-141 (e)).
 * Its waits are the price read's (PRICE-112).
 */
import { Injectable, computed, inject, signal } from '@angular/core';
import type { StandInDoc } from '@shared/stand-ins';
import { readStandInDoc } from '../../shared/prices/stand-in-doc';
import { SyncService } from '../sync/sync.service';
import { PRICE_NO_DOC_READ_EVERY_MS, PRICE_READ_EVERY_MS, PRICE_RETRY_AFTER_MS } from './price-data';
import { PRICE_ENV, type PriceCache } from './price-notice';
import { STAND_IN_READER } from './stand-in-reader';

/** No `rift.` prefix, so sign-out (which clears `rift.*`) keeps this public data. */
export const STAND_IN_CACHE_KEY = 'riftPrices.standins';

@Injectable({ providedIn: 'root' })
export class StandInData {
  private readonly sync = inject(SyncService);
  private readonly read = inject(STAND_IN_READER, { optional: true }) ?? (() => this.sync.readStandInDoc());
  private readonly env = inject(PRICE_ENV);
  private readonly cache = signal<PriceCache | null>(this.readCache());
  private reading: Promise<void> | null = null;
  /** When the last read failed; null = it did not. */
  private failedAt: number | null = null;

  /** The list last read (null = none, missing or unusable). It may be switched off: `enabled` false. */
  readonly doc = computed<StandInDoc | null>(() => readStandInDoc(this.cache()?.doc));
  /** PRICE-146: the Riot printing ids that have a promo version, for `hasPromoVersion`; null while no list is usable. */
  readonly promo = computed<readonly string[] | null>(() => {
    const d = this.doc();
    return d?.enabled ? d.promo : null;
  });

  /**
   * PRICE-145: a screen that needs the list calls this. Reads for a signed-in user when the last read is older than 24
   * hours (1 hour when it found no document) or there is none; one read at a time; a failed read keeps the cached list
   * and is not tried again for 5 minutes. No error shows.
   */
  want(): void {
    if (!this.sync.signedIn() || this.reading) return;
    const now = this.env.now();
    const c = this.cache();
    if (c && now - c.readAt < (c.doc == null ? PRICE_NO_DOC_READ_EVERY_MS : PRICE_READ_EVERY_MS)) return;
    if (this.failedAt !== null && now - this.failedAt < PRICE_RETRY_AFTER_MS) return;
    this.reading = this.read()
      .then((raw) => {
        const next: PriceCache = { readAt: this.env.now(), doc: raw ?? null };
        this.cache.set(next);
        this.failedAt = null;
        try {
          this.env.storage?.setItem(STAND_IN_CACHE_KEY, JSON.stringify(next));
        } catch {
          // A full or blocked storage keeps the list for this page load only.
        }
      })
      .catch(() => void (this.failedAt = this.env.now()))
      .finally(() => (this.reading = null));
  }

  /** Tests: settles when the running read (if any) is done. */
  settled(): Promise<void> {
    return this.reading ?? Promise.resolve();
  }

  private readCache(): PriceCache | null {
    try {
      const c = JSON.parse(this.env.storage?.getItem(STAND_IN_CACHE_KEY) ?? 'null') as PriceCache | null;
      return typeof c?.readAt === 'number' ? c : null;
    } catch {
      return null;
    }
  }
}
