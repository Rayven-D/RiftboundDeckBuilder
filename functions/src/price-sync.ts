// SPEC-021 section B (H-1512, H-1620): the daily TCGCSV price sync, PRICE-010 to PRICE-014, writing `prices/tcgplayer`
// (PRICE-110). `runPriceSync` takes every outside effect as a dependency so the tests run it on fixture JSON with
// no network (no live call to tcgcsv.com in tests); `syncTcgPrices` is the scheduled function that wires the real ones.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { TCG_CATEGORY_ID, TCG_PRICE_DOC_PATH, TCG_PRICE_SCHEMA_VERSION, type TcgPriceDoc } from '../../shared/tcg-prices';
import { REGION } from './config';
import { linkPrices, type GroupData, type PrintingRef, type TcgGroup, type TcgPriceRow, type TcgProduct } from './price-link';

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

export interface PriceSyncDeps {
  /** One GET with the given headers. Rejects on a network error. */
  get(url: string, headers: Record<string, string>): Promise<FetchReply>;
  sleep(ms: number): Promise<void>;
  now(): number;
  /** The stored document's `buildAt` and `enabled`, or null when there is none. */
  readStored(): Promise<{ buildAt: unknown; enabled: unknown } | null>;
  /** One whole-document set() (PRICE-013). */
  write(doc: TcgPriceDoc): Promise<void>;
  printings(): Promise<PrintingRef[]> | PrintingRef[];
  log: { info(msg: string, data?: object): void; error(msg: string, data?: object): void };
}

export type PriceSyncResult =
  | { status: 'skipped'; requests: number; buildAt: string }
  | { status: 'failed'; requests: number; url: string; reason: string }
  | { status: 'written'; requests: number; doc: TcgPriceDoc };

class RequestFailed extends Error {
  constructor(readonly url: string, readonly reason: string) {
    super(`${reason}: ${url}`);
  }
}

/** PRICE-011: `2026-12-14T20:06:31+0000` (and any ISO form) → epoch ms, or NaN. */
export function parseBuildTime(text: unknown): number {
  if (typeof text !== 'string') return NaN;
  const t = text.trim().replace(/([+-]\d\d)(\d\d)$/, '$1:$2');
  return Date.parse(t);
}

/** PRICE-010 to PRICE-014: one run. Never throws for a TCGCSV problem; returns what happened. */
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
    const stored = await deps.readStored();
    const storedBuild = parseBuildTime(stored?.buildAt);
    if (!Number.isNaN(storedBuild) && build <= storedBuild) {
      deps.log.info('syncTcgPrices skipped: not newer', { tcgcsvBuild: buildAt, storedBuild: stored?.buildAt, requests });
      return { status: 'skipped', requests, buildAt };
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

    // Section C: link, then one whole-document write (PRICE-013, PRICE-110).
    const link = linkPrices(await deps.printings(), groups);
    const doc: TcgPriceDoc = {
      schemaVersion: TCG_PRICE_SCHEMA_VERSION,
      enabled: typeof stored?.enabled === 'boolean' ? stored.enabled : true,
      source: 'tcgcsv',
      categoryId: TCG_CATEGORY_ID,
      currency: 'USD',
      buildAt,
      syncedAt: new Date(deps.now()).toISOString(),
      p: link.p,
      stats: { ...link.stats, requests },
    };
    await deps.write(doc);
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
    });
    return { status: 'written', requests, doc };
  } catch (e) {
    // PRICE-013: all or nothing; the stored document is left as it is.
    if (e instanceof RequestFailed) {
      deps.log.error('syncTcgPrices failed, nothing written', { url: e.url, reason: e.reason, requests });
      return { status: 'failed', requests, url: e.url, reason: e.reason };
    }
    throw e;
  }
}

let printingCache: PrintingRef[] | null = null;

/** The printings the build step extracted from `data/cards.json` (tools/price-printings.ts), read lazily. */
export function bundledPrintings(): PrintingRef[] {
  printingCache ??= JSON.parse(readFileSync(join(__dirname, '..', '..', 'price-printings.json'), 'utf8')) as PrintingRef[];
  return printingCache;
}

/** The real dependencies: Node's fetch, Firestore through the Admin SDK, Cloud Logging. */
export function liveDeps(): PriceSyncDeps {
  const ref = getFirestore().doc(TCG_PRICE_DOC_PATH);
  return {
    get: async (url, headers) => {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
      return { status: res.status, body: await res.text() };
    },
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    now: () => Date.now(),
    readStored: async () => {
      const snap = await ref.get();
      return snap.exists ? { buildAt: snap.get('buildAt'), enabled: snap.get('enabled') } : null;
    },
    write: async (doc) => {
      await ref.set(doc);
    },
    printings: () => bundledPrintings(),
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
