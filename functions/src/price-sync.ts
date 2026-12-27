// SPEC-021 section B (H-1512, H-1620): the daily TCGCSV price sync, PRICE-010 to PRICE-014, writing `prices/tcgplayer`
// (PRICE-110) and, in the same atomic write, the stand-in list `prices/standins` (PRICE-140 to PRICE-142, H-1763).
// `runPriceSync` takes every outside effect as a dependency so the tests run it on fixture JSON with
// no network (no live call to tcgcsv.com in tests); `syncTcgPrices` is the scheduled function that wires the real ones.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { STAND_IN_DOC_PATH, STAND_IN_SCHEMA_VERSION, type StandInDoc } from '../../shared/stand-ins';
import { TCG_CATEGORY_ID, TCG_PRICE_DOC_PATH, TCG_PRICE_SCHEMA_VERSION, type TcgPriceDoc } from '../../shared/tcg-prices';
import { REGION } from './config';
import { linkPrices, type GroupData, type SnapshotRefs, type TcgGroup, type TcgPriceRow, type TcgProduct } from './price-link';
import { buildStandIns, readStandInList, type StandInList, type StandInStats } from './stand-ins';

/** PRICE-012: TCGCSV's base and our User-Agent version (TCGCSV asks for `App/X.Y.Z`, research 7.3). */
export const TCGCSV_BASE = 'https://tcgcsv.com';
export const PRICE_SYNC_VERSION = '1.0.0';
export const PRICE_SYNC_USER_AGENT = `RiftBuilder/${PRICE_SYNC_VERSION}`;
/** PRICE-012: at least this long between the starts of two requests. */
export const PRICE_SYNC_PACE_MS = 150;
/** PRICE-010: every day at 21:00 UTC, about an hour after TCGCSV's daily build (RJ 2026-12-22: "let's do daily at 21:00 UTC"). */
export const PRICE_SYNC_SCHEDULE = '0 21 * * *';
export const PRICE_SYNC_TIME_ZONE = 'UTC';

export interface FetchReply {
  status: number;
  body: string;
}

export interface StoredDocs {
  /** The stored price document's `buildAt` and `enabled`, or null when there is none. */
  price: { buildAt: unknown; enabled: unknown } | null;
  /** The stored stand-in list as it is, or null when there is none (`readStandInList` checks it). */
  standIns: Record<string, unknown> | null;
}

export interface PriceSyncDeps {
  /** One GET with the given headers. Rejects on a network error. */
  get(url: string, headers: Record<string, string>): Promise<FetchReply>;
  sleep(ms: number): Promise<void>;
  now(): number;
  readStored(): Promise<StoredDocs>;
  /**
   * Both whole documents in one atomic write: both or neither (PRICE-013). `standIns` is null when the stand-in step
   * was left out; the stored list is then not touched.
   */
  write(price: TcgPriceDoc, standIns: StandInDoc | null): Promise<void>;
  /** The printings and set sizes of the card snapshot. */
  snapshot(): SnapshotRefs;
  log: { info(msg: string, data?: object): void; error(msg: string, data?: object): void };
}

/** `standInsSkipped`: why the stand-in step was left out and `prices/standins` stays as stored; absent when it was not. */
export type PriceSyncResult =
  | { status: 'skipped'; requests: number; buildAt: string; standInsSkipped?: string }
  /** `url`: the request that failed; `document`: the stored documents that can't be read (PRICE-013). */
  | { status: 'failed'; requests: number; url?: string; document?: string; reason: string }
  | { status: 'written'; requests: number; doc: TcgPriceDoc; standIns: StandInDoc | null; standInsSkipped?: string };

class RequestFailed extends Error {
  constructor(readonly url: string, readonly reason: string) {
    super(`${reason}: ${url}`);
  }
}

class DocumentFailed extends Error {
  constructor(readonly document: string, readonly reason: string) {
    super(`${reason}: ${document}`);
  }
}

/** PRICE-011: `2026-12-14T20:06:31+0000` (and any ISO form) → epoch ms, or NaN. */
export function parseBuildTime(text: unknown): number {
  if (typeof text !== 'string') return NaN;
  const t = text.trim().replace(/([+-]\d\d)(\d\d)$/, '$1:$2');
  return Date.parse(t);
}

/** PRICE-100, PRICE-142: true only when the document or its `enabled` does not exist yet; any stored value is kept. */
function keptSwitch(stored: unknown): boolean {
  return stored === undefined ? true : (stored as boolean);
}

/** PRICE-010 to PRICE-014: one run. Never throws for a TCGCSV problem or a stand-in fault; returns what happened. */
export async function runPriceSync(deps: PriceSyncDeps): Promise<PriceSyncResult> {
  let requests = 0;
  let lastStart: number | null = null;
  const headers = { 'User-Agent': PRICE_SYNC_USER_AGENT, Accept: 'application/json, text/plain' };

  // PRICE-012: sequential, at least PACE_MS between the starts of two requests.
  async function get(path: string): Promise<string> {
    if (lastStart !== null) {
      const wait = lastStart + PRICE_SYNC_PACE_MS - deps.now();
      if (wait > 0) await deps.sleep(wait);
    }
    const url = `${TCGCSV_BASE}${path}`;
    lastStart = deps.now();
    requests++;
    let reply: FetchReply;
    try {
      reply = await deps.get(url, headers);
    } catch (e) {
      throw new RequestFailed(url, `network error ${(e as Error)?.message ?? e}`);
    }
    if (reply.status < 200 || reply.status > 299) throw new RequestFailed(url, `HTTP ${reply.status}`);
    return reply.body;
  }

  // PRICE-013: a fault in the stand-in step never stops the prices. It is logged, and the stored list stays as it is.
  let standInsSkipped: string | undefined;
  function standInFault(reason: string): string {
    deps.log.error('syncTcgPrices: stand-in list left as stored', { document: STAND_IN_DOC_PATH, reason, requests });
    return reason;
  }

  async function getResults<T>(path: string): Promise<T[]> {
    const body = await get(path);
    let json: unknown;
    try {
      json = JSON.parse(body);
    } catch {
      throw new RequestFailed(`${TCGCSV_BASE}${path}`, 'not JSON');
    }
    const o = json as { success?: unknown; results?: unknown };
    if (!o || typeof o !== 'object' || o.success === false || !Array.isArray(o.results)) {
      throw new RequestFailed(`${TCGCSV_BASE}${path}`, 'unexpected body');
    }
    return o.results as T[];
  }

  try {
    // PRICE-011: check before fetching.
    const lastUpdatedText = (await get('/last-updated.txt')).trim();
    const build = parseBuildTime(lastUpdatedText);
    if (Number.isNaN(build)) throw new RequestFailed(`${TCGCSV_BASE}/last-updated.txt`, 'unreadable timestamp');
    const buildAt = new Date(build).toISOString();
    let stored: StoredDocs;
    try {
      stored = await deps.readStored();
    } catch (e) {
      throw new DocumentFailed(`${TCG_PRICE_DOC_PATH}, ${STAND_IN_DOC_PATH}`, `can't be read: ${(e as Error)?.message ?? e}`);
    }
    // A stored list that this code can't use is never rewritten, so nothing in it is lost.
    let storedList: StandInList | null = null;
    if (stored.standIns !== null) {
      const list = readStandInList(stored.standIns);
      if ('unusable' in list) standInsSkipped = standInFault(`unusable: ${list.unusable}`);
      else storedList = list;
    }
    // PRICE-011: skipped only when neither document is older; a missing one (or an unreadable buildAt, NaN) never
    // skips. An unusable list won't be written, so then the price document alone decides.
    const notNewer = (storedBuildAt: unknown): boolean => build <= parseBuildTime(storedBuildAt);
    if (notNewer(stored.price?.buildAt) && (standInsSkipped !== undefined || notNewer(stored.standIns?.['buildAt']))) {
      deps.log.info('syncTcgPrices skipped: not newer', { tcgcsvBuild: buildAt, storedBuild: stored.price?.buildAt, requests });
      return { status: 'skipped', requests, buildAt, ...(standInsSkipped !== undefined && { standInsSkipped }) };
    }

    // PRICE-012: groups, then products and prices per group.
    const groupList = await getResults<TcgGroup>(`/tcgplayer/${TCG_CATEGORY_ID}/groups`);
    if (groupList.length === 0) throw new RequestFailed(`${TCGCSV_BASE}/tcgplayer/${TCG_CATEGORY_ID}/groups`, 'no groups');
    const groups: GroupData[] = [];
    for (const group of groupList) {
      const base = `/tcgplayer/${TCG_CATEGORY_ID}/${group.groupId}`;
      const products = await getResults<TcgProduct>(`${base}/products`);
      const prices = await getResults<TcgPriceRow>(`${base}/prices`);
      groups.push({ group, products, prices });
    }

    // Section C: link (PRICE-110).
    const snapshot = deps.snapshot();
    const link = linkPrices(snapshot.printings, groups);
    const syncedAt = new Date(deps.now()).toISOString();
    const doc: TcgPriceDoc = {
      schemaVersion: TCG_PRICE_SCHEMA_VERSION,
      enabled: keptSwitch(stored.price?.enabled),
      source: 'tcgcsv',
      categoryId: TCG_CATEGORY_ID,
      currency: 'USD',
      buildAt,
      syncedAt,
      p: link.p,
      stats: { ...link.stats, requests },
    };
    // Section O: the stand-in list, from the same products (PRICE-140).
    let standIns: StandInDoc | null = null;
    let standInStats: StandInStats | null = null;
    if (standInsSkipped === undefined) {
      try {
        const { stats, ...list } = buildStandIns(groups, snapshot.printings, snapshot.sets, storedList);
        // H-1772: a list the next run couldn't use (a product without its id) is a fault too, and never reaches Firestore.
        const check = readStandInList({ schemaVersion: STAND_IN_SCHEMA_VERSION, ...list });
        if ('unusable' in check) throw new Error(check.unusable);
        standInStats = stats;
        standIns = {
          schemaVersion: STAND_IN_SCHEMA_VERSION,
          enabled: keptSwitch(stored.standIns?.['enabled']),
          source: 'tcgcsv',
          categoryId: TCG_CATEGORY_ID,
          buildAt,
          syncedAt,
          ...list,
        };
      } catch (e) {
        standInsSkipped = standInFault(`could not be built: ${(e as Error)?.message ?? e}`);
      }
    }
    await deps.write(doc, standIns);
    // PRICE-014: one log entry with the run's counts; the same numbers are in `stats`.
    deps.log.info('syncTcgPrices written', {
      tcgcsvBuild: buildAt,
      groups: groups.length,
      productsRead: link.productsRead,
      singlesRead: link.singlesRead,
      linked: link.stats.linked,
      nameMismatch: link.stats.nameMismatch,
      noMatch: link.stats.noMatch,
      sharedProduct: link.sharedProduct,
      unlinkedProducts: link.stats.unlinkedProducts,
      requests,
      standIns: standInStats ?? { skipped: standInsSkipped },
    });
    return { status: 'written', requests, doc, standIns, ...(standInsSkipped !== undefined && { standInsSkipped }) };
  } catch (e) {
    // PRICE-013: all or nothing; both stored documents are left as they are.
    if (e instanceof RequestFailed) {
      deps.log.error('syncTcgPrices failed, nothing written', { url: e.url, reason: e.reason, requests });
      return { status: 'failed', requests, url: e.url, reason: e.reason };
    }
    if (e instanceof DocumentFailed) {
      deps.log.error('syncTcgPrices failed, nothing written', { document: e.document, reason: e.reason, requests });
      return { status: 'failed', requests, document: e.document, reason: e.reason };
    }
    throw e;
  }
}

let snapshotCache: SnapshotRefs | null = null;

/** What the build step extracted from `data/cards.json` (tools/price-printings.ts), read lazily. */
export function bundledSnapshot(): SnapshotRefs {
  snapshotCache ??= JSON.parse(readFileSync(join(__dirname, '..', '..', 'price-printings.json'), 'utf8')) as SnapshotRefs;
  return snapshotCache;
}

/** The real dependencies: Node's fetch, Firestore through the Admin SDK, Cloud Logging. */
export function liveDeps(): PriceSyncDeps {
  const db = getFirestore();
  const priceRef = db.doc(TCG_PRICE_DOC_PATH);
  const standInRef = db.doc(STAND_IN_DOC_PATH);
  return {
    get: async (url, headers) => {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
      return { status: res.status, body: await res.text() };
    },
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    now: () => Date.now(),
    readStored: async () => {
      const [price, standIns] = await db.getAll(priceRef, standInRef);
      return {
        price: price.exists ? { buildAt: price.get('buildAt'), enabled: price.get('enabled') } : null,
        standIns: standIns.data() ?? null,
      };
    },
    // PRICE-013: one transaction, so both documents or neither. Both switches are read again inside it, because
    // they may have been changed by hand while the run was fetching (PRICE-100, PRICE-142; H-1766).
    write: (price, standIns) =>
      db.runTransaction(async (tx) => {
        // Firestore wants a transaction's reads before its writes.
        const [priceNow, listNow] = await tx.getAll(priceRef, standInRef);
        tx.set(priceRef, { ...price, enabled: keptSwitch(priceNow.get('enabled')) });
        if (standIns) tx.set(standInRef, { ...standIns, enabled: keptSwitch(listNow.get('enabled')) });
      }),
    snapshot: () => bundledSnapshot(),
    log: { info: (m, d) => logger.info(m, d), error: (m, d) => logger.error(m, d) },
  };
}

/** PRICE-010: the daily scheduled function. No retries: a failed run waits for the next day's run (PRICE-013). */
export const syncTcgPrices = onSchedule(
  {
    schedule: PRICE_SYNC_SCHEDULE,
    timeZone: PRICE_SYNC_TIME_ZONE,
    region: REGION,
    retryCount: 0,
    timeoutSeconds: 300,
    memory: '512MiB',
  },
  async () => {
    await runPriceSync(liveDeps());
  },
);
