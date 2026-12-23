/**
 * SPEC-021 (H-1513): reading the price document and TCGplayer's notice. Apart from `prices.ts` on purpose: the shell's
 * Home footer needs only this (HOME-005), so the rest of the price rules stay out of the initial bundle.
 */
import { TCG_PRICE_SCHEMA_VERSION, type TcgPrice, type TcgPriceDoc } from '@shared/tcg-prices';

// ---------------------------------------------------------------- the document (PRICE-100, PRICE-101, PRICE-110)

/**
 * PRICE-101: the document as the app may use it, or null when it is missing, unreadable or malformed (wrong
 * `schemaVersion`, no `p` map, no `buildAt`). A bad entry (no numeric `id`) is left out; a non-numeric price is absent.
 */
export function readPriceDoc(raw: unknown): TcgPriceDoc | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  if (d['schemaVersion'] !== TCG_PRICE_SCHEMA_VERSION) return null;
  if (!d['p'] || typeof d['p'] !== 'object' || Array.isArray(d['p'])) return null;
  if (typeof d['buildAt'] !== 'string') return null;
  const p: Record<string, TcgPrice> = {};
  for (const [id, v] of Object.entries(d['p'] as Record<string, unknown>)) {
    const e = v as Record<string, unknown> | null;
    if (!e || typeof e['id'] !== 'number') continue;
    const out: TcgPrice = { id: e['id'] };
    if (typeof e['n'] === 'number' && Number.isFinite(e['n'])) out.n = e['n'];
    if (typeof e['f'] === 'number' && Number.isFinite(e['f'])) out.f = e['f'];
    p[id] = out;
  }
  return { ...(d as unknown as TcgPriceDoc), enabled: d['enabled'] !== false, p };
}

/** PRICE-100: prices show only from a valid document whose `enabled` is not false. */
export const docAllowsPrices = (doc: TcgPriceDoc | null): doc is TcgPriceDoc => !!doc && doc.enabled !== false;

/** PRICE-090: TCGplayer's notice for API users (research 1.6). */
export const TCGPLAYER_NOTICE = 'This product uses TCGplayer data but is not endorsed or certified by TCGplayer.';
