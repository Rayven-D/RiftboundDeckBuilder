/**
 * COLL-135 (k): which variant chip a printing gets, chosen from its `recordTypes` (Riot verbatim, CARD-040), first match
 * wins: Signature SIG > Ultimate ULT > Special Alt SP > Alt Art AA > Overnumber ON. When `recordTypes` is empty or
 * absent, `variant.kind` decides the same way. `variant.kind` itself is never changed (LEGAL-018).
 */
export type VariantChipKey = 'sgn' | 't1a' | 't1s' | 'kda' | 'sig' | 'ult' | 'sp' | 'aa' | 'on' | 'promo' | 'foil';

const ORDER: readonly { key: VariantChipKey; type: string; kind?: string }[] = [
  // COLL-135 (m) (H-1767): a special set's printing (CARD-093) shows its set code, first; its record type is the set's name.
  { key: 'sgn', type: 'secret garden' },
  { key: 't1a', type: 't1 player bundle' },
  { key: 't1s', type: 't1 signature edition' },
  { key: 'kda', type: 'k/da couture' },
  { key: 'sig', type: 'signature', kind: 'signature' },
  { key: 'ult', type: 'ultimate', kind: 'ultimate' },
  { key: 'sp', type: 'special alt', kind: 'special-alt' },
  { key: 'aa', type: 'alt art', kind: 'alt-art' },
  { key: 'on', type: 'overnumber', kind: 'overnumbered' },
  // COLL-135 (m) (7): a promo stand-in (CARD-084).
  { key: 'promo', type: 'promo', kind: 'promo' },
];

export const VARIANT_CHIP_TEXT: Record<VariantChipKey, string> = {
  sgn: 'SGN', t1a: 'T1A', t1s: 'T1S', kda: 'KDA', sig: 'SIG', ult: 'ULT', sp: 'SP', aa: 'AA', on: 'ON', promo: 'PROMO', foil: 'FOIL',
};

export function variantChipKey(
  recordTypes: readonly string[] | null | undefined,
  kind: string | null | undefined,
  /** COLL-135 (l) (H-1514): a Collection mark tile's kind; PROMO and FOIL come last (SIG > ULT > SP > AA > ON > PROMO > FOIL). */
  mark?: 'f' | 'p' | 'fp' | null,
): VariantChipKey | null {
  return printingChipKey(recordTypes, kind) ?? (mark === 'p' || mark === 'fp' ? 'promo' : mark === 'f' ? 'foil' : null);
}

function printingChipKey(recordTypes: readonly string[] | null | undefined, kind: string | null | undefined): VariantChipKey | null {
  const types = (recordTypes ?? []).map((t) => t.trim().toLowerCase());
  if (types.length > 0) {
    const hit = ORDER.find((o) => types.includes(o.type));
    // Record types with no chip type (Base, Showcase...) fall back to the kind only for overnumbered, which
    // Riot also lists as "Overnumber"; anything else gets none.
    return hit ? hit.key : kind === 'overnumbered' ? 'on' : null;
  }
  return ORDER.find((o) => o.kind !== undefined && o.kind === kind)?.key ?? null;
}
