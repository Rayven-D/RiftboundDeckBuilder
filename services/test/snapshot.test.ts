// SPEC-001 0.5 AC 18 on the committed snapshot data/cards.json (ADR-0013): no network, no ingest run.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDecklistNote } from '../src/domain/decklist.ts';
import { CardIndex } from '../src/domain/lookup.ts';
import { nameKey } from '../src/domain/name-key.ts';
import type { CardSnapshot, VariantKind } from '../src/domain/types.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const snapshot = JSON.parse(readFileSync(path.join(ROOT, 'data', 'cards.json'), 'utf8')) as CardSnapshot;
const DECKLISTS = path.join(ROOT, 'brain', '01-Research', 'Decklists');
/** The Legend cardKeys of the SPEC-001 0.6.12 snapshot: H-1412 adds friendlyName and keeps every key. */
const LEGEND_KEYS_0_6_12 = ["agonys embrace", "bashful bloom", "battle mistress", "blade dancer", "blind monk", "bloodharbor ripper", "bounty hunter", "boy who shattered time", "butcher of the sands", "chembaroness", "curator of the sands", "dark child", "daughter of the void", "deceiver", "defender of tomorrow", "emperor of the sands", "exemplar of demacia", "eye of twilight", "fire below the mountain", "gloomist", "glorious executioner", "grand duelist", "grandmaster at arms", "green father", "hand of noxus", "heart of the tempest", "herald of the arcane", "hexplosives expert", "iron revenant", "keeper of the hammer", "lady of clockwork", "lady of luminosity", "loose cannon", "master of shadows", "matriarch of war", "mechanized menace", "might of demacia", "ninetailed fox", "piltover enforcer", "pride of nazumah", "pridestalker", "prodigal explorer", "purifier", "radiant dawn", "relentless storm", "rogue assassin", "scorn of the moon", "souls reflection", "starryeyed songstress", "swift scout", "the boss", "the exile", "unforgiven", "virtuoso", "void burrower", "voidreaver", "wuju bladesman", "wuju master"];

describe('SPEC-001 0.5 AC18: the committed live snapshot (data/cards.json)', () => {
  it('AC18 CARD-060/062: 6 sets, 1,415 printings, 1,108 cards from the 2026-12-24 payload', () => {
    expect(snapshot.schemaVersion).toBe('0.3');
    expect(snapshot.source.apiVersion).toBe('1.5.23');
    expect(snapshot.catalogVersion).toBe('0.3+2026-12-16T18:33:16.417778+00:00');
    expect(snapshot.sets.map((s) => s.code)).toEqual(['OGN', 'OGS', 'RAD', 'SFD', 'UNL', 'VEN']);
    expect(snapshot.printings).toHaveLength(1415);
    expect(snapshot.cards).toHaveLength(1108);
    expect(snapshot.sets.reduce((n, s) => n + s.printingCount, 0)).toBe(1415);
  });

  it('AC13 CARD-024/025: no card has category unknown or null domains; Radiance cards hold their printed type and domain', () => {
    expect(snapshot.cards.filter((c) => c.category === 'unknown').map((c) => c.cardKey)).toEqual([]);
    expect(snapshot.cards.filter((c) => c.domains === null).map((c) => c.cardKey)).toEqual([]);
    const printed = (name: string) => snapshot.cards.find((c) => c.name === name);
    expect(printed('Hush')).toMatchObject({ domains: ['calm'], category: 'spell' });
    expect(printed('Raucous Anthem')).toMatchObject({ domains: ['order'], category: 'spell' });
    expect(printed('Hunker Down')).toMatchObject({ domains: ['calm'], category: 'spell' });
    expect(printed('Supernova')).toMatchObject({ domains: ['mind'], category: 'spell' });
  });

  it('AC18 CARD-036: 0 collector collisions (no set + collector key shared by two cards)', () => {
    const byCollector = new Map<string, Set<string>>();
    for (const p of snapshot.printings) {
      const k = `${p.setCode}|${p.collector.key}`;
      byCollector.set(k, (byCollector.get(k) ?? new Set()).add(p.cardKey));
    }
    expect([...byCollector].filter(([, keys]) => keys.size > 1)).toEqual([]);
  });

  it('AC18 CARD-045: variant counts 154 overnumbered, 11 special-alt, 126 alt-art, 0 ultimate, 1,124 base, 0 unknown', () => {
    const counts: Partial<Record<VariantKind, number>> = {};
    for (const p of snapshot.printings) counts[p.variant.kind] = (counts[p.variant.kind] ?? 0) + 1;
    expect(counts).toEqual({ base: 1124, 'alt-art': 126, overnumbered: 154, 'special-alt': 11 });
    expect(snapshot.variantRulesVersion).toBe('1');
  });

  it('AC18 CARD-055/056: every printing links its card_image_mockup on the Riot media host', () => {
    const base = `https://map.rgpub.io/public/riftbound/${snapshot.source.apiVersion}/`;
    expect(snapshot.source.mediaBaseUrl).toBe(base);
    const bad = snapshot.printings.filter(
      (p) => p.media.cardImage === null || p.art.fullUrl !== `${base}${p.media.cardImage}` || p.art.thumbnailUrl !== p.art.fullUrl,
    );
    expect(bad.map((p) => p.printingId)).toEqual([]);
    expect(snapshot.printings.filter((p) => p.art.fullUrl?.endsWith('card_image_mockup.png'))).toHaveLength(1415);
    for (const p of snapshot.printings) {
      expect(p.art.illustrationUrl).toBe(p.media.illustration === null ? null : `${base}${p.media.illustration}`);
    }
  });

  it('AC11 H-1412: all 58 Legends, and only they, have a friendlyName "<champion>, <name>"; Legend cardKeys and names unchanged', () => {
    const legends = snapshot.cards.filter((c) => c.category === 'legend');
    expect(legends.map((c) => c.cardKey).sort()).toEqual(LEGEND_KEYS_0_6_12);
    expect(legends.filter((c) => c.name !== c.riotName || c.cardKey !== nameKey(c.name)).map((c) => c.cardKey)).toEqual([]);
    expect(legends.filter((c) => !c.friendlyName?.endsWith(`, ${c.name}`)).map((c) => c.cardKey)).toEqual([]);
    expect(snapshot.cards.filter((c) => c.friendlyName !== null)).toHaveLength(58);
    const byKey = (k: string) => legends.find((c) => c.cardKey === k)?.friendlyName;
    expect(byKey('daughter of the void')).toBe("Kai'Sa, Daughter of the Void");
    expect(byKey('agonys embrace')).toBe("Evelynn, Agony's Embrace");
    expect(byKey('wuju bladesman')).toBe('Master Yi, Wuju Bladesman');
    expect(byKey('wuju master')).toBe('Master Yi, Wuju Master');
    const index = new CardIndex(snapshot);
    for (const q of ["Evelynn, Agony's Embrace", "Agony's Embrace", 'agonys embrace']) expect(index.findCard(q)?.cardKey, q).toBe('agonys embrace');
    expect(index.findCard('Master Yi, Wuju Bladesman')?.cardKey).toBe('wuju bladesman');
    expect(index.findCard("Kai'Sa, Daughter of the Void")?.cardKey).toBe('daughter of the void');
  });

  it('AC18 CARD-035 V-003: every card name in the decklist notes resolves to exactly one card', () => {
    const index = new CardIndex(snapshot);
    const files = readdirSync(DECKLISTS).filter((f) => f.endsWith('.md'));
    expect(files.length).toBeGreaterThan(0);
    const names = new Set(files.flatMap((f) => parseDecklistNote(readFileSync(path.join(DECKLISTS, f), 'utf8')).map((e) => e.name)));
    expect([...names].filter((n) => index.lookupName(n).status !== 'found')).toEqual([]);
  });
});
