import type { MatDialog } from '@angular/material/dialog';
import { displayName } from '../../core/cards/display-names';
import type { DeckZone, PlayableCard, UserDeck } from '../../core/decks';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import { confirmDialog } from '../dialog/confirm-dialog';
import { EDITOR_TEXT, copiesInDeck, entryOf, setQty, zoneCount, zonesOf } from './editor-draft';
import type { RowMove } from './editor-row';
import { openEditorCard } from './editor-sheets';
import {
  GUIDE_TEXT,
  addBlock,
  fitsZone,
  guideAdd,
  guideMove,
  guideMoves,
  guideRemove,
  mainCount,
  missingOf,
  removedCount,
  runeDown,
  runeUp,
  runesText,
  setChampion,
  setLegend,
} from './guided-deck';
import type { GuideHost } from './guide-host';

const DETAIL_ZONES = ['legend', 'champion', 'main', 'sideboard', 'battlefields', 'runes'] as const satisfies readonly DeckZone[];

/**
 * What the guided New deck's tiles, deck list and Card details do (SPEC-006 DECK-157 to DECK-163, H-1829): one place, so
 * the same limits hold everywhere (DECK-159). Each change goes through the pure functions of `guided-deck.ts`.
 */
export class GuideActions {
  private asking = false;

  constructor(
    private readonly host: GuideHost,
    private readonly dialog: MatDialog,
  ) {}

  /** + and Add: one more copy, or the reason why not. */
  inc(zone: DeckZone, cardKey: string): void {
    const g = this.host.rules();
    const card = this.host.catalog()?.cards[cardKey];
    if (!g || !card) return;
    const d = this.host.draft();
    let next: UserDeck | null = null;
    if (zone === 'runes') next = runeUp(g, d, cardKey, this.host.catalog());
    else if (zone === 'main' || zone === 'sideboard' || zone === 'battlefields') next = guideAdd(g, d, card, zone);
    if (next) return this.put(next, zone, cardKey);
    const block = addBlock(g, d, cardKey, zone);
    if (block) this.host.notice(block.text, () => addBlock(g, this.host.draft(), cardKey, zone)?.text === block.text);
  }

  dec(zone: DeckZone, cardKey: string): void {
    const g = this.host.rules();
    const d = this.host.draft();
    const e = entryOf(d, zone, cardKey);
    if (!g || !e) return;
    this.put(zone === 'runes' ? runeDown(g, d, cardKey, this.host.catalog()) : setQty(d, zone, cardKey, e.qty - 1), zone, cardKey);
  }

  remove(zone: DeckZone, cardKey: string): void {
    const g = this.host.rules();
    if (g && zone !== 'legend') this.put(guideRemove(g, this.host.draft(), zone, cardKey, this.host.catalog()), zone, cardKey);
  }

  move(zone: DeckZone, cardKey: string, m: RowMove): void {
    const g = this.host.rules();
    const d = this.host.draft();
    if (!g || !guideMoves(g, d, zone, cardKey)[m.count === 'all' ? 'all' : 'one'].includes(m.to)) return;
    this.put(guideMove(d, zone, cardKey, m.to, m.count), m.to, cardKey);
  }

  /** DECK-157, DECK-163: asks first only when Main Deck or Sideboard cards would go. */
  async chooseLegend(cardKey: string): Promise<void> {
    const g = this.host.rules();
    const catalog = this.host.catalog();
    const card = catalog?.cards[cardKey];
    if (!g || !catalog || !card || this.asking || this.host.draft().legend?.cardKey === cardKey) return;
    if (!fitsZone(g, cardKey, 'legend', null)) return;
    let change = setLegend(g, this.host.draft(), card, catalog);
    const name = displayName(card);
    if (change.cards > 0) {
      this.asking = true;
      const ok = await this.host
        .settled()
        .then((here) => {
          if (!here) return false;
          change = setLegend(g, this.host.draft(), card, catalog); // the deck may have changed during the wait
          return confirmDialog(this.dialog, {
            title: GUIDE_TEXT.changeTitle(name),
            body: GUIDE_TEXT.changeBody(removedCount(change)),
            confirm: GUIDE_TEXT.change,
            danger: true,
          });
        })
        .finally(() => (this.asking = false));
      if (!ok) return;
    }
    const first = this.host.draft().legend === null; // DECK-168 (g): Next has just appeared
    this.host.change(change.deck);
    this.host.queries.clear();
    this.host.say(EDITOR_TEXT.nowLegend(name) + (first ? ' Next: Champion.' : ''));
    if (change.cards === 0 && change.championGone) {
      this.host.notice(GUIDE_TEXT.chooseChampion, () => this.host.draft().legend !== null && this.host.draft().champion === null);
    }
  }

  chooseChampion(cardKey: string): void {
    const g = this.host.rules();
    const d = this.host.draft();
    const card = this.host.catalog()?.cards[cardKey];
    if (!g || !card || d.champion?.cardKey === cardKey || !fitsZone(g, cardKey, 'champion', d.legend?.cardKey ?? null)) return;
    this.host.change(setChampion(g, d, card));
    this.host.say(GUIDE_TEXT.nowChampion(displayName(card)));
  }

  /** DECK-155 (f): Card details with the guide's limits. */
  async details(cardKey: string): Promise<void> {
    if (!(await this.host.mayOpen())) return;
    const zones = (): DeckZone[] => {
      const g = this.host.rules();
      const d = this.host.draft();
      if (!g) return [];
      const held = new Set(zonesOf(d, cardKey));
      return DETAIL_ZONES.filter((z) => !held.has(z) && fitsZone(g, cardKey, z, d.legend?.cardKey ?? null));
    };
    openEditorCard(this.dialog, this.host.phone(), {
      ...this.host.cardData(cardKey),
      addable: zones,
      block: (zone) => {
        const g = this.host.rules();
        return g ? addBlock(g, this.host.draft(), cardKey, zone) : null;
      },
      setQty: (zone, qty) => {
        if (qty > (entryOf(this.host.draft(), zone, cardKey)?.qty ?? 0)) this.inc(zone, cardKey);
        else this.dec(zone, cardKey);
      },
      addTo: (zone) => {
        if (zone === 'legend') void this.chooseLegend(cardKey);
        else if (zone === 'champion') this.chooseChampion(cardKey);
        else this.inc(zone, cardKey);
      },
    });
  }

  private put(deck: UserDeck, zone: DeckZone, cardKey: string): void {
    this.host.change(deck);
    this.host.say(this.line(zone, cardKey));
  }

  /** DECK-162 (c): "Runes, 7 Calm, 5 Mind."; DECK-161 (d): "Main Deck, 26 of 40. 1 missing." (the missing copies of the card just changed). */
  private line(zone: DeckZone, cardKey: string): string {
    const d = this.host.draft();
    const g = this.host.rules()!;
    if (zone === 'runes') return `${ZONE_LABEL.runes}, ${runesText(g, d)}.`;
    const r = g.rules;
    const size: Record<DeckZone, number> = { legend: 1, champion: 1, main: r.mainDeckSize, battlefields: r.battlefieldCount, runes: r.runeDeckSize, sideboard: r.sideboardMax };
    const count = `${ZONE_LABEL[zone]}, ${zone === 'main' ? mainCount(d) : zoneCount(d, zone)} of ${size[zone]}.`;
    const own = this.host.ownership();
    const missing = own ? missingOf(copiesInDeck(d, cardKey), own.free(cardKey)) : 0;
    return missing > 0 ? `${count} ${GUIDE_TEXT.missing(missing)}.` : count;
  }
}

/** The name a tile, row or dialog shows for a card. */
export const shownName = (card: PlayableCard | undefined, fallback: string): string => (card ? displayName(card) : fallback);
