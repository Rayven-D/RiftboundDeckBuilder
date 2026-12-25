import { STAND_IN_SCHEMA_VERSION, type StandInDoc } from '@shared/stand-ins';

const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * SPEC-001 CARD-092 (H-1765): the stand-in list as the app may use it, or null when it is missing or unusable (another
 * `schemaVersion`, no `s`). Anything but `enabled: true` is off (PRICE-142); no usable `promo` is an empty list
 * (PRICE-146). The entries of `s` and `was` are as stored: skipping a bad one is for the code that uses them (H-1764).
 */
export function readStandInDoc(raw: unknown): StandInDoc | null {
  if (!isMap(raw) || raw['schemaVersion'] !== STAND_IN_SCHEMA_VERSION || !isMap(raw['s'])) return null;
  const promo = raw['promo'];
  return {
    ...(raw as unknown as StandInDoc),
    enabled: raw['enabled'] === true,
    was: isMap(raw['was']) ? (raw['was'] as Record<string, string>) : {},
    promo: Array.isArray(promo) ? promo.filter((id): id is string => typeof id === 'string') : [],
  };
}
