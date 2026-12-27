// Pure TypeScript shared by web/ and functions/ (no Angular, no Firebase imports).
// SPEC-001 CARD-082, CARD-087, CARD-088 (H-1770, H-1851): which stored ids are the same printing, for the server, which
// has the printings' ids and the stand-in list but no card catalog. The browser works it out together with the pictures
// and labels in `web/src/app/shared/cards/stand-ins.ts`; `printing-ids.spec.ts` there checks that both agree.
import { SPECIAL_SETS, type StandInDoc } from './stand-ins';

export interface CollectorCode {
  key: string;
  suffix: string | null;
  /** The number after the slash of form b (`n/TOTAL`), else null. */
  total: number | null;
}

/** CARD-037 forms a, b, c and e; null for anything else (form d). Must agree with services/src/domain/collector.ts. */
export function parseCollector(raw: string): CollectorCode | null {
  const s = raw.normalize('NFKC').trim().replace(/^#/, '').toUpperCase();
  let m = /^([A-Z]+[0-9]*)\/([0-9]+)([A-Z*]*)$/.exec(s);
  if (m) return { key: `${m[1]}/${Number(m[2])}`, suffix: m[3] || null, total: null };
  m = /^([0-9]+)([A-Z*]*)\/([0-9]+)$/.exec(s);
  if (m) return { key: `${Number(m[1])}`, suffix: m[2] || null, total: Number(m[3]) };
  m = /^([0-9]+)([A-Z*]*)$/.exec(s);
  if (m) return { key: `${Number(m[1])}`, suffix: m[2] || null, total: null };
  m = /^([A-Z]+)([0-9]+)([A-Z*]*)$/.exec(s);
  if (m) return { key: `${m[1]}${Number(m[2])}`, suffix: m[3] || null, total: null };
  return null;
}

/** What is needed of a Riot printing. */
export interface PrintingIdRef {
  printingId: string;
  cardKey: string;
  setCode: string;
  collectorNumber: string;
}

export interface PrintingIds {
  /** One id for all ids of the same printing of a card. An id it doesn't know stands for itself. */
  sameAs(cardKey: string, printingId: string): string;
  /**
   * SPEC-007 COLL-020: the ids whose tags are on a card's copies stored under `printingId`, itself first. Left out are an
   * id another card owns copies under, and the plain `<id>` of an `<id>!<cardKey>` copy.
   */
  tagIds(cardKey: string, printingId: string, ownedByAnother: (id: string) => boolean): string[];
}

/** A number no form fits is its own code, without a suffix. */
const codeOf = (raw: string): Pick<CollectorCode, 'key' | 'suffix'> =>
  parseCollector(raw) ?? { key: `#${raw.normalize('NFKC').trim().replace(/^#/, '').toUpperCase()}`, suffix: null };

/** The ids of `printings` (Riot's) joined to the stand-in list; `setCodes` are Riot's sets. */
export function printingIds(
  printings: readonly PrintingIdRef[],
  setCodes: Iterable<string>,
  doc: Pick<StandInDoc, 'enabled' | 's' | 'was'>,
): PrintingIds {
  const sets = new Set([...setCodes, ...SPECIAL_SETS.map((x) => x.code)]);
  const byCard = new Map<string, PrintingIdRef[]>();
  for (const p of printings) {
    const list = byCard.get(p.cardKey);
    if (list) list.push(p);
    else byCard.set(p.cardKey, [p]);
  }
  /** Riot's ids: only these make a plain id another card's (CARD-087 (d)). */
  const riotCard = new Map(printings.map((p) => [p.printingId, p.cardKey]));
  /** The same, with the stand-ins and the old ids. */
  const cardOf = new Map(riotCard);
  /** An old or replaced id → the id it reads as. */
  const aliasOf = new Map<string, string>();
  const alias = (id: string, cardKey: string, target: string | null): void => {
    if (cardOf.has(id)) return;
    cardOf.set(id, cardKey);
    if (target !== null) aliasOf.set(id, target);
  };
  const ownId = (id: string, cardKey: string): string => {
    const card = riotCard.get(id);
    return card !== undefined && card !== cardKey ? `${id}!${cardKey}` : id;
  };

  /** What each list entry reads as; null = the list is off and Riot hasn't replaced it, so its id stands for itself. */
  const targets = new Map<string, { cardKey: string; id: string | null }>();
  for (const [id, e] of Object.entries(doc.s)) {
    const own = byCard.get(e?.cardKey);
    if (!own || !sets.has(e.set) || typeof e.number !== 'string' || e.number === '') continue;
    const c = codeOf(e.number);
    const inSet = own.filter((p) => p.setCode === e.set).map((p) => ({ id: p.printingId, ...codeOf(p.collectorNumber) }));
    const signed = c.suffix === '*' ? inSet.filter((p) => p.suffix === '*') : [];
    const riot = inSet.find((p) => p.key === c.key && p.suffix === c.suffix) ?? (signed.length === 1 ? signed[0] : undefined);
    const readId = ownId(id, e.cardKey);
    if (riot || !doc.enabled) {
      alias(readId, e.cardKey, riot?.id ?? null);
      targets.set(id, { cardKey: e.cardKey, id: riot?.id ?? null });
    } else {
      cardOf.set(readId, e.cardKey);
      aliasOf.delete(readId);
      targets.set(id, { cardKey: e.cardKey, id: readId });
    }
  }
  for (const [old, current] of Object.entries(doc.was)) {
    const t = targets.get(current);
    if (!t) continue;
    alias(ownId(old, t.cardKey), t.cardKey, t.id);
    if (!targets.has(old)) targets.set(old, t);
  }
  for (const [id, t] of targets) if (!id.includes('!')) alias(`${id}!${t.cardKey}`, t.cardKey, t.id);

  const othersOf = new Map<string, string[]>();
  for (const [id, target] of aliasOf) othersOf.set(target, [...(othersOf.get(target) ?? []), id]);

  const sameAs = (cardKey: string, printingId: string): string => {
    const card = cardOf.get(printingId);
    const id = card !== undefined && card !== cardKey ? `${printingId}!${cardKey}` : printingId;
    return aliasOf.get(id) ?? id;
  };
  return {
    sameAs,
    tagIds(cardKey, printingId, ownedByAnother) {
      const readsAs = sameAs(cardKey, printingId);
      const others = [readsAs, ...(othersOf.get(readsAs) ?? [])].filter(
        (id) => id !== printingId && printingId !== `${id}!${cardKey}` && !ownedByAnother(id),
      );
      return [...new Set([printingId, ...others])];
    },
  };
}
