import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { normalizeContents, type NormalizeOptions } from '../src/domain/normalize.ts';
import type { VariantRulesFile } from '../src/domain/types.ts';
import { parseVariantRules } from '../src/domain/variant-rules.ts';

/** The live-shape fixture: real entries from the 2026-12-08 payload (data/samples/fixture/README.md). */
export const FIXTURE_PATH = fileURLToPath(new URL('../../data/samples/fixture/riot-contents.fixture.json', import.meta.url));
export const FIXTURE_TEXT = readFileSync(FIXTURE_PATH, 'utf8');
export const fixture = (): Record<string, unknown> => JSON.parse(FIXTURE_TEXT) as Record<string, unknown>;
export const FIXTURE_LAST_UPDATED = '2026-12-07T17:46:38.000000+00:00';

/** data/variant-rules.json, rule list v1 (CARD-045). */
export const VARIANT_RULES_PATH = fileURLToPath(new URL('../../data/variant-rules.json', import.meta.url));
export const RULES: VariantRulesFile = parseVariantRules(JSON.parse(readFileSync(VARIANT_RULES_PATH, 'utf8')));

export const FIXED_NOW = '2026-12-08T12:00:00.000Z';

export function opts(over: Partial<NormalizeOptions> = {}): NormalizeOptions {
  return { region: 'AMERICAS', fetchedAt: FIXED_NOW, variantRules: RULES, previous: null, mediaBaseUrl: null, ...over }; // null = no media base (tests that want the default pass undefined)
}

/** The cards of a fixture-shaped response, set by set (for tests that edit the raw payload). */
export function setsOf(raw: Record<string, unknown>): { id: string; cards: Record<string, unknown>[] }[] {
  return (raw['data'] as { sets: { id: string; cards: Record<string, unknown>[] }[] }).sets;
}

let n = 0;
/**
 * A raw card in the live shape (CARD-009, L3). `id` is the collector number only (`<nnn>/999` unless given);
 * `rawResponse` prefixes the set code and fills `publicCode` and `setId`, as Riot does.
 */
export function rawCard(over: Record<string, unknown> = {}): Record<string, unknown> {
  n += 1;
  return {
    id: `${String(n).padStart(3, '0')}/999`,
    collectorNumber: n,
    name: `Test Card ${n}`,
    description: 'text',
    cardTypeIds: ['spell'],
    recordType: ['Base'],
    colors: ['Red'],
    flavorText: '',
    altText: 'alt',
    tagIds: [],
    stats: { energy: 1, cost: '1', power: '' },
    media: [{ type: 'image', url: `media/en/t${n}card_image_mockup.png`, name: 'card_image_mockup' }],
    domainIds: ['fury'],
    availableInProductIds: [],
    rarityId: 'common',
    superTypeIds: [],
    illustratorIds: [],
    orientation: 'portrait',
    newUntil: '2025-07-25T16:00:00.000Z',
    subtitle: '',
    ...over,
  };
}

export function rawResponse(
  sets: { id: string; longName?: string; size?: number; cards: Record<string, unknown>[] }[],
  lastUpdated: unknown = FIXTURE_LAST_UPDATED,
): Record<string, unknown> {
  return {
    data: {
      game: 'riftbound',
      version: 't-1',
      lastUpdated,
      sets: sets.map((s) => ({
        id: s.id,
        name: s.id,
        longName: s.longName ?? s.id,
        size: s.size ?? 999,
        cards: s.cards.map((c) => {
          const id = typeof c['id'] === 'string' && !c['id'].includes('-') ? `${s.id}-${c['id']}` : c['id'];
          return { ...c, id, publicCode: c['publicCode'] === undefined ? id : c['publicCode'], setId: c['setId'] ?? s.id };
        }),
      })),
    },
    metadata: { version: 't-1', updatedAt: '2026-12-07T17:47:35Z', language: 'en' },
  };
}

export function normalize(raw: unknown, over: Partial<NormalizeOptions> = {}) {
  return normalizeContents(raw, opts(over));
}
