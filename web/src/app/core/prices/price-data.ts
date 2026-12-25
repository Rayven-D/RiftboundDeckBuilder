/**
 * SPEC-021 TCGplayer Prices (H-1513): the price document in the browser. Read at most once a day and only when a page
 * is about to show a price (PRICE-112), cached in this browser under a key sign-out does not clear (SYNC-091,
 * SYNC-141 (e)), and shown only when the user's switch is on or the visitor is signed out (PRICE-080 to PRICE-082) and
 * the document is valid and enabled (PRICE-100, PRICE-101).
 */
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { SyncService } from '../sync/sync.service';
import { docAllowsPrices, readPriceDoc } from '../../shared/prices/price-doc';
import { PRICE_CACHE_KEY, PRICE_ENV, PRICE_READER, type PriceCache, PriceNotice } from './price-notice';
import { StandInPrices, withStandInPrices } from './stand-in-prices';

/** PRICE-112: at most one read per 24 hours per browser. */
export const PRICE_READ_EVERY_MS = 24 * 60 * 60 * 1000;
/** PRICE-112 (H-1558): a read that found no document is remembered for 1 hour only. */
export const PRICE_NO_DOC_READ_EVERY_MS = 60 * 60 * 1000;
/** After a failed read (offline), the next one at the earliest (H-1541): a new chip never reads again by itself. */
export const PRICE_RETRY_AFTER_MS = 5 * 60 * 1000;

@Injectable({ providedIn: 'root' })
export class PriceData {
  private readonly sync = inject(SyncService);
  /** The Firebase adapter through `SyncService`, unless a test gives its own reader. */
  private readonly read = inject(PRICE_READER, { optional: true }) ?? (() => this.sync.readPriceDoc());
  private readonly env = inject(PRICE_ENV);
  private readonly cache = inject(PriceNotice).cache;
  private readonly standIns = inject(StandInPrices).map;
  private reading: Promise<void> | null = null;
  /** A page asked for prices; asked again when the switch turns on, so no reload is needed (PRICE-081). */
  private readonly wanted = signal(false);
  /** When the last read failed; null = it did not, or the switch was turned off since (on again reads at once). */
  private failedAt: number | null = null;

  constructor() {
    effect(() => {
      if (!this.userOn()) this.failedAt = null;
      else if (this.wanted()) untracked(() => this.want());
    });
  }

  /** PRICE-080 / PRICE-082: the user's switch, or on for a signed-out visitor. */
  readonly userOn = computed(() => !this.sync.signedIn() || this.sync.showPrices());
  /**
   * PRICE-101: the last document this browser read, as the app may use it (null = none, missing or malformed), with the
   * stand-ins' own entries (PRICE-144).
   */
  readonly doc = computed<TcgPriceDoc | null>(() => withStandInPrices(readPriceDoc(this.cache()?.doc), this.standIns()));
  /** Prices shown (SPEC-021 Definitions): the switch is on and a valid, enabled document is loaded. */
  readonly shown = computed(() => this.userOn() && docAllowsPrices(this.doc()));
  /** Brief H-1511 §1: a read is running and nothing is cached yet: the chips show their skeleton. */
  readonly loading = signal(false);
  readonly pending = computed(() => this.userOn() && this.loading() && !this.cache());
  /**
   * PRICE-112: a page about to show a price calls this. Reads only when prices may show (PRICE-081: never with the
   * switch off) and the cache is older than 24 hours (1 hour when that read found no document) or absent; a malformed or
   * switched-off document is a document and keeps its 24 hours; one read at a time; a failed read keeps the cache
   * and is not tried again for PRICE_RETRY_AFTER_MS, however many chips ask; `scanScreen` (the scan screen opening,
   * SCAN-108 (g)) makes its one read inside that wait too. A read already running is never doubled.
   */
  want(opts: { scanScreen?: boolean } = {}): void {
    this.wanted.set(true);
    if (!this.userOn() || this.reading) return;
    const c = this.cache();
    const keep = c?.doc == null ? PRICE_NO_DOC_READ_EVERY_MS : PRICE_READ_EVERY_MS;
    if (c && this.env.now() - c.readAt < keep) return;
    // The scan screen opening reads even inside the wait (SCAN-108 (g)); chips, also on that screen, never do.
    if (!opts.scanScreen && this.failedAt !== null && this.env.now() - this.failedAt < PRICE_RETRY_AFTER_MS) return;
    this.loading.set(true);
    this.reading = this.read()
      .then((raw) => {
        const next: PriceCache = { readAt: this.env.now(), doc: raw ?? null };
        this.cache.set(next);
        this.failedAt = null;
        try {
          this.env.storage?.setItem(PRICE_CACHE_KEY, JSON.stringify(next));
        } catch {
          // A full or blocked storage keeps the document for this page load only.
        }
      })
      .catch(() => void (this.failedAt = this.env.now())) // PRICE-101: no error notice; nothing else changes
      .finally(() => {
        this.loading.set(false);
        this.reading = null;
      });
  }

  /** Tests: settles when the running read (if any) is done. */
  settled(): Promise<void> {
    return this.reading ?? Promise.resolve();
  }
}
