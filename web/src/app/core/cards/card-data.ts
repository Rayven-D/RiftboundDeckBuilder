import { Injectable, InjectionToken, Injector, effect, inject, isDevMode, untracked } from '@angular/core';
import { Subject } from 'rxjs';
import type { BanListFile, CollectionCatalogView } from '../decks';
import type { FormatsFile, LegalityData } from '../legality/types';
import { AppStores } from '../storage/app-stores';
import { SignInGate } from '../sync/sign-in-gate';
import { isTestCollection, testEntries } from '../../shared/collection/test-data';
import { catalogFromSnapshot, type CardSnapshotFile } from './card-snapshot';
import type { CatalogStandIns } from './catalog-stand-ins';

export type CatalogResult = { status: 'ok'; catalog: CollectionCatalogView } | { status: 'error' };

/**
 * ADR-0013 decision 3: loads the card snapshot `data/cards.json`, bundled with the build as its own lazy chunk (outside
 * the main bundle), the way `data/banlist.json` is. A token so unit tests can hand in a snapshot or a failed load.
 */
export const CARD_SNAPSHOT = new InjectionToken<() => Promise<CardSnapshotFile>>('CARD_SNAPSHOT', {
  providedIn: 'root',
  factory: () => () => import('../../../../../data/cards.json').then((m) => m.default as unknown as CardSnapshotFile),
});

/** Where the catalog comes from: the bundled card snapshot (ADR-0013), or the generated test catalog for `n` entries (TEST-024). */
type CatalogSource = 'snapshot' | number;

/** Dev only: set to `large` by the /styleguide sample loader to use a generated 5,000-entry catalog. */
export const DEV_SAMPLE_KEY = 'rift.dev.sample';
export const DEV_LARGE_ENTRIES = 5000;
/** Dev only: JSON array of the deck ids the /styleguide sample loader wrote; Clear deletes only these. */
export const DEV_SAMPLE_DECKS_KEY = 'rift.dev.sampleDecks';

/**
 * The card catalog (SPEC-001 snapshot) as the Collection page reads it, from the snapshot `data/cards.json` bundled with
 * the build as a lazy chunk (ADR-0013; no `/api` call). Loaded once per app session; `reload()` retries after an error.
 *
 * Ban and format data (SPEC-002 `data/banlist.json`, `data/formats.json`) are bundled with the build (H-194/H-344),
 * not fetched from `/api`: `loadBans()` / `loadLegalityData()` read them; null only if the chunk fails to load.
 */
@Injectable({ providedIn: 'root' })
export class CardData {
  private readonly app = inject(AppStores);
  private readonly snapshot = inject(CARD_SNAPSHOT);
  private readonly gate = inject(SignInGate);
  private readonly injector = inject(Injector);
  /** H-1764: the stand-in list's side, loaded for a signed-in user only (PRICE-145), in its own chunk. */
  private standIns: Promise<CatalogStandIns | null> | null = null;
  /** The generated test catalog (SPEC-013 TEST-024), for the entry count in `source`. */
  private catalog: Promise<CatalogResult> | null = null;
  /** The snapshot catalog, cached on its own so switching to or from test data never reloads it. */
  private snapshotCatalog: Promise<CatalogResult> | null = null;
  private legality: Promise<LegalityData | null> | null = null;
  /** The test set's entry count `catalog` was generated for (SPEC-013 TEST-024). */
  private source: number | null = null;
  /** The snapshot load failed; dropped on the next source change so it is loaded again (H-679). */
  private snapshotFailed = false;
  /** The source the catalog last resolved to (pages read that one); `snapshot` until anything else is known. */
  private known: CatalogSource = 'snapshot';
  private checkSeq = 0;
  /** H-1826, H-1828: the catalog pages first got while the gate wasn't open; null = none since it opened, or a new list came. */
  private beforeSignIn: Promise<CatalogResult> | null = null;

  /**
   * H-679: emits when the catalog source changed (the stored collection's test marker appeared, changed or went: a
   * first sync or pull, a test load or remove, guest mode on or off, a sign-out), or its stand-ins did (H-1764, H-1826). Pages that show the catalog (or its
   * error, or an empty collection) read it again then, so no reload is needed.
   */
  readonly sourceChanged = new Subject<void>();

  constructor() {
    this.app.written.subscribe(() => void this.checkSource());
    effect(() => {
      if (this.gate.state() === 'open') untracked(() => void this.signedIn());
    });
  }

  /**
   * SPEC-013 TEST-024: while the stored collection carries the test marker (`test-data-<n>`, with cards), the
   * generated catalog for that `n` is returned instead of the card snapshot, on every device and after a reload, with
   * no dev flag; the generator is loaded on demand (outside the main bundle). Otherwise the snapshot catalog.
   */
  async loadCatalog(): Promise<CatalogResult> {
    const source = (await this.testSource()) ?? 'snapshot';
    this.known = source;
    if (source === 'snapshot') return this.loadSnapshotCatalog();
    if (this.catalog === null || this.source !== source) {
      this.source = source;
      this.catalog = this.generated(source).catch((): CatalogResult => ({ status: 'error' }));
    }
    return this.catalog;
  }

  /**
   * The card snapshot catalog (ADR-0013), never the generated test catalog: imports resolve against the real card data,
   * so a Replace import over test data writes the real `catalogVersion` and ends the test state (SPEC-013 TEST-033,
   * AC 12). An error when the chunk fails to load or the snapshot holds no cards. For a signed-in user it holds the
   * stand-ins of the list this browser has (SPEC-001 CARD-080, H-1764); with no list it is the snapshot catalog itself.
   */
  loadSnapshotCatalog(): Promise<CatalogResult> {
    const result = this.joinedCatalog();
    if (this.gate.state() !== 'open') this.beforeSignIn ??= result;
    return result;
  }

  private async joinedCatalog(): Promise<CatalogResult> {
    this.snapshotCatalog ??= this.readSnapshot().catch((): CatalogResult => {
      this.snapshotFailed = true;
      return { status: 'error' };
    });
    const loading = this.gate.state() === 'signed-out' ? null : this.loadStandIns();
    const result = await this.snapshotCatalog;
    const standIns = await loading;
    if (result.status !== 'ok' || !standIns) return result;
    const catalog = standIns.apply(result.catalog);
    return catalog === result.catalog ? result : { status: 'ok', catalog };
  }

  /**
   * H-1826, H-1828: the user signed in, or signed in again, on a page that already has the catalog. Joins the list this
   * browser holds and tells the pages if that changed anything; joining also asks for a list that is due (PRICE-145),
   * whose arrival tells them itself.
   */
  private async signedIn(): Promise<void> {
    const first = this.beforeSignIn;
    if (!first) return;
    this.beforeSignIn = null;
    const before = await first;
    const now = await this.loadSnapshotCatalog();
    if (before.status === 'ok' && now.status === 'ok' && now.catalog !== before.catalog && this.known === 'snapshot') this.sourceChanged.next();
  }

  /** Null when the chunk fails to load: Riot printings only, no error (CARD-092); the next load tries again. */
  private loadStandIns(): Promise<CatalogStandIns | null> {
    this.standIns ??= import('./catalog-stand-ins')
      .then((m) => {
        const standIns = this.injector.get(m.CatalogStandIns);
        // A newer list gave other printings: pages showing the snapshot catalog read it again.
        standIns.changed.subscribe(() => {
          if (this.known !== 'snapshot') return;
          this.beforeSignIn = null;
          this.sourceChanged.next();
        });
        return standIns;
      })
      .catch(() => {
        this.standIns = null;
        return null;
      });
    return this.standIns;
  }

  /**
   * SPEC-021 PRICE-145 (H-1776): printing ids shown from outside this user's records (a trade's lines): ids that resolve
   * to no printing may cause the early re-read of the stand-in list. Nothing without a list side or with test data.
   */
  checkPrintings(lines: readonly { cardKey: string; copyKey: string }[]): void {
    if (this.known === 'snapshot') void this.standIns?.then((s) => s?.checkPrintings(lines));
  }

  reload(): Promise<CatalogResult> {
    this.catalog = null;
    this.snapshotCatalog = null;
    this.beforeSignIn = null;
    this.snapshotFailed = false;
    return this.loadCatalog();
  }

  /**
   * H-679: re-resolves the source from the stored collection; when it differs from the one pages last got, a failed
   * snapshot result is forgotten (never cached for good) and `sourceChanged` emits. Overlapping checks: the last wins.
   */
  async checkSource(): Promise<void> {
    const seq = ++this.checkSeq;
    const source = (await this.testSource()) ?? 'snapshot';
    if (seq !== this.checkSeq || source === this.known) return;
    this.known = source;
    if (this.snapshotFailed) {
      this.snapshotCatalog = null;
      this.beforeSignIn = null;
      this.snapshotFailed = false;
    }
    this.sourceChanged.next();
  }

  private async testSource(): Promise<number | null> {
    try {
      const c = await this.app.stores.raw.collection.load();
      return isTestCollection(c) ? testEntries(c!.catalogVersion) : null;
    } catch {
      return null; // an unreadable collection is the page's to report (COLL-071)
    }
  }

  private async generated(entries: number): Promise<CatalogResult> {
    const { generateLargeSample } = await import('../../shared/collection/sample-data');
    return { status: 'ok', catalog: generateLargeSample(entries).catalog };
  }

  /** SPEC-002 ban list (`data/banlist.json`); null when it could not load (shown as "Ban status unknown", COLL-008). */
  async loadBans(): Promise<BanListFile | null> {
    return (await this.loadLegalityData())?.bans ?? null;
  }

  /**
   * SPEC-002 data files `data/banlist.json` and `data/formats.json` (H-194, H-344), bundled with the build as one
   * lazy chunk (outside the main bundle) and loaded once per session; a failed load is retried on the next call.
   */
  loadLegalityData(): Promise<LegalityData | null> {
    this.legality ??= Promise.all([import('../../../../../data/banlist.json'), import('../../../../../data/formats.json')])
      .then(([bans, formats]): LegalityData => ({ bans: bans.default as BanListFile, formats: formats.default as FormatsFile }))
      .catch(() => {
        this.legality = null;
        return null;
      });
    return this.legality;
  }

  private async readSnapshot(): Promise<CatalogResult> {
    if (isDevMode() && globalThis.localStorage?.getItem(DEV_SAMPLE_KEY) === 'large') {
      // Loaded on demand so the dev sample generator stays out of the main bundle (H-086 review 6).
      const { generateLargeSample } = await import('../../shared/collection/sample-data');
      return { status: 'ok', catalog: generateLargeSample(DEV_LARGE_ENTRIES).catalog };
    }
    const catalog = catalogFromSnapshot(await this.snapshot());
    return catalog ? { status: 'ok', catalog } : { status: 'error' };
  }
}
