import { Injectable, signal } from '@angular/core';
import type { TcgPriceDoc } from '@shared/tcg-prices';
import type { StandInPriceMap } from '../../shared/cards/stand-ins';

/** SPEC-021 PRICE-144 (H-1764): the stand-ins' prices, set when the catalog with stand-ins is built; `PriceData` reads them. */
@Injectable({ providedIn: 'root' })
export class StandInPrices {
  readonly map = signal<StandInPriceMap | null>(null);
}

/** The price document with the stand-ins' entries beside Riot's; `doc` itself when there are none. */
export function withStandInPrices(doc: TcgPriceDoc | null, map: StandInPriceMap | null): TcgPriceDoc | null {
  if (!doc || !map) return doc;
  const p = { ...doc.p, ...map.own };
  for (const [id, riotId] of Object.entries(map.same)) if (doc.p[riotId]) p[id] = doc.p[riotId];
  return { ...doc, p };
}
