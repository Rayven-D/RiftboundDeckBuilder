/**
 * SPEC-021 PRICE-145, PRICE-146, SPEC-001 CARD-092 (H-1765): the stand-in list `prices/standins` in the browser, held here
 * for the whole app. Signed-in users only (PRICE-143); read at most once a day, whatever the price switch says, and
 * cached in this browser under a key sign-out does not clear, as the price document (public data, SYNC-091, SYNC-141 (e));
 * only its retry list goes then.
 * Its waits are the price read's (PRICE-112).
 */
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import type { StandInDoc } from '@shared/stand-ins';
import { Subject } from 'rxjs';
import { STAND_IN_CACHE_KEY } from '../../shared/prices/stand-in-cache';
import { readStandInDoc } from '../../shared/prices/stand-in-doc';
import { SyncService } from '../sync/sync.service';
import { PRICE_NO_DOC_READ_EVERY_MS, PRICE_READ_EVERY_MS, PRICE_RETRY_AFTER_MS } from './price-data';
import { PRICE_ENV, type PriceCache } from './price-notice';
import { STAND_IN_READER } from './stand-in-reader';

export { STAND_IN_CACHE_KEY };

/** The cached read; `tried` = the unresolved printing ids that caused an early re-read in the last 24 hours, and when. */
interface StandInCache extends PriceCache {
  readonly tried?: Readonly<Record<string, number>>;
}

@Injectable({ providedIn: 'root' })
export class StandInData {
  private readonly sync = inject(SyncService);
  private readonly read = inject(STAND_IN_READER, { optional: true }) ?? (() => this.sync.readStandInDoc());
  private readonly env = inject(PRICE_ENV);
  private readonly cache = signal<StandInCache | null>(this.readCache());
  private reading: Promise<void> | null = null;
  /** H-1764: a read ended well (the list may be the same). */
  readonly changed = new Subject<void>();
  /** When the last read failed; null = it did not. */
  private failedAt: number | null = null;

  /** The list last read (null = none, missing or unusable). It may be switched off: `enabled` false. */
  readonly doc = computed<StandInDoc | null>(() => readStandInDoc(this.cache()?.doc));
  /** PRICE-146: the Riot printing ids that have a promo version, for `hasPromoVersion`; null while no list is usable. */
  readonly promo = computed<readonly string[] | null>(() => {
    const d = this.doc();
    return d?.enabled ? d.promo : null;
  });

  constructor() {
    // `clearLocalData` clears the stored retry list; this is the one held here, also in the browser's other tabs.
    let was = false;
    effect(() => {
      const now = this.sync.signedIn();
      if (was && !now && this.reading === undefined) untracked(() => this.forgetTried());
      was = now;
    });
  }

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
    this.start();
  }

  /**
   * PRICE-145 Early re-read: whether an unresolved id may cause one now: the last read (and the last failed one) at least
   * 5 minutes ago, and the held list usable and on. A remembered missing document gives none.
   */
  mayReread(): boolean {
    const c = this.cache();
    if (!c || !this.sync.signedIn() || this.reading || !this.doc()?.enabled) return false;
    const now = this.env.now();
    return now - c.readAt >= PRICE_RETRY_AFTER_MS && (this.failedAt === null || now - this.failedAt >= PRICE_RETRY_AFTER_MS);
  }

  /** One early re-read for every id of `unresolved`, unless each of them already caused one in the last 24 hours. */
  reread(unresolved: readonly string[]): void {
    const c = this.cache();
    if (!c || !this.mayReread()) return;
    const now = this.env.now();
    const tried = Object.fromEntries(Object.entries(c.tried ?? {}).filter(([, at]) => now - at < PRICE_READ_EVERY_MS));
    const fresh = unresolved.filter((id) => !Object.hasOwn(tried, id));
    if (fresh.length === 0) return;
    for (const id of fresh) tried[id] = now;
    this.keep({ ...c, tried }); // before the read, so a failed one counts too
    this.start();
  }

  private start(): void {
    this.reading = this.read()
      .then((raw) => {
        const tried = this.cache()?.tried;
        this.keep({ readAt: this.env.now(), doc: raw ?? null, ...(tried ? { tried } : {}) });
        this.failedAt = null;
        this.changed.next();
      })
      .catch(() => void (this.failedAt = this.env.now()))
      .finally(() => (this.reading = null));
  }

  private forgetTried(): void {
    const c = this.cache();
    if (c?.tried) this.keep({ readAt: c.readAt, doc: c.doc });
  }

  private keep(next: StandInCache): void {
    this.cache.set(next);
    try {
      this.env.storage?.setItem(STAND_IN_CACHE_KEY, JSON.stringify(next));
    } catch {
      // A full or blocked storage keeps the list for this page load only.
    }
  }

  /** Tests: settles when the running read (if any) is done. */
  settled(): Promise<void> {
    return this.reading ?? Promise.resolve();
  }

  private readCache(): StandInCache | null {
    try {
      const c = JSON.parse(this.env.storage?.getItem(STAND_IN_CACHE_KEY) ?? 'null') as StandInCache | null;
      return typeof c?.readAt === 'number' ? c : null;
    } catch {
      return null;
    }
  }
}
