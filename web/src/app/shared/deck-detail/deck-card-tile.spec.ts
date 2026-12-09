/**
 * H-999, SPEC-001 CARD-058 (b), (d2) / AC 20: the Deck detail tile's type line is `cardTypeLabel` ("Spell"), never the
 * raw `type` slug ("spell").
 */
import { TestBed } from '@angular/core/testing';
import type { OwnershipCard, PlayableCard } from '../../core/decks';
import { DeckCardTile } from './deck-card-tile';

function playable(o: Partial<PlayableCard>): PlayableCard {
  return {
    cardKey: 'slug spell',
    name: 'Slug Spell',
    type: 'spell',
    category: 'spell',
    domains: ['fury'],
    isChampionUnit: null,
    championTag: null,
    isSignature: null,
    isPreview: null,
    stats: { energy: null, might: null, cost: null, power: null },
    keywords: [],
    tags: [],
    text: '',
    flavorText: null,
    printingIds: [],
    defaultPrintingId: '',
    ...o,
  } as PlayableCard;
}

function ownership(card: PlayableCard): OwnershipCard {
  return {
    cardKey: card.cardKey,
    zone: 'main',
    name: card.name,
    required: 2,
    allocated: 1,
    fill: 0.5,
    state: 'partial',
    label: '1 of 2',
    sharedLabel: null,
    cardRequired: 2,
    ownedForDecks: 1,
    ownedExcluded: 0,
    lockedByOthers: 0,
    available: 1,
    heldByThisDeck: null,
    nameLocked: false,
    otherUses: [],
    extra: 0,
    allocationByZone: {},
    printingsOwned: [],
    excludedPrintings: [],
    banStatus: { status: 'legal' },
    card,
    imageUrl: null,
    flags: [],
  } as unknown as OwnershipCard;
}

async function typeLine(card: PlayableCard): Promise<string> {
  const fixture = TestBed.createComponent(DeckCardTile);
  fixture.componentRef.setInput('card', ownership(card));
  await fixture.whenStable();
  return ((fixture.nativeElement as HTMLElement).querySelector('.type')?.textContent ?? '').trim();
}

describe('CARD-058 (d2) / AC 20 Deck detail tile type line (H-999)', () => {
  it("CARD-058 AC 20: a card with type 'spell' shows Spell, never spell", async () => {
    expect(await typeLine(playable({}))).toBe('Spell');
  });

  it('CARD-058 (b): a unit with isChampionUnit true shows Champion Unit; a raw Riot type string is not shown', async () => {
    expect(await typeLine(playable({ type: 'unit', category: 'unit', isChampionUnit: true }))).toBe('Champion Unit');
  });
});
