/**
 * COLL-135 (k): which variant chip a printing gets, chosen from its `recordTypes` (Riot verbatim, CARD-040), first match
 * wins: Signature SIG > Ultimate ULT > Special Alt SP > Alt Art AA > Overnumber ON. When `recordTypes` is empty or
 * absent, `variant.kind` decides the same way. `variant.kind` itself is never changed (LEGAL-018).
 */
export type VariantChipKey = 'sig' | 'ult' | 'sp' | 'aa' | 'on';

const ORDER: readonly { key: VariantChipKey; type: string; kind: string }[] = [
  { key: 'sig', type: 'signature', kind: 'signature' },
  { key: 'ult', type: 'ultimate', kind: 'ultimate' },
  { key: 'sp', type: 'special alt', kind: 'special-alt' },
  { key: 'aa', type: 'alt art', kind: 'alt-art' },
  { key: 'on', type: 'overnumber', kind: 'overnumbered' },
];

export const VARIANT_CHIP_TEXT: Record<VariantChipKey, string> = { sig: 'SIG', ult: 'ULT', sp: 'SP', aa: 'AA', on: 'ON' };

export function variantChipKey(
  recordTypes: readonly string[] | null | undefined,
  kind: string | null | undefined,
): VariantChipKey | null {
  const types = (recordTypes ?? []).map((t) => t.trim().toLowerCase());
  if (types.length > 0) {
    const hit = ORDER.find((o) => types.includes(o.type));
    // Record types with no chip type (Base, Showcase, Promo...) fall back to the kind only for overnumbered, which
    // Riot also lists as "Overnumber"; anything else gets none.
    return hit ? hit.key : kind === 'overnumbered' ? 'on' : null;
  }
  return ORDER.find((o) => o.kind === kind)?.key ?? null;
}
