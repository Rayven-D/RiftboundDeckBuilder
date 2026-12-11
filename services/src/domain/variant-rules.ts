// CARD-040 / CARD-041 / CARD-045: data-driven variant detection from raw API fields.
import type { CollectorInfo, VariantKind, VariantRule, VariantRuleWhen, VariantRulesFile } from './types.ts';

export const EMPTY_VARIANT_RULES: VariantRulesFile = { version: '0', rules: [] };

const KINDS: ReadonlySet<string> = new Set<VariantKind>([
  'base',
  'alt-art',
  'overnumbered',
  'special-alt',
  'ultimate',
  'showcase',
  'signature',
  'promo',
  'unknown',
]);

export interface Variant {
  kind: VariantKind;
  label: string | null;
  evidence: string | null;
}

/** What a rule can look at besides the raw card: the parsed collector number and the set's `size`. */
export interface VariantContext {
  collector: CollectorInfo;
  setSize: number | null;
}

/** Reads a dotted path (e.g. "stats.energy") from a raw object. */
export function readPath(obj: unknown, path: string): unknown {
  let cur: unknown = obj;
  for (const part of path.split('.')) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function parseWhen(id: string, when: Record<string, unknown>): VariantRuleWhen {
  if (when['overSetSize'] === true) return { overSetSize: true };
  if (typeof when['field'] !== 'string') throw new Error(`variant rule ${id}: "when.field" or "when.overSetSize" required`);
  const equals = when['equals'];
  const okEquals =
    equals === undefined || typeof equals === 'string' || (Array.isArray(equals) && equals.every((x) => typeof x === 'string'));
  if (!okEquals) throw new Error(`variant rule ${id}: "when.equals" must be a string or a string array`);
  if (when['pattern'] !== undefined && typeof when['pattern'] !== 'string') throw new Error(`variant rule ${id}: "when.pattern" must be a string`);
  if (when['contains'] !== undefined && typeof when['contains'] !== 'string') throw new Error(`variant rule ${id}: "when.contains" must be a string`);
  if (equals === undefined && when['pattern'] === undefined && when['contains'] === undefined) {
    throw new Error(`variant rule ${id}: needs "when.equals", "when.pattern" or "when.contains"`);
  }
  return {
    field: when['field'],
    ...(equals !== undefined ? { equals: equals as string | string[] } : {}),
    ...(typeof when['pattern'] === 'string' ? { pattern: when['pattern'] } : {}),
    ...(typeof when['contains'] === 'string' ? { contains: when['contains'] } : {}),
  };
}

export function parseVariantRules(raw: unknown): VariantRulesFile {
  if (raw === null || typeof raw !== 'object') throw new Error('variant rules: not an object');
  const r = raw as Record<string, unknown>;
  if (typeof r['version'] !== 'string') throw new Error('variant rules: "version" must be a string');
  if (!Array.isArray(r['rules'])) throw new Error('variant rules: "rules" must be an array');
  const rules = r['rules'].map((x: unknown, i: number): VariantRule => {
    const rule = (x ?? {}) as Record<string, unknown>;
    if (typeof rule['id'] !== 'string') throw new Error(`variant rules[${i}]: "id" must be a string`);
    const when = (rule['when'] ?? {}) as Record<string, unknown>;
    if (typeof rule['kind'] !== 'string' || !KINDS.has(rule['kind'])) {
      throw new Error(`variant rule ${rule['id']}: unknown kind ${String(rule['kind'])}`);
    }
    return {
      id: rule['id'],
      when: parseWhen(rule['id'], when),
      kind: rule['kind'] as VariantKind,
      source: typeof rule['source'] === 'string' ? rule['source'] : '',
    };
  });
  return { version: r['version'], rules };
}

function matches(when: VariantRuleWhen, rawCard: unknown, ctx: VariantContext): boolean {
  if ('overSetSize' in when) {
    const { form, number } = ctx.collector;
    return (form === 'fraction' || form === 'plain') && number !== null && ctx.setSize !== null && number > ctx.setSize;
  }
  const value = readPath(rawCard, when.field);
  if (value === undefined || value === null) return false;
  if (when.contains !== undefined) {
    if (!Array.isArray(value) || !value.includes(when.contains)) return false;
  }
  if (when.equals !== undefined) {
    if (Array.isArray(when.equals)) {
      const want = when.equals;
      if (!Array.isArray(value) || value.length !== want.length || value.some((v, i) => v !== want[i])) return false;
    } else if (Array.isArray(value) || String(value) !== when.equals) {
      return false;
    }
  }
  if (when.pattern !== undefined && (Array.isArray(value) || !new RegExp(when.pattern, 'u').test(String(value)))) return false;
  return true;
}

/** CARD-040: `label` = Riot `recordType` joined by ", " (null if none); first matching rule sets `kind`, else 'unknown'. */
export function detectVariant(rawCard: unknown, rules: VariantRulesFile, ctx: VariantContext): Variant {
  const recordType = readPath(rawCard, 'recordType');
  const types = Array.isArray(recordType) ? recordType.filter((x): x is string => typeof x === 'string') : [];
  const label = types.length > 0 ? types.join(', ') : null;
  for (const rule of rules.rules) {
    if (matches(rule.when, rawCard, ctx)) return { kind: rule.kind, label, evidence: rule.id };
  }
  return { kind: 'unknown', label, evidence: null };
}
