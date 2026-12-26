/** The key of the stand-in list this browser keeps (PRICE-145). No `rift.` prefix, so sign-out (which clears `rift.*`) keeps this public data. */
export const STAND_IN_CACHE_KEY = 'riftPrices.standins';

/** A stored list without its retry list (`tried`), which goes at sign-out; null when it can't be read. */
export function withoutTried(stored: string): string | null {
  try {
    const c = JSON.parse(stored) as { readAt: unknown; doc: unknown };
    return JSON.stringify({ readAt: c.readAt, doc: c.doc });
  } catch {
    return null;
  }
}
