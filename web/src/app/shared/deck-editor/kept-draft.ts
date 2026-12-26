/**
 * SPEC-006 DECK-166 (H-1829): the unsaved draft of a **new** deck, kept in the tab's session storage per signed-in user,
 * so a reload does not lose it. It holds only card keys, counts, zones and a typed name; it is not a save. Removed on
 * Save, Discard, Start over, sign-out (SPEC-010 SYNC-091, `clearKeptDrafts`) and when the tab closes. The model is the
 * Scan cards list (SCAN-063, `shared/scan/scan-list.ts`). Pure: no Angular.
 *
 * To take the feature out: this file and `kept-draft-guard.ts`, the calls in `app.ts`, `browser-stores.ts` and
 * `deck-editor.ts`, and the notice's sentence.
 */
import type { DeckCard, DeckZoneId as DeckZone, UserDeck } from '../storage/records';
import { LIMITS } from '../storage/records';

/** The session-storage key prefix; one key per signed-in user. */
export const KEPT_DRAFT_PREFIX = 'rift.new-deck.';
export const keptDraftKey = (uid: string) => `${KEPT_DRAFT_PREFIX}${uid}`;

const ZONES = ['legend', 'champion', 'main', 'battlefields', 'runes', 'sideboard'] as const satisfies readonly DeckZone[];
export type KeptZones = Pick<UserDeck, (typeof ZONES)[number]>;

export interface KeptDraft {
  readonly zones: KeptZones;
  /** The name the user typed; null = follows the Legend. */
  readonly name: string | null;
}

export function serializeKeptDraft(d: KeptZones, name: string | null): string {
  const entries = (zone: (typeof ZONES)[number]) => {
    const z = d[zone];
    return (Array.isArray(z) ? z : z ? [z] : []).map((e) => [e.cardKey, e.qty]);
  };
  return JSON.stringify({ v: 1, name, zones: Object.fromEntries(ZONES.map((z) => [z, entries(z)])) });
}

/**
 * Reads a kept draft back. `nameOf` gives the stored name of a card that may be in a zone, null for a card the card data
 * doesn't have or that can't be there. Anything not written by `serializeKeptDraft` makes the whole value invalid (null),
 * as does a card that is no longer known: a deck is never brought back with cards silently missing or guessed.
 */
export function parseKeptDraft(raw: string | null, nameOf: (cardKey: string, zone: DeckZone) => string | null): KeptDraft | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as { v?: unknown; name?: unknown; zones?: Record<string, unknown> } | null;
    if (data?.v !== 1 || typeof data.zones !== 'object' || data.zones === null) return null;
    if (data.name !== null && (typeof data.name !== 'string' || data.name.length > LIMITS.maxDeckName)) return null;
    const out: Record<string, DeckCard[]> = {};
    let entries = 0;
    for (const zone of ZONES) {
      const list = data.zones[zone];
      if (!Array.isArray(list)) return null;
      const slot = zone === 'legend' || zone === 'champion';
      const seen = new Set<string>();
      out[zone] = [];
      for (const e of list as unknown[]) {
        if (!Array.isArray(e) || typeof e[0] !== 'string' || !Number.isInteger(e[1])) return null;
        const [cardKey, qty] = e as [string, number];
        const name = nameOf(cardKey, zone);
        if (name === null || seen.has(cardKey) || qty < 1 || qty > (slot ? 1 : LIMITS.maxDeckQty)) return null;
        seen.add(cardKey);
        out[zone].push({ cardKey, name, qty });
      }
      if (slot && list.length > 1) return null;
      entries += list.length;
    }
    if (entries === 0 || entries > LIMITS.maxDeckEntries) return null;
    return {
      name: (data.name as string | null) || null,
      zones: {
        legend: out['legend'][0] ?? null,
        champion: out['champion'][0] ?? null,
        main: out['main'],
        battlefields: out['battlefields'],
        runes: out['runes'],
        sideboard: out['sideboard'],
      },
    };
  } catch {
    return null;
  }
}

/** The kept draft of one user; every call is safe with blocked or full storage, and does nothing with no user. */
export class KeptDraftStore {
  constructor(
    private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
    private readonly uid: string | null,
  ) {}

  load(nameOf: (cardKey: string, zone: DeckZone) => string | null): KeptDraft | null {
    if (!this.storage || !this.uid) return null;
    try {
      return parseKeptDraft(this.storage.getItem(keptDraftKey(this.uid)), nameOf);
    } catch {
      return null;
    }
  }

  save(zones: KeptZones, name: string | null): void {
    if (!this.storage || !this.uid) return;
    try {
      this.storage.setItem(keptDraftKey(this.uid), serializeKeptDraft(zones, name));
    } catch {
      // Full or blocked session storage: the draft still lives on screen.
    }
  }

  clear(): void {
    if (!this.storage || !this.uid) return;
    try {
      this.storage.removeItem(keptDraftKey(this.uid));
    } catch {
      // Blocked storage holds nothing to clear.
    }
  }
}

/** Removes every kept draft of this tab but `keepUid`'s (sign-out and a device clear keep none). */
export function clearKeptDrafts(storage: Pick<Storage, 'length' | 'key' | 'removeItem'> | null | undefined, keepUid: string | null = null): void {
  if (!storage) return;
  try {
    const keep = keepUid ? keptDraftKey(keepUid) : null;
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k?.startsWith(KEPT_DRAFT_PREFIX) && k !== keep) keys.push(k);
    }
    for (const k of keys) storage.removeItem(k);
  } catch {
    // Blocked storage holds nothing to clear.
  }
}
